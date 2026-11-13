# Entrada real do sistema para o grupo entrada-real (plano 03, tarefa 10; auditoria B1; regra do 00-indice.md).
# Envia mouse por SendInput em coordenadas físicas de tela. ANTES de cada entrada confere que a janela de primeiro plano
# (GetForegroundWindow) e a janela sob o ponto (WindowFromPoint, subida até a raiz) são a janela do Mimic (-Hwnd); se não
# forem, sai com código 3 sem enviar nada. Saída: uma linha JSON com o resultado. Códigos: 0 ok, 1 falha, 2 preparo recusado
# (DPI, layout não instalado), 3 recusado pela conferência (nada foi enviado, ou, num arrasto já começado, só o botão foi
# solto), 4 o layout de teclado não voltou ao anterior (altGrTecla).
param(
  [Parameter(Mandatory = $true)][ValidateSet('conferir', 'mover', 'clicar', 'duploClique', 'arrastar', 'altGrTecla')][string]$Acao,
  [Parameter(Mandatory = $true)][long]$Hwnd,
  [Parameter(Mandatory = $true)][int]$X,
  [Parameter(Mandatory = $true)][int]$Y,
  [int]$X2 = 0,
  [int]$Y2 = 0,
  [int]$Passos = 20,
  # altGrTecla: o layout de teclado da janela (KLID; ABNT2 = 00010416) e a tecla virtual apertada com o AltGr (0x32 = "2").
  [string]$Layout = '00010416',
  [int]$Vk = 0x32
)

$ErrorActionPreference = 'Stop'

Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;

