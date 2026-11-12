# CA-G.11: itens manuais da entrega (abertura depois de reiniciar o Windows e ícone na barra de tarefas)

Dois itens que a sessão de automação não consegue fechar: reiniciar o Windows e olhar a barra de tarefas. Os demais
pontos do CA-G.11 (atalho, título, ícone do atalho, log de integridade, módulos nativos) têm teste automático em
`testes/artefato-diario/CA-G.11.test.ts`. A variante adotada é a C (D-098): `Mimic.exe` é o `electron.exe` original
renomeado.

## Item 1: abertura depois de reiniciar o Windows

Por que: o Smart App Control guarda em cache o veredito sobre o arquivo; depois do reinício ele pode ser reavaliado.

Preparo (antes de reiniciar):

1. Na raiz do repositório, árvore limpa: `npm run build` e `npm run empacotar`.
2. Conferir o estado do Smart App Control: `(Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\CI\Policy').VerifiedAndReputablePolicyState` (esperado: `1`). Anotar `Get-Date -Format o`.
3. Reiniciar o Windows. Não abrir o Mimic antes do roteiro.

Passos (logo depois de entrar na conta):

1. `npx vitest run --project artefato-diario testes/artefato-diario/CA-G.11.test.ts`. Termina com todos os testes verdes (a primeira abertura pode levar até 1 minuto).
2. Log de integridade, sem filtro de tempo, para a pasta de saída:

   ```powershell
   Get-WinEvent -FilterHashtable @{ LogName = 'Microsoft-Windows-CodeIntegrity/Operational'; Id = 3033, 3034, 3076, 3077 } |
     Where-Object { $_.Message -match 'projetos\\mimic\\saida' } |
     Select-Object TimeCreated, Id, Message
   ```

   Esperado: nenhum evento.

Registrar em `docs/produto/auditorias/` (arquivo curto): data, quem executou, estado do Smart App Control, saída do passo 1 e do passo 2.
Se algum passo falhar, a D-098 precisa ser reaberta com o dono do produto: o resultado depois do reinício vale mais que o anterior.

## Item 2: ícone do Mimic na barra de tarefas

Por que não é automático: a barra de tarefas desenha o ícone a partir do AppUserModelID da janela, do ícone da janela e do
atalho fixado; o teste automático confere que a janela carrega o ícone do Mimic e que o atalho aponta para o `.ico`, mas
não há como ler o que o Explorer desenha sem olhar a tela.

Passos:

1. Depois de `npm run verificar` verde, instalar numa pasta temporária: `npm run instalar -- --destino $env:TEMP\mimic-manual --pasta-atalho $env:TEMP\mimic-manual\atalhos`.
2. Abrir `%TEMP%\mimic-manual\atalhos\Mimic.lnk`.
3. Olhar a barra de tarefas e o alternador de janelas (Alt+Tab).

Esperado: o slime do Mimic (e não o átomo do Electron) na barra de tarefas, no Alt+Tab e no canto da janela; o atalho
mostra o mesmo ícone. Depois de conferir, apagar a pasta temporária.
Se aparecer o ícone do Electron na barra de tarefas, dizer ao Eduardo com a captura de tela (D-098).
