import { describe, expect, it } from 'vitest';
import type { VisaoDosProjetos } from '../../compartilhado/projetos/visao';
import { contaDoProjeto } from '../identidade/conta-do-perfil';
import { ServicoDePerfis, type LeituraDoArquivo } from '../identidade/perfis';
import { montarAmbiente } from './ambiente';

const SEM_CONTA = { pasta: null };

describe('montarAmbiente', () => {
  const base: NodeJS.ProcessEnv = {
    PATH: 'C:\\Windows\\System32',
    USERPROFILE: 'C:\\Users\\alguem',
    SystemRoot: 'C:\\Windows',
    ELECTRON_RUN_AS_NODE: '1',
    ELECTRON_ENABLE_LOGGING: '1',
    NODE_OPTIONS: '--inspect',
    NODE_ENV: 'production',
    NODE_PATH: 'C:\\modulos',
    CHROME_DESKTOP: 'x.desktop',
    VITE_ALGUMA: 'v',
    npm_config_cache: 'C:\\cache',
    npm_lifecycle_event: 'dev',
    MIMIC_PASTA_DADOS: 'C:\\dados',
    MIMIC_EXECUCAO_TESTE: 'abc',
  };

  it('remove cada prefixo da lista', () => {
    const chaves = Object.keys(montarAmbiente(base, {}, SEM_CONTA));
    const proibidas = [
      'ELECTRON_RUN_AS_NODE',
      'ELECTRON_ENABLE_LOGGING',
      'NODE_OPTIONS',
      'NODE_ENV',
      'CHROME_DESKTOP',
      'VITE_ALGUMA',
      'npm_config_cache',
      'npm_lifecycle_event',
      'MIMIC_PASTA_DADOS',
      'MIMIC_EXECUCAO_TESTE',
    ];
    for (const proibida of proibidas) expect(chaves).not.toContain(proibida);
  });

  it('mantém PATH, USERPROFILE e o que não está na lista', () => {
    const env = montarAmbiente(base, {}, SEM_CONTA);
    expect(env.PATH).toBe('C:\\Windows\\System32');
    expect(env.USERPROFILE).toBe('C:\\Users\\alguem');
    expect(env.SystemRoot).toBe('C:\\Windows');
    expect(env.NODE_PATH).toBe('C:\\modulos');
  });

  it('o Windows não diferencia maiúsculas: NPM_CONFIG_X e Electron_Y também saem', () => {
    const env = montarAmbiente({ PATH: 'p', NPM_CONFIG_X: '1', Electron_Y: '2', node_env: 'x', Mimic_Z: '3' }, {}, SEM_CONTA);
    expect(Object.keys(env)).toEqual(['PATH']);
  });

  it('NODE_OPTIONS e NODE_ENV saem só pelo nome exato; variáveis parecidas ficam', () => {
    const env = montarAmbiente({ PATH: 'p', NODE_OPTIONS: 'a', node_env: 'b', NODE_ENVIRONMENT_X: 'c', NODE_OPTIONS_FOO: 'd' }, {}, SEM_CONTA);
    expect(Object.keys(env).sort()).toEqual(['NODE_ENVIRONMENT_X', 'NODE_OPTIONS_FOO', 'PATH']);
  });

  it('acrescenta o adicional por cima e descarta valores indefinidos', () => {
    const env = montarAmbiente({ PATH: 'p', FOO: 'base', SEM_VALOR: undefined }, { FOO: 'adicional', TERM_PROGRAM: 'Mimic' }, SEM_CONTA);
    expect(env).toEqual({ PATH: 'p', FOO: 'adicional', TERM_PROGRAM: 'Mimic' });
  });

  it('não altera o objeto de entrada', () => {
    const copia = { ...base };
    montarAmbiente(base, {}, SEM_CONTA);
    expect(base).toEqual(copia);
  });
});

describe('montarAmbiente: a conta do gh do perfil (R-17.12, CA-17.6)', () => {
  const herdado: NodeJS.ProcessEnv = {
    PATH: 'p',
    GH_CONFIG_DIR: 'C:\\Users\\alguem\\gh-do-mimic',
    GH_TOKEN: 'gho_do_mimic',
    github_token: 'ghp_do_mimic',
    Gh_Enterprise_Token: 'ghe_do_mimic',
    GH_HOST: 'empresa.exemplo',
    GH_PAGER: 'less',
  };

  it('os cinco nomes do gh herdados saem, em qualquer caixa, e sem pasta GH_CONFIG_DIR não é definida', () => {
    const env = montarAmbiente(herdado, {}, { pasta: null });
    expect(Object.keys(env).sort()).toEqual(['GH_PAGER', 'PATH']);
  });

  it('com pasta, GH_CONFIG_DIR é a pasta da conta e nada do token herdado passa', () => {
    const env = montarAmbiente(herdado, {}, { pasta: 'C:\\Users\\alguem\\.config\\gh-a' });
    expect(env.GH_CONFIG_DIR).toBe('C:\\Users\\alguem\\.config\\gh-a');
    expect(Object.keys(env).filter((n) => n.toUpperCase() === 'GH_CONFIG_DIR')).toEqual(['GH_CONFIG_DIR']);
    expect(Object.values(env).join('\n')).not.toMatch(/gho_|ghp_|ghe_|empresa\.exemplo/);
  });

  it('o adicional não traz conta nem credencial do gh por cima', () => {
    const env = montarAmbiente({ PATH: 'p' }, { GH_TOKEN: 'x', gh_config_dir: 'C:\\outra', TERM_PROGRAM: 'Mimic' }, { pasta: 'C:\\conta' });
    expect(env).toEqual({ PATH: 'p', TERM_PROGRAM: 'Mimic', GH_CONFIG_DIR: 'C:\\conta' });
  });
});

