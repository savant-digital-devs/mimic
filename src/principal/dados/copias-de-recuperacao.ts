// Cópias de recuperação do texto não salvo (F-13, D-059, D-188): um arquivo por aba suja em `<dados>\recuperacao\`, dentro da
// pasta de dados do Mimic e nunca na pasta do projeto (R-13.4). O nome do arquivo é um hash do projeto e da identidade do
// arquivo (nada do caminho aparece no nome), e o conteúdo é JSON com o projeto, o relativo, a base do disco e o texto.
// Gravação atômica (temporário + renomear), uma por arquivo de cada vez; disco e relógio injetáveis. Nada do conteúdo vai ao
// log: quem chama só recebe o código do contrato da falha.
//
// "Pendente" é a cópia que já estava no disco quando a interface carregou (sobrou de uma sessão que não terminou normalmente,
// ou de antes de recarregar a interface): ela é oferecida no diálogo de R-13.2 e não é apagada pelo fechamento normal
// enquanto a pessoa não decidir ("Recuperar" faz a aba voltar a guardar a cópia; "Descartar" a apaga).
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { z } from 'zod';
import { EsquemaVersaoDoDisco } from '../../compartilhado/canais-editor';
import { LIMITE_DE_COPIAS_DE_RECUPERACAO, LIMITE_DO_TEXTO_A_SALVAR, type CopiaDeRecuperacao, type ResumoDaCopia } from '../../compartilhado/editor/contrato';
import { falha, ok, type Resultado } from '../../compartilhado/erros';
import { resultadoDeErroDeDisco } from '../arquivos/erro-de-disco';
import { discoReal, type DiscoDoArmazem } from './armazem';

/** Subpasta das cópias dentro da pasta de dados. */
export function pastaDasCopiasDeRecuperacao(pastaDados: string): string {
  return join(pastaDados, 'recuperacao');
}

const VERSAO_DA_COPIA = 1;
const TENTATIVAS = 3;
const NOME_DA_COPIA = /^[0-9a-f]{32}\.json$/;

// O que está no disco é hostil até prova em contrário: cópia que não passa aqui é ignorada e apagada.
const EsquemaDoArquivo = z.strictObject({
  versaoEsquema: z.literal(VERSAO_DA_COPIA),
  projetoId: z.string().min(1).max(128),
  pastaId: z.string().min(1).max(128),
  relativo: z.string().max(4_096),
  chave: z.string().max(4_096),
  texto: z.string().max(LIMITE_DO_TEXTO_A_SALVAR),
  base: EsquemaVersaoDoDisco,
  guardadaEm: z.number(),
});

export interface OpcoesDasCopias {
  /** A pasta das cópias (`pastaDasCopiasDeRecuperacao`). */
  pasta: string;
  disco?: DiscoDoArmazem;
  /** Relógio de `guardadaEm` (milissegundos). */
  agora?: () => number;
  /** Espera entre tentativas de renomear (arquivo em uso). Os testes passam uma espera imediata. */
  esperar?: (ms: number) => Promise<void>;
}

export interface CopiasDeRecuperacao {
  /** Guarda ou troca a cópia do arquivo. A falha volta como código do contrato (o errno já foi ao log por `erro-de-disco`). */
  guardar(copia: CopiaDeRecuperacao): Promise<Resultado<null>>;
  /** Apaga a cópia do arquivo, pendente ou não. Sem cópia, não faz nada. */
  descartar(projetoId: string, chave: string): Promise<void>;
  /** Lê o que há no disco e marca tudo como pendente (uma vez por carga da interface). Só as cópias dos projetos pedidos voltam. */
  listar(projetos: ReadonlySet<string>): Promise<ResumoDaCopia[]>;
  ler(projetoId: string, chave: string): Promise<CopiaDeRecuperacao | null>;
  /** O projeto saiu da barra (fechado ou removido da lista, depois do diálogo de F-14): as cópias dele somem. */
  esquecerProjeto(projetoId: string): Promise<void>;
  /** Fechamento normal (CA-13.3): apaga todas as cópias, menos as pendentes de decisão. */
  limparAoSair(): Promise<void>;
}

const esperarDeVerdade = (ms: number) => new Promise<void>((resolver) => setTimeout(resolver, ms));
const eTransitorio = (erro: unknown): boolean => ['EBUSY', 'EPERM'].includes(String((erro as { code?: unknown } | null)?.code));
const eAusente = (erro: unknown): boolean => (erro as { code?: unknown } | null)?.code === 'ENOENT';

/** O nome do arquivo da cópia: nada do projeto nem do caminho aparece nele. */
export function idDaCopia(projetoId: string, chave: string): string {
  return createHash('sha256').update(`${projetoId}\0${chave}`).digest('hex').slice(0, 32);
}

