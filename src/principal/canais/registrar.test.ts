import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { definirCanal, definirEvento } from '../../compartilhado/definir';
import { falha, ok } from '../../compartilhado/erros';
import { criarRegistro, type AlvoDeEvento, type EventoDoIpc } from './registrar';

type Ouvinte = (evento: EventoDoIpc, entrada: unknown) => unknown;
interface Registrado {
  nome: string;
  ouvinte: Ouvinte;
}

const SEGREDO = 'valor-secreto-da-interface';
const CAMINHO_ABSOLUTO = 'C:\\Users\\alguem\\projeto\\segredo.txt';

function alvoFalso(): AlvoDeEvento & { enviados: { canal: string; dados: unknown; portas?: unknown[] }[] } {
  const enviados: { canal: string; dados: unknown; portas?: unknown[] }[] = [];
  return {
    enviados,
    send: (canal, dados) => void enviados.push({ canal, dados }),
    postMessage: (canal, dados, portas) => void enviados.push({ canal, dados, portas }),
  };
}

/** Um evento de IPC vindo do quadro principal da interface; `quadro` troca o que o teste quer provar. */
function eventoDe(sobrescrever: Partial<EventoDoIpc> = {}): EventoDoIpc {
  return { sender: alvoFalso(), senderFrame: { url: 'app://bundle/index.html', parent: null }, ...sobrescrever };
}

function montar(opcoes: { remetenteValido?: (e: EventoDoIpc) => boolean; alvos?: AlvoDeEvento[] } = {}) {
  const registrados: Registrado[] = [];
  const logs: { nivel: string; evento: string; dados: Record<string, unknown> }[] = [];
  const registro = criarRegistro({
    ipc: { handle: (nome, ouvinte) => void registrados.push({ nome, ouvinte }) },
    remetenteValido: opcoes.remetenteValido ?? ((e) => e.senderFrame?.parent === null && e.senderFrame.url.startsWith('app://bundle/')),
    registrarLog: ({ nivel, codigo, dados }) => void logs.push({ nivel, evento: codigo, dados: dados ?? {} }),
    alvosDeEvento: () => opcoes.alvos ?? [],
  });
  const chamar = (nome: string, entrada: unknown, evento: EventoDoIpc = eventoDe()) => {
    const alvo = registrados.find((r) => r.nome === nome);
    if (!alvo) throw new Error(`canal ${nome} não registrado`);
    return Promise.resolve(alvo.ouvinte(evento, entrada));
  };
  return { registro, registrados, logs, chamar };
}

const eco = definirCanal('teste.eco', z.strictObject({ texto: z.string() }), z.strictObject({ texto: z.string() }), { casos: ['sucesso'] });

