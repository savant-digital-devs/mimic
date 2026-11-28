import { describe, expect, it } from 'vitest';
import { ok } from '../../compartilhado/erros';
import { construirApi } from '../../preload/api';
import { fonteDoPrincipal } from './fonte';

// A fonte da loja ligada à API gerada (a mesma que o preload expõe): cada método vai ao seu canal, com a entrada certa, e os
// eventos chegam pelos ouvintes de `aoEvento`. O IPC é falso.

function montar(respostas: Record<string, unknown> = {}) {
  const pedidos: Array<{ canal: string; entrada: unknown }> = [];
  const ouvintes = new Map<string, (dados: unknown) => void>();
  const api = construirApi({
    invoke: (canal, entrada) => {
      pedidos.push({ canal, entrada });
      return Promise.resolve(ok(canal in respostas ? respostas[canal] : null));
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
    await fonte.ativarWorkspace({ workspaceId: 'w2' });
    expect(pedidos).toEqual([
      { canal: 'projetos.listar', entrada: {} },
      { canal: 'avisos.listar', entrada: {} },
      { canal: 'app.estado', entrada: {} },
      { canal: 'pastas.abrir', entrada: {} },
      { canal: 'avisos.dispensar', entrada: { id: 'aviso-1' } },
      { canal: 'projetos.guardarInterface', entrada: { projetoId: 'p1', visao: 'terminal' } },
      { canal: 'projetos.ativar', entrada: { projetoId: 'p2' } },
      { canal: 'workspaces.ativar', entrada: { workspaceId: 'w2' } },
    ]);
  });

  it('abrirProjeto: pasta de projeto vai a projetos.adicionarA no ativo; a de procura volta com a escolha para o diálogo "Novo workspace"; recusa e raiz aberta param (R-17.7)', async () => {
    const projeto = montar({ 'pastas.abrir': { tipo: 'projeto', escolhaId: 'e1' }, 'projetos.adicionarA': { projetoId: 'p9' } });
    await expect(projeto.fonte.abrirProjeto()).resolves.toEqual(ok({ projetoId: 'p9' }));
    expect(projeto.pedidos.map((p) => p.canal)).toEqual(['pastas.abrir', 'projetos.adicionarA']);
    expect(projeto.pedidos[1]!.entrada).toEqual({ escolhaId: 'e1', workspaceId: null });
    // R-17.8, R-17.9: a pasta com repositórios vai à procura do diálogo; nada é aberto aqui.
    const procura = montar({ 'pastas.abrir': { tipo: 'procura', escolhaId: 'e3' } });
    await expect(procura.fonte.abrirProjeto()).resolves.toEqual(ok({ escolhaId: 'e3' }));
    expect(procura.pedidos.map((p) => p.canal)).toEqual(['pastas.abrir']);
    for (const valor of [{ tipo: 'recusa', motivo: 'é a raiz de um disco' }, { tipo: 'raiz-aberta', escolhaId: 'e2', workspaceId: 'w1' }]) {
      const { fonte, pedidos } = montar({ 'pastas.abrir': valor });
      await expect(fonte.abrirProjeto()).resolves.toEqual(ok(null));
      expect(pedidos.map((p) => p.canal)).toEqual(['pastas.abrir']);
    }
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
