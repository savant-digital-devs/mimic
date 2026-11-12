/**
 * Nomes (sem prefixo, em minúsculas) das opções que abrem ou preparam depuração remota ou inspetor (D-098).
 * Conferido por experimento no Electron 45.3.0 (Windows): `inspect`, `inspect-brk`, `inspect-brk-node`,
 * `remote-debugging-port` e `inspect-publish-uid` junto de `inspect` abrem porta; as demais (`inspect-port`,
 * `debug-port`, `remote-debugging-address`, `remote-debugging-pipe`, `remote-allow-origins`) não abriram sozinhas,
 * mas modificam ou habilitam o canal e ficam na lista: recusar a mais é aceitável, recusar a menos não.
 */
export const NOMES_DE_DEPURACAO = [
  'inspect',
  'inspect-brk',
  'inspect-brk-node',
  'inspect-port',
  'inspect-publish-uid',
  'debug-port',
  'remote-debugging-port',
  'remote-debugging-pipe',
  'remote-debugging-address',
  'remote-allow-origins',
] as const;

const CONJUNTO = new Set<string>(NOMES_DE_DEPURACAO);

/** Prefixos de opção que o Chromium/Node aceitam no Windows: `--`, `-` e `/`. */
function semPrefixo(argumento: string): string {
  if (argumento.startsWith('--')) return argumento.slice(2);
  if (argumento.startsWith('-') || argumento.startsWith('/')) return argumento.slice(1);
  return argumento;
}

function eOpcaoDeDepuracao(argumento: string): boolean {
  if (!/^[-/]/.test(argumento) || argumento.startsWith('---')) return false;
  const corpo = semPrefixo(argumento).toLowerCase();
  const corte = corpo.indexOf('=');
  const nome = corte < 0 ? corpo : corpo.slice(0, corte);
  if (CONJUNTO.has(nome)) return true;
  // `--js-flags=--inspect...` repassa a opção ao V8/Node.
  return nome === 'js-flags' && corte >= 0 && corpo.slice(corte + 1).includes('inspect');
}

/**
 * Verdadeiro se algum argumento é uma opção de depuração: prefixo `--`, `-` ou `/`, qualquer caixa, com ou sem
 * `=valor`. Não olha o que vem depois de `--` isolado (o Electron também o trata como fim das opções).
 */
export function temOpcaoDeDepuracao(argumentos: readonly string[]): boolean {
  for (const argumento of argumentos) {
    if (argumento === '--') break;
    if (eOpcaoDeDepuracao(argumento)) return true;
  }
  return false;
}

/** Só os artefatos de teste e de desenvolvimento aceitam depuração; o de uso diário encerra. */
export function deveRecusarDepuracao(entrada: { teste: boolean; desenvolvimento: boolean; argv: readonly string[]; execArgv: readonly string[] }): boolean {
  if (entrada.teste || entrada.desenvolvimento) return false;
  return temOpcaoDeDepuracao(entrada.argv) || temOpcaoDeDepuracao(entrada.execArgv);
}
