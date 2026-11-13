import { DADOS_VERSAO_MAIS_NOVA } from '../../../src/compartilhado/textos';
import { registrarEstado } from '../montador';

// Estado de tela dos avisos dos dados do Mimic (plano 03, tarefa 15). `preparar` recebe a janela de um Mimic recém-aberto sem
// dados, e o aviso real só nasce na leitura da partida; por isso a montagem entrega à loja, pelo caminho de `avisos.novo`
// (`simularAvisoNovo`, D-120), o mesmo aviso que o principal dá para `projetos.json` de versão mais nova: nível erro, texto
// da D-104 (D-133). O aviso dado pelo principal é conferido em `dados-somente-memoria.spec.ts`.

registrarEstado(2, 'aviso-dados', async (janela) => {
  await janela.evaluate((texto) => window.mimicTeste!.simularAvisoNovo({ id: 'montagem-aviso-dados', nivel: 'erro', texto }), DADOS_VERSAO_MAIS_NOVA);
  await janela.getByRole('alert').filter({ hasText: DADOS_VERSAO_MAIS_NOVA }).waitFor();
});
