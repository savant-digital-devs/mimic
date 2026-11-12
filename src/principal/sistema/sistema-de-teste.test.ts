import { describe, expect, it } from 'vitest';
import { criarSistemaDeTeste } from './sistema-de-teste';

describe('substituto de teste do Sistema', () => {
  it('sem proximaPasta o seletor devolve null; proximaPasta vale uma vez', async () => {
    const { sistema, controle } = criarSistemaDeTeste();
    expect(await sistema.escolherPasta()).toBeNull();
    controle.proximaPasta('C:\\p\\loja');
    expect(await sistema.escolherPasta()).toBe('C:\\p\\loja');
    expect(await sistema.escolherPasta()).toBeNull();
  });

  it('segurarSeletor mantém o diálogo aberto: duas chamadas, um seletor, e liberarSeletor entrega o caminho às duas', async () => {
    const { sistema, controle } = criarSistemaDeTeste();
    controle.segurarSeletor();
    const a = sistema.escolherPasta();
    const b = sistema.escolherPasta();
    await Promise.resolve();
    expect(controle.chamadas().filter((c) => c.acao === 'escolherPasta')).toHaveLength(1);
    controle.liberarSeletor('C:\\p\\x');
    expect(await a).toBe('C:\\p\\x');
    expect(await b).toBe('C:\\p\\x');
  });

  it('liberarSeletor(null) é cancelamento', async () => {
    const { sistema, controle } = criarSistemaDeTeste();
    controle.segurarSeletor();
    const a = sistema.escolherPasta();
    controle.liberarSeletor(null);
    expect(await a).toBeNull();
  });

  it('registra as chamadas de link, e não abre nada de verdade', async () => {
    const { sistema, controle } = criarSistemaDeTeste();
    expect((await sistema.abrirLink('https://exemplo.invalid/a')).ok).toBe(true);
    expect((await sistema.abrirLink('file:///x')).ok).toBe(false);
    expect(controle.chamadas()).toEqual([{ acao: 'abrirLink', valor: 'https://exemplo.invalid/a' }]);
  });
});
