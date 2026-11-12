import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { CANAIS, EVENTOS, canaisDoArtefato } from '../compartilhado/canais';
import { definirCanal, definirEvento } from '../compartilhado/definir';
import { construirApi, type PonteDoIpc } from './api';

function ipcFalso() {
  const chamadas: { canal: string; argumentos: unknown[] }[] = [];
  const ouvintes = new Map<string, Set<(dados: unknown) => void>>();
  let resposta: () => Promise<unknown> = () => Promise.resolve({ ok: true, valor: null });
  const ipc: PonteDoIpc = {
    invoke: (canal, ...argumentos) => {
      chamadas.push({ canal, argumentos });
      return resposta();
    },
    on: (canal, ouvinte) => {
      const conjunto = ouvintes.get(canal) ?? new Set();
      conjunto.add(ouvinte);
      ouvintes.set(canal, conjunto);
      return () => void conjunto.delete(ouvinte);
    },
  };
  return {
    ipc,
    chamadas,
    ouvintes,
    responder: (novo: () => Promise<unknown>) => void (resposta = novo),
    emitir: (canal: string, dados: unknown) => ouvintes.get(canal)?.forEach((o) => o(dados)),
  };
}

const alfa = definirCanal('grupo.alfa', z.strictObject({ n: z.number() }), z.null(), { casos: ['sucesso'] });
const beta = definirCanal('grupo.beta', z.strictObject({}), z.null(), { casos: ['sucesso'] });
const outro = definirCanal('outro.gama', z.strictObject({}), z.null(), { casos: ['sucesso'] });
const aviso = definirEvento('grupo.aviso', z.strictObject({ n: z.number() }));
const comPorta = definirEvento('grupo.porta', z.strictObject({ id: z.string() }), { comPorta: true });

describe('API gerada do inventário', () => {
  it('tem exatamente os grupos, ações e eventos do inventário', () => {
    const { ipc } = ipcFalso();
    const api = construirApi(ipc, [alfa, beta, outro], [aviso, comPorta]) as unknown as Record<string, Record<string, unknown>>;
    expect(Object.keys(api).sort()).toEqual(['aoEvento', 'grupo', 'outro']);
    expect(Object.keys(api.grupo!).sort()).toEqual(['alfa', 'beta']);
    expect(Object.keys(api.outro!)).toEqual(['gama']);
    // Evento com porta não aparece: o MessagePort não atravessa a ponte, o preload o entrega pela janela.
    expect(Object.keys(api.aoEvento as object)).toEqual(['grupo']);
    expect(Object.keys((api.aoEvento as Record<string, object>).grupo!)).toEqual(['aviso']);
  });

  it('a API do artefato real tem exatamente os canais do inventário, e nenhuma chave a mais', () => {
    const { ipc } = ipcFalso();
    const api = construirApi(ipc) as unknown as Record<string, Record<string, unknown>>;
    const esperado = new Map<string, string[]>();
    for (const canal of canaisDoArtefato()) esperado.set(canal.grupo, [...(esperado.get(canal.grupo) ?? []), canal.acao]);
    expect(Object.keys(api).filter((chave) => chave !== 'aoEvento').sort()).toEqual([...esperado.keys()].sort());
    for (const [grupo, acoes] of esperado) expect(Object.keys(api[grupo]!).sort()).toEqual(acoes.sort());
    expect(CANAIS.length).toBeGreaterThan(0);
    expect(EVENTOS.length).toBeGreaterThan(0);
  });

  it('não existe função genérica de chamada: nada de chamar, invoke, enviar nem send', () => {
    const { ipc } = ipcFalso();
    const api = construirApi(ipc);
    const todas = (objeto: Record<string, unknown>, prefixo = ''): string[] =>
      Object.entries(objeto).flatMap(([chave, valor]) =>
        typeof valor === 'function' ? [`${prefixo}${chave}`] : valor && typeof valor === 'object' ? todas(valor as Record<string, unknown>, `${prefixo}${chave}.`) : [],
      );
    const nomes = todas(api as unknown as Record<string, unknown>);
    expect(nomes.length).toBeGreaterThan(0);
    for (const nome of nomes) expect(nome).not.toMatch(/(^|\.)(chamar|invoke|invocar|enviar|send|emitir|on|ipcRenderer)$/);
  });

  it('cada função é fixa no seu canal e só aceita a entrada: um segundo argumento (nome de canal) é ignorado', async () => {
    const { ipc, chamadas } = ipcFalso();
    const api = construirApi(ipc, [alfa, beta], []) as unknown as Record<string, Record<string, (...a: unknown[]) => Promise<unknown>>>;
    expect(api.grupo!.alfa!.length).toBeLessThanOrEqual(1);
    await api.grupo!.alfa!({ n: 1 }, 'grupo.beta');
    await api.grupo!.beta!({}, 'grupo.alfa', 'outro.canal');
    expect(chamadas).toEqual([
      { canal: 'grupo.alfa', argumentos: [{ n: 1 }] },
      { canal: 'grupo.beta', argumentos: [{}] },
    ]);
  });

  it('sem entrada, manda {} (canais sem campos)', async () => {
    const { ipc, chamadas } = ipcFalso();
    const api = construirApi(ipc, [beta], []) as unknown as Record<string, Record<string, () => Promise<unknown>>>;
    await api.grupo!.beta!();
    expect(chamadas).toEqual([{ canal: 'grupo.beta', argumentos: [{}] }]);
  });

  it('devolve o resultado do principal', async () => {
    const { ipc, responder } = ipcFalso();
    responder(() => Promise.resolve({ ok: true, valor: 42 }));
    const api = construirApi(ipc, [beta], []) as unknown as Record<string, Record<string, () => Promise<unknown>>>;
    expect(await api.grupo!.beta!()).toEqual({ ok: true, valor: 42 });
  });

  it('se o IPC falha (sem tratador, janela fechando), a interface recebe INESPERADO sem o texto do erro', async () => {
    const { ipc, responder } = ipcFalso();
    responder(() => Promise.reject(new Error("No handler registered for 'grupo.beta' em C:\\segredo")));
    const api = construirApi(ipc, [beta], []) as unknown as Record<string, Record<string, () => Promise<unknown>>>;
    const r = await api.grupo!.beta!();
    expect(r).toMatchObject({ ok: false, erro: { codigo: 'INESPERADO' } });
    expect(JSON.stringify(r)).not.toContain('segredo');
    expect(JSON.stringify(r)).not.toContain('beta');
  });

  it('aoEvento liga o ouvinte ao evento certo, entrega os dados e devolve a função que desliga', () => {
    const { ipc, emitir, ouvintes } = ipcFalso();
    const api = construirApi(ipc, [], [aviso]) as unknown as { aoEvento: { grupo: { aviso: (fn: (d: unknown) => void) => () => void } } };
    const recebidos: unknown[] = [];
    const desligar = api.aoEvento.grupo.aviso((dados) => recebidos.push(dados));
    emitir('grupo.aviso', { n: 1 });
    desligar();
    emitir('grupo.aviso', { n: 2 });
    expect(recebidos).toEqual([{ n: 1 }]);
    expect(ouvintes.get('grupo.aviso')?.size).toBe(0);
  });

  it('aoEvento recusa ouvinte que não é função', () => {
    const { ipc } = ipcFalso();
    const api = construirApi(ipc, [], [aviso]) as unknown as { aoEvento: { grupo: { aviso: (fn: unknown) => () => void } } };
    expect(() => api.aoEvento.grupo.aviso('grupo.beta')).toThrow(TypeError);
  });
});
