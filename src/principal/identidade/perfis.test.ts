import { describe, expect, it, vi } from 'vitest';
import type { EventoDeLog } from '../log/log';
import { perfilDasContasDaMigracao } from './conta-do-perfil';
import { casaOwner, donoDoRemoto, lerPerfis, ServicoDePerfis, validarGhdir, type DependenciasDePerfis, type LeituraDoArquivo } from './perfis';

const USUARIO = 'C:\\Users\\teste';
const DADOS = 'C:\\Users\\teste\\AppData\\Roaming\\Mimic';
const codificar = (texto: string): LeituraDoArquivo => ({ tipo: 'ok', bytes: new TextEncoder().encode(texto) });

interface Banco {
  deps: DependenciasDePerfis;
  conteudo: { atual: LeituraDoArquivo };
  projetos: { atual: string[] };
  eventos: EventoDeLog[];
  disparar(): void;
  pastasCriadas: string[];
  /** Pastas que existem, e o caminho real de cada uma (o que uma junção muda). */
  existentes: Map<string, string>;
}

function banco(texto: string | null, pastas: string[] = []): Banco {
  const existentes = new Map(pastas.map((p) => [p, p]));
  const conteudo = { atual: texto === null ? ({ tipo: 'ausente' } as LeituraDoArquivo) : codificar(texto) };
  const projetos = { atual: [] as string[] };
  const eventos: EventoDeLog[] = [];
  const pastasCriadas: string[] = [];
  let aoMudar = (): void => undefined;
  const deps: DependenciasDePerfis = {
    caminho: `${USUARIO}\\.config\\git-identidades\\perfis.conf`,
    lerArquivo: () => conteudo.atual,
    observar: (_c, fn) => {
      aoMudar = fn;
      return () => undefined;
    },
    inspecionarPasta: (c) => ({ existe: existentes.has(c), real: existentes.get(c) ?? c }),
    criarPasta: (c) => void pastasCriadas.push(c),
    registrar: (e) => void eventos.push(e),
    pastaDeDados: DADOS,
    pastaDoUsuario: USUARIO,
    pastasDeProjeto: () => projetos.atual,
  };
  return { deps, conteudo, projetos, eventos, disparar: () => aoMudar(), pastasCriadas, existentes };
}

