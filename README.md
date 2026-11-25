<p align="center">
  <img src="docs/imagens/mimic-logo.png" alt="Ícone do Mimic" width="128">
</p>

# Mimic — v1

**Uma IDE desktop para quem programa junto com agentes de IA.** Windows 11, feita em Electron, React e TypeScript. Um projeto [Savant](https://github.com/savant-digital-devs).

> **Este repositório é a primeira versão (v1) do Mimic e está em desenvolvimento.** As telas abaixo são o desenho aprovado da v1; a seção [Estado da v1](#estado-da-v1) diz o que já funciona no programa e o que ainda vai ser construído.

## A proposta

Quem trabalha com agentes de IA passa o dia entre vários projetos, cada um com seus terminais rodando um agente, um servidor e os testes. Os editores de hoje foram pensados para uma pessoa digitando num projeto por vez. O Mimic parte do outro lado:

- **Vários projetos abertos ao mesmo tempo, cada um com sua cor.** A barra lateral mostra todos, com um indicador em quem tem comando rodando. Trocar de projeto é um clique ou `Ctrl+1` a `Ctrl+9`, e cada um volta exatamente como estava.
- **O terminal é cidadão de primeira classe.** Em vez de uma faixa embaixo do editor, o terminal ocupa a tela inteira quando é nele que o trabalho acontece. Dividir a tela é uma escolha, não o padrão.
- **O contexto da tarefa fica ao lado do código.** A task do ClickUp e a PR do GitHub ligadas à branch aparecem num painel, sem trocar de janela.
- **Você e o agente mexem nos mesmos arquivos sem perder nada.** O Mimic percebe quando um arquivo aberto mudou no disco e nunca grava por cima sozinho.
- **Nada da pasta roda sem você confiar nela.** Projeto novo abre em modo restrito.

## As telas da v1

Este é o desenho aprovado da v1, tela por tela. O arquivo navegável, em que dá para trocar a cor do projeto, é [`docs/produto/mockups/telas-v1.html`](docs/produto/mockups/telas-v1.html); a mesma sequência em Markdown está em [`telas-v1.md`](docs/produto/mockups/telas-v1.md). O conteúdo das telas é de exemplo.

### Ícone do aplicativo

O slime translúcido diante da lápide em arco. Mostrado em fundo escuro e claro, nos tamanhos da janela, da barra de tarefas e do atalho.

![Ícone do aplicativo](docs/imagens/01-icone-do-aplicativo.png)

### Editor com o painel de contexto

A visão Editor ocupa toda a área principal. A sessão está ligada a uma task e a uma PR: o chip na barra de título mostra isso e abre o painel à direita com a task do ClickUp completa.

![Editor com o painel de contexto](docs/imagens/02-editor-com-o-painel-de-contexto.png)

### Terminal em tela cheia

A visão Terminal ocupa a área inteira; a árvore pode ser escondida. O seletor Editor, Terminal e Dividir fica na barra de título.

![Terminal em tela cheia](docs/imagens/03-terminal-em-tela-cheia.png)

### Dividir: editor e terminal lado a lado

Os dois juntos só quando você escolhe Dividir. A divisória é arrastável.

![Dividir: editor e terminal lado a lado](docs/imagens/04-dividir-editor-e-terminal-lado-a-lado.png)

### Painel de contexto: PR

A outra aba do painel mostra a PR ligada à branch: revisão, verificações, arquivos e comentários.

![Painel de contexto: PR](docs/imagens/05-painel-de-contexto-pr.png)

### Sugestões, erro sublinhado e informação

A inteligência liga sozinha pelo tipo do arquivo. Erro tem sublinhado ondulado e aviso tracejado; a barra de baixo conta os problemas e mostra o estado do servidor.

![Sugestões, erro sublinhado e informação](docs/imagens/06-sugestoes-erro-sublinhado-e-informacao.png)

### Problemas

Lista dos problemas dos arquivos abertos, com a origem de cada um. Clicar leva à linha.

![Problemas](docs/imagens/07-problemas.png)

### Modo restrito

Um projeto novo abre sem executar nada da pasta. Quando há algo que depende disso, a faixa oferece confiar. A exclamação em Editor mostra que há uma aba pedindo atenção mesmo com outra visão aberta.

![Modo restrito](docs/imagens/08-modo-restrito.png)

### Painel sem conexão e pedido do token

Se a atualização falha, o que já estava na tela continua, com o aviso. O token do ClickUp é pedido uma vez, num diálogo do próprio Mimic.

![Painel sem conexão e pedido do token](docs/imagens/09-painel-sem-conexao-e-pedido-do-token.png)

### Tela inicial, sem projeto

O que aparece na primeira abertura. Sem projeto, o destaque é neutro.

![Tela inicial, sem projeto](docs/imagens/10-tela-inicial-sem-projeto.png)

### Conflito com o agente

Você tinha texto não salvo e o agente alterou o mesmo arquivo. O salvamento automático para nessa aba e nenhuma das duas ações grava sozinha.

![Conflito com o agente](docs/imagens/11-conflito-com-o-agente.png)

### Fechar com pendências

Aviso único ao fechar quando sobra algo que o Mimic não pôde gravar sozinho ou há programa rodando. O foco começa em Cancelar.

![Fechar com pendências](docs/imagens/12-fechar-com-pendencias.png)

### Projeto indisponível

A pasta do projeto não foi encontrada. O projeto fica na barra com um alerta e nunca é removido sozinho.

![Projeto indisponível](docs/imagens/13-projeto-indisponivel.png)

### Menu e configurações do projeto

Botão direito no projeto abre o menu. Nas configurações, o nome vale ao sair do campo e a cor vale na hora.

![Menu e configurações do projeto](docs/imagens/14-menu-e-configuracoes-do-projeto.png)

### Configurações do Mimic

Abre como uma aba do editor. Para cada tipo de arquivo você escolhe o ícone entre as duas famílias.

![Configurações do Mimic](docs/imagens/15-configuracoes-do-mimic.png)

### Preview de Markdown

O botão à direita alterna entre código e visualização. HTML dentro do arquivo aparece como texto, e links para outros documentos do projeto abrem em aba.

![Preview de Markdown](docs/imagens/16-preview-de-markdown.png)

### Abrir arquivo pelo nome

Ctrl+P lista os arquivos do projeto conforme você digita.

![Abrir arquivo pelo nome](docs/imagens/17-abrir-arquivo-pelo-nome.png)

## Funcionalidades da v1

- **Projetos:** vários abertos ao mesmo tempo, cor e nome por projeto, troca por atalho, reabertura no estado em que estavam, tratamento de pasta indisponível.
- **Árvore de arquivos:** com ícones por tipo e atualização quando o disco muda.
- **Terminal:** vários terminais por projeto, indicador de comando em execução, encerramento que não deixa processo órfão, desempenho provado com 15 terminais a 100 linhas por segundo.
- **Editor:** abas, realce de sintaxe, salvar sem corromper (fim de linha e codificação preservados), localizar e substituir.
- **Alteração externa:** aviso de conflito quando o arquivo muda no disco, salvamento automático.
- **Recuperação:** texto não salvo volta depois de uma queda.
- **Git:** branch do projeto na barra de status.
- **Abrir pelo nome** e **preview de Markdown**.
- **Painel de contexto:** task do ClickUp e PR do GitHub ligadas à branch.
- **Inteligência de linguagem:** CSS, HTML, JSON, TypeScript, JavaScript, YAML, Python, Dockerfile, Prisma, GraphQL e shell, mais PowerShell só com realce, com ESLint e Tailwind em pastas confiáveis.
- **Segurança:** interface isolada do sistema, política de conteúdo sem `eval`, nenhuma requisição externa que não tenha sido pedida, modo restrito por padrão.

## Estado da v1

A v1 é construída em fatias (checkpoints C1 a C15). **Todas as funcionalidades da v1 já estão desenvolvidas** e o programa empacotado abre e funciona; falta a rodada final de testes automáticos das partes mais novas.

**Desenvolvido e testado**

- Fundação: janela segura, empacotamento, dados do aplicativo com recuperação de arquivo corrompido, registro de eventos, instância única.
- Terminal real (xterm.js com node-pty) em processo separado, com controle de fluxo e encerramento da árvore de processos.
- Casca da janela: barra de título própria com a cor do projeto, barra de projetos, abrir, trocar, fechar, renomear e colorir projeto, projeto indisponível, visões Editor, Terminal e Dividir, tela inicial e avisos.
- Árvore de arquivos completa: pastas em qualquer nível, ícones por tipo, atualização quando o disco muda, menu de contexto e virtualização para pastas grandes.

**Desenvolvido, falta a rodada de testes**

- Branch do git na barra de status e terminal com abas.
- Editor (CodeMirror 6): abas, realce, salvar preservando fim de linha e codificação, localizar e substituir.
- Alteração externa com aviso de conflito, salvamento automático e recuperação depois de uma queda.
- Abrir arquivo pelo nome (`Ctrl+P`) e preview de Markdown.
- Painel de contexto com a task do ClickUp e a PR do GitHub ligadas à branch.
- Inteligência de linguagem: CSS, HTML, JSON, TypeScript, JavaScript, YAML, Python, Dockerfile, Prisma, GraphQL e shell, com ESLint e Tailwind em pastas confiáveis, e modo restrito por padrão.

**Novo na 0.17**

- Kaiser, o agente que conversa com você à direita e lê o projeto, com as conversas salvas.
- Pesquisa global (`Ctrl+Shift+F`) de pastas, arquivos e texto.
- Contas do Claude e do Codex: conectar várias, ver o plano e o uso da sessão atual e da semana, e escolher a conta do Kaiser.

**Falta**

- A rodada final de testes (o que testar em cada parte está em [`docs/produto/TESTES-DO-FIM.md`](docs/produto/TESTES-DO-FIM.md)) e o rastreador de telas.
- PowerShell na inteligência de linguagem e abrir projeto remoto por SSH, que dependem de decisão pendente.

O que entrou em cada versão está no [`CHANGELOG.md`](CHANGELOG.md) e nos [lançamentos](https://github.com/savant-digital-devs/mimic/releases). O andamento detalhado está em [`docs/produto/ESTADO.md`](docs/produto/ESTADO.md), o roteiro em [`docs/produto/MAPA.md`](docs/produto/MAPA.md) e o que cada etapa entrega em [`docs/produto/CHECKPOINTS.md`](docs/produto/CHECKPOINTS.md).

## Documentação do produto

Tudo fica em [`docs/produto/`](docs/produto/):

- [`visao.md`](docs/produto/visao.md): o problema, o público e a pesquisa.
- [`spec.md`](docs/produto/spec.md): funcionalidades, regras e os 218 critérios de aceite da v1.
- [`decisoes.md`](docs/produto/decisoes.md): cada decisão de produto e de arquitetura, com alternativa descartada e motivo.
- [`planos/`](docs/produto/planos/): o plano de cada fatia.
- [`mockups/telas-v1.html`](docs/produto/mockups/telas-v1.html): as telas acima, navegáveis.

## Para desenvolver

**Requisitos:** Windows 11, Node 24.22.x (`.nvmrc`), npm 11, git e PowerShell 7 (`pwsh`) no PATH. Nada é compilado na máquina: todos os módulos nativos vêm pré-compilados.

**Comandos**

- `npm run preparar`: instala as dependências sem compilar nada.
- `npm run dev`: abre o Mimic em modo de desenvolvimento.
- `npm run build`: gera os artefatos de teste e de uso diário em `saida/`.
- `npm run verificar`: lint, tipos, licenças, testes unitários, build, integração, ponta a ponta, prova de carga dos terminais e artefato de uso diário.
- `npm run verificar:entrega`: a verificação mais as repetições dos testes de tempo e os testes com entrada real do sistema.

Depois de `npm run dev`, rode `npm run build` antes dos testes: o modo de desenvolvimento regrava a pasta do artefato de teste.

**Testes:** os de ponta a ponta abrem o Mimic de verdade, sempre com pasta de dados temporária e um filtro que barra e registra qualquer requisição externa. O manifesto [`testes/criterios.json`](testes/criterios.json) liga cada critério de aceite da spec ao teste que o prova.

## Tecnologia

Electron, React, TypeScript, Vite, xterm.js, node-pty, zod, Vitest e Playwright. O editor da v1 usa CodeMirror 6 com servidores de linguagem embutidos.
