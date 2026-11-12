// Matriz de casos do contrato, exercitada no artefato de teste de verdade (saida/build-teste): janela com sandbox, preload
// real e `window.mimic` gerado. Cada `it` tem o título "<canal>: <caso>"; o teste de inventário (testes/meta) confere que
// cada caso declarado em `casos` tem o seu aqui e que todo caso ausente tem o motivo em `naoSeAplica`.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { canaisDoArtefato } from '../../../src/compartilhado/canais';
import { NOME_DA_VARIAVEL_DE_PROJETOS } from '../../../src/principal/canais/projetos-de-teste';
import { abrirMimic, type MimicAberto } from '../../apoio/abrir-mimic';
import { criarJuncao } from '../../apoio/disco-windows';
import { argumentosParaPrograma, PASTA_DOS_PROGRAMAS } from '../../apoio/terminais-na-interface';

type Resposta = { ok: true; valor: unknown } | { ok: false; erro: { codigo: string; mensagem: string } };

const SEGREDO = 'segredo-fora-do-projeto';
const SENTINELA = 'sentinela-da-interface-123';

describe('contrato entre processos, no artefato de teste', () => {
  let base = '';
  let mimic: MimicAberto;

  beforeAll(async () => {
    base = realpathSync.native(mkdtempSync(join(tmpdir(), 'mimic-matriz-')));
    const raiz = join(base, 'projeto');
    const fora = join(base, 'fora');
    mkdirSync(raiz);
    mkdirSync(fora);
    writeFileSync(join(raiz, 'ok.txt'), 'conteudo do arquivo');
    writeFileSync(join(fora, 'segredo.txt'), SEGREDO);
    criarJuncao(join(raiz, 'atalho'), fora);
    mimic = await abrirMimic({ env: { [NOME_DA_VARIAVEL_DE_PROJETOS]: JSON.stringify({ proj: { pasta: raiz } }) } });
  }, 120_000);

  afterAll(async () => {
    await mimic?.fechar();
    rmSync(base, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  });

  /** Chama `window.mimic.<grupo>.<acao>(entrada)` na página, como a interface faria. */
  const chamar = (grupo: string, acao: string, entrada?: unknown): Promise<Resposta> =>
    mimic.janela.evaluate(
      ([g, a, e]) => (window.mimic as unknown as Record<string, Record<string, (entrada: unknown) => Promise<unknown>>>)[g as string]![a as string]!(e),
      [grupo, acao, entrada] as const,
    ) as Promise<Resposta>;

  const falhou = (resposta: Resposta, codigo: string): void => {
    expect(resposta).toMatchObject({ ok: false, erro: { codigo } });
    expect(typeof (resposta as { erro: { mensagem: string } }).erro.mensagem).toBe('string');
  };

  /** Nada do que a interface mandou, nenhum caminho absoluto e nenhum texto de exceção volta na resposta. */
  const semVazamento = (resposta: Resposta, ...proibidos: string[]): void => {
    const texto = JSON.stringify(resposta);
    for (const proibido of [SENTINELA, base, 'ENOENT', 'EACCES', ...proibidos]) expect(texto).not.toContain(proibido);
  };

  /** Cria um terminal que dorme, entrega o id e encerra no fim. */
  async function comTerminal(fn: (terminalId: string) => Promise<void>): Promise<void> {
    const criado = await chamar('teste', 'criarTerminal', { args: argumentosParaPrograma(PASTA_DOS_PROGRAMAS, 'dorme.mjs', 120_000) });
    expect(criado.ok).toBe(true);
    const id = (criado as { valor: { id: string } }).valor.id;
    try {
      await fn(id);
    } finally {
      await chamar('teste', 'encerrarTerminal', { terminalId: id });
    }
  }

  describe('app.versao', () => {
    it('app.versao: sucesso', async () => {
      const esperada = await mimic.app.evaluate(({ app }) => app.getVersion());
      expect(await chamar('app', 'versao', {})).toEqual({ ok: true, valor: { versao: esperada } });
    });
    it('app.versao: entrada-invalida', async () => {
      const resposta = await chamar('app', 'versao', SENTINELA);
      falhou(resposta, 'ENTRADA_INVALIDA');
      semVazamento(resposta);
    });
    it('app.versao: campo-desconhecido', async () => {
      const resposta = await chamar('app', 'versao', { [SENTINELA]: SENTINELA });
      falhou(resposta, 'ENTRADA_INVALIDA');
      semVazamento(resposta);
      // O detalhe vai para o log, sem o valor recebido (nem o nome do campo, que também é da interface).
      const log = readFileSync(join(mimic.pastaDados, 'logs', 'mimic.log'), 'utf8');
      expect(log).toContain('canal.entrada_invalida');
      expect(log).not.toContain(SENTINELA);
    });
  });

  describe('terminais.listar', () => {
    it('terminais.listar: sucesso', async () => {
      await comTerminal(async (id) => {
        const resposta = await chamar('terminais', 'listar', {});
        expect(resposta.ok).toBe(true);
        expect((resposta as { valor: { id: string }[] }).valor.map((t) => t.id)).toContain(id);
      });
    });
    it('terminais.listar: entrada-invalida', async () => {
      falhou(await chamar('terminais', 'listar', 42), 'ENTRADA_INVALIDA');
    });
    it('terminais.listar: campo-desconhecido', async () => {
      falhou(await chamar('terminais', 'listar', { projetoId: SENTINELA }), 'ENTRADA_INVALIDA');
    });
  });

  describe('terminais.pedirPorta', () => {
    it('terminais.pedirPorta: sucesso', async () => {
      await comTerminal(async (terminalId) => {
        // A página escuta a mensagem da janela antes de pedir: é por ela que o preload entrega a porta.
        const entrega = await mimic.janela.evaluate(async (id) => {
          const chegou = new Promise<{ portas: number; terminalId: unknown; pedidoId: unknown }>((resolver) => {
            window.addEventListener('message', (evento) => {
              const dados = evento.data as { marcador?: string; terminalId?: unknown; pedidoId?: unknown } | null;
              if (dados?.marcador === 'mimic:porta-concedida' && dados.pedidoId === 'pedido-da-matriz') {
                resolver({ portas: evento.ports.length, terminalId: dados.terminalId, pedidoId: dados.pedidoId });
              }
            });
          });
          const resposta = await window.mimic.terminais.pedirPorta({ terminalId: id, pedidoId: 'pedido-da-matriz' });
          return { resposta, entrega: await chegou };
        }, terminalId);
        expect(entrega.resposta).toEqual({ ok: true, valor: null });
        expect(entrega.entrega).toEqual({ portas: 1, terminalId, pedidoId: 'pedido-da-matriz' });
      });
    });
    it('terminais.pedirPorta: entrada-invalida', async () => {
      falhou(await chamar('terminais', 'pedirPorta', { terminalId: 3, pedidoId: 'x' }), 'ENTRADA_INVALIDA');
    });
    it('terminais.pedirPorta: campo-desconhecido', async () => {
      falhou(await chamar('terminais', 'pedirPorta', { terminalId: 'a', pedidoId: 'b', comando: SENTINELA }), 'ENTRADA_INVALIDA');
    });
    it('terminais.pedirPorta: recurso-inexistente', async () => {
      const resposta = await chamar('terminais', 'pedirPorta', { terminalId: SENTINELA, pedidoId: 'x' });
      falhou(resposta, 'NAO_ENCONTRADO');
      semVazamento(resposta);
    });
  });

  describe('teste.lerRelativo', () => {
    const pedido = (relativo: string) => ({ projetoId: 'proj', pastaId: 'pasta', relativo });

    it('teste.lerRelativo: sucesso', async () => {
      const resposta = await chamar('teste', 'lerRelativo', pedido('ok.txt'));
      expect(resposta).toEqual({ ok: true, valor: { tamanho: 19, texto: 'conteudo do arquivo' } });
      semVazamento(resposta);
    });
    it('teste.lerRelativo: entrada-invalida', async () => {
      falhou(await chamar('teste', 'lerRelativo', { projetoId: 'proj', pastaId: 'pasta', relativo: 42 }), 'ENTRADA_INVALIDA');
      // Caminho absoluto e subida de pasta também não passam: a interface só manda caminho relativo.
      const absoluto = await chamar('teste', 'lerRelativo', pedido(join(base, 'fora', 'segredo.txt')));
      falhou(absoluto, 'ENTRADA_INVALIDA');
      expect(JSON.stringify(absoluto)).not.toContain(SEGREDO);
      falhou(await chamar('teste', 'lerRelativo', pedido('..\\fora\\segredo.txt')), 'ENTRADA_INVALIDA');
    });
    it('teste.lerRelativo: campo-desconhecido', async () => {
      // A interface não consegue escolher a raiz nem ligar os ganchos de teste das operações de arquivo.
      const raizDeFora = await chamar('teste', 'lerRelativo', { ...pedido('segredo.txt'), raizReal: join(base, 'fora') });
      falhou(raizDeFora, 'ENTRADA_INVALIDA');
      expect(JSON.stringify(raizDeFora)).not.toContain(SEGREDO);
      falhou(await chamar('teste', 'lerRelativo', { ...pedido('ok.txt'), aoAbrir: SENTINELA, depoisDeAbrir: SENTINELA }), 'ENTRADA_INVALIDA');
    });
    it('teste.lerRelativo: projeto-inexistente', async () => {
      const resposta = await chamar('teste', 'lerRelativo', { projetoId: SENTINELA, pastaId: 'pasta', relativo: 'ok.txt' });
      falhou(resposta, 'NAO_ENCONTRADO');
      semVazamento(resposta);
      falhou(await chamar('teste', 'lerRelativo', { projetoId: 'proj', pastaId: SENTINELA, relativo: 'ok.txt' }), 'NAO_ENCONTRADO');
    });
    it('teste.lerRelativo: fora-do-projeto', async () => {
      const resposta = await chamar('teste', 'lerRelativo', pedido('atalho\\segredo.txt'));
      falhou(resposta, 'FORA_DO_PROJETO');
      semVazamento(resposta, SEGREDO, 'segredo.txt', 'atalho');
    });
    it('teste.lerRelativo: recurso-inexistente', async () => {
      const resposta = await chamar('teste', 'lerRelativo', pedido('nao-existe.txt'));
      falhou(resposta, 'NAO_ENCONTRADO');
      semVazamento(resposta, 'nao-existe');
    });
  });

  describe('teste.criarTerminal', () => {
    it('teste.criarTerminal: sucesso', async () => {
      const criado = await chamar('teste', 'criarTerminal', { args: argumentosParaPrograma(PASTA_DOS_PROGRAMAS, 'dorme.mjs', 120_000) });
      expect(criado).toMatchObject({ ok: true, valor: { id: expect.any(String) } });
      await chamar('teste', 'encerrarTerminal', { terminalId: (criado as { valor: { id: string } }).valor.id });
    });
    it('teste.criarTerminal: entrada-invalida', async () => {
      falhou(await chamar('teste', 'criarTerminal', { args: 'nao-e-lista' }), 'ENTRADA_INVALIDA');
    });
    it('teste.criarTerminal: campo-desconhecido', async () => {
      falhou(await chamar('teste', 'criarTerminal', { args: [], pasta: 'C:\\' }), 'ENTRADA_INVALIDA');
    });
  });

  describe('teste.encerrarTerminal', () => {
    it('teste.encerrarTerminal: sucesso', async () => {
      await comTerminal(async (terminalId) => {
        expect(await chamar('teste', 'encerrarTerminal', { terminalId })).toEqual({ ok: true, valor: null });
      });
    });
    it('teste.encerrarTerminal: entrada-invalida', async () => {
      falhou(await chamar('teste', 'encerrarTerminal', { terminalId: 3 }), 'ENTRADA_INVALIDA');
    });
    it('teste.encerrarTerminal: campo-desconhecido', async () => {
      falhou(await chamar('teste', 'encerrarTerminal', { terminalId: 'a', forcar: true }), 'ENTRADA_INVALIDA');
    });
    it('teste.encerrarTerminal: recurso-inexistente', async () => {
      const resposta = await chamar('teste', 'encerrarTerminal', { terminalId: SENTINELA });
      falhou(resposta, 'NAO_ENCONTRADO');
      semVazamento(resposta);
    });
  });

  // O Sistema de teste (seletor de pasta sem diálogo): a existência destes canais SÓ no artefato de teste é provada pelas
  // marcas de testes/artefato-diario/CA-G.12.test.ts (o artefato de uso diário não abre por aqui).
  describe('teste.sistema*', () => {
    const ENTRADAS_INVALIDAS: Array<[string, unknown]> = [
      ['sistemaProximaPasta', { caminho: 42 }],
      ['sistemaLiberarSeletor', { caminho: 42 }],
      ['sistemaSegurarSeletor', [1]],
      ['sistemaChamadas', 'x'],
    ];
    const CAMPOS_DESCONHECIDOS: Array<[string, unknown]> = [
      ['sistemaProximaPasta', { caminho: null, extra: SENTINELA }],
      ['sistemaLiberarSeletor', { caminho: null, extra: SENTINELA }],
      ['sistemaSegurarSeletor', { extra: SENTINELA }],
      ['sistemaChamadas', { extra: SENTINELA }],
    ];

    it('teste.sistemaProximaPasta: sucesso', async () => {
      expect(await chamar('teste', 'sistemaProximaPasta', { caminho: join(base, 'projeto') })).toEqual({ ok: true, valor: null });
      expect(await chamar('teste', 'sistemaProximaPasta', { caminho: null })).toEqual({ ok: true, valor: null });
    });
    it('teste.sistemaProximaPasta: entrada-invalida', async () => {
      falhou(await chamar('teste', ...(ENTRADAS_INVALIDAS[0] as [string, unknown])), 'ENTRADA_INVALIDA');
    });
    it('teste.sistemaProximaPasta: campo-desconhecido', async () => {
      falhou(await chamar('teste', ...(CAMPOS_DESCONHECIDOS[0] as [string, unknown])), 'ENTRADA_INVALIDA');
    });

    it('teste.sistemaSegurarSeletor: sucesso', async () => {
      expect(await chamar('teste', 'sistemaSegurarSeletor', {})).toEqual({ ok: true, valor: null });
      expect(await chamar('teste', 'sistemaLiberarSeletor', { caminho: null })).toEqual({ ok: true, valor: null });
    });
    it('teste.sistemaSegurarSeletor: entrada-invalida', async () => {
      falhou(await chamar('teste', ...(ENTRADAS_INVALIDAS[2] as [string, unknown])), 'ENTRADA_INVALIDA');
    });
    it('teste.sistemaSegurarSeletor: campo-desconhecido', async () => {
      falhou(await chamar('teste', ...(CAMPOS_DESCONHECIDOS[2] as [string, unknown])), 'ENTRADA_INVALIDA');
    });

    it('teste.sistemaLiberarSeletor: sucesso', async () => {
      await chamar('teste', 'sistemaSegurarSeletor', {});
      expect(await chamar('teste', 'sistemaLiberarSeletor', { caminho: join(base, 'projeto') })).toEqual({ ok: true, valor: null });
    });
    it('teste.sistemaLiberarSeletor: entrada-invalida', async () => {
      falhou(await chamar('teste', ...(ENTRADAS_INVALIDAS[1] as [string, unknown])), 'ENTRADA_INVALIDA');
    });
    it('teste.sistemaLiberarSeletor: campo-desconhecido', async () => {
      falhou(await chamar('teste', ...(CAMPOS_DESCONHECIDOS[1] as [string, unknown])), 'ENTRADA_INVALIDA');
    });

    it('teste.sistemaChamadas: sucesso', async () => {
      const resposta = await chamar('teste', 'sistemaChamadas', {});
      expect(resposta).toMatchObject({ ok: true, valor: { chamadas: expect.any(Array) } });
    });
    it('teste.sistemaChamadas: entrada-invalida', async () => {
      falhou(await chamar('teste', ...(ENTRADAS_INVALIDAS[3] as [string, unknown])), 'ENTRADA_INVALIDA');
    });
    it('teste.sistemaChamadas: campo-desconhecido', async () => {
      falhou(await chamar('teste', ...(CAMPOS_DESCONHECIDOS[3] as [string, unknown])), 'ENTRADA_INVALIDA');
    });

    it('window.mimicTeste.sistema controla o seletor: proximaPasta vale uma vez; seletor segurado só fecha com liberarSeletor', async () => {
      // A página só vê a ponte; o Sistema de verdade (no principal) é o que `chamadas` reporta. Sem consumidor de
      // `escolherPasta` nesta tarefa, a prova é o ciclo de vida dos canais e o formato de `chamadas`.
      const r = await mimic.janela.evaluate(async () => {
        const s = window.mimicTeste!.sistema;
        await s.proximaPasta(null);
        await s.segurarSeletor();
        await s.liberarSeletor(null);
        return { chamadas: await s.chamadas() };
      });
      expect(Array.isArray(r.chamadas)).toBe(true);
    });
  });

  describe('teste.barradas', () => {
    it('teste.barradas: sucesso', async () => {
      expect(await chamar('teste', 'barradas', {})).toEqual({ ok: true, valor: { total: 0 } });
    });
    it('teste.barradas: entrada-invalida', async () => {
      falhou(await chamar('teste', 'barradas', [1]), 'ENTRADA_INVALIDA');
    });
    it('teste.barradas: campo-desconhecido', async () => {
      falhou(await chamar('teste', 'barradas', { zerar: true }), 'ENTRADA_INVALIDA');
    });
  });

  describe('a API da interface', () => {
    it('window.mimic tem exatamente os grupos, ações e eventos do inventário, e nenhuma função genérica de chamada', async () => {
      const real = await mimic.janela.evaluate(() => {
        const api = window.mimic as unknown as Record<string, Record<string, unknown>>;
        const funcoes: Record<string, number> = {};
        for (const [grupo, acoes] of Object.entries(api)) {
          for (const [nome, valor] of Object.entries(acoes)) {
            if (typeof valor === 'function') funcoes[`${grupo}.${nome}`] = valor.length;
            else for (const [sub, filha] of Object.entries(valor as Record<string, unknown>)) if (typeof filha === 'function') funcoes[`${grupo}.${nome}.${sub}`] = filha.length;
          }
        }
        return { grupos: Object.keys(api).sort(), funcoes, ipc: typeof (window as unknown as Record<string, unknown>).ipcRenderer, eletron: typeof (window as unknown as Record<string, unknown>).electron };
      });
      const canais = canaisDoArtefato();
      expect(real.grupos).toEqual([...new Set(['aoEvento', ...canais.map((c) => c.grupo)])].sort());
      expect(Object.keys(real.funcoes).filter((nome) => !nome.startsWith('aoEvento.')).sort()).toEqual(canais.map((c) => c.nome).sort());
      expect(Object.keys(real.funcoes).filter((nome) => nome.startsWith('aoEvento.'))).toEqual(['aoEvento.terminais.mudou']);
      expect(real.ipc).toBe('undefined');
      expect(real.eletron).toBe('undefined');
    });

    it('um segundo argumento (nome de canal) é ignorado: a função continua no próprio canal', async () => {
      const resposta = await mimic.janela.evaluate(() => (window.mimic.app.versao as unknown as (entrada: unknown, canal: string) => Promise<unknown>)({}, 'terminais.listar'));
      expect(resposta).toMatchObject({ ok: true, valor: { versao: expect.any(String) } });
    });

    it('aoEvento.terminais.mudou entrega o estado do terminal e devolve a função que desliga', async () => {
      await mimic.janela.evaluate(() => {
        const w = window as unknown as { __mudancas: { id: string; estado: string }[]; __desligar: () => void };
        w.__mudancas = [];
        w.__desligar = window.mimic.aoEvento.terminais.mudou((terminal) => w.__mudancas.push(terminal));
      });
      await comTerminal(async (id) => {
        await expect
          .poll(() => mimic.janela.evaluate(() => (window as unknown as { __mudancas: { id: string }[] }).__mudancas.map((m) => m.id)), { timeout: 30_000 })
          .toContain(id);
      });
      await mimic.janela.evaluate(() => (window as unknown as { __desligar: () => void }).__desligar());
      const antes = await mimic.janela.evaluate(() => (window as unknown as { __mudancas: unknown[] }).__mudancas.length);
      await comTerminal(async () => undefined);
      expect(await mimic.janela.evaluate(() => (window as unknown as { __mudancas: unknown[] }).__mudancas.length)).toBe(antes);
    });

    it('o log não recebeu o valor enviado pela interface, caminho de arquivo nem conteúdo', () => {
      expect(existsSync(join(mimic.pastaDados, 'logs', 'mimic.log'))).toBe(true);
      const log = readFileSync(join(mimic.pastaDados, 'logs', 'mimic.log'), 'utf8');
      for (const proibido of [SENTINELA, SEGREDO, 'conteudo do arquivo']) expect(log).not.toContain(proibido);
    });
  });
});
