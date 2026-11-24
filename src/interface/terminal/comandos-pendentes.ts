// O comando que cada terminal recém-criado ainda vai receber (D-258), escrito pela sessão assim que ela se anexa. Sem
// dependências: a sessão do terminal importa daqui sem puxar a ponte da janela.
const pendentes = new Map<string, string>();

export function deixarComandoPendente(terminalId: string, comando: string): void {
  pendentes.set(terminalId, comando);
}

/** Devolve (e esquece) o comando pendente do terminal, se houver. */
export function tomarComandoPendente(terminalId: string): string | undefined {
  const comando = pendentes.get(terminalId);
  pendentes.delete(terminalId);
  return comando;
}
