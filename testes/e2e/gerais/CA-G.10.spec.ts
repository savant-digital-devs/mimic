import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';
import { abrirMimic, type MimicAberto } from '../../apoio/abrir-mimic';
import { eventosDoLog, iniciarSegundaInstancia } from '../../apoio/segunda-instancia';

// CA-G.10: nenhum teste toca %APPDATA%\Mimic nem %APPDATA%\Mimic-dev. A fotografia dessas pastas antes e depois da suíte é a da
// preparação global (tarefa 1); aqui se prova que a pasta de dados do teste é a única usada e que a trava é por pasta de dados.

const minusculo = (caminho: string) => resolve(caminho).toLowerCase();

async function estado(mimic: MimicAberto) {
  return mimic.app.evaluate(({ app, BrowserWindow }) => ({
    userData: app.getPath('userData'),
    sessionData: app.getPath('sessionData'),
    crashDumps: app.getPath('crashDumps'),
    temTrava: app.hasSingleInstanceLock(),
    janelas: BrowserWindow.getAllWindows().length,
  }));
}

test('CA-G.10: userData, sessionData e crashDumps ficam dentro de MIMIC_PASTA_DADOS', async () => {
  const mimic = await abrirMimic();
  try {
    const { userData, sessionData, crashDumps } = await estado(mimic);
    const raiz = minusculo(mimic.pastaDados);
    expect(minusculo(userData)).toBe(raiz);
    expect(minusculo(sessionData).startsWith(`${raiz}\\`)).toBe(true);
    expect(minusculo(crashDumps).startsWith(`${raiz}\\`)).toBe(true);
    expect(minusculo(userData)).not.toContain('\\roaming\\mimic');
  } finally {
    await mimic.fechar();
  }
});

test('CA-G.10: duas instâncias em pastas de dados diferentes mantêm cada uma a sua trava', async () => {
  const a = await abrirMimic();
  const b = await abrirMimic();
  try {
    expect(await estado(a)).toMatchObject({ temTrava: true, janelas: 1 });
    expect(await estado(b)).toMatchObject({ temTrava: true, janelas: 1 });
    expect(minusculo(a.pastaDados)).not.toBe(minusculo(b.pastaDados));

    // Uma terceira, em cada pasta, esbarra na trava de quem é dono daquela pasta e sai.
    for (const dono of [a, b]) {
      const terceira = await iniciarSegundaInstancia(dono, []);
      expect(await terceira.saiu).toBe(0);
      await expect.poll(() => eventosDoLog(dono.pastaDados, 'instancia.foco_pedido').length).toBe(1);
    }
    expect(await estado(a)).toMatchObject({ temTrava: true, janelas: 1 });
    expect(await estado(b)).toMatchObject({ temTrava: true, janelas: 1 });
  } finally {
    await b.fechar();
    await a.fechar();
  }
});
