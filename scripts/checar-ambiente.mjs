// Confere o ambiente de desenvolvimento do Mimic. Saída em pt-BR, sem dependências.
import { execFileSync, execSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

function executar(comando, argumentos) {
  return execFileSync(comando, argumentos, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
}

function versaoDe(comando, argumentos = ['--version']) {
  try {
    return executar(comando, argumentos);
  } catch {
    return null;
  }
}

/** Estado do Smart App Control: 1 ligado, 2 avaliação, 0 desligado, null se ilegível. */
export function estadoSmartAppControl() {
  try {
    const saida = executar('reg', [
      'query',
      'HKLM\\SYSTEM\\CurrentControlSet\\Control\\CI\\Policy',
      '/v',
      'VerifiedAndReputablePolicyState',
    ]);
    const achado = /VerifiedAndReputablePolicyState\s+REG_DWORD\s+0x([0-9a-f]+)/i.exec(saida);
    return achado ? Number.parseInt(achado[1], 16) : null;
  } catch {
    return null;
  }
}

/** Devolve { problemas, avisos, informacoes } sem imprimir nada. */
export function checarAmbiente() {
  const problemas = [];
  const avisos = [];
  const informacoes = [];

  const node = process.versions.node;
  if (/^24\.22\./.test(node)) informacoes.push(`Node ${node}`);
  else problemas.push(`Node ${node} em uso; o Mimic exige a série 24.22.x (arquivo .nvmrc).`);

  let npm = null;
  try {
    npm = execSync('npm --version', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    // npm ausente: reportado abaixo
  }
  if (npm && /^11\./.test(npm)) informacoes.push(`npm ${npm}`);
  else problemas.push(`npm ${npm ?? 'não encontrado'}; o Mimic exige o npm 11.`);

  const git = versaoDe('git');
  if (git) informacoes.push(git);
  else problemas.push('git não está no PATH.');

  const pwsh = versaoDe('pwsh', ['-NoProfile', '-Command', '$PSVersionTable.PSVersion.ToString()']);
  if (pwsh && /^7\./.test(pwsh)) informacoes.push(`pwsh ${pwsh}`);
  else problemas.push(`pwsh 7 não está no PATH (encontrado: ${pwsh ?? 'nada'}).`);

  const sac = estadoSmartAppControl();
  if (sac === 1) informacoes.push('Smart App Control ligado');
  else if (sac === null) avisos.push('Não foi possível ler o estado do Smart App Control; as provas que dependem dele vão falhar.');
  else avisos.push(`Smart App Control com estado ${sac} (esperado 1, ligado); as provas que dependem dele vão falhar.`);

  return { problemas, avisos, informacoes };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { problemas, avisos, informacoes } = checarAmbiente();
  for (const linha of informacoes) console.log(`ok: ${linha}`);
  for (const linha of avisos) console.warn(`aviso: ${linha}`);
  for (const linha of problemas) console.error(`erro: ${linha}`);
  if (problemas.length > 0) {
    console.error('Ambiente fora do esperado. Corrija os itens acima e rode de novo.');
    process.exit(1);
  }
}