describe('registrarCanal: entrada', () => {
  it('campo desconhecido devolve ENTRADA_INVALIDA e a mensagem não contém o valor recebido', async () => {
    const { registro, chamar, logs } = montar();
    let chamado = false;
    registro.registrarCanal(eco, ({ texto }) => ((chamado = true), ok({ texto })));
    const r = await chamar('teste.eco', { texto: 'a', [SEGREDO]: SEGREDO });
    expect(r).toMatchObject({ ok: false, erro: { codigo: 'ENTRADA_INVALIDA' } });
    expect(JSON.stringify(r)).not.toContain(SEGREDO);
    expect(JSON.stringify(logs)).not.toContain(SEGREDO);
    expect(logs).toContainEqual(expect.objectContaining({ evento: 'canal.entrada_invalida', dados: expect.objectContaining({ canal: 'teste.eco' }) }));
    expect(chamado).toBe(false);
  });

  it('tipo errado devolve ENTRADA_INVALIDA sem o valor, nem na mensagem nem no log', async () => {
    const { registro, chamar, logs } = montar();
    registro.registrarCanal(eco, ({ texto }) => ok({ texto }));
    const r = await chamar('teste.eco', { texto: { dentro: SEGREDO } });
    expect(r).toMatchObject({ ok: false, erro: { codigo: 'ENTRADA_INVALIDA' } });
    expect(JSON.stringify([r, logs])).not.toContain(SEGREDO);
  });

  it.each([undefined, null, 3, 'texto', []])('entrada %j (não é objeto) devolve ENTRADA_INVALIDA', async (entrada) => {
    const { registro, chamar } = montar();
    registro.registrarCanal(eco, ({ texto }) => ok({ texto }));
    expect(await chamar('teste.eco', entrada)).toMatchObject({ ok: false, erro: { codigo: 'ENTRADA_INVALIDA' } });
  });

  it('acima do limite padrão (1 MiB) devolve ENTRADA_INVALIDA sem o valor; abaixo, passa', async () => {
    const { registro, chamar, logs } = montar();
    let chamadas = 0;
    registro.registrarCanal(eco, ({ texto }) => ((chamadas += 1), ok({ texto: texto.slice(0, 1) })));
    const grande = await chamar('teste.eco', { texto: SEGREDO.padEnd(1_048_576, 'x') });
    expect(grande).toMatchObject({ ok: false, erro: { codigo: 'ENTRADA_INVALIDA' } });
    expect(JSON.stringify([grande, logs])).not.toContain(SEGREDO);
    expect(chamadas).toBe(0);
    expect(await chamar('teste.eco', { texto: 'x'.repeat(1_048_000) })).toMatchObject({ ok: true });
    expect(chamadas).toBe(1);
  });

  it('entrada hostil (array esparso gigante, objeto fundo) é recusada rápido, sem JSON.stringify no caminho', async () => {
    const { registro, chamar } = montar();
    let chamadas = 0;
    registro.registrarCanal(eco, ({ texto }) => ((chamadas += 1), ok({ texto })));
    let fundo: Record<string, unknown> = {};
    const raiz = fundo;
    for (let i = 0; i < 10_000; i += 1) {
      const filho: Record<string, unknown> = {};
      fundo.a = filho;
      fundo = filho;
    }
    const espiao = vi.spyOn(JSON, 'stringify');
    try {
      for (const entrada of [{ texto: new Array(1e9) }, raiz, new Uint8Array(4_000_000)]) {
        const inicio = performance.now();
        expect(await chamar('teste.eco', entrada)).toMatchObject({ ok: false, erro: { codigo: 'ENTRADA_INVALIDA' } });
        expect(performance.now() - inicio).toBeLessThan(200);
      }
      expect(espiao).not.toHaveBeenCalled();
    } finally {
      espiao.mockRestore();
    }
    expect(chamadas).toBe(0);
  });

  it('o limite do canal vale no lugar do padrão', async () => {
    const pequeno = definirCanal('teste.pequeno', z.strictObject({ texto: z.string() }), z.null(), { limiteBytes: 64, casos: ['sucesso'] });
    const { registro, chamar } = montar();
    registro.registrarCanal(pequeno, () => ok(null));
    expect(await chamar('teste.pequeno', { texto: 'x'.repeat(30) })).toMatchObject({ ok: true });
    expect(await chamar('teste.pequeno', { texto: 'x'.repeat(100) })).toMatchObject({ ok: false, erro: { codigo: 'ENTRADA_INVALIDA' } });
  });

  it('o limite conta bytes, não caracteres', async () => {
    const pequeno = definirCanal('teste.bytes', z.strictObject({ texto: z.string() }), z.null(), { limiteBytes: 64, casos: ['sucesso'] });
    const { registro, chamar } = montar();
    registro.registrarCanal(pequeno, () => ok(null));
    // 30 caracteres de 3 bytes cada: 90 bytes só no texto.
    expect(await chamar('teste.bytes', { texto: '€'.repeat(30) })).toMatchObject({ ok: false, erro: { codigo: 'ENTRADA_INVALIDA' } });
  });
});

describe('registrarCanal: remetente', () => {
  it('remetente que não é o quadro principal de app:// é recusado e o tratador não roda', async () => {
    const { registro, chamar, logs } = montar();
    let chamado = false;
    registro.registrarCanal(eco, ({ texto }) => ((chamado = true), ok({ texto })));
    const subquadro = eventoDe({ senderFrame: { url: 'app://bundle/index.html', parent: {} } });
    const deFora = eventoDe({ senderFrame: { url: 'https://exemplo.com/', parent: null } });
    const semQuadro = eventoDe({ senderFrame: null });
    for (const evento of [subquadro, deFora, semQuadro]) {
      expect(await chamar('teste.eco', { texto: 'a' }, evento)).toMatchObject({ ok: false, erro: { codigo: 'ACESSO_NEGADO' } });
    }
    expect(chamado).toBe(false);
    expect(logs.filter((l) => l.evento === 'canal.remetente_recusado')).toHaveLength(3);
  });

  it('a recusa vem antes de olhar a entrada: entrada inválida de remetente recusado também é só ACESSO_NEGADO', async () => {
    const { registro, chamar } = montar();
    registro.registrarCanal(eco, ({ texto }) => ok({ texto }));
    const r = await chamar('teste.eco', { lixo: 1 }, eventoDe({ senderFrame: null }));
    expect(r).toMatchObject({ ok: false, erro: { codigo: 'ACESSO_NEGADO' } });
  });
});

