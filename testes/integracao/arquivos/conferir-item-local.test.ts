// Conferência do item antes do Explorer (D-152, plano 04, tarefa 4) em disco real: só item local, dentro do projeto, chega ao
// `selecionarNoExplorer`. O link é o próprio link (o Explorer o marca, não o abre); o que está do outro lado de uma junção para
// fora é recusado. Raiz de rede é recusada pelo texto, sem tocar o disco (espiões no `lstat` e no `realpath`).
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { conferirItemLocal } from '../../../src/principal/arquivos/conferir-item-local';
import { criarJuncao } from '../../apoio/disco-windows';
import { pastaTemporaria } from '../../apoio/temporaria';

const espiao = vi.hoisted(() => ({ lstat: vi.fn(), realpath: vi.fn() }));
vi.mock('node:fs/promises', async (original) => {
  const real = await original<typeof import('node:fs/promises')>();
  espiao.lstat.mockImplementation(real.lstat);
  return { ...real, lstat: espiao.lstat };
});
vi.mock('node:fs', async (original) => {
  const real = await original<typeof import('node:fs')>();
  // `caminhoRealNativo` usa `realpath.native` (a versão de callback); o espião repassa a ela.
  const realpath = Object.assign((...args: Parameters<typeof real.realpath>) => real.realpath(...args), {
    native: (...args: Parameters<typeof real.realpath.native>) => {
      espiao.realpath(args[0]);
      return real.realpath.native(...args);
    },
  });
  return { ...real, realpath };
});

const area = pastaTemporaria('mimic-conferir-item-');
const raiz = join(area, 'projeto');
const fora = join(area, 'fora');
afterAll(() => rmSync(area, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }));

mkdirSync(join(raiz, 'src'), { recursive: true });
mkdirSync(fora, { recursive: true });
writeFileSync(join(raiz, 'src', 'a.ts'), '');
writeFileSync(join(fora, 'segredo.txt'), 'segredo');
criarJuncao(join(raiz, 'atalho-fora'), fora);

beforeEach(() => {
  espiao.lstat.mockClear();
  espiao.realpath.mockClear();
});

describe('CA-02.9: conferir item local', () => {
  it('arquivo e pasta dão ok, junção para fora como item dá o caminho do link, item dentro de junção para fora dá FORA_DO_PROJETO e inexistente dá NAO_ENCONTRADO', async () => {
    expect(await conferirItemLocal(raiz, 'src\\a.ts')).toEqual({ ok: true, valor: join(raiz, 'src', 'a.ts') });
    expect(await conferirItemLocal(raiz, 'src')).toEqual({ ok: true, valor: join(raiz, 'src') });
    // O próprio link está dentro do projeto: o Explorer marca o link, sem seguir para fora.
    expect(await conferirItemLocal(raiz, 'atalho-fora')).toEqual({ ok: true, valor: join(raiz, 'atalho-fora') });
    expect(await conferirItemLocal(raiz, 'atalho-fora\\segredo.txt')).toMatchObject({ ok: false, erro: { codigo: 'FORA_DO_PROJETO' } });
    expect(await conferirItemLocal(raiz, 'src\\nao-existe.ts')).toMatchObject({ ok: false, erro: { codigo: 'NAO_ENCONTRADO' } });
    expect(await conferirItemLocal(raiz, 'pasta-que-nao-existe\\a.ts')).toMatchObject({ ok: false, erro: { codigo: 'NAO_ENCONTRADO' } });
    // Nenhuma resposta de recusa leva o caminho de fora.
    expect(JSON.stringify(await conferirItemLocal(raiz, 'atalho-fora\\segredo.txt'))).not.toContain(fora);
  });

  it('raiz \\\\servidor\\x é recusada sem tocar o disco', async () => {
    for (const raizDeRede of ['\\\\servidor\\x', '\\\\servidor\\x\\', '//servidor/x', '\\\\?\\C:\\projeto', '\\\\.\\C:\\projeto', '\\\\?\\UNC\\servidor\\x']) {
      expect(await conferirItemLocal(raizDeRede, 'src\\a.ts'), raizDeRede).toMatchObject({ ok: false, erro: { codigo: 'UNIDADE_INDISPONIVEL' } });
    }
    expect(espiao.lstat).not.toHaveBeenCalled();
    expect(espiao.realpath).not.toHaveBeenCalled();
    // Controle positivo dos espiões: na raiz local o disco é tocado.
    await conferirItemLocal(raiz, 'src\\a.ts');
    expect(espiao.lstat).toHaveBeenCalled();
    expect(espiao.realpath).toHaveBeenCalled();
  });
});

describe('conferir item local: recusas pelo texto e o .cmd ao lado', () => {
  it('relativo vazio, com .., absoluto ou de rede é recusado com ENTRADA_INVALIDA sem tocar o disco', async () => {
    for (const relativo of ['', '..\\fora\\segredo.txt', 'src\\..\\..\\fora', 'C:\\Windows', '\\\\servidor\\x']) {
      expect(await conferirItemLocal(raiz, relativo), relativo).toMatchObject({ ok: false, erro: { codigo: 'ENTRADA_INVALIDA' } });
    }
    expect(espiao.lstat).not.toHaveBeenCalled();
    expect(espiao.realpath).not.toHaveBeenCalled();
  });

  it('item loja ausente com loja.cmd ao lado dá NAO_ENCONTRADO (nada completa a extensão) e nada roda', async () => {
    // Só a conferência: o `shell.showItemInFolder` de verdade abriria uma janela do Explorer, que o teste não pode deixar aberta.
    const pasta = join(raiz, 'armadilha');
    const marcador = join(area, 'marcador.txt');
    mkdirSync(pasta, { recursive: true });
    writeFileSync(join(pasta, 'loja.cmd'), `@echo off\r\necho rodou> "${marcador}"\r\n`);
    expect(await conferirItemLocal(raiz, 'armadilha\\loja')).toMatchObject({ ok: false, erro: { codigo: 'NAO_ENCONTRADO' } });
    // O próprio .cmd é um item como outro: a conferência devolve o caminho para ser marcado, sem abrir nem executar.
    expect(await conferirItemLocal(raiz, 'armadilha\\loja.cmd')).toEqual({ ok: true, valor: join(pasta, 'loja.cmd') });
    expect(existsSync(marcador)).toBe(false);
  });
});
