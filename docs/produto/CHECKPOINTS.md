# Checkpoints do Mimic — o que cada um entrega e como validar

Escrito em 2026-11-13. Complementa o `MAPA.md` (que traz o custo de sessão de cada checkpoint). Aqui está, para cada um: o que ele aborda, o que fica de fora e como conferir que acabou.

## Situação dos checkpoints

Atualizado em 2026-11-13. Duas situações possíveis para o que já foi feito: **Desenvolvido e validado** (código pronto, revisado e com os testes do checkpoint passando) ou **Desenvolvido, falta testar** (código pronto e revisado, com testes dispensados por decisão registrada).

- **Fundação (fatia 01, versão 0.1.0-alpha.1):** Desenvolvida e validada. Verificação completa passou, com a exceção conhecida do Smart App Control. Restam as pendências do C12.
- **C1 — Correções da bateria de testes:** Desenvolvido e validado por grupo. Cada teste que falhava passa quando rodado no seu grupo; a bateria completa com tudo junto não foi executada de novo.
- **C2 — Fechamento da casca da janela:** Desenvolvido, falta testar (D-142). As duas correções entraram (indicador de comando em execução e limite de tempo ao sair) e a auditoria de entrega foi feita por leitura, por segurança e por interface: as duas aprovaram com ressalvas, sem achado bloqueante. O achado importante (pasta e arquivo iguais na árvore) foi corrigido. Nada disso foi executado: só lint, tipos e testes unitários do commit. Os achados menores estão no fim da dívida de testes.
- **C3 — Cópia de segurança:** Feito em parte. O código está em `savant-digital-devs/mimic`; a área de processo ainda não foi enviada.
- **C4 a C15:** Não iniciados.

## Dívida de testes

O que foi dispensado e precisa ser feito antes de a fatia 02 ser dada como validada (D-142):

1. Verificação completa em uma execução só (`npm run verificar`), com todas as correções do C1 e do C2 juntas, e correção do que ela acusar. Conferir em especial `CA-01.6` e `fechar-projeto`, que falharam de forma isolada durante o C1.
2. Verificação de entrega (`npm run verificar:entrega`): repetições dos testes de tempo e o grupo de entrada real (mouse e teclado de verdade), com a máquina sem uso.
3. Testes das correções do C2: observação descartada no vigia (indicador de comando em execução), limite de tempo e segunda gravação ao sair, prova de que o primeiro clique abriu o seletor na tela inicial.
4. Tarefa 16 do plano 03: rastreador de telas nos 18 estados em 800, 1280 e 1920 de largura; comparação com o mockup; teste do teste; manifesto sem cláusula pendente com `MIMIC_FATIA_FECHANDO=2`.
5. Asserção do teto de memória na prova de carga dos terminais (2.349 MiB, D-101), se o Eduardo confirmar.
6. Roteiro manual do encaixe de janela do Windows 11 (`CA-06.8`).
7. Conferir executando o que a auditoria por leitura não pôde ver: o artefato de uso diário sem marcas de teste, a marca de pasta na árvore, a barra de título a 800 px com 150% de escala, a tela durante a carga inicial e a rolagem com 9 ou mais projetos.

Achados menores da auditoria de entrega do C2, sem correção ainda:

