import { criarLog, type Log } from '../log/log';

// Adaptador dos chamadores antigos (evento + dados livres) para o log de `../log/log`: mesmo arquivo, mesma rotação e mesmo
// corte. Os chamadores migram aos poucos para `registrar({ nivel, origem, codigo, dados })`; os testes de ponta a ponta
// ainda leem o campo `evento` e as chaves livres destas linhas.
const logs = new Map<string, Log>();

export function registrar(pastaDados: string, nivel: 'info' | 'erro', evento: string, dados: Record<string, string | number | boolean> = {}): void {
  let log = logs.get(pastaDados);
  if (!log) logs.set(pastaDados, (log = criarLog(pastaDados)));
  log.registrarLegado(nivel, evento, dados);
}
