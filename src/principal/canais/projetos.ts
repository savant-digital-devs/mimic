// Canais de projetos, da árvore mínima, dos avisos e de `app.estado` (plano 03, tarefa 8), sobre o `ServicoDeProjetos`.
// A interface só manda ids e caminho relativo (D-050): a pasta para abrir ou localizar vem do seletor que o principal abre
// (`Sistema.escolherPasta`), e a raiz para listar ou mostrar no Explorer vem de `servico.raizDe`, só de projeto aberto e
// disponível. Toda leitura de pasta de projeto passa por `comPrazo` (D-105): tempo esgotado deixa o projeto indisponível.
import {
  appEstado,
  arvoreListar,
  avisosDispensar,
  avisosListar,
  avisosNovo,
  projetosAbrir,
  projetosAtivar,
  projetosFechar,
  projetosGuardarInterface,
  projetosListar,
  projetosLocalizarPasta,
  projetosMostrarNoExplorer,
  projetosMudarCor,
  projetosMudou,
  projetosRemoverDaLista,
  projetosRenomear,
  projetosTentarDeNovo,
} from '../../compartilhado/canais-projetos';
import { falha, motivoDe, ok, type Resultado } from '../../compartilhado/erros';
import { LIMITE_DA_ARVORE_MINIMA, type VisaoDosProjetos } from '../../compartilhado/projetos/visao';
import { pastaIndisponivel } from '../../compartilhado/textos';
import { validarRelativo } from '../arquivos/confinar';
import { listarNoProjeto, type EntradaDeListagem } from '../arquivos/operacoes';
import { comPrazo, PRAZO_PADRAO_MS } from '../arquivos/prazo';
import type { ListaDeAvisos } from '../projetos/avisos';
import type { ServicoDeProjetos } from '../projetos/servico';
import type { Sistema } from '../sistema/sistema';
import type { Registro } from './registrar';

/** O que os canais usam do serviço de projetos. */
export type ServicoParaCanais = Pick<
  ServicoDeProjetos,
  | 'visao'
  | 'aoMudar'
  | 'abrirCaminho'
  | 'ativar'
  | 'fechar'
  | 'removerDaLista'
  | 'tentarDeNovo'
  | 'localizar'
  | 'renomear'
  | 'mudarCor'
  | 'guardarInterface'
  | 'marcarIndisponivel'
  | 'esperarVerificacao'
  | 'raizDe'
>;

export interface DependenciasDosCanaisDeProjetos {
  servico: ServicoParaCanais;
  sistema: Pick<Sistema, 'escolherPasta' | 'mostrarNoExplorer'>;
  avisos: Pick<ListaDeAvisos, 'acrescentar' | 'listar' | 'dispensar' | 'aoNovo'>;
  /** RG-5: detecção feita uma vez na partida; o canal espera por ela. */
  administrador(): Promise<boolean>;
  /** A listagem confinada à pasta do projeto (padrão: `listarNoProjeto`). Os testes trocam a borda. */
  listar?: (raizReal: string, relativo: string) => Promise<Resultado<EntradaDeListagem[]>>;
  /** Prazo da leitura da árvore (padrão: 2 s, D-105). */
  prazoMs?: number;
  /** Chamado a cada `projetos.mudou` (a cor da barra de título é do principal, tarefa 10). */
  aoMudarProjetos?: (visao: VisaoDosProjetos) => void;
}

/** Ordem da árvore mínima: pastas antes, depois por nome (pt-BR, números em ordem natural). */
const COLACAO = new Intl.Collator('pt-BR', { numeric: true });
const PESO: Record<EntradaDeListagem['tipo'], number> = { pasta: 0, arquivo: 1, outro: 1 };

/** R-02.1: `.git` (pasta ou arquivo, em qualquer nível) não aparece; no Windows o nome não diferencia maiúsculas. */
const escondido = (nome: string): boolean => nome.toLowerCase() === '.git';

/** Ordena, tira o que a árvore não mostra (R-02.1) e corta no limite; `total` conta o que seria mostrado. */
export function ordenarECortar(
  entradas: readonly Pick<EntradaDeListagem, 'nome' | 'tipo'>[],
  limite: number = LIMITE_DA_ARVORE_MINIMA,
): { itens: Pick<EntradaDeListagem, 'nome' | 'tipo'>[]; total: number } {
  const visiveis = entradas.filter((e) => !escondido(e.nome));
  const ordenadas = visiveis.sort((a, b) => PESO[a.tipo] - PESO[b.tipo] || COLACAO.compare(a.nome, b.nome));
  return { itens: ordenadas.slice(0, limite).map(({ nome, tipo }) => ({ nome, tipo })), total: visiveis.length };
}

const nulo = (resultado: Resultado<unknown>): Resultado<null> => (resultado.ok ? ok(null) : resultado);

/** Caminho de rede ou de dispositivo: o Explorer não o recebe (R-07.4). */
const deRede = (caminho: string): boolean => /^[\\/]{2}/.test(caminho);

