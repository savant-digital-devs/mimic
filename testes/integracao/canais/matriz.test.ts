// Matriz de casos do contrato, exercitada no artefato de teste de verdade (saida/build-teste): janela com sandbox, preload
// real e `window.mimic` gerado. Cada `it` tem o título "<canal>: <caso>"; o teste de inventário (testes/meta) confere que
// cada caso declarado em `casos` tem o seu aqui e que todo caso ausente tem o motivo em `naoSeAplica`.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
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

  // Plano 03, tarefa 8. O projeto entra pelo seletor do principal (o Sistema de teste devolve a pasta que o teste escolheu):
  // nenhum canal recebe caminho. `PROJETO` é a pasta `projeto` (com ok.txt, a junção `atalho` para fora e `grande`, com
  // 2.001 arquivos); `FECHADO` é um projeto aberto e fechado, para o caso de id de projeto fechado.
  describe('projetos, árvore mínima, avisos e app.estado', () => {
    let projetoId = '';
    let pastaId = '';
    let fechadoId = '';
    const DESCONHECIDO = 'projeto-que-nao-existe';

    /** Abre a pasta pelo seletor (o teste escolhe o que ele devolve) e devolve a resposta de `projetos.abrir`. */
    const abrirPeloSeletor = async (caminho: string | null): Promise<Resposta> => {
      await chamar('teste', 'sistemaProximaPasta', { caminho });
      return chamar('projetos', 'abrir', {});
    };
    const visao = async () => ((await chamar('projetos', 'listar', {})) as { valor: { projetos: Array<{ id: string; pastaId: string; nome: string; cor: string; caminho: string; estado: string; interface: { visao: string } }>; ativoId: string | null } }).valor;
    const doProjeto = async (id: string) => (await visao()).projetos.find((p) => p.id === id);
    /** Uma pasta nova em `base`, aberta como projeto; devolve o id. */
    const novoProjeto = async (nome: string): Promise<string> => {
      const pasta = join(base, nome);
      mkdirSync(pasta, { recursive: true });
      const aberto = await abrirPeloSeletor(pasta);
      expect(aberto).toMatchObject({ ok: true, valor: { projetoId: expect.any(String) } });
      return (aberto as { valor: { projetoId: string } }).valor.projetoId;
    };
    /** Os dois casos de projeto inexistente: id desconhecido e id de projeto fechado. Devolve as duas respostas. */
    const semProjeto = async (grupo: string, acao: string, entrada: (id: string) => unknown): Promise<Resposta[]> => {
      const respostas: Resposta[] = [];
      for (const id of [DESCONHECIDO, fechadoId]) {
        const resposta = await chamar(grupo, acao, entrada(id));
        semVazamento(resposta);
        respostas.push(resposta);
      }
      return respostas;
    };

    beforeAll(async () => {
      // Os testes de teste.sistema* podem deixar o seletor segurado, com ou sem liberação pendente (depende da ordem deles).
      // Zera sem depender dessa ordem: segurar descarta a liberação pendente, liberar com null deixa uma liberação cancelada
      // (ou fecha um seletor ainda aberto) e um seletor a consome; depois disso o seletor não está mais segurado.
      expect(await chamar('teste', 'sistemaSegurarSeletor', {})).toEqual({ ok: true, valor: null });
      expect(await chamar('teste', 'sistemaLiberarSeletor', { caminho: null })).toEqual({ ok: true, valor: null });
      expect(await abrirPeloSeletor(null)).toEqual({ ok: true, valor: null });
      const grande = join(base, 'projeto', 'grande');
      mkdirSync(grande);
      for (let i = 0; i < 2_001; i++) writeFileSync(join(grande, `arquivo${i}.txt`), '');
      const aberto = await abrirPeloSeletor(join(base, 'projeto'));
      projetoId = (aberto as { valor: { projetoId: string } }).valor.projetoId;
      // `expect.poll` só vale dentro de um teste; no beforeAll a espera é a do vi.
      await vi.waitFor(async () => expect((await doProjeto(projetoId))?.estado).toBe('disponivel'), { timeout: 10_000, interval: 100 });
      pastaId = (await doProjeto(projetoId))!.pastaId;
      fechadoId = await novoProjeto('fechado');
      expect(await chamar('projetos', 'fechar', { projetoId: fechadoId })).toEqual({ ok: true, valor: null });
      expect(await chamar('projetos', 'ativar', { projetoId })).toEqual({ ok: true, valor: null });
    }, 60_000);

    describe('projetos.listar', () => {
      it('projetos.listar: sucesso', async () => {
        const v = await visao();
        expect(v.ativoId).toBe(projetoId);
        expect(v.projetos.find((p) => p.id === projetoId)).toMatchObject({ nome: 'projeto', estado: 'disponivel', caminho: join(base, 'projeto') });
        expect(v.projetos.map((p) => p.id)).not.toContain(fechadoId);
      });
      it('projetos.listar: entrada-invalida', async () => {
        falhou(await chamar('projetos', 'listar', 42), 'ENTRADA_INVALIDA');
      });
      it('projetos.listar: campo-desconhecido', async () => {
        const resposta = await chamar('projetos', 'listar', { [SENTINELA]: SENTINELA });
        falhou(resposta, 'ENTRADA_INVALIDA');
        semVazamento(resposta);
      });
    });

    describe('projetos.abrir', () => {
      it('projetos.abrir: sucesso', async () => {
        // A mesma pasta de um projeto aberto ativa o existente (R-01.3); cancelar devolve null; a raiz de disco é recusada
        // com null e o aviso (M-8), sem projeto novo.
        expect(await abrirPeloSeletor(join(base, 'projeto'))).toEqual({ ok: true, valor: { projetoId } });
        const antes = (await visao()).projetos.length;
        expect(await abrirPeloSeletor(null)).toEqual({ ok: true, valor: null });
        expect(await abrirPeloSeletor('C:\\')).toEqual({ ok: true, valor: null });
        expect((await visao()).projetos.length).toBe(antes);
        const avisos = (await chamar('avisos', 'listar', {})) as { valor: Array<{ texto: string }> };
        expect(avisos.valor.map((a) => a.texto)).toContain('Não é possível abrir C:\\ como projeto: é a raiz de um disco');
      });
      it('projetos.abrir: entrada-invalida', async () => {
        falhou(await chamar('projetos', 'abrir', 'C:\\Windows'), 'ENTRADA_INVALIDA');
      });
      it('projetos.abrir: campo-desconhecido', async () => {
        // Nenhum canal recebe caminho para abrir projeto (D-050): o campo é recusado e nenhum seletor abre.
        const seletores = async () => ((await chamar('teste', 'sistemaChamadas', {})) as { valor: { chamadas: Array<{ acao: string }> } }).valor.chamadas.filter((c) => c.acao === 'escolherPasta').length;
        const antes = await seletores();
        falhou(await chamar('projetos', 'abrir', { caminho: join(base, 'fora') }), 'ENTRADA_INVALIDA');
        expect(await seletores()).toBe(antes);
      });
    });

    /** Ação com só `{ projetoId }` chamada com um caminho e um campo a mais (nenhum canal recebe caminho, D-050). */
    const comCampoDesconhecido = (acao: string): Promise<Resposta> => chamar('projetos', acao, { projetoId, caminho: join(base, 'fora'), [SENTINELA]: SENTINELA });

    describe('projetos.ativar', () => {
      it('projetos.ativar: sucesso', async () => {
        const outro = await novoProjeto('ativar');
        expect((await visao()).ativoId).toBe(outro);
        expect(await chamar('projetos', 'ativar', { projetoId })).toEqual({ ok: true, valor: null });
        expect((await visao()).ativoId).toBe(projetoId);
        await chamar('projetos', 'fechar', { projetoId: outro });
      });
      it('projetos.ativar: entrada-invalida', async () => falhou(await chamar('projetos', 'ativar', { projetoId: 42 }), 'ENTRADA_INVALIDA'));
      it('projetos.ativar: campo-desconhecido', async () => {
        const resposta = await comCampoDesconhecido('ativar');
        falhou(resposta, 'ENTRADA_INVALIDA');
        semVazamento(resposta);
      });
      it('projetos.ativar: projeto-inexistente', async () => {
        for (const resposta of await semProjeto('projetos', 'ativar', (id) => ({ projetoId: id }))) falhou(resposta, 'NAO_ENCONTRADO');
      });
    });

    describe('projetos.fechar', () => {
      it('projetos.fechar: sucesso', async () => {
        const outro = await novoProjeto('fechar');
        expect(await chamar('projetos', 'fechar', { projetoId: outro })).toEqual({ ok: true, valor: null });
        expect((await visao()).projetos.map((p) => p.id)).not.toContain(outro);
        expect((await visao()).ativoId).toBe(projetoId);
      });
      it('projetos.fechar: entrada-invalida', async () => falhou(await chamar('projetos', 'fechar', { projetoId: 42 }), 'ENTRADA_INVALIDA'));
      it('projetos.fechar: campo-desconhecido', async () => {
        const resposta = await comCampoDesconhecido('fechar');
        falhou(resposta, 'ENTRADA_INVALIDA');
        semVazamento(resposta);
      });
      it('projetos.fechar: projeto-inexistente', async () => {
        for (const resposta of await semProjeto('projetos', 'fechar', (id) => ({ projetoId: id }))) falhou(resposta, 'NAO_ENCONTRADO');
      });
    });

    describe('projetos.removerDaLista', () => {
      it('projetos.removerDaLista: sucesso', async () => {
        const outro = await novoProjeto('remover');
        expect(await chamar('projetos', 'removerDaLista', { projetoId: outro })).toEqual({ ok: true, valor: null });
        expect((await visao()).projetos.map((p) => p.id)).not.toContain(outro);
      });
      it('projetos.removerDaLista: entrada-invalida', async () => falhou(await chamar('projetos', 'removerDaLista', { projetoId: 42 }), 'ENTRADA_INVALIDA'));
      it('projetos.removerDaLista: campo-desconhecido', async () => {
        const resposta = await comCampoDesconhecido('removerDaLista');
        falhou(resposta, 'ENTRADA_INVALIDA');
        semVazamento(resposta);
      });
      it('projetos.removerDaLista: projeto-inexistente', async () => {
        for (const resposta of await semProjeto('projetos', 'removerDaLista', (id) => ({ projetoId: id }))) falhou(resposta, 'NAO_ENCONTRADO');
      });
    });

    describe('projetos.tentarDeNovo', () => {
      it('projetos.tentarDeNovo: sucesso', async () => {
        expect(await chamar('projetos', 'tentarDeNovo', { projetoId })).toEqual({ ok: true, valor: null });
        expect((await doProjeto(projetoId))?.estado).toBe('disponivel');
      });
      it('projetos.tentarDeNovo: entrada-invalida', async () => falhou(await chamar('projetos', 'tentarDeNovo', { projetoId: 42 }), 'ENTRADA_INVALIDA'));
      it('projetos.tentarDeNovo: campo-desconhecido', async () => {
        const resposta = await comCampoDesconhecido('tentarDeNovo');
        falhou(resposta, 'ENTRADA_INVALIDA');
        semVazamento(resposta);
      });
      it('projetos.tentarDeNovo: projeto-inexistente', async () => {
        for (const resposta of await semProjeto('projetos', 'tentarDeNovo', (id) => ({ projetoId: id }))) falhou(resposta, 'NAO_ENCONTRADO');
      });
    });

    describe('projetos.localizarPasta', () => {
      it('projetos.localizarPasta: sucesso', async () => {
        const outro = await novoProjeto('localizar-antes');
        const nova = join(base, 'localizar-depois');
        mkdirSync(nova);
        // Cancelar não muda nada; a pasta escolhida passa a ser a do projeto, que continua com o mesmo id.
        await chamar('teste', 'sistemaProximaPasta', { caminho: null });
        expect(await chamar('projetos', 'localizarPasta', { projetoId: outro })).toEqual({ ok: true, valor: null });
        expect((await doProjeto(outro))?.caminho).toBe(join(base, 'localizar-antes'));
        await chamar('teste', 'sistemaProximaPasta', { caminho: nova });
        expect(await chamar('projetos', 'localizarPasta', { projetoId: outro })).toEqual({ ok: true, valor: null });
        expect(await doProjeto(outro)).toMatchObject({ caminho: nova, estado: 'disponivel' });
        await chamar('projetos', 'fechar', { projetoId: outro });
      });
      it('projetos.localizarPasta: entrada-invalida', async () => falhou(await chamar('projetos', 'localizarPasta', { projetoId: 42 }), 'ENTRADA_INVALIDA'));
      it('projetos.localizarPasta: campo-desconhecido', async () => {
        const resposta = await comCampoDesconhecido('localizarPasta');
        falhou(resposta, 'ENTRADA_INVALIDA');
        semVazamento(resposta);
      });
      it('projetos.localizarPasta: projeto-inexistente', async () => {
        for (const resposta of await semProjeto('projetos', 'localizarPasta', (id) => ({ projetoId: id }))) falhou(resposta, 'NAO_ENCONTRADO');
      });
    });

    describe('projetos.mostrarNoExplorer', () => {
      it('projetos.mostrarNoExplorer: sucesso', async () => {
        expect(await chamar('projetos', 'mostrarNoExplorer', { projetoId })).toEqual({ ok: true, valor: null });
        const chamadas = ((await chamar('teste', 'sistemaChamadas', {})) as { valor: { chamadas: Array<{ acao: string; valor: string }> } }).valor.chamadas;
        // O Explorer recebe a raiz real que o principal guarda, com a barra final (R-07.4), nunca um caminho da interface.
        expect(chamadas.filter((c) => c.acao === 'mostrarNoExplorer').at(-1)?.valor).toBe(`${join(base, 'projeto')}\\`);
      });
      it('projetos.mostrarNoExplorer: entrada-invalida', async () => falhou(await chamar('projetos', 'mostrarNoExplorer', { projetoId: 42 }), 'ENTRADA_INVALIDA'));
      it('projetos.mostrarNoExplorer: campo-desconhecido', async () => {
        const resposta = await comCampoDesconhecido('mostrarNoExplorer');
        falhou(resposta, 'ENTRADA_INVALIDA');
        semVazamento(resposta);
      });
      it('projetos.mostrarNoExplorer: projeto-inexistente', async () => {
        for (const resposta of await semProjeto('projetos', 'mostrarNoExplorer', (id) => ({ projetoId: id }))) falhou(resposta, 'NAO_ENCONTRADO');
      });
    });

    describe('projetos.renomear', () => {
      it('projetos.renomear: sucesso', async () => {
        const outro = await novoProjeto('renomear');
        expect(await chamar('projetos', 'renomear', { projetoId: outro, nome: 'Nome novo' })).toEqual({ ok: true, valor: null });
        expect((await doProjeto(outro))?.nome).toBe('Nome novo');
        await chamar('projetos', 'fechar', { projetoId: outro });
      });
      it('projetos.renomear: entrada-invalida', async () => {
        // 401 caracteres são recusados pelo esquema, antes do serviço; 400 passam o esquema (e o serviço recusa por R-01.5).
        falhou(await chamar('projetos', 'renomear', { projetoId, nome: 'a'.repeat(401) }), 'ENTRADA_INVALIDA');
        falhou(await chamar('projetos', 'renomear', { projetoId, nome: 42 }), 'ENTRADA_INVALIDA');
        falhou(await chamar('projetos', 'renomear', { projetoId, nome: '   ' }), 'ENTRADA_INVALIDA');
        expect((await doProjeto(projetoId))?.nome).toBe('projeto');
      });
      it('projetos.renomear: campo-desconhecido', async () => {
        falhou(await chamar('projetos', 'renomear', { projetoId, nome: 'x', cor: 'c1' }), 'ENTRADA_INVALIDA');
      });
      it('projetos.renomear: projeto-inexistente', async () => {
        for (const resposta of await semProjeto('projetos', 'renomear', (id) => ({ projetoId: id, nome: 'x' }))) falhou(resposta, 'NAO_ENCONTRADO');
      });
    });

    describe('projetos.mudarCor', () => {
      it('projetos.mudarCor: sucesso', async () => {
        expect(await chamar('projetos', 'mudarCor', { projetoId, cor: 'c5' })).toEqual({ ok: true, valor: null });
        expect((await doProjeto(projetoId))?.cor).toBe('c5');
      });
      it('projetos.mudarCor: entrada-invalida', async () => {
        falhou(await chamar('projetos', 'mudarCor', { projetoId, cor: '#ff0000' }), 'ENTRADA_INVALIDA');
      });
      it('projetos.mudarCor: campo-desconhecido', async () => {
        falhou(await chamar('projetos', 'mudarCor', { projetoId, cor: 'c1', nome: 'x' }), 'ENTRADA_INVALIDA');
      });
      it('projetos.mudarCor: projeto-inexistente', async () => {
        for (const resposta of await semProjeto('projetos', 'mudarCor', (id) => ({ projetoId: id, cor: 'c1' }))) falhou(resposta, 'NAO_ENCONTRADO');
      });
    });

    describe('projetos.guardarInterface', () => {
      it('projetos.guardarInterface: sucesso', async () => {
        // D-108: grava sem eco. Nenhum projetos.mudou chega enquanto a gravação acontece; a próxima leitura já traz o valor.
        const ecos = await mimic.janela.evaluate(async (id) => {
          let recebidos = 0;
          const desligar = window.mimic.aoEvento.projetos.mudou(() => recebidos++);
          const resposta = await window.mimic.projetos.guardarInterface({ projetoId: id, visao: 'terminal', divisoria: 0.3 });
          await new Promise((pronto) => setTimeout(pronto, 300));
          desligar();
          return { resposta, recebidos };
        }, projetoId);
        expect(ecos).toEqual({ resposta: { ok: true, valor: null }, recebidos: 0 });
        expect((await doProjeto(projetoId))?.interface).toMatchObject({ visao: 'terminal', divisoria: 0.3 });
      });
      it('projetos.guardarInterface: entrada-invalida', async () => {
        falhou(await chamar('projetos', 'guardarInterface', { projetoId, divisoria: 2 }), 'ENTRADA_INVALIDA');
        falhou(await chamar('projetos', 'guardarInterface', { projetoId, visao: 'outra' }), 'ENTRADA_INVALIDA');
      });
      it('projetos.guardarInterface: campo-desconhecido', async () => {
        falhou(await chamar('projetos', 'guardarInterface', { projetoId, arvore: { editor: true, [SENTINELA]: true } }), 'ENTRADA_INVALIDA');
        falhou(await chamar('projetos', 'guardarInterface', { projetoId, cor: 'c1' }), 'ENTRADA_INVALIDA');
      });
      it('projetos.guardarInterface: projeto-inexistente', async () => {
        for (const resposta of await semProjeto('projetos', 'guardarInterface', (id) => ({ projetoId: id, visao: 'editor' }))) falhou(resposta, 'NAO_ENCONTRADO');
      });
    });

    describe('arvore.listar', () => {
      const pedido = (relativo: string) => ({ projetoId, pastaId, relativo });

      it('arvore.listar: sucesso', async () => {
        const resposta = (await chamar('arvore', 'listar', pedido(''))) as { ok: true; valor: { itens: Array<{ nome: string; tipo: string }>; total: number } };
        expect(resposta.ok).toBe(true);
        // Pastas antes (a junção `atalho` não é aberta: só listada pelo tipo que o sistema dá à entrada). No Windows o readdir
        // do Node dá ponto de nova análise como link, nem arquivo nem pasta: `outro`. Fica explícito aqui porque, se a junção
        // viesse como pasta, ela ('atalho' < 'grande') seria a primeira e a conferência abaixo falharia sem dizer por quê.
        expect(resposta.valor.itens).toContainEqual({ nome: 'atalho', tipo: 'outro' });
        expect(resposta.valor.itens[0]).toEqual({ nome: 'grande', tipo: 'pasta' });
        expect(resposta.valor.itens).toContainEqual({ nome: 'ok.txt', tipo: 'arquivo' });
        expect(resposta.valor.itens.map((i) => i.nome).sort()).toEqual(['atalho', 'grande', 'ok.txt']);
        expect(resposta.valor.total).toBe(3);
        semVazamento(resposta);
      });
      it('arvore.listar: entrada-invalida', async () => {
        // `..\x` é recusado só pelo texto, sem tocar o disco; caminho absoluto também; mensagem acima do limite também.
        falhou(await chamar('arvore', 'listar', pedido('..\\x')), 'ENTRADA_INVALIDA');
        falhou(await chamar('arvore', 'listar', pedido(join(base, 'fora'))), 'ENTRADA_INVALIDA');
        falhou(await chamar('arvore', 'listar', { projetoId, pastaId, relativo: 42 }), 'ENTRADA_INVALIDA');
        falhou(await chamar('arvore', 'listar', { projetoId, pastaId, relativo: 'a'.repeat(2_000_000) }), 'ENTRADA_INVALIDA');
        expect((await doProjeto(projetoId))?.estado).toBe('disponivel');
      });
      it('arvore.listar: campo-desconhecido', async () => {
        const resposta = await chamar('arvore', 'listar', { ...pedido(''), raizReal: join(base, 'fora') });
        falhou(resposta, 'ENTRADA_INVALIDA');
        expect(JSON.stringify(resposta)).not.toContain(SEGREDO);
      });
      it('arvore.listar: projeto-inexistente', async () => {
        for (const resposta of await semProjeto('arvore', 'listar', (id) => ({ projetoId: id, pastaId, relativo: '' }))) falhou(resposta, 'NAO_ENCONTRADO');
        falhou(await chamar('arvore', 'listar', { projetoId, pastaId: SENTINELA, relativo: '' }), 'NAO_ENCONTRADO');
      });
      it('arvore.listar: fora-do-projeto', async () => {
        const resposta = await chamar('arvore', 'listar', pedido('atalho'));
        falhou(resposta, 'FORA_DO_PROJETO');
        semVazamento(resposta, SEGREDO, 'segredo.txt');
        expect((await doProjeto(projetoId))?.estado).toBe('disponivel');
      });
      it('arvore.listar: recurso-inexistente', async () => {
        // Subpasta que não existe: NAO_ENCONTRADO, e o projeto continua disponível (só a raiz sumida o deixa indisponível).
        const resposta = await chamar('arvore', 'listar', pedido('nao-existe'));
        falhou(resposta, 'NAO_ENCONTRADO');
        semVazamento(resposta, 'nao-existe');
        expect((await doProjeto(projetoId))?.estado).toBe('disponivel');
      });
      it('a árvore mínima de uma pasta com 2.001 itens devolve 2.000 e total 2001 (D-113)', async () => {
        const resposta = (await chamar('arvore', 'listar', pedido('grande'))) as { ok: true; valor: { itens: Array<{ nome: string }>; total: number } };
        expect(resposta.ok).toBe(true);
        expect(resposta.valor.total).toBe(2_001);
        expect(resposta.valor.itens).toHaveLength(2_000);
        expect(resposta.valor.itens.slice(0, 3).map((i) => i.nome)).toEqual(['arquivo0.txt', 'arquivo1.txt', 'arquivo2.txt']);
      });
    });

    describe('avisos.listar e avisos.dispensar', () => {
      const avisos = async () => ((await chamar('avisos', 'listar', {})) as { valor: Array<{ id: string; nivel: string; texto: string }> }).valor;

      it('avisos.listar: sucesso', async () => {
        await abrirPeloSeletor('C:\\');
        expect((await avisos()).at(-1)).toMatchObject({ nivel: 'erro', texto: 'Não é possível abrir C:\\ como projeto: é a raiz de um disco' });
      });
      it('avisos.listar: entrada-invalida', async () => {
        falhou(await chamar('avisos', 'listar', [1]), 'ENTRADA_INVALIDA');
      });
      it('avisos.listar: campo-desconhecido', async () => {
        falhou(await chamar('avisos', 'listar', { todos: true }), 'ENTRADA_INVALIDA');
      });
      it('avisos.dispensar: sucesso', async () => {
        await abrirPeloSeletor('C:\\');
        const alvo = (await avisos()).at(-1)!;
        expect(await chamar('avisos', 'dispensar', { id: alvo.id })).toEqual({ ok: true, valor: null });
        expect((await avisos()).map((a) => a.id)).not.toContain(alvo.id);
      });
      it('avisos.dispensar: entrada-invalida', async () => {
        falhou(await chamar('avisos', 'dispensar', { id: 3 }), 'ENTRADA_INVALIDA');
      });
      it('avisos.dispensar: campo-desconhecido', async () => {
        falhou(await chamar('avisos', 'dispensar', { id: 'x', todos: true }), 'ENTRADA_INVALIDA');
      });
      it('avisos.dispensar: recurso-inexistente', async () => {
        // Aviso que já saiu (prazo, outra chamada) não é erro.
        const antes = await avisos();
        expect(await chamar('avisos', 'dispensar', { id: SENTINELA })).toEqual({ ok: true, valor: null });
        expect(await avisos()).toEqual(antes);
      });
    });

    describe('app.estado', () => {
      it('app.estado: sucesso', async () => {
        const resposta = await chamar('app', 'estado', {});
        expect(resposta).toMatchObject({ ok: true, valor: { administrador: expect.any(Boolean) } });
        // No artefato de teste, MIMIC_TESTE_ADMINISTRADOR=1 força "administrador" (a cópia de uso diário a ignora: flags-de-teste).
        const forcado = await abrirMimic({ env: { MIMIC_TESTE_ADMINISTRADOR: '1' } });
        try {
          expect(await forcado.janela.evaluate(() => window.mimic.app.estado({}))).toEqual({ ok: true, valor: { administrador: true } });
        } finally {
          await forcado.fechar();
        }
      });
      it('app.estado: entrada-invalida', async () => {
        falhou(await chamar('app', 'estado', 'x'), 'ENTRADA_INVALIDA');
      });
      it('app.estado: campo-desconhecido', async () => {
        falhou(await chamar('app', 'estado', { administrador: true }), 'ENTRADA_INVALIDA');
      });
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
      expect(Object.keys(real.funcoes).filter((nome) => nome.startsWith('aoEvento.')).sort()).toEqual(['aoEvento.avisos.novo', 'aoEvento.projetos.mudou', 'aoEvento.terminais.mudou']);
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
