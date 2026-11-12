import { describe, expect, it } from 'vitest';
import { deveRecusarDepuracao, NOMES_DE_DEPURACAO, temOpcaoDeDepuracao } from './opcoes-de-depuracao';

const PREFIXOS = ['--', '-', '/'];

describe('opções de depuração', () => {
  describe.each(NOMES_DE_DEPURACAO)('%s', (nome) => {
    it.each(PREFIXOS)('reconhece com o prefixo "%s", sozinha e com =valor', (prefixo) => {
      expect(temOpcaoDeDepuracao([`${prefixo}${nome}`])).toBe(true);
      expect(temOpcaoDeDepuracao(['Mimic.exe', `${prefixo}${nome}=9229`])).toBe(true);
    });

    it('reconhece com maiúsculas e mistura de caixa', () => {
      expect(temOpcaoDeDepuracao([`--${nome.toUpperCase()}=1`])).toBe(true);
      const mista = [...nome].map((letra, i) => (i % 2 === 0 ? letra.toUpperCase() : letra)).join('');
      expect(temOpcaoDeDepuracao([`-${mista}`])).toBe(true);
    });
  });

  it('cobre as opções que o Electron 45 honra (conferidas por experimento) e as de depuração do Node/Chromium', () => {
    expect(NOMES_DE_DEPURACAO).toEqual(
      expect.arrayContaining([
        'inspect',
        'inspect-brk',
        'inspect-brk-node',
        'inspect-port',
        'inspect-publish-uid',
        'debug-port',
        'remote-debugging-port',
        'remote-debugging-pipe',
        'remote-debugging-address',
        'remote-allow-origins',
      ]),
    );
  });

  it.each(['--Remote-Debugging-Port=1', '--INSPECT=9229', '-inspect', '-remote-debugging-port=1', '/remote-debugging-port=9222', '--REMOTE-DEBUGGING-PORT=9551'])(
    'reconhece a forma burlável %s',
    (argumento) => {
      expect(temOpcaoDeDepuracao(['Mimic.exe', argumento])).toBe(true);
    },
  );

  it.each([
    ['--js-flags=--inspect=9229'],
    ['--js-flags=--inspect-brk'],
    ['--JS-FLAGS=--INSPECT'],
    ['-js-flags=--max-old-space-size=100 --inspect'],
    ['/js-flags="--inspect=1"'],
  ])('reconhece --js-flags que contém inspect: %s', (argumento) => {
    expect(temOpcaoDeDepuracao([argumento])).toBe(true);
  });

  it('não confunde com argumentos comuns nem com nomes parecidos', () => {
    expect(
      temOpcaoDeDepuracao([
        'C:/Mimic/Mimic.exe',
        '--inspector',
        '--remote-debugging',
        'inspect',
        '--user-data-dir=x',
        '--js-flags=--max-old-space-size=100',
        '--js-flags',
        '--no-sandbox',
        '-h',
        '-',
        '',
        'C:/notas/inspect.txt',
        '/inspect-notas.txt',
        '--inspect-notas.txt',
        '--debug',
        '--debug-ports=1',
        'remote-debugging-port=1',
        '---inspect',
      ]),
    ).toBe(false);
  });

  it('não olha o que vem depois de -- isolado, mas olha o que vem antes', () => {
    expect(temOpcaoDeDepuracao(['--', '--inspect'])).toBe(false);
    expect(temOpcaoDeDepuracao(['--', '--inspect-notas.txt'])).toBe(false);
    expect(temOpcaoDeDepuracao(['--', '--REMOTE-DEBUGGING-PORT=1', '-inspect', '--js-flags=--inspect'])).toBe(false);
    expect(temOpcaoDeDepuracao(['Mimic.exe', '--inspect-notas.txt', '--', '--inspect-notas.txt'])).toBe(false);
    expect(temOpcaoDeDepuracao(['--inspect', '--', 'arquivo'])).toBe(true);
    expect(temOpcaoDeDepuracao(['-INSPECT=1', '--', 'arquivo'])).toBe(true);
  });

  it('recusa no uso diário, por argv ou execArgv, e aceita no teste e no desenvolvimento', () => {
    const base = { teste: false, desenvolvimento: false, argv: [] as string[], execArgv: [] as string[] };
    expect(deveRecusarDepuracao(base)).toBe(false);
    expect(deveRecusarDepuracao({ ...base, argv: ['--remote-debugging-port=9222'] })).toBe(true);
    expect(deveRecusarDepuracao({ ...base, argv: ['--REMOTE-DEBUGGING-PORT=9222'] })).toBe(true);
    expect(deveRecusarDepuracao({ ...base, execArgv: ['--inspect-brk'] })).toBe(true);
    expect(deveRecusarDepuracao({ ...base, execArgv: ['-inspect=0'] })).toBe(true);
    expect(deveRecusarDepuracao({ ...base, teste: true, argv: ['--inspect=0'] })).toBe(false);
    expect(deveRecusarDepuracao({ ...base, desenvolvimento: true, execArgv: ['--inspect'] })).toBe(false);
  });
});
