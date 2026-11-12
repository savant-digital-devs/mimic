import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { canaisDoArtefato, eventosDoArtefato } from '../compartilhado/canais';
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
  });

  it('não existe função genérica: toda função da API, mesmo recebendo o nome de outro canal, só alcança o canal fixo dela', async () => {
    const { ipc, chamadas, ouvintes } = ipcFalso();
    const api = construirApi(ipc) as unknown as Record<string, Record<string, unknown>>;
    const canaisReais = canaisDoArtefato();
    const alheios = canaisReais.map((c) => c.nome);
    let verificadas = 0;
    for (const canal of canaisReais) {
      const funcao = api[canal.grupo]![canal.acao] as (...argumentos: unknown[]) => Promise<unknown>;
      chamadas.length = 0;
      // O nome de cada outro canal como primeiro e como segundo argumento, e uma lista de nomes no meio.
      for (const alheio of alheios) {
        await funcao(alheio);
        await funcao({}, alheio);
        await funcao(alheio, alheio, alheio);
      }
      expect(chamadas.length).toBeGreaterThan(0);
      for (const chamada of chamadas) expect(chamada.canal, `${canal.nome} alcançou outro canal`).toBe(canal.nome);
      verificadas += 1;
    }
    // Eventos: o canal escutado é sempre o fixo, qualquer que seja o argumento.
    for (const evento of eventosDoArtefato().filter((e) => !e.comPorta)) {
      const funcao = (api.aoEvento as unknown as Record<string, Record<string, (...argumentos: unknown[]) => unknown>>)[evento.grupo]![evento.acao]!;
      for (const alheio of alheios) funcao(() => undefined, alheio);
      expect([...ouvintes.keys()].filter((canal) => canal === evento.nome)).toEqual([evento.nome]);
      expect([...ouvintes.keys()].every((canal) => eventosDoArtefato().some((e) => e.nome === canal))).toBe(true);
      verificadas += 1;
    }
    expect(verificadas).toBe(canaisReais.length + eventosDoArtefato().filter((e) => !e.comPorta).length);
    // Todo canal chamado existe no inventário: nenhum nome vindo de fora virou canal.
    expect(chamadas.every((c) => alheios.includes(c.canal))).toBe(true);
  });

  it('a API não tem nenhuma função fora das geradas: o conjunto de chaves é o do inventário', () => {
    const { ipc } = ipcFalso();
    const api = construirApi(ipc) as unknown as Record<string, Record<string, unknown>>;
    // Nenhuma função solta no topo (como chamar/invoke): só grupos, que são objetos.
    for (const [chave, valor] of Object.entries(api)) expect(typeof valor, `window.mimic.${chave}`).toBe('object');
    const funcoes = Object.entries(api)
      .filter(([grupo]) => grupo !== 'aoEvento')
      .flatMap(([grupo, acoes]) => Object.keys(acoes).map((acao) => `${grupo}.${acao}`));
    expect(funcoes.sort()).toEqual(canaisDoArtefato().map((c) => c.nome).sort());
    const eventos = Object.entries(api.aoEvento as unknown as Record<string, Record<string, unknown>>).flatMap(([grupo, acoes]) => Object.keys(acoes).map((acao) => `${grupo}.${acao}`));
    expect(eventos.sort()).toEqual(eventosDoArtefato().filter((e) => !e.comPorta).map((e) => e.nome).sort());
  });

  it('cada função é fixa no seu canal e só aceita a entrada: um segundo argumento (nome de canal) é ignorado', async () => {
    const { ipc, chamadas } = ipcFalso();
    const api = construirApi(ipc, [alfa, beta], []) as unknown as Record<string, Record<string, (...a: unknown[]) => Promise<unknown>>>;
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
