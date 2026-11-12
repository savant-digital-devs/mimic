import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { NOME_LONGO } from '../nome-longo';
import { registrarEstado } from '../montador';
import { pastaTemporaria } from '../temporaria';

// Estados de tela da barra de título (plano 03, tarefa 10). `preparar` recebe a janela de um Mimic recém-aberto sem dados.

/** Pastas criadas pelas montagens; um ouvinte só apaga todas quando o processo de teste termina. */
const criadas = new Set<string>();
process.once('exit', () => {
  for (const pasta of criadas) rmSync(pasta, { recursive: true, force: true });
});

/**
 * Projeto ativo com nome de 40 caracteres (o limite): numa janela estreita o nome ganha reticências e o completo fica no
 * Tooltip (R-06.12). O projeto entra por "Abrir projeto", com uma pasta de mesmo nome (o nome do projeto é o da pasta).
 * A pasta fica em %TEMP%, com o prefixo dos testes, e é apagada quando o processo de teste termina (o montador não tem
 * gancho de limpeza; a pasta não pode sumir antes, porque o Mimic aberto a usa como projeto).
 */
registrarEstado(2, 'barra-de-titulo-nome-longo', async (janela) => {
  const base = pastaTemporaria('mimic-teste-nome-longo-');
  criadas.add(base);
  const pasta = join(base, NOME_LONGO);
  mkdirSync(pasta);
  await janela.evaluate((p) => window.mimicTeste!.sistema.proximaPasta(p), pasta);
  await janela.getByRole('main', { name: 'Tela inicial' }).getByRole('button', { name: 'Abrir projeto' }).click();
  await janela.getByRole('banner', { name: 'Barra de título' }).locator('[data-parte="projeto"]').filter({ hasText: NOME_LONGO }).waitFor();
});