describe('perfis.conf', () => {
  it('CA-17.20: perfis válidos aparecem e inválidos dizem linha e campo', () => {
    const texto = [
      '# comentário',
      '[perfil "bom"]',
      '\tnome = "Ana \\"Z\\" Souza"',
      '\temail = ana+x@exemplo.com',
      '\tghuser = ana',
      '\towner = Org-A',
      '\towner = org-b',
      '\tpasta = C:\\trabalho',
      '\tchave-desconhecida = x',
      '[perfil "acento"]',
      '  nome = José Conceição',
      '  email = jose=1@exemplo.com',
      '; outro comentário',
      '[perfil "sem-email"]',
      '  nome = Fulano',
      '[perfil "bom"]',
      '  nome = Repetido',
      '  email = r@exemplo.com',
      '[perfil "quebra"]',
      '  nome = "A\\nB"',
      '  email = q@exemplo.com',
      '[perfil "sem-arroba"]',
      '  email = semarroba',
      '[perfil "longo"]',
      `  nome = ${'x'.repeat(201)}`,
      '  email = l@exemplo.com',
    ].join('\r\n');
    const { perfis, invalidos } = lerPerfis(texto);
    expect(perfis.map((p) => p.nome)).toEqual(['bom', 'acento']);
    expect(perfis[0]).toMatchObject({ nomeDoAutor: 'Ana "Z" Souza', email: 'ana+x@exemplo.com', ghuser: 'ana', ghdir: null, owners: ['Org-A', 'org-b'] });
    expect(perfis[1]).toMatchObject({ nomeDoAutor: 'José Conceição', email: 'jose=1@exemplo.com' });
    expect(invalidos).toEqual([
      { linha: 14, campo: 'email', codigo: 'sem-email' },
      { linha: 16, campo: 'perfil', codigo: 'repetido' },
      { linha: 20, campo: 'nome', codigo: 'controle' },
      { linha: 23, campo: 'email', codigo: 'email-invalido' },
      { linha: 25, campo: 'nome', codigo: 'tamanho' },
    ]);
  });

  it('CA-17.20: arquivo de 70 KiB e binário são recusados inteiros', () => {
    const grande = banco(`[perfil "a"]\nemail = a@b.c\n${'#'.repeat(70 * 1024)}`);
    const servico = new ServicoDePerfis(grande.deps);
    expect(servico.lista()).toEqual([]);
    expect(servico.invalidos()).toEqual([{ linha: 0, campo: 'arquivo', codigo: 'arquivo-grande' }]);

    const binario = banco(null);
    binario.conteudo.atual = { tipo: 'ok', bytes: Uint8Array.from([0x5b, 0xff, 0xfe, 0x00, 0x80]) };
    const b = new ServicoDePerfis(binario.deps);
    expect(b.lista()).toEqual([]);
    expect(b.invalidos()).toEqual([{ linha: 0, campo: 'arquivo', codigo: 'ilegivel' }]);

    const nulo = banco(null);
    nulo.conteudo.atual = codificar('[perfil "a"]\nemail = a@b.c\n\u0000\n');
    const n = new ServicoDePerfis(nulo.deps);
    expect(n.lista()).toEqual([]);
    expect(n.invalidos()).toEqual([{ linha: 0, campo: 'arquivo', codigo: 'ilegivel' }]);

    const sem = new ServicoDePerfis(banco(null).deps);
    expect(sem.lista()).toEqual([]);
    expect(sem.invalidos()).toEqual([]);
  });

  it('CA-17.20: nenhum valor de perfil vai ao log', () => {
    const canario = 'canario-9f3a@exemplo.com';
    const b = banco(`[perfil "p"]\nnome = Canario Nome\nemail = ${canario}\nghuser = canario-login\nghdir = ~/canario-dir\n[perfil "q"]\nemail = semarroba-canario\n`);
    const espia = vi.spyOn(b.deps, 'registrar');
    const servico = new ServicoDePerfis(b.deps);
    servico.reler();
    const log = JSON.stringify([...b.eventos, ...espia.mock.calls]);
    expect(b.eventos.length).toBeGreaterThan(0);
    for (const valor of ['canario', 'Canario', 'exemplo.com']) expect(log).not.toContain(valor);
  });

  it('CA-17.7 e CA-17.27: ghdir recusado em cada caso', () => {
    const ctx = { pastaDoUsuario: USUARIO, pastasDeProjeto: ['C:\\Users\\teste\\projetos\\app'], pastaDeDados: DADOS, eReanalise: false, existe: true };
    expect(validarGhdir('C:\\Users\\teste\\.config\\gh-a', ctx)).toBe('ok');
    expect(validarGhdir('C:\\Users\\teste\\projetos\\app\\.gh', ctx)).toBe('em-projeto');
    expect(validarGhdir('C:\\Users\\teste\\projetos\\app', ctx)).toBe('em-projeto');
    expect(validarGhdir('C:\\Users\\teste\\AppData\\Roaming\\Mimic\\gh', { ...ctx, outrasPastasDoMimic: ['C:\\Users\\teste\\AppData\\Roaming\\Mimic'] })).toBe('em-dados');
    expect(validarGhdir('\\\\servidor\\share\\gh', ctx)).toBe('unc');
    expect(validarGhdir('//servidor/share/gh', ctx)).toBe('unc');
    expect(validarGhdir('\\\\?\\UNC\\servidor\\share', ctx)).toBe('unc');
    expect(validarGhdir('\\\\?\\C:\\Users\\teste\\gh', ctx)).toBe('dispositivo');
    expect(validarGhdir('\\\\.\\C:\\Users\\teste\\gh', ctx)).toBe('dispositivo');
    expect(validarGhdir('C:\\Users\\outro\\gh', ctx)).toBe('fora-do-usuario');
    expect(validarGhdir('C:\\Users\\teste-2\\gh', ctx)).toBe('fora-do-usuario');
    expect(validarGhdir('D:\\gh', ctx)).toBe('fora-do-usuario');
    expect(validarGhdir('gh-relativo', ctx)).toBe('fora-do-usuario');
    expect(validarGhdir(`${DADOS}\\gh-vazio`, ctx)).toBe('em-dados');
    expect(validarGhdir('C:\\Users\\teste\\.config\\gh-a', { ...ctx, eReanalise: true })).toBe('reanalise');
    expect(validarGhdir('C:\\Users\\teste\\.config\\gh-a', { ...ctx, existe: false })).toBe('inexistente');
    expect(validarGhdir('c:/users/TESTE/.config/gh-a', ctx)).toBe('ok');
  });

  it('CA-17.20: ghuser, owner e nome do perfil também recusam controle e tamanho', () => {
    const texto = ['[perfil "a"]', 'email = a@b.c', 'ghuser = "x\\ny"', '[perfil "b"]', 'email = b@b.c', `owner = ${'o'.repeat(201)}`, '[perfil "c"]', 'email = a b@c.d', `[perfil "${'n'.repeat(201)}"]`, 'email = d@b.c'].join('\n');
    const { perfis, invalidos } = lerPerfis(texto);
    expect(perfis).toEqual([]);
    expect(invalidos).toEqual([
      { linha: 3, campo: 'ghuser', codigo: 'controle' },
      { linha: 6, campo: 'owner', codigo: 'tamanho' },
      { linha: 8, campo: 'email', codigo: 'email-invalido' },
      { linha: 9, campo: 'perfil', codigo: 'tamanho' },
    ]);
  });

  it('CA-17.7: ghdir por junção (caminho real diferente) é recusado, também depois de lido (revalidado no uso)', () => {
    const PASTA_J = `${USUARIO}\\.config\\gh-j`;
    const PASTA_K = `${USUARIO}\\.config\\gh-k`;
    const texto = '[perfil "j"]\nemail = j@b.c\nghdir = ~/.config/gh-j\n[perfil "k"]\nemail = k@b.c\nghdir = ~/.config/gh-k\n';
    const b = banco(texto, [PASTA_J, PASTA_K]);
    b.existentes.set(PASTA_J, 'D:\\fora\\gh');
    const servico = new ServicoDePerfis(b.deps);
    expect(servico.lista().map((p) => p.nome)).toEqual(['k']);
    expect(servico.invalidos()).toEqual([{ linha: 3, campo: 'ghdir', codigo: 'ghdir-recusado' }]);

    // "k" era uma pasta comum na leitura e vira junção para dentro de um projeto, sem o perfis.conf mudar.
    b.projetos.atual = ['C:\\Users\\teste\\projetos\\app'];
    b.existentes.set(PASTA_K, 'C:\\Users\\teste\\projetos\\app\\gh');
    expect(servico.pastaDaConta('k')).toBe(`${DADOS}\\gh-vazio`);
    // ... ou é apagada.
    b.existentes.delete(PASTA_K);
    expect(servico.pastaDaConta('k')).toBe(`${DADOS}\\gh-vazio`);
  });

  it('CA-17.7 e CA-17.27: o serviço recusa o perfil com ghdir recusado, com linha e campo', () => {
    const b = banco(`[perfil "a"]\nemail = a@b.c\nghdir = ~/.config/gh-a\n[perfil "b"]\nemail = b@b.c\nghdir = ~/.config/nao-existe\n[perfil "c"]\nemail = c@b.c\nghdir = //srv/share/gh\n[perfil "d"]\nemail = d@b.c\nghdir =\n`, [`${USUARIO}\\.config\\gh-a`]);
    const servico = new ServicoDePerfis(b.deps);
    expect(servico.lista().map((p) => [p.nome, p.ghdir])).toEqual([['a', `${USUARIO}\\.config\\gh-a`], ['d', null]]);
    expect(servico.invalidos()).toEqual([
      { linha: 6, campo: 'ghdir', codigo: 'ghdir-recusado' },
      { linha: 9, campo: 'ghdir', codigo: 'ghdir-recusado' },
    ]);
  });
});