describe('contaDoProjeto: a conta do gh do workspace do projeto (R-17.12)', () => {
  const USUARIO = 'C:\\Users\\teste';
  const DADOS = 'C:\\Users\\teste\\AppData\\Roaming\\Mimic';
  const GH_A = `${USUARIO}\\.config\\gh-a`;
  const PROJETO_P3 = `${USUARIO}\\projetos\\p3`;
  const texto = ['[perfil "a"]', 'email = a@b.c', 'ghdir = ~/.config/gh-a', '[perfil "sem-pasta"]', 'email = s@b.c', '[perfil "recusado"]', 'email = r@b.c', `ghdir = ~/projetos/p3/gh`, ''].join('\n');
  const existentes = new Set([GH_A, `${PROJETO_P3}\\gh`]);
  const perfis = new ServicoDePerfis({
    caminho: `${USUARIO}\\perfis.conf`,
    lerArquivo: (): LeituraDoArquivo => ({ tipo: 'ok', bytes: new TextEncoder().encode(texto) }),
    observar: () => () => undefined,
    inspecionarPasta: (c) => ({ existe: existentes.has(c), real: c }),
    criarPasta: () => undefined,
    registrar: () => undefined,
    pastaDeDados: DADOS,
    pastaDoUsuario: USUARIO,
    pastasDeProjeto: () => [PROJETO_P3],
  });
  const workspace = (id: string, perfil: string | null) => ({ id, perfil }) as VisaoDosProjetos['workspaces'][number];
  const projeto = (id: string, workspaceId: string) => ({ id, workspaceId }) as VisaoDosProjetos['projetos'][number];
  const visao = {
    workspaces: [workspace('w-a', 'a'), workspace('w-nenhum', null), workspace('w-sem', 'sem-pasta'), workspace('w-rec', 'recusado'), workspace('w-sumiu', 'nao-existe')],
    projetos: [projeto('p-a', 'w-a'), projeto('p-nenhum', 'w-nenhum'), projeto('p-sem', 'w-sem'), projeto('p-rec', 'w-rec'), projeto('p-sumiu', 'w-sumiu'), projeto('p-orfao', 'w-inexistente')],
  };

  it('perfil válido com ghdir: a pasta dele; "Nenhum" e perfil sem ghdir: sem pasta (a padrão do gh)', () => {
    expect(contaDoProjeto(perfis, visao, 'p-a')).toEqual({ perfil: 'a', pasta: GH_A });
    expect(contaDoProjeto(perfis, visao, 'p-nenhum')).toEqual({ perfil: null, pasta: null });
    expect(contaDoProjeto(perfis, visao, 'p-sem')).toEqual({ perfil: 'sem-pasta', pasta: null });
  });

  it('CA-17.27: perfil inválido dá gh-vazio: ghdir recusado (dentro de projeto aberto) e perfil que sumiu, também no ambiente do terminal', () => {
    const vazia = `${DADOS}\\gh-vazio`;
    expect(contaDoProjeto(perfis, visao, 'p-rec')).toEqual({ perfil: 'recusado', pasta: vazia });
    expect(contaDoProjeto(perfis, visao, 'p-sumiu')).toEqual({ perfil: 'nao-existe', pasta: vazia });
    const env = montarAmbiente({ PATH: 'p', GH_CONFIG_DIR: `${PROJETO_P3}\\gh`, GH_TOKEN: 't' }, {}, contaDoProjeto(perfis, visao, 'p-rec'));
    expect(env).toEqual({ PATH: 'p', GH_CONFIG_DIR: vazia });
  });

  it('CA-17.27: projeto da visão cujo workspace não está na visão falha fechado: a pasta vazia, nunca a conta padrão do gh', () => {
    const conta = contaDoProjeto(perfis, visao, 'p-orfao');
    expect(conta).toEqual({ perfil: null, pasta: `${DADOS}\\gh-vazio` });
    expect(montarAmbiente({ PATH: 'p', GH_TOKEN: 't' }, {}, conta)).toEqual({ PATH: 'p', GH_CONFIG_DIR: `${DADOS}\\gh-vazio` });
  });

  it('projeto que não está na visão: sem perfil e sem pasta', () => {
    expect(contaDoProjeto(perfis, visao, 'desconhecido')).toEqual({ perfil: null, pasta: null });
  });
});