describe('registrarCanal: tratador', () => {
  it('exceção vira INESPERADO sem o texto original; o detalhe vai para o log', async () => {
    const { registro, chamar, logs } = montar();
    registro.registrarCanal(eco, () => {
      throw Object.assign(new Error(`falhou em ${CAMINHO_ABSOLUTO} com ${SEGREDO}`), { code: 'EACCES' });
    });
    const r = await chamar('teste.eco', { texto: 'a' });
    expect(r).toMatchObject({ ok: false, erro: { codigo: 'INESPERADO' } });
    expect(JSON.stringify(r)).not.toContain(SEGREDO);
    expect(JSON.stringify(r)).not.toContain('segredo.txt');
    expect(JSON.stringify(r)).not.toContain('EACCES');
    // O texto da exceção (caminho absoluto, valor) não vai nem para o log.
    expect(JSON.stringify(logs)).not.toContain(SEGREDO);
    expect(JSON.stringify(logs)).not.toContain('segredo.txt');
    const registrado = logs.find((l) => l.evento === 'canal.excecao');
    expect(registrado).toMatchObject({ nivel: 'erro', dados: { canal: 'teste.eco', estado: 'Error EACCES' } });
  });

  it('rejeição assíncrona do tratador também vira INESPERADO', async () => {
    const { registro, chamar } = montar();
    registro.registrarCanal(eco, async () => {
      throw new Error(SEGREDO);
    });
    const r = await chamar('teste.eco', { texto: 'a' });
    expect(r).toMatchObject({ ok: false, erro: { codigo: 'INESPERADO' } });
    expect(JSON.stringify(r)).not.toContain(SEGREDO);
  });

  it('o log da exceção é limitado em tamanho', async () => {
    const { registro, chamar, logs } = montar();
    registro.registrarCanal(eco, () => {
      throw new Error('x'.repeat(50_000));
    });
    await chamar('teste.eco', { texto: 'a' });
    expect(JSON.stringify(logs).length).toBeLessThan(2000);
  });

  it('falha devolvida pelo tratador passa com o código dele', async () => {
    const { registro, chamar } = montar();
    registro.registrarCanal(eco, () => falha('NAO_ENCONTRADO'));
    expect(await chamar('teste.eco', { texto: 'a' })).toMatchObject({ ok: false, erro: { codigo: 'NAO_ENCONTRADO' } });
  });

  it('mensagem do tratador com caminho absoluto é trocada pela mensagem padrão do código', async () => {
    const { registro, chamar } = montar();
    registro.registrarCanal(eco, () => falha('NAO_ENCONTRADO', `Não achei ${CAMINHO_ABSOLUTO}`));
    const r = await chamar('teste.eco', { texto: 'a' });
    expect(r).toMatchObject({ ok: false, erro: { codigo: 'NAO_ENCONTRADO' } });
    expect(JSON.stringify(r)).not.toContain('segredo.txt');
  });

  it('mensagem de rede do tratador (\\\\servidor\\x) também é trocada', async () => {
    const { registro, chamar } = montar();
    registro.registrarCanal(eco, () => falha('ACESSO_NEGADO', 'sem acesso a \\\\servidor\\x'));
    expect(JSON.stringify(await chamar('teste.eco', { texto: 'a' }))).not.toContain('servidor');
  });

  it('valor de sucesso que não cumpre o esquema de saída vira INESPERADO e não vaza', async () => {
    const { registro, chamar, logs } = montar();
    registro.registrarCanal(eco, () => ok({ texto: 'a', extra: SEGREDO } as never));
    const r = await chamar('teste.eco', { texto: 'a' });
    expect(r).toMatchObject({ ok: false, erro: { codigo: 'INESPERADO' } });
    expect(JSON.stringify(r)).not.toContain(SEGREDO);
    expect(logs.some((l) => l.evento === 'canal.saida_invalida')).toBe(true);
  });

  it('o tratador recebe a entrada já validada e o alvo para responder ao remetente', async () => {
    const { registro, chamar } = montar();
    const remetente = alvoFalso();
    let recebido: unknown;
    let alvo: unknown;
    registro.registrarCanal(eco, (entrada, contexto) => {
      recebido = entrada;
      alvo = contexto.remetente;
      return ok({ texto: entrada.texto });
    });
    const r = await chamar('teste.eco', { texto: 'oi' }, eventoDe({ sender: remetente }));
    expect(r).toEqual({ ok: true, valor: { texto: 'oi' } });
    expect(recebido).toEqual({ texto: 'oi' });
    expect(alvo).toBe(remetente);
  });

  it('falha ao gravar o log não muda a resposta', async () => {
    const registrados: Registrado[] = [];
    const registro = criarRegistro({
      ipc: { handle: (nome, ouvinte) => void registrados.push({ nome, ouvinte }) },
      remetenteValido: () => true,
      registrarLog: () => {
        throw new Error('disco do log cheio');
      },
      alvosDeEvento: () => [],
    });
    registro.registrarCanal(eco, () => {
      throw new Error('x');
    });
    const r = await registrados[0]!.ouvinte(eventoDe(), { texto: 'a' });
    expect(r).toMatchObject({ ok: false, erro: { codigo: 'INESPERADO' } });
  });
});

