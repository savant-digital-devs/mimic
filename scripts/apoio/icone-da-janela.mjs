// Mede o ícone que o Windows associa à janela de um processo (WM_GETICON / ícone da classe) e o compara, pela cor média
// ponderada pela transparência, com o ícone do Mimic (.ico) e com o ícone embutido no executável (o do Electron).
// Não substitui olhar a barra de tarefas (o Explorer desenha a partir do AppUserModelID e do atalho), mas prova que a
// janela carrega um ícone próprio e que ele é o do Mimic.
import { spawnSync } from 'node:child_process';

const SCRIPT = `
param([int]$ProcessId, [string]$Ico, [string]$Exe)
Add-Type -AssemblyName System.Drawing
Add-Type -TypeDefinition @'
using System; using System.Runtime.InteropServices; using System.Text; using System.Collections.Generic;
public static class Jan {
  public delegate bool Cb(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumWindows(Cb c, IntPtr l);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern IntPtr SendMessage(IntPtr h, int m, IntPtr w, IntPtr l);
  [DllImport("user32.dll", EntryPoint="GetClassLongPtrW")] public static extern IntPtr GetClassLongPtr(IntPtr h, int i);
  public static IntPtr Achar(uint pid) { IntPtr r = IntPtr.Zero; EnumWindows((h, l) => { uint p; GetWindowThreadProcessId(h, out p); if (p == pid && IsWindowVisible(h)) { var s = new StringBuilder(256); GetWindowText(h, s, 256); if (s.ToString() == "Mimic Labs") { r = h; return false; } } return true; }, IntPtr.Zero); return r; }
}
'@
function Media($icone) {
  $b = $icone.ToBitmap(); $r = 0.0; $g = 0.0; $bl = 0.0; $pesos = 0.0
  for ($x = 0; $x -lt $b.Width; $x++) { for ($y = 0; $y -lt $b.Height; $y++) { $c = $b.GetPixel($x, $y); $a = $c.A / 255.0; $r += $c.R * $a; $g += $c.G * $a; $bl += $c.B * $a; $pesos += $a } }
  if ($pesos -eq 0) { return $null }
  return @([math]::Round($r / $pesos, 1), [math]::Round($g / $pesos, 1), [math]::Round($bl / $pesos, 1))
}
$h = [Jan]::Achar([uint32]$ProcessId)
$saida = @{ janela = ($h -ne [IntPtr]::Zero); grande = $null; pequeno = $null; classe = $null; mimic = $null; executavel = $null }
if ($h -ne [IntPtr]::Zero) {
  foreach ($par in @(@('grande', 1), @('pequeno', 0))) {
    $i = [Jan]::SendMessage($h, 0x7F, [IntPtr]$par[1], [IntPtr]::Zero)
    if ($i -ne [IntPtr]::Zero) { $saida[$par[0]] = Media ([System.Drawing.Icon]::FromHandle($i)) }
  }
  $c = [Jan]::GetClassLongPtr($h, -14)
  if ($c -ne [IntPtr]::Zero) { $saida.classe = Media ([System.Drawing.Icon]::FromHandle($c)) }
}
$saida.mimic = Media (New-Object System.Drawing.Icon($Ico, 32, 32))
$saida.executavel = Media ([System.Drawing.Icon]::ExtractAssociatedIcon($Exe))
ConvertTo-Json -Compress $saida
`;

/** { janela, grande, pequeno, classe, mimic, executavel }: cada ícone como [R, G, B] médios, ou null. */
export function medirIconeDaJanela(pid, arquivoIco, executavel) {
  const resultado = spawnSync(
    'pwsh',
    ['-NoProfile', '-NonInteractive', '-Command', `& { ${SCRIPT} } -ProcessId ${pid} -Ico '${arquivoIco}' -Exe '${executavel}'`],
    { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 },
  );
  if (resultado.status !== 0) throw new Error(`medição do ícone falhou: ${resultado.stderr || resultado.stdout}`);
  return JSON.parse(resultado.stdout.trim());
}

export function distanciaDeCor(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}