public static class EntradaMimic {
  [StructLayout(LayoutKind.Sequential)] public struct PONTO { public int X; public int Y; }
  [StructLayout(LayoutKind.Sequential)] public struct MOUSEINPUT { public int dx; public int dy; public uint mouseData; public uint dwFlags; public uint time; public IntPtr dwExtraInfo; }
  [StructLayout(LayoutKind.Sequential)] public struct KEYBDINPUT { public ushort wVk; public ushort wScan; public uint dwFlags; public uint time; public IntPtr dwExtraInfo; }
  [StructLayout(LayoutKind.Explicit)] public struct UNIAO { [FieldOffset(0)] public MOUSEINPUT mi; [FieldOffset(0)] public KEYBDINPUT ki; }
  [StructLayout(LayoutKind.Sequential)] public struct INPUT { public uint type; public UNIAO u; }

  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern IntPtr WindowFromPoint(PONTO ponto);
  [DllImport("user32.dll")] public static extern IntPtr GetAncestor(IntPtr hwnd, uint flags);
  [DllImport("user32.dll")] public static extern int GetSystemMetrics(int indice);
  [DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr contexto);
  [DllImport("user32.dll")] public static extern IntPtr GetThreadDpiAwarenessContext();
  [DllImport("user32.dll")] public static extern bool AreDpiAwarenessContextsEqual(IntPtr a, IntPtr b);
  [DllImport("user32.dll", SetLastError = true)] public static extern uint SendInput(uint quantos, INPUT[] entradas, int tamanho);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr LoadKeyboardLayout(string klid, uint flags);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr hwnd, uint msg, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hwnd, IntPtr pid);
  [DllImport("user32.dll")] public static extern IntPtr GetKeyboardLayout(uint thread);
  [DllImport("user32.dll")] public static extern int GetKeyboardLayoutList(int quantos, IntPtr[] lista);
  [DllImport("user32.dll")] public static extern bool UnloadKeyboardLayout(IntPtr hkl);
  [DllImport("user32.dll")] public static extern uint MapVirtualKey(uint codigo, uint tipo);

  const uint GA_ROOT = 2;
  const uint MOUSEEVENTF_MOVE = 0x0001, MOUSEEVENTF_LEFTDOWN = 0x0002, MOUSEEVENTF_LEFTUP = 0x0004;
  const uint MOUSEEVENTF_VIRTUALDESK = 0x4000, MOUSEEVENTF_ABSOLUTE = 0x8000;

  // Coordenadas físicas: o processo precisa ser ciente de DPI por monitor, senão o Windows escala o ponto.
  // Devolve se o processo ficou (ou já estava) ciente de DPI por monitor v2. Se o pwsh vier com outra ciência pelo
  // manifesto, a chamada falha e as coordenadas seriam virtualizadas: o script recusa (código 2) em vez de mirar errado.
  public static bool CienteDeDpi() {
    IntPtr porMonitorV2 = new IntPtr(-4);
    SetProcessDpiAwarenessContext(porMonitorV2);
    return AreDpiAwarenessContextsEqual(GetThreadDpiAwarenessContext(), porMonitorV2);
  }

  public static long Raiz(IntPtr hwnd) { return hwnd == IntPtr.Zero ? 0 : GetAncestor(hwnd, GA_ROOT).ToInt64(); }
  public static long PrimeiroPlano() { return Raiz(GetForegroundWindow()); }
  public static long SobOPonto(int x, int y) { PONTO p; p.X = x; p.Y = y; return Raiz(WindowFromPoint(p)); }

  static INPUT Mouse(int x, int y, uint botao) {
    int vx = GetSystemMetrics(76), vy = GetSystemMetrics(77), vw = GetSystemMetrics(78), vh = GetSystemMetrics(79);
    INPUT e = new INPUT();
    e.type = 0;
    e.u.mi.dx = (int)Math.Round((x - vx) * 65535.0 / Math.Max(1, vw - 1));
    e.u.mi.dy = (int)Math.Round((y - vy) * 65535.0 / Math.Max(1, vh - 1));
    e.u.mi.dwFlags = MOUSEEVENTF_MOVE | MOUSEEVENTF_ABSOLUTE | MOUSEEVENTF_VIRTUALDESK | botao;
    return e;
  }

  public static void Enviar(int x, int y, uint botao) {
    INPUT[] entradas = new INPUT[] { Mouse(x, y, botao) };
    if (SendInput(1, entradas, Marshal.SizeOf(typeof(INPUT))) != 1) throw new Exception("SendInput falhou: " + Marshal.GetLastWin32Error());
  }
  public static void Mover(int x, int y) { Enviar(x, y, 0); }

  // Teclado (altGrTecla): o layout é o da thread da janela; o pedido de troca vai à janela por WM_INPUTLANGCHANGEREQUEST.
  const uint KEYEVENTF_EXTENDEDKEY = 0x0001, KEYEVENTF_KEYUP = 0x0002, WM_INPUTLANGCHANGEREQUEST = 0x0050;
  const uint KLF_NOTELLSHELL = 0x0080, MAPVK_VK_TO_VSC = 0;
  const ushort VK_RMENU = 0xA5;
  public static long LayoutDaJanela(long hwnd) { return GetKeyboardLayout(GetWindowThreadProcessId(new IntPtr(hwnd), IntPtr.Zero)).ToInt64(); }
  // Os layouts já carregados na sessão, para saber se o pedido carregou um novo (que então é descarregado no fim).
  public static long[] LayoutsCarregados() {
    int n = GetKeyboardLayoutList(0, null);
    IntPtr[] lista = new IntPtr[Math.Max(n, 0)];
    if (n > 0) GetKeyboardLayoutList(n, lista);
    long[] saida = new long[lista.Length];
    for (int i = 0; i < lista.Length; i++) saida[i] = lista[i].ToInt64();
    return saida;
  }
  // Carrega (sem avisar o shell, para não entrar na lista do usuário) e devolve o HKL do layout pedido; 0 se não existir.
  public static long CarregarLayout(string klid) { return LoadKeyboardLayout(klid, KLF_NOTELLSHELL).ToInt64(); }
  public static void PedirLayout(long hwnd, long hkl) { PostMessage(new IntPtr(hwnd), WM_INPUTLANGCHANGEREQUEST, IntPtr.Zero, new IntPtr(hkl)); }
  public static bool Descarregar(long hkl) { return UnloadKeyboardLayout(new IntPtr(hkl)); }
  // Com o código de varredura (wScan) preenchido, o Chromium monta `KeyboardEvent.code`; sem ele, `code` pode vir vazio.
  static INPUT Tecla(ushort vk, uint flags) {
    INPUT e = new INPUT();
    e.type = 1;
    e.u.ki.wVk = vk;
    e.u.ki.wScan = (ushort)MapVirtualKey(vk, MAPVK_VK_TO_VSC);
    e.u.ki.dwFlags = flags;
    return e;
  }
  // AltGr é o Alt da direita (varredura 0x38, tecla estendida); o Windows acrescenta o Ctrl esquerdo nos layouts com AltGr.
  public static void AltGrMais(ushort vk) {
    INPUT[] entradas = new INPUT[] {
      Tecla(VK_RMENU, KEYEVENTF_EXTENDEDKEY), Tecla(vk, 0), Tecla(vk, KEYEVENTF_KEYUP), Tecla(VK_RMENU, KEYEVENTF_EXTENDEDKEY | KEYEVENTF_KEYUP)
    };
    if (SendInput((uint)entradas.Length, entradas, Marshal.SizeOf(typeof(INPUT))) != entradas.Length) throw new Exception("SendInput falhou: " + Marshal.GetLastWin32Error());
  }
  public static void Apertar(int x, int y) { Enviar(x, y, MOUSEEVENTF_LEFTDOWN); }
  public static void Soltar(int x, int y) { Enviar(x, y, MOUSEEVENTF_LEFTUP); }
}
'@

