# Mede a memória privada (PrivateMemorySize64) da árvore de processos de uma raiz, uma vez por segundo.
# Escreve uma linha JSON por amostra: { t: ms desde 1970, total: bytes, itens: [{ p, n, b }] }.
# A árvore é redescoberta a cada 5 s (processos novos aparecem no máximo 5 s depois de nascer).
param([Parameter(Mandatory = $true)][int]$Raiz)

$ErrorActionPreference = 'SilentlyContinue'
$ids = New-Object System.Collections.Generic.HashSet[int]
$ultimaDescoberta = [DateTime]::MinValue

while ($true) {
  $inicio = [DateTime]::UtcNow
  if (($inicio - $ultimaDescoberta).TotalSeconds -ge 5) {
    $todos = Get-CimInstance Win32_Process -Property ProcessId, ParentProcessId
    $filhos = @{}
    foreach ($p in $todos) {
      if (-not $filhos.ContainsKey([int]$p.ParentProcessId)) { $filhos[[int]$p.ParentProcessId] = New-Object System.Collections.Generic.List[int] }
      $filhos[[int]$p.ParentProcessId].Add([int]$p.ProcessId)
    }
    $ids.Clear()
    $fila = New-Object System.Collections.Generic.Queue[int]
    $fila.Enqueue($Raiz)
    while ($fila.Count -gt 0) {
      $atual = $fila.Dequeue()
      if (-not $ids.Add($atual)) { continue }
      if ($filhos.ContainsKey($atual)) { foreach ($f in $filhos[$atual]) { $fila.Enqueue($f) } }
    }
    $ultimaDescoberta = $inicio
  }
  $processos = @(Get-Process -Id @($ids) -ErrorAction SilentlyContinue)
  $total = 0
  $itens = foreach ($p in $processos) { $total += $p.PrivateMemorySize64; @{ p = $p.Id; n = $p.ProcessName; b = $p.PrivateMemorySize64 } }
  $amostra = @{ t = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds(); total = $total; itens = @($itens) }
  [Console]::Out.WriteLine(($amostra | ConvertTo-Json -Compress -Depth 4))
  $gasto = ([DateTime]::UtcNow - $inicio).TotalMilliseconds
  if ($gasto -lt 1000) { Start-Sleep -Milliseconds (1000 - [int]$gasto) }
}
