import { describe, expect, it } from 'vitest';
import { ok } from '../../compartilhado/erros';
import { construirApi } from '../../preload/api';
import { fonteDoPrincipal } from './fonte';

// A fonte da loja ligada à API gerada (a mesma que o preload expõe): cada método vai ao seu canal, com a entrada certa, e os
// eventos chegam pelos ouvintes de `aoEvento`. O IPC é falso.

function montar() {
  const pedidos: Array<{ canal: string; entrada: unknown }> = [];
  const ouvintes = new Map<string, (dados: unknown) => void>();
  const api = construirApi({
    invoke: (canal, entrada) => {
      pedidos.push({ canal, entrada });
      return Promise.resolve(ok(null));
    },
    on: (canal, ouvinte) => {
      ouvintes.set(canal, ouvinte);
      return () => ouvintes.delete(canal);
    },
  });
  return { fonte: fonteDoPrincipal(api), pedidos, ouvintes };
}

describe('fonteDoPrincipal', () => {
  it('cada método chama o canal do contrato com a entrada dele', async () => {
    const { fonte, pedidos } = montar();
    await fonte.listarProjetos();
    await fonte.listarAvisos();
    await fonte.estadoDoApp();
    await fonte.abrirProjeto();
    await fonte.dispensarAviso({ id: 'aviso-1' });
    await fonte.guardarInterface({ projetoId: 'p1', visao: 'terminal' });
    await fonte.ativarProjeto({ projetoId: 'p2' });
    expect(pedidos).toEqual([
      { canal: 'projetos.listar', entrada: {} },
      { canal: 'avisos.listar', entrada: {} },
      { canal: 'app.estado', entrada: {} },
      { canal: 'projetos.abrir', entrada: {} },
      { canal: 'avisos.dispensar', entrada: { id: 'aviso-1' } },
      { canal: 'projetos.guardarInterface', entrada: { projetoId: 'p1', visao: 'terminal' } },
      { canal: 'projetos.ativar', entrada: { projetoId: 'p2' } },
    ]);
  });

  it('projetos.mudou e avisos.novo chegam aos ouvintes, e a função devolvida desliga', () => {
    const { fonte, ouvintes } = montar();
    const visoes: unknown[] = [];
    const avisos: unknown[] = [];
    const desligarVisao = fonte.aoMudarProjetos((visao) => visoes.push(visao));
    fonte.aoNovoAviso((aviso) => avisos.push(aviso));
    ouvintes.get('projetos.mudou')?.({ projetos: [], ativoId: null });
    ouvintes.get('avisos.novo')?.({ id: 'a', nivel: 'erro', texto: 't' });
    expect(visoes).toEqual([{ projetos: [], ativoId: null }]);
    expect(avisos).toEqual([{ id: 'a', nivel: 'erro', texto: 't' }]);
    desligarVisao();
    expect(ouvintes.has('projetos.mudou')).toBe(false);
  });
});
