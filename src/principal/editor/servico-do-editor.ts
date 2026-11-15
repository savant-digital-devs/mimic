// Serviço do editor no principal (fatia 06; R-03.5, R-03.6, D-048, D-171): abre e grava os arquivos das abas, independente do
// transporte. O disco entra por `arquivos/arquivo-de-texto.ts`; aqui ficam a decisão de abertura, a conferência da base, a
// preservação de BOM e de fim de linha, a fila de uma gravação por arquivo e a lista dos arquivos abertos.
//
// A lista de abertos guarda, por arquivo real, a última versão que o PRÓPRIO Mimic leu ou gravou. É ela que marca a gravação
// do Mimic para o observador (CA-03.8, D-048): a versão é atualizada antes de a gravação terminar para quem a pediu, então um
// evento de disco que chegue depois encontra o disco igual à versão conhecida e não é alteração externa; enquanto a gravação
// corre, `gravando` diz para esperar. A fatia 07 (R-03.8) liga o observador a estas duas perguntas.
import { createHash } from 'node:crypto';
import {
  LIMITE_DA_LINHA_BYTES,
  LIMITE_PARA_ABRIR_BYTES,
  LIMITE_PARA_EDITAR_BYTES,
  type ArquivoAberto,
  type ArquivoSalvo,
  type AtributosParaRecriar,
  type ModoDeSalvar,
  type VersaoDoDisco,
} from '../../compartilhado/editor/contrato';
import { falha, ok, type Resultado } from '../../compartilhado/erros';
import {
  criarArquivoNoProjeto,
  estadoDoArquivoLocalizado,
  lerArquivoLocalizado,
  localizarArquivo,
  substituirArquivo,
  type ArquivoCriado,
  type ArquivoLido,
  type ArquivoLocalizado,
  type ArquivoSubstituido,
} from '../arquivos/arquivo-de-texto';
import { validarRelativo } from '../arquivos/confinar';
import { analisarBytes, codificarParaGravar, decodificarParaGravar, temLinhaAcimaDe } from './decodificar';
import { dividirEmLinhas, finsDoTextoNovo, recompor, resumoDosFins } from './fins-de-linha';

/** As bordas de disco do serviço. Os testes as trocam; o padrão é o disco de verdade, confinado ao projeto. */
export interface DiscoDoEditor {
  localizar(raizReal: string, relativo: string): Promise<Resultado<ArquivoLocalizado>>;
  ler(local: ArquivoLocalizado, limiteBytes: number, sinal?: AbortSignal): Promise<Resultado<ArquivoLido>>;
  substituir(local: ArquivoLocalizado, lerAte: number, compor: (atual: Uint8Array | null) => Resultado<Uint8Array>): Promise<Resultado<ArquivoSubstituido>>;
  /** Tamanho e data, sem ler o conteúdo (atalho da conferência de alteração externa). */
  estado(local: ArquivoLocalizado): Promise<Resultado<{ tamanho: number; modificadoEm: number }>>;
  /** Cria o arquivo que não existe, com as pastas-mãe que faltarem, dentro do projeto (R-03.9). */
  criar(raizReal: string, relativo: string, bytes: Uint8Array): Promise<Resultado<ArquivoCriado>>;
}

const DISCO_REAL: DiscoDoEditor = {
  localizar: localizarArquivo,
  ler: lerArquivoLocalizado,
  substituir: (local, lerAte, compor) => substituirArquivo(local, lerAte, compor),
  estado: estadoDoArquivoLocalizado,
  criar: criarArquivoNoProjeto,
};

const QUEBRAS = { LF: '\n', CRLF: '\r\n', CR: '\r' } as const;

export interface OpcoesDeSalvar {
  modo?: ModoDeSalvar | undefined;
  atributos?: AtributosParaRecriar | undefined;
}

export interface ConferenciaDoDisco {
  /** `indefinido`: não deu para saber (arquivo sem aba, erro de leitura que não é "não encontrado"): quem pergunta não faz nada. */
  estado: 'igual' | 'alterado' | 'apagado' | 'indefinido';
  /** Identifica o conteúdo visto, para a mesma alteração não ser avisada duas vezes. */
  marca: string;
}