if (-not [EntradaMimic]::CienteDeDpi()) {
  [Console]::Out.WriteLine((@{ ok = $false; motivo = 'dpi'; mensagem = 'o processo não ficou ciente de DPI por monitor (v2): coordenadas físicas não são confiáveis; nada foi enviado' } | ConvertTo-Json -Compress))
  exit 2
}

function Sair([int]$codigo, [hashtable]$dados) {
  $dados['primeiroPlano'] = [EntradaMimic]::PrimeiroPlano()
  [Console]::Out.WriteLine(($dados | ConvertTo-Json -Compress))
  exit $codigo
}

# A conferência: primeiro plano e janela sob o ponto têm de ser a do Mimic. Sem isso, nada é enviado.
function Conferir([int]$px, [int]$py, [bool]$comPonto = $true) {
  $frente = [EntradaMimic]::PrimeiroPlano()
  if ($frente -ne $Hwnd) { Sair 3 @{ ok = $false; motivo = 'primeiro-plano'; esperado = $Hwnd } }
  if ($comPonto) {
    $sob = [EntradaMimic]::SobOPonto($px, $py)
    if ($sob -ne $Hwnd) { Sair 3 @{ ok = $false; motivo = 'sob-o-ponto'; esperado = $Hwnd; sobOPonto = $sob; x = $px; y = $py } }
  }
}

