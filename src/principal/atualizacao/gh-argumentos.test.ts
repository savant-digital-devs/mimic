import { describe, expect, it } from 'vitest';
import { argumentosDoGh } from '../github/executor-do-gh';

describe('operações do gh da atualização (D-278)', () => {
  it('lista os lançamentos do repositório fixo do Mimic', () => {
    expect(argumentosDoGh({ operacao: 'lancamentos-do-mimic' })).toEqual(['api', '--hostname', 'github.com', 'repos/savant-digital-devs/mimic/releases?per_page=20']);
  });
  it('baixa só um zip com nome e etiqueta no padrão, para uma pasta absoluta', () => {
    const pedido = { operacao: 'baixar-do-mimic' as const, etiqueta: 'v0.18.0-alpha.1', arquivo: 'Mimic-0.1.0-bbbbbbb-windows-x64.zip', pasta: 'C:\\dados\\atualizacao' };
    expect(argumentosDoGh(pedido)).toEqual(['release', 'download', 'v0.18.0-alpha.1', '--repo', 'github.com/savant-digital-devs/mimic', '--pattern=Mimic-0.1.0-bbbbbbb-windows-x64.zip', '--dir=C:\\dados\\atualizacao', '--clobber']);
    expect(argumentosDoGh({ ...pedido, etiqueta: '--repo=x' })).toBeNull();
    expect(argumentosDoGh({ ...pedido, arquivo: '*.zip' })).toBeNull();
    expect(argumentosDoGh({ ...pedido, pasta: 'relativa' })).toBeNull();
  });
});

describe('operações das contas do gh (D-281)', () => {
  it('listar, trocar e sair, com o login colado à opção e validado', () => {
    expect(argumentosDoGh({ operacao: 'contas-do-gh' })).toEqual(['auth', 'status', '--hostname', 'github.com', '--json', 'hosts']);
    expect(argumentosDoGh({ operacao: 'trocar-conta-do-gh', login: 'savant-digital-devs' })).toEqual(['auth', 'switch', '--hostname', 'github.com', '--user=savant-digital-devs']);
    expect(argumentosDoGh({ operacao: 'sair-da-conta-do-gh', login: 'x' })).toEqual(['auth', 'logout', '--hostname', 'github.com', '--user=x']);
    expect(argumentosDoGh({ operacao: 'trocar-conta-do-gh', login: '-x' })).toBeNull();
    expect(argumentosDoGh({ operacao: 'trocar-conta-do-gh', login: 'a b' })).toBeNull();
  });
});
