import './seguranca/recusar-depuracao';
import { app, BrowserWindow } from 'electron';
import { aoFalharDeDisco } from './arquivos/erro-de-disco';
import { instalarCanais } from './canais/instalar';
import { criarRegistroDoPrincipal } from './canais/principal';
import { lerProjetosDeTeste } from './canais/projetos-de-teste';
import { abrirDadosDoMimic } from './dados/dados-do-mimic';
import { prepararPastaDeDados } from './dados/pasta-dados';
import { pedirInstanciaUnica } from './instancia-unica';
import { iniciarLog, registrar } from './log/log';
import { instalarBloqueios, contagemDeBloqueios } from './janela/bloqueios';
import { aplicarCorDaBarraDeTitulo } from './janela/barra-de-titulo';
import { criarJanela, RAIZ_DA_INTERFACE } from './janela/criar-janela';
import { declararEsquemaApp, registrarProtocoloApp } from './janela/protocolo-app';
import { testeDeFumacaDosNativos } from './nativos/teste-de-fumaca';
import { criarSistema } from './sistema/sistema';
import { criarSistemaDeTeste } from './sistema/sistema-de-teste';
import { Supervisor } from './terminais/supervisor';

/** Identificador do aplicativo no Windows (AppUserModelID). */
const ID_DO_APLICATIVO = 'br.com.mimic.app';

// Primeira coisa do principal: a pasta de dados do ambiente (antes do `ready` e da trava de instância).
const pastaDados = prepararPastaDeDados();
iniciarLog(pastaDados);

// A trava é por pasta de dados, pedida antes de ler qualquer dado. A segunda instância sai sem abrir nada.
const instanciaDona = pedirInstanciaUnica(() => registrar({ nivel: 'info', origem: 'instancia', codigo: 'instancia.foco_pedido' }));
if (!instanciaDona) {
  // A segunda instância só sai: nada mais do módulo roda nela.
  app.exit(0);
} else {
  // Identificador próprio do aplicativo: a barra de tarefas agrupa as janelas e usa o ícone do Mimic, não o do Electron.
  app.setAppUserModelId(ID_DO_APLICATIVO);

  declararEsquemaApp();
  instalarBloqueios();
}

if (instanciaDona) void app.whenReady().then(async () => {
  const dados = await abrirDadosDoMimic(pastaDados, {
    // Só o nome do arquivo e o aviso vão ao log, nunca o conteúdo.
    aoAvisar: (arquivo, aviso) => registrar({ nivel: 'erro', origem: 'dados', codigo: 'dados.aviso', dados: { operacao: arquivo, estado: aviso } }),
    aoFalharGravacao: (arquivo, motivo) => registrar({ nivel: 'erro', origem: 'dados', codigo: 'dados.falha_de_gravacao', dados: { operacao: arquivo, estado: motivo } }),
  });
  // Grava o que estiver pendente antes de sair.
  let dadosGravados = false;
  app.on('before-quit', (evento) => {
    if (dadosGravados) return;
    evento.preventDefault();
    dadosGravados = true;
    void dados.descarregar().finally(() => app.quit());
  });
  testeDeFumacaDosNativos();
  // O supervisor sobe o processo de terminais e o vigia sob demanda, no primeiro terminal; aqui só é criado.
  const supervisor = new Supervisor({
    pastaDados: app.getPath('userData'),
    // Sem cadastro de projetos ainda (outra fatia): o shell abre na pasta de dados do Mimic.
    pastaDoProjeto: () => app.getPath('userData'),
    pastasDeProjeto: () => [],
  });
  supervisor.instalarEncerramento(app);
  // O detalhe das falhas de disco (só o código do contrato e o errno) vai para o log; a interface nunca o vê.
  aoFalharDeDisco(({ codigo, errno }) => registrar({ nivel: 'erro', origem: 'arquivos', codigo: 'arquivos.falha_de_disco', dados: { estado: `${codigo} ${errno}` } }));
  // Ponto único de pasta, Explorer e link. No artefato de teste é o substituto (sem diálogo, Explorer nem navegador),
  // e o controle dele é entregue aos canais de teste (teste.sistema*).
  const janelaAtual = (): BrowserWindow | null => BrowserWindow.getAllWindows()[0] ?? null;
  const sistemaDeTeste = __MIMIC_TESTE__ ? criarSistemaDeTeste(janelaAtual) : undefined;
  const sistema = sistemaDeTeste?.sistema ?? criarSistema(janelaAtual);
  // Os canais da casca (tarefas seguintes da fatia 03) consomem o `sistema`.
  void sistema;
  instalarCanais(criarRegistroDoPrincipal(), {
    versao: () => app.getVersion(),
    supervisor,
    contagemDeBarradas: () => {
      const c = contagemDeBloqueios();
      return c.navegacoes + c.aberturas;
    },
    // A tabela de projetos de teste só é lida no artefato de teste.
    projetosDeTeste: __MIMIC_TESTE__ ? lerProjetosDeTeste(process.env) : new Map(),
    controleDoSistema: sistemaDeTeste?.controle,
  });
  registrarProtocoloApp(RAIZ_DA_INTERFACE);
  const janela = criarJanela({ salvo: dados.inicial.janela, guardar: (fn) => dados.janela.alterar(fn) });
  // Controles da janela na cor do projeto ativo (D-123). Sem o serviço de projetos ligado ainda, começa neutra; quem
  // publicar `projetos.mudou` (tarefa 8) chama de novo com a cor do ativo a cada troca do ativo ou da cor dele.
  aplicarCorDaBarraDeTitulo(janela, null);
});

app.on('window-all-closed', () => {
  app.quit();
});