describe('registro', () => {
  it('registrar o mesmo canal duas vezes é erro de programação', () => {
    const { registro } = montar();
    registro.registrarCanal(eco, ({ texto }) => ok({ texto }));
    expect(() => registro.registrarCanal(eco, ({ texto }) => ok({ texto }))).toThrow(/teste\.eco/);
  });

  it('lembra os canais registrados e os eventos declarados', () => {
    const { registro } = montar();
    const aviso = definirEvento('teste.aviso', z.strictObject({ n: z.number() }));
    registro.registrarCanal(eco, ({ texto }) => ok({ texto }));
    registro.emissor(aviso);
    expect(registro.canaisRegistrados().map((c) => c.nome)).toEqual(['teste.eco']);
    expect(registro.eventosDeclarados().map((e) => e.nome)).toEqual(['teste.aviso']);
  });
});

describe('emissor de eventos', () => {
  const aviso = definirEvento('teste.aviso', z.strictObject({ n: z.number() }));

  it('paraTodos envia a cada alvo, com o nome do evento e os dados', () => {
    const a = alvoFalso();
    const b = alvoFalso();
    const { registro } = montar({ alvos: [a, b] });
    registro.emissor(aviso).paraTodos({ n: 1 });
    expect(a.enviados).toEqual([{ canal: 'teste.aviso', dados: { n: 1 } }]);
    expect(b.enviados).toEqual([{ canal: 'teste.aviso', dados: { n: 1 } }]);
  });

  it('dados que não cumprem o esquema não são enviados e viram log sem o valor', () => {
    const a = alvoFalso();
    const { registro, logs } = montar({ alvos: [a] });
    registro.emissor(aviso).paraTodos({ n: SEGREDO } as never);
    expect(a.enviados).toEqual([]);
    expect(logs.some((l) => l.evento === 'evento.dados_invalidos')).toBe(true);
    expect(JSON.stringify(logs)).not.toContain(SEGREDO);
  });

  it('para() envia a um alvo só, e leva as portas junto', () => {
    const concedida = definirEvento('teste.porta', z.strictObject({ id: z.string() }), { comPorta: true });
    const alvo = alvoFalso();
    const { registro } = montar();
    const porta = { fake: true };
    registro.emissor(concedida).para(alvo, { id: 'x' }, [porta]);
    expect(alvo.enviados).toEqual([{ canal: 'teste.porta', dados: { id: 'x' }, portas: [porta] }]);
  });

  it('uma falha ao enviar a um alvo não impede os demais', () => {
    const quebrado: AlvoDeEvento = {
      send: () => {
        throw new Error('janela destruída');
      },
      postMessage: () => undefined,
    };
    const b = alvoFalso();
    const { registro } = montar({ alvos: [quebrado, b] });
    registro.emissor(aviso).paraTodos({ n: 2 });
    expect(b.enviados).toHaveLength(1);
  });
});
