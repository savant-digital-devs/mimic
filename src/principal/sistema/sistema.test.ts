import { describe, expect, it, vi } from 'vitest';
import { falha, ok, type Resultado } from '../../compartilhado/erros';

const conferirPastaLocal = vi.hoisted(() => vi.fn<(caminho: string) => Promise<Resultado<string>>>());
vi.mock('../arquivos/conferir-pasta-local', () => ({ conferirPastaLocal }));
vi.mock('../log/log', () => ({ registrar: vi.fn() }));

import { criarSistema } from './sistema';

function montar(opcoes: { aoAbrirSeletor?: () => Promise<string | null> } = {}) {
  const abrirNoShell = vi.fn<(caminho: string) => Promise<string>>(async () => '');
  const abrirExterno = vi.fn<(url: string) => Promise<void>>(async () => undefined);
  const seletor = vi.fn(opcoes.aoAbrirSeletor ?? (async () => null));
  const sistema = criarSistema(() => null, abrirNoShell, { seletor, abrirExterno });
  return { sistema, abrirNoShell, abrirExterno, seletor };
}

describe('Sistema.abrirLink', () => {
  it.each([
    'file:///C:/Windows/System32/calc.exe',
    'javascript:alert(1)',
    'data:text/html,<b>x</b>',
    'ms-msdt:/id PCWDiagnostic',
    'search-ms:query=x&crumb=location:\\\\servidor\\x',
    '\\\\servidor\\compartilhamento\\x.exe',
    'mimic://abrir',
    'https://usuario:senha@exemplo.invalid/a',
    'https://usuario@exemplo.invalid/a',
    'exemplo.invalid/a',
    '/a/b',
    '',
    `https://exemplo.invalid/${'a'.repeat(2048)}`,
    'https://exemplo.invalid/a\nb',
  ])('recusa %j sem chamar o shell', async (url) => {
    const { sistema, abrirExterno } = montar();
    const resultado = await sistema.abrirLink(url);
    expect(resultado.ok).toBe(false);
    expect(abrirExterno).not.toHaveBeenCalled();
  });

  it('aceita https://exemplo.invalid/a e http, e entrega o endereço ao shell', async () => {
    const { sistema, abrirExterno } = montar();
    expect(await sistema.abrirLink('https://exemplo.invalid/a')).toEqual(ok(undefined));
    expect(await sistema.abrirLink('http://exemplo.invalid/b?c=1')).toEqual(ok(undefined));
    expect(abrirExterno.mock.calls.map((c) => c[0])).toEqual(['https://exemplo.invalid/a', 'http://exemplo.invalid/b?c=1']);
  });

  it('aceita o limite de 2.048 caracteres', async () => {
    const { sistema } = montar();
    const base = 'https://exemplo.invalid/';
    expect((await sistema.abrirLink(base + 'a'.repeat(2048 - base.length))).ok).toBe(true);
  });

  it('falha do shell vira resultado de falha, não exceção', async () => {
    const { sistema, abrirExterno } = montar();
    abrirExterno.mockRejectedValueOnce(new Error('sem navegador'));
    expect((await sistema.abrirLink('https://exemplo.invalid/a')).ok).toBe(false);
  });
});

describe('Sistema.mostrarNoExplorer', () => {
  it('recusa arquivo e caminho de rede sem chamar o shell', async () => {
    const { sistema, abrirNoShell } = montar();
    conferirPastaLocal.mockResolvedValueOnce(falha('NAO_ENCONTRADO'));
    expect((await sistema.mostrarNoExplorer('C:\\x\\arquivo.txt')).ok).toBe(false);
    conferirPastaLocal.mockResolvedValueOnce(falha('ENTRADA_INVALIDA'));
    expect((await sistema.mostrarNoExplorer('\\\\servidor\\x')).ok).toBe(false);
    expect(abrirNoShell).not.toHaveBeenCalled();
  });

  it('a pasta "a, b & c" chega ao shell com a barra final, como um caminho só', async () => {
    const { sistema, abrirNoShell } = montar();
    conferirPastaLocal.mockResolvedValueOnce(ok('C:\\t\\a, b & c\\'));
    expect(await sistema.mostrarNoExplorer('C:\\t\\a, b & c')).toEqual(ok(undefined));
    expect(abrirNoShell).toHaveBeenCalledExactlyOnceWith('C:\\t\\a, b & c\\');
  });

  it('o shell que recusa (texto de erro) vira falha', async () => {
    const { sistema, abrirNoShell } = montar();
    conferirPastaLocal.mockResolvedValueOnce(ok('C:\\t\\'));
    abrirNoShell.mockResolvedValueOnce('recusado');
    expect((await sistema.mostrarNoExplorer('C:\\t')).ok).toBe(false);
  });
});

describe('Sistema.escolherPasta', () => {
  it('duas chamadas simultâneas abrem um seletor só e dividem o resultado; depois de fechar, um novo abre', async () => {
    let fechar: (valor: string | null) => void = () => undefined;
    const { sistema, seletor } = montar({ aoAbrirSeletor: () => new Promise((resolver) => (fechar = resolver)) });
    const primeira = sistema.escolherPasta();
    const segunda = sistema.escolherPasta();
    expect(seletor).toHaveBeenCalledTimes(1);
    fechar('C:\\projetos\\loja');
    expect(await primeira).toBe('C:\\projetos\\loja');
    expect(await segunda).toBe('C:\\projetos\\loja');
    void sistema.escolherPasta();
    expect(seletor).toHaveBeenCalledTimes(2);
  });

  it('seletor que falha libera a próxima chamada', async () => {
    const { sistema, seletor } = montar();
    seletor.mockRejectedValueOnce(new Error('x'));
    await expect(sistema.escolherPasta()).rejects.toThrow();
    expect(await sistema.escolherPasta()).toBeNull();
  });
});
