import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { inspecionarPastaDoGh, lerArquivoDePerfis, MAXIMO_LIDO, observarPerfis } from './disco-de-perfis';

const raiz = realpathSync.native(mkdtempSync(join(tmpdir(), 'mimic-perfis-disco-')));
afterAll(() => rmSync(raiz, { recursive: true, force: true }));

describe('disco dos perfis', () => {
  it('lê no máximo MAXIMO_LIDO bytes, diz ausente e recusa pasta no lugar do arquivo', () => {
    const grande = join(raiz, 'grande.conf');
    writeFileSync(grande, Buffer.alloc(3 * 1024 * 1024, 0x23));
    const lido = lerArquivoDePerfis(grande);
    expect(lido.tipo === 'ok' && lido.bytes.length).toBe(MAXIMO_LIDO);

    expect(lerArquivoDePerfis(join(raiz, 'nao-existe.conf'))).toEqual({ tipo: 'ausente' });
    mkdirSync(join(raiz, 'pasta.conf'));
    expect(lerArquivoDePerfis(join(raiz, 'pasta.conf'))).toEqual({ tipo: 'ilegivel' });
  });

  it('CA-17.7: junção no meio do caminho mostra o caminho real de fora', () => {
    const fora = join(raiz, 'fora', 'gh');
    mkdirSync(fora, { recursive: true });
    mkdirSync(join(raiz, 'usuario'));
    symlinkSync(join(raiz, 'fora'), join(raiz, 'usuario', 'ponte'), 'junction');

    const comum = join(raiz, 'usuario', 'comum');
    mkdirSync(comum);
    expect(inspecionarPastaDoGh(comum)).toEqual({ existe: true, real: comum });

    const pelaPonte = inspecionarPastaDoGh(join(raiz, 'usuario', 'ponte', 'gh'));
    expect(pelaPonte).toEqual({ existe: true, real: fora });
    expect(inspecionarPastaDoGh(join(raiz, 'usuario', 'ponte'))).toEqual({ existe: true, real: join(raiz, 'fora') });
    expect(inspecionarPastaDoGh(join(raiz, 'usuario', 'ponte', 'nao-existe'))).toMatchObject({ existe: false });
    expect(inspecionarPastaDoGh(join(raiz, 'usuario', 'comum', 'nao-existe'))).toMatchObject({ existe: false });
  });

  it('observarPerfis devolve o cancelamento, mesmo sem a pasta do arquivo', () => {
    const cancelar = observarPerfis(join(raiz, 'sem-pasta', 'perfis.conf'), () => undefined);
    expect(() => cancelar()).not.toThrow();
  });
});