const INDEFINIDO: ConferenciaDoDisco = { estado: 'indefinido', marca: '' };
const APAGADO: ConferenciaDoDisco = { estado: 'apagado', marca: 'apagado' };
const IGUAL: ConferenciaDoDisco = { estado: 'igual', marca: '' };

export interface PedidoDeArquivo {
  projetoId: string;
  /** Raiz real do projeto, vinda do serviço de projetos (nunca da interface). */
  raiz: string;
  relativo: string;
}

export interface ServicoDoEditor {
  abrir(pedido: PedidoDeArquivo, sinal?: AbortSignal): Promise<Resultado<ArquivoAberto>>;
  /** Lê de novo um arquivo que já tem aba: o que foi lido passa a ser a versão conhecida (R-03.8). */
  recarregar(pedido: PedidoDeArquivo, sinal?: AbortSignal): Promise<Resultado<ArquivoAberto>>;
  salvar(pedido: PedidoDeArquivo, texto: string, base: VersaoDoDisco, opcoes?: OpcoesDeSalvar): Promise<Resultado<ArquivoSalvo>>;
  /** As chaves dos arquivos do projeto que têm aba. */
  abertosDe(projetoId: string): string[];
  /** Compara o disco com a versão conhecida do arquivo aberto (R-03.8, R-03.9). Mudança só de data, com o conteúdo igual, é `igual`. */
  conferir(pedido: PedidoDeArquivo): Promise<ConferenciaDoDisco>;
  /** A aba fechou. Só o texto do relativo é usado (o arquivo pode nem existir mais). */
  fechar(projetoId: string, relativo: string): void;
  /** Projeto que saiu da barra: as abas dele se foram. */
  esquecerProjeto(projetoId: string): void;
  /** A última versão que o Mimic leu ou gravou do arquivo aberto; `null` se não está aberto. */
  versaoConhecida(projetoId: string, chave: string): VersaoDoDisco | null;
  /** Há gravação do Mimic em andamento neste arquivo. */
  gravando(projetoId: string, chave: string): boolean;
}

export const hashDe = (bytes: Uint8Array): string => createHash('sha256').update(bytes).digest('hex');

const naoEditavel = <T>() => falha<T>('ENTRADA_INVALIDA', 'O arquivo em disco não é um texto editável.');

/**
 * Monta os bytes novos a partir do que está em disco (que acabou de ser conferido contra a base, então é a base): mesma marca
 * de UTF-8, e cada linha com o fim que tinha (`finsDoTextoNovo`). O texto novo é dividido pelas mesmas quebras que o editor
 * reconhece; quebra final e espaços saem exatamente como vieram.
 */
function comporBytes(atual: Uint8Array, texto: string): Resultado<{ bytes: Uint8Array; salvo: Omit<ArquivoSalvo, 'versao'> }> {
  // As mesmas condições que abrem o arquivo somente leitura (R-03.5) impedem gravar por cima dele.
  if (atual.byteLength > LIMITE_PARA_EDITAR_BYTES) return naoEditavel();
  const decodificado = decodificarParaGravar(atual);
  if (decodificado === null) return naoEditavel();
  if (temLinhaAcimaDe(atual, LIMITE_DA_LINHA_BYTES)) return naoEditavel();
  const novas = dividirEmLinhas(texto).linhas;
  const fins = finsDoTextoNovo(dividirEmLinhas(decodificado.texto), novas);
  return ok({ bytes: codificarParaGravar(recompor(novas, fins), decodificado.bom), salvo: { bom: decodificado.bom, ...resumoDosFins(fins) } });
}

