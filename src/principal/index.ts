import './seguranca/recusar-depuracao';
import { dirname, join } from 'node:path';
import { app } from 'electron';
import { lerConfiguracaoDeTeste } from './arquivos/configuracao-de-teste';
import { aoFalharDeDisco } from './arquivos/erro-de-disco';
import { registrar as registrarNoLog } from './arquivos/registro-minimo';
import { instalarCanais } from './canais/instalar';
import { criarRegistroDoPrincipal } from './canais/principal';
import { lerProjetosDeTeste } from './canais/projetos-de-teste';
import { escolherPastaDeDados, type ConfiguracaoDeTeste } from './dados/escolher-pasta-de-dados';
import { instalarBloqueios, contagemDeBloqueios } from './janela/bloqueios';
import { criarJanela, RAIZ_DA_INTERFACE } from './janela/criar-janela';
import { declararEsquemaApp, registrarProtocoloApp } from './janela/protocolo-app';
import { testeDeFumacaDosNativos } from './nativos/teste-de-fumaca';
import { Supervisor } from './terminais/supervisor';

/** Identificador do aplicativo no Windows (AppUserModelID). */
const ID_DO_APLICATIVO = 'br.com.mimic.app';

// Primeira coisa do principal: a pasta de dados, antes do `ready`. O redirecionamento completo por ambiente é da tarefa 10.
// O arquivo de configuração ao lado do executável só existe na cópia sob teste; em desenvolvimento ele não vale.
let configuracaoDeTeste: ConfiguracaoDeTeste | undefined;
try {
  configuracaoDeTeste = __MIMIC_DEV__ ? undefined : lerConfiguracaoDeTeste(dirname(process.execPath));
} catch (erro) {
  console.error(erro instanceof Error ? erro.message : erro);
  process.exit(2);
}
const pastaDados = escolherPastaDeDados({
  teste: __MIMIC_TESTE__,
  desenvolvimento: __MIMIC_DEV__,
  env: process.env,
  configuracaoDeTeste,
  appData: app.getPath('appData'),
});
if (pastaDados) {
  app.setPath('userData', pastaDados);
  app.setPath('sessionData', join(pastaDados, 'sessao'));
  app.setPath('crashDumps', join(pastaDados, 'quedas'));
}

// Identificador próprio do aplicativo: a barra de tarefas agrupa as janelas e usa o ícone do Mimic, não o do Electron.
app.setAppUserModelId(ID_DO_APLICATIVO);

declararEsquemaApp();
instalarBloqueios();

void app.whenReady().then(() => {
  testeDeFumacaDosNativos(app.getPath('userData'));
  // O supervisor sobe o processo de terminais e o vigia sob demanda, no primeiro terminal; aqui só é criado.
  const supervisor = new Supervisor({
    pastaDados: app.getPath('userData'),
    // Sem cadastro de projetos ainda (outra fatia): o shell abre na pasta de dados do Mimic.
    pastaDoProjeto: () => app.getPath('userData'),
    pastasDeProjeto: () => [],
  });
  supervisor.instalarEncerramento(app);
  // O detalhe das falhas de disco (só o código do contrato e o errno) vai para o log; a interface nunca o vê.
  aoFalharDeDisco(({ codigo, errno }) => registrarNoLog(app.getPath('userData'), 'erro', 'arquivos.falha_de_disco', { codigo, errno }));
  instalarCanais(criarRegistroDoPrincipal(app.getPath('userData')), {
    versao: () => app.getVersion(),
    supervisor,
    contagemDeBarradas: () => {
      const c = contagemDeBloqueios();
      return c.navegacoes + c.aberturas;
    },
    // A tabela de projetos de teste só é lida no artefato de teste.
    projetosDeTeste: __MIMIC_TESTE__ ? lerProjetosDeTeste(process.env) : new Map(),
  });
  registrarProtocoloApp(RAIZ_DA_INTERFACE);
  criarJanela();
});

app.on('window-all-closed', () => {
  app.quit();
});
