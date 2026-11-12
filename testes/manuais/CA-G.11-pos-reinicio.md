# CA-G.11: abertura depois de reiniciar o Windows (roteiro manual)

A prova do empacotamento (tarefa 3) pede, para cada variante, uma abertura depois de reiniciar o Windows. A sessão de
automação não pode reiniciar a máquina; as outras aberturas estão registradas em `saida/prova/<variante>/resultado.json`
e na decisão D-096. Este roteiro fecha a que falta. Ele só precisa ser feito para a variante adotada (a da D-096).

Por que depois de reiniciar: o Smart App Control avalia a reputação do arquivo na nuvem e guarda o veredito em cache; um
executável que passou antes do reinício pode ser reavaliado depois dele.

## Preparo (antes de reiniciar)

1. Na raiz do repositório, com a árvore limpa e o commit da D-096: `npm run build` e `npm run empacotar`.
2. Anotar o instante: `Get-Date -Format o` e o estado do Smart App Control:
   `(Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\CI\Policy').VerifiedAndReputablePolicyState` (esperado: `1`).
3. Reiniciar o Windows (menu Iniciar, Reiniciar). Não abrir o Mimic antes do roteiro.

## Passos (logo depois de entrar na conta)

1. Abrir o PowerShell 7 na raiz do repositório e rodar, trocando `<variante>` pela adotada:

   ```powershell
   node scripts/prova-empacotamento.mjs <variante> --aberturas 1
   ```

   O comando empacota de novo, abre o artefato de uso diário uma vez, abre o de teste pelo Playwright e lê o log de
   integridade de código desde o início da execução. Ao final imprime `variante <V>: PASSOU` ou `NAO PASSOU`.

2. Conferir o log de integridade para a pasta da prova, sem filtro de tempo nenhum, para ter certeza:

   ```powershell
   Get-WinEvent -FilterHashtable @{ LogName = 'Microsoft-Windows-CodeIntegrity/Operational'; Id = 3033, 3034, 3076, 3077 } |
     Where-Object { $_.Message -match 'projetos\\mimic\\saida\\prova' } |
     Select-Object TimeCreated, Id, Message
   ```

3. Abrir também pelo atalho de uso real, se a instalação padrão já tiver sido feita pelo dono: o atalho "Mimic" do Menu
   Iniciar, e conferir que a janela abre com o título "Mimic" e o ícone do slime na barra de tarefas.

## Resultado esperado

- O passo 1 termina com `PASSOU`; a janela abre com o título "Mimic".
- O passo 2 não lista nenhum evento.
- Registrar em `docs/produto/auditorias/` (um arquivo curto, `2026-..-prova-pos-reinicio.md`): data, quem executou, a
  variante, o estado do Smart App Control, a saída do passo 1 e a do passo 2.

Se o passo 1 terminar com `NAO PASSOU` ou o passo 2 listar eventos, a decisão D-096 precisa ser reaberta com o dono do
produto: o resultado depois do reinício vale mais que o anterior.
