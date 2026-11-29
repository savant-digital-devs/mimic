import './seguranca/recusar-depuracao';
import { basename, dirname, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { app, BrowserWindow, powerMonitor, safeStorage } from 'electron';
import { caminhoEscondido } from '../compartilhado/arvore/escondidos';
import { caminhoRealNativo, chaveCanonica } from './arquivos/canonico';
import { aoFalharDeDisco } from './arquivos/erro-de-disco';
import { observadorDoArtefato } from './arquivos/observador';
import { localizarArquivo } from './arquivos/arquivo-de-texto';
import { pastaDaLinguagem, verificarArquivosDaLinguagem } from './arquivos/servidores-de-linguagem';
import { arquivoDeAquecimento } from './arquivos/arquivo-de-aquecimento';
import { itensQuePedemConfianca, lerBiblioteca, lerTrechos, programasDoProjeto, usaPrettier, versaoMaiorDoTypeScript } from './arquivos/apoio-da-linguagem';
import type { ItemDeConfianca } from '../compartilhado/linguagem/contrato';
import { criarGerenteDeObservacao } from './arvore/gerente-de-observacao';
import { criarCofreDoClickUp } from './contexto/cofre-do-clickup';
import { criarGerenteDeContexto } from './contexto/gerente-de-contexto';
import { arquivoDeSegredo, arquivoDeSegredoDoClickUp } from './dados/arquivo-de-segredo';
import { criarLeitorDeRemoto } from './git/remoto';
import { criarLeitorDeDetalhes } from './git/detalhes';
import { resolverGit, resolverNoPath } from './git/resolver-git';
import { criarBuscaAutomatica, seguirOAtivo } from './git/busca-automatica';
import { ehRepositorio, partesDoGit } from '../compartilhado/git/estado';
import { branchAceita } from '../compartilhado/contexto/contrato';
import { AvisosDoAgente } from './notificacoes/avisos-do-agente';
import { classificarConsulta } from './notificacoes/consulta-do-github';
import { RegistroDeAvisos } from './notificacoes/registro-de-avisos';
import { repositoriosDosProjetos } from './notificacoes/repositorios-dos-projetos';
import { segredoDosAvisos } from './notificacoes/segredo-dos-avisos';
import { ServicoDeNotificacoes } from './notificacoes/servico-de-notificacoes';
import { criarServicoDeContasDoGithub } from './github/servico-de-contas-do-github';
import { iniciarLoginDoGh } from './github/login-do-gh';
import { criarExecutorDoGh, type ProgramaDoGh } from './github/executor-do-gh';
import { ServicoDePerfis } from './identidade/perfis';
import { contaDoProjeto, pastasDoGh, perfilDasContasDaMigracao } from './identidade/conta-do-perfil';
import { lerContasDaD281 } from './dados/github-dos-projetos-legado';
import { ID_DO_WORKSPACE_GERAL } from '../compartilhado/workspaces';
import { criarPastaDoMimic, inspecionarPastaDoGh, lerArquivoDePerfis, observarPerfis } from './identidade/disco-de-perfis';
import { criarLeitorDePr } from './github/pr-do-github';
import { criarClienteDoClickUp } from './rede/clickup';
import { redeOnline } from './rede/rede-online';
import { criarServicoDoEditor } from './editor/servico-do-editor';
import { criarVigiaDosAbertos } from './editor/vigia-dos-abertos';
import { criarGerenteDeGit } from './git/gerente-de-git';
import { criarLeitorDeGit } from './git/leitor';
import { criarIndiceDeArquivos } from './indice/indice-de-arquivos';
import { criarPesquisaDeArquivos } from './indice/pesquisa-de-arquivos';
import { criarIntermediario, type Intermediario } from './linguagem/intermediario';
import { SERVIDORES } from './linguagem/inventario';
import { criarSupervisorDeServidores } from './linguagem/supervisor';
import type { AvisoDoArmazem } from './dados/armazem';
import { AvisosDosDados } from './dados/avisos-dos-dados';
import { ehAdministrador } from './projetos/administrador';
import { ListaDeAvisos } from './projetos/avisos';
import { ServicoDeProjetos } from './projetos/servico';
import { Sonda } from './projetos/sonda';
import { EscolhasDePasta } from './workspaces/escolhas-de-pasta';
import { criarProcuraDoPrincipal } from './workspaces/procura';
import { ResultadosDeProcura } from './workspaces/resultados-de-procura';
import { criarTipoDeUnidade } from './projetos/tipo-de-unidade';
import { instalarCanais } from './canais/instalar';
import { criarRegistroDoPrincipal } from './canais/principal';
import { lerProjetosDeTeste } from './canais/projetos-de-teste';
import { criarCopiasDeRecuperacao, pastaDasCopiasDeRecuperacao } from './dados/copias-de-recuperacao';
import { abrirDadosDoMimic } from './dados/dados-do-mimic';
import { descarregarAoSair } from './dados/descarregar-ao-sair';
import { prepararPastaDeDados } from './dados/pasta-dados';
import { pedirInstanciaUnica } from './instancia-unica';
import { iniciarLog, pastaDeLogs, registrar, registrarErro } from './log/log';
import { instalarBloqueios, contagemDeBloqueios } from './janela/bloqueios';
import { aplicarCorDaBarraDeTitulo } from './janela/barra-de-titulo';
import { criarJanela, RAIZ_DA_INTERFACE } from './janela/criar-janela';
import { instalarFechamento, type Fechamento } from './janela/fechamento';
import { declararEsquemas, registrarProtocoloApp, registrarProtocoloDoProjeto } from './janela/protocolo-app';
import { testeDeFumacaDosNativos } from './nativos/teste-de-fumaca';
import { criarSistema } from './sistema/sistema';
import { criarSistemaDeTeste } from './sistema/sistema-de-teste';
import { criarPastasDosTerminais } from './terminais/pastas';
import { pastaDosProgramasDeTeste, pathDeTeste } from './terminais/path-de-teste';
import { TerminaisGuardados } from './terminais/guardados';
import { congelamentoDaSessaoDoWindows } from './terminais/sessao-do-windows';
import { resolverClaude } from './terminais/resolver-shell';
import { RestauradorDeTerminais } from './terminais/restaurar';
import { Supervisor } from './terminais/supervisor';
import { pastaTemClaude } from './arquivos/existe-executavel';
import { localizarClaude } from './kaiser/localizar-claude';
import { criarKaiser } from './kaiser/sessoes-do-kaiser';
import { criarMemoriaDeSessoes } from './dados/sessoes-do-kaiser';
import { apagarPastaPropria, criarArquivoDasContas, criarPastaPropria, lerLogin, pastaPropria } from './dados/contas-salvas';
import { criarServicoDeContas } from './contas/servico-de-contas';
import { localizarPrograma, subirLoginDeVerdade } from './contas/programas-das-contas';
import { criarPedidoDeUso } from './rede/uso-das-contas';
import { criarServicoDeAtualizacao } from './atualizacao/servico-de-atualizacao';
import { criarGhDaAtualizacao } from './atualizacao/gh-da-atualizacao';
import { garantirIconeNoDisco } from './arquivos/icone-no-disco';
import { comandoParaReabrir } from './janela/detalhes-do-aplicativo';
import { apagarArquivo, apontarAtalho, executavelDaVersao, extrairVersao, limparVersoesAntigas, prepararPastaDeDownload, sha256DoArquivo } from './arquivos/instalar-versao';

/** Identificador do aplicativo no Windows (AppUserModelID). */
const ID_DO_APLICATIVO = 'br.com.mimic.app';

/**
 * PATH dos programas que os terminais rodam (e, no plano 20, onde o `claude` da retomada é procurado). Na cópia de uso diário,
 * o PATH do Mimic. No artefato de teste, as pastas extras do apoio de teste (o substituto do Claude) vêm à frente e sai toda
 * pasta do PATH com um Claude de verdade: nenhum teste chama o Claude real.
 */
function pathParaProgramas(): string {
  const path = process.env.PATH ?? process.env.Path ?? '';
  if (__MIMIC_TESTE__) return pathDeTeste(path, process.env.MIMIC_TESTE_PATH_EXTRA ?? '', pastaTemClaude);
  return path;
}

/**
 * O `gh` que o Mimic roda. Na cópia de uso diário, o `gh.exe` do PATH. No artefato de teste, o `gh` de verdade nunca roda: sem a
 * variável de teste do `gh` ligada conta como não instalado e, com ela, é o substituto da pasta de programas de teste (o node
 * embutido no Electron com ELECTRON_RUN_AS_NODE, o script à frente dos argumentos e o arquivo do registro das chamadas).
 */
async function localizarGhDoMimic(pastasDeProjeto: readonly string[]): Promise<ProgramaDoGh | null> {
  if (!__MIMIC_TESTE__) return resolverNoPath('gh.exe', process.env.PATH ?? '', pastasDeProjeto);
  const pasta = pastaDosProgramasDeTeste(process.env.MIMIC_TESTE_PATH_EXTRA ?? '');
  if (process.env.MIMIC_TESTE_GH !== '1' || pasta === null) return null;
  return {
    arquivo: process.execPath,
    prefixo: [join(pasta, 'gh-substituto.mjs')],
    env: { ELECTRON_RUN_AS_NODE: '1', ...(process.env.MIMIC_TESTE_GH_REGISTRO ? { MIMIC_TESTE_GH_REGISTRO: process.env.MIMIC_TESTE_GH_REGISTRO } : {}) },
  };
}

/** O ambiente do Mimic com o PATH de `pathParaProgramas` (uma chave só, qualquer que seja a grafia de "Path"). */
function ambienteParaProgramas(): NodeJS.ProcessEnv {
  const ambiente: NodeJS.ProcessEnv = {};
  for (const [nome, valor] of Object.entries(process.env)) if (nome.toUpperCase() !== 'PATH') ambiente[nome] = valor;
  return { ...ambiente, Path: pathParaProgramas() };
}

/** Ganchos do artefato de teste que os testes chamam pelo `app.evaluate` do Playwright (`globalThis.mimicTeste`). */
interface GanchosDeTeste {
  /** Emite na janela o `query-session-end` e o `session-end` do Windows (desligar, reiniciar ou sair da sessão). */
  encerrarSessaoDoWindows(): void;
  /** O caminho do "Reiniciar" da atualização (D-278), sem o `app.relaunch`: o Mimic só sai. */
  reiniciarSemRelancar(): void;
  /** O PID do shell de cada terminal (para o teste achar de que aba veio cada processo). */
  pidsDosShells(): { id: string; pid: number }[];
  /** A sessão do Claude que o principal leu para a aba (D-308), ou `null`. */
  sessaoDoClaude(terminalId: string): string | null;
  /** F-18: consulta já cada conta do sino (respeitando o teto e o limite da agenda). */
  consultarAvisosAgora(): Promise<void>;
  /** F-18: o aviso de versão nova, sem a atualização (desligada no artefato de teste). */
  avisarVersao(versao: string): void;
}

// Primeira coisa do principal: a pasta de dados do ambiente (antes do `ready` e da trava de instância).
const pastaDados = prepararPastaDeDados();
iniciarLog(pastaDados);
// Só do artefato de teste: o Electron acha "home" e "appData" pelo Windows e não pelo ambiente; os testes (pasta pessoal
// temporária, USERPROFILE e APPDATA) os põem lá, para nada que pergunte ao Electron cair na pasta pessoal real.
if (__MIMIC_TESTE__) {
  if (process.env.USERPROFILE) app.setPath('home', process.env.USERPROFILE);
  if (process.env.APPDATA) app.setPath('appData', process.env.APPDATA);
}

// A trava é por pasta de dados, pedida antes de ler qualquer dado. A segunda instância sai sem abrir nada.
const instanciaDona = pedirInstanciaUnica(() => registrar({ nivel: 'info', origem: 'instancia', codigo: 'instancia.foco_pedido' }));
if (!instanciaDona) {
  // A segunda instância só sai: nada mais do módulo roda nela.
  app.exit(0);
} else {
  // Identificador próprio do aplicativo: a barra de tarefas agrupa as janelas e usa o ícone do Mimic, não o do Electron.
  app.setAppUserModelId(ID_DO_APLICATIVO);

  declararEsquemas();
  instalarBloqueios();
}

if (instanciaDona) void app.whenReady().then(async () => {
  // RG-5: a detecção (até 2 s de whoami.exe) corre em paralelo com o resto da partida; `app.estado` espera por ela.
  const administrador = ehAdministrador().then((elevado) => {
    registrar({ nivel: 'info', origem: 'app', codigo: 'app.administrador', dados: { estado: elevado ? 'sim' : 'nao' } });
    return elevado;
  });
  // O detalhe das falhas de disco (só o código do contrato e o errno) vai para o log; a interface nunca o vê. Instalado antes da
  // leitura dos dados, para as cópias que falham ali (e bloqueiam o armazém) também deixarem o errno no log.
  aoFalharDeDisco(({ codigo, errno }) => registrar({ nivel: 'erro', origem: 'arquivos', codigo: 'arquivos.falha_de_disco', dados: { estado: `${codigo} ${errno}` } }));
  // Lista dos avisos ativos (I-6): existe antes da leitura dos dados, para os avisos dela entrarem antes da interface (D-133).
  const avisos = new ListaDeAvisos();
  const avisosDosDados = new AvisosDosDados((aviso) => avisos.acrescentar(aviso));
  let avisoDosProjetos: AvisoDoArmazem | undefined;
  const dados = await abrirDadosDoMimic(pastaDados, {
    // Só o nome do arquivo, o aviso e o código do contrato (no ilegível) vão ao log, nunca o conteúdo: é o "detalhe no log" do
    // `<motivo>` de erro inesperado.
    aoAvisar: (arquivo, aviso, motivo) => {
      if (arquivo === 'projetos') avisoDosProjetos = aviso;
      registrar({ nivel: 'erro', origem: 'dados', codigo: 'dados.aviso', dados: { operacao: arquivo, estado: motivo ? `${aviso} ${motivo}` : aviso } });
    },
    aoFalharGravacao: (arquivo, motivo) => {
      registrar({ nivel: 'erro', origem: 'dados', codigo: 'dados.falha_de_gravacao', dados: { operacao: arquivo, estado: motivo } });
      avisosDosDados.falhaAoGravar(arquivo, motivo);
    },
    aoGravar: (arquivo) => avisosDosDados.gravou(arquivo),
  });
  // Tarefa 15 (CA-G.9, D-104): reiniciado, versão mais nova, ilegível e descartados viram avisos, uma vez por partida.
  avisosDosDados.partida(dados.leituras);
  // Grava o que estiver pendente antes de sair, mesmo que outro ouvinte peça a saída de novo durante a gravação.
  // Limite de 5 s (D-140): uma escrita presa no disco não segura o Mimic aberto sem janela e com a trava de instância única.
  // A observação de disco (D-144) também encerra dentro desse limite: nenhuma assinatura nativa segura o processo na saída.
  // O gerente nasce depois (precisa do serviço); até lá, não há o que encerrar. `encerrar` é idempotente e nunca rejeita.
  // `allSettled`: uma gravação que rejeita não faz a saída deixar de esperar o cancelamento das assinaturas.
  let encerrarObservacao: () => Promise<void> = () => Promise.resolve();
  // A falha de gravação já foi avisada pelo armazém (aoFalharGravacao) e a saída a ignora de todo jeito.
  descarregarAoSair(app, () => Promise.allSettled([dados.descarregar(), encerrarObservacao()]).then(() => undefined), { temPendente: () => dados.temPendente() });
  // Cópias de recuperação do texto não salvo (F-13): dentro da pasta de dados deste ambiente, nunca na pasta do projeto.
  const copias = criarCopiasDeRecuperacao({ pasta: pastaDasCopiasDeRecuperacao(pastaDados) });
  // O fechamento da janela (F-14) nasce com a janela, depois dos canais; os emissores dos eventos dele, com os canais.
  let fechamento: Fechamento | null = null;
  let avisosDoFechamento: { pedir(): void; sessaoEncerrando(): void } | null = null;
  testeDeFumacaDosNativos();
  // O supervisor sobe o processo de terminais e o vigia sob demanda, no primeiro terminal; aqui só é criado.
  // O terminal abre na pasta do projeto, e o shell nunca é procurado dentro de pasta de projeto (R-05.1, R-05.2): as duas
  // coisas saem do serviço de projetos, que nasce logo abaixo (ele precisa do supervisor para encerrar os terminais).
  // A conta do `gh` de cada terminal (R-17.12) sai do perfil do workspace do projeto, pelo leitor de perfis, que nasce mais abaixo.
  const dosTerminais: { servico?: ServicoDeProjetos; perfis?: ServicoDePerfis } = {};
  const pastasDosTerminais = criarPastasDosTerminais({
    projetos: () => dosTerminais.servico?.visao().projetos ?? [],
    raizDe: (projetoId, pastaId) => dosTerminais.servico?.raizDe(projetoId, pastaId) ?? null,
    // Só o artefato de teste cria terminal sem projeto (`teste.criarTerminal` sem projeto ativo): abre na pasta de dados.
    pastaProvisoria: __MIMIC_TESTE__ ? app.getPath('userData') : null,
  });
  const supervisor = new Supervisor({
    pastaDados: app.getPath('userData'),
    pastaDoProjeto: pastasDosTerminais.pastaDoProjeto,
    pastasDeProjeto: pastasDosTerminais.pastasDeProjeto,
    ambienteBase: ambienteParaProgramas(),
    // R-17.12: resolvida a cada início do shell, também no "Reiniciar". Sem o leitor de perfis ainda, o terminal falha ao
    // iniciar em vez de subir com outra conta.
    ambienteDoProjeto: (projetoId) => {
      const { servico: projetos, perfis: leitor } = dosTerminais;
      if (!projetos || !leitor) throw new Error('os perfis ainda não foram lidos');
      return contaDoProjeto(leitor, projetos.visao(), projetoId);
    },
  });
  supervisor.instalarEncerramento(app);
  // Ponto único de pasta, Explorer e link. No artefato de teste é o substituto (sem diálogo, Explorer nem navegador),
  // e o controle dele é entregue aos canais de teste (teste.sistema*).
  const janelaAtual = (): BrowserWindow | null => BrowserWindow.getAllWindows()[0] ?? null;
  const sistemaDeTeste = __MIMIC_TESTE__ ? criarSistemaDeTeste(janelaAtual) : undefined;
  const sistema = sistemaDeTeste?.sistema ?? criarSistema(janelaAtual);

  // Projetos (F-01, F-07): o serviço é dono da lista; a sonda confere as pastas fora do principal (D-106). Lido como
  // "versão mais nova" ou "ilegível", tudo vale em memória e nada é gravado por cima (CA-G.9).
  const sonda = new Sonda();
  sonda.instalarEncerramento(app);
  // Um só `tipoDeUnidade` (com o cache por letra da D-110) para o serviço e para o gerente da observação.
  const tipoDeUnidade = criarTipoDeUnidade();
  // F-17 (R-17.8, D-050): a pasta escolhida em "Abrir pasta…" e o resultado da procura ficam no principal; a interface só
  // tem os ids. As mesmas instâncias servem os canais e o serviço ("Criar" toma o resultado).
  const escolhasDePasta = new EscolhasDePasta(() => randomUUID());
  const resultadosDaProcura = new ResultadosDeProcura(() => randomUUID());
  const servico = new ServicoDeProjetos({
    resultados: resultadosDaProcura,
    armazem: dados.projetos,
    inicial: dados.inicial.projetos,
    descartados: dados.descartados.projetos,
    somenteMemoria: avisoDosProjetos === 'versao-mais-nova' || avisoDosProjetos === 'ilegivel',
    sonda,
    tipoDeUnidade,
    chaveDaPastaDeDados: await chaveCanonica(pastaDados).catch(() => pastaDados.toLowerCase()),
    terminais: supervisor,
    avisar: (aviso) => avisos.acrescentar(aviso),
    novoId: () => randomUUID(),
    // R-17.19: na primeira partida depois da migração, o perfil de "Geral" é o que casa com todas as contas da D-281 dos
    // projetos que a migração pôs nele. Só é chamado em `iniciar`, lá embaixo: `ServicoDePerfis` lê o `perfis.conf` de forma
    // síncrona no construtor (perfis.test.ts, CA-17.13), e ele é construído antes de `servico.iniciar()`.
    perfilPreSelecionadoDaMigracao: () => {
      const doGeral = dados.inicial.projetos.projetos.filter((p) => p.aberto && p.workspaceId === ID_DO_WORKSPACE_GERAL).map((p) => p.id);
      return perfilDasContasDaMigracao(perfis.lista(), lerContasDaD281(pastaDados, doGeral));
    },
  });
  dosTerminais.servico = servico;

  // F-19: `terminais.json`. Um projeto só vale como estado a guardar quando está disponível (verificando e indisponível mantêm a
  // entrada lida). O congelamento entra na frente do encerramento dos terminais (`antesDeEncerrar`), e também na sessão do
  // Windows e no "Reiniciar" da atualização, que não passam antes pelo mesmo caminho.
  const guardados = new TerminaisGuardados({
    armazem: dados.terminais,
    abas: (projetoId) => supervisor.abas(projetoId).map((t) => ({ numero: t.numero, estado: t.estado, sessaoClaude: t.sessaoClaude, emExecucao: t.emExecucao })),
    projetos: () => servico.visao().projetos.map((p) => p.id),
    liberado: (projetoId) => servico.visao().projetos.some((p) => p.id === projetoId && p.estado === 'disponivel'),
    congelarSessoes: () => supervisor.congelarSessoes(),
    descongelarSessoes: () => supervisor.descongelarSessoes(),
    inicial: dados.inicial.terminais,
    somenteMemoria: dados.avisoDosTerminais === 'versao-mais-nova' || dados.avisoDosTerminais === 'ilegivel',
    // R-19.8: desligado, nada volta na partida (a entrada lida é ignorada).
    continuar: dados.inicial.configuracoes.continuar,
  });
  // Desligado desde antes (ou arquivo deixado por fora): não sobra `terminais.json` nem cópia (no-op com o armazém bloqueado).
  if (!dados.inicial.configuracoes.continuar) void dados.terminais.esvaziar().catch(() => undefined);
  supervisor.antesDeEncerrar(() => guardados.congelar('sair'));
  supervisor.aoMudar((terminal) => guardados.atualizar(terminal.projetoId));
  {
    // Projeto que sai da barra (fechado ou removido da lista) perde a entrada guardada.
    let abertos = new Set(servico.visao().projetos.map((p) => p.id));
    servico.aoMudar((visao) => {
      const agora = new Set(visao.projetos.map((p) => p.id));
      for (const projetoId of abertos) if (!agora.has(projetoId)) guardados.esquecer(projetoId);
      abertos = agora;
    });
  }

  // Observação de disco da árvore (D-144, D-145, D-153): uma assinatura por projeto disponível e local, sem `.git` nem o
  // temporário de gravação (D-154). Só começa depois da partida dos projetos e da primeira carga da interface (RG-3).
  const gerente = criarGerenteDeObservacao({ servico, observador: observadorDoArtefato(), tipoDeUnidade, filtro: (relativo) => !caminhoEscondido(relativo) });
  // Branch na barra de status (F-10, D-051, D-052): lê o git de cada projeto disponível sem executar nada do repositório e
  // observa a pasta do git resolvida. Começa junto com a observação da árvore e encerra com ela, dentro do mesmo limite.
  const observador = observadorDoArtefato();
  const gerenteDeGit = criarGerenteDeGit({ servico, leitor: criarLeitorDeGit(), observador, tipoDeUnidade });
  // Editor (F-03) e o vigia dos arquivos abertos em aba (R-03.8, R-03.9): ouve os eventos da observação da árvore e avisa a
  // interface quando um arquivo aberto muda por fora, some ou volta. Começa e encerra com a observação.
  const editor = criarServicoDoEditor();
  const vigia = criarVigiaDosAbertos({ editor, servico, gerente });
  // Abrir arquivo pelo nome (F-12): a lista de arquivos de cada projeto, montada na primeira busca e mantida pelos eventos da
  // mesma observação de disco da árvore (nenhuma assinatura nova). Encerra com ela.
  const indice = criarIndiceDeArquivos({ servico, gerente });
  // Painel de contexto (F-16, D-086): a única rede feita pelo próprio Mimic sai do módulo `rede/clickup`, para o destino fixo
  // do ClickUp; a PR vem do `gh` instalado, por caminho absoluto fora das pastas de projeto. O token fica cifrado pela proteção
  // de dados do Windows num arquivo só de segredo, dentro da pasta de dados deste ambiente. Nada disto roda antes de a janela
  // estar utilizável: o gerente começa junto com a leitura de git, lá embaixo.
  // A proteção de dados do Windows: a mesma cifra para o token do ClickUp e para o segredo dos avisos do sino (F-18).
  const cifraDoWindows = {
    disponivel: () => safeStorage.isEncryptionAvailable(),
    cifrar: (texto: string) => safeStorage.encryptString(texto),
    decifrar: (bytes: Buffer) => safeStorage.decryptString(bytes),
  };
  const cofre = criarCofreDoClickUp(arquivoDeSegredoDoClickUp(pastaDados), cifraDoWindows);
  // No artefato de teste nenhum pedido sai para o ClickUp de verdade e o `gh` de verdade não roda (D-207): a borda de rede
  // recusa tudo ("sem conexão") e o `gh` conta como não instalado, até os substitutos da bateria de testes entrarem por aqui.
  // Na cópia de uso diário este desvio não existe (a constante é resolvida no build).
  const clickup = criarClienteDoClickUp({ versao: app.getVersion(), ...(__MIMIC_TESTE__ ? { transporte: () => Promise.reject(new Error('sem rede no artefato de teste')) } : {}) });
  // F-17: um executor do `gh` só, com as filas interativa, de fundo e do download; a conta vem da pasta do `gh` de cada pedido.
  const executorDoGh = criarExecutorDoGh();
  // F-17 (R-17.14): os perfis do git. No artefato de teste o arquivo vem de MIMIC_TESTE_PERFIS e, sem ela, a lista é vazia: o
  // `perfis.conf` real nunca é lido por um teste.
  const pastaPessoal = process.env.USERPROFILE ?? app.getPath('home');
  const caminhoDosPerfis = __MIMIC_TESTE__ ? (process.env.MIMIC_TESTE_PERFIS ?? '') : join(pastaPessoal, '.config', 'git-identidades', 'perfis.conf');
  const perfis = new ServicoDePerfis({
    caminho: caminhoDosPerfis,
    lerArquivo: (caminho) => (caminho === '' ? { tipo: 'ausente' } : lerArquivoDePerfis(caminho)),
    observar: (caminho, aoMudar) => (caminho === '' ? () => undefined : observarPerfis(caminho, aoMudar)),
    inspecionarPasta: inspecionarPastaDoGh,
    criarPasta: criarPastaDoMimic,
    registrar,
    pastaDeDados: pastaDados,
    // A `userData` do Electron também é do Mimic: um `ghdir` dentro dela é recusado como dentro dos dados.
    outrasPastasDoMimic: [app.getPath('userData')],
    pastaDoUsuario: pastaPessoal,
    pastasDeProjeto: () => [...pastasDosTerminais.pastasDeProjeto()],
  });
  dosTerminais.perfis = perfis;
  /** As pastas do `gh` a tentar na atualização: as mesmas das contas (a padrão primeiro). */
  const pastasDosPerfis = (): Array<string | null> => pastasDoGh(perfis).map((g) => g.pasta);
  const gerenteDeContexto = criarGerenteDeContexto({
    servico,
    git: gerenteDeGit,
    cofre,
    clickup,
    remoto: criarLeitorDeRemoto(),
    prs: criarLeitorDePr({
      executar: executorDoGh,
      resolver: (pastasDeProjeto) => localizarGhDoMimic(pastasDeProjeto),
      // O caminho de arquivo da PR passa pelo mesmo confinamento do editor (R-16.8): link ou junção para fora conta como fora.
      situacaoDoArquivo: async (raiz, relativo) => {
        const local = await localizarArquivo(raiz, relativo);
        if (local.ok) return 'existe';
        return local.erro.codigo === 'FORA_DO_PROJETO' || local.erro.codigo === 'ENTRADA_INVALIDA' ? 'fora-do-projeto' : 'nao-existe';
      },
    }),
    // R-17.12: o painel de PR usa a conta do perfil do workspace do projeto; perfil inválido, a pasta vazia (falha fechada).
    pastaDoGh: (projetoId) => contaDoProjeto(perfis, servico.visao(), projetoId).pasta,
    // Janela minimizada ou escondida: nenhum pedido automático sai (CA-16.18).
    janelaVisivel: () => {
      const janela = janelaAtual();
      return janela !== null && !janela.isDestroyed() && janela.isVisible() && !janela.isMinimized();
    },
  });
  // Inteligência de linguagem (F-15, D-085): os servidores que acompanham o Mimic rodam no `node.exe` embutido, como filhos
  // do principal, e só iniciam quando o primeiro arquivo da linguagem é aberto. Aqui o supervisor só é criado; o
  // intermediário nasce com os canais (precisa dos emissores dos eventos). Sem confiança concedida pela pessoa, o projeto é
  // restrito (R-15.8): nada da pasta é executado. A versão do TypeScript do projeto só é lida, para escolher o 6 ou o 7
  // (D-241). A confiança é a guardada nos dados do Mimic (D-243), e vale "não" enquanto não se sabe se o Mimic roda como
  // administrador, e sempre "não" se roda.
  let elevado: boolean | null = null;
  void administrador.then((valor) => {
    elevado = valor;
    if (!valor) for (const projeto of servico.visao().projetos) reavaliarConfianca(projeto.id);
  });
  const confiavel = (projetoId: string): boolean => elevado === false && servico.confiavel(projetoId);
  // F-19 (R-19.5, R-19.6, D-309): cada projeto, na primeira vez que fica disponível na partida, recria as abas guardadas; só o
  // ativo retoma as sessões do Claude na partida (e só com confiança), os outros na primeira ativação. O `claude` é procurado no
  // mesmo PATH dos terminais. Recarregar a interface não passa por aqui.
  const restaurador = new RestauradorDeTerminais({
    visao: () => servico.visao(),
    entrada: (projetoId) => guardados.entrada(projetoId),
    marcarRestaurado: (projetoId) => guardados.marcarRestaurado(projetoId),
    restaurar: (projetoId, abas, opcoes) => supervisor.restaurar(projetoId, abas, opcoes),
    abas: (projetoId) => supervisor.abas(projetoId),
    podeRetomar: (terminalId) => supervisor.podeRetomar(terminalId),
    retomar: (terminalId) => supervisor.retomar(terminalId),
    liberarFila: () => supervisor.liberarFila(),
    confiavel,
    // A confiança vale "não" enquanto não se sabe se o Mimic roda como administrador: a retomada espera essa resposta.
    esperarConfianca: () => administrador,
    resolverClaude: () => resolverClaude(pathParaProgramas(), pastasDosTerminais.pastasDeProjeto()),
    log: (codigo, estado) => registrar({ nivel: 'info', origem: 'terminais', codigo, dados: { estado } }),
    erro: (erro) => registrarErro('terminais', 'terminais.restauracao-falhou', erro),
  });
  servico.aoMudar(() => void restaurador.mudou());
  // O que cada pasta tem e só roda com confiança (a faixa, o Tailwind e o ESLint): detectado só lendo, na primeira vez que o
  // projeto fica disponível e a cada ativação.
  const detectados = new Map<string, ItemDeConfianca[]>();
  const raizDoProjeto = (projetoId: string): string | null => {
    const projeto = servico.visao().projetos.find((p) => p.id === projetoId);
    return projeto ? servico.raizDe(projeto.id, projeto.pastaId) : null;
  };
  const servidoresDeLinguagem = criarSupervisorDeServidores({
    definicoes: SERVIDORES,
    verificar: () => verificarArquivosDaLinguagem(pastaDaLinguagem(__dirname)),
    raizDoProjeto,
    versaoMaiorDoTypeScript,
    confiavel,
    programasDoProjeto,
    pedemConfianca: (projetoId) => detectados.get(projetoId) ?? [],
    versao: app.getVersion(),
  });
  let intermediario: Intermediario | null = null;
  const detectar = (projetoId: string): void => {
    const raiz = raizDoProjeto(projetoId);
    if (raiz === null) return;
    void itensQuePedemConfianca(raiz).then((itens) => {
      const antes = detectados.get(projetoId);
      if (antes && antes.join() === itens.join()) return;
      detectados.set(projetoId, itens);
      intermediario?.reavaliar(projetoId);
    });
  };
  // A confiança de cada projeto como os servidores a viram por último: concedida ou revogada, o intermediário encerra ou
  // libera na hora (revogar encerra os servidores do projeto, CA-15.7).
  const confiancaVista = new Map<string, boolean>();
  const reavaliarConfianca = (projetoId: string): void => {
    const agora = confiavel(projetoId);
    if ((confiancaVista.get(projetoId) ?? false) === agora) return;
    confiancaVista.set(projetoId, agora);
    intermediario?.confiancaMudou(projetoId);
  };
  // D-275: ao ativar um projeto TypeScript, um arquivo dele abre por baixo para a indexação começar antes da primeira aba.
  // Uma tentativa por projeto enquanto ele estiver na barra.
  const aquecimentoTentado = new Set<string>();
  const aquecerAtivo = (): void => {
    const visao = servico.visao();
    const ativo = visao.projetos.find((p) => p.id === visao.ativoId);
    if (!ativo || ativo.estado !== 'disponivel' || intermediario === null || aquecimentoTentado.has(ativo.id)) return;
    const raiz = servico.raizDe(ativo.id, ativo.pastaId);
    if (raiz === null) return;
    aquecimentoTentado.add(ativo.id);
    void arquivoDeAquecimento(raiz).then((achado) => {
      if (achado.ok) intermediario?.aquecer(ativo.id, ativo.pastaId, achado.valor);
    });
  };
  // D-283: o fetch automático dos projetos abertos e confiáveis, a cada 5 min e ao virar o ativo (fora do artefato de teste).
  const buscaAutomatica = criarBuscaAutomatica({
    projetos: () => {
      if (__MIMIC_TESTE__) return [];
      const visao = servico.visao();
      const lista = visao.projetos
        // D-284: só o que a leitura reconheceu como repositório do projeto (nunca o repositório de uma pasta acima).
        .filter((p) => p.estado === 'disponivel' && confiavel(p.id) && ehRepositorio(gerenteDeGit.estado(p.id)))
        .map((p) => ({ id: p.id, raiz: servico.raizDe(p.id, p.pastaId) }))
        .filter((p): p is { id: string; raiz: string } => p.raiz !== null);
      return lista.sort((a, b) => Number(b.id === visao.ativoId) - Number(a.id === visao.ativoId));
    },
    ativo: () => servico.visao().ativoId,
    localizarGit: () => resolverGit(process.env.PATH ?? '', pastasDosTerminais.pastasDeProjeto()),
  });
  // D-281, F-17: as contas do GitHub (as do `gh`), por pasta do `gh` de cada perfil; sem troca de conta global. No artefato de
  // teste o `gh` é o substituto, ou nenhum.
  const contasDoGithub = criarServicoDeContasDoGithub({
    executar: executorDoGh,
    localizarGh: () => localizarGhDoMimic(pastasDosTerminais.pastasDeProjeto()),
    perfis,
    iniciarLogin: (gh, pasta, avisos) => iniciarLoginDoGh(gh, pasta, avisos),
    abrirNoNavegador: (endereco) => void sistema.abrirLink(endereco),
  });
  seguirOAtivo((fn) => servico.aoMudar(fn), buscaAutomatica);
  // Um `ghdir` que passou a ficar dentro de um projeto aberto deixa de valer (R-17.12): revalida quando as pastas mudam.
  let pastasVistas = '';
  servico.aoMudar(() => {
    const agora = JSON.stringify(pastasDosTerminais.pastasDeProjeto());
    if (agora === pastasVistas) return;
    pastasVistas = agora;
    perfis.projetosMudaram();
  });
  let ativoVisto: string | null = null;
  servico.aoMudar((visao) => {
    for (const projetoId of [...aquecimentoTentado]) if (!visao.projetos.some((p) => p.id === projetoId)) aquecimentoTentado.delete(projetoId);
    aquecerAtivo();
    for (const projeto of visao.projetos) {
      if (projeto.estado === 'disponivel' && !detectados.has(projeto.id)) detectar(projeto.id);
      reavaliarConfianca(projeto.id);
    }
    for (const projetoId of [...confiancaVista.keys()]) {
      if (visao.projetos.some((p) => p.id === projetoId)) continue;
      confiancaVista.delete(projetoId);
      detectados.delete(projetoId);
    }
    if (visao.ativoId !== ativoVisto) {
      ativoVisto = visao.ativoId;
      if (ativoVisto !== null) detectar(ativoVisto);
    }
  });
  // D-264: as respostas do Kaiser em andamento são interrompidas ao fechar o Mimic.
  let pararKaiser: () => void = () => undefined;
  // D-277: as contas de IA. No artefato de teste nada sai para a rede, a conta do sistema é uma pasta vazia nos dados e o
  // login de mentira termina na hora, sem abrir navegador.
  const dadosDoApp = app.getPath('userData');
  const pastasDosProjetos = () => servico.visao().projetos.map((p) => servico.raizDe(p.id, p.pastaId)).filter((r): r is string => r !== null);
  const contas = criarServicoDeContas({
    arquivo: criarArquivoDasContas(dadosDoApp),
    pastaDoSistema: (provedor) =>
      __MIMIC_TESTE__
        ? join(dadosDoApp, 'contas-do-sistema-de-teste', provedor)
        : provedor === 'claude'
          ? join(app.getPath('home'), '.claude')
          : (process.env.CODEX_HOME ?? join(app.getPath('home'), '.codex')),
    perfilDoSistema: __MIMIC_TESTE__ ? null : join(app.getPath('home'), '.claude.json'),
    pastaPropria: (id) => pastaPropria(dadosDoApp, id),
    criarPasta: (id) => criarPastaPropria(dadosDoApp, id),
    apagarPasta: (id) => apagarPastaPropria(dadosDoApp, id),
    lerLogin,
    pedirUso: __MIMIC_TESTE__ ? () => Promise.resolve({ tipo: 'sem-resposta' }) : criarPedidoDeUso(),
    localizar: (provedor) => (__MIMIC_TESTE__ ? Promise.resolve('programa-de-teste') : localizarPrograma(provedor, process.env.PATH ?? process.env.Path ?? '', pastasDosProjetos(), process.env.USERPROFILE)),
    subirLogin: __MIMIC_TESTE__ ? () => ({ aoTerminar: (retorno) => queueMicrotask(() => retorno(1)), parar: () => undefined }) : subirLoginDeVerdade,
  });
  // F-18 (D-316): o sino. "Agente aguardando" pelo `status` da sessão do Claude de cada terminal (o supervisor avisa) e os avisos
  // das PRs de cada conta do `gh` (a operação nomeada `avisos-da-conta`, fila de fundo, pasta da conta por pedido). O registro
  // grava `notificacoes.json` pelo armazém e o segredo das chaves cifrado em `segredos\notificacoes.bin`; ele só é lido em
  // `iniciar`, antes de qualquer gravação. As consultas só começam com a janela utilizável, lá embaixo.
  const branchDoProjeto = (projetoId: string): string | null => {
    const estado = gerenteDeGit.estado(projetoId);
    if (estado === null || !ehRepositorio(estado)) return null;
    const nome = partesDoGit(estado).nome;
    return branchAceita(nome) ? nome : null;
  };
  const notificacoes = new ServicoDeNotificacoes({
    registro: new RegistroDeAvisos({
      armazem: dados.notificacoes,
      segredo: segredoDosAvisos(arquivoDeSegredo(pastaDados, 'notificacoes.bin'), cifraDoWindows),
      agora: () => Date.now(),
      idNovo: () => randomUUID(),
    }),
    agente: new AvisosDoAgente({ agora: () => Date.now(), idNovo: () => randomUUID() }),
    projetos: servico,
    perfis,
    repositorios: repositoriosDosProjetos({ remoto: criarLeitorDeRemoto(), branch: branchDoProjeto, pastasDeProjeto: () => pastasDosTerminais.pastasDeProjeto() }),
    branch: branchDoProjeto,
    terminalExiste: (terminalId) => supervisor.obter(terminalId) !== undefined,
    consultar: async (conta) => {
      const gh = await localizarGhDoMimic(pastasDosTerminais.pastasDeProjeto());
      if (gh === null) return { tipo: 'sem-gh' };
      return classificarConsulta(await executorDoGh(gh, { operacao: 'avisos-da-conta' }, { pasta: conta.pasta, fila: 'fundo' }), Date.now());
    },
    abrirLink: (url) => sistema.abrirLink(url),
    online: redeOnline,
    registrar,
    agora: () => Date.now(),
    agendar: (fn, ms) => {
      const relogio = setTimeout(fn, ms);
      return () => clearTimeout(relogio);
    },
    aleatorio: () => Math.random(),
  });
  supervisor.aoAgente((terminal, status) => notificacoes.agenteMudou(terminal, status));
  supervisor.aoTerminalSaiu((terminalId) => notificacoes.terminalSaiu(terminalId));
  gerenteDeGit.aoMudar(() => notificacoes.gitMudou());
  // Voltou da suspensão: uma consulta por conta em até 30 s (a agenda respeita o teto e o limite).
  powerMonitor.on('resume', () => notificacoes.retomou());
  // D-278: a atualização automática, só na cópia de uso diário que saiu de um commit. Instala onde o `npm run instalar`
  // instala (D-054) e aponta o atalho do Menu Iniciar para a versão nova.
  const lugaresDaInstalacao = {
    raiz: join(process.env.LOCALAPPDATA ?? join(app.getPath('home'), 'AppData', 'Local'), 'Programs', 'Mimic'),
    pastaDoAtalho: join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs'),
    pastaDoWindows: process.env.SystemRoot ?? 'C:\\Windows',
  };
  const ghDaAtualizacao = criarGhDaAtualizacao({
    executar: executorDoGh,
    localizarGh: () => localizarGhDoMimic(pastasDosProjetos()),
    pastasDosPerfis,
    pastaDeDownload: join(dadosDoApp, 'atualizacao'),
    prepararPasta: prepararPastaDeDownload,
  });
  // "Reiniciar" da atualização (D-278): relança a versão instalada e sai. Sem executável (só o gancho de teste), só sai.
  const reiniciarParaAtualizar = (executavel: string | null): void => {
    guardados.congelar('reiniciar');
    if (executavel !== null) app.relaunch({ execPath: executavel, args: [] });
    app.quit();
  };
  const atualizacao = criarServicoDeAtualizacao({
    ligada: !__MIMIC_DEV__ && !__MIMIC_TESTE__ && __MIMIC_COMMIT__.length >= 7,
    commit: __MIMIC_COMMIT__,
    lancamentos: () => ghDaAtualizacao.lancamentos(),
    baixar: (lancamento) => ghDaAtualizacao.baixar(lancamento),
    sha256: sha256DoArquivo,
    instalada: (nome) => executavelDaVersao(lugaresDaInstalacao.raiz, nome),
    instalar: async (arquivo, nome) => {
      const executavel = await extrairVersao(arquivo, nome, lugaresDaInstalacao);
      await apontarAtalho(executavel, dirname(executavel), join(__dirname, '../recursos/mimic.ico'), lugaresDaInstalacao);
      await limparVersoesAntigas(lugaresDaInstalacao.raiz, [nome, basename(dirname(process.execPath))]);
      return executavel;
    },
    apagarDownload: apagarArquivo,
    reiniciar: (executavel) => reiniciarParaAtualizar(executavel),
    // F-18: a versão nova também vira aviso no sino (uma vez por versão).
    aoMudar: (estado) => {
      if (estado.nova !== null) notificacoes.versaoNova(estado.nova);
    },
  });
  atualizacao.iniciar();
  encerrarObservacao = () => {
    pararKaiser();
    notificacoes.encerrar();
    contas.pararTodos();
    atualizacao.encerrar();
    vigia.encerrar();
    buscaAutomatica.encerrar();
    indice.encerrar();
    gerenteDeContexto.encerrar();
    // Os servidores de linguagem encerram com o Mimic, dentro do mesmo limite: `shutdown`, `exit` e, em 3 s, à força (R-15.7).
    return Promise.allSettled([gerente.encerrar(), gerenteDeGit.encerrar(), servidoresDeLinguagem.encerrar()]).then(() => undefined);
  };

  instalarCanais(criarRegistroDoPrincipal(), {
    versao: () => app.getVersion(),
    // "Abrir pasta de logs" (R-08.5): a pasta é a do log deste ambiente; o Explorer só recebe pasta local conferida.
    abrirPastaDeLogs: async () => sistema.mostrarNoExplorer(await caminhoRealNativo(pastaDeLogs(pastaDados)).catch(() => pastaDeLogs(pastaDados))),
    supervisor,
    terminais: { supervisor, servico, guardados },
    sistema: { sistema, avisos },
    projetos: {
      servico,
      sistema,
      avisos,
      administrador: () => administrador,
      // R-15.8: confiar, revogar e "Manter restrito", sempre por gesto da pessoa na interface.
      confianca: servico,
      // F-17: ativar, configurar, criar, perfil, fechar e mover workspaces.
      workspaces: servico,
      escolhas: escolhasDePasta,
      // R-17.8: a procura na pasta escolhida, com o manifesto do Kaiser; o resultado fica em `resultadosDaProcura`.
      procura: procuraLentaNoTeste(
        criarProcuraDoPrincipal({
          resultados: resultadosDaProcura,
          situacoes: (reais) => servico.situacaoDasPastas(reais),
          workspaces: () => servico.visao().workspaces,
          avisar: (aviso) => avisos.acrescentar(aviso),
        }),
      ),
      // R-17.9: os perfis do campo "Perfil do git" do diálogo "Novo workspace".
      perfis,
      // A cada `projetos.mudou`, os controles da janela ganham a cor e o tema do workspace ativo, também vazio (R-17.6,
      // R-17.16); sem workspace, o neutro no padrão — D-123.
      aoMudarProjetos: (visao) => {
        const janela = janelaAtual();
        if (!janela) return;
        const workspace = visao.workspaces.find((w) => w.id === visao.workspaceAtivoId);
        aplicarCorDaBarraDeTitulo(janela, workspace?.cor ?? null, workspace?.tema ?? 'padrao');
      },
    },
    arvore: { servico, gerente, sistema, avisos, sonda, tipoDeUnidade },
    git: { servico, gerente: gerenteDeGit, detalhes: criarLeitorDeDetalhes() },
    // Editor (F-03): abre e grava os arquivos das abas; o tamanho da fonte fica nas configurações do Mimic (R-03.4).
    editor: { servico, editor, vigia, configuracoes: {
        inicial: dados.inicial.configuracoes,
        alterar: (fn) => dados.configuracoes.alterar(fn),
        // R-19.8: desligar esvazia `terminais.json`; ligar grava na hora as abas abertas.
        aoMudarContinuar: (ligado) => void guardados.definirLigado(ligado).catch((erro: unknown) => registrarErro('terminais', 'terminais.continuar-falhou', erro)),
      },
    },
    // Recuperação e fechamento (F-13, F-14) e o erro inesperado da interface (R-06.11): no log, só o nome da classe do erro.
    fechamento: {
      servico,
      copias,
      fechamento: () => fechamento,
      aoInstalar: (emissores) => {
        avisosDoFechamento = emissores;
      },
      registrarErroDaInterface: (nome) => registrar({ nivel: 'erro', origem: 'interface', codigo: 'interface.erro_inesperado', dados: { estado: nome } }),
    },
    indice: { indice, pesquisa: criarPesquisaDeArquivos({ indice, raizDe: (projetoId, pastaId) => servico.raizDe(projetoId, pastaId) }) },
    contexto: { servico, gerente: gerenteDeContexto, cofre, clickup, sistema },
    // D-264: a conversa com o Kaiser. Roda o `claude.exe` da pessoa na raiz do projeto, só em pasta confiável.
    kaiser: {
      raizDe: raizDoProjeto,
      existe: (projetoId) => servico.visao().projetos.some((p) => p.id === projetoId),
      confiavel,
      // R-17.12: a sessão roda `gh` no projeto com a conta do perfil do workspace dele, resolvida a cada pergunta (como os
      // terminais); perfil inválido dá a pasta vazia do Mimic (falha fechada).
      contaDoGh: (projetoId) => contaDoProjeto(perfis, servico.visao(), projetoId),
      criar: (emitir) => {
        const novo = criarKaiser({
          emitir,
          memoria: criarMemoriaDeSessoes(app.getPath('userData')),
          // D-277: o Kaiser roda na conta ativa do Claude (a pasta dela por CLAUDE_CONFIG_DIR).
          ambiente: () => ({ ...process.env, ...contas.variaveisDoKaiser() }),
          localizar: () => {
            const pastas = servico.visao().projetos.map((p) => servico.raizDe(p.id, p.pastaId)).filter((r): r is string => r !== null);
            // O mesmo PATH dos terminais: no artefato de teste, o substituto vem antes e nenhum Claude real fica nele.
            return localizarClaude(pathParaProgramas(), pastas, process.env.USERPROFILE);
          },
        });
        pararKaiser = () => novo.pararTodas();
        return novo;
      },
    },
    // D-271: personas e skills são os arquivos .claude do Claude Code. No artefato de teste, a pasta global é uma pasta própria.
    claude: {
      pastaGlobal: () => (__MIMIC_TESTE__ ? join(app.getPath('userData'), 'claude-de-teste') : join(app.getPath('home'), '.claude')),
      raizDe: raizDoProjeto,
      existe: (projetoId) => servico.visao().projetos.some((p) => p.id === projetoId),
      confiavel,
    },
    contas: { servico: contas },
    atualizacao: { servico: atualizacao },
    github: { servico: contasDoGithub },
    notificacoes: { servico: notificacoes },
    linguagem: {
      servico,
      criar: (saidas) => {
        const novo = criarIntermediario({
          supervisor: servidoresDeLinguagem,
          projetoAberto: (projetoId) => servico.visao().projetos.some((p) => p.id === projetoId),
          raizDe: (projetoId, pastaId) => servico.raizDe(projetoId, pastaId),
          // Fatia 14 (D-230, D-231, D-233): a pasta virtual das bibliotecas, as linhas das referências e o Prettier do projeto.
          pastaDasBibliotecas: () => pastaDaLinguagem(__dirname),
          lerBiblioteca: (relativo) => lerBiblioteca(pastaDaLinguagem(__dirname), relativo),
          lerTrechos,
          usaPrettier,
          pedemConfianca: (projetoId) => detectados.get(projetoId) ?? [],
          ...saidas,
        });
        intermediario = novo;
        aquecerAtivo();
        return novo;
      },
    },
    contagemDeBarradas: () => {
      const c = contagemDeBloqueios();
      return c.navegacoes + c.aberturas;
    },
    // A tabela de projetos de teste só é lida no artefato de teste.
    projetosDeTeste: __MIMIC_TESTE__ ? lerProjetosDeTeste(process.env) : new Map(),
    controleDoSistema: sistemaDeTeste?.controle,
    projetoParaTerminalDeTeste: () => {
      const { projetos, ativoId } = servico.visao();
      const ativo = projetos.find((p) => p.id === ativoId);
      return ativo && servico.raizDe(ativo.id, ativo.pastaId) !== null ? ativo.id : null;
    },
  });
  // A partida verifica os abertos em segundo plano (cada um até 2 s): a janela abre com eles em "verificando". No log, só
  // as contagens, nunca nome nem caminho.
  const projetosIniciados = servico.iniciar().then(
    () => {
      // O serviço também acusa descartados na partida (pasta de dados do Mimic, conflito que a chave revela): mesmo aviso, uma vez.
      avisosDosDados.descartadosDoServico(servico.descartados());
      const estados = servico.visao().projetos.map((p) => p.estado);
      const contar = (estado: string): number => estados.filter((e) => e === estado).length;
      registrar({ nivel: 'info', origem: 'projetos', codigo: 'projetos.partida', dados: { estado: `disponiveis=${contar('disponivel')} indisponiveis=${contar('indisponivel')}` } });
    },
    (erro: unknown) => registrarErro('projetos', 'projetos.partida_falhou', erro),
  );
  // Todos verificados (ou a partida falhou): se o ativo não voltou, os shells dos outros projetos não esperam mais por ele (R-19.5).
  void projetosIniciados.then(() => restaurador.partidaConcluida());
  registrarProtocoloApp(RAIZ_DA_INTERFACE);
  // Imagens do preview de Markdown (R-11.5, D-051): arquivo do projeto por outro esquema e outra origem, só de projeto
  // aberto e disponível, confinado à pasta dele, de tipo fechado e até 5 MiB.
  registrarProtocoloDoProjeto({ servico });
  const janela = criarJanela({ salvo: dados.inicial.janela, guardar: (fn) => dados.janela.alterar(fn) });
  // D-282: ícone e "abrir de novo" da barra de tarefas apontando para um .ico do disco (o do app.asar o Windows não lê).
  void garantirIconeNoDisco(join(__dirname, '../recursos/mimic.ico'), join(lugaresDaInstalacao.raiz, 'mimic.ico')).then((icone) => {
    if (icone === null || janela.isDestroyed()) return;
    janela.setAppDetails({ appId: ID_DO_APLICATIVO, appIconPath: icone, appIconIndex: 0, relaunchCommand: comandoParaReabrir(process.execPath, lugaresDaInstalacao), relaunchDisplayName: 'Mimic' });
  });
  // O ouvinte entra logo depois de criar a janela, antes de a carga poder terminar. A partida resolve mesmo quando falha (o
  // erro já foi para o log): o gerente só olha a visão que existir. A carga que falha também libera a observação; a janela
  // destruída antes de carregar resolve sem iniciar (`false`).
  const primeiraCarga = new Promise<boolean>((resolver) => {
    janela.webContents.once('did-finish-load', () => resolver(true));
    janela.webContents.on('did-fail-load', (_evento, _codigo, _descricao, _url, quadroPrincipal) => {
      if (quadroPrincipal) resolver(true);
    });
    janela.once('closed', () => resolver(false));
  });
  // F-14 (D-190): fechar a janela passa pela interface, que grava, espera as gravações e pergunta pelo que sobrar. Só se pede
  // a quem pode responder: interface que não carregou, está carregando ou caiu deixa a janela fechar direto (as cópias de
  // recuperação ficam para a próxima abertura).
  let interfaceNoAr = false;
  janela.webContents.on('did-finish-load', () => {
    interfaceNoAr = true;
  });
  const instalado = instalarFechamento({
    janela,
    pedir: () => {
      if (!interfaceNoAr || avisosDoFechamento === null || janela.webContents.isDestroyed() || janela.webContents.isCrashed()) return false;
      avisosDoFechamento.pedir();
      return true;
    },
    // CA-13.3: depois de um fechamento normal não sobra cópia (menos as que a pessoa ainda não decidiu no diálogo de R-13.2).
    aoConfirmar: () => copias.limparAoSair(),
  });
  fechamento = instalado;
  // A interface recarregou (R-06.11) ou caiu: a pergunta que estava com ela não vale mais, e a lista de arquivos abertos do
  // principal é das abas antigas (pendência da D-173): zera, porque a interface nova começa sem aba nenhuma.
  const interfaceSaiu = (): void => {
    interfaceNoAr = false;
    instalado.cancelar();
    for (const projeto of servico.visao().projetos) editor.esquecerProjeto(projeto.id);
    // O cliente de linguagem da interface antiga não existe mais: os documentos dele saem dos servidores.
    intermediario?.interfaceSaiu();
  };
  janela.webContents.on('did-start-navigation', (detalhes) => {
    if (detalhes.isMainFrame && !detalhes.isSameDocument) interfaceSaiu();
  });
  janela.webContents.on('render-process-gone', interfaceSaiu);
  // R-13.3: a sessão do Windows está terminando (desligar, reiniciar, sair). Sem diálogo: a interface grava já as cópias de
  // recuperação, os dados do Mimic vão ao disco e a janela fecha sem passar pela pergunta. O Windows dá poucos segundos.
  // Antes de tudo, nos dois eventos: o Windows encerra os processos do Claude logo depois, e isso não pode mudar o arquivo
  // (R-19.4). O `query-session-end` é só a pergunta: sem `session-end` nem `before-quit` em 10 s, descongela (D-314).
  const congelamentoDaSessao = congelamentoDaSessaoDoWindows({
    congelar: () => guardados.congelar('sessao-do-windows'),
    descongelar: () => guardados.descongelar(),
  });
  app.on('before-quit', () => congelamentoDaSessao.saindo());
  const sessaoEncerrando = (): void => {
    instalado.sessaoEncerrando();
    if (interfaceNoAr) avisosDoFechamento?.sessaoEncerrando();
    void dados.descarregar().catch(() => undefined);
  };
  janela.on('query-session-end', () => {
    congelamentoDaSessao.consulta();
    sessaoEncerrando();
  });
  janela.on('session-end', () => {
    congelamentoDaSessao.fim();
    sessaoEncerrando();
  });
  if (__MIMIC_TESTE__) {
    // O Windows não deixa um teste encerrar a sessão nem a atualização reiniciar sem relançar: os testes do plano 20 chamam estes.
    const eventoDaSessao = () => ({ preventDefault: () => undefined, reasons: ['shutdown'] });
    const ganchos: GanchosDeTeste = {
      encerrarSessaoDoWindows: () => {
        janela.emit('query-session-end', eventoDaSessao());
        janela.emit('session-end', eventoDaSessao());
        // O Windows encerra o processo logo depois do `session-end`; sem isto o teste ficaria com um Mimic que não sai. A espera
        // deixa o teste matar o Claude (como o Windows faz) entre o aviso e a saída.
        setTimeout(() => app.quit(), 2000);
      },
      reiniciarSemRelancar: () => reiniciarParaAtualizar(null),
      pidsDosShells: () => supervisor.pidsDosShells(),
      sessaoDoClaude: (terminalId) => supervisor.sessaoDoClaude(terminalId),
      consultarAvisosAgora: () => notificacoes.consultarAgora(),
      avisarVersao: (versao) => notificacoes.versaoNova(versao),
    };
    (globalThis as { mimicTeste?: GanchosDeTeste }).mimicTeste = ganchos;
  }
  void Promise.all([projetosIniciados, primeiraCarga]).then(([, carregou]) => {
    if (carregou && !janela.isDestroyed()) {
      gerente.iniciar();
      gerenteDeGit.iniciar();
      buscaAutomatica.iniciar();
      vigia.iniciar();
      // R-16.5: a consulta automática da PR do projeto que já nasce ativo só sai daqui em diante, com o Mimic utilizável.
      void cofre.carregar().then(() => gerenteDeContexto.iniciar());
      // F-18: o registro do sino é lido e as consultas das contas começam (o artefato de teste chama o gancho também).
      void notificacoes.iniciar().catch((erro: unknown) => registrarErro('notificacoes', 'notificacoes.inicio_falhou', erro));
    }
  });
  // R-16.5: ao voltar (janela restaurada ou mostrada de novo), uma atualização, se alguma volta do intervalo foi perdida.
  janela.on('restore', () => gerenteDeContexto.janelaVoltou());
  // F-18 (D-316, decisão 1): o terminal visível só conta como "na tela" com a janela em foco.
  notificacoes.janelaComFoco(janela.isFocused());
  janela.on('focus', () => notificacoes.janelaComFoco(true));
  janela.on('blur', () => notificacoes.janelaComFoco(false));
  janela.on('show', () => gerenteDeContexto.janelaVoltou());
  // Controles da janela na cor e no tema do workspace ativo (D-123, R-17.16): já os da carga (a janela nasce neutra, no
  // padrão) e, a cada `projetos.mudou`, de novo com os do workspace ativo.
  const workspaceInicial = servico.visao().workspaces.find((w) => w.id === servico.visao().workspaceAtivoId);
  aplicarCorDaBarraDeTitulo(janela, workspaceInicial?.cor ?? null, workspaceInicial?.tema ?? 'padrao');
});

app.on('window-all-closed', () => {
  app.quit();
});

/**
 * Só no artefato de teste: `MIMIC_TESTE_PROCURA_LENTA_MS` faz a procura de repositórios (R-17.8) esperar antes de começar, para o
 * andamento e o "Cancelar" do diálogo ficarem na tela (CA-17.1). A espera respeita o cancelamento. Fora do teste, a procura é a mesma.
 */
function procuraLentaNoTeste<P extends { procurar(caminho: string, opcoes: { sinal: AbortSignal; aoAvancar(n: number): void }): Promise<unknown> }>(procura: P): P {
  const demora = __MIMIC_TESTE__ ? Number(process.env.MIMIC_TESTE_PROCURA_LENTA_MS ?? '0') : 0;
  if (!(demora > 0)) return procura;
  return {
    ...procura,
    procurar: async (caminho: string, opcoes: { sinal: AbortSignal; aoAvancar(n: number): void }) => {
      await new Promise<void>((resolver, rejeitar) => {
        const prazo = setTimeout(resolver, Math.min(demora, 30_000));
        opcoes.sinal.addEventListener('abort', () => {
          clearTimeout(prazo);
          rejeitar(opcoes.sinal.reason);
        }, { once: true });
      });
      return procura.procurar(caminho, opcoes);
    },
  };
}
