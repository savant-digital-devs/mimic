import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { TipoDeEvento } from '../../../src/compartilhado/notificacoes';
import type { Cifra } from '../../../src/principal/contexto/cofre-do-clickup';
import { Armazem } from '../../../src/principal/dados/armazem';
import { arquivoDeSegredo } from '../../../src/principal/dados/arquivo-de-segredo';
import { EsquemaNotificacoes, MIGRACOES_NOTIFICACOES, NotificacoesPadrao, VERSAO_NOTIFICACOES, type Notificacoes } from '../../../src/principal/dados/esquemas';
import type { EventoDoGithub } from '../../../src/principal/notificacoes/consulta-do-github';
import { RegistroDeAvisos } from '../../../src/principal/notificacoes/registro-de-avisos';
import { segredoDosAvisos } from '../../../src/principal/notificacoes/segredo-dos-avisos';
import { pastaTemporaria } from '../../apoio/temporaria';

// `notificacoes.json` (F-18) pelo Armazem de verdade num disco temporário, com o segredo dos avisos no arquivo de segredo de
// verdade e uma cifra falsa no lugar do `safeStorage` (a de "outra conta do Windows" recusa decifrar).

const MIN = 60_000;
const T0 = Date.parse('2026-11-01T12:00:00Z');
const LOGIN = 'Canario-Login-7f3a';
const imediato = () => Promise.resolve();

let pasta: string;
beforeEach(() => {
  pasta = pastaTemporaria('mimic-notificacoes-');
});
afterEach(() => rmSync(pasta, { recursive: true, force: true }));

const arquivo = () => join(pasta, 'dados', 'notificacoes.json');

/** Cifra falsa: "cifra" com um prefixo da conta do Windows; a de outra conta não decifra. */
const cifraDa = (conta: string): Cifra => ({
  disponivel: () => true,
  cifrar: (texto) => Buffer.from(`${conta}:${texto}`, 'utf8'),
  decifrar(bytes) {
    const texto = bytes.toString('utf8');
    if (!texto.startsWith(`${conta}:`)) throw new Error('outra conta');
    return texto.slice(conta.length + 1);
  },
});

/** Uma partida do Mimic: armazém e segredo de verdade, registro carregado. */
async function partida(cifra: Cifra = cifraDa('eu')) {
  const armazem = new Armazem<Notificacoes>(arquivo(), EsquemaNotificacoes, NotificacoesPadrao, VERSAO_NOTIFICACOES, MIGRACOES_NOTIFICACOES, { esperar: imediato });
  let id = 0;
  const registro = new RegistroDeAvisos({
    armazem,
    segredo: segredoDosAvisos(arquivoDeSegredo(pasta, 'notificacoes.bin'), cifra),
    agora: () => T0 + 30 * MIN,
    idNovo: () => `aviso-${(id += 1)}`,
  });
  await registro.carregar();
  return { armazem, registro };
}

const ev = (tipo: TipoDeEvento, id: string, quando: number | null, pr = 1): EventoDoGithub => ({ tipo, dono: 'org', nome: 'repo', pr, id, quando });
const VISTOS = [ev('comentario', 'c1', T0 + MIN), ev('comentario', 'c2', T0 + 2 * MIN), ev('aprovacao', 'a1', T0 + 3 * MIN), ev('verificacao-falhou', `${'b'.repeat(40)}_FAILURE`, null, 2)];

/** Primeira partida: linha de base, os eventos vistos viram avisos, e tudo vai ao disco. */
async function primeiraPartida() {
  const { armazem, registro } = await partida();
  registro.aplicarConsulta(LOGIN, T0, []);
  expect(registro.aplicarConsulta(LOGIN, T0 + 5 * MIN, VISTOS).novos).toBe(4);
  await armazem.descarregar();
  return registro.avisos();
}

