import { describe, expect, it } from 'vitest';
import type { TipoDeEvento } from '../../compartilhado/notificacoes';
import type { Leitura } from '../dados/armazem';
import { DONO_DO_AVISO, NotificacoesPadrao, REPOSITORIO_DO_AVISO, VERSAO_DO_AVISO, type Notificacoes } from '../dados/esquemas';
import { DONO, ETIQUETA_DE_VERSAO, REPOSITORIO } from '../github/executor-do-gh';
import type { EventoDoGithub } from './consulta-do-github';
import { RegistroDeAvisos } from './registro-de-avisos';

// O registro dos avisos (F-18, D-316) com um armazém em memória, um segredo fixo e um relógio controlado: nada espera de verdade.

const MIN = 60_000;
const DIA = 24 * 60 * MIN;
const T0 = Date.parse('2026-11-01T12:00:00Z');

/** Armazém em memória: guarda o valor entre registros (como o arquivo entre partidas) e conta as gravações. */
function armazemFalso(inicial: Notificacoes = NotificacoesPadrao, aviso?: Leitura<Notificacoes>['aviso']) {
  const estado = { valor: structuredClone(inicial), aviso, gravacoes: 0 };
  return {
    estado,
    async ler(): Promise<Leitura<Notificacoes>> {
      const lido = { valor: estado.valor, descartados: [], ...(estado.aviso ? { aviso: estado.aviso } : {}) };
      estado.aviso = undefined;
      return lido;
    },
    alterar(fn: (v: Notificacoes) => Notificacoes) {
      estado.valor = fn(estado.valor);
      estado.gravacoes += 1;
    },
  };
}

const segredoFixo = (byte = 7, novo = false) => ({ carregar: async () => ({ segredo: Buffer.alloc(32, byte), novo }) });

function montar(armazem = armazemFalso(), segredo = segredoFixo()) {
  const relogio = { agora: T0 };
  let id = 0;
  const registro = new RegistroDeAvisos({ armazem, segredo, agora: () => relogio.agora, idNovo: () => `aviso-${(id += 1)}` });
  return { registro, armazem, relogio };
}

const ev = (tipo: TipoDeEvento, id: string, quando: number | null, pr = 1, dono = 'org', nome = 'repo'): EventoDoGithub => ({ tipo, dono, nome, pr, id, quando });

