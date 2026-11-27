# Visão do produto

Fonte: relatório do produto-analista de 2026-11-11 (documentação oficial, repositórios e issues; nada foi executado) e leitura do site do Orca no mesmo dia. Conferido pela sessão principal em 2026-11-11: qual Orca está instalado (`C:\Users\hiper\AppData\Local\Programs\orca\resources\app-update.yml`: `owner: stablyai`, `repo: orca`), licença, data de criação, estrelas e último release pela API do GitHub, e as dependências no `package.json` do repositório. O restante é FATO segundo a fonte citada pelo analista, não reconferido. HIPÓTESE está marcada.

## O que o produto é

Ambiente de desenvolvimento pessoal do Eduardo, no Windows 11, para trabalhar em vários projetos ao mesmo tempo conduzindo agentes de código (Claude Code, Codex e outros), com git, ClickUp e separação entre contexto Profissional e Pessoal. Referência de funcionamento: Orca. Primeira entrega (D-006): IDE simples com editor, vários projetos e terminal.

## Referência: Orca (stablyai/orca)

FATO conferido: licença MIT; criado em 2026-03-17; cerca de 122 mil estrelas; último release v1.4.256 em 2026-11-10; 8.381 itens abertos entre issues e PRs. Stack no `package.json`: Electron 43, electron-vite, React 19, Tailwind 4, Monaco, xterm.js com addon WebGL, node-pty, `@anthropic-ai/claude-agent-sdk`, posthog-node, electron-updater.

