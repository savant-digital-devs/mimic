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

function montarComFerramentas() {
  const marcarNoExplorer = vi.fn<(caminho: string) => void>();
  const escreverNaAreaDeTransferencia = vi.fn<(texto: string) => void>();
  const abrirNoShell = vi.fn<(caminho: string) => Promise<string>>(async () => '');
  const sistema = criarSistema(() => null, abrirNoShell, {
    seletor: async () => null,
    abrirExterno: async () => undefined,
    marcarNoExplorer,
    escreverNaAreaDeTransferencia,
  });
  return { sistema, marcarNoExplorer, escreverNaAreaDeTransferencia, abrirNoShell };
}

const codigoDe = (r: Resultado<void>): string => (r.ok ? 'ok' : r.erro.codigo);

describe('CA-02.9: Sistema.copiarTexto', () => {
  it('texto vazio e texto de 32.768 caracteres dão ENTRADA_INVALIDA, e "a" chama o escritor com "a"', () => {
    const { sistema, escreverNaAreaDeTransferencia } = montarComFerramentas();
    expect(codigoDe(sistema.copiarTexto(''))).toBe('ENTRADA_INVALIDA');
    expect(codigoDe(sistema.copiarTexto('a'.repeat(32_768)))).toBe('ENTRADA_INVALIDA');
    expect(escreverNaAreaDeTransferencia).not.toHaveBeenCalled();
    expect(sistema.copiarTexto('a')).toEqual(ok(undefined));
    expect(escreverNaAreaDeTransferencia).toHaveBeenCalledExactlyOnceWith('a');
  });

  it('o limite de 32.767 caracteres passa; não texto é recusado; escritor que lança vira INESPERADO', () => {
    const { sistema, escreverNaAreaDeTransferencia } = montarComFerramentas();
    expect(sistema.copiarTexto('b'.repeat(32_767))).toEqual(ok(undefined));
    expect(codigoDe(sistema.copiarTexto(42 as unknown as string))).toBe('ENTRADA_INVALIDA');
    escreverNaAreaDeTransferencia.mockImplementationOnce(() => {
      throw new Error('área de transferência ocupada');
    });
    expect(codigoDe(sistema.copiarTexto('c'))).toBe('INESPERADO');
    expect(escreverNaAreaDeTransferencia).toHaveBeenCalledTimes(2);
  });
});

describe('CA-02.9: Sistema.selecionarNoExplorer', () => {
  it('caminho UNC não chama o shell', async () => {
    const { sistema, marcarNoExplorer, abrirNoShell } = montarComFerramentas();
    for (const caminho of ['\\\\servidor\\x\\a.ts', '//servidor/x/a.ts', '\\\\?\\C:\\p\\a.ts', '\\\\.\\COM1']) {
      expect(codigoDe(await sistema.selecionarNoExplorer(caminho)), caminho).toBe('ENTRADA_INVALIDA');
    }
    expect(marcarNoExplorer).not.toHaveBeenCalled();
    expect(abrirNoShell).not.toHaveBeenCalled();
  });

  it('relativo, controle e não texto são recusados; caminho local chega ao shell como está; shell que lança vira INESPERADO', async () => {
    const { sistema, marcarNoExplorer } = montarComFerramentas();
    for (const caminho of ['src\\a.ts', 'C:a.ts', 'C:\\p\\a\n.ts', '', 7 as unknown as string]) {
      expect(codigoDe(await sistema.selecionarNoExplorer(caminho)), String(caminho)).toBe('ENTRADA_INVALIDA');
    }
    expect(marcarNoExplorer).not.toHaveBeenCalled();
    expect(await sistema.selecionarNoExplorer('C:\\p\\a, b & c.ts')).toEqual(ok(undefined));
    expect(await sistema.selecionarNoExplorer('d:/p/x')).toEqual(ok(undefined));
    expect(marcarNoExplorer.mock.calls.map((c) => c[0])).toEqual(['C:\\p\\a, b & c.ts', 'd:/p/x']);
    marcarNoExplorer.mockImplementationOnce(() => {
      throw new Error('shell');
    });
    expect(codigoDe(await sistema.selecionarNoExplorer('C:\\p\\a.ts'))).toBe('INESPERADO');
  });
});
