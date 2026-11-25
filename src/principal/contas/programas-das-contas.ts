// D-277: acha o executável de cada provedor e roda o login dele. Como o Kaiser (D-264): só entradas absolutas do PATH fora
// das pastas de projeto e nunca o `.cmd` do npm (que exigiria shell). O Codex instalado pelo npm põe o executável nativo
// dentro do pacote `@openai/codex`.
import { execFile, spawn } from 'node:child_process';
import { join } from 'node:path';
import type { IdDoProvedor } from '../../compartilhado/contas/contrato';
import { existeArquivo } from '../arquivos/existe-executavel';
import { localizarClaude } from '../kaiser/localizar-claude';
import { ambienteDoClaude } from '../kaiser/sessoes-do-kaiser';
import { registrar } from '../log/log';
import { entradasConfiaveisDoPath } from '../terminais/resolver-shell';
import type { ProcessoDeLogin } from './servico-de-contas';

const PASTA_DO_CODEX_NO_NPM = ['node_modules', '@openai', 'codex'];
const BINARIO_DO_CODEX = ['vendor', 'x86_64-pc-windows-msvc', 'codex', 'codex.exe'];

export function candidatosDoCodex(path: string, pastasDeProjeto: readonly string[]): string[] {
  const candidatos: string[] = [];
  for (const entrada of entradasConfiaveisDoPath(path, pastasDeProjeto)) {
    candidatos.push(join(entrada, 'codex.exe'));
    candidatos.push(join(entrada, ...PASTA_DO_CODEX_NO_NPM, ...BINARIO_DO_CODEX));
    candidatos.push(join(entrada, ...PASTA_DO_CODEX_NO_NPM, 'node_modules', '@openai', 'codex-win32-x64', ...BINARIO_DO_CODEX));
  }
  return [...new Set(candidatos)];
}

export async function localizarPrograma(provedor: IdDoProvedor, path: string, pastasDeProjeto: readonly string[], perfil: string | undefined, existe = existeArquivo): Promise<string | null> {
  if (provedor === 'claude') return localizarClaude(path, pastasDeProjeto, perfil, existe);
  for (const caminho of candidatosDoCodex(path, pastasDeProjeto)) {
    if (await existe(caminho)) return caminho;
  }
  return null;
}

/** Roda o login do programa sem janela; o próprio programa abre o navegador e espera a volta dele. */
export function subirLoginDeVerdade(programa: string, args: readonly string[], variaveis: Record<string, string>): ProcessoDeLogin {
  const filho = spawn(programa, [...args], { env: { ...ambienteDoClaude(process.env), ...variaveis }, shell: false, windowsHide: true, stdio: ['pipe', 'ignore', 'ignore'] });
  let terminou = false;
  const retornos: Array<(codigo: number | null) => void> = [];
  const terminar = (codigo: number | null) => {
    if (terminou) return;
    terminou = true;
    registrar({ nivel: 'info', origem: 'contas', codigo: 'contas.login_terminou', dados: { estado: codigo ?? -1 } });
    for (const retorno of retornos) retorno(codigo);
  };
  filho.on('exit', (codigo) => terminar(codigo));
  filho.on('error', () => terminar(null));
  return {
    aoTerminar(retorno) {
      if (terminou) retorno(null);
      else retornos.push(retorno);
    },
    parar() {
      if (terminou || filho.pid === undefined) return;
      const taskkill = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'taskkill.exe');
      execFile(taskkill, ['/PID', String(filho.pid), '/T', '/F'], { shell: false, windowsHide: true, timeout: 3_000 }, (erro) => {
        if (erro) filho.kill();
      });
    },
  };
}