export function criarServicoDoEditor(disco: DiscoDoEditor = DISCO_REAL): ServicoDoEditor {
  /** Arquivos abertos em abas: `projetoId` + chave → a última versão lida ou gravada pelo Mimic. */
  const abertos = new Map<string, VersaoDoDisco>();
  /** A última gravação pedida de cada arquivo: a seguinte só começa quando ela termina (R-03.6). */
  const filas = new Map<string, Promise<unknown>>();
  // A chave não tem quebra de linha (o relativo validado não aceita caractere de controle): o separador não se confunde.
  const id = (projetoId: string, chave: string): string => `${projetoId}\n${chave}`;

  const naFila = <T>(idDoArquivo: string, fazer: () => Promise<T>): Promise<T> => {
    const anterior = filas.get(idDoArquivo) ?? Promise.resolve();
    const esta = anterior.then(fazer, fazer);
    const marca = esta.catch(() => undefined);
    filas.set(idDoArquivo, marca);
    void marca.then(() => {
      if (filas.get(idDoArquivo) === marca) filas.delete(idDoArquivo);
    });
    return esta;
  };

  const ler = async ({ projetoId, raiz, relativo }: PedidoDeArquivo, sinal: AbortSignal | undefined, trocarAVersao: boolean): Promise<Resultado<ArquivoAberto>> => {
      const local = await disco.localizar(raiz, relativo);
      if (!local.ok) return local;
      const { relativo: real, chave } = local.valor;
      const lido = await disco.ler(local.valor, LIMITE_PARA_ABRIR_BYTES, sinal);
      if (!lido.ok) return lido;
      if (lido.valor.bytes === null) return ok({ tipo: 'grande-demais', relativo: real, chave });
      const analise = analisarBytes(lido.valor.bytes);
      if (analise.tipo === 'binario') return ok({ tipo: 'nao-exibivel', relativo: real, chave, motivo: 'binario' });
      const versao: VersaoDoDisco = { tamanho: lido.valor.tamanho, modificadoEm: lido.valor.modificadoEm, hash: hashDe(lido.valor.bytes) };
      // Arquivo que já tem aba (a interface vai só ativá-la, R-03.1) mantém a versão conhecida: é a base daquela aba.
      const idDoArquivo = id(projetoId, chave);
      // Na recarga (R-03.8) o que foi lido passa a ser a base da aba, então a versão conhecida é trocada.
      if (trocarAVersao || !abertos.has(idDoArquivo)) abertos.set(idDoArquivo, versao);
      const { tipo, texto, codificacao, bom, fimDeLinha, misto, somenteLeitura } = analise;
      return ok({ tipo, relativo: real, chave, texto, codificacao, bom, fimDeLinha, misto, somenteLeitura, versao });
  };

  /** Recria o arquivo apagado (R-03.9): todas as quebras viram a da aba, porque o disco não tem mais as de cada linha. */
  const recriar = (projetoId: string, raiz: string, relativo: string, texto: string, atributos: AtributosParaRecriar | undefined): Promise<Resultado<ArquivoSalvo>> => {
    const idDoArquivo = id(projetoId, relativo.toLowerCase());
    return naFila(idDoArquivo, async (): Promise<Resultado<ArquivoSalvo>> => {
      const fimDeLinha = atributos?.fimDeLinha ?? 'LF';
      const bom = atributos?.bom ?? false;
      const bytes = codificarParaGravar(dividirEmLinhas(texto).linhas.join(QUEBRAS[fimDeLinha]), bom);
      const criado = await disco.criar(raiz, relativo, bytes);
      if (!criado.ok) return criado;
      const versao: VersaoDoDisco = { tamanho: criado.valor.tamanho, modificadoEm: criado.valor.modificadoEm, hash: hashDe(bytes) };
      abertos.set(idDoArquivo, versao);
      return ok({ versao, bom, fimDeLinha, misto: false });
    });
  };

  return {
    abrir: (pedido, sinal) => ler(pedido, sinal, false),
    recarregar: (pedido, sinal) => ler(pedido, sinal, true),

    async salvar({ projetoId, raiz, relativo }, texto, base, opcoes = {}) {
      const modo = opcoes.modo ?? 'conferir';
      const local = await disco.localizar(raiz, relativo);
      if (!local.ok) {
        // Só o pedido explícito de recriar cria arquivo que não existe (D-057): o salvamento automático nunca manda esse modo.
        if (modo === 'recriar' && local.erro.codigo === 'NAO_ENCONTRADO') return recriar(projetoId, raiz, relativo, texto, opcoes.atributos);
        return local;
      }
      // "Recriar" com o arquivo de volta no disco confere a base, como uma gravação comum: nada é sobrescrito sem aviso.
      const semConferir = modo === 'sobrescrever';
      const idDoArquivo = id(projetoId, local.valor.chave);
      return naFila(idDoArquivo, async (): Promise<Resultado<ArquivoSalvo>> => {
        // Num objeto porque quem preenche é a função passada ao disco (pode rodar mais de uma vez, sempre com o mesmo resultado).
        const composicao: { salvo: Omit<ArquivoSalvo, 'versao'> | null } = { salvo: null };
        // Acima do tamanho da base nem se lê: o disco já não é a base. Abaixo ou igual, quem decide é o hash (D-048). O tamanho
        // vem da interface: o teto do que é editável limita o que se lê por causa dele.
        const gravado = await disco.substituir(local.valor, semConferir ? LIMITE_PARA_EDITAR_BYTES : Math.min(base.tamanho, LIMITE_PARA_EDITAR_BYTES), (atual) => {
          if (atual === null) return semConferir ? naoEditavel() : falha('CONFLITO_DISCO');
          if (!semConferir && hashDe(atual) !== base.hash) return falha('CONFLITO_DISCO');
          const composto = comporBytes(atual, texto);
          if (!composto.ok) return composto;
          composicao.salvo = composto.valor.salvo;
          return ok(composto.valor.bytes);
        });
        if (!gravado.ok) return gravado;
        const { salvo } = composicao;
        if (salvo === null) return falha('INESPERADO');
        const versao: VersaoDoDisco = { tamanho: gravado.valor.tamanho, modificadoEm: gravado.valor.modificadoEm, hash: hashDe(gravado.valor.bytes) };
        // Antes de responder: o evento de disco desta gravação já encontra a versão nova como a conhecida.
        abertos.set(idDoArquivo, versao);
        return ok({ versao, ...salvo });
      });
    },

    fechar(projetoId, relativo) {
      const valido = validarRelativo(relativo);
      if (valido.ok) abertos.delete(id(projetoId, valido.valor.toLowerCase()));
    },

    esquecerProjeto(projetoId) {
      const prefixo = `${projetoId}\n`;
      for (const idDoArquivo of [...abertos.keys()]) if (idDoArquivo.startsWith(prefixo)) abertos.delete(idDoArquivo);
    },

    abertosDe(projetoId) {
      const prefixo = `${projetoId}\n`;
      return [...abertos.keys()].filter((idDoArquivo) => idDoArquivo.startsWith(prefixo)).map((idDoArquivo) => idDoArquivo.slice(prefixo.length));
    },

    async conferir({ projetoId, raiz, relativo }) {
      const idDoArquivo = id(projetoId, relativo.toLowerCase());
      const conhecida = abertos.get(idDoArquivo);
      if (!conhecida) return INDEFINIDO;
      const sumiu = (codigo: string): ConferenciaDoDisco => (codigo === 'NAO_ENCONTRADO' ? APAGADO : INDEFINIDO);
      const local = await disco.localizar(raiz, relativo);
      if (!local.ok) return sumiu(local.erro.codigo);
      const agora = await disco.estado(local.valor);
      if (!agora.ok) return sumiu(agora.erro.codigo);
      // Tamanho e data iguais aos da última leitura ou gravação do Mimic: nem lê (é o caso de quase todo evento).
      if (agora.valor.tamanho === conhecida.tamanho && agora.valor.modificadoEm === conhecida.modificadoEm) return IGUAL;
      const lido = await disco.ler(local.valor, LIMITE_PARA_ABRIR_BYTES);
      if (!lido.ok) return sumiu(lido.erro.codigo);
      if (lido.valor.bytes === null) return { estado: 'alterado', marca: `tamanho:${lido.valor.tamanho}` };
      const hash = hashDe(lido.valor.bytes);
      if (hash !== conhecida.hash) return { estado: 'alterado', marca: hash };
      // Mudança só de data não gera nada (R-03.8); a data nova fica como atalho, se o Mimic não gravou nesse meio-tempo.
      if (abertos.get(idDoArquivo) === conhecida) abertos.set(idDoArquivo, { ...conhecida, modificadoEm: lido.valor.modificadoEm });
      return IGUAL;
    },

    versaoConhecida: (projetoId, chave) => abertos.get(id(projetoId, chave)) ?? null,
    gravando: (projetoId, chave) => filas.has(id(projetoId, chave)),
  };
}