describe('dono do remoto', () => {
  it('donoDoRemoto e casaOwner com SSH e caixa diferente', () => {
    expect(donoDoRemoto('https://github.com/Dono/repo.git')).toBe('dono');
    expect(donoDoRemoto('https://usuario@github.com/Dono/repo')).toBe('dono');
    expect(donoDoRemoto('git@github.com:Dono/repo.git')).toBe('dono');
    expect(donoDoRemoto('ssh://git@github.com/Dono/repo.git')).toBe('dono');
    expect(donoDoRemoto('ssh://git@github.com:22/Dono/repo.git/')).toBe('dono');
    expect(donoDoRemoto('C:\\pasta\\repo')).toBeNull();
    expect(donoDoRemoto('https://github.com/so-dono')).toBeNull();
    expect(donoDoRemoto('')).toBeNull();
    expect(casaOwner(donoDoRemoto('git@github.com:Dono/repo.git') ?? '', ['DONO', 'outro'])).toBe(true);
    expect(casaOwner('dono', ['outro'])).toBe(false);
    expect(casaOwner('dono', [])).toBe(false);
  });
});

describe('serviço de perfis', () => {
  const ARQUIVO = '[perfil "a"]\nemail = a@b.c\nghdir = ~/.config/gh-a\n[perfil "b"]\nemail = b@b.c\n';
  const PASTA_A = `${USUARIO}\\.config\\gh-a`;

  it('CA-17.13 (serviço): a lista está pronta logo depois do construtor, sem evento do disco, para a pré-seleção da migração na partida', () => {
    const b = banco('[perfil "savant"]\nemail = e@savant.com\nghuser = eduardo-savant\n');
    // Nenhum aviso do disco chega: a leitura é a do construtor.
    const servico = new ServicoDePerfis({ ...b.deps, observar: () => () => undefined });
    expect(servico.lista().map((p) => p.nome)).toEqual(['savant']);
    expect(perfilDasContasDaMigracao(servico.lista(), ['Eduardo-Savant'])).toBe('savant');
  });

  it('pastaDaConta de perfil inválido ou sumido é gh-vazio', () => {
    const b = banco(`${ARQUIVO}[perfil "ruim"]\nnome = x\n`, [PASTA_A]);
    const servico = new ServicoDePerfis(b.deps);
    expect(b.pastasCriadas).toEqual([`${DADOS}\\gh-vazio`]);
    expect(servico.pastaDaConta(null)).toBeNull();
    expect(servico.pastaDaConta('a')).toBe(PASTA_A);
    expect(servico.pastaDaConta('b')).toBeNull();
    expect(servico.pastaDaConta('ruim')).toBe(`${DADOS}\\gh-vazio`);
    expect(servico.pastaDaConta('sumiu')).toBe(`${DADOS}\\gh-vazio`);
  });

  it('perfis.conf editado é relido e o perfil que sumiu sai da lista', () => {
    const b = banco(ARQUIVO, [PASTA_A]);
    const servico = new ServicoDePerfis(b.deps);
    const aviso = vi.fn();
    servico.aoMudar(aviso);
    expect(servico.lista().map((p) => p.nome)).toEqual(['a', 'b']);

    b.conteudo.atual = codificar('[perfil "b"]\nemail = b@b.c\n');
    b.disparar();
    expect(servico.lista().map((p) => p.nome)).toEqual(['b']);
    expect(servico.pastaDaConta('a')).toBe(`${DADOS}\\gh-vazio`);
    expect(aviso).toHaveBeenCalledTimes(1);

    b.disparar();
    expect(aviso).toHaveBeenCalledTimes(1);
  });

  it('ghdir que passa a ficar dentro de um projeto aberto é recusado ao abrir o projeto', () => {
    const b = banco(ARQUIVO, [PASTA_A]);
    const servico = new ServicoDePerfis(b.deps);
    const aviso = vi.fn();
    servico.aoMudar(aviso);
    expect(servico.pastaDaConta('a')).toBe(PASTA_A);

    b.projetos.atual = [`${USUARIO}\\.config`];
    servico.projetosMudaram();
    expect(servico.lista().map((p) => p.nome)).toEqual(['b']);
    expect(servico.invalidos()).toEqual([{ linha: 3, campo: 'ghdir', codigo: 'ghdir-recusado' }]);
    expect(servico.pastaDaConta('a')).toBe(`${DADOS}\\gh-vazio`);
    expect(aviso).toHaveBeenCalledTimes(1);
  });
});
