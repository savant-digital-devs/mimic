import { ABRIR_PASTA, MOTIVO_RAIZ_DE_DISCO } from '../../../src/compartilhado/textos';
import { registrarEstado } from '../montador';

// Estados de tela da casca (plano 03, tarefa 9). Cada `preparar` recebe a janela de um Mimic recém-aberto sem dados.

registrarEstado(2, 'tela-inicial', async (janela) => {
  await janela.getByRole('main', { name: 'Tela inicial' }).getByRole('button', { name: ABRIR_PASTA }).waitFor();
});

/** Um erro na pilha de avisos: abrir a raiz de um disco é recusado com aviso de erro, que fica até "Fechar". */
registrarEstado(2, 'aviso-erro', async (janela) => {
  await janela.evaluate(() => window.mimicTeste!.sistema.proximaPasta('C:\\'));
  await janela.getByRole('main', { name: 'Tela inicial' }).getByRole('button', { name: ABRIR_PASTA }).click();
  await janela.getByRole('alert').filter({ hasText: MOTIVO_RAIZ_DE_DISCO }).waitFor();
});