switch ($Acao) {
  'conferir' {
    Sair 0 @{ ok = $true; sobOPonto = [EntradaMimic]::SobOPonto($X, $Y) }
  }
  'mover' {
    Conferir $X $Y
    [EntradaMimic]::Mover($X, $Y)
  }
  'clicar' {
    Conferir $X $Y
    [EntradaMimic]::Mover($X, $Y)
    Start-Sleep -Milliseconds 60
    Conferir $X $Y
    [EntradaMimic]::Apertar($X, $Y)
    [EntradaMimic]::Soltar($X, $Y)
  }
  'duploClique' {
    Conferir $X $Y
    [EntradaMimic]::Mover($X, $Y)
    Start-Sleep -Milliseconds 60
    Conferir $X $Y
    [EntradaMimic]::Apertar($X, $Y)
    [EntradaMimic]::Soltar($X, $Y)
    Start-Sleep -Milliseconds 40
    Conferir $X $Y
    [EntradaMimic]::Apertar($X, $Y)
    [EntradaMimic]::Soltar($X, $Y)
  }
  'arrastar' {
    Conferir $X $Y
    [EntradaMimic]::Mover($X, $Y)
    Start-Sleep -Milliseconds 80
    Conferir $X $Y
    [EntradaMimic]::Apertar($X, $Y)
    Start-Sleep -Milliseconds 80
    for ($i = 1; $i -le $Passos; $i++) {
      $px = [int][Math]::Round($X + ($X2 - $X) * $i / $Passos)
      $py = [int][Math]::Round($Y + ($Y2 - $Y) * $i / $Passos)
      # Durante o arrasto só o primeiro plano é conferido (a janela anda junto com o ponto). Se outra janela tomar a frente,
      # o botão é solto onde está (nada fica apertado) e o arrasto para.
      if ([EntradaMimic]::PrimeiroPlano() -ne $Hwnd) {
        [EntradaMimic]::Soltar($px, $py)
        Sair 3 @{ ok = $false; motivo = 'primeiro-plano-durante-o-arrasto'; esperado = $Hwnd; passo = $i }
      }
      [EntradaMimic]::Mover($px, $py)
      Start-Sleep -Milliseconds 15
    }
    Start-Sleep -Milliseconds 80
    [EntradaMimic]::Soltar($X2, $Y2)
  }
  'altGrTecla' {
    # O teclado vai para a janela de primeiro plano: a conferência é a mesma (primeiro plano e janela sob o ponto do foco).
    Conferir $X $Y
    $anterior = [EntradaMimic]::LayoutDaJanela($Hwnd)
    $carregados = [EntradaMimic]::LayoutsCarregados()
    $pedido = [EntradaMimic]::CarregarLayout($Layout)
    if ($pedido -eq 0) { Sair 2 @{ ok = $false; motivo = 'layout-ausente'; layout = $Layout; mensagem = 'layout não instalado; nada foi enviado' } }
    $carregadoAgora = -not ($carregados -contains $pedido)
    $trocou = $anterior -ne $pedido
    $ativo = $anterior
    $recusa = $null
    $falha = $null
    # Tudo o que vem depois da troca fica no try: recusa da conferência, exceção do SendInput ou qualquer outro erro, o
    # layout anterior volta no finally (com o padrão do Windows a troca vale para a sessão inteira, não só para a janela).
    try {
      if ($trocou) {
        [EntradaMimic]::PedirLayout($Hwnd, $pedido)
        Start-Sleep -Milliseconds 300
        $ativo = [EntradaMimic]::LayoutDaJanela($Hwnd)
      }
      $frente = [EntradaMimic]::PrimeiroPlano()
      $sob = [EntradaMimic]::SobOPonto($X, $Y)
      if ($frente -ne $Hwnd -or $sob -ne $Hwnd) {
        $recusa = @{ ok = $false; motivo = 'conferencia-antes-da-tecla'; esperado = $Hwnd; sobOPonto = $sob }
      } else {
        [EntradaMimic]::AltGrMais([uint16]$Vk)
        Start-Sleep -Milliseconds 200
      }
    } catch {
      $falha = $_.Exception.Message
    } finally {
      if ($trocou) {
        [EntradaMimic]::PedirLayout($Hwnd, $anterior)
        Start-Sleep -Milliseconds 300
      }
      if ($carregadoAgora -and $pedido -ne $anterior) { [void][EntradaMimic]::Descarregar($pedido) }
    }
    $depois = [EntradaMimic]::LayoutDaJanela($Hwnd)
    $layouts = @{ layoutAnterior = ('{0:x}' -f $anterior); layoutPedido = ('{0:x}' -f $pedido); layoutAtivo = ('{0:x}' -f $ativo); layoutDepois = ('{0:x}' -f $depois); carregadoAgora = $carregadoAgora }
    if ($depois -ne $anterior) { Sair 4 ($layouts + @{ ok = $false; motivo = 'layout-nao-voltou' }) }
    if ($recusa) { Sair 3 ($recusa + $layouts) }
    if ($falha) { Sair 1 ($layouts + @{ ok = $false; motivo = 'falha'; mensagem = $falha }) }
    Sair 0 ($layouts + @{ ok = $true })
  }
}

Sair 0 @{ ok = $true }
