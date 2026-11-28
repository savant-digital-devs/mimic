// Canais de projetos, dos avisos e de `app.estado` (plano 03, tarefa 8), sobre o `ServicoDeProjetos`. A interface só manda
// ids (D-050): a pasta para abrir ou localizar vem do seletor que o principal abre (`Sistema.escolherPasta`), e a raiz para
// mostrar no Explorer vem de `servico.raizDe`, só de projeto aberto e disponível. A árvore tem canais próprios (`arvore.ts`).
import {
  MAXIMO_DE_OWNERS_POR_PERFIL,
  MAXIMO_DE_PERFIS_NA_LISTA,
  perfisListar,
  appEstado,
  avisosDispensar,
  avisosListar,
  avisosNovo,
  pastasAbrir,
  pastasCancelarProcura,
  pastasProcurar,
  pastasProgresso,
  projetosAdicionarA,
  projetosAtivar,
  projetosConfiar,
  projetosFechar,
  projetosManterRestrito,
  projetosRevogarConfianca,
  projetosGuardarInterface,
  projetosListar,
  projetosLocalizarPasta,
  projetosMostrarNoExplorer,
  projetosMoverPara,
  projetosMudarCor,
  projetosMudou,
  projetosRemoverDaLista,
  projetosRenomear,
  projetosTentarDeNovo,
  workspacesAtivar,
  workspacesConfigurar,
  workspacesCriar,
  workspacesDefinirPerfil,
  workspacesFechar,
} from '../../compartilhado/canais-projetos';
import { randomUUID } from 'node:crypto';
import { win32 } from 'node:path';
import { falha, motivoDe, ok, type Resultado } from '../../compartilhado/erros';
import type { VisaoDosProjetos } from '../../compartilhado/projetos/visao';
import { pastaIndisponivel } from '../../compartilhado/textos';
import type { ServicoDePerfis } from '../identidade/perfis';
import type { ListaDeAvisos } from '../projetos/avisos';
import type { ServicoDeProjetos } from '../projetos/servico';
import type { Sistema } from '../sistema/sistema';
import { EscolhasDePasta } from '../workspaces/escolhas-de-pasta';
import type { ProcuraFeita } from '../workspaces/resultados-de-procura';
import type { Registro } from './registrar';

/** O que os canais usam do serviço de projetos. */
export type ServicoParaCanais = Pick<
  ServicoDeProjetos,
  | 'visao'
  | 'aoMudar'
  | 'classificar'
  | 'adicionarProjeto'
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
  /** Confiança na pasta (R-15.8): os canais `projetos.confiar`, `projetos.revogarConfianca` e `projetos.manterRestrito`. */
  confianca?: Pick<ServicoDeProjetos, 'confiar' | 'revogarConfianca' | 'manterRestrito'>;
  /** Workspaces (F-17): `workspaces.ativar`, `workspaces.configurar` e `projetos.moverPara`. Sem o serviço, respondem como recurso desconhecido. */
  workspaces?: Pick<ServicoDeProjetos, 'ativarWorkspace' | 'configurarWorkspace' | 'moverProjeto' | 'criarWorkspace' | 'definirPerfil' | 'fecharWorkspace'>;
  /** As pastas escolhidas em "Abrir pasta…", guardadas no principal por id (D-050). Padrão: uma lista própria. */
  escolhas?: EscolhasDePasta;
  /**
   * A procura de repositórios (R-17.8) na pasta escolhida: guarda o resultado no principal e devolve o id e os itens; rejeita
   * quando o sinal cancela. Sem ela, `pastas.procurar` responde como escolha desconhecida.
   */
  procura?: {
    procurar(caminho: string, opcoes: { sinal: AbortSignal; aoAvancar(n: number): void }): Promise<Resultado<ProcuraFeita>>;
  };
  /**
   * Os perfis do `perfis.conf` (R-17.14) para o diálogo "Novo workspace": `perfis.listar` relê o arquivo e devolve só nome e
   * `owner` de cada válido. Sem ele, a lista é vazia e o arquivo, ausente.
   */
  perfis?: Pick<ServicoDePerfis, 'reler' | 'lista' | 'caminho' | 'existe'>;
  /** Chamado a cada `projetos.mudou` (a cor da barra de título é do principal, tarefa 10). */
  aoMudarProjetos?: (visao: VisaoDosProjetos) => void;
}

