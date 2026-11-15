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
  type VersaoDoDisco,
} from '../../compartilhado/editor/contrato';
import { falha, ok, type Resultado } from '../../compartilhado/erros';
import {
  lerArquivoLocalizado,
  localizarArquivo,
  substituirArquivo,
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
}

const DISCO_REAL: DiscoDoEditor = {
  localizar: localizarArquivo,
  ler: lerArquivoLocalizado,
  substituir: (local, lerAte, compor) => substituirArquivo(local, lerAte, compor),
};

export interface PedidoDeArquivo {
  projetoId: string;
  /** Raiz real do projeto, vinda do serviço de projetos (nunca da interface). */
  raiz: string;
  relativo: string;
}

export interface ServicoDoEditor {
  abrir(pedido: PedidoDeArquivo, sinal?: AbortSignal): Promise<Resultado<ArquivoAberto>>;
  salvar(pedido: PedidoDeArquivo, texto: string, base: VersaoDoDisco): Promise<Resultado<ArquivoSalvo>>;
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

  return {
    async abrir({ projetoId, raiz, relativo }, sinal) {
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
      if (!abertos.has(idDoArquivo)) abertos.set(idDoArquivo, versao);
      const { tipo, texto, codificacao, bom, fimDeLinha, misto, somenteLeitura } = analise;
      return ok({ tipo, relativo: real, chave, texto, codificacao, bom, fimDeLinha, misto, somenteLeitura, versao });
    },

    async salvar({ projetoId, raiz, relativo }, texto, base) {
      const local = await disco.localizar(raiz, relativo);
      if (!local.ok) return local;
      const idDoArquivo = id(projetoId, local.valor.chave);
      return naFila(idDoArquivo, async (): Promise<Resultado<ArquivoSalvo>> => {
        // Num objeto porque quem preenche é a função passada ao disco (pode rodar mais de uma vez, sempre com o mesmo resultado).
        const composicao: { salvo: Omit<ArquivoSalvo, 'versao'> | null } = { salvo: null };
        // Acima do tamanho da base nem se lê: o disco já não é a base. Abaixo ou igual, quem decide é o hash (D-048). O tamanho
        // vem da interface: o teto do que é editável limita o que se lê por causa dele.
        const gravado = await disco.substituir(local.valor, Math.min(base.tamanho, LIMITE_PARA_EDITAR_BYTES), (atual) => {
          if (atual === null || hashDe(atual) !== base.hash) return falha('CONFLITO_DISCO');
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

    versaoConhecida: (projetoId, chave) => abertos.get(id(projetoId, chave)) ?? null,
    gravando: (projetoId, chave) => filas.has(id(projetoId, chave)),
  };
}
