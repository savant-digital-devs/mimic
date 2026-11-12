import { describe, expect, it } from 'vitest';
import { deveRecusarDepuracao, OPCOES_DE_DEPURACAO, temOpcaoDeDepuracao } from './opcoes-de-depuracao';

describe('opções de depuração', () => {
  it.each(OPCOES_DE_DEPURACAO)('reconhece %s sozinha e com =valor', (opcao) => {
    expect(temOpcaoDeDepuracao([opcao])).toBe(true);
    expect(temOpcaoDeDepuracao(['Mimic.exe', `${opcao}=9229`])).toBe(true);
  });

  it('não confunde com argumentos parecidos nem olha depois de --', () => {
    expect(temOpcaoDeDepuracao(['--inspector', '--remote-debugging', 'inspect', '--user-data-dir=x'])).toBe(false);
    expect(temOpcaoDeDepuracao(['--', '--inspect'])).toBe(false);
  });

  it('recusa no uso diário, por argv ou execArgv, e aceita no teste e no desenvolvimento', () => {
    const base = { teste: false, desenvolvimento: false, argv: [] as string[], execArgv: [] as string[] };
    expect(deveRecusarDepuracao(base)).toBe(false);
    expect(deveRecusarDepuracao({ ...base, argv: ['--remote-debugging-port=9222'] })).toBe(true);
    expect(deveRecusarDepuracao({ ...base, execArgv: ['--inspect-brk'] })).toBe(true);
    expect(deveRecusarDepuracao({ ...base, teste: true, argv: ['--inspect=0'] })).toBe(false);
    expect(deveRecusarDepuracao({ ...base, desenvolvimento: true, execArgv: ['--inspect'] })).toBe(false);
  });
});
