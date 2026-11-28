import { EventEmitter } from 'node:events';
import { describe, expect, it } from 'vitest';
import { iniciarLoginDoGh, type SubirLogin } from './login-do-gh';

function processoDeMentira() {
  const filho = Object.assign(new EventEmitter(), { stdout: new EventEmitter(), stderr: new EventEmitter(), kill: () => true });
  return filho;
}

describe('login do gh por perfil (F-17)', () => {
  it('CA-17.27: Entrar roda o login com a pasta do perfil e GH_BROWSER e BROWSER neutros', () => {
    const chamadas: Array<{ args: readonly string[]; env: Record<string, string | undefined> }> = [];
    const filho = processoDeMentira();
    const subir: SubirLogin = (_arquivo, args, opcoes) => {
      chamadas.push({ args, env: opcoes.env });
      return filho;
    };
    const resultados: string[] = [];
    const codigos: string[] = [];
    iniciarLoginDoGh(
      'C:\\gh\\gh.exe',
      'C:\\Users\\eu\\.gh-savant',
      { aoCodigo: (c) => codigos.push(c), aoTerminar: (r) => resultados.push(r) },
      { subir, ambiente: { SystemRoot: 'C:\\Windows', GH_TOKEN: 'herdado', GH_CONFIG_DIR: 'C:\\outra' } },
    );
    expect(chamadas).toHaveLength(1);
    const { args, env } = chamadas[0]!;
    expect(args.slice(0, 2)).toEqual(['auth', 'login']);
    expect(env.GH_CONFIG_DIR).toBe('C:\\Users\\eu\\.gh-savant');
    expect(env.GH_BROWSER).toBe('cmd /c exit');
    expect(env.BROWSER).toBe('cmd /c exit');
    expect(env.GH_TOKEN).toBeUndefined();
    filho.stderr.emit('data', Buffer.from('! First copy your one-time code: ABCD-1234'));
    filho.emit('exit', 0);
    expect(codigos).toEqual(['ABCD-1234']);
    expect(resultados).toEqual(['conectado']);
  });

  it('perfil sem pasta própria: o login vai à pasta padrão do gh (sem GH_CONFIG_DIR)', () => {
    let visto: Record<string, string | undefined> = {};
    iniciarLoginDoGh('C:\\gh\\gh.exe', null, { aoCodigo: () => undefined, aoTerminar: () => undefined }, {
      subir: (_a, _args, opcoes) => {
        visto = opcoes.env;
        return processoDeMentira();
      },
      ambiente: { SystemRoot: 'C:\\Windows', GH_CONFIG_DIR: 'C:\\outra' },
    });
    expect(visto.GH_CONFIG_DIR).toBeUndefined();
  });
});