FATO segundo site e docs (https://www.onorca.dev/, /docs):
- Cada tarefa roda em um git worktree próprio, com branch e terminais próprios; `.worktreeinclude` copia arquivos ignorados e `orca.yaml` compartilha diretórios como `node_modules`.
- Agente em chat estruturado (Claude, Codex e alguns outros) ou em terminal (qualquer CLI); orquestração com agente coordenador e trabalhadores.
- Diff com comentários por linha devolvidos ao agente; rascunho de commit e PR; checks de CI.
- Fontes de tarefa: GitHub, GitLab, Linear, Jira.
- Editor Monaco com autosave, visualizadores de imagem/PDF/Markdown, navegador embutido, automações, plugins, SSH, app mobile, uso de limites por conta.
- Telemetria PostHog ligada por padrão, com opt-out.

O que falta nele, pelas issues abertas (https://github.com/stablyai/orca/issues):
- ClickUp não é suportado (#14622, aberta desde 2026-08-14).
- Conta de agente por projeto não existe; a troca é global. A #23227 descreve o caso trabalho/pessoal: sessão roda e cobra na conta errada quando a pessoa esquece de trocar.
- Multi-repo numa mesma tarefa é o pedido mais votado (#1099); múltiplas janelas (#6074); sem LSP no editor (#961).
- No Windows: daemon de terminal morre com a janela em segundo plano e mata as sessões (#16797); TUI do Claude Code embaralhada ao trocar de aba (#7240); falhas de worktree (#12901); bloqueio pelo Smart App Control (#6487); consumo alto de RAM/CPU (#10928).
- Reclamação de estética: nenhuma issue representativa. "Mais bonito" é critério do Eduardo, a definir por mockup.

## A categoria: ambientes orientados a agentes

- Conductor: agentes em paralelo com workspace por tarefa; só Mac.
- Paradev (ex-Superset): Electron, MIT; sem Windows. Avisa que worktree separa arquivos mas não é sandbox.
- emdash: Apache-2.0, tem Windows; envia tickets de Linear, GitHub, Jira e outros; sem ClickUp.
- T3 Code: MIT, Electron, tem Windows, muito inicial.
- Vibe Kanban: a empresa encerrou em 2026-04-10; projeto comunitário.
- Crystal: descontinuado em fev/2026, virou Nimbalyst.
- Claude Squad: TUI com tmux; Windows não documentado.
- Sculptor: sem Windows; container experimental.
- Warp, Cursor (agentes em nuvem), app desktop do Claude Code, app do Codex, Zed (agentes por ACP), JetBrains Air.

Padrões: isolamento por git worktree em quase todos; o usuário traz a própria assinatura; stack dominante Electron + xterm.js + node-pty + Monaco; tracker mais comum é o Linear e nenhum tem ClickUp nativo; Windows é o ponto fraco da categoria.

## Mapa de funcionalidades do domínio

Base de IDE (primeira entrega cobre parte): árvore de arquivos, editor com abas e realce, localizar, busca no projeto (ripgrep), terminal integrado, vários projetos, restauração de sessão, temas e atalhos.
Fluxo de agentes (entregas seguintes): sessão de agente por tarefa, worktree por tarefa, chat ou terminal, permissões do agente, histórico de sessões, uso e limites, orquestração, notificações.
Revisão: diff, comentário por linha devolvido ao agente, commit, push, PR, checks de CI.
Tarefas: ClickUp como fonte (tarefa vira branch/worktree, status, comentários, vínculo com PR).
Contexto: modos Profissional e Pessoal (contas dos agentes, identidade git, GitHub, ClickUp, repositórios visíveis, tema); contexto compartilhado entre projetos.
IDE avançada (fora do horizonte atual): LSP, depurador, extensões.

## Como embutir os agentes (para as entregas seguintes)

- CLI oficial num terminal (PTY): serve a qualquer agente, usa o binário sem modificação e o login do próprio usuário; o app não enxerga a estrutura da conversa, salvo por hooks ou transcripts.
- Claude Code headless (`claude -p --output-format stream-json`) e Claude Agent SDK: eventos estruturados, permissões por callback, sessões.
- Codex app-server (JSON-RPC por stdio) e Codex SDK.
- ACP (Agent Client Protocol): uma integração para muitos agentes; Claude e Codex entram por adaptador.
- Separar contas por contexto: `CLAUDE_CONFIG_DIR` e `CODEX_HOME`; identidade git por `includeIf`.

## Exigências legais e de licença

- Termos da Anthropic (https://code.claude.com/docs/en/legal-and-compliance): terceiros não podem oferecer login Claude.ai no próprio app nem intermediar credenciais de assinatura; é expressamente permitido o usuário logar no binário oficial não modificado com a própria assinatura. Rodar o CLI oficial num terminal está no caminho permitido.
- HIPÓTESE: uso pessoal do Agent SDK autenticado pela assinatura do próprio dono é zona cinzenta; não depender disso sem confirmar.
- Marca: não usar "Claude Code" como nome nem imitar o visual dele; não copiar nome, marca ou identidade do Orca.
- ClickUp: token pessoal (`pk_`) é o indicado para uso pessoal; limite de 100 requisições por minuto nos planos Free, Unlimited e Business; webhook exige URL pública. HIPÓTESE: app local usa polling.
- Licenças das peças: Monaco MIT, CodeMirror 6 MIT, xterm.js e node-pty MIT, Electron MIT.
- Distribuição: para uso pessoal com build local, assinatura de código não é exigência. HIPÓTESE: o Smart App Control, se ativo, pode bloquear binário não assinado.

## Caminhos de construção

- Do zero em Electron + React + TypeScript + Monaco + xterm.js + node-pty: a stack do Orca, Paradev, emdash e T3 Code.
- Fork do Orca (MIT): herda tudo, inclusive a base grande, o ritmo de release diário e a telemetria.
- Tauri: alternativa mais leve. HIPÓTESE: terminal (PTY) e WebView2 no Windows não verificados.
- Fork do VS Code ou Theia: custo alto de acompanhar o upstream; Void (fork do VS Code) foi arquivado em 2026-06-02.

## Riscos

- Camada de terminal no Windows é fonte recorrente de bug (node-pty/ConPTY); compilar node-pty exige Python, compilador C++ e Windows SDK.
- Worktree não é sandbox: agente roda com as permissões do usuário.
- Os CLIs dos agentes mudam toda semana; integração estruturada quebra mais que terminal cru.
- Manutenção: produtos da categoria morreram por falta de quem mantivesse; aqui o mantenedor é o próprio Eduardo com a sessão.
- Editor: performance com arquivo grande e perda de texto não salvo.

## Peças da base no Windows (complemento do analista, 2026-11-11)

Stack dos concorrentes, lida nos manifestos: Orca, Paradev, T3 Code e Nimbalyst usam Electron; Vibe Kanban usa Tauri. Editor: Monaco no Orca e no Nimbalyst, CodeMirror 6 no Paradev. Terminal: xterm.js + node-pty em todos os verificados. Observador de arquivos: @parcel/watcher no Orca e no Paradev.

- Electron: empacota Chromium e Node; app de 100 MB ou mais; roda os módulos nativos de Node (node-pty, @parcel/watcher); backend em TypeScript. https://www.electronjs.org/docs/latest/why-electron
- Tauri: usa o WebView2 do Windows, binário pequeno, backend em Rust; a linha estável é a 2.x. HIPÓTESE: node-pty e @parcel/watcher precisariam de equivalentes em Rust ou de um processo Node auxiliar.
- Monaco (MIT): vem com experiência de IDE pronta (diff, multi-cursor, localizar); não usa variáveis CSS para cores, configuração de linguagem é global, atalhos padrão difíceis de desligar, 2,4 MB (relato do Sourcegraph ao migrar).
- CodeMirror 6 (MIT): modular, cada instância independente, mais fácil de estilizar com o design do app; diff e LSP são pacotes à parte.
- xterm.js (MIT): renderização por GPU com o addon WebGL; estável 6.0.0.
- node-pty: usa ConPTY; compilar no Windows exige Python, compilador C++, Windows SDK e bibliotecas com mitigação Spectre. Issues abertas relevantes: não conseguir matar o processo (#437), spawn trava o diretório de trabalho (#647), escrever em pty morto derruba o processo hospedeiro (#976, #960), crash com spawn/kill concorrentes (#1007).
- No Orca, vários terminais em vários projetos é o cenário dos bugs de Windows: interface congela com cerca de 5 terminais (#11363), sessões caem com a janela em segundo plano (#16797), tela embaralhada ao voltar para a aba (#7240).
- Busca: @vscode/ripgrep traz o binário no pacote npm. Fica para depois da primeira entrega (D-007).
- Observador: @parcel/watcher agrupa rajadas de eventos e é o usado pelo VS Code; chokidar acabou de ser reescrito (v6, out/2026).

Consequência para a spec: encerramento de terminal, redimensionamento e redesenho ao trocar de projeto ou aba são os pontos de maior risco da primeira entrega e precisam de critério de aceite e teste próprios.

## Requisitos levantados e sequência proposta

Levantamento em andamento; a sequência abaixo é proposta da sessão e depende da resposta do Eduardo (rodada 3 do grill).

- Entrega 1 (spec em rascunho): vários projetos numa janela, árvore com ícones, editor, localizar, terminal, direção visual C. Proposto acrescentar: salvamento automático, branch atual com indicação de local ou publicada, ações na barra de projetos (adicionar projeto, menu com configurações do projeto).
- Entrega 2 (proposta): aba de git — iniciar ou conectar repositório, alterações, commit, enviar, puxar, branches.
- Entrega 3 (proposta): projeto formado por várias pastas; contexto do projeto mantido pela IDE e compartilhado entre as pastas.
- Depois: agentes integrados (D-002), Ask Kaiser (D-018), ClickUp (D-004), modos Profissional e Pessoal (D-003).

## Várias contas e troca sem perda de contexto (pesquisa do analista, 2026-11-11)

Fonte: docs oficiais do Claude Code e do Codex, código-fonte e issues do Orca, termos da Anthropic. Não reconferido pela sessão principal; nenhum teste com duas contas foi feito.

FATO:
- Várias contas ao mesmo tempo é caminho oficial no Claude Code: um diretório de configuração por conta, via `CLAUDE_CONFIG_DIR` ("To stay signed in to multiple accounts at once, such as work and personal accounts, give each account its own configuration directory"). https://code.claude.com/docs/en/authentication
- No Codex, o diretório é `CODEX_HOME`, com credenciais em `auth.json` ou no cofre do sistema. https://learn.chatgpt.com/docs/auth
- A conta é escolhida ao iniciar o processo, pela variável de ambiente; não existe forma suportada de trocar a conta de um processo em execução. No Orca, sessões em andamento ficam na conta antiga até reiniciar.
- As conversas do Claude Code são arquivos locais por diretório de configuração; existe retomada por caminho do arquivo (`claude --resume <caminho>`).
- O Orca compartilha o histórico entre contas ligando as pastas (junction no Windows para o Claude; hardlink dos arquivos de sessão para o Codex), e é assim que retoma a mesma conversa em outra conta.
- No Orca a conta ativa é global, e essa é a principal queixa (#9496, #23227, #11557); a tentativa de trocar a conta de sessões abertas virou regressão (#29870).
- Limites de uso: o Claude Code entrega o percentual de 5 horas e semanal ao script de status line, só para sessão ativa e depois da primeira resposta; o Codex tem consulta oficial pelo app-server (`account/rateLimits/read`), que funciona sem conversa aberta.
- O Orca lê os limites do Claude por um endereço não documentado usando o token da assinatura; os termos da Anthropic vedam a terceiros coletar, guardar ou intermediar esses tokens.
- Termos da Anthropic: limites dos planos "assume ordinary, individual usage"; vedado compartilhar conta; vedado contornar restrições dos produtos. Quantas contas uma pessoa pode ter e alternar de conta ao bater o limite: não consta de forma expressa.

HIPÓTESE:
- Retomar no Claude Code, logado na conta B, uma conversa criada na conta A funciona (há relato de usuário e o desenho do Orca; não testado).
- O Codex só retoma sessão que esteja dentro do `CODEX_HOME` em uso; exige ligar ou copiar o arquivo antes (lido no código do Orca).
- Termos da OpenAI vedam contornar limites de uso (trecho obtido de resumo de busca; a página oficial não abriu).
- Retomar conversa longa em outra conta reprocessa o contexto inteiro e consome limite da conta nova.

Consequência para o produto: "troca sem perda de contexto" é viável como encerrar a sessão e retomar a mesma conversa na outra conta, com ação explícita do usuário. Troca automática ao bater o limite é o ponto de maior risco nos termos. A barra de limites do Claude, pelo caminho documentado, só cobre contas com sessão ativa.

## O Kaiser hoje (mapeamento de 2026-11-11, para a D-040)

Fonte: agente de exploração, somente leitura, na máquina do Eduardo. Não reconferido pela sessão principal. Nenhum segredo foi lido.

FATO segundo o mapeamento:
- É um plugin local do Claude Code, em PowerShell 7 e Markdown, com raiz em `C:\Users\hiper\Downloads\Kaiser` (variável `KAISER_HOME`, definida no `settings.json` do Claude Code). Tem 11 agentes, 15 skills, 9 regras, 4 hooks, scripts que devolvem JSON, memória em Markdown/JSON e um painel web local.
- Carregamento: marketplace local apontando para a pasta; hooks de SessionStart (injeta regras, time, avisos de falha recorrente, contexto do projeto e da task ativa), de proteção do git (convenção de commit, proibição de co-autor, gate de commit, confirmação de commit e push), de proteção de segredos e de confirmação de escrita em ClickUp e GitHub.
- Equipe: Ragnar (tech lead), Floki (revisor), Lagertha (front), Ivar (QA), Björn (investigador), Rollo (infra) e especialistas sem nome (PO, segurança, dados, cartógrafo, gestor do ClickUp).
- Memória: por projeto (`project.json`, `project.md`, conhecimento, tasks com `state.md`, reviews, refinamentos) e geral (falhas da equipe, diário, incidentes, sessões salvas, infraestrutura).
- Painel "Tervore": página HTML única servida por um servidor local em `http://localhost:7799`, com API JSON; lê `memory\incidentes`, o ClickUp (API) e o GitHub (`gh`); escreve no ClickUp e no GitHub com confirmação na página. Abas: Board, Geopay, Entregues, Pesquisa, Lista, Reviews.
- Dependências: pwsh 7, git, gh, claude, gcloud, node, Docker; MCPs do GitHub e do ClickUp.
- Parte do Kaiser é específica do trabalho na Hiperbanco (regras de domínio, convenções do ClickUp, memória, clones de análise, skills de refinamento e banco); parte é genérica (mecanismo de hooks, padrão de memória, processos de review e teste, regras de evidência e esforço, arquitetura do painel).
- No `settings.json` do Claude Code convivem hooks do Orca e um `cswap` acionado em limite de uso (troca de conta), além da barra de status do Orca.

Consequência para o Mimic:
- Como os agentes rodam como Claude Code oficial nos terminais (D-031), o Kaiser funciona dentro do Mimic sem mudança, desde que os terminais herdem o ambiente (`KAISER_HOME`, pwsh 7 no PATH).
- O painel já é um servidor local com API; pode ser exibido dentro do Mimic ou ter os dados lidos pela mesma API.
- A memória é texto em disco; o Mimic pode mostrar task ativa, estado, equipe, regras e falhas lendo os arquivos, sem duplicar nada.
- Os hooks do Orca e a barra de status do Orca no `settings.json` rodam também nos terminais do Mimic; quando o Mimic tiver os seus, isso precisa ser decidido.
- O `cswap` mostra que a troca de conta ao bater o limite já é prática dele hoje; pesa na pergunta sobre troca manual ou automática.

## Inteligência de linguagem (pesquisa do analista, 2026-11-11)

Fonte: registro npm, tipos e código do `@codemirror/lsp-client` 6.3.0, documentação dos projetos, issues do Orca. Não reconferido pela sessão principal; nenhum protótipo foi rodado. Falas de terceiros são paráfrases.

FATO:
- `@codemirror/lsp-client` 6.3.0 (2026-09-17, MIT, mantido): cobre sugestões, hover, ajuda de parâmetros, erros, ir para definição, declaração, tipo e implementação, referências, renomear e formatar documento. Não cobre correções rápidas, dicas embutidas, realce semântico nem símbolos de documento e de projeto. O espaço de trabalho padrão só conhece arquivos com editor aberto; para projeto real é preciso implementar o próprio.
- `@marimo-team/codemirror-languageserver` 2.0.1 (2026-10-16): cliente da comunidade com correções rápidas.
- Monaco sozinho não fala o protocolo nem entende projeto. O Orca usa Monaco e, pela issue #14872, o hover mostra `any`, ir para definição não sai do arquivo e os erros semânticos foram desligados; os mantenedores reconhecem a lacuna (#961) e não têm prazo.
- `monaco-languageclient` 11.0.3 depende do `@codingame/monaco-vscode-api` 37.6.0, preso ao VS Code 1.138.0; o monaco-vscode-api já está em 39.0.4.
- TypeScript 7.0.2 (2026-07-08) é binário nativo com servidor próprio e sem API; o `typescript-language-server` 6.0.3 serve ao TypeScript 6.
- Servidores sem compilação e com licença permissiva: `typescript-language-server` (Apache-2.0), `yaml-language-server` (MIT), `pyright` e `basedpyright` (MIT), `@tailwindcss/language-server` (MIT), `vscode-markdown-languageserver` (MIT). PowerShellEditorServices (MIT) roda no PowerShell 7. `vscode-langservers-extracted` está parado desde 2024. `sql-language-server` tem dependência nativa e está parado.
- O Electron 45.3.0 traz Node 24.22.2, que atende aos servidores em Node.
- VS Code e Zed não iniciam servidores de linguagem em pasta não confiável.

HIPÓTESE: rodar os servidores com o Node do próprio Electron; o comando do servidor do TypeScript 7; quais servidores exigem recursos que o cliente oficial não traz; consumo de memória por servidor (sem medição); o servidor de ESLint executa a configuração e os plugins do projeto, e o de Tailwind a configuração.

## Não verificado

Windsurf/Devin Desktop; elegibilidade do Artifact Signing no Brasil; integração GitHub do ClickUp; termos da OpenAI sobre login ChatGPT em app de terceiros; desempenho de xterm.js e Monaco dentro do WebView2 (Tauri); como o Orca persiste estado.

## Barra lateral como hub de módulos (pesquisa de 2026-11-23, fase 1, D-251)

Pesquisa do produto-analista, só leitura; o protótipo de interface está em `src/interface/modulos/` (só em `npm run dev`). Resumo do que pesa nas decisões:

- FATO: nenhuma IDE de referência mistura projetos e módulos num trilho só (VS Code e JetBrains: uma janela por projeto; Cursor 3 e Orca: agentes ou worktrees dentro do painel; Zed: três docks configuráveis). O trilho do Mimic é o modelo Slack/Discord (espaços à esquerda).
- FATO (cálculo dos tokens): na janela mínima de 800×500, com 6 módulos de 40 px e o pé, sobra altura para cerca de um projeto visível. Precisa de regra de altura (recolher módulos num botão abaixo de certa altura).
- FATO: a RG-1 (`spec.md:525`) proíbe hoje rede além do ClickUp e do `gh`; GCP, AWS e o painel do Kaiser em `localhost:7799` esbarram nela. A D-055 já prevê painel lateral como lista de vistas e abas de outros tipos.
- FATO: nesta máquina não há `gcloud`, AWS CLI nem a pasta do Kaiser; o `gh` existe.
- GCP banco: o Cloud SQL Studio e a API `executeSql` aceitam DML e DDL (não são só leitura); resposta limitada a 10 MB e 5 min; token IAM de 1 h. Só um usuário de banco com SELECT ou réplica garante leitura.
- "Links efêmeros" tem pelo menos dez sentidos possíveis: Signed URL do Cloud Storage (até 7 dias, sem revogação individual), tag de revisão do Cloud Run (sem prazo nativo), `gcloud run services proxy`, túnel IAP, Auth Proxy, preview do Firebase, token curto, link do console já preenchido, função do sistema da empresa, pre-signed URL do S3. Pergunta aberta para o grill.
- AWS CloudWatch: o AWS Toolkit faz busca por padrão, Live Tail (cobrado por minuto após 1.800 min/mês) e grupos; o Logs Insights cobra por GB varrido (US$ 0,005/GB em us-east-1, fonte secundária) e tem `estimate` gratuito; consulta não cancelada continua rodando.
- Autenticação recomendada (HIPÓTESE de desenho): delegar a `gcloud` e `aws` como já se faz com o `gh` (R-16.7), sem o Mimic guardar credencial.
- Riscos: consulta destrutiva, ambiente errado (produção por homologação), dado pessoal na tela e enviado a agente (LGPD art. 6º e 46; sigilo bancário a confirmar), custo de consulta paga e do limite semanal do Claude.
- Perguntas para o grill (25, com recomendação), guardadas para quando ele quiser a funcionalidade de verdade: trilho único ou separado; módulo por projeto ou por janela; detalhes em aba; esconder e reordenar; atalhos; o que acende o selo; relação de Code review com o painel de contexto (F-16); quais módulos primeiro (recomendação: Agentes e Code review); escopo de Automações (D-039 primeiro); quem revisa (Kaiser); banco só homolog/réplica; sentido de "links efêmeros"; escopo AWS; exceções da RG-1; mascarar dados e nada em disco; política da empresa para dados de clientes; modos Profissional/Pessoal; tetos de custo; reusar scripts do Kaiser; onde ficam os hooks; ordem em relação à rodada de testes e à aba de git.

## Workspaces, notificações e code review automático (fase 1 da fatia 18, 2026-11-27)

Pesquisa do produto-analista, conferida pela sessão nos pontos que mudam o desenho. FATO tem fonte; HIPÓTESE não foi conferida.

Workspaces (D-295, D-296, D-298):
- FATO: já existe um sistema de perfis do git na máquina: `~/.config/git-identidades/perfis.conf` (nome, e-mail, login do `gh`, pasta do `gh`, owners, pastas, chave SSH) e `identidades.gitconfig` com `includeIf hasconfig:remote.*.url` por owner, incluído no `~/.gitconfig`. A skill `git-identidades` proíbe `gh auth switch` ("troca a conta global e quebra os outros mundos").
- FATO: a D-281 troca a conta global do `gh` ao ativar um projeto. Com agentes rodando em terminais de dois workspaces, isso faz um `gh` de um workspace sair com a conta do outro. O `gh` aceita conta por comando (`GH_CONFIG_DIR` ou `GH_TOKEN`) e declara a troca automática por contexto fora do escopo dele (cli/cli docs/multiple-accounts.md). O GitHub Desktop 3.7 passou a ter conta por repositório.
- FATO: nesta máquina o git usa o Git Credential Manager, não o `gh`, exceto no perfil Savant.
- FATO: `hiperbanco-mimic` tem `analise/` e `dev/` com os mesmos repositórios, `dev/.worktrees/` e um `projetos.json` do Kaiser; a varredura precisa de profundidade 2 e de critério para repetidos e worktrees.
- FATO: colisões com regras vigentes: tema no projeto (D-292) e cor do projeto tingindo a janela (R-01.6, R-06.1) contra tema e cor no workspace; "workspace" já é o do ClickUp (R-16.12); a R-01.4 recusa pasta que contém projeto aberto.
- Concorrentes: Warp e Windows Terminal colorem abas à mão e por diretório; o VS Code mostra a pasta real do terminal (`${cwdFolder}`) e em multi-root pergunta a pasta a cada terminal; nenhum liga o terminal à identidade do git.

Notificações e review (D-297):
- FATO (testado com `gh api`): `GET /notifications` funciona com o token do `gh`, `X-Poll-Interval: 60`, 5.000 pedidos/h; com `If-None-Match` volta 304 sem gastar o limite; `If-Modified-Since` gastou. Motivos `review_requested`, `author`, `comment`, `ci_activity` (só o que a própria pessoa disparou). Notificações são por conta: cada conta precisa da sua consulta.
- HIPÓTESE: "resposta a um review meu" não tem motivo próprio; sai dos threads de review (a operação `conversas` do executor já lê). CI das minhas PRs sai do `statusCheckRollup`.
- FATO: a RG-1 proíbe porta local, que é como o Orca recebe "agente aguardando" (hooks do Claude Code com porta). Alternativas sem porta: OSC 777/campainha do hook `Notification` e o "OSC 7501 Program Status Protocol" do Claude Code (docs de terminal-config); a especificação do 7501 não foi achada.
- HIPÓTESE: "comando falhou" exige shell integration (OSC 133/633); hoje o Mimic só sabe o código de saída do shell.
- FATO: toast no Windows exige atalho com AppUserModelID; os toasts ficam na Central e podem aparecer na tela de bloqueio (risco de sigilo e LGPD com título de PR de repositório do banco).
- FATO: a R-16.8 e a D-086 impedem hoje que conteúdo do GitHub vá a agente por iniciativa do Mimic e que o Mimic escreva sem gesto e confirmação: o "seguir no automático" e a automação de review precisam de decisão nominal do Eduardo.
- Concorrentes: GitHub Desktop avisa só o de alto sinal (check obrigatório falhou, reviews); Graphite, Reviewable e Gerrit organizam por "de quem é a vez", o que resolve a resposta a review sem contar comentários; a extensão de PR do VS Code usa selo, não toast; o CodeStream acabou em 2026-05 (depender de serviço de terceiro morre com ele).
- Riscos: conta errada por troca global; prompt injection de comentário de PR num agente que edita sem perguntar (D-264); ruído; consumo do limite semanal do Claude por uma automação a cada 5 min.