describe('RegistroDeAvisos', () => {
  it('CA-18.5: primeira consulta com 40 eventos antigos não gera aviso e diz linha de base; evento novo depois gera', async () => {
    const { registro } = montar();
    await registro.carregar();
    const antigos = Array.from({ length: 40 }, (_, i) => ev('comentario', `c${i}`, T0 - (i + 1) * DIA, i + 1));
    expect(registro.aplicarConsulta('ana', T0, antigos)).toEqual({ novos: 0, linhaDeBase: true });
    expect(registro.avisos()).toEqual([]);

    const depois = T0 + 5 * MIN;
    expect(registro.aplicarConsulta('ana', depois, [...antigos, ev('aprovacao', 'r1', T0 + MIN, 3)])).toEqual({ novos: 1, linhaDeBase: false });
    expect(registro.avisos()).toHaveLength(1);
    expect(registro.avisos()[0]).toMatchObject({ tipo: 'github', dono: 'org', nome: 'repo', pr: 3, contagens: { aprovacao: 1 }, lido: false });
  });

  it('CA-18.4: o mesmo evento no ciclo seguinte e depois de recarregar não gera de novo; comentário de 40 dias num thread relido não gera', async () => {
    const { registro, armazem } = montar();
    await registro.carregar();
    registro.aplicarConsulta('ana', T0, []);
    const novo = ev('comentario', 'c1', T0 + MIN);
    expect(registro.aplicarConsulta('ana', T0 + 2 * MIN, [novo]).novos).toBe(1);
    expect(registro.aplicarConsulta('ana', T0 + 4 * MIN, [novo]).novos).toBe(0);

    const outro = montar(armazem);
    await outro.registro.carregar();
    expect(outro.registro.aplicarConsulta('ana', T0 + 6 * MIN, [novo])).toEqual({ novos: 0, linhaDeBase: false });
    expect(outro.registro.aplicarConsulta('ana', T0 + 8 * MIN, [ev('resposta', 'velho', T0 - 40 * DIA, 9)]).novos).toBe(0);
    // Dentro da folga de 10 minutos antes da marca ainda vale (relógios diferentes entre o Mimic e o GitHub).
    expect(outro.registro.aplicarConsulta('ana', T0 + 10 * MIN, [ev('resposta', 'folga', T0 + 8 * MIN - 9 * MIN, 9)]).novos).toBe(1);
    expect(outro.registro.avisos()).toHaveLength(2);
  });

  it('CA-18.6: três comentários e uma aprovação em 5 min viram um aviso com as contagens; o sexto minuto abre outro', async () => {
    const { registro } = montar();
    await registro.carregar();
    registro.aplicarConsulta('ana', T0, []);
    const eventos = [ev('comentario', 'c1', T0 + MIN), ev('comentario', 'c2', T0 + 2 * MIN), ev('aprovacao', 'a1', T0 + 3 * MIN), ev('comentario', 'c3', T0 + 6 * MIN)];
    expect(registro.aplicarConsulta('ana', T0 + 7 * MIN, eventos).novos).toBe(4);
    expect(registro.avisos()).toHaveLength(1);
    expect(registro.avisos()[0]).toMatchObject({ contagens: { comentario: 3, aprovacao: 1 }, inicio: new Date(T0 + MIN).toISOString(), atualizado: new Date(T0 + 6 * MIN).toISOString() });

    registro.aplicarConsulta('ana', T0 + 9 * MIN, [ev('comentario', 'c4', T0 + 7 * MIN)]);
    expect(registro.avisos()).toHaveLength(2);
    // Outra PR do mesmo repositório nunca entra no mesmo aviso.
    registro.aplicarConsulta('ana', T0 + 10 * MIN, [ev('comentario', 'c5', T0 + 7 * MIN, 2)]);
    expect(registro.avisos()).toHaveLength(3);
  });

  it('a chave inclui a PR: a mesma verificação (sem data) em duas PRs gera dois avisos, e repetida não gera de novo', async () => {
    const { registro } = montar();
    await registro.carregar();
    registro.aplicarConsulta('ana', T0, []);
    const id = `${'a'.repeat(40)}_FAILURE`;
    expect(registro.aplicarConsulta('ana', T0 + MIN, [ev('verificacao-falhou', id, null, 1), ev('verificacao-falhou', id, null, 2)]).novos).toBe(2);
    expect(registro.aplicarConsulta('ana', T0 + 30 * MIN, [ev('verificacao-falhou', id, null, 1)]).novos).toBe(0);
    // A outra conta tem a própria marca e as próprias chaves.
    expect(registro.aplicarConsulta('bia', T0 + 31 * MIN, [ev('verificacao-falhou', id, null, 1)]).linhaDeBase).toBe(true);
  });

  it('CA-18.19: evento novo num aviso lido o volta a não lido', async () => {
    const { registro } = montar();
    await registro.carregar();
    registro.aplicarConsulta('ana', T0, []);
    registro.aplicarConsulta('ana', T0 + 2 * MIN, [ev('comentario', 'c1', T0 + MIN)]);
    const [aviso] = registro.avisos();
    expect(registro.marcarLido(aviso!.id)).toBe(true);
    expect(registro.avisos()[0]!.lido).toBe(true);
    expect(registro.marcarLido('nao-existe')).toBe(false);
    registro.aplicarConsulta('ana', T0 + 4 * MIN, [ev('aprovacao', 'a1', T0 + 3 * MIN)]);
    expect(registro.avisos()).toHaveLength(1);
    expect(registro.avisos()[0]).toMatchObject({ lido: false, contagens: { comentario: 1, aprovacao: 1 } });
  });

  it('CA-18.15: com 200 avisos sai o lido mais antigo; todos não lidos, sai o mais antigo; marcarTodos zera', async () => {
    const { registro } = montar();
    await registro.carregar();
    registro.aplicarConsulta('ana', T0, []);
    const muitos = Array.from({ length: 200 }, (_, i) => ev('comentario', `c${i}`, T0 + i * 1_000, i + 1));
    registro.aplicarConsulta('ana', T0 + 10 * MIN, muitos);
    expect(registro.avisos()).toHaveLength(200);
    const porPr = (pr: number) => registro.avisos().find((a) => a.tipo === 'github' && a.pr === pr);
    registro.marcarLido(porPr(5)!.id);
    registro.marcarLido(porPr(7)!.id);

    registro.aplicarConsulta('ana', T0 + 11 * MIN, [ev('comentario', 'n1', T0 + 10 * MIN, 500)]);
    expect(registro.avisos()).toHaveLength(200);
    expect(porPr(5)).toBeUndefined();
    expect(porPr(7)).toBeDefined();
    expect(porPr(1)).toBeDefined();

    registro.aplicarConsulta('ana', T0 + 12 * MIN, [ev('comentario', 'n2', T0 + 11 * MIN, 501)]);
    expect(porPr(7)).toBeUndefined();
    registro.aplicarConsulta('ana', T0 + 13 * MIN, [ev('comentario', 'n3', T0 + 12 * MIN, 502)]);
    expect(registro.avisos()).toHaveLength(200);
    expect(porPr(1)).toBeUndefined();
    expect(porPr(2)).toBeDefined();

    registro.marcarTodos();
    expect(registro.avisos().filter((a) => !a.lido)).toHaveLength(0);
  });

  it('CA-18.17: a mesma versão gera um aviso só, também depois de recarregar', async () => {
    const { registro, armazem } = montar();
    await registro.carregar();
    registro.avisarVersao('1.4.0');
    registro.avisarVersao('1.4.0');
    registro.avisarVersao('v1.5.0');
    registro.avisarVersao('1.5.0; rm');
    expect(registro.avisos()).toEqual([expect.objectContaining({ tipo: 'versao', versao: '1.4.0', lido: false })]);

    const outro = montar(armazem);
    await outro.registro.carregar();
    outro.registro.avisarVersao('1.4.0');
    expect(outro.registro.avisos()).toHaveLength(1);
    // Também com o segredo novo (as chaves antigas não valem mais), o aviso guardado basta.
    const comSegredoNovo = montar(armazem, segredoFixo(9, true));
    await comSegredoNovo.registro.carregar();
    comSegredoNovo.registro.avisarVersao('1.4.0');
    expect(comSegredoNovo.registro.avisos()).toHaveLength(1);
    comSegredoNovo.registro.avisarVersao('1.5.0-beta.1');
    expect(comSegredoNovo.registro.avisos()).toHaveLength(2);
  });

  it('conta sem consulta há 8 dias vira linha de base', async () => {
    const { registro } = montar();
    await registro.carregar();
    registro.aplicarConsulta('ana', T0, []);
    const depois = T0 + 8 * DIA;
    expect(registro.aplicarConsulta('ana', depois, [ev('comentario', 'c1', depois - MIN)])).toEqual({ novos: 0, linhaDeBase: true });
    expect(registro.aplicarConsulta('ana', depois + 2 * MIN, [ev('comentario', 'c1', depois - MIN), ev('comentario', 'c2', depois + MIN)])).toEqual({
      novos: 1,
      linhaDeBase: false,
    });
  });

  it('segredo novo com o arquivo intacto vira linha de base para todas as contas', async () => {
    const { registro, armazem } = montar();
    await registro.carregar();
    registro.aplicarConsulta('ana', T0, []);
    registro.aplicarConsulta('bia', T0, []);
    const vistos = [ev('comentario', 'c1', T0 + MIN), ev('aprovacao', 'a1', T0 + MIN, 2)];
    registro.aplicarConsulta('ana', T0 + 2 * MIN, vistos);
    registro.aplicarConsulta('bia', T0 + 2 * MIN, vistos);
    expect(registro.avisos()).toHaveLength(4);

    const outro = montar(armazem, segredoFixo(9, true));
    await outro.registro.carregar();
    expect(outro.registro.aplicarConsulta('ana', T0 + 4 * MIN, vistos)).toEqual({ novos: 0, linhaDeBase: true });
    expect(outro.registro.aplicarConsulta('bia', T0 + 4 * MIN, [...vistos, ev('comentario', 'c9', T0 + 3 * MIN)])).toEqual({ novos: 0, linhaDeBase: true });
    // Os avisos antigos continuam; nada se repetiu.
    expect(outro.registro.avisos()).toHaveLength(4);
    expect(outro.registro.aplicarConsulta('ana', T0 + 6 * MIN, vistos).novos).toBe(0);
  });

  it.each(['reiniciado', 'recuperado', 'versao-mais-nova', 'ilegivel'] as const)('armazém com aviso %s vira linha de base para todas as contas, e os avisos guardados ficam', async (aviso) => {
    const { registro, armazem } = montar();
    await registro.carregar();
    registro.aplicarConsulta('ana', T0, []);
    registro.aplicarConsulta('ana', T0 + 2 * MIN, [ev('comentario', 'c1', T0 + MIN)]);
    armazem.estado.aviso = aviso;
    const outro = montar(armazem);
    await outro.registro.carregar();
    expect(outro.registro.avisos()).toHaveLength(1);
    expect(outro.registro.aplicarConsulta('ana', T0 + 4 * MIN, [ev('comentario', 'c2', T0 + 3 * MIN)])).toEqual({ novos: 0, linhaDeBase: true });
  });

  it('a folga da marca é de 10 minutos exatos: no limite vale, 1 ms antes não', async () => {
    const { registro } = montar();
    await registro.carregar();
    registro.aplicarConsulta('ana', T0, []);
    expect(registro.aplicarConsulta('ana', T0 + MIN, [ev('comentario', 'fora', T0 - 10 * MIN - 1)]).novos).toBe(0);
    expect(registro.aplicarConsulta('ana', T0 + 2 * MIN, [ev('comentario', 'dentro', T0 + MIN - 10 * MIN)]).novos).toBe(1);
  });

  it('o teto de 200 nunca tira o aviso criado na mesma chamada', async () => {
    const { registro } = montar();
    await registro.carregar();
    registro.aplicarConsulta('ana', T0, []);
    registro.aplicarConsulta('ana', T0 + 20 * MIN, Array.from({ length: 200 }, (_, i) => ev('comentario', `c${i}`, T0 + 15 * MIN + i * 1_000, i + 1)));
    // Dentro da folga e mais antigo que todos os guardados (todos não lidos).
    expect(registro.aplicarConsulta('ana', T0 + 22 * MIN, [ev('comentario', 'velho', T0 + 11 * MIN, 999)]).novos).toBe(1);
    expect(registro.avisos()).toHaveLength(200);
    expect(registro.avisos().some((a) => a.tipo === 'github' && a.pr === 999)).toBe(true);
    expect(registro.avisos().some((a) => a.tipo === 'github' && a.pr === 1)).toBe(false);
  });

  it('as expressões de dono e repositório do esquema são as do executor do gh', () => {
    expect(DONO_DO_AVISO.source).toBe(DONO.source);
    expect(REPOSITORIO_DO_AVISO.source).toBe(REPOSITORIO.source);
    expect(`v${VERSAO_DO_AVISO.source.slice(1)}`).toBe(ETIQUETA_DE_VERSAO.source.replace('^v', 'v'));
  });

  it('uma gravação por chamada (nenhuma quando nada muda); chaves sem uso há 30 dias saem; contaChave não revela o login', async () => {
    const { registro, armazem, relogio } = montar();
    await registro.carregar();
    const antes = armazem.estado.gravacoes;
    const login = 'Canario-Login-Q';
    registro.aplicarConsulta(login, T0, [ev('comentario', 'c1', T0 - MIN), ev('comentario', 'c2', T0 - MIN)]);
    expect(armazem.estado.gravacoes - antes).toBe(1);
    expect(Object.keys(armazem.estado.valor.chaves)).toHaveLength(2);
    registro.marcarTodos();
    registro.avisarVersao('2.0.0');
    registro.avisarVersao('2.0.0');
    expect(armazem.estado.gravacoes - antes).toBe(2);

    relogio.agora = T0 + 31 * DIA;
    registro.aplicarConsulta(login, T0 + 31 * DIA, [ev('comentario', 'c2', T0 - MIN)]);
    // c1 saiu; c2 foi renovada; a da versão saiu também.
    expect(Object.keys(armazem.estado.valor.chaves)).toHaveLength(1);

    const chave = registro.contaChave(login);
    expect(chave).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(chave).toBe(registro.contaChave(login.toLowerCase()));
    expect(JSON.stringify(armazem.estado.valor).toLowerCase()).not.toContain('canario');
  });

  it('aoMudar avisa a cada mudança dos avisos e para depois de cancelado', async () => {
    const { registro } = montar();
    await registro.carregar();
    let vezes = 0;
    const parar = registro.aoMudar(() => (vezes += 1));
    registro.aplicarConsulta('ana', T0, []);
    registro.aplicarConsulta('ana', T0 + 2 * MIN, [ev('comentario', 'c1', T0 + MIN)]);
    registro.marcarTodos();
    expect(vezes).toBe(2);
    parar();
    registro.avisarVersao('1.0.0');
    expect(vezes).toBe(2);
  });
});