export function instalarIpcDeProjetos(registro: Registro, deps: DependenciasDosCanaisDeProjetos): void {
  const { servico, sistema, avisos } = deps;
  const listar = deps.listar ?? ((raiz: string, relativo: string) => listarNoProjeto(raiz, relativo));
  const prazoMs = deps.prazoMs ?? PRAZO_PADRAO_MS;

  const mudou = registro.emissor(projetosMudou);
  servico.aoMudar((visao) => {
    mudou.paraTodos(visao);
    deps.aoMudarProjetos?.(visao);
  });
  const novo = registro.emissor(avisosNovo);
  avisos.aoNovo((aviso) => novo.paraTodos(aviso));

  const projetoNaVisao = (projetoId: string) => servico.visao().projetos.find((p) => p.id === projetoId);

  /**
   * Um seletor de pasta por vez, para abrir e para localizar (R-06.10): com um aberto, outro pedido responde `null` sem
   * abrir nada, e a pasta escolhida vai só para o pedido que abriu o seletor.
   */
  let seletorAberto = false;
  async function comSeletor<T>(usar: (caminho: string) => Promise<Resultado<T>>): Promise<Resultado<T | null>> {
    if (seletorAberto) return ok(null);
    seletorAberto = true;
    let caminho: string | null;
    try {
      caminho = await sistema.escolherPasta();
    } finally {
      seletorAberto = false;
    }
    if (caminho === null) return ok(null);
    return usar(caminho);
  }

  registro.registrarCanal(appEstado, async () => ok({ administrador: await deps.administrador() }));

  registro.registrarCanal(projetosListar, () => ok(servico.visao()));

  registro.registrarCanal(projetosAbrir, () => comSeletor((caminho) => servico.abrirCaminho(caminho)));

  registro.registrarCanal(projetosAtivar, async ({ projetoId }) => nulo(await servico.ativar(projetoId)));
  registro.registrarCanal(projetosFechar, async ({ projetoId }) => nulo(await servico.fechar(projetoId)));
  registro.registrarCanal(projetosRemoverDaLista, async ({ projetoId }) => nulo(await servico.removerDaLista(projetoId)));
  registro.registrarCanal(projetosTentarDeNovo, async ({ projetoId }) => nulo(await servico.tentarDeNovo(projetoId)));

  registro.registrarCanal(projetosLocalizarPasta, async ({ projetoId }) => {
    // Projeto que não está aberto não abre seletor.
    if (!projetoNaVisao(projetoId)) return falha('NAO_ENCONTRADO');
    return nulo(await comSeletor((caminho) => servico.localizar(projetoId, caminho)));
  });

  registro.registrarCanal(projetosMostrarNoExplorer, async ({ projetoId }) => {
    if (!projetoNaVisao(projetoId)) return falha('NAO_ENCONTRADO');
    // D-138 (4): projeto ainda verificando espera a verificação (a sonda a limita) e decide pelo estado em que ela terminou.
    await servico.esperarVerificacao(projetoId);
    const projeto = projetoNaVisao(projetoId);
    if (!projeto) return falha('NAO_ENCONTRADO');
    const raiz = servico.raizDe(projetoId, projeto.pastaId);
    if (raiz === null) {
      // Indisponível: a mensagem de pasta indisponível, com o motivo que o projeto mostra.
      avisos.acrescentar({ nivel: 'erro', texto: pastaIndisponivel(projeto.caminho, projeto.motivo ?? motivoDe('UNIDADE_INDISPONIVEL')) });
      return ok(null);
    }
    if (deRede(raiz)) {
      // R-07.4: pasta que não é local não vai ao Explorer, e o estado do projeto não muda.
      avisos.acrescentar({ nivel: 'erro', texto: pastaIndisponivel(projeto.caminho, motivoDe('UNIDADE_INDISPONIVEL')) });
      return ok(null);
    }
    const mostrado = await sistema.mostrarNoExplorer(raiz);
    if (!mostrado.ok) {
      const { codigo } = mostrado.erro;
      if (codigo === 'TEMPO_ESGOTADO' || codigo === 'NAO_ENCONTRADO') await servico.marcarIndisponivel(projetoId, codigo);
      // R-07.4 e D-134: a mensagem de pasta indisponível, também com o projeto fora do ativo (onde a área não aparece).
      avisos.acrescentar({ nivel: 'erro', texto: pastaIndisponivel(projeto.caminho, motivoDe(codigo === 'CONFLITO_DISCO' ? 'INESPERADO' : codigo)) });
    }
    return nulo(mostrado);
  });

  registro.registrarCanal(projetosRenomear, async ({ projetoId, nome }) => nulo(await servico.renomear(projetoId, nome)));
  registro.registrarCanal(projetosMudarCor, async ({ projetoId, cor }) => nulo(await servico.mudarCor(projetoId, cor)));
  registro.registrarCanal(projetosGuardarInterface, async ({ projetoId, ...parcial }) => nulo(await servico.guardarInterface(projetoId, parcial)));

  registro.registrarCanal(arvoreListar, async ({ projetoId, pastaId, relativo }) => {
    // O texto do relativo é validado antes de tudo: nada inválido chega a perguntar a raiz nem ao disco.
    const valido = validarRelativo(relativo);
    if (!valido.ok) return valido;
    const raiz = servico.raizDe(projetoId, pastaId);
    if (raiz === null) return falha('NAO_ENCONTRADO', 'Projeto ou pasta não encontrado.');
    const lido = await comPrazo(() => listar(raiz, valido.valor), prazoMs);
    if (!lido.ok) {
      const { codigo } = lido.erro;
      // D-105: tempo esgotado em qualquer leitura; "não encontrado" só quando é a própria raiz que sumiu (D-125).
      if (codigo === 'TEMPO_ESGOTADO' || (codigo === 'NAO_ENCONTRADO' && valido.valor === '')) await servico.marcarIndisponivel(projetoId, codigo);
      return lido;
    }
    return ok(ordenarECortar(lido.valor));
  });

  registro.registrarCanal(avisosListar, () => ok(avisos.listar()));
  registro.registrarCanal(avisosDispensar, ({ id }) => {
    avisos.dispensar(id);
    return ok(null);
  });
}
