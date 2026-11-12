// Leitura do log de integridade de código do Windows (Microsoft-Windows-CodeIntegrity/Operational).
// É legível sem administrador. Eventos que contam como bloqueio ou auditoria de bloqueio:
//   3033 e 3034: arquivo carregado sem o nível de assinatura exigido (bloqueio e auditoria);
//   3076 e 3077: política de integridade de código (inclusive a do Smart App Control) bloqueou ou auditou o arquivo.
import { execFileSync } from 'node:child_process';
import { realpathSync } from 'node:fs';

export const EVENTOS_DE_BLOQUEIO = [3033, 3034, 3076, 3077];

/** 1 = ligado, 2 = avaliação, 0 = desligado, null = ilegível. */
export function estadoSmartAppControl() {
  try {
    const saida = execFileSync('reg', ['query', 'HKLM\\SYSTEM\\CurrentControlSet\\Control\\CI\\Policy', '/v', 'VerifiedAndReputablePolicyState'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    const achado = /VerifiedAndReputablePolicyState\s+REG_DWORD\s+0x([0-9a-f]+)/i.exec(saida);
    return achado ? Number.parseInt(achado[1], 16) : null;
  } catch {
    return null;
  }
}

/** Eventos de bloqueio e de auditoria registrados a partir de `desde` (Date). [{ id, hora, mensagem }] */
export function eventosDeBloqueioDesde(desde) {
  const comando =
    `$d=[DateTimeOffset]::FromUnixTimeMilliseconds(${Math.floor(desde.getTime())}).LocalDateTime; ` +
    `$e=@(Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-CodeIntegrity/Operational'; Id=${EVENTOS_DE_BLOQUEIO.join(',')}; StartTime=$d} -ErrorAction SilentlyContinue | ForEach-Object { [pscustomobject]@{ id=$_.Id; hora=$_.TimeCreated.ToUniversalTime().ToString('o'); mensagem=($_.Message -replace '\\s+',' ') } }); ` +
    `ConvertTo-Json -InputObject $e -Compress`;
  const saida = execFileSync('pwsh', ['-NoProfile', '-NonInteractive', '-Command', comando], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).trim();
  return saida === '' ? [] : JSON.parse(saida);
}

/** Dos eventos, os que citam algum caminho dentro de `pasta` (o Windows escreve \Device\HarddiskVolumeN\... no lugar da letra). */
export function eventosParaPasta(eventos, pasta) {
  // O log traz o caminho longo; uma pasta em formato curto 8.3 (EDUARD~1) nunca casaria e a prova passaria em silêncio.
  const semUnidade = canonica(pasta).replace(/^[A-Za-z]:/, '').replace(/\//g, '\\').toLowerCase();
  return eventos.filter((evento) => evento.mensagem.toLowerCase().includes(semUnidade));
}

/** Caminho canônico (nome longo) se a pasta existe; senão, o próprio texto. */
function canonica(pasta) {
  try {
    return realpathSync.native(pasta);
  } catch {
    return pasta;
  }
}
