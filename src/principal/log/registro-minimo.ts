/* eslint-disable no-restricted-imports -- Provisório: a tarefa 11 troca este arquivo pelo módulo de log (rotação 5 MB x 3, redação). */
import { appendFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Registro mínimo e provisório: uma linha JSON em `<pasta de dados>\logs\mimic.log`. Só o principal chama.
 * A tarefa 11 substitui por rotação e redação; até lá, nunca passe conteúdo de arquivo, de terminal,
 * da área de transferência nem variáveis de ambiente.
 */
export function registrar(pastaDados: string, nivel: 'info' | 'erro', evento: string, dados: Record<string, string | number | boolean> = {}): void {
  const pasta = join(pastaDados, 'logs');
  mkdirSync(pasta, { recursive: true });
  appendFileSync(join(pasta, 'mimic.log'), `${JSON.stringify({ t: new Date().toISOString(), nivel, evento, ...dados })}\n`);
}