export function criarCopiasDeRecuperacao(opcoes: OpcoesDasCopias): CopiasDeRecuperacao {
  const { pasta } = opcoes;
  const disco = opcoes.disco ?? discoReal;
  const agora = opcoes.agora ?? Date.now;
  const esperar = opcoes.esperar ?? esperarDeVerdade;
  /** As cópias que se sabe estarem no disco (id → projeto), para apagar por projeto e na saída sem ler a pasta de novo. */
  const conhecidas = new Map<string, string>();
  const pendentes = new Set<string>();
  let saindo = false;
  /** Uma operação por cópia de cada vez: guardar e apagar a mesma cópia nunca se cruzam. */
  const filas = new Map<string, Promise<unknown>>();

  const caminhoDe = (id: string): string => join(pasta, `${id}.json`);

  function naFila<T>(id: string, operacao: () => Promise<T>): Promise<T> {
    const anterior = filas.get(id) ?? Promise.resolve();
    const proxima = anterior.then(operacao, operacao);
    const marcador = proxima.catch(() => undefined).finally(() => {
      if (filas.get(id) === marcador) filas.delete(id);
    });
    filas.set(id, marcador);
    return proxima;
  }

  async function apagar(id: string): Promise<void> {
    conhecidas.delete(id);
    pendentes.delete(id);
    // Apagar é conforto: a cópia que sobrar é oferecida de novo na próxima abertura, e a pessoa a descarta lá.
    await disco.apagar(caminhoDe(id)).catch(() => undefined);
  }

  async function gravar(id: string, bytes: Buffer): Promise<void> {
    const destino = caminhoDe(id);
    const temporario = `${destino}.tmp`;
    try {
      await disco.criarPasta(pasta);
      await disco.escrever(temporario, bytes);
      for (let tentativa = 1; ; tentativa += 1) {
        try {
          await disco.renomear(temporario, destino);
          return;
        } catch (erro) {
          if (!eTransitorio(erro) || tentativa === TENTATIVAS) throw erro;
          await esperar(50 * tentativa);
        }
      }
    } catch (erro) {
      await disco.apagar(temporario).catch(() => undefined);
      throw erro;
    }
  }

  async function lerArquivo(id: string): Promise<z.infer<typeof EsquemaDoArquivo> | null> {
    let bytes: Buffer;
    try {
      bytes = await disco.ler(caminhoDe(id));
    } catch {
      return null;
    }
    try {
      const lido = EsquemaDoArquivo.safeParse(JSON.parse(bytes.toString('utf8')));
      // O nome tem de ser o do conteúdo: arquivo copiado ou renomeado à mão não vale como cópia de outro arquivo.
      return lido.success && idDaCopia(lido.data.projetoId, lido.data.chave) === id ? lido.data : null;
    } catch {
      return null;
    }
  }

  return {
    guardar(copia) {
      const id = idDaCopia(copia.projetoId, copia.chave);
      return naFila(id, async () => {
        // Depois do fechamento normal confirmado nada mais é guardado: a cópia de uma aba que a pessoa já decidiu salvar ou
        // descartar não pode reaparecer na próxima abertura (CA-13.3).
        if (saindo) return ok(null);
        if (!conhecidas.has(id) && conhecidas.size >= LIMITE_DE_COPIAS_DE_RECUPERACAO) return falha('INESPERADO', 'Há cópias de recuperação demais.');
        const bytes = Buffer.from(JSON.stringify({ versaoEsquema: VERSAO_DA_COPIA, ...copia, guardadaEm: agora() }), 'utf8');
        try {
          await gravar(id, bytes);
        } catch (erro) {
          return resultadoDeErroDeDisco<null>(erro);
        }
        conhecidas.set(id, copia.projetoId);
        // A aba voltou a existir com este texto (foi recuperada, ou é desta sessão): o fechamento normal já pode apagá-la.
        pendentes.delete(id);
        return ok(null);
      });
    },

    descartar(projetoId, chave) {
      const id = idDaCopia(projetoId, chave);
      return naFila(id, () => apagar(id));
    },

    async listar(projetos) {
      let nomes: string[];
      try {
        nomes = await disco.listar(pasta);
      } catch (erro) {
        // Pasta que ainda não existe: nunca houve cópia. Outra falha de leitura: nada a oferecer agora, nada é apagado.
        if (!eAusente(erro)) await resultadoDeErroDeDisco(erro);
        return [];
      }
      const resumos: ResumoDaCopia[] = [];
      for (const nome of nomes.sort()) {
        // Temporário que sobrou de uma gravação interrompida: lixo.
        if (nome.endsWith('.json.tmp')) await disco.apagar(join(pasta, nome)).catch(() => undefined);
        if (!NOME_DA_COPIA.test(nome)) continue;
        const id = nome.slice(0, 32);
        const copia = await naFila(id, () => lerArquivo(id));
        if (copia === null) {
          await naFila(id, () => apagar(id));
          continue;
        }
        conhecidas.set(id, copia.projetoId);
        pendentes.add(id);
        // Cópia de projeto que não está na barra não é oferecida (não há onde abrir a aba), mas fica guardada: se o projeto
        // voltar à barra antes de um fechamento normal apagá-la, ela aparece.
        if (projetos.has(copia.projetoId)) resumos.push({ projetoId: copia.projetoId, pastaId: copia.pastaId, relativo: copia.relativo, chave: copia.chave });
      }
      return resumos.slice(0, LIMITE_DE_COPIAS_DE_RECUPERACAO);
    },

    ler(projetoId, chave) {
      const id = idDaCopia(projetoId, chave);
      return naFila(id, async () => {
        const copia = await lerArquivo(id);
        if (copia === null) return null;
        const { projetoId: projeto, pastaId, relativo, chave: identidade, texto, base } = copia;
        return { projetoId: projeto, pastaId, relativo, chave: identidade, texto, base };
      });
    },

    async esquecerProjeto(projetoId) {
      const ids = [...conhecidas].filter(([, dono]) => dono === projetoId).map(([id]) => id);
      await Promise.all(ids.map((id) => naFila(id, () => apagar(id))));
    },

    async limparAoSair() {
      saindo = true;
      // Uma cópia que estava sendo gravada agora entra na lista antes de ela ser lida: nenhuma escapa da limpeza.
      await Promise.all([...filas.values()]);
      const ids = [...conhecidas.keys()].filter((id) => !pendentes.has(id));
      await Promise.all(ids.map((id) => naFila(id, () => apagar(id))));
    },
  };
}
