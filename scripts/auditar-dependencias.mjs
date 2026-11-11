// Auditoria de dependências, separada da verificação porque precisa de rede.
import { spawnSync } from 'node:child_process';

const resultado = spawnSync('npm audit --audit-level=high', { encoding: 'utf8', shell: true });
process.stdout.write(resultado.stdout ?? '');
const erro = resultado.stderr ?? '';

if (resultado.status === 0) {
  console.log('Auditoria concluída: nenhuma vulnerabilidade alta ou crítica.');
} else if (/ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ETIMEDOUT|ENETUNREACH|audit endpoint returned an error|network/i.test(erro)) {
  process.stderr.write(erro);
  console.error('\nNão foi possível consultar o registro do npm. A auditoria precisa de rede; conecte-se e rode de novo.');
  process.exit(2);
} else {
  process.stderr.write(erro);
  console.error('\nA auditoria encontrou vulnerabilidades de nível alto ou crítico (veja acima).');
  process.exit(1);
}
