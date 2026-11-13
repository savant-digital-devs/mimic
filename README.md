<p align="center">
  <img src="docs/imagens/01-icone-do-aplicativo.png" alt="Ícone do Mimic em fundo escuro e claro" width="640">
</p>

# Mimic — v1

**Uma IDE desktop para quem programa junto com agentes de IA.** Windows 11, feita em Electron, React e TypeScript. Um projeto [Savant](https://github.com/savant-digital-devs).

> **Este repositório é a primeira versão (v1) do Mimic e está em desenvolvimento.** As telas abaixo são o desenho aprovado da v1; a seção [Estado da v1](#estado-da-v1) diz o que já funciona no programa e o que ainda vai ser construído.

![Editor com o painel de contexto](docs/imagens/02-editor-com-o-painel-de-contexto.png)

## A proposta

Quem trabalha com agentes de IA passa o dia entre vários projetos, cada um com seus terminais rodando um agente, um servidor e os testes. Os editores de hoje foram pensados para uma pessoa digitando num projeto por vez. O Mimic parte do outro lado:

- **Vários projetos abertos ao mesmo tempo, cada um com sua cor.** A barra lateral mostra todos, com um indicador em quem tem comando rodando. Trocar de projeto é um clique ou `Ctrl+1` a `Ctrl+9`, e cada um volta exatamente como estava.
- **O terminal é cidadão de primeira classe.** Em vez de uma faixa embaixo do editor, o terminal ocupa a tela inteira quando é nele que o trabalho acontece. Dividir a tela é uma escolha, não o padrão.
- **O contexto da tarefa fica ao lado do código.** A task do ClickUp e a PR do GitHub ligadas à branch aparecem num painel, sem trocar de janela.
- **Você e o agente mexem nos mesmos arquivos sem perder nada.** O Mimic percebe quando um arquivo aberto mudou no disco e nunca grava por cima sozinho.
- **Nada da pasta roda sem você confiar nela.** Projeto novo abre em modo restrito.

## As telas da v1

### Três visões: Editor, Terminal e Dividir

O seletor fica na barra de título. Em **Editor** e em **Terminal** uma coisa só ocupa a área principal; em **Dividir** as duas aparecem lado a lado, com a divisória arrastável. A barra de título ganha a cor do projeto ativo.

| Terminal em tela cheia | Dividir |
| --- | --- |
| ![Terminal em tela cheia](docs/imagens/03-terminal-em-tela-cheia.png) | ![Editor e terminal lado a lado](docs/imagens/04-dividir-editor-e-terminal-lado-a-lado.png) |

### Painel de contexto: task e PR

Quando a branch está ligada a uma task e a uma PR, um chip na barra de título mostra isso e abre o painel à direita: a task completa do ClickUp numa aba; revisão, verificações, arquivos e comentários da PR na outra. Sem conexão, o que já estava na tela continua, com o aviso.

| PR ligada à branch | Sem conexão e pedido do token |
| --- | --- |
| ![Painel de contexto com a PR](docs/imagens/05-painel-de-contexto-pr.png) | ![Painel sem conexão](docs/imagens/09-painel-sem-conexao-e-pedido-do-token.png) |

### Inteligência de linguagem

Autocompletar, erros sublinhados, informação ao passar o mouse, ir para a definição, renomear e formatar. Liga sozinha pelo tipo do arquivo. A lista de problemas reúne os erros dos arquivos abertos e leva à linha com um clique.

| Sugestões e erros | Problemas |
| --- | --- |
| ![Sugestões, erro sublinhado e informação](docs/imagens/06-sugestoes-erro-sublinhado-e-informacao.png) | ![Lista de problemas](docs/imagens/07-problemas.png) |

### Modo restrito

Um projeto novo abre sem executar nada que venha da pasta. Quando algum recurso depende disso, uma faixa oferece confiar.

![Modo restrito](docs/imagens/08-modo-restrito.png)

### Trabalhando junto com o agente

Se você tem texto não salvo e o agente altera o mesmo arquivo, o salvamento automático para naquela aba e você escolhe o que fazer. Ao fechar com algo pendente ou com programa rodando, há um aviso único.

| Conflito com o agente | Fechar com pendências |
| --- | --- |
| ![Conflito com o agente](docs/imagens/11-conflito-com-o-agente.png) | ![Fechar com pendências](docs/imagens/12-fechar-com-pendencias.png) |

### Projetos

A primeira abertura mostra só o convite para abrir uma pasta. Cada projeto tem nome e cor, trocados pelo menu do botão direito. Se a pasta some, o projeto fica na barra com um alerta e as opções de tentar de novo, localizar a pasta ou remover; ele nunca é removido sozinho.

| Tela inicial | Projeto indisponível |
| --- | --- |
| ![Tela inicial sem projeto](docs/imagens/10-tela-inicial-sem-projeto.png) | ![Projeto indisponível](docs/imagens/13-projeto-indisponivel.png) |

![Menu e configurações do projeto](docs/imagens/14-menu-e-configuracoes-do-projeto.png)

### Do dia a dia

`Ctrl+P` abre um arquivo pelo nome. Arquivos Markdown têm preview, com HTML mostrado como texto. As configurações do Mimic abrem como uma aba do editor.

| Abrir pelo nome | Preview de Markdown |
| --- | --- |
| ![Abrir arquivo pelo nome](docs/imagens/17-abrir-arquivo-pelo-nome.png) | ![Preview de Markdown](docs/imagens/16-preview-de-markdown.png) |

![Configurações do Mimic](docs/imagens/15-configuracoes-do-mimic.png)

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
- **Inteligência de linguagem:** CSS, HTML, JSON, TypeScript, JavaScript, YAML, Python e PowerShell, com ESLint e Tailwind em pastas confiáveis.
- **Segurança:** interface isolada do sistema, política de conteúdo sem `eval`, nenhuma requisição externa que não tenha sido pedida, modo restrito por padrão.

## Estado da v1

A v1 é construída em fatias, cada uma com testes automáticos, revisão independente e auditoria antes de ser dada como pronta.

**Já funciona no programa**

- Fundação: janela segura, empacotamento, dados do aplicativo com recuperação de arquivo corrompido, registro de eventos, instância única.
- Terminal real (xterm.js com node-pty) em processo separado, com controle de fluxo e encerramento da árvore de processos.
- Casca da janela: barra de título própria com a cor do projeto, barra de projetos, abrir, trocar, fechar, renomear e colorir projeto, projeto indisponível, visões Editor, Terminal e Dividir com divisória, árvore de arquivos do primeiro nível, tela inicial e avisos.

**Em andamento**

- Fechamento da casca da janela: verificação completa e auditoria de entrega.

**A construir**

- Árvore completa, terminal com abas, editor, alteração externa e salvamento automático, recuperação, abrir pelo nome, preview de Markdown, painel de contexto e inteligência de linguagem.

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