describe('notificacoes.json (F-18)', () => {
  it('CA-18.5: notificacoes.json apagado vale como linha de base', async () => {
    await primeiraPartida();
    rmSync(arquivo(), { force: true });
    rmSync(`${arquivo()}.bak`, { force: true });
    const { registro } = await partida();
    expect(registro.aplicarConsulta(LOGIN, T0 + 10 * MIN, [...VISTOS, ev('comentario', 'c3', T0 + 9 * MIN)])).toEqual({ novos: 0, linhaDeBase: true });
    expect(registro.avisos()).toEqual([]);
  });

  it('notificacoes.json corrompido com o segredo intacto vira linha de base sem repetir', async () => {
    await primeiraPartida();
    // Uma partida que lê o arquivo bom guarda a cópia `.bak`.
    await partida();
    writeFileSync(arquivo(), '{ corrompido');
    // Só o arquivo corrompido: a cópia da última leitura boa volta, mas pode ser antiga; linha de base, e nada se repete.
    const recuperado = await partida();
    expect(recuperado.registro.avisos()).toHaveLength(2);
    expect(recuperado.registro.aplicarConsulta(LOGIN, T0 + 10 * MIN, VISTOS)).toEqual({ novos: 0, linhaDeBase: true });
    await recuperado.armazem.descarregar();

    writeFileSync(arquivo(), '{ corrompido');
    writeFileSync(`${arquivo()}.bak`, 'também');
    const { registro } = await partida();
    expect(registro.aplicarConsulta(LOGIN, T0 + 12 * MIN, VISTOS)).toEqual({ novos: 0, linhaDeBase: true });
    expect(registro.aplicarConsulta(LOGIN, T0 + 14 * MIN, VISTOS).novos).toBe(0);
    expect(registro.avisos()).toEqual([]);
  });

  it('notificacoes.json corrompido com um .bak antigo vira linha de base sem repetir o que a sessão seguinte viu', async () => {
    await primeiraPartida();
    // A partida lê o arquivo bom (guarda o `.bak`) e, depois disso, vê eventos novos que só vão ao arquivo principal.
    const { armazem, registro } = await partida();
    const daSessao = [ev('comentario', 'c8', T0 + 8 * MIN, 3), ev('aprovacao', 'a8', T0 + 9 * MIN, 4)];
    expect(registro.aplicarConsulta(LOGIN, T0 + 10 * MIN, [...VISTOS, ...daSessao]).novos).toBe(2);
    await armazem.descarregar();
    writeFileSync(arquivo(), '{ corrompido');

    const seguinte = await partida();
    expect(seguinte.registro.aplicarConsulta(LOGIN, T0 + 12 * MIN, [...VISTOS, ...daSessao])).toEqual({ novos: 0, linhaDeBase: true });
    expect(seguinte.registro.aplicarConsulta(LOGIN, T0 + 14 * MIN, [...VISTOS, ...daSessao]).novos).toBe(0);
  });

  it('segredo ilegível (outra conta do Windows) com o arquivo intacto vira linha de base sem repetir', async () => {
    const antes = await primeiraPartida();
    const { armazem, registro } = await partida(cifraDa('outra'));
    expect(registro.aplicarConsulta(LOGIN, T0 + 10 * MIN, VISTOS)).toEqual({ novos: 0, linhaDeBase: true });
    expect(registro.avisos()).toEqual(antes);
    await armazem.descarregar();
    // O segredo novo foi gravado: a partida seguinte, na mesma conta, segue dele sem nova linha de base.
    const seguinte = await partida(cifraDa('outra'));
    expect(seguinte.registro.aplicarConsulta(LOGIN, T0 + 12 * MIN, VISTOS)).toEqual({ novos: 0, linhaDeBase: false });
  });

  it('CA-18.22: as contagens voltam iguais depois de reabrir o armazém', async () => {
    const antes = await primeiraPartida();
    expect(antes.map((a) => (a.tipo === 'github' ? a.contagens : null))).toEqual([{ comentario: 2, aprovacao: 1 }, { 'verificacao-falhou': 1 }]);
    const { registro } = await partida();
    expect(registro.avisos()).toEqual(antes);
  });

  it('CA-18.7: canário do login da conta não aparece em notificacoes.json', async () => {
    await primeiraPartida();
    const texto = readFileSync(arquivo(), 'utf8').toLowerCase();
    expect(texto).toContain('"avisos"');
    expect(texto).not.toContain(LOGIN.toLowerCase());
    expect(texto).not.toContain('canario');
  });
});