/** Intervalo mínimo entre dois `pastas.progresso` da mesma procura. */
const INTERVALO_DO_PROGRESSO_MS = 100;

/** O que `pastas.abrir` devolve (sem o caminho, D-050). */
type PastaAberta = { tipo: 'projeto'; escolhaId: string; nome: string } | { tipo: 'procura'; escolhaId: string } | { tipo: 'raiz-aberta'; escolhaId: string; workspaceId: string } | { tipo: 'recusa'; motivo: string };

const nulo = (resultado: Resultado<unknown>): Resultado<null> => (resultado.ok ? ok(null) : resultado);

/** Caminho de rede ou de dispositivo: o Explorer não o recebe (R-07.4). */
const deRede = (caminho: string): boolean => /^[\\/]{2}/.test(caminho);

export function instalarIpcDeProjetos(registro: Registro, deps: DependenciasDosCanaisDeProjetos): void {
  const { servico, sistema, avisos } = deps;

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

  // R-17.7: a pasta escolhida fica no principal; a interface recebe a classificação e o id da escolha.
  const escolhas = deps.escolhas ?? new EscolhasDePasta(() => randomUUID());
  registro.registrarCanal(pastasAbrir, () =>
    comSeletor(async (caminho): Promise<Resultado<PastaAberta | null>> => {
      const c = await servico.classificar(caminho);
      if (c.tipo === 'ilegivel') return ok(null);
      if (c.tipo === 'recusa') return ok({ tipo: 'recusa' as const, motivo: c.motivo });
      const escolhaId = escolhas.guardar(caminho);
      if (c.tipo === 'raiz-aberta') return ok({ tipo: c.tipo, escolhaId, workspaceId: c.workspaceId });
      return ok(c.tipo === 'projeto' ? { tipo: c.tipo, escolhaId, nome: win32.basename(caminho) || caminho } : { tipo: c.tipo, escolhaId });
    }),
  );
  // R-17.8: a procura lê a raiz pela escolha, sem consumi-la ("Adicionar a" e a procura da mesma pasta seguem valendo). Uma
  // procura por escolha: outra da mesma escolha cancela a anterior. "Cancelar" responde null com ou sem procura em andamento.
  const emAndamento = new Map<string, AbortController>();
  const progresso = registro.emissor(pastasProgresso);
  registro.registrarCanal(pastasProcurar, async ({ escolhaId }) => {
    const caminho = escolhas.ver(escolhaId);
    if (caminho === null || !deps.procura) return falha('NAO_ENCONTRADO');
    emAndamento.get(escolhaId)?.abort();
    const controle = new AbortController();
    emAndamento.set(escolhaId, controle);
    let ultimo = 0;
    try {
      return await deps.procura.procurar(caminho, {
        sinal: controle.signal,
        aoAvancar: (pastas) => {
          const agora = Date.now();
          if (agora - ultimo < INTERVALO_DO_PROGRESSO_MS) return;
          ultimo = agora;
          progresso.paraTodos({ escolhaId, pastas: Math.min(pastas, 10_000) });
        },
      });
    } catch (erro) {
      if (controle.signal.aborted) return ok(null);
      throw erro;
    } finally {
      if (emAndamento.get(escolhaId) === controle) emAndamento.delete(escolhaId);
    }
  });
  registro.registrarCanal(pastasCancelarProcura, ({ escolhaId }) => {
    emAndamento.get(escolhaId)?.abort();
    return ok(null);
  });
  registro.registrarCanal(projetosAdicionarA, async ({ escolhaId, workspaceId }) => {
    const caminho = escolhas.tomar(escolhaId);
    if (caminho === null) return falha('NAO_ENCONTRADO');
    return servico.adicionarProjeto(caminho, workspaceId);
  });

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

  // R-15.8 (D-243): a confiança só muda por estes três, cada um depois de um gesto da pessoa na interface. Sem o serviço da
  // confiança (testes antigos dos canais), respondem como projeto desconhecido.
  const { confianca } = deps;
  registro.registrarCanal(projetosConfiar, ({ projetoId }) => (confianca ? nulo(confianca.confiar(projetoId)) : falha('NAO_ENCONTRADO')));
  registro.registrarCanal(projetosRevogarConfianca, ({ projetoId }) => (confianca ? nulo(confianca.revogarConfianca(projetoId)) : falha('NAO_ENCONTRADO')));
  registro.registrarCanal(projetosManterRestrito, ({ projetoId }) => (confianca ? nulo(confianca.manterRestrito(projetoId)) : falha('NAO_ENCONTRADO')));

  // F-17: ativar, configurar, criar, perfil, fechar e mover. O principal valida de novo (nome, ícone, cor, tema) e só aceita workspace aberto.
  const { workspaces } = deps;
  registro.registrarCanal(workspacesAtivar, async ({ workspaceId }) => (workspaces ? nulo(await workspaces.ativarWorkspace(workspaceId)) : falha('NAO_ENCONTRADO')));
  registro.registrarCanal(workspacesConfigurar, async ({ workspaceId, ...parcial }) => (workspaces ? nulo(await workspaces.configurarWorkspace(workspaceId, parcial)) : falha('NAO_ENCONTRADO')));
  registro.registrarCanal(workspacesCriar, async ({ itens, ...dados }) => {
    if (!workspaces) return falha('NAO_ENCONTRADO');
    if (itens === undefined || !('escolhaId' in itens)) return workspaces.criarWorkspace(dados, itens ?? null);
    // R-17.7, R-17.20: a pasta escolhida e o workspace nascem juntos; a escolha só é gasta quando o workspace foi criado.
    const caminho = escolhas.ver(itens.escolhaId);
    if (caminho === null) return falha('NAO_ENCONTRADO');
    const criado = await workspaces.criarWorkspace(dados, { pasta: caminho });
    if (criado.ok) escolhas.tomar(itens.escolhaId);
    return criado;
  });
  registro.registrarCanal(workspacesDefinirPerfil, async ({ workspaceId, perfil }) => (workspaces ? nulo(await workspaces.definirPerfil(workspaceId, perfil)) : falha('NAO_ENCONTRADO')));
  registro.registrarCanal(workspacesFechar, async ({ workspaceId }) => (workspaces ? nulo(await workspaces.fecharWorkspace(workspaceId)) : falha('NAO_ENCONTRADO')));
  registro.registrarCanal(projetosMoverPara, async ({ projetoId, workspaceId }) => (workspaces ? nulo(await workspaces.moverProjeto(projetoId, workspaceId)) : falha('NAO_ENCONTRADO')));

  // R-17.9, R-17.14: relido a cada pedido; nome, e-mail, `ghdir` e login do perfil não saem daqui (nem ao log).
  registro.registrarCanal(perfisListar, () => {
    const { perfis } = deps;
    if (!perfis) return ok({ caminho: '', existe: false, perfis: [] });
    perfis.reler();
    // Um `perfis.conf` válido (até 64 KiB) pode ter mais perfis e owners que a resposta leva: corta na ordem do arquivo, de
    // modo determinístico, em vez de a validação da saída derrubar a lista inteira.
    const lista = perfis.lista().slice(0, MAXIMO_DE_PERFIS_NA_LISTA);
    return ok({ caminho: perfis.caminho(), existe: perfis.existe(), perfis: lista.map((p) => ({ nome: p.nome, owners: p.owners.slice(0, MAXIMO_DE_OWNERS_POR_PERFIL) })) });
  });

  registro.registrarCanal(avisosListar, () => ok(avisos.listar()));
  registro.registrarCanal(avisosDispensar, ({ id }) => {
    avisos.dispensar(id);
    return ok(null);
  });
}