- `projetos.json` adulterado pode trazer caminho de dispositivo (`\\?\` e `\\.\`); recusar no esquema.
- Subpasta que estoura o prazo de 2 s marca o projeto inteiro como indisponível; distinguir raiz de subpasta.
- `mimic.teste.json` ao lado do executável redireciona a pasta de dados no artefato de uso diário (fundação).
- Falha do canal entre processos ao renomear, colorir, mostrar no Explorer ou fechar não gera aviso na tela.
- "Fechar" nas configurações do projeto com nome inválido descarta o texto digitado sem avisar.
- Aviso de erro pode ser lido duas vezes pelo leitor de tela (`role="alert"` dentro de região viva).
- Ao sair com a pasta de dados em rede caída, a própria linha de log pode travar e anular o limite de 5 s; falha repetida de gravação avisa duas vezes.

Quando os seis itens estiverem feitos, o C2 passa a "Desenvolvido e validado" e sai o lançamento `0.2.0` sem o `alpha`.

---

## Como a validação funciona em todos

Cada checkpoint só é dado como concluído com três provas, guardadas no repositório:

1. **Prova automática.** `npm run verificar` verde (lint, tipos, testes unitários, de integração, ponta a ponta, desempenho e artefato de uso diário) e o manifesto `testes/criterios.json` mostrando que cada critério de aceite do checkpoint tem teste que passou. Nesta máquina a única falha aceita é a do Smart App Control desligado (CA-G.11).
2. **Prova de revisão.** Cada tarefa revisada por um agente independente e a fatia auditada pelos agentes `produto-*`, com o relatório em `docs/produto/auditorias/`.
3. **Prova para o Eduardo.** Uma lista curta, abaixo, do que dá para ver no programa em 2 minutos. Não é obrigação dele testar: a garantia é das duas primeiras provas. A lista existe para ele bater o olho e dizer se é isso.

Para abrir o programa: `npm run dev` na pasta do projeto, ou pedir "abre o programa". Depois de abrir em modo dev é preciso `npm run build` antes de rodar testes (o modo dev regrava a pasta do artefato de teste).

O estado de cada checkpoint fica em `docs/produto/ESTADO.md`.

---

## Curto prazo — casca da janela (fatia 02)

### C1. Correções da bateria de testes

**Aborda:** as falhas que apareceram quando os testes com janela rodaram pela primeira vez sobre a casca completa. Três grupos:
- foco e visões: atalhos que deixavam o foco perdido, visão e divisória que não voltavam ao reabrir, projeto que não reaparecia ativo;
- barra, menu, árvore e formulário: dica e menu 1,5 px dentro da barra lateral, árvore listando `.git`, caractere de controle virando espaço no nome;
- infraestrutura: rastreador de telas, dados hostis, matriz de canais, detecção de comando em execução, prova de carga dos terminais.

Já resolvidos antes dos três grupos: a violação de `eval` na política de segurança (D-139) e os ajustes das respostas do Eduardo (D-138).

**Fica de fora:** rodar a bateria inteira de novo e fechar a fatia (isso é o C2).

**Validação:**
- Automática: cada teste que falhava passa quando rodado sozinho, com a causa descrita no relatório do grupo (`.superpowers/sdd/03-casca-e-projetos/fix-a|b|c-report.md`); unitários e meta verdes; revisão independente de cada grupo.
- Para o Eduardo: nada novo para ver. É conserto.

### C2. Bateria verde e fechamento da fatia 02

**Aborda:** rodar a verificação completa sobre tudo junto, corrigir o que sobrar, rastrear as telas em 800, 1280 e 1920 de largura (sem botão morto, sem problema de contraste, sem rolagem horizontal), comparar com o mockup e fazer a auditoria de entrega.

Critérios que fecham aqui: CA-01.1, CA-01.3 a CA-01.6, CA-01.9, CA-01.10, CA-01.12, CA-07.1 a CA-07.5, CA-G.9 e CA-06.8.

**Fica de fora:** editor de verdade, árvore com subpastas, abas de terminal, painel de contexto.

**Validação:**
- Automática: `npm run verificar` verde salvo o Smart App Control; `MIMIC_FATIA_FECHANDO=2` sem cláusula pendente; relatório em `docs/produto/auditorias/<data>-fatia-02-1.md` sem achado bloqueante ou importante.
- Para o Eduardo, no programa:
  - abrir uma pasta com "Abrir projeto" ou Ctrl+O e ver o ícone dela na barra lateral, com a cor na barra de título;
  - abrir duas ou três pastas e trocar com clique e com Ctrl+1, Ctrl+2;
  - botão direito no ícone: configurações (mudar nome e cor), mostrar no Explorer, fechar;
  - trocar entre Editor, Terminal e Dividir e arrastar a divisória;
  - fechar o Mimic e abrir de novo: os projetos voltam na mesma ordem, com nome, cor e visão;
  - renomear uma pasta por fora e reabrir: o projeto aparece como indisponível, com "Tentar de novo", "Localizar pasta" e "Remover da lista".

### C3. Cópia de segurança

**Aborda:** push da branch de trabalho e da área de processo (`processo/continuidade`) para o GitHub.

**Validação:** `git status` limpo e `git log origin/fatia/01-fundacao` igual ao local; a branch `processo/continuidade` com a data do dia. Precisa do "pode dar push" do Eduardo.

---

## Médio prazo — Mimic utilizável no dia a dia (parte 1 da v1)

Os critérios exatos de cada fatia estão em `docs/produto/planos/00-indice.md`. O plano detalhado de cada uma é escrito e auditado no início do checkpoint.

### C4. Fatia 03 — árvore de arquivos e ícones

**Aborda:** árvore completa (abrir e fechar pastas, rolagem em pasta grande, ícones por tipo, o que fica escondido), atualização quando arquivos mudam no disco.
Critérios: CA-02.1 a CA-02.4, CA-02.9, CA-02.10, CA-C.3, CA-C.4, CA-09.4.

**Validação para o Eduardo:** abrir um projeto real, expandir pastas fundas, criar e apagar um arquivo pelo Explorer e ver a árvore acompanhar; abrir uma pasta com milhares de arquivos sem travar.

### C5. Fatia 04 — branch na barra de status

**Aborda:** nome da branch do git do projeto ativo na barra de status, atualizado quando muda.
Critérios: CA-10.1 a CA-10.5, CA-C.14.

**Validação para o Eduardo:** abrir um repositório, ver a branch; trocar de branch no terminal e ver a barra mudar; abrir uma pasta sem git e ver que não aparece nada errado.

### C6. Fatia 05 — terminal completo

**Aborda:** abas de terminal por projeto, "Novo terminal", nomes, indicador de comando rodando, fechar terminal matando os processos filhos, atalhos do Mimic funcionando com o foco no terminal.
Critérios: CA-05.1 a CA-05.5, CA-05.7, CA-05.9, CA-05.11 a CA-05.14, CA-05.16, CA-01.7, CA-C.10 a CA-C.13, CA-D.2.

**Validação para o Eduardo:** abrir três terminais num projeto, rodar `npm run dev` em um e ver o indicador; trocar de projeto e voltar com os terminais intactos; fechar um terminal com servidor rodando e conferir no Gerenciador de Tarefas que não sobrou `node`.

### C7. Fatia 06 — editor, abas, salvar e localizar

**Aborda:** editor de verdade (CodeMirror), abas de arquivos, realce de sintaxe, salvar com segurança (sem corromper, preservando fim de linha e codificação), localizar e substituir no arquivo. É a maior fatia.
Critérios: os de F-03 (sem alteração externa) e F-04 listados no índice.

**Validação para o Eduardo:** abrir arquivos pela árvore, editar, salvar com Ctrl+S, conferir no `git diff` que só mudou o que ele mexeu; abrir um arquivo grande; localizar um texto.

### C8. Fatia 07 — alteração externa, salvamento automático e configurações

**Aborda:** arquivo que muda no disco enquanto está aberto (recarregar ou conflito), salvamento automático, tela de configurações do Mimic (e o botão "Configurações" volta à barra, fechando a D-104).
Critérios: CA-03.5 a CA-03.7, CA-03.11, CA-08.1 a CA-08.8, CA-C.6, CA-C.7, CA-09.1 a CA-09.3.

**Validação para o Eduardo:** editar um arquivo aberto por outro programa e ver o aviso de conflito; ligar o salvamento automático e ver salvar sozinho; mudar uma preferência e ela valer depois de reabrir.

### C9. Fatia 08 — recuperação e fechamento

**Aborda:** o que acontece quando o Mimic ou a máquina cai com arquivo não salvo, e o fechamento com alterações pendentes.
Critérios: CA-13.1 a CA-13.4, CA-14.1 a CA-14.5, CA-C.2, CA-C.15, CA-01.8, CA-05.6.

**Validação para o Eduardo:** digitar sem salvar, matar o Mimic pelo Gerenciador de Tarefas, reabrir e ver o texto de volta; fechar com alterações e ver a pergunta.

### C10. Fatia 09 — abrir pelo nome e preview de Markdown

**Aborda:** Ctrl+P para abrir arquivo digitando parte do nome; preview de Markdown ao lado do editor.
Critérios: CA-12.1 a CA-12.3, CA-11.1 a CA-11.5.

**Validação para o Eduardo:** Ctrl+P num projeto grande e achar um arquivo em menos de um segundo; abrir um `.md` e ver o preview acompanhar a edição.

### C11. Fatia 10 — janela completa e primeira entrega de uso diário

**Aborda:** o que atravessa as fatias anteriores (comportamento em 800 px, escalas, 5 projetos abertos), desempenho e a instalação da cópia de uso diário com atalho.
Critérios: CA-06.1 a CA-06.3, CA-06.6, CA-06.9 e os demais da fatia 10 no índice.

**Validação para o Eduardo:** `npm run instalar`, abrir o Mimic pelo atalho e trabalhar um dia nele. Esse é o marco "posso usar para trabalhar".

### C12. Pendências da fundação

**Aborda:** provas de rede, segredo e `gh` (tarefa 7, espera confirmação das duas chamadas de rede), dados de teste restantes, teste do teste e fechamento formal da fatia 01, e a decisão sobre o Smart App Control desta máquina.

**Validação:** auditoria da fatia 01 sem pendência; perguntas abertas 1, 2, 3, 4, 6, 7 e 8 do `ESTADO.md` respondidas.

---

## Longo prazo — resto da v1

### C13. Fatia 11 — painel de contexto (task e PR)

**Aborda:** painel à direita com a task do ClickUp e o PR do GitHub ligados à branch (D-078, D-084).
Critérios: CA-16.1 a CA-16.20, CA-D.18 a CA-D.24, CA-06.11, CA-06.13, CA-D.4.

**Validação para o Eduardo:** numa branch `feature/<id>`, ver a task e o PR certos no painel; sem rede, ver o painel avisar em vez de travar. Precisa das credenciais dele.

### C14. Fatias 12 a 16 — inteligência de linguagem

**Aborda:** autocompletar, erros, ir para definição, renomear, formatar. Em ordem: prova técnica, CSS/HTML/JSON, TypeScript/JavaScript, navegação e correções, YAML/Python/PowerShell, confiança na pasta com ESLint e Tailwind.
Critérios: os CA-15.x e CA-D.5 a CA-D.17 do índice.

**Validação para o Eduardo:** em cada fatia, abrir um projeto real dele e conferir autocompletar e erros numa linguagem a mais; no fim, renomear um símbolo num projeto TypeScript e o build continuar passando.

### C15. Fatia 17 — fechamento da v1

**Aborda:** roteiros manuais e de longa duração (um dia inteiro aberto, encaixe de janela do Windows), auditoria final de tudo.
Critérios: CA-G.1, CA-G.2, CA-G.3, CA-G.8, CA-G.13, CA-06.5, CA-06.7.

**Validação:** auditoria final sem achado bloqueante ou importante; os 218 critérios da spec marcados como entregues no manifesto; uma semana de uso real sem perda de dado.
