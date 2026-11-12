/** Opções de linha de comando que abrem depuração remota ou inspetor (D-098). */
export const OPCOES_DE_DEPURACAO = [
  '--inspect',
  '--inspect-brk',
  '--inspect-port',
  '--remote-debugging-port',
  '--remote-debugging-pipe',
  '--remote-allow-origins',
] as const;

/** Verdadeiro se algum argumento é uma das opções acima, com ou sem `=valor`. Não olha o que vem depois de `--`. */
export function temOpcaoDeDepuracao(argumentos: readonly string[]): boolean {
  for (const argumento of argumentos) {
    if (argumento === '--') break;
    const nome = argumento.split('=')[0] ?? '';
    if ((OPCOES_DE_DEPURACAO as readonly string[]).includes(nome)) return true;
  }
  return false;
}

/** Só os artefatos de teste e de desenvolvimento aceitam depuração; o de uso diário encerra. */
export function deveRecusarDepuracao(entrada: { teste: boolean; desenvolvimento: boolean; argv: readonly string[]; execArgv: readonly string[] }): boolean {
  if (entrada.teste || entrada.desenvolvimento) return false;
  return temOpcaoDeDepuracao(entrada.argv) || temOpcaoDeDepuracao(entrada.execArgv);
}
