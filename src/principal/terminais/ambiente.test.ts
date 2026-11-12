import { describe, expect, it } from 'vitest';
import { montarAmbiente } from './ambiente';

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
    const chaves = Object.keys(montarAmbiente(base));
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
    const env = montarAmbiente(base);
    expect(env.PATH).toBe('C:\\Windows\\System32');
    expect(env.USERPROFILE).toBe('C:\\Users\\alguem');
    expect(env.SystemRoot).toBe('C:\\Windows');
    expect(env.NODE_PATH).toBe('C:\\modulos');
  });

  it('o Windows não diferencia maiúsculas: NPM_CONFIG_X e Electron_Y também saem', () => {
    const env = montarAmbiente({ PATH: 'p', NPM_CONFIG_X: '1', Electron_Y: '2', node_env: 'x', Mimic_Z: '3' });
    expect(Object.keys(env)).toEqual(['PATH']);
  });

  it('NODE_OPTIONS e NODE_ENV saem só pelo nome exato; variáveis parecidas ficam', () => {
    const env = montarAmbiente({ PATH: 'p', NODE_OPTIONS: 'a', node_env: 'b', NODE_ENVIRONMENT_X: 'c', NODE_OPTIONS_FOO: 'd' });
    expect(Object.keys(env).sort()).toEqual(['NODE_ENVIRONMENT_X', 'NODE_OPTIONS_FOO', 'PATH']);
  });

  it('acrescenta o adicional por cima e descarta valores indefinidos', () => {
    const env = montarAmbiente({ PATH: 'p', FOO: 'base', SEM_VALOR: undefined }, { FOO: 'adicional', TERM_PROGRAM: 'Mimic' });
    expect(env).toEqual({ PATH: 'p', FOO: 'adicional', TERM_PROGRAM: 'Mimic' });
  });

  it('não altera o objeto de entrada', () => {
    const copia = { ...base };
    montarAmbiente(base);
    expect(base).toEqual(copia);
  });
});
