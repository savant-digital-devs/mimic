// Matriz de casos do contrato, exercitada no artefato de teste de verdade (saida/build-teste): janela com sandbox, preload
// real e `window.mimic` gerado. Cada `it` tem o título "<canal>: <caso>"; o teste de inventário (testes/meta) confere que
// cada caso declarado em `casos` tem o seu aqui e que todo caso ausente tem o motivo em `naoSeAplica`.
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { canaisDoArtefato } from '../../../src/compartilhado/canais';
import { arvoreListarPasta } from '../../../src/compartilhado/canais-arvore';
import { NOME_DA_VARIAVEL_DE_PROJETOS } from '../../../src/principal/canais/projetos-de-teste';
import { criarRegistro, type EventoDoIpc } from '../../../src/principal/canais/registrar';
import { abrirMimic, type MimicAberto } from '../../apoio/abrir-mimic';
import { criarJuncao } from '../../apoio/disco-windows';
import { argumentosParaPrograma, chamadasDoClaude, PASTA_DOS_PROGRAMAS, sessoesDoClaude } from '../../apoio/terminais-na-interface';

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
    // MIMIC_TESTE_GH=0: sem o substituto do `gh`, as contas do GitHub vêm com `sem-gh` (o resto vale o padrão do apoio).
    mimic = await abrirMimic({ env: { [NOME_DA_VARIAVEL_DE_PROJETOS]: JSON.stringify({ proj: { pasta: raiz } }), MIMIC_TESTE_GH: '0' } });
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

  // Fatia 07 (R-08.5, "Sobre"): "Abrir pasta de logs". No artefato de teste o Explorer é o substituto: nenhuma janela abre.
  // Só os casos da matriz (D-158).
  describe('app.abrirPastaDeLogs', () => {
    it('app.abrirPastaDeLogs: sucesso', async () => {
      const resposta = await chamar('app', 'abrirPastaDeLogs', {});
      expect(resposta).toEqual({ ok: true, valor: null });
      semVazamento(resposta);
    });
    it('app.abrirPastaDeLogs: entrada-invalida', async () => {
      falhou(await chamar('app', 'abrirPastaDeLogs', SENTINELA), 'ENTRADA_INVALIDA');
    });
    it('app.abrirPastaDeLogs: campo-desconhecido', async () => {
      falhou(await chamar('app', 'abrirPastaDeLogs', { [SENTINELA]: SENTINELA }), 'ENTRADA_INVALIDA');
    });
  });

  // Fatia 05 (R-05.6, R-05.7): área de transferência e links pelo ponto único do principal. Só os casos da matriz (D-158: os
  // critérios CA-05.9, CA-05.13 e CA-05.14 ficam para a bateria do fim). No artefato de teste a área de transferência é a
  // memória do Sistema de teste, e o que ele recebeu aparece em `teste.sistemaChamadas`: a do Windows não é tocada.
  describe('área de transferência e links', () => {
    const chamadasDoSistema = async () => ((await chamar('teste', 'sistemaChamadas', {})) as { valor: { chamadas: Array<{ acao: string; valor: string }> } }).valor.chamadas;

    it('areaDeTransferencia.escrever: sucesso', async () => {
      expect(await chamar('areaDeTransferencia', 'escrever', { texto: 'ação copiada\nsegunda linha' })).toEqual({ ok: true, valor: null });
      expect(await chamadasDoSistema()).toContainEqual({ acao: 'copiarTexto', valor: 'ação copiada\nsegunda linha' });
    });
    it('areaDeTransferencia.escrever: entrada-invalida', async () => {
      falhou(await chamar('areaDeTransferencia', 'escrever', { texto: 42 }), 'ENTRADA_INVALIDA');
      falhou(await chamar('areaDeTransferencia', 'escrever', { texto: '' }), 'ENTRADA_INVALIDA');
    });
    it('areaDeTransferencia.escrever: campo-desconhecido', async () => {
      const resposta = await chamar('areaDeTransferencia', 'escrever', { texto: 'a', formato: SENTINELA });
      falhou(resposta, 'ENTRADA_INVALIDA');
      semVazamento(resposta);
    });

    it('areaDeTransferencia.ler: sucesso', async () => {
      expect(await chamar('areaDeTransferencia', 'escrever', { texto: 'texto para colar' })).toEqual({ ok: true, valor: null });
      expect(await chamar('areaDeTransferencia', 'ler', {})).toEqual({ ok: true, valor: { texto: 'texto para colar' } });
    });
    it('areaDeTransferencia.ler: entrada-invalida', async () => {
      falhou(await chamar('areaDeTransferencia', 'ler', 42), 'ENTRADA_INVALIDA');
    });
    it('areaDeTransferencia.ler: campo-desconhecido', async () => {
      falhou(await chamar('areaDeTransferencia', 'ler', { formato: SENTINELA }), 'ENTRADA_INVALIDA');
    });

    it('links.abrir: sucesso', async () => {
      // `https` vai ao ponto único (aqui, o substituto, que só anota); outro esquema não chega a ele e responde `aberto: false`.
      expect(await chamar('links', 'abrir', { url: 'https://exemplo.invalid/caminho?a=1' })).toEqual({ ok: true, valor: { aberto: true } });
      expect(await chamadasDoSistema()).toContainEqual({ acao: 'abrirLink', valor: 'https://exemplo.invalid/caminho?a=1' });
      const antes = (await chamadasDoSistema()).filter((c) => c.acao === 'abrirLink').length;
      const bloqueado = await chamar('links', 'abrir', { url: 'file:///C:/Windows/System32/calc.exe' });
      expect(bloqueado).toEqual({ ok: true, valor: { aberto: false } });
      expect((await chamadasDoSistema()).filter((c) => c.acao === 'abrirLink')).toHaveLength(antes);
      const avisos = ((await chamar('avisos', 'listar', {})) as { valor: Array<{ texto: string }> }).valor.map((a) => a.texto);
      expect(avisos).toContain('Link bloqueado: file');
    });
    it('links.abrir: entrada-invalida', async () => {
      falhou(await chamar('links', 'abrir', { url: 42 }), 'ENTRADA_INVALIDA');
      falhou(await chamar('links', 'abrir', {}), 'ENTRADA_INVALIDA');
    });
    it('links.abrir: campo-desconhecido', async () => {
      const resposta = await chamar('links', 'abrir', { url: 'https://exemplo.invalid/', navegador: SENTINELA });
      falhou(resposta, 'ENTRADA_INVALIDA');
      semVazamento(resposta);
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
  describe('projetos, avisos e app.estado', () => {
    let projetoId = '';
    let fechadoId = '';
    const DESCONHECIDO = 'projeto-que-nao-existe';

    /** O seletor devolve `caminho` (o teste escolhe) e `pastas.abrir` devolve a classificação (R-17.7). */
    const classificarPeloSeletor = async (caminho: string | null): Promise<Resposta> => {
      await chamar('teste', 'sistemaProximaPasta', { caminho });
      return chamar('pastas', 'abrir', {});
    };
    /** Abre a pasta pelo seletor como projeto no workspace ativo (`pastas.abrir` e `projetos.adicionarA`); recusa e cancelar dão null. */
    const abrirPeloSeletor = async (caminho: string | null): Promise<Resposta> => {
      const classificada = await classificarPeloSeletor(caminho);
      const valor = (classificada as { ok: boolean; valor?: { tipo: string; escolhaId?: string } | null }).valor;
      if (!classificada.ok || !valor?.escolhaId) return classificada.ok ? { ok: true, valor: null } : classificada;
      return chamar('projetos', 'adicionarA', { escolhaId: valor.escolhaId, workspaceId: null });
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

    describe('pastas.abrir', () => {
      it('pastas.abrir: sucesso', async () => {
        // A pasta de um projeto aberto classifica como projeto (R-01.3: adicionar ativa o existente); cancelar devolve null; a
        // raiz de disco é recusada com o motivo e o aviso (M-8), sem projeto novo. O caminho nunca volta à interface (D-050).
        const mesma = await classificarPeloSeletor(join(base, 'projeto'));
        expect(mesma).toEqual({ ok: true, valor: { tipo: 'projeto', escolhaId: expect.any(String), nome: 'projeto' } });
        expect(JSON.stringify(mesma)).not.toContain(base.replaceAll('\\', '\\\\'));
        expect(await chamar('projetos', 'adicionarA', { escolhaId: (mesma as { valor: { escolhaId: string } }).valor.escolhaId, workspaceId: null })).toEqual({ ok: true, valor: { projetoId } });
        const antes = (await visao()).projetos.length;
        expect(await classificarPeloSeletor(null)).toEqual({ ok: true, valor: null });
        expect(await classificarPeloSeletor('C:\\')).toEqual({ ok: true, valor: { tipo: 'recusa', motivo: 'é a raiz de um disco' } });
        expect((await visao()).projetos.length).toBe(antes);
        const avisos = (await chamar('avisos', 'listar', {})) as { valor: Array<{ texto: string }> };
        expect(avisos.valor.map((a) => a.texto)).toContain('Não é possível abrir C:\\ como projeto: é a raiz de um disco');
      });
      it('pastas.abrir: entrada-invalida', async () => {
        falhou(await chamar('pastas', 'abrir', 'C:\\Windows'), 'ENTRADA_INVALIDA');
      });
      it('pastas.abrir: campo-desconhecido', async () => {
        // Nenhum canal recebe caminho para abrir pasta (D-050): o campo é recusado e nenhum seletor abre.
        const seletores = async () => ((await chamar('teste', 'sistemaChamadas', {})) as { valor: { chamadas: Array<{ acao: string }> } }).valor.chamadas.filter((c) => c.acao === 'escolherPasta').length;
        const antes = await seletores();
        falhou(await chamar('pastas', 'abrir', { caminho: join(base, 'fora') }), 'ENTRADA_INVALIDA');
        expect(await seletores()).toBe(antes);
      });
    });

    describe('pastas.procurar e pastas.cancelarProcura', () => {
      /** Uma pasta com `dev/` e `analise/` (R-17.8), escolhida pelo seletor; devolve o id da escolha. */
      const escolherKaiser = async (nome: string): Promise<string> => {
        const raiz = join(base, nome);
        for (const relativo of ['dev/api/.git', 'dev/web/.git', 'analise/api/.git']) mkdirSync(join(raiz, relativo), { recursive: true });
        const classificada = (await classificarPeloSeletor(raiz)) as { ok: boolean; valor: { tipo: string; escolhaId: string } };
        expect(classificada).toEqual({ ok: true, valor: { tipo: 'procura', escolhaId: expect.any(String) } });
        return classificada.valor.escolhaId;
      };

      it('pastas.procurar: sucesso', async () => {
        const escolhaId = await escolherKaiser('kaiser-procura');
        const resposta = await chamar('pastas', 'procurar', { escolhaId });
        expect(resposta).toEqual({
          ok: true,
          valor: {
            resultadoId: expect.any(String),
            itens: [
              { nome: 'api', repositorio: null, situacao: 'livre' },
              { nome: 'web', repositorio: null, situacao: 'livre' },
            ],
            foraDeAnalise: 1,
            pulados: 0,
            parouNoTeto: false,
            // O nome da pasta procurada (só o nome, nunca o caminho): o padrão do nome do workspace (R-17.9).
            nome: 'kaiser-procura',
          },
        });
        // O caminho das pastas achadas nunca vai à interface (D-050).
        expect(JSON.stringify(resposta)).not.toContain(base.replaceAll('\\', '\\\\'));
      });
      it('pastas.procurar: entrada-invalida', async () => {
        falhou(await chamar('pastas', 'procurar', { escolhaId: 42 }), 'ENTRADA_INVALIDA');
        falhou(await chamar('pastas', 'procurar', {}), 'ENTRADA_INVALIDA');
      });
      it('pastas.procurar: campo-desconhecido', async () => {
        // A interface manda o id da escolha, nunca o caminho (D-050).
        const resposta = await chamar('pastas', 'procurar', { escolhaId: 'e', caminho: join(base, 'fora'), [SENTINELA]: SENTINELA });
        falhou(resposta, 'ENTRADA_INVALIDA');
        semVazamento(resposta);
      });
      it('pastas.procurar: recurso-inexistente', async () => {
        falhou(await chamar('pastas', 'procurar', { escolhaId: 'escolha-que-nao-existe' }), 'NAO_ENCONTRADO');
      });

      it('pastas.cancelarProcura: sucesso', async () => {
        const escolhaId = await escolherKaiser('kaiser-cancelar');
        const procura = chamar('pastas', 'procurar', { escolhaId });
        expect(await chamar('pastas', 'cancelarProcura', { escolhaId })).toEqual({ ok: true, valor: null });
        // Cancelada a tempo, devolve null; a procura desta pasta pequena pode ter terminado antes do cancelamento.
        const fim = (await procura) as { ok: boolean; valor: unknown };
        expect(fim.ok).toBe(true);
      });
      it('pastas.cancelarProcura: entrada-invalida', async () => {
        falhou(await chamar('pastas', 'cancelarProcura', { escolhaId: 42 }), 'ENTRADA_INVALIDA');
      });
      it('pastas.cancelarProcura: campo-desconhecido', async () => {
        falhou(await chamar('pastas', 'cancelarProcura', { escolhaId: 'e', caminho: join(base, 'fora') }), 'ENTRADA_INVALIDA');
      });
      it('pastas.cancelarProcura: recurso-inexistente', async () => {
        expect(await chamar('pastas', 'cancelarProcura', { escolhaId: 'escolha-que-nao-existe' })).toEqual({ ok: true, valor: null });
      });
    });

    // F-17 (R-17.9, R-17.14): os perfis do campo "Perfil do git"; sem MIMIC_TESTE_PERFIS com arquivo, a lista é vazia.
    describe('perfis.listar', () => {
      it('perfis.listar: sucesso', async () => {
        const resposta = await chamar('perfis', 'listar', {});
        expect(resposta).toMatchObject({ ok: true, valor: { caminho: expect.any(String), existe: expect.any(Boolean), perfis: expect.any(Array) } });
      });
      it('perfis.listar: entrada-invalida', async () => {
        falhou(await chamar('perfis', 'listar', 42), 'ENTRADA_INVALIDA');
      });
      it('perfis.listar: campo-desconhecido', async () => {
        const resposta = await chamar('perfis', 'listar', { [SENTINELA]: SENTINELA });
        falhou(resposta, 'ENTRADA_INVALIDA');
        semVazamento(resposta);
      });
    });

    describe('projetos.adicionarA', () => {
      const escolher = async (nome: string): Promise<string> => {
        const pasta = join(base, nome);
        mkdirSync(pasta, { recursive: true });
        const classificada = (await classificarPeloSeletor(pasta)) as { valor: { tipo: string; escolhaId: string } };
        expect(classificada.valor.tipo).toBe('projeto');
        return classificada.valor.escolhaId;
      };
      it('projetos.adicionarA: sucesso', async () => {
        const escolhaId = await escolher('adicionar');
        const aberto = (await chamar('projetos', 'adicionarA', { escolhaId, workspaceId: null })) as { ok: boolean; valor: { projetoId: string } };
        expect(aberto).toEqual({ ok: true, valor: { projetoId: expect.any(String) } });
        expect((await doProjeto(aberto.valor.projetoId))?.nome).toBe('adicionar');
        await chamar('projetos', 'fechar', { projetoId: aberto.valor.projetoId });
        expect(await chamar('projetos', 'ativar', { projetoId })).toEqual({ ok: true, valor: null });
      });
      it('projetos.adicionarA: entrada-invalida', async () => {
        falhou(await chamar('projetos', 'adicionarA', { escolhaId: 42, workspaceId: null }), 'ENTRADA_INVALIDA');
        falhou(await chamar('projetos', 'adicionarA', { escolhaId: 'e' }), 'ENTRADA_INVALIDA');
      });
      it('projetos.adicionarA: campo-desconhecido', async () => {
        const resposta = await chamar('projetos', 'adicionarA', { escolhaId: 'e', workspaceId: null, caminho: join(base, 'fora'), [SENTINELA]: SENTINELA });
        falhou(resposta, 'ENTRADA_INVALIDA');
        semVazamento(resposta);
      });
      it('projetos.adicionarA: recurso-inexistente', async () => {
        falhou(await chamar('projetos', 'adicionarA', { escolhaId: 'escolha-que-nao-existe', workspaceId: null }), 'NAO_ENCONTRADO');
        falhou(await chamar('projetos', 'adicionarA', { escolhaId: await escolher('sem-workspace'), workspaceId: 'workspace-que-nao-existe' }), 'NAO_ENCONTRADO');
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

    // R-15.8: a confiança só muda por estes três (gesto da pessoa na interface). O projeto de teste está disponível.
    describe('projetos.confiar, projetos.revogarConfianca e projetos.manterRestrito', () => {
      it('projetos.confiar: sucesso', async () => {
        expect(await chamar('projetos', 'confiar', { projetoId })).toEqual({ ok: true, valor: null });
      });
      it('projetos.confiar: entrada-invalida', async () => {
        falhou(await chamar('projetos', 'confiar', { projetoId: 42 }), 'ENTRADA_INVALIDA');
      });
      it('projetos.confiar: campo-desconhecido', async () => {
        falhou(await chamar('projetos', 'confiar', { projetoId, [SENTINELA]: true }), 'ENTRADA_INVALIDA');
      });
      it('projetos.confiar: projeto-inexistente', async () => {
        for (const resposta of await semProjeto('projetos', 'confiar', (id) => ({ projetoId: id }))) falhou(resposta, 'NAO_ENCONTRADO');
      });
      it('projetos.revogarConfianca: sucesso', async () => {
        expect(await chamar('projetos', 'revogarConfianca', { projetoId })).toEqual({ ok: true, valor: null });
      });
      it('projetos.revogarConfianca: entrada-invalida', async () => {
        falhou(await chamar('projetos', 'revogarConfianca', { projetoId: 42 }), 'ENTRADA_INVALIDA');
      });
      it('projetos.revogarConfianca: campo-desconhecido', async () => {
        falhou(await chamar('projetos', 'revogarConfianca', { projetoId, [SENTINELA]: true }), 'ENTRADA_INVALIDA');
      });
      it('projetos.revogarConfianca: projeto-inexistente', async () => {
        for (const resposta of await semProjeto('projetos', 'revogarConfianca', (id) => ({ projetoId: id }))) falhou(resposta, 'NAO_ENCONTRADO');
      });
      it('projetos.manterRestrito: sucesso', async () => {
        expect(await chamar('projetos', 'manterRestrito', { projetoId })).toEqual({ ok: true, valor: null });
      });
      it('projetos.manterRestrito: entrada-invalida', async () => {
        falhou(await chamar('projetos', 'manterRestrito', { projetoId: 42 }), 'ENTRADA_INVALIDA');
      });
      it('projetos.manterRestrito: campo-desconhecido', async () => {
        falhou(await chamar('projetos', 'manterRestrito', { projetoId, [SENTINELA]: true }), 'ENTRADA_INVALIDA');
      });
      it('projetos.manterRestrito: projeto-inexistente', async () => {
        for (const resposta of await semProjeto('projetos', 'manterRestrito', (id) => ({ projetoId: id }))) falhou(resposta, 'NAO_ENCONTRADO');
      });
    });

    // F-17: sem workspace gravado, o projeto de teste está num "Geral" que só a primeira mudança grava.
    describe('workspaces.ativar, workspaces.configurar e projetos.moverPara', () => {
      const WORKSPACE_DESCONHECIDO = 'workspace-que-nao-existe';
      const workspaces = async () => ((await chamar('projetos', 'listar', {})) as { valor: { workspaces: Array<{ id: string; nome: string; projetoIds: string[] }>; workspaceAtivoId: string | null } }).valor;

      it('workspaces.ativar: sucesso', async () => {
        const { workspaces: lista } = await workspaces();
        const geral = lista.find((w) => w.projetoIds.includes(projetoId))!;
        expect(await chamar('workspaces', 'ativar', { workspaceId: geral.id })).toEqual({ ok: true, valor: null });
        expect((await workspaces()).workspaceAtivoId).toBe(geral.id);
      });
      it('workspaces.ativar: entrada-invalida', async () => {
        falhou(await chamar('workspaces', 'ativar', { workspaceId: 42 }), 'ENTRADA_INVALIDA');
        falhou(await chamar('workspaces', 'ativar', {}), 'ENTRADA_INVALIDA');
      });
      it('workspaces.ativar: campo-desconhecido', async () => {
        falhou(await chamar('workspaces', 'ativar', { workspaceId: 'geral', caminho: 'C:/x' }), 'ENTRADA_INVALIDA');
      });
      it('workspaces.ativar: recurso-inexistente', async () => {
        falhou(await chamar('workspaces', 'ativar', { workspaceId: WORKSPACE_DESCONHECIDO }), 'NAO_ENCONTRADO');
      });

      it('workspaces.configurar: sucesso', async () => {
        const geral = (await workspaces()).workspaces.find((w) => w.projetoIds.includes(projetoId))!;
        expect(await chamar('workspaces', 'configurar', { workspaceId: geral.id, nome: 'Trabalho', icone: 'pasta', cor: 'c4', tema: 'trabalho' })).toEqual({ ok: true, valor: null });
        expect((await workspaces()).workspaces.find((w) => w.id === geral.id)?.nome).toBe('Trabalho');
      });
      it('workspaces.configurar: entrada-invalida', async () => {
        const geral = (await workspaces()).workspaces[0]!;
        falhou(await chamar('workspaces', 'configurar', { workspaceId: geral.id, nome: 'n'.repeat(41) }), 'ENTRADA_INVALIDA');
        falhou(await chamar('workspaces', 'configurar', { workspaceId: geral.id, icone: '../../x' }), 'ENTRADA_INVALIDA');
        falhou(await chamar('workspaces', 'configurar', { workspaceId: geral.id, cor: '#ff0000' }), 'ENTRADA_INVALIDA');
        falhou(await chamar('workspaces', 'configurar', { workspaceId: geral.id, tema: 'neon' }), 'ENTRADA_INVALIDA');
      });
      it('workspaces.configurar: campo-desconhecido', async () => {
        const geral = (await workspaces()).workspaces[0]!;
        falhou(await chamar('workspaces', 'configurar', { workspaceId: geral.id, pastaRaiz: 'C:/x' }), 'ENTRADA_INVALIDA');
        falhou(await chamar('workspaces', 'configurar', { workspaceId: geral.id, [SENTINELA]: true }), 'ENTRADA_INVALIDA');
      });
      it('workspaces.configurar: recurso-inexistente', async () => {
        falhou(await chamar('workspaces', 'configurar', { workspaceId: WORKSPACE_DESCONHECIDO, nome: 'X' }), 'NAO_ENCONTRADO');
      });

      it('projetos.moverPara: sucesso', async () => {
        const geral = (await workspaces()).workspaces.find((w) => w.projetoIds.includes(projetoId))!;
        expect(await chamar('projetos', 'moverPara', { projetoId, workspaceId: geral.id })).toEqual({ ok: true, valor: null });
        expect((await workspaces()).workspaces.find((w) => w.id === geral.id)?.projetoIds).toContain(projetoId);
      });
      it('projetos.moverPara: entrada-invalida', async () => {
        falhou(await chamar('projetos', 'moverPara', { projetoId: 42, workspaceId: 'geral' }), 'ENTRADA_INVALIDA');
        falhou(await chamar('projetos', 'moverPara', { projetoId }), 'ENTRADA_INVALIDA');
      });
      it('projetos.moverPara: campo-desconhecido', async () => {
        falhou(await chamar('projetos', 'moverPara', { projetoId, workspaceId: 'geral', caminho: 'C:/x' }), 'ENTRADA_INVALIDA');
      });
      it('projetos.moverPara: projeto-inexistente', async () => {
        const geral = (await workspaces()).workspaces[0]!;
        for (const resposta of await semProjeto('projetos', 'moverPara', (id) => ({ projetoId: id, workspaceId: geral.id }))) falhou(resposta, 'NAO_ENCONTRADO');
      });
      it('projetos.moverPara: recurso-inexistente', async () => {
        falhou(await chamar('projetos', 'moverPara', { projetoId, workspaceId: WORKSPACE_DESCONHECIDO }), 'NAO_ENCONTRADO');
      });
    });

    // F-17 (R-17.9, R-17.10, R-17.15): criar sem itens (o resultado da procura é da tarefa 7), perfil e fechar. O workspace criado
    // fica ativo e vazio; cada teste devolve o projeto de teste ao ativo.
    describe('workspaces.criar, workspaces.definirPerfil e workspaces.fechar', () => {
      const WORKSPACE_DESCONHECIDO = 'workspace-que-nao-existe';
      const lista = async () => ((await chamar('projetos', 'listar', {})) as { valor: { workspaces: Array<{ id: string; nome: string; perfil: string | null; tema: string }>; workspaceAtivoId: string | null } }).valor;
      const voltar = async () => expect(await chamar('projetos', 'ativar', { projetoId })).toEqual({ ok: true, valor: null });
      const criar = async (nome: string): Promise<string> => {
        const criado = (await chamar('workspaces', 'criar', { nome, tema: 'free' })) as { ok: boolean; valor: { workspaceId: string; pulados: number } };
        expect(criado).toEqual({ ok: true, valor: { workspaceId: expect.any(String), pulados: 0 } });
        return criado.valor.workspaceId;
      };

      it('workspaces.criar: sucesso', async () => {
        const id = await criar('Vazio');
        expect((await lista()).workspaces.find((w) => w.id === id)).toMatchObject({ nome: 'Vazio', tema: 'free', perfil: null });
        expect((await lista()).workspaceAtivoId).toBe(id);
        await voltar();
      });
      it('workspaces.criar: entrada-invalida', async () => {
        falhou(await chamar('workspaces', 'criar', { nome: 'n'.repeat(41) }), 'ENTRADA_INVALIDA');
        falhou(await chamar('workspaces', 'criar', { nome: 'X', itens: { resultadoId: 'r', indices: [-1] } }), 'ENTRADA_INVALIDA');
        falhou(await chamar('workspaces', 'criar', { nome: 'X', icone: '../../x' }), 'ENTRADA_INVALIDA');
        falhou(await chamar('workspaces', 'criar', {}), 'ENTRADA_INVALIDA');
      });
      it('workspaces.criar: campo-desconhecido', async () => {
        // A interface manda id do resultado e índices, nunca caminho (D-050).
        falhou(await chamar('workspaces', 'criar', { nome: 'X', pastaRaiz: join(base, 'fora') }), 'ENTRADA_INVALIDA');
        const resposta = await chamar('workspaces', 'criar', { nome: 'X', itens: { resultadoId: 'r', indices: [0], caminhos: [join(base, 'fora')] }, [SENTINELA]: SENTINELA });
        falhou(resposta, 'ENTRADA_INVALIDA');
        semVazamento(resposta);
      });
      it('workspaces.criar: recurso-inexistente', async () => {
        falhou(await chamar('workspaces', 'criar', { nome: 'X', itens: { resultadoId: 'resultado-que-nao-existe', indices: [] } }), 'NAO_ENCONTRADO');
      });

      it('workspaces.definirPerfil: sucesso', async () => {
        const id = await criar('Com perfil');
        await voltar();
        expect(await chamar('workspaces', 'definirPerfil', { workspaceId: id, perfil: 'savant' })).toEqual({ ok: true, valor: null });
        expect((await lista()).workspaces.find((w) => w.id === id)?.perfil).toBe('savant');
        expect(await chamar('workspaces', 'definirPerfil', { workspaceId: id, perfil: null })).toEqual({ ok: true, valor: null });
        expect((await lista()).workspaces.find((w) => w.id === id)?.perfil).toBeNull();
        expect(await chamar('workspaces', 'fechar', { workspaceId: id })).toEqual({ ok: true, valor: null });
      });
      it('workspaces.definirPerfil: entrada-invalida', async () => {
        const id = (await lista()).workspaces[0]!.id;
        falhou(await chamar('workspaces', 'definirPerfil', { workspaceId: id, perfil: 42 }), 'ENTRADA_INVALIDA');
        falhou(await chamar('workspaces', 'definirPerfil', { workspaceId: id, perfil: 'p'.repeat(201) }), 'ENTRADA_INVALIDA');
        falhou(await chamar('workspaces', 'definirPerfil', { workspaceId: id, perfil: 'a\u0007b' }), 'ENTRADA_INVALIDA');
        falhou(await chamar('workspaces', 'definirPerfil', { workspaceId: id }), 'ENTRADA_INVALIDA');
      });
      it('workspaces.definirPerfil: campo-desconhecido', async () => {
        const id = (await lista()).workspaces[0]!.id;
        falhou(await chamar('workspaces', 'definirPerfil', { workspaceId: id, perfil: null, email: 'x@y' }), 'ENTRADA_INVALIDA');
      });
      it('workspaces.definirPerfil: recurso-inexistente', async () => {
        falhou(await chamar('workspaces', 'definirPerfil', { workspaceId: WORKSPACE_DESCONHECIDO, perfil: null }), 'NAO_ENCONTRADO');
      });

      it('workspaces.fechar: sucesso', async () => {
        const id = await criar('Para fechar');
        await voltar();
        expect(await chamar('workspaces', 'fechar', { workspaceId: id })).toEqual({ ok: true, valor: null });
        expect((await lista()).workspaces.map((w) => w.id)).not.toContain(id);
        expect((await visao()).ativoId).toBe(projetoId);
        // Fechado não fecha de novo.
        falhou(await chamar('workspaces', 'fechar', { workspaceId: id }), 'NAO_ENCONTRADO');
      });
      it('workspaces.fechar: entrada-invalida', async () => {
        falhou(await chamar('workspaces', 'fechar', { workspaceId: 42 }), 'ENTRADA_INVALIDA');
        falhou(await chamar('workspaces', 'fechar', {}), 'ENTRADA_INVALIDA');
      });
      it('workspaces.fechar: campo-desconhecido', async () => {
        falhou(await chamar('workspaces', 'fechar', { workspaceId: 'geral', guardar: true }), 'ENTRADA_INVALIDA');
      });
      it('workspaces.fechar: recurso-inexistente', async () => {
        falhou(await chamar('workspaces', 'fechar', { workspaceId: WORKSPACE_DESCONHECIDO }), 'NAO_ENCONTRADO');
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
        falhou(await chamar('projetos', 'guardarInterface', { projetoId, larguraDaArvore: 159 }), 'ENTRADA_INVALIDA');
      });
      it('projetos.guardarInterface: campo-desconhecido', async () => {
        falhou(await chamar('projetos', 'guardarInterface', { projetoId, arvore: { editor: true, [SENTINELA]: true } }), 'ENTRADA_INVALIDA');
        falhou(await chamar('projetos', 'guardarInterface', { projetoId, cor: 'c1' }), 'ENTRADA_INVALIDA');
      });
      it('projetos.guardarInterface: projeto-inexistente', async () => {
        for (const resposta of await semProjeto('projetos', 'guardarInterface', (id) => ({ projetoId: id, visao: 'editor' }))) falhou(resposta, 'NAO_ENCONTRADO');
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

    // Fatia 04 (F-10): o estado git do projeto para a barra de status. Só os casos da matriz (D-158: os critérios CA-10.x e
    // CA-C.14, com repositórios de teste, ficam para a bateria do fim). A pasta do projeto fica na pasta temporária, fora de
    // repositório: o principal responde "sem git" (ou "git não encontrado", numa máquina sem git no PATH).
    describe('git.estado', () => {
      it('git.estado: sucesso', async () => {
        // `estado` nulo só antes da primeira leitura; depois, o que o principal leu, sem caminho nem texto do git.
        await expect
          .poll(async () => ((await chamar('git', 'estado', { projetoId })) as { valor?: { estado: { tipo: string } | null } }).valor?.estado?.tipo, { timeout: 10_000 })
          .toMatch(/^(sem-git|git-nao-encontrado)$/);
        semVazamento(await chamar('git', 'estado', { projetoId }));
      });
      it('git.estado: entrada-invalida', async () => {
        falhou(await chamar('git', 'estado', { projetoId: 42 }), 'ENTRADA_INVALIDA');
        falhou(await chamar('git', 'estado', {}), 'ENTRADA_INVALIDA');
      });
      it('git.estado: campo-desconhecido', async () => {
        // A interface não manda caminho nem argumento do git: campo a mais reprova a mensagem.
        const resposta = await chamar('git', 'estado', { projetoId, caminho: join(base, 'fora'), args: ['status'], [SENTINELA]: SENTINELA });
        falhou(resposta, 'ENTRADA_INVALIDA');
        semVazamento(resposta);
      });
      it('git.estado: projeto-inexistente', async () => {
        for (const resposta of await semProjeto('git', 'estado', (id) => ({ projetoId: id }))) falhou(resposta, 'NAO_ENCONTRADO');
      });
    });

    // D-258: branches e arquivos alterados do menu da branch. Fora de repositório, `detalhes` nulo; nunca caminho absoluto.
    describe('git.detalhes', () => {
      it('git.detalhes: sucesso', async () => {
        const resposta = await chamar('git', 'detalhes', { projetoId });
        expect((resposta as { ok: boolean }).ok).toBe(true);
        expect((resposta as { valor?: { detalhes: unknown } }).valor?.detalhes).toBeNull();
        semVazamento(resposta);
      });
      it('git.detalhes: entrada-invalida', async () => {
        falhou(await chamar('git', 'detalhes', { projetoId: 42 }), 'ENTRADA_INVALIDA');
        falhou(await chamar('git', 'detalhes', {}), 'ENTRADA_INVALIDA');
      });
      it('git.detalhes: campo-desconhecido', async () => {
        const resposta = await chamar('git', 'detalhes', { projetoId, args: ['push'], [SENTINELA]: SENTINELA });
        falhou(resposta, 'ENTRADA_INVALIDA');
        semVazamento(resposta);
      });
      it('git.detalhes: projeto-inexistente', async () => {
        for (const resposta of await semProjeto('git', 'detalhes', (id) => ({ projetoId: id }))) falhou(resposta, 'NAO_ENCONTRADO');
      });
    });

    // D-264: a conversa com o Kaiser. O projeto de teste não é pasta confiável: `enviar` responde ACESSO_NEGADO sem subir o
    // `claude` (nenhuma pergunta sai da máquina no teste). A interface manda só ids e o texto, nunca caminho nem argumento.
    describe('kaiser', () => {
      it('kaiser.enviar: sucesso', async () => {
        const resposta = await chamar('kaiser', 'enviar', { projetoId, conversaId: 'conversa-1', texto: 'oi' });
        falhou(resposta, 'ACESSO_NEGADO');
        semVazamento(resposta);
      });
      it('kaiser.enviar: entrada-invalida', async () => {
        falhou(await chamar('kaiser', 'enviar', { projetoId, conversaId: 'conversa-1', texto: '' }), 'ENTRADA_INVALIDA');
        falhou(await chamar('kaiser', 'enviar', { projetoId, conversaId: '../x', texto: 'oi' }), 'ENTRADA_INVALIDA');
        falhou(await chamar('kaiser', 'enviar', { projetoId, conversaId: 'c', texto: 'x'.repeat(8_001) }), 'ENTRADA_INVALIDA');
      });
      it('kaiser.enviar: campo-desconhecido', async () => {
        const resposta = await chamar('kaiser', 'enviar', { projetoId, conversaId: 'c', texto: 'oi', args: ['--dangerously-skip-permissions'], [SENTINELA]: SENTINELA });
        falhou(resposta, 'ENTRADA_INVALIDA');
        semVazamento(resposta);
      });
      it('kaiser.enviar: projeto-inexistente', async () => {
        for (const resposta of await semProjeto('kaiser', 'enviar', (id) => ({ projetoId: id, conversaId: 'c', texto: 'oi' }))) falhou(resposta, 'NAO_ENCONTRADO');
      });
      it('kaiser.parar: sucesso', async () => {
        const resposta = await chamar('kaiser', 'parar', { conversaId: 'conversa-sem-resposta' });
        expect(resposta.ok).toBe(true);
      });
      it('kaiser.parar: entrada-invalida', async () => {
        falhou(await chamar('kaiser', 'parar', { conversaId: '' }), 'ENTRADA_INVALIDA');
        falhou(await chamar('kaiser', 'parar', {}), 'ENTRADA_INVALIDA');
      });
      it('kaiser.parar: campo-desconhecido', async () => {
        falhou(await chamar('kaiser', 'parar', { conversaId: 'c', [SENTINELA]: SENTINELA }), 'ENTRADA_INVALIDA');
      });
    });

    // D-271: personas e skills do Claude Code. No artefato de teste a pasta global é uma pasta própria nos dados do Mimic; o
    // projeto de teste não é confiável, então gravar nele responde ACESSO_NEGADO. A interface manda nome, nunca caminho.
    describe('claude', () => {
      const alvo = { projetoId: null, tipo: 'agente', escopo: 'global', nome: 'persona-da-matriz' };
      it('claude.gravar: sucesso', async () => {
        expect(await chamar('claude', 'gravar', { ...alvo, texto: '---\nname: persona-da-matriz\n---\nOi' })).toEqual({ ok: true, valor: null });
        const naoConfiavel = await chamar('claude', 'gravar', { ...alvo, projetoId, escopo: 'projeto', texto: 'x' });
        falhou(naoConfiavel, 'ACESSO_NEGADO');
        semVazamento(naoConfiavel);
      });
      it('claude.gravar: entrada-invalida', async () => {
        for (const nome of ['../fora', 'Maiuscula', 'a\\b', '']) falhou(await chamar('claude', 'gravar', { ...alvo, nome, texto: 'x' }), 'ENTRADA_INVALIDA');
        falhou(await chamar('claude', 'gravar', { ...alvo, texto: '' }), 'ENTRADA_INVALIDA');
        falhou(await chamar('claude', 'gravar', { ...alvo, escopo: 'projeto', texto: 'x' }), 'ENTRADA_INVALIDA');
      });
      it('claude.gravar: campo-desconhecido', async () => {
        const resposta = await chamar('claude', 'gravar', { ...alvo, texto: 'x', caminho: 'C:\\Windows', [SENTINELA]: SENTINELA });
        falhou(resposta, 'ENTRADA_INVALIDA');
        semVazamento(resposta);
      });
      it('claude.gravar: projeto-inexistente', async () => {
        for (const resposta of await semProjeto('claude', 'gravar', (id) => ({ ...alvo, projetoId: id, escopo: 'projeto', texto: 'x' }))) falhou(resposta, 'NAO_ENCONTRADO');
      });
      it('claude.listar: sucesso', async () => {
        const resposta = await chamar('claude', 'listar', { projetoId, tipo: 'agente' });
        expect(resposta).toMatchObject({ ok: true, valor: { itens: expect.arrayContaining([{ escopo: 'global', nome: 'persona-da-matriz', texto: '---\nname: persona-da-matriz\n---\nOi' }]) } });
        semVazamento(resposta);
        expect(await chamar('claude', 'listar', { projetoId: null, tipo: 'skill' })).toEqual({ ok: true, valor: { itens: [] } });
      });
      it('claude.listar: entrada-invalida', async () => {
        falhou(await chamar('claude', 'listar', { projetoId, tipo: 'plugin' }), 'ENTRADA_INVALIDA');
        falhou(await chamar('claude', 'listar', { tipo: 'agente' }), 'ENTRADA_INVALIDA');
      });
      it('claude.listar: campo-desconhecido', async () => {
        falhou(await chamar('claude', 'listar', { projetoId, tipo: 'agente', [SENTINELA]: SENTINELA }), 'ENTRADA_INVALIDA');
      });
      it('claude.listar: projeto-inexistente', async () => {
        for (const resposta of await semProjeto('claude', 'listar', (id) => ({ projetoId: id, tipo: 'agente' }))) falhou(resposta, 'NAO_ENCONTRADO');
      });
      it('claude.apagar: sucesso', async () => {
        await chamar('claude', 'gravar', { ...alvo, nome: 'para-apagar', texto: 'x' });
        expect(await chamar('claude', 'apagar', { ...alvo, nome: 'para-apagar' })).toEqual({ ok: true, valor: null });
      });
      it('claude.apagar: entrada-invalida', async () => {
        falhou(await chamar('claude', 'apagar', { ...alvo, nome: '..' }), 'ENTRADA_INVALIDA');
        falhou(await chamar('claude', 'apagar', { ...alvo, escopo: 'projeto' }), 'ENTRADA_INVALIDA');
      });
      it('claude.apagar: campo-desconhecido', async () => {
        falhou(await chamar('claude', 'apagar', { ...alvo, [SENTINELA]: SENTINELA }), 'ENTRADA_INVALIDA');
      });
      it('claude.apagar: projeto-inexistente', async () => {
        for (const resposta of await semProjeto('claude', 'apagar', (id) => ({ ...alvo, projetoId: id, escopo: 'projeto' }))) falhou(resposta, 'NAO_ENCONTRADO');
      });
      it('claude.apagar: recurso-inexistente', async () => {
        const resposta = await chamar('claude', 'apagar', { ...alvo, nome: 'nunca-existiu' });
        falhou(resposta, 'NAO_ENCONTRADO');
        semVazamento(resposta);
      });
    });

    // D-277: contas de IA. No artefato de teste a conta do sistema é uma pasta vazia nos dados, nenhum pedido de uso sai para
    // a rede e o login de mentira termina na hora sem login (a conta fica "sem-login"). A interface manda só id, provedor e
    // apelido: nunca caminho, token nem comando.
    describe('contas', () => {
      let idCriado = '';
      it('contas.conectar: sucesso', async () => {
        const resposta = await chamar('contas', 'conectar', { provedor: 'claude', apelido: 'Conta da matriz' });
        expect(resposta).toMatchObject({ ok: true, valor: { id: expect.stringMatching(/^claude-\d+$/) } });
        idCriado = (resposta as { valor: { id: string } }).valor.id;
        semVazamento(resposta);
      });
      it('contas.conectar: entrada-invalida', async () => {
        falhou(await chamar('contas', 'conectar', { provedor: 'grok', apelido: 'x' }), 'ENTRADA_INVALIDA');
        falhou(await chamar('contas', 'conectar', { provedor: 'claude', apelido: '' }), 'ENTRADA_INVALIDA');
        falhou(await chamar('contas', 'conectar', { provedor: 'claude', apelido: 'x'.repeat(41) }), 'ENTRADA_INVALIDA');
      });
      it('contas.conectar: campo-desconhecido', async () => {
        const resposta = await chamar('contas', 'conectar', { provedor: 'codex', apelido: 'x', pasta: 'C:\\Windows', [SENTINELA]: SENTINELA });
        falhou(resposta, 'ENTRADA_INVALIDA');
        semVazamento(resposta);
      });
      it('contas.listar: sucesso', async () => {
        const resposta = await chamar('contas', 'listar', { forcar: true });
        expect(resposta).toMatchObject({ ok: true, valor: { contas: expect.arrayContaining([expect.objectContaining({ id: idCriado, apelido: 'Conta da matriz', estado: 'sem-login', padrao: false })]) } });
        semVazamento(resposta);
      });
      it('contas.listar: entrada-invalida', async () => {
        falhou(await chamar('contas', 'listar', {}), 'ENTRADA_INVALIDA');
        falhou(await chamar('contas', 'listar', { forcar: 'sim' }), 'ENTRADA_INVALIDA');
      });
      it('contas.listar: campo-desconhecido', async () => {
        falhou(await chamar('contas', 'listar', { forcar: false, [SENTINELA]: SENTINELA }), 'ENTRADA_INVALIDA');
      });
      it('contas.alterar: sucesso', async () => {
        expect(await chamar('contas', 'alterar', { id: idCriado, acao: 'renomear', apelido: 'Renomeada' })).toEqual({ ok: true, valor: null });
        expect(await chamar('contas', 'alterar', { id: idCriado, acao: 'ativar' })).toEqual({ ok: true, valor: null });
        expect(await chamar('contas', 'alterar', { id: idCriado, acao: 'remover' })).toEqual({ ok: true, valor: null });
        const depois = await chamar('contas', 'listar', { forcar: false });
        expect((depois as { valor: { contas: Array<{ id: string }> } }).valor.contas.some((c) => c.id === idCriado)).toBe(false);
      });
      it('contas.alterar: entrada-invalida', async () => {
        falhou(await chamar('contas', 'alterar', { id: '../fora', acao: 'ativar' }), 'ENTRADA_INVALIDA');
        falhou(await chamar('contas', 'alterar', { id: 'claude-1', acao: 'sair' }), 'ENTRADA_INVALIDA');
        falhou(await chamar('contas', 'alterar', { id: 'claude-1', acao: 'renomear' }), 'ENTRADA_INVALIDA');
      });
      it('contas.alterar: campo-desconhecido', async () => {
        const resposta = await chamar('contas', 'alterar', { id: 'claude-1', acao: 'ativar', [SENTINELA]: SENTINELA });
        falhou(resposta, 'ENTRADA_INVALIDA');
        semVazamento(resposta);
      });
      it('contas.alterar: recurso-inexistente', async () => {
        falhou(await chamar('contas', 'alterar', { id: 'nunca-existiu', acao: 'ativar' }), 'NAO_ENCONTRADO');
      });
    });

    // D-278: atualização automática. No artefato de teste ela fica desligada: nenhum `gh` roda e nada é baixado.
    describe('atualizacao', () => {
      it('atualizacao.estado: sucesso', async () => {
        expect(await chamar('atualizacao', 'estado', {})).toEqual({ ok: true, valor: { fase: 'desligada', atual: null, nova: null, tamanho: null, mensagem: null } });
      });
      it('atualizacao.estado: entrada-invalida', async () => {
        falhou(await chamar('atualizacao', 'estado', null), 'ENTRADA_INVALIDA');
      });
      it('atualizacao.estado: campo-desconhecido', async () => {
        falhou(await chamar('atualizacao', 'estado', { [SENTINELA]: SENTINELA }), 'ENTRADA_INVALIDA');
      });
      it('atualizacao.agir: sucesso', async () => {
        for (const acao of ['verificar', 'baixar', 'reiniciar']) expect(await chamar('atualizacao', 'agir', { acao })).toEqual({ ok: true, valor: null });
        expect(await chamar('atualizacao', 'estado', {})).toMatchObject({ ok: true, valor: { fase: 'desligada' } });
      });
      it('atualizacao.agir: entrada-invalida', async () => {
        falhou(await chamar('atualizacao', 'agir', { acao: 'instalar' }), 'ENTRADA_INVALIDA');
        falhou(await chamar('atualizacao', 'agir', {}), 'ENTRADA_INVALIDA');
      });
      it('atualizacao.agir: campo-desconhecido', async () => {
        const resposta = await chamar('atualizacao', 'agir', { acao: 'baixar', etiqueta: 'v9.9.9', [SENTINELA]: SENTINELA });
        falhou(resposta, 'ENTRADA_INVALIDA');
        semVazamento(resposta);
      });
    });

    // D-281, F-17: contas do GitHub por perfil. Com MIMIC_TESTE_GH=0 não há `gh`: a lista vem vazia com `sem-gh`, e nada roda.
    describe('github', () => {
      it('github.contas: sucesso', async () => {
        expect(await chamar('github', 'contas', {})).toEqual({ ok: true, valor: { gh: 'sem-gh', perfis: [], conectando: null, erro: null } });
        // A barra de status pede só a pasta padrão do `gh`.
        expect(await chamar('github', 'contas', { soPadrao: true })).toEqual({ ok: true, valor: { gh: 'sem-gh', perfis: [], conectando: null, erro: null } });
      });
      it('github.contas: entrada-invalida', async () => {
        falhou(await chamar('github', 'contas', null), 'ENTRADA_INVALIDA');
        falhou(await chamar('github', 'contas', { soPadrao: false }), 'ENTRADA_INVALIDA');
      });
      it('github.contas: campo-desconhecido', async () => {
        falhou(await chamar('github', 'contas', { [SENTINELA]: SENTINELA }), 'ENTRADA_INVALIDA');
      });
      it('github.agir: sucesso', async () => {
        expect(await chamar('github', 'agir', { acao: 'sair', perfil: null, login: 'alguem' })).toEqual({ ok: true, valor: null });
        expect(await chamar('github', 'contas', {})).toMatchObject({ ok: true, valor: { gh: 'sem-gh', erro: 'O GitHub CLI (gh) não está instalado.' } });
        expect(await chamar('github', 'agir', { acao: 'conectar', perfil: 'trabalho' })).toEqual({ ok: true, valor: null });
        expect(await chamar('github', 'agir', { acao: 'cancelar' })).toEqual({ ok: true, valor: null });
      });
      it('github.agir: entrada-invalida', async () => {
        // F-17: não há mais troca de conta.
        falhou(await chamar('github', 'agir', { acao: 'trocar', login: 'alguem' }), 'ENTRADA_INVALIDA');
        falhou(await chamar('github', 'agir', { acao: 'sair', perfil: null, login: '-x' }), 'ENTRADA_INVALIDA');
        falhou(await chamar('github', 'agir', { acao: 'sair', login: 'x' }), 'ENTRADA_INVALIDA');
        falhou(await chamar('github', 'agir', { acao: 'conectar', perfil: '' }), 'ENTRADA_INVALIDA');
        falhou(await chamar('github', 'agir', { acao: 'apagar', login: 'x' }), 'ENTRADA_INVALIDA');
      });
      it('github.agir: campo-desconhecido', async () => {
        const resposta = await chamar('github', 'agir', { acao: 'conectar', perfil: null, [SENTINELA]: SENTINELA });
        falhou(resposta, 'ENTRADA_INVALIDA');
        semVazamento(resposta);
      });
    });

    // F-18 (D-316): o sino. Com MIMIC_TESTE_GH=0 a conta do "Geral" fica com o erro `sem-gh`; o aviso de versão entra pelo
    // gancho do artefato de teste (a atualização é desligada nele). A interface manda só ids.
    describe('notificacoes', () => {
      type Ganchos = { mimicTeste: { avisarVersao(versao: string): void; consultarAvisosAgora(): Promise<void> } };
      const avisoDeVersao = async (versao: string): Promise<string> => {
        await mimic.app.evaluate((_electron, v) => (globalThis as unknown as Ganchos).mimicTeste.avisarVersao(v), versao);
        await vi.waitFor(async () => {
          const estado = (await chamar('notificacoes', 'estado', {})) as { valor: { grupos: Array<{ avisos: Array<{ versao: string | null }> }> } };
          expect(estado.valor.grupos.flatMap((g) => g.avisos).some((a) => a.versao === versao)).toBe(true);
        });
        const estado = (await chamar('notificacoes', 'estado', {})) as { valor: { grupos: Array<{ avisos: Array<{ id: string; versao: string | null }> }> } };
        return estado.valor.grupos.flatMap((g) => g.avisos).find((a) => a.versao === versao)!.id;
      };

      it('notificacoes.estado: sucesso', async () => {
        await mimic.app.evaluate(() => (globalThis as unknown as Ganchos).mimicTeste.consultarAvisosAgora());
        const resposta = await chamar('notificacoes', 'estado', {});
        expect(resposta).toMatchObject({ ok: true, valor: { naoLidos: expect.any(Number), buscando: expect.any(Boolean), linhasDeBase: [], grupos: expect.any(Array) } });
        expect((resposta as { valor: { erros: Array<{ codigo: string }> } }).valor.erros.map((e) => e.codigo)).toEqual(['sem-gh']);
        semVazamento(resposta);
      });
      it('notificacoes.estado: entrada-invalida', async () => {
        falhou(await chamar('notificacoes', 'estado', null), 'ENTRADA_INVALIDA');
      });
      it('notificacoes.estado: campo-desconhecido', async () => {
        falhou(await chamar('notificacoes', 'estado', { [SENTINELA]: SENTINELA }), 'ENTRADA_INVALIDA');
      });

      it('notificacoes.marcarLido: sucesso', async () => {
        const id = await avisoDeVersao('9.9.1');
        expect(await chamar('notificacoes', 'marcarLido', { avisoId: id })).toEqual({ ok: true, valor: null });
        const estado = (await chamar('notificacoes', 'estado', {})) as { valor: { grupos: Array<{ avisos: Array<{ id: string; lido: boolean }> }> } };
        expect(estado.valor.grupos.flatMap((g) => g.avisos).find((a) => a.id === id)?.lido).toBe(true);
      });
      it('notificacoes.marcarLido: entrada-invalida', async () => {
        falhou(await chamar('notificacoes', 'marcarLido', { avisoId: '../x' }), 'ENTRADA_INVALIDA');
        falhou(await chamar('notificacoes', 'marcarLido', { avisoId: 'a'.repeat(65) }), 'ENTRADA_INVALIDA');
        falhou(await chamar('notificacoes', 'marcarLido', {}), 'ENTRADA_INVALIDA');
      });
      it('notificacoes.marcarLido: campo-desconhecido', async () => {
        const resposta = await chamar('notificacoes', 'marcarLido', { avisoId: 'abc', [SENTINELA]: SENTINELA });
        falhou(resposta, 'ENTRADA_INVALIDA');
        semVazamento(resposta);
      });
      it('notificacoes.marcarLido: recurso-inexistente', async () => {
        const resposta = await chamar('notificacoes', 'marcarLido', { avisoId: SENTINELA });
        falhou(resposta, 'NAO_ENCONTRADO');
        semVazamento(resposta);
      });

      it('notificacoes.marcarTodos: sucesso', async () => {
        await avisoDeVersao('9.9.2');
        expect(await chamar('notificacoes', 'marcarTodos', {})).toEqual({ ok: true, valor: null });
        expect(await chamar('notificacoes', 'estado', {})).toMatchObject({ ok: true, valor: { naoLidos: 0 } });
      });
      it('notificacoes.marcarTodos: entrada-invalida', async () => {
        falhou(await chamar('notificacoes', 'marcarTodos', 42), 'ENTRADA_INVALIDA');
      });
      it('notificacoes.marcarTodos: campo-desconhecido', async () => {
        falhou(await chamar('notificacoes', 'marcarTodos', { [SENTINELA]: SENTINELA }), 'ENTRADA_INVALIDA');
      });

      it('notificacoes.terminalVisivel: sucesso', async () => {
        expect(await chamar('notificacoes', 'terminalVisivel', { terminalId: null })).toEqual({ ok: true, valor: null });
        await comTerminal(async (terminalId) => {
          expect(await chamar('notificacoes', 'terminalVisivel', { terminalId })).toEqual({ ok: true, valor: null });
        });
      });
      it('notificacoes.terminalVisivel: entrada-invalida', async () => {
        falhou(await chamar('notificacoes', 'terminalVisivel', { terminalId: '' }), 'ENTRADA_INVALIDA');
        falhou(await chamar('notificacoes', 'terminalVisivel', {}), 'ENTRADA_INVALIDA');
      });
      it('notificacoes.terminalVisivel: campo-desconhecido', async () => {
        falhou(await chamar('notificacoes', 'terminalVisivel', { terminalId: null, [SENTINELA]: SENTINELA }), 'ENTRADA_INVALIDA');
      });
      it('notificacoes.terminalVisivel: recurso-inexistente', async () => {
        const resposta = await chamar('notificacoes', 'terminalVisivel', { terminalId: SENTINELA });
        falhou(resposta, 'NAO_ENCONTRADO');
        semVazamento(resposta);
      });

      it('notificacoes.abrir: sucesso', async () => {
        const id = await avisoDeVersao('9.9.3');
        expect(await chamar('notificacoes', 'abrir', { avisoId: id })).toEqual({ ok: true, valor: { tipo: 'configuracoes' } });
      });
      it('notificacoes.abrir: entrada-invalida', async () => {
        falhou(await chamar('notificacoes', 'abrir', { avisoId: 'C:\\x' }), 'ENTRADA_INVALIDA');
        falhou(await chamar('notificacoes', 'abrir', { avisoId: 7 }), 'ENTRADA_INVALIDA');
      });
      it('notificacoes.abrir: campo-desconhecido', async () => {
        falhou(await chamar('notificacoes', 'abrir', { avisoId: 'abc', url: SENTINELA }), 'ENTRADA_INVALIDA');
      });
      it('notificacoes.abrir: recurso-inexistente', async () => {
        const resposta = await chamar('notificacoes', 'abrir', { avisoId: SENTINELA });
        expect(resposta).toEqual({ ok: true, valor: { tipo: 'nao-encontrado' } });
        semVazamento(resposta);
      });
    });

    // Fatia 11 (F-16): painel de contexto. Só os casos da matriz (D-158: os critérios CA-16.x, com o servidor de teste do
    // ClickUp e o substituto do `gh`, ficam para a bateria do fim). No artefato de teste nenhum pedido sai para a rede e o
    // `gh` de verdade não roda (D-207). A interface manda só o id do projeto e o texto colado: nunca caminho, endereço,
    // branch nem argumento do `gh`.
    describe('contexto', () => {
      it('contexto.estado: sucesso', async () => {
        const resposta = await chamar('contexto', 'estado', { projetoId });
        expect(resposta.ok).toBe(true);
        semVazamento(resposta);
      });
      it('contexto.estado: entrada-invalida', async () => {
        falhou(await chamar('contexto', 'estado', { projetoId: 42 }), 'ENTRADA_INVALIDA');
      });
      it('contexto.estado: campo-desconhecido', async () => {
        const resposta = await chamar('contexto', 'estado', { projetoId, branch: 'main', [SENTINELA]: SENTINELA });
        falhou(resposta, 'ENTRADA_INVALIDA');
        semVazamento(resposta);
      });
      it('contexto.estado: projeto-inexistente', async () => {
        for (const resposta of await semProjeto('contexto', 'estado', (id) => ({ projetoId: id }))) falhou(resposta, 'NAO_ENCONTRADO');
      });

      it('contexto.atualizar: sucesso', async () => {
        expect(await chamar('contexto', 'atualizar', { projetoId, forcar: true })).toEqual({ ok: true, valor: null });
      });
      it('contexto.atualizar: entrada-invalida', async () => {
        falhou(await chamar('contexto', 'atualizar', { projetoId, forcar: 'sim' }), 'ENTRADA_INVALIDA');
        falhou(await chamar('contexto', 'atualizar', { projetoId }), 'ENTRADA_INVALIDA');
      });
      it('contexto.atualizar: campo-desconhecido', async () => {
        falhou(await chamar('contexto', 'atualizar', { projetoId, forcar: true, url: 'https://exemplo.invalid/' }), 'ENTRADA_INVALIDA');
      });
      it('contexto.atualizar: projeto-inexistente', async () => {
        for (const resposta of await semProjeto('contexto', 'atualizar', (id) => ({ projetoId: id, forcar: false }))) falhou(resposta, 'NAO_ENCONTRADO');
      });

      it('contexto.vincular: sucesso', async () => {
        // A pasta do projeto de teste não é repositório: não há branch a que vincular, e o endereço de outro host é recusado.
        expect(await chamar('contexto', 'vincular', { projetoId, colado: '86ajvrv2w' })).toEqual({ ok: true, valor: { aceito: false } });
        expect(await chamar('contexto', 'vincular', { projetoId, colado: 'https://app.clickup.com.outro.com/t/86ajvrv2w' })).toEqual({ ok: true, valor: { aceito: false } });
      });
      it('contexto.vincular: entrada-invalida', async () => {
        falhou(await chamar('contexto', 'vincular', { projetoId, colado: '' }), 'ENTRADA_INVALIDA');
        falhou(await chamar('contexto', 'vincular', { projetoId, colado: 'x'.repeat(501) }), 'ENTRADA_INVALIDA');
      });
      it('contexto.vincular: campo-desconhecido', async () => {
        falhou(await chamar('contexto', 'vincular', { projetoId, colado: '86ajvrv2w', branch: 'main' }), 'ENTRADA_INVALIDA');
      });
      it('contexto.vincular: projeto-inexistente', async () => {
        for (const resposta of await semProjeto('contexto', 'vincular', (id) => ({ projetoId: id, colado: '86ajvrv2w' }))) falhou(resposta, 'NAO_ENCONTRADO');
      });

      it('contexto.desvincular: sucesso', async () => {
        expect(await chamar('contexto', 'desvincular', { projetoId })).toEqual({ ok: true, valor: null });
      });
      it('contexto.desvincular: entrada-invalida', async () => {
        falhou(await chamar('contexto', 'desvincular', {}), 'ENTRADA_INVALIDA');
      });
      it('contexto.desvincular: campo-desconhecido', async () => {
        falhou(await chamar('contexto', 'desvincular', { projetoId, branch: 'main' }), 'ENTRADA_INVALIDA');
      });
      it('contexto.desvincular: projeto-inexistente', async () => {
        for (const resposta of await semProjeto('contexto', 'desvincular', (id) => ({ projetoId: id }))) falhou(resposta, 'NAO_ENCONTRADO');
      });

      it('contexto.definirModelo: sucesso', async () => {
        expect(await chamar('contexto', 'definirModelo', { projetoId, modelo: 'nenhum' })).toEqual({ ok: true, valor: null });
        expect(await chamar('contexto', 'definirModelo', { projetoId, modelo: 'tipo-identificador' })).toEqual({ ok: true, valor: null });
      });
      it('contexto.definirModelo: entrada-invalida', async () => {
        // Modelo é de lista fechada: expressão regular livre não entra (D-090).
        falhou(await chamar('contexto', 'definirModelo', { projetoId, modelo: '^(a+)+$' }), 'ENTRADA_INVALIDA');
      });
      it('contexto.definirModelo: campo-desconhecido', async () => {
        falhou(await chamar('contexto', 'definirModelo', { projetoId, modelo: 'nenhum', regex: '.*' }), 'ENTRADA_INVALIDA');
      });
      it('contexto.definirModelo: projeto-inexistente', async () => {
        for (const resposta of await semProjeto('contexto', 'definirModelo', (id) => ({ projetoId: id, modelo: 'nenhum' }))) falhou(resposta, 'NAO_ENCONTRADO');
      });

      it('contexto.abrirFora: sucesso', async () => {
        // Sem task e sem PR não há endereço a montar: nada abre.
        expect(await chamar('contexto', 'abrirFora', { projetoId, destino: 'clickup' })).toEqual({ ok: true, valor: { aberto: false } });
        expect(await chamar('contexto', 'abrirFora', { projetoId, destino: 'github' })).toEqual({ ok: true, valor: { aberto: false } });
      });
      it('contexto.abrirFora: entrada-invalida', async () => {
        falhou(await chamar('contexto', 'abrirFora', { projetoId, destino: 'https://exemplo.invalid/' }), 'ENTRADA_INVALIDA');
      });
      it('contexto.abrirFora: campo-desconhecido', async () => {
        // A interface nunca manda o endereço: campo a mais reprova a mensagem.
        falhou(await chamar('contexto', 'abrirFora', { projetoId, destino: 'github', url: 'https://exemplo.invalid/' }), 'ENTRADA_INVALIDA');
      });
      it('contexto.abrirFora: projeto-inexistente', async () => {
        for (const resposta of await semProjeto('contexto', 'abrirFora', (id) => ({ projetoId: id, destino: 'clickup' }))) falhou(resposta, 'NAO_ENCONTRADO');
      });
    });

    // C14 parte A (F-15): inteligência de linguagem. Só os casos da matriz (D-158: os critérios CA-15.x ficam para a bateria
    // do fim). A interface manda o id do projeto e a mensagem do protocolo; o endereço é `mimic-doc://`, nunca caminho.
    describe('linguagem', () => {
      const mensagem = (corpo: object): string => JSON.stringify({ jsonrpc: '2.0', ...corpo });
      const iniciar = () => chamar('linguagem', 'enviar', { projetoId, mensagem: mensagem({ id: 1, method: 'initialize', params: { capabilities: {} } }) });

      it('linguagem.enviar: sucesso', async () => {
        expect(await iniciar()).toEqual({ ok: true, valor: null });
        expect(await chamar('linguagem', 'enviar', { projetoId, mensagem: mensagem({ method: 'initialized', params: {} }) })).toEqual({ ok: true, valor: null });
      });
      it('linguagem.enviar: entrada-invalida', async () => {
        falhou(await chamar('linguagem', 'enviar', { projetoId, mensagem: '{ não é json' }), 'ENTRADA_INVALIDA');
        // Método fora da lista fechada (R-15.15).
        falhou(await chamar('linguagem', 'enviar', { projetoId, mensagem: mensagem({ id: 2, method: 'workspace/executeCommand', params: {} }) }), 'ENTRADA_INVALIDA');
      });
      it('linguagem.enviar: campo-desconhecido', async () => {
        falhou(await chamar('linguagem', 'enviar', { projetoId, mensagem: mensagem({ method: 'initialized' }), caminho: join(base, 'fora') }), 'ENTRADA_INVALIDA');
      });
      it('linguagem.enviar: projeto-inexistente', async () => {
        for (const resposta of await semProjeto('linguagem', 'enviar', (id) => ({ projetoId: id, mensagem: mensagem({ id: 1, method: 'initialize', params: {} }) }))) falhou(resposta, 'NAO_ENCONTRADO');
      });
      it('linguagem.enviar: fora-do-projeto', async () => {
        await iniciar();
        const abrir = (uri: string) => mensagem({ method: 'textDocument/didOpen', params: { textDocument: { uri, languageId: 'css', version: 0, text: 'a {}' } } });
        const outro = await chamar('linguagem', 'enviar', { projetoId, mensagem: abrir('mimic-doc://outro-projeto/pasta/a.css') });
        falhou(outro, 'FORA_DO_PROJETO');
        semVazamento(outro);
        // Caminho absoluto não é endereço do canal: nunca chega a virar `file://`.
        falhou(await chamar('linguagem', 'enviar', { projetoId, mensagem: abrir(`file:///${join(base, 'fora.css').replaceAll('\\', '/')}`) }), 'ENTRADA_INVALIDA');
      });

      it('linguagem.estado: sucesso', async () => {
        const resposta = await chamar('linguagem', 'estado', { projetoId });
        expect(resposta).toMatchObject({ ok: true, valor: { projetoId, restrito: true, servidores: [expect.objectContaining({ id: 'web' })] } });
        semVazamento(resposta);
      });
      it('linguagem.estado: entrada-invalida', async () => {
        falhou(await chamar('linguagem', 'estado', { projetoId: 42 }), 'ENTRADA_INVALIDA');
      });
      it('linguagem.estado: campo-desconhecido', async () => {
        falhou(await chamar('linguagem', 'estado', { projetoId, servidor: 'web' }), 'ENTRADA_INVALIDA');
      });
      it('linguagem.estado: projeto-inexistente', async () => {
        for (const resposta of await semProjeto('linguagem', 'estado', (id) => ({ projetoId: id }))) falhou(resposta, 'NAO_ENCONTRADO');
      });

      it('linguagem.reiniciar: sucesso', async () => {
        expect(await chamar('linguagem', 'reiniciar', { projetoId, servidor: 'web' })).toEqual({ ok: true, valor: null });
      });
      it('linguagem.reiniciar: entrada-invalida', async () => {
        falhou(await chamar('linguagem', 'reiniciar', { projetoId, servidor: '' }), 'ENTRADA_INVALIDA');
      });
      it('linguagem.reiniciar: campo-desconhecido', async () => {
        // A linha de comando é do inventário: a interface não manda executável nem argumento.
        falhou(await chamar('linguagem', 'reiniciar', { projetoId, servidor: 'web', executavel: 'node.exe' }), 'ENTRADA_INVALIDA');
      });
      it('linguagem.reiniciar: projeto-inexistente', async () => {
        for (const resposta of await semProjeto('linguagem', 'reiniciar', (id) => ({ projetoId: id, servidor: 'web' }))) falhou(resposta, 'NAO_ENCONTRADO');
      });
      it('linguagem.reiniciar: recurso-inexistente', async () => {
        falhou(await chamar('linguagem', 'reiniciar', { projetoId, servidor: 'servidor-que-nao-existe' }), 'NAO_ENCONTRADO');
      });
    });

    describe('clickup', () => {
      const CANARIO = 'pk_1234567_CANARIODOTOKENCANARIODOTOKEN0001';
      it('clickup.estado: sucesso', async () => {
        expect(await chamar('clickup', 'estado', {})).toEqual({ ok: true, valor: { temToken: false, conta: null, recusado: false } });
      });
      it('clickup.estado: entrada-invalida', async () => {
        falhou(await chamar('clickup', 'estado', 'x'), 'ENTRADA_INVALIDA');
      });
      it('clickup.estado: campo-desconhecido', async () => {
        falhou(await chamar('clickup', 'estado', { token: true }), 'ENTRADA_INVALIDA');
      });

      it('clickup.guardarToken: sucesso', async () => {
        // Formato errado: recusado antes de qualquer pedido. Formato certo: no artefato de teste não há rede (D-207), então a
        // validação responde "sem conexão" e nada é guardado. Em nenhum dos dois o token volta.
        const errado = await chamar('clickup', 'guardarToken', { token: `${CANARIO}!` });
        expect(errado).toEqual({ ok: true, valor: { resultado: 'formato', conta: null, esperaS: null } });
        const certo = await chamar('clickup', 'guardarToken', { token: ` ${CANARIO} ` });
        expect(certo).toEqual({ ok: true, valor: { resultado: 'sem-conexao', conta: null, esperaS: null } });
        semVazamento(certo, CANARIO);
        expect(readFileSync(join(mimic.pastaDados, 'logs', 'mimic.log'), 'utf8')).not.toContain(CANARIO);
        expect(await chamar('clickup', 'estado', {})).toMatchObject({ ok: true, valor: { temToken: false } });
      });
      it('clickup.guardarToken: entrada-invalida', async () => {
        const resposta = await chamar('clickup', 'guardarToken', { token: 'x'.repeat(201) });
        falhou(resposta, 'ENTRADA_INVALIDA');
        falhou(await chamar('clickup', 'guardarToken', { token: '' }), 'ENTRADA_INVALIDA');
      });
      it('clickup.guardarToken: campo-desconhecido', async () => {
        const resposta = await chamar('clickup', 'guardarToken', { token: CANARIO, destino: 'https://exemplo.invalid/' });
        falhou(resposta, 'ENTRADA_INVALIDA');
        semVazamento(resposta, CANARIO);
      });

      it('clickup.removerToken: sucesso', async () => {
        expect(await chamar('clickup', 'removerToken', {})).toEqual({ ok: true, valor: { removido: true } });
        expect(existsSync(join(mimic.pastaDados, 'segredos', 'clickup.bin'))).toBe(false);
      });
      it('clickup.removerToken: entrada-invalida', async () => {
        falhou(await chamar('clickup', 'removerToken', 7), 'ENTRADA_INVALIDA');
      });
      it('clickup.removerToken: campo-desconhecido', async () => {
        falhou(await chamar('clickup', 'removerToken', { tudo: true }), 'ENTRADA_INVALIDA');
      });
    });

    // Fatia 05 (F-05): as abas de terminal do projeto. Só os casos da matriz (D-158: os critérios CA-05.x ficam para a
    // bateria do fim). A interface manda só o id do projeto ou do terminal (R-05.15): shell, argumentos, pasta e ambiente
    // nunca vêm dela, e campo a mais reprova a mensagem.
    describe('terminais', () => {
      type Aba = { id: string; numero: number; estado: string; emExecucao: boolean; codigoSaida: number | null; porQueda: boolean; motivo: string | null };
      const abas = async (): Promise<Aba[]> => ((await chamar('terminais', 'listar', { projetoId })) as { valor: Aba[] }).valor;
      const abaDe = async (terminalId: string): Promise<Aba | undefined> => (await abas()).find((a) => a.id === terminalId);
      const criar = async (): Promise<string> => {
        const criado = await chamar('terminais', 'criar', { projetoId });
        expect(criado).toMatchObject({ ok: true, valor: { terminalId: expect.any(String) } });
        return (criado as { valor: { terminalId: string } }).valor.terminalId;
      };
      const fechar = (terminalId: string) => chamar('terminais', 'fechar', { terminalId });

      it('terminais.criar: sucesso', async () => {
        const id = await criar();
        try {
          // A aba existe já na resposta (em `iniciando`), e o shell sobe sem a interface ter mandado nada além do projeto.
          expect((await abas()).map((a) => a.id)).toContain(id);
          await expect.poll(async () => (await abaDe(id))?.estado, { timeout: 30_000 }).toBe('vivo');
          semVazamento(await chamar('terminais', 'listar', { projetoId }));
        } finally {
          await fechar(id);
        }
      });
      it('terminais.criar: entrada-invalida', async () => {
        falhou(await chamar('terminais', 'criar', { projetoId: 42 }), 'ENTRADA_INVALIDA');
        falhou(await chamar('terminais', 'criar', {}), 'ENTRADA_INVALIDA');
      });
      it('terminais.criar: campo-desconhecido', async () => {
        const antes = (await abas()).length;
        const resposta = await chamar('terminais', 'criar', { projetoId, shell: 'cmd.exe', args: ['/c', SENTINELA], pasta: join(base, 'fora'), env: { [SENTINELA]: SENTINELA } });
        falhou(resposta, 'ENTRADA_INVALIDA');
        semVazamento(resposta);
        expect(await abas()).toHaveLength(antes);
      });
      it('terminais.criar: projeto-inexistente', async () => {
        for (const resposta of await semProjeto('terminais', 'criar', (id) => ({ projetoId: id }))) falhou(resposta, 'NAO_ENCONTRADO');
      });

      it('terminais.listar: sucesso', async () => {
        const id = await criar();
        try {
          const aba = await abaDe(id);
          expect(aba).toMatchObject({ id, numero: expect.any(Number), emExecucao: false, codigoSaida: null, porQueda: false, motivo: null });
          expect(['iniciando', 'vivo']).toContain(aba?.estado);
        } finally {
          await fechar(id);
        }
      });
      it('terminais.listar: entrada-invalida', async () => {
        falhou(await chamar('terminais', 'listar', 42), 'ENTRADA_INVALIDA');
        falhou(await chamar('terminais', 'listar', {}), 'ENTRADA_INVALIDA');
      });
      it('terminais.listar: campo-desconhecido', async () => {
        falhou(await chamar('terminais', 'listar', { projetoId, [SENTINELA]: SENTINELA }), 'ENTRADA_INVALIDA');
      });
      it('terminais.listar: projeto-inexistente', async () => {
        for (const resposta of await semProjeto('terminais', 'listar', (id) => ({ projetoId: id }))) falhou(resposta, 'NAO_ENCONTRADO');
      });

      it('terminais.fechar: sucesso', async () => {
        const id = await criar();
        expect(await fechar(id)).toEqual({ ok: true, valor: null });
        // A aba sai da lista na hora; o shell encerra em segundo plano.
        expect((await abas()).map((a) => a.id)).not.toContain(id);
      });
      it('terminais.fechar: entrada-invalida', async () => {
        falhou(await chamar('terminais', 'fechar', { terminalId: 3 }), 'ENTRADA_INVALIDA');
      });
      it('terminais.fechar: campo-desconhecido', async () => {
        falhou(await chamar('terminais', 'fechar', { terminalId: 'a', forcar: true }), 'ENTRADA_INVALIDA');
      });
      it('terminais.fechar: recurso-inexistente', async () => {
        const resposta = await fechar(SENTINELA);
        falhou(resposta, 'NAO_ENCONTRADO');
        semVazamento(resposta);
      });

      it('terminais.reiniciar: sucesso', async () => {
        const id = await criar();
        let novo = '';
        try {
          await expect.poll(async () => (await abaDe(id))?.estado, { timeout: 30_000 }).toBe('vivo');
          const numero = (await abaDe(id))?.numero;
          // O terminal vivo não é reiniciado: só o encerrado ou o que falhou.
          falhou(await chamar('terminais', 'reiniciar', { terminalId: id }), 'ENTRADA_INVALIDA');
          // Encerrado pelo canal de teste (a aba fica, em `encerrado`), o reinício abre um shell novo no mesmo lugar e número.
          expect(await chamar('teste', 'encerrarTerminal', { terminalId: id })).toEqual({ ok: true, valor: null });
          await expect.poll(async () => (await abaDe(id))?.estado, { timeout: 30_000 }).toBe('encerrado');
          const posicao = (await abas()).findIndex((a) => a.id === id);
          const reiniciado = await chamar('terminais', 'reiniciar', { terminalId: id });
          expect(reiniciado).toMatchObject({ ok: true, valor: { terminalId: expect.any(String) } });
          novo = (reiniciado as { valor: { terminalId: string } }).valor.terminalId;
          expect(novo).not.toBe(id);
          const depois = await abas();
          expect(depois.map((a) => a.id)).not.toContain(id);
          expect(depois.findIndex((a) => a.id === novo)).toBe(posicao);
          expect(depois.find((a) => a.id === novo)?.numero).toBe(numero);
        } finally {
          await fechar(novo || id);
        }
      });
      it('terminais.reiniciar: entrada-invalida', async () => {
        falhou(await chamar('terminais', 'reiniciar', { terminalId: 3 }), 'ENTRADA_INVALIDA');
      });
      it('terminais.reiniciar: campo-desconhecido', async () => {
        falhou(await chamar('terminais', 'reiniciar', { terminalId: 'a', args: [SENTINELA] }), 'ENTRADA_INVALIDA');
      });
      it('terminais.reiniciar: recurso-inexistente', async () => {
        const resposta = await chamar('terminais', 'reiniciar', { terminalId: SENTINELA });
        falhou(resposta, 'NAO_ENCONTRADO');
        semVazamento(resposta);
      });

      it('terminais.ativar: sucesso', async () => {
        const id = await criar();
        try {
          expect(await chamar('terminais', 'ativar', { terminalId: id })).toEqual({ ok: true, valor: null });
        } finally {
          await fechar(id);
        }
      });
      it('terminais.ativar: entrada-invalida', async () => {
        falhou(await chamar('terminais', 'ativar', { terminalId: 3 }), 'ENTRADA_INVALIDA');
      });
      it('terminais.ativar: campo-desconhecido', async () => {
        falhou(await chamar('terminais', 'ativar', { terminalId: 'a', numero: 2 }), 'ENTRADA_INVALIDA');
      });
      it('terminais.ativar: recurso-inexistente', async () => {
        const resposta = await chamar('terminais', 'ativar', { terminalId: SENTINELA });
        falhou(resposta, 'NAO_ENCONTRADO');
        semVazamento(resposta);
      });

      // F-19 (R-19.6, R-19.7). Uma aba com a faixa "sessão a retomar" sem reabrir o Mimic: o substituto do Claude grava a sessão
      // na pasta pessoal temporária, o shell é encerrado (a sessão fica, R-19.4) e o "Tentar de novo" leva a sessão e a faixa.
      type AbaComFaixa = Aba & { faixa: string | null; ativa: boolean };
      const comSessaoARetomar = async (): Promise<{ terminalId: string; numero: number; sessao: string }> => {
        const antes = chamadasDoClaude(mimic.pastaPessoal).length;
        const criado = await chamar('teste', 'criarTerminal', { args: ['-NoLogo', '-NoProfile', '-NoExit', '-Command', 'claude'] });
        expect(criado.ok).toBe(true);
        const id = (criado as { valor: { id: string } }).valor.id;
        let sessao = '';
        await expect
          .poll(() => {
            const chamada = chamadasDoClaude(mimic.pastaPessoal)[antes];
            sessao = (chamada && sessoesDoClaude(mimic.pastaPessoal).find((s) => s.pid === chamada.pid)?.sessionId) ?? '';
            return sessao;
          }, { timeout: 30_000 })
          .not.toBe('');
        // A sessão chega à aba numa das verificações seguintes; o encerramento não a limpa.
        await expect
          .poll(() => mimic.app.evaluate((_electron, terminal) => (globalThis as unknown as { mimicTeste: { sessaoDoClaude(id: string): string | null } }).mimicTeste.sessaoDoClaude(terminal), id), { timeout: 15_000 })
          .toBe(sessao);
        expect(await chamar('teste', 'encerrarTerminal', { terminalId: id })).toEqual({ ok: true, valor: null });
        await expect.poll(async () => (await abaDe(id))?.estado, { timeout: 30_000 }).toBe('encerrado');
        const reiniciado = await chamar('terminais', 'reiniciar', { terminalId: id });
        expect(reiniciado.ok).toBe(true);
        const terminalId = (reiniciado as { valor: { terminalId: string } }).valor.terminalId;
        await expect.poll(async () => ((await abaDe(terminalId)) as AbaComFaixa | undefined)?.faixa, { timeout: 10_000 }).toBe('sessao-a-retomar');
        return { terminalId, numero: (await abaDe(terminalId))!.numero, sessao };
      };

      it('terminais.retomar: sucesso', async () => {
        const { terminalId, numero, sessao } = await comSessaoARetomar();
        let novo = '';
        try {
          const retomado = await chamar('terminais', 'retomar', { terminalId });
          expect(retomado).toMatchObject({ ok: true, valor: { terminalId: expect.any(String) } });
          novo = (retomado as { valor: { terminalId: string } }).valor.terminalId;
          semVazamento(retomado, sessao);
          const depois = (await abas()) as AbaComFaixa[];
          expect(depois.map((a) => a.id)).not.toContain(terminalId);
          expect(depois.find((a) => a.id === novo)).toMatchObject({ numero, faixa: null });
          // O shell novo nasce com o comando que retoma: o substituto recebe `--resume <a sessão>`, uma vez.
          await expect.poll(() => chamadasDoClaude(mimic.pastaPessoal).filter((c) => c.args.join(' ') === `--resume ${sessao}`).length, { timeout: 30_000 }).toBe(1);
          // Cada sessão retoma uma vez por partida: a aba nova não tem mais faixa, e pedir de novo não abre outro shell.
          falhou(await chamar('terminais', 'retomar', { terminalId: novo }), 'ENTRADA_INVALIDA');
        } finally {
          await fechar(novo || terminalId);
        }
      });
      it('terminais.retomar: entrada-invalida', async () => {
        falhou(await chamar('terminais', 'retomar', { terminalId: 3 }), 'ENTRADA_INVALIDA');
      });
      it('terminais.retomar: campo-desconhecido', async () => {
        falhou(await chamar('terminais', 'retomar', { terminalId: 'a', sessao: SENTINELA }), 'ENTRADA_INVALIDA');
      });
      it('terminais.retomar: recurso-inexistente', async () => {
        const resposta = await chamar('terminais', 'retomar', { terminalId: SENTINELA });
        falhou(resposta, 'NAO_ENCONTRADO');
        semVazamento(resposta);
      });

      it('terminais.dispensarFaixa: sucesso', async () => {
        const { terminalId } = await comSessaoARetomar();
        try {
          expect(await chamar('terminais', 'dispensarFaixa', { terminalId })).toEqual({ ok: true, valor: null });
          expect(((await abaDe(terminalId)) as AbaComFaixa | undefined)?.faixa).toBeNull();
        } finally {
          await fechar(terminalId);
        }
      });
      it('terminais.dispensarFaixa: entrada-invalida', async () => {
        falhou(await chamar('terminais', 'dispensarFaixa', { terminalId: 3 }), 'ENTRADA_INVALIDA');
      });
      it('terminais.dispensarFaixa: campo-desconhecido', async () => {
        falhou(await chamar('terminais', 'dispensarFaixa', { terminalId: 'a', faixa: 'rodava' }), 'ENTRADA_INVALIDA');
      });
      it('terminais.dispensarFaixa: recurso-inexistente', async () => {
        const resposta = await chamar('terminais', 'dispensarFaixa', { terminalId: SENTINELA });
        falhou(resposta, 'NAO_ENCONTRADO');
        semVazamento(resposta);
      });
    });

    // Plano 04, tarefa 5 (fatia 03): os canais da árvore, sobre o mesmo `PROJETO` (ok.txt, a junção `atalho` para fora e `grande`,
    // com 2.001 arquivos). A interface manda só ids e relativo (D-050); copiar e Explorer respondem `null`, e o que o Sistema de
    // teste registra (`sistemaChamadas`) é o que o principal entregou ao Explorer e à área de transferência (D-152).
    describe('árvore', () => {
      let pastaId = '';
      /** Um projeto aberto e fechado só para a árvore: o id e a pasta de verdade de um projeto que não está mais na visão. */
      let fechado = { projetoId: '', pastaId: '' };

      const item = (relativo: unknown) => ({ projetoId, pastaId, relativo });
      const chamadasDoSistema = async (acao: string) =>
        ((await chamar('teste', 'sistemaChamadas', {})) as { valor: { chamadas: Array<{ acao: string; valor: string }> } }).valor.chamadas.filter((c) => c.acao === acao).map((c) => c.valor);
      /** Os dois projetos inexistentes (id desconhecido e projeto fechado), cada um com uma pasta. */
      const inexistentes = () => [
        { projetoId: DESCONHECIDO, pastaId },
        fechado,
      ];

      beforeAll(async () => {
        await vi.waitFor(async () => expect((await doProjeto(projetoId))?.estado).toBe('disponivel'), { timeout: 10_000, interval: 100 });
        pastaId = (await doProjeto(projetoId))!.pastaId;
        const outro = await novoProjeto('fechado-arvore');
        fechado = { projetoId: outro, pastaId: (await doProjeto(outro))!.pastaId };
        expect(await chamar('projetos', 'fechar', { projetoId: outro })).toEqual({ ok: true, valor: null });
        expect(await chamar('projetos', 'ativar', { projetoId })).toEqual({ ok: true, valor: null });
      }, 60_000);

      describe('arvore.listarPasta', () => {
        it('arvore.listarPasta: sucesso', async () => {
          const raiz = await chamar('arvore', 'listarPasta', item(''));
          expect(raiz).toEqual({
            ok: true,
            valor: { total: 3, nomes: ['atalho', 'grande', 'ok.txt'], tipos: ['pasta', 'pasta', 'arquivo'], links: ['fora', 'nao', 'nao'] },
          });
          semVazamento(raiz, SEGREDO);
          // A pasta inteira numa resposta só, na ordem natural (D-146): `arquivo2` antes de `arquivo10`.
          const grande = (await chamar('arvore', 'listarPasta', item('grande'))) as { ok: true; valor: { total: number; nomes: string[]; tipos: string[]; links: string[] } };
          expect(grande.ok).toBe(true);
          expect(grande.valor.total).toBe(2_001);
          expect(grande.valor.nomes).toHaveLength(2_001);
          expect(grande.valor.nomes.slice(0, 3)).toEqual(['arquivo0.txt', 'arquivo1.txt', 'arquivo2.txt']);
          expect(grande.valor.nomes[10]).toBe('arquivo10.txt');
          expect(new Set(grande.valor.tipos)).toEqual(new Set(['arquivo']));
          expect(grande.valor.links).toHaveLength(2_001);
        });
        it('arvore.listarPasta: entrada-invalida', async () => {
          falhou(await chamar('arvore', 'listarPasta', item(42)), 'ENTRADA_INVALIDA');
          falhou(await chamar('arvore', 'listarPasta', { projetoId, pastaId: '', relativo: '' }), 'ENTRADA_INVALIDA');
          // Só relativo: absoluto, subida de pasta e caminho de rede não passam (D-050).
          for (const relativo of [join(base, 'fora'), '..\\fora', '\\\\192.0.2.1\\x', 'C:']) {
            const resposta = await chamar('arvore', 'listarPasta', item(relativo));
            falhou(resposta, 'ENTRADA_INVALIDA');
            semVazamento(resposta, SEGREDO);
          }
        });
        it('arvore.listarPasta: campo-desconhecido', async () => {
          const resposta = await chamar('arvore', 'listarPasta', { ...item(''), raizReal: join(base, 'fora'), [SENTINELA]: SENTINELA });
          falhou(resposta, 'ENTRADA_INVALIDA');
          semVazamento(resposta, SEGREDO);
        });
        it('arvore.listarPasta: projeto-inexistente', async () => {
          for (const pedido of inexistentes()) {
            const resposta = await chamar('arvore', 'listarPasta', { ...pedido, relativo: '' });
            falhou(resposta, 'NAO_ENCONTRADO');
            semVazamento(resposta);
          }
          // A pasta de outro projeto não serve: projeto e pasta têm de casar.
          falhou(await chamar('arvore', 'listarPasta', { projetoId, pastaId: fechado.pastaId, relativo: '' }), 'NAO_ENCONTRADO');
        });
        it('arvore.listarPasta: fora-do-projeto', async () => {
          for (const relativo of ['atalho', 'atalho\\segredo.txt']) {
            const resposta = await chamar('arvore', 'listarPasta', item(relativo));
            falhou(resposta, 'FORA_DO_PROJETO');
            semVazamento(resposta, SEGREDO, 'segredo.txt');
          }
          // Recusar o que está fora não derruba o projeto.
          expect((await doProjeto(projetoId))?.estado).toBe('disponivel');
        });
        it('arvore.listarPasta: recurso-inexistente', async () => {
          const resposta = await chamar('arvore', 'listarPasta', item('nao-existe'));
          falhou(resposta, 'NAO_ENCONTRADO');
          semVazamento(resposta, 'nao-existe');
          // Subpasta que não existe não marca o projeto indisponível (D-125: só a raiz).
          expect((await doProjeto(projetoId))?.estado).toBe('disponivel');
        });
        it('CA-02.1: arvore.listarPasta recusa ..\\x com ENTRADA_INVALIDA sem tocar o disco, projeto fechado com NAO_ENCONTRADO e junção para fora com FORA_DO_PROJETO', async () => {
          // `..\x` é recusado pelo texto, antes de perguntar a raiz: com o projeto fechado (sem raiz) a resposta continua
          // ENTRADA_INVALIDA, não NAO_ENCONTRADO; e `..\fora`, que existe ao lado do projeto, não é lido.
          falhou(await chamar('arvore', 'listarPasta', item('..\\x')), 'ENTRADA_INVALIDA');
          falhou(await chamar('arvore', 'listarPasta', { ...fechado, relativo: '..\\x' }), 'ENTRADA_INVALIDA');
          const vizinha = await chamar('arvore', 'listarPasta', item('..\\fora'));
          falhou(vizinha, 'ENTRADA_INVALIDA');
          semVazamento(vizinha, SEGREDO, 'segredo.txt');
          falhou(await chamar('arvore', 'listarPasta', { ...fechado, relativo: '' }), 'NAO_ENCONTRADO');
          const juncao = await chamar('arvore', 'listarPasta', item('atalho'));
          falhou(juncao, 'FORA_DO_PROJETO');
          semVazamento(juncao, SEGREDO, 'segredo.txt');
        });
      });

      describe('arvore.atualizar', () => {
        it('arvore.atualizar: sucesso', async () => {
          // Reassina e emite `todas` para a interface reler as pastas abertas (D-153).
          await mimic.janela.evaluate(() => {
            const w = window as unknown as { __arvore: Array<{ projetoId: string; mudanca: { tipo: string } }>; __desligarArvore: () => void };
            w.__arvore = [];
            w.__desligarArvore = window.mimic.aoEvento.arvore.mudou((m) => w.__arvore.push(m));
          });
          try {
            expect(await chamar('arvore', 'atualizar', { projetoId, pastaId })).toEqual({ ok: true, valor: null });
            await expect
              .poll(() => mimic.janela.evaluate(() => (window as unknown as { __arvore: Array<{ projetoId: string; mudanca: { tipo: string } }> }).__arvore), { timeout: 10_000 })
              .toContainEqual({ projetoId, pastaId, mudanca: { tipo: 'todas' } });
            await expect.poll(async () => chamar('arvore', 'estadoDaObservacao', { projetoId, pastaId }), { timeout: 10_000 }).toEqual({ ok: true, valor: { estado: 'ativa' } });
          } finally {
            await mimic.janela.evaluate(() => (window as unknown as { __desligarArvore: () => void }).__desligarArvore());
          }
        });
        it('arvore.atualizar: entrada-invalida', async () => falhou(await chamar('arvore', 'atualizar', { projetoId: 42, pastaId }), 'ENTRADA_INVALIDA'));
        it('arvore.atualizar: campo-desconhecido', async () => {
          const resposta = await chamar('arvore', 'atualizar', { projetoId, pastaId, relativo: '', [SENTINELA]: SENTINELA });
          falhou(resposta, 'ENTRADA_INVALIDA');
          semVazamento(resposta);
        });
        it('arvore.atualizar: projeto-inexistente', async () => {
          for (const pedido of inexistentes()) falhou(await chamar('arvore', 'atualizar', pedido), 'NAO_ENCONTRADO');
        });
      });

      describe('arvore.estadoDaObservacao', () => {
        it('arvore.estadoDaObservacao: sucesso', async () => {
          // Projeto local disponível: assinatura nativa ativa (D-144).
          await expect.poll(async () => chamar('arvore', 'estadoDaObservacao', { projetoId, pastaId }), { timeout: 10_000 }).toEqual({ ok: true, valor: { estado: 'ativa' } });
        });
        it('arvore.estadoDaObservacao: entrada-invalida', async () => falhou(await chamar('arvore', 'estadoDaObservacao', { projetoId, pastaId: 7 }), 'ENTRADA_INVALIDA'));
        it('arvore.estadoDaObservacao: campo-desconhecido', async () => {
          const resposta = await chamar('arvore', 'estadoDaObservacao', { projetoId, pastaId, estado: 'ativa' });
          falhou(resposta, 'ENTRADA_INVALIDA');
          semVazamento(resposta);
        });
        it('arvore.estadoDaObservacao: projeto-inexistente', async () => {
          for (const pedido of inexistentes()) falhou(await chamar('arvore', 'estadoDaObservacao', pedido), 'NAO_ENCONTRADO');
        });
      });

      describe('arvore.copiarCaminho', () => {
        const copiar = (relativo: unknown, forma: unknown = 'absoluto') => chamar('arvore', 'copiarCaminho', { ...item(relativo), forma });

        it('arvore.copiarCaminho: sucesso', async () => {
          const antes = (await chamadasDoSistema('copiarTexto')).length;
          expect(await copiar('grande\\arquivo1.txt')).toEqual({ ok: true, valor: null });
          expect(await copiar('grande\\arquivo1.txt', 'relativo')).toEqual({ ok: true, valor: null });
          // O absoluto parte do caminho de exibição do projeto; o relativo vai com `\` (pergunta 1 do plano 04).
          expect((await chamadasDoSistema('copiarTexto')).slice(antes)).toEqual([join(base, 'projeto', 'grande', 'arquivo1.txt'), 'grande\\arquivo1.txt']);
        });
        it('arvore.copiarCaminho: entrada-invalida', async () => {
          const antes = (await chamadasDoSistema('copiarTexto')).length;
          falhou(await copiar('ok.txt', 'url'), 'ENTRADA_INVALIDA');
          falhou(await copiar(42), 'ENTRADA_INVALIDA');
          falhou(await copiar(join(base, 'projeto', 'ok.txt')), 'ENTRADA_INVALIDA');
          expect((await chamadasDoSistema('copiarTexto')).length).toBe(antes);
        });
        it('arvore.copiarCaminho: campo-desconhecido', async () => {
          const resposta = await chamar('arvore', 'copiarCaminho', { ...item('ok.txt'), forma: 'absoluto', texto: SENTINELA });
          falhou(resposta, 'ENTRADA_INVALIDA');
          semVazamento(resposta);
        });
        it('arvore.copiarCaminho: projeto-inexistente', async () => {
          const antes = (await chamadasDoSistema('copiarTexto')).length;
          for (const pedido of inexistentes()) falhou(await chamar('arvore', 'copiarCaminho', { ...pedido, relativo: 'ok.txt', forma: 'absoluto' }), 'NAO_ENCONTRADO');
          expect((await chamadasDoSistema('copiarTexto')).length).toBe(antes);
        });
        it('arvore.copiarCaminho: fora-do-projeto', async () => {
          // O canal não toca o disco (monta o texto do caminho de exibição): "fora" para ele é o relativo que sai do projeto,
          // recusado pelo texto como em todo canal com relativo; nada vai para a área de transferência.
          const antes = (await chamadasDoSistema('copiarTexto')).length;
          for (const relativo of ['..\\fora\\segredo.txt', 'src\\..\\..\\fora']) {
            const resposta = await copiar(relativo);
            falhou(resposta, 'ENTRADA_INVALIDA');
            semVazamento(resposta, SEGREDO);
          }
          expect((await chamadasDoSistema('copiarTexto')).length).toBe(antes);
        });
        it('arvore.copiarCaminho: recurso-inexistente', async () => {
          // O recurso que não existe é a raiz como item: ela não tem menu de item.
          const antes = (await chamadasDoSistema('copiarTexto')).length;
          falhou(await copiar(''), 'ENTRADA_INVALIDA');
          falhou(await copiar('', 'relativo'), 'ENTRADA_INVALIDA');
          expect((await chamadasDoSistema('copiarTexto')).length).toBe(antes);
        });
        it('CA-02.9: arvore.copiarCaminho com relativo vazio dá ENTRADA_INVALIDA', async () => {
          const antes = (await chamadasDoSistema('copiarTexto')).length;
          for (const forma of ['absoluto', 'relativo']) {
            const resposta = await copiar('', forma);
            falhou(resposta, 'ENTRADA_INVALIDA');
            semVazamento(resposta);
          }
          expect((await chamadasDoSistema('copiarTexto')).length).toBe(antes);
        });
      });

      describe('arvore.mostrarNoExplorer', () => {
        const mostrar = (relativo: unknown) => chamar('arvore', 'mostrarNoExplorer', item(relativo));

        it('arvore.mostrarNoExplorer: sucesso', async () => {
          const antes = (await chamadasDoSistema('selecionarNoExplorer')).length;
          expect(await mostrar('grande\\arquivo1.txt')).toEqual({ ok: true, valor: null });
          // A junção é o próprio item: o Explorer marca o link dentro do projeto, sem seguir para fora.
          expect(await mostrar('atalho')).toEqual({ ok: true, valor: null });
          expect((await chamadasDoSistema('selecionarNoExplorer')).slice(antes)).toEqual([join(base, 'projeto', 'grande', 'arquivo1.txt'), join(base, 'projeto', 'atalho')]);
        });
        it('arvore.mostrarNoExplorer: entrada-invalida', async () => {
          const antes = (await chamadasDoSistema('selecionarNoExplorer')).length;
          for (const relativo of [42, '', '..\\fora\\segredo.txt', join(base, 'fora', 'segredo.txt')]) falhou(await mostrar(relativo), 'ENTRADA_INVALIDA');
          expect((await chamadasDoSistema('selecionarNoExplorer')).length).toBe(antes);
        });
        it('arvore.mostrarNoExplorer: campo-desconhecido', async () => {
          const resposta = await chamar('arvore', 'mostrarNoExplorer', { ...item('ok.txt'), caminho: join(base, 'fora', 'segredo.txt') });
          falhou(resposta, 'ENTRADA_INVALIDA');
          semVazamento(resposta, SEGREDO);
        });
        it('arvore.mostrarNoExplorer: projeto-inexistente', async () => {
          for (const pedido of inexistentes()) falhou(await chamar('arvore', 'mostrarNoExplorer', { ...pedido, relativo: 'ok.txt' }), 'NAO_ENCONTRADO');
        });
        it('arvore.mostrarNoExplorer: fora-do-projeto', async () => {
          const antes = (await chamadasDoSistema('selecionarNoExplorer')).length;
          const resposta = await mostrar('atalho\\segredo.txt');
          falhou(resposta, 'FORA_DO_PROJETO');
          semVazamento(resposta, SEGREDO, 'segredo.txt');
          expect((await chamadasDoSistema('selecionarNoExplorer')).length).toBe(antes);
        });
        it('arvore.mostrarNoExplorer: recurso-inexistente', async () => {
          const antes = (await chamadasDoSistema('selecionarNoExplorer')).length;
          const resposta = await mostrar('nao-existe.txt');
          falhou(resposta, 'NAO_ENCONTRADO');
          semVazamento(resposta, 'nao-existe');
          expect((await chamadasDoSistema('selecionarNoExplorer')).length).toBe(antes);
          // O aviso leva o caminho de exibição do item e o motivo (D-152, modelo da D-113).
          const avisos = (await chamar('avisos', 'listar', {})) as { valor: Array<{ texto: string }> };
          expect(avisos.valor.map((a) => a.texto)).toContain(`Não foi possível ler ${join(base, 'projeto', 'nao-existe.txt')}: arquivo não encontrado`);
        });
      });

      // Fatia 06 (F-03): abrir, salvar e soltar um arquivo do projeto. Só os casos da matriz (D-158: os critérios CA-03.x ficam
      // para a bateria do fim). A interface manda ids, relativo e o texto (D-050); a resposta leva o relativo do arquivo real e
      // a base do disco, nunca caminho absoluto. O arquivo gravado fica em `grande`, para não mexer no que os outros casos leem.
      describe('editor', () => {
        type Versao = { tamanho: number; modificadoEm: number; hash: string };
        type Texto = { tipo: 'texto'; relativo: string; chave: string; texto: string; somenteLeitura: string | null; versao: Versao };
        const ARQUIVO = 'grande\\arquivo2000.txt';
        const BASE_QUALQUER: Versao = { tamanho: 1, modificadoEm: 1, hash: 'a'.repeat(64) };
        const abrir = (relativo: unknown) => chamar('editor', 'abrir', item(relativo));
        const aberto = async (relativo: string): Promise<Texto> => {
          const resposta = await abrir(relativo);
          expect(resposta).toMatchObject({ ok: true, valor: { tipo: 'texto' } });
          return (resposta as { valor: Texto }).valor;
        };
        const salvar = (relativo: unknown, texto: unknown, baseDaAba: unknown) => chamar('editor', 'salvar', { ...item(relativo), texto, base: baseDaAba });

        it('editor.abrir: sucesso', async () => {
          const resposta = await abrir('ok.txt');
          expect(resposta).toMatchObject({
            ok: true,
            valor: { tipo: 'texto', relativo: 'ok.txt', chave: 'ok.txt', texto: 'conteudo do arquivo', codificacao: 'utf-8', bom: false, fimDeLinha: 'LF', misto: false, somenteLeitura: null },
          });
          const { versao } = (resposta as { valor: Texto }).valor;
          expect(versao.tamanho).toBe(19);
          expect(versao.hash).toMatch(/^[0-9a-f]{64}$/);
          semVazamento(resposta);
        });
        it('editor.abrir: entrada-invalida', async () => {
          falhou(await abrir(42), 'ENTRADA_INVALIDA');
          for (const relativo of ['', join(base, 'fora', 'segredo.txt'), '..\\fora\\segredo.txt', '\\\\192.0.2.1\\x', 'grande']) {
            const resposta = await abrir(relativo);
            falhou(resposta, 'ENTRADA_INVALIDA');
            semVazamento(resposta, SEGREDO);
          }
        });
        it('editor.abrir: campo-desconhecido', async () => {
          const resposta = await chamar('editor', 'abrir', { ...item('ok.txt'), caminho: join(base, 'fora', 'segredo.txt'), [SENTINELA]: SENTINELA });
          falhou(resposta, 'ENTRADA_INVALIDA');
          semVazamento(resposta, SEGREDO);
        });
        it('editor.abrir: projeto-inexistente', async () => {
          for (const pedido of inexistentes()) falhou(await chamar('editor', 'abrir', { ...pedido, relativo: 'ok.txt' }), 'NAO_ENCONTRADO');
        });
        it('editor.abrir: fora-do-projeto', async () => {
          const resposta = await abrir('atalho\\segredo.txt');
          falhou(resposta, 'FORA_DO_PROJETO');
          semVazamento(resposta, SEGREDO, 'segredo.txt');
        });
        it('editor.abrir: recurso-inexistente', async () => {
          const resposta = await abrir('nao-existe.txt');
          falhou(resposta, 'NAO_ENCONTRADO');
          semVazamento(resposta, 'nao-existe');
        });

        it('editor.salvar: sucesso', async () => {
          const antes = await aberto(ARQUIVO);
          const novo = `${antes.texto}\nlinha nova`;
          const salvo = await salvar(antes.relativo, novo, antes.versao);
          expect(salvo).toMatchObject({ ok: true, valor: { bom: false, versao: { hash: expect.stringMatching(/^[0-9a-f]{64}$/) } } });
          semVazamento(salvo);
          const depois = await aberto(ARQUIVO);
          expect(depois.texto).toBe(novo);
          expect(depois.versao.hash).toBe((salvo as { valor: { versao: Versao } }).valor.versao.hash);
          // A base antiga já não é o disco: a gravação é recusada e o disco fica como estava (CA-03.7).
          falhou(await salvar(antes.relativo, 'outro texto', antes.versao), 'CONFLITO_DISCO');
          expect((await aberto(ARQUIVO)).texto).toBe(novo);
          // Nenhum temporário de gravação sobra nem aparece na árvore (CA-03.9).
          const pasta = (await chamar('arvore', 'listarPasta', item('grande'))) as { valor: { total: number; nomes: string[] } };
          expect(pasta.valor.total).toBe(2_001);
          expect(pasta.valor.nomes.filter((nome) => nome.startsWith('.~mimic'))).toEqual([]);
        });
        it('editor.salvar: entrada-invalida', async () => {
          falhou(await salvar('ok.txt', 42, BASE_QUALQUER), 'ENTRADA_INVALIDA');
          falhou(await salvar('ok.txt', 'x', { ...BASE_QUALQUER, hash: 'curto' }), 'ENTRADA_INVALIDA');
          falhou(await salvar('ok.txt', 'x', undefined), 'ENTRADA_INVALIDA');
          for (const relativo of ['', join(base, 'fora', 'segredo.txt'), '..\\fora\\segredo.txt']) falhou(await salvar(relativo, 'x', BASE_QUALQUER), 'ENTRADA_INVALIDA');
          expect(readFileSync(join(base, 'fora', 'segredo.txt'), 'utf8')).toBe(SEGREDO);
        });
        it('editor.salvar: campo-desconhecido', async () => {
          const resposta = await chamar('editor', 'salvar', { ...item('ok.txt'), texto: SENTINELA, base: BASE_QUALQUER, caminho: join(base, 'fora', 'segredo.txt') });
          falhou(resposta, 'ENTRADA_INVALIDA');
          semVazamento(resposta, SEGREDO);
        });
        it('editor.salvar: projeto-inexistente', async () => {
          for (const pedido of inexistentes()) falhou(await chamar('editor', 'salvar', { ...pedido, relativo: 'ok.txt', texto: 'x', base: BASE_QUALQUER }), 'NAO_ENCONTRADO');
        });
        it('editor.salvar: fora-do-projeto', async () => {
          const resposta = await salvar('atalho\\segredo.txt', SENTINELA, BASE_QUALQUER);
          falhou(resposta, 'FORA_DO_PROJETO');
          semVazamento(resposta, SEGREDO, 'segredo.txt');
          expect(readFileSync(join(base, 'fora', 'segredo.txt'), 'utf8')).toBe(SEGREDO);
        });
        it('editor.salvar: recurso-inexistente', async () => {
          const resposta = await salvar('nao-existe.txt', 'x', BASE_QUALQUER);
          falhou(resposta, 'NAO_ENCONTRADO');
          // Salvar não cria arquivo que não existe (recriar é da fatia 07, com confirmação).
          expect(existsSync(join(base, 'projeto', 'nao-existe.txt'))).toBe(false);
        });

        // Fatia 07 (R-03.8): reler um arquivo que tem aba. Só os casos da matriz (D-158).
        const recarregar = (relativo: unknown) => chamar('editor', 'recarregar', item(relativo));
        it('editor.recarregar: sucesso', async () => {
          const antes = await aberto('ok.txt');
          const resposta = await recarregar('ok.txt');
          expect(resposta).toMatchObject({ ok: true, valor: { tipo: 'texto', relativo: 'ok.txt', chave: 'ok.txt', texto: antes.texto, versao: { hash: antes.versao.hash } } });
          semVazamento(resposta);
        });
        it('editor.recarregar: entrada-invalida', async () => {
          falhou(await recarregar(42), 'ENTRADA_INVALIDA');
          for (const relativo of ['', join(base, 'fora', 'segredo.txt'), '..\\fora\\segredo.txt']) falhou(await recarregar(relativo), 'ENTRADA_INVALIDA');
        });
        it('editor.recarregar: campo-desconhecido', async () => {
          falhou(await chamar('editor', 'recarregar', { ...item('ok.txt'), [SENTINELA]: SENTINELA }), 'ENTRADA_INVALIDA');
        });
        it('editor.recarregar: projeto-inexistente', async () => {
          for (const pedido of inexistentes()) falhou(await chamar('editor', 'recarregar', { ...pedido, relativo: 'ok.txt' }), 'NAO_ENCONTRADO');
        });
        it('editor.recarregar: fora-do-projeto', async () => {
          const resposta = await recarregar('atalho\\segredo.txt');
          falhou(resposta, 'FORA_DO_PROJETO');
          semVazamento(resposta, SEGREDO, 'segredo.txt');
        });
        it('editor.recarregar: recurso-inexistente', async () => {
          falhou(await recarregar('nao-existe.txt'), 'NAO_ENCONTRADO');
        });

        it('editor.fechar: sucesso', async () => {
          await aberto('ok.txt');
          expect(await chamar('editor', 'fechar', item('ok.txt'))).toEqual({ ok: true, valor: null });
          // Soltar o que não está aberto (ou nem existe) não é erro.
          expect(await chamar('editor', 'fechar', item('nao-existe.txt'))).toEqual({ ok: true, valor: null });
        });
        it('editor.fechar: entrada-invalida', async () => {
          falhou(await chamar('editor', 'fechar', item(42)), 'ENTRADA_INVALIDA');
          falhou(await chamar('editor', 'fechar', item('..\\fora\\segredo.txt')), 'ENTRADA_INVALIDA');
        });
        it('editor.fechar: campo-desconhecido', async () => {
          falhou(await chamar('editor', 'fechar', { ...item('ok.txt'), [SENTINELA]: SENTINELA }), 'ENTRADA_INVALIDA');
        });
        it('editor.fechar: projeto-inexistente', async () => {
          for (const pedido of inexistentes()) falhou(await chamar('editor', 'fechar', { ...pedido, relativo: 'ok.txt' }), 'NAO_ENCONTRADO');
        });
      });
    });

    // Fatia 06 (R-03.4): o tamanho da fonte do editor e do terminal nas configurações do Mimic. Só os casos da matriz (D-158:
    // CA-03.20 fica para a bateria do fim).
    describe('configurações', () => {
      it('configuracoes.ler: sucesso', async () => {
        const resposta = (await chamar('configuracoes', 'ler', {})) as { ok: true; valor: { tamanhoDaFonte: number } };
        expect(resposta.ok).toBe(true);
        expect(resposta.valor.tamanhoDaFonte).toBeGreaterThanOrEqual(10);
        expect(resposta.valor.tamanhoDaFonte).toBeLessThanOrEqual(24);
      });
      it('configuracoes.ler: entrada-invalida', async () => {
        falhou(await chamar('configuracoes', 'ler', 'x'), 'ENTRADA_INVALIDA');
      });
      it('configuracoes.ler: campo-desconhecido', async () => {
        falhou(await chamar('configuracoes', 'ler', { [SENTINELA]: SENTINELA }), 'ENTRADA_INVALIDA');
      });

      it('configuracoes.guardar: sucesso', async () => {
        const antes = ((await chamar('configuracoes', 'ler', {})) as { valor: { tamanhoDaFonte: number } }).valor.tamanhoDaFonte;
        try {
          expect(await chamar('configuracoes', 'guardar', { tamanhoDaFonte: 17 })).toMatchObject({ ok: true, valor: { tamanhoDaFonte: 17 } });
          expect(await chamar('configuracoes', 'ler', {})).toMatchObject({ ok: true, valor: { tamanhoDaFonte: 17 } });
          // Sem campo nenhum, nada muda e a resposta são as configurações em vigor.
          expect(await chamar('configuracoes', 'guardar', {})).toMatchObject({ ok: true, valor: { tamanhoDaFonte: 17 } });
          // Fatia 07 (R-08.5, R-09.4): salvamento automático e ícones; dos ícones só fica o que difere do padrão (Symbols).
          expect(await chamar('configuracoes', 'guardar', { salvamentoAutomatico: false, icones: { typescript: 'material', json: 'symbols' } })).toMatchObject({
            ok: true,
            valor: { tamanhoDaFonte: 17, salvamentoAutomatico: false, icones: { typescript: 'material' } },
          });
          expect(((await chamar('configuracoes', 'ler', {})) as { valor: { icones: Record<string, string> } }).valor.icones).toEqual({ typescript: 'material' });
        } finally {
          await chamar('configuracoes', 'guardar', { tamanhoDaFonte: antes, salvamentoAutomatico: true, icones: {} });
        }
      });
      it('configuracoes.guardar: entrada-invalida', async () => {
        for (const tamanhoDaFonte of [9, 25, 13.5, '13', null]) falhou(await chamar('configuracoes', 'guardar', { tamanhoDaFonte }), 'ENTRADA_INVALIDA');
        falhou(await chamar('configuracoes', 'guardar', { salvamentoAutomatico: 'sim' }), 'ENTRADA_INVALIDA');
        falhou(await chamar('configuracoes', 'guardar', { icones: { typescript: 'outra' } }), 'ENTRADA_INVALIDA');
        falhou(await chamar('configuracoes', 'guardar', { icones: { 'tipo-que-nao-existe': 'material' } }), 'ENTRADA_INVALIDA');
      });
      it('configuracoes.guardar: campo-desconhecido', async () => {
        falhou(await chamar('configuracoes', 'guardar', { tamanhoDaFonte: 13, [SENTINELA]: SENTINELA }), 'ENTRADA_INVALIDA');
      });
    });

    // Fatia 08 (F-13, F-14, R-06.11): cópias de recuperação, o fechamento da janela e o erro inesperado da interface. Só os
    // casos da matriz (D-158: CA-13.x e CA-14.x ficam para a bateria do fim). Escritos e nunca rodados.
    describe('recuperação e fechamento', () => {
      const BASE = { tamanho: 0, modificadoEm: 0, hash: '0'.repeat(64) };
      let pastaId = '';
      const copia = (extra: Record<string, unknown> = {}) => ({ projetoId, pastaId, relativo: 'ok.txt', chave: 'ok.txt', texto: 'texto não salvo', base: BASE, ...extra });

      beforeAll(async () => {
        pastaId = (await doProjeto(projetoId))!.pastaId;
      });

      it('recuperacao.guardar: sucesso', async () => {
        expect(await chamar('recuperacao', 'guardar', copia())).toEqual({ ok: true, valor: null });
        // A cópia fica na pasta de dados do Mimic, nunca na do projeto, e o nome do arquivo não leva o caminho.
        const nomes = readdirSync(join(mimic.pastaDados, 'recuperacao'));
        expect(nomes.filter((nome) => /^[0-9a-f]{32}\.json$/.test(nome))).toHaveLength(1);
      });
      it('recuperacao.guardar: entrada-invalida', async () => {
        falhou(await chamar('recuperacao', 'guardar', copia({ texto: 42 })), 'ENTRADA_INVALIDA');
        falhou(await chamar('recuperacao', 'guardar', copia({ relativo: '..\\fora\\segredo.txt' })), 'ENTRADA_INVALIDA');
        falhou(await chamar('recuperacao', 'guardar', copia({ base: { ...BASE, hash: 'curto' } })), 'ENTRADA_INVALIDA');
      });
      it('recuperacao.guardar: campo-desconhecido', async () => {
        falhou(await chamar('recuperacao', 'guardar', copia({ [SENTINELA]: SENTINELA })), 'ENTRADA_INVALIDA');
      });
      it('recuperacao.guardar: projeto-inexistente', async () => {
        falhou(await chamar('recuperacao', 'guardar', copia({ projetoId: DESCONHECIDO })), 'NAO_ENCONTRADO');
      });

      it('recuperacao.listar: sucesso', async () => {
        await chamar('recuperacao', 'guardar', copia());
        const resposta = (await chamar('recuperacao', 'listar', {})) as { ok: true; valor: { copias: Array<Record<string, unknown>> } };
        expect(resposta.ok).toBe(true);
        // Sem o texto e sem caminho absoluto: só o projeto, a pasta, o relativo e a chave.
        expect(resposta.valor.copias).toContainEqual({ projetoId, pastaId, relativo: 'ok.txt', chave: 'ok.txt' });
        semVazamento(resposta);
      });
      it('recuperacao.listar: entrada-invalida', async () => {
        falhou(await chamar('recuperacao', 'listar', SENTINELA), 'ENTRADA_INVALIDA');
      });
      it('recuperacao.listar: campo-desconhecido', async () => {
        falhou(await chamar('recuperacao', 'listar', { [SENTINELA]: SENTINELA }), 'ENTRADA_INVALIDA');
      });

      it('recuperacao.ler: sucesso', async () => {
        await chamar('recuperacao', 'guardar', copia());
        expect(await chamar('recuperacao', 'ler', { projetoId, chave: 'ok.txt' })).toEqual({ ok: true, valor: copia() });
      });
      it('recuperacao.ler: entrada-invalida', async () => {
        falhou(await chamar('recuperacao', 'ler', { projetoId, chave: 42 }), 'ENTRADA_INVALIDA');
      });
      it('recuperacao.ler: campo-desconhecido', async () => {
        falhou(await chamar('recuperacao', 'ler', { projetoId, chave: 'ok.txt', [SENTINELA]: SENTINELA }), 'ENTRADA_INVALIDA');
      });
      it('recuperacao.ler: projeto-inexistente', async () => {
        falhou(await chamar('recuperacao', 'ler', { projetoId: DESCONHECIDO, chave: 'ok.txt' }), 'NAO_ENCONTRADO');
      });
      it('recuperacao.ler: recurso-inexistente', async () => {
        falhou(await chamar('recuperacao', 'ler', { projetoId, chave: 'nunca-copiado.txt' }), 'NAO_ENCONTRADO');
      });

      it('recuperacao.descartar: sucesso', async () => {
        await chamar('recuperacao', 'guardar', copia());
        expect(await chamar('recuperacao', 'descartar', { projetoId, chave: 'ok.txt' })).toEqual({ ok: true, valor: null });
        falhou(await chamar('recuperacao', 'ler', { projetoId, chave: 'ok.txt' }), 'NAO_ENCONTRADO');
        // Descartar o que não existe (ou de projeto desconhecido) não é erro.
        expect(await chamar('recuperacao', 'descartar', { projetoId: DESCONHECIDO, chave: 'ok.txt' })).toEqual({ ok: true, valor: null });
      });
      it('recuperacao.descartar: entrada-invalida', async () => {
        falhou(await chamar('recuperacao', 'descartar', { projetoId, chave: 42 }), 'ENTRADA_INVALIDA');
      });
      it('recuperacao.descartar: campo-desconhecido', async () => {
        falhou(await chamar('recuperacao', 'descartar', { projetoId, chave: 'ok.txt', [SENTINELA]: SENTINELA }), 'ENTRADA_INVALIDA');
      });

      // Sem pedido de fechamento em andamento, os três respondem nulo e não fazem nada: a janela continua aberta.
      it('fechamento.recebido: sucesso', async () => {
        expect(await chamar('fechamento', 'recebido', {})).toEqual({ ok: true, valor: null });
        expect(await mimic.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)).toBe(1);
      });
      it('fechamento.recebido: entrada-invalida', async () => {
        falhou(await chamar('fechamento', 'recebido', SENTINELA), 'ENTRADA_INVALIDA');
      });
      it('fechamento.recebido: campo-desconhecido', async () => {
        falhou(await chamar('fechamento', 'recebido', { [SENTINELA]: SENTINELA }), 'ENTRADA_INVALIDA');
      });
      it('fechamento.confirmar: sucesso', async () => {
        expect(await chamar('fechamento', 'confirmar', {})).toEqual({ ok: true, valor: null });
        expect(await mimic.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)).toBe(1);
      });
      it('fechamento.confirmar: entrada-invalida', async () => {
        falhou(await chamar('fechamento', 'confirmar', SENTINELA), 'ENTRADA_INVALIDA');
      });
      it('fechamento.confirmar: campo-desconhecido', async () => {
        falhou(await chamar('fechamento', 'confirmar', { [SENTINELA]: SENTINELA }), 'ENTRADA_INVALIDA');
      });
      it('fechamento.cancelar: sucesso', async () => {
        expect(await chamar('fechamento', 'cancelar', {})).toEqual({ ok: true, valor: null });
        expect(await mimic.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)).toBe(1);
      });
      it('fechamento.cancelar: entrada-invalida', async () => {
        falhou(await chamar('fechamento', 'cancelar', SENTINELA), 'ENTRADA_INVALIDA');
      });
      it('fechamento.cancelar: campo-desconhecido', async () => {
        falhou(await chamar('fechamento', 'cancelar', { [SENTINELA]: SENTINELA }), 'ENTRADA_INVALIDA');
      });

      it('app.erroNaInterface: sucesso', async () => {
        expect(await chamar('app', 'erroNaInterface', { nome: `TypeError ${SENTINELA}` })).toEqual({ ok: true, valor: null });
        // No log, só o nome da classe, sem espaço nem o resto do que a interface mandou além de letras e dígitos.
        const log = readFileSync(join(mimic.pastaDados, 'logs', 'mimic.log'), 'utf8');
        expect(log).toContain('interface.erro_inesperado');
        expect(log).not.toContain(`TypeError ${SENTINELA}`);
      });
      it('app.erroNaInterface: entrada-invalida', async () => {
        falhou(await chamar('app', 'erroNaInterface', { nome: 'x'.repeat(65) }), 'ENTRADA_INVALIDA');
      });
      it('app.erroNaInterface: campo-desconhecido', async () => {
        falhou(await chamar('app', 'erroNaInterface', { nome: 'Error', [SENTINELA]: SENTINELA }), 'ENTRADA_INVALIDA');
      });
    });

    // Fatia 09 (F-12): abrir arquivo pelo nome. Só os casos da matriz (D-158: CA-12.1 a CA-12.3 ficam para a bateria do fim).
    describe('abrir pelo nome', () => {
      let pastaId = '';
      const buscar = (consulta: unknown, extra: Record<string, unknown> = {}) => chamar('arquivos', 'buscar', { projetoId, pastaId, consulta, ...extra });

      beforeAll(async () => {
        pastaId = (await doProjeto(projetoId))!.pastaId;
      });

      it('arquivos.buscar: sucesso', async () => {
        // A primeira busca começa a montar a lista (R-12.2); depois de pronta, o arquivo aparece pelo relativo, sem caminho absoluto.
        await expect
          .poll(async () => ((await buscar('oktxt')) as { valor: { estado: string } }).valor.estado, { timeout: 30_000 })
          .toBe('pronto');
        const resposta = await buscar('oktxt');
        expect(resposta).toMatchObject({ ok: true, valor: { estado: 'pronto', limitado: false } });
        expect((resposta as { valor: { resultados: string[] } }).valor.resultados[0]).toBe('ok.txt');
        semVazamento(resposta, SEGREDO, 'segredo.txt');
        // Texto vazio não lista nada (os arquivos abertos em aba são da interface, R-12.3).
        expect(await buscar('')).toMatchObject({ ok: true, valor: { resultados: [], total: 0 } });
        // O que está atrás de uma junção para fora do projeto não entra na lista.
        expect(await buscar('segredo')).toMatchObject({ ok: true, valor: { resultados: [], total: 0 } });
      });
      it('arquivos.buscar: entrada-invalida', async () => {
        falhou(await buscar(42), 'ENTRADA_INVALIDA');
        falhou(await buscar('x'.repeat(257)), 'ENTRADA_INVALIDA');
      });
      it('arquivos.buscar: campo-desconhecido', async () => {
        const resposta = await buscar('ok', { [SENTINELA]: SENTINELA });
        falhou(resposta, 'ENTRADA_INVALIDA');
        semVazamento(resposta);
      });
      it('arquivos.buscar: projeto-inexistente', async () => {
        for (const resposta of await semProjeto('arquivos', 'buscar', (id) => ({ projetoId: id, pastaId, consulta: 'ok' }))) falhou(resposta, 'NAO_ENCONTRADO');
        falhou(await chamar('arquivos', 'buscar', { projetoId, pastaId: 'pasta-que-nao-existe', consulta: 'ok' }), 'NAO_ENCONTRADO');
      });
    });

    describe('pesquisa global', () => {
      let pastaId = '';
      const pesquisar = (consulta: unknown, extra: Record<string, unknown> = {}) =>
        chamar('arquivos', 'pesquisar', { projetoId, pastaId, consulta, maiusculas: false, palavraInteira: false, ...extra });

      beforeAll(async () => {
        pastaId = (await doProjeto(projetoId))!.pastaId;
      });

      it('arquivos.pesquisar: sucesso', async () => {
        await expect
          .poll(async () => ((await pesquisar('conteudo')) as { valor: { estado: string } }).valor.estado, { timeout: 30_000 })
          .toBe('pronto');
        const resposta = await pesquisar('conteudo do arquivo');
        expect(resposta).toMatchObject({
          ok: true,
          valor: {
            estado: 'pronto',
            texto: [{ relativo: 'ok.txt', total: 1, ocorrencias: [{ linha: 1, coluna: 0, trecho: 'conteudo do arquivo', inicio: 0, fim: 19 }] }],
            totalDeOcorrencias: 1,
            limitado: false,
          },
        });
        semVazamento(resposta, SEGREDO, 'segredo.txt');
        const porNome = (await pesquisar('oktxt')) as { valor: { arquivos: string[]; texto: unknown[] } };
        expect(porNome.valor.arquivos[0]).toBe('ok.txt');
        expect(porNome.valor.texto).toEqual([]);
        expect(await pesquisar('CONTEUDO', { maiusculas: true })).toMatchObject({ ok: true, valor: { texto: [], totalDeOcorrencias: 0 } });
        expect(await pesquisar('conteudo', { palavraInteira: true })).toMatchObject({ ok: true, valor: { totalDeOcorrencias: 1 } });
        expect(await pesquisar('')).toMatchObject({ ok: true, valor: { pastas: [], arquivos: [], texto: [], totalDeOcorrencias: 0 } });
        expect(await pesquisar(SEGREDO)).toMatchObject({ ok: true, valor: { texto: [], totalDeOcorrencias: 0 } });
      });
      it('arquivos.pesquisar: entrada-invalida', async () => {
        falhou(await pesquisar(42), 'ENTRADA_INVALIDA');
        falhou(await pesquisar('x'.repeat(257)), 'ENTRADA_INVALIDA');
        falhou(await pesquisar('ok', { maiusculas: 'sim' }), 'ENTRADA_INVALIDA');
      });
      it('arquivos.pesquisar: campo-desconhecido', async () => {
        const resposta = await pesquisar('ok', { [SENTINELA]: SENTINELA });
        falhou(resposta, 'ENTRADA_INVALIDA');
        semVazamento(resposta);
      });
      it('arquivos.pesquisar: projeto-inexistente', async () => {
        for (const resposta of await semProjeto('arquivos', 'pesquisar', (id) => ({ projetoId: id, pastaId, consulta: 'ok', maiusculas: false, palavraInteira: false }))) falhou(resposta, 'NAO_ENCONTRADO');
        falhou(await chamar('arquivos', 'pesquisar', { projetoId, pastaId: 'pasta-que-nao-existe', consulta: 'ok', maiusculas: false, palavraInteira: false }), 'NAO_ENCONTRADO');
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
      expect(Object.keys(real.funcoes).filter((nome) => nome.startsWith('aoEvento.')).sort()).toEqual([
        'aoEvento.arquivos.indiceMudou',
        'aoEvento.arvore.mudou',
        'aoEvento.avisos.novo',
        'aoEvento.editor.mudouNoDisco',
        'aoEvento.fechamento.pedido',
        'aoEvento.fechamento.sessaoEncerrando',
        'aoEvento.git.mudou',
        // F-18 (D-316): a visão do sino.
        'aoEvento.notificacoes.mudou',
        // F-17 (R-17.8): o andamento da procura de repositórios ("Procurando repositórios… <n> pastas").
        'aoEvento.pastas.progresso',
        'aoEvento.projetos.mudou',
        'aoEvento.terminais.mudou',
      ]);
      expect(real.ipc).toBe('undefined');
      expect(real.eletron).toBe('undefined');
    });

    it('um segundo argumento (nome de canal) é ignorado: a função continua no próprio canal', async () => {
      const resposta = await mimic.janela.evaluate(() => (window.mimic.app.versao as unknown as (entrada: unknown, canal: string) => Promise<unknown>)({}, 'terminais.listar'));
      expect(resposta).toMatchObject({ ok: true, valor: { versao: expect.any(String) } });
    });

    it('aoEvento.terminais.mudou entrega as abas do projeto do terminal e devolve a função que desliga', async () => {
      await mimic.janela.evaluate(() => {
        const w = window as unknown as { __mudancas: { id: string; estado: string }[]; __desligar: () => void };
        w.__mudancas = [];
        // Cada evento traz a lista inteira das abas do projeto (fatia 05): entram todas, com o estado da hora.
        w.__desligar = window.mimic.aoEvento.terminais.mudou((mudanca) => w.__mudancas.push(...mudanca.terminais.map(({ id, estado }) => ({ id, estado }))));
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

// A resposta compacta da árvore (D-146) é conferida no principal, pelo esquema de saída do canal, antes de sair para a
// interface: um tratador que devolvesse listas de tamanhos diferentes não chega à página. Sem janela: o registro do principal
// (o mesmo de `instalar.ts`) com o IPC trocado por um que guarda o ouvinte.
describe('esquema de saída da árvore no registro do principal', () => {
  it('CA-02.4: arvore.listarPasta recusa pelo esquema uma resposta com listas de tamanhos diferentes', async () => {
    const ouvintes = new Map<string, (evento: EventoDoIpc, entrada: unknown) => unknown>();
    const logs: Array<{ codigo: string; dados?: unknown }> = [];
    const registro = criarRegistro({
      ipc: { handle: (nome, ouvinte) => void ouvintes.set(nome, ouvinte) },
      remetenteValido: () => true,
      registrarLog: (evento) => void logs.push({ codigo: evento.codigo, dados: evento.dados }),
      alvosDeEvento: () => [],
    });
    let resposta: unknown = null;
    registro.registrarCanal(arvoreListarPasta, () => ({ ok: true, valor: resposta as never }));
    const evento: EventoDoIpc = { sender: { send: () => undefined, postMessage: () => undefined }, senderFrame: { url: 'app://bundle/index.html', parent: null } };
    const pedir = () => Promise.resolve(ouvintes.get('arvore.listarPasta')!(evento, { projetoId: 'p', pastaId: 'p', relativo: '' }));

    for (const desigual of [
      { total: 2, nomes: ['a', 'b'], tipos: ['arquivo'], links: ['nao', 'nao'] },
      { total: 2, nomes: ['a', 'b'], tipos: ['arquivo', 'arquivo'], links: ['nao'] },
      { total: 1, nomes: ['a'], tipos: ['arquivo', 'pasta'], links: ['nao', 'nao'] },
    ]) {
      resposta = desigual;
      expect(await pedir()).toMatchObject({ ok: false, erro: { codigo: 'INESPERADO' } });
    }
    expect(logs.filter((l) => l.codigo === 'canal.saida_invalida')).toHaveLength(3);
    // Controle: a mesma resposta com as três listas do mesmo tamanho passa.
    resposta = { total: 2, nomes: ['a', 'b'], tipos: ['arquivo', 'pasta'], links: ['nao', 'fora'] };
    expect(await pedir()).toEqual({ ok: true, valor: resposta });
  });
});
