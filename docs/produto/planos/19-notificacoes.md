# Mimic — Notificações simples (fatia 19) — Plano de implementação

Versão 1. Escopo cortado pela D-313 (Notificações só no simples) e feito no modo rápido da D-312. Numeração: F-18 é a fatia 19 no manifesto (D-310). Sem auditoria dos agentes produto-* (D-313).

> **Para quem executa:** SUB-SKILL OBRIGATÓRIA: `superpowers:subagent-driven-development`, com `superpowers:test-driven-development`. Os passos usam caixas (`- [ ]`). Modo rápido (D-312): cada tarefa roda só os testes dela, mais `npm run lint && npm run tipos`; a suíte inteira roda na tarefa 8.

**Objetivo:** o sino real na barra de título, com "Agente aguardando" lido do `status` do arquivo de sessão do Claude Code e com os avisos das PRs da conta de cada perfil (pedido de review, review recebido, resposta a um thread meu, verificações, PR mesclada ou fechada), mais o aviso de versão nova.

**Arquitetura:** tudo no principal, em `src/principal/notificacoes/`, sem `fs` próprio. O status do agente vem do mesmo leitor da fatia 20 (`lerSessaoDoClaude`), que passa a devolver também o `status`. O GitHub é consultado pelo executor único do `gh` (fila `fundo`), com uma operação nomeada nova, de texto fixo, que faz uma consulta GraphQL por conta e ciclo. Uma agenda por conta decide quando consultar, um registro decide o que vira aviso (marca d'água, chave HMAC, linha de base, agrupamento) e grava `notificacoes.json` pelo `Armazem`. A interface recebe uma visão pronta (`notificacoes.mudou`) e manda só ids.

**Stack:** a do projeto (Electron 45.3.0, React 19.3.1, TypeScript 6.0.3, zod 4.6.7, Vitest 5.1.0, @playwright/test 1.65.0). Nenhuma dependência nova. HMAC por `node:crypto`; segredo cifrado pelo `safeStorage` do Electron (a `Cifra` já usada pelo cofre do ClickUp).

**Spec:** `docs/produto/spec.md`, "F-18 — Notificações" e "Alterações em regras vigentes (F-17 e F-18)", ajustada pela D-313 e pela D-316 (que a tarefa 1 registra). Decisões D-297, D-299, D-302, D-304, D-308, D-311, D-312, D-313.

**Fecha:** CA-18.3 (adaptado), CA-18.4 a CA-18.10, CA-18.12 (adaptado), CA-18.15 a CA-18.20 e CA-18.22 a CA-18.23, nas partes que a D-313 mantém.

**Adiados pela D-313** (toast do Windows e atalho com AppUserModelID, integração de shell, "Terminal concluído" e "com falha", BEL e OSC, "Não incomodar", silenciar): CA-18.1, CA-18.2, CA-18.11, CA-18.13, CA-18.14 e CA-18.21 inteiros; as partes de toast de CA-18.3, CA-18.4 e CA-18.23; a de BEL e OSC de CA-18.3 e CA-18.16; a de silenciar de CA-18.15. Pela D-316: "PR apagada" de CA-18.20. Esses critérios continuam no manifesto com `fechaNaFatia: 19` e sem cláusula para a parte adiada, como os da parte 2 de Workspaces (auditoria da 18a), e a auditoria de entrega lista cada um com o motivo.

## Fato conferido: o `status` do arquivo de sessão

Conferido em 2026-11-28 nesta máquina, só nomes de campo e valores de `status`, sem `sessionId` nem outro valor:
- `%USERPROFILE%\.claude\sessions\` tem 4 `<pid>.json` e 4 `<pid>.<hex>.key` (outros arquivos do Claude, com `pidDomain`, `procStartFt` e `peerToken`; o leitor nunca os abre).
- Os `<pid>.json` (Claude Code 2.1.332) têm `pid`, `sessionId`, `cwd`, `startedAt`, `procStart`, `version`, `kind`, `entrypoint`, `name`, `nameSource`, `nameSince`, `updatedAt`, `status`, `statusUpdatedAt` e outros; `status` estava em `idle` (3) e `busy` (1).
- O próprio `claude.exe` 2.1.332 grava `status: "waiting"` com `waitingFor` (texto como `"input needed"`) quando espera a pessoa (permissão, pergunta, pedido de outro agente). Fora disso grava `busy` (turno rodando) ou `idle`. Os três valores e a tabela de exibição (`idle` "Idle", `busy` "Working…", `waiting` "Waiting") estão no código do executável.
- Consequência: o campo existe e serve. O Mimic lê só `status` e só aceita `busy`, `idle` e `waiting`; `waitingFor` nunca é lido (é texto livre).

## Decisões deste plano (a tarefa 1 as registra como D-316; a tarefa 8 leva à spec)

1. **Agente aguardando** (no lugar do BEL e do OSC de R-18.2): um terminal fora da tela cujo arquivo de sessão válido (o da fatia 20: `pid` e `procStart` conferidos) passa a `status: "waiting"`, ou passa de `busy` para `idle` (o turno terminou e o Claude espera a próxima instrução). Um aviso por terminal, só em memória. Some quando o terminal fica visível com a janela em foco, quando o `status` volta a `busy`, quando o terminal encerra ou fecha e quando o projeto fecha. "Fora da tela" como na spec; a interface informa qual terminal está visível, o principal sabe do foco da janela.
2. **Uma consulta GraphQL por conta e ciclo**, de texto fixo (nenhum valor de fora entra na consulta), com quatro buscas e no máximo 50 PRs no total (10 pedidos de review, 20 PRs abertas minhas, 10 PRs de outros que revisei, 10 PRs minhas fechadas). O teto de 4 pedidos por conta e ciclo vale para a agenda inteira (ciclo, retomada e rede de volta somados). O filtro pelos `owner` do perfil é feito no Mimic, sem diferenciar caixa; perfil sem `owner` (e "Nenhum") não filtra. Pedidos de review valem em qualquer repositório (R-18.3).
3. **Nada que não precisa é pedido**: a consulta não pede título, corpo nem nome; o login de quem revisou ou comentou só é comparado com o da conta e descartado. Os canários de CA-18.7 são provados pelo substituto, que manda título, corpo e nome na resposta.
4. **Verificações não têm data na API**: o evento de verificação (commit e estado final, `SUCCESS` ou `FAILURE`/`ERROR`) só é deduplicado pela chave; a marca d'água vale para os eventos com data.
5. **Disco sem login**: em `notificacoes.json`, a conta é uma chave HMAC do login (`contaChave`); o grupo é calculado na hora (não gravado); a frase da linha de base fica só em memória. Branch da PR só em memória.
6. **Erros**: 403 sem limite é "GitHub: sem acesso (<login>)" (a consulta única não diz o dono; o `errors` parcial do GraphQL, como o de SSO, só tira os nós afetados); conta sem login é "GitHub: sem login no perfil <perfil>" ou "GitHub: sem login na conta padrão", com "Entrar", que abre Contas e consumo; sem `gh` é "GitHub: gh não encontrado"; perfil inválido ou sumido (pasta vazia do Mimic) não é consultado.
7. **Clique numa PR**: entre os projetos abertos cujo `origin` é o `dono/repo` do aviso, primeiro os do workspace da conta do aviso, depois os de branch igual à da PR (se ela ainda está em memória), depois o primeiro na ordem; sem nenhum, o navegador pelo ponto único. "PR apagada" fica para depois (pediria um `gh` a cada clique).
8. **Rótulo do aviso agrupado**: o do tipo de maior prioridade entre as contagens, nesta ordem: pedido de review, mudanças pedidas, verificações com falha, resposta, aprovação, comentário, verificações passaram, mesclada, fechada.

## Restrições globais

- Valem as dos planos 01, 03, 18a e 20. `fs` só nas pastas da regra de lint: `notificacoes.json` pelo `Armazem` em `src/principal/dados/`, o segredo em `src/principal/dados/arquivo-de-segredo.ts`; `src/principal/notificacoes/` não importa `fs` nem cliente HTTP.
- O Mimic nunca chama `gh auth switch` nem `gh auth token`; a consulta só lê; pasta da conta por pedido (`ContextoDoGh.pasta`), fila `fundo`.
- R-16.8 para tudo que vem do GitHub: leitores tolerantes campo a campo, valores validados por lista fechada (dono e repositório com as mesmas expressões do executor, número inteiro positivo, id de até 100 caracteres `[A-Za-z0-9_=-]`, instante ISO de até 40 caracteres), nada a terminal, agente ou área de transferência; endereço de PR montado pelo Mimic (`https://github.com/<dono>/<repo>/pull/<n>`).
- Nunca vão a disco nem a log: título de PR, nome ou login de pessoa, conteúdo, login da conta, `sessionId`, `waitingFor`. Log só pelo `registrar`, com a operação e um código (`notificacoes.consulta`, `{ codigo }`).
- Textos de interface só em `src/compartilhado/textos.ts`, os da tarefa 7.
- Testes nunca usam o `gh` real, o Claude real nem a pasta pessoal real (`abrirMimic` com a pasta pessoal temporária; `MIMIC_TESTE_GH=1`; o substituto do Claude no PATH dos terminais). Títulos com o ID do critério; os de terminal com `@terminal`, os de prazo com `@tempo`; cada teste de critério entra em `testes/criterios.json` na tarefa 8.
- Commits `tipo(escopo): descrição` em pt-BR, sem coautoria, sem push; identidade da Savant conferida por `ident.sh verificar` antes do primeiro commit. O gancho de pré-commit continua desligado (D-312) até a tarefa 8.

## Review Focus

- Retomada da suspensão e rede de volta disparadas várias vezes seguidas, com um 429 pendente: nenhuma conta passa de 4 consultas em 5 minutos e nenhuma sai antes do fim da espera (teste na tarefa 4).
- `notificacoes.json` apagado ou corrompido com o segredo intacto, e segredo ilegível (outra conta do Windows) com o arquivo intacto: os dois viram linha de base, sem repetir avisos antigos (testes na tarefa 5).
- Mesma conta em dois workspaces com perfis de nomes diferentes e o mesmo `ghdir`: uma consulta por ciclo, não duas (teste na tarefa 4).
- Arquivo de sessão de um PID reaproveitado com `status: "waiting"`: não gera aviso, pela mesma conferência de `procStart` da fatia 20 (teste na tarefa 2).
- Resposta do `gh` com cabeçalhos e corpo enormes, ou com `Date` ausente ou inválido: a consulta é descartada sem mexer na marca d'água (teste na tarefa 3).

---

### Task 1: Apoio de testes, prova curta do `gh` e D-316

**Arquivos:**
- Modificar: `testes/programas/gh-substituto.mjs`, `testes/programas/claude-substituto.mjs`, `testes/apoio/pasta-pessoal.ts` (`ContaGhDeTeste.avisos?`), `docs/produto/planos/00-indice.md`, `docs/produto/decisoes.md`
- Testar: `testes/meta/substitutos.test.ts`, `testes/meta/substituto-claude.test.ts`

**Interfaces:**
- Produz (substituto do `gh`): `gh api graphql --include ...` com `query=` que contém `MimicAvisos` responde pelo cenário `avisos` da pasta: `{ status?: number (200); cabecalhos?: Record<string,string>; corpo?: unknown; codigo?: number }`, imprimindo `HTTP/2.0 <status> <frase>`, os cabeçalhos (`Date` padrão: a hora atual em RFC 7231), linha vazia e o corpo; código de saída `codigo` ou 0 para 2xx e 1 para os outros. Sem login: o mesmo de hoje. A chamada continua no registro (`argv`, `GH_CONFIG_DIR`).
- Produz (substituto do Claude): grava `status` (padrão `"busy"`) no `<pid>.json`; quando aparece `<USERPROFILE>\claude-status` (conteúdo `busy`, `idle` ou `waiting`), regrava com esse `status` (e `waitingFor: "input needed"` com `waiting`) e apaga o sinal.
- Produz (apoio): `ContaGhDeTeste.avisos?: { status?; cabecalhos?; corpo?; codigo? }` e `escreverCenarioDoGh(raiz, conta, cenario)` para trocar o cenário com o Mimic aberto.

- [ ] **Passo 0: prova curta (lacuna (a) da spec, parte da consulta), feita pelo executor, sem pedir nada ao Eduardo:** `gh api graphql --include -f query="query{rateLimit{remaining}}"` e `gh api --include repos/octocat/nao-existe-mimic` com a conta já logada da pasta padrão. Anotar só: a forma da primeira linha, os nomes dos cabeçalhos presentes (`Date`, `X-Ratelimit-Remaining`, `X-Ratelimit-Reset`, `Retry-After` se houver), se o `gh` imprime cabeçalhos e corpo na saída padrão também no 404 e o código de saída. Nunca o login nem o corpo. Se o `gh` não imprimir os cabeçalhos no erro, a tarefa 3 classifica pelo código e pela saída de erro (já previsto lá) e a prova diz isso.
- [ ] **Passo 1: testes que falham:** `o substituto responde a consulta MimicAvisos com status, Date e corpo do cenário da pasta pedida`; `o substituto responde 429 com retry-after e sai com 1`; `claude-status waiting regrava o status com o mesmo pid e procStart`.
- [ ] **Passo 2:** `npx vitest run --project meta testes/meta/substitutos.test.ts testes/meta/substituto-claude.test.ts` → FALHA.
- [ ] **Passo 3:** implementar os substitutos e o apoio.
- [ ] **Passo 4:** registrar a D-316 em `decisoes.md` com as oito decisões deste plano, o fato do `status` (seção acima) e o resultado do passo 0; na linha `- 19` de `00-indice.md`, depois de "Fecham: CA-18.1 a CA-18.23.", acrescentar "Plano `19-notificacoes.md`, simples pela D-313; adiados: CA-18.1, CA-18.2, CA-18.11, CA-18.13, CA-18.14, CA-18.21 e as partes de toast, BEL/OSC e silenciar." (a lista depois de "Fecham:" não muda: o meta compara com `fechaNaFatia`). `estado.json` e `criterios.json` já têm a fatia 19 (plano 20, tarefa 1).
- [ ] **Passo 5:** → PASSA; `npm run lint && npm run tipos`.
- [ ] **Passo 6: commit** `test(apoio): substitutos com consulta de avisos e status do agente; D-316`.

### Task 2: Status do agente e avisos "Agente aguardando"

**Arquivos:**
- Modificar: `src/principal/arquivos/sessoes-do-claude.ts`, `src/principal/terminais/sessoes-das-abas.ts`, `src/principal/terminais/supervisor.ts`
- Criar: `src/principal/notificacoes/avisos-do-agente.ts`
- Testar: `src/principal/arquivos/sessoes-do-claude.test.ts`, `src/principal/terminais/sessoes-das-abas.test.ts`, `src/principal/notificacoes/avisos-do-agente.test.ts`

**Interfaces:**
- Produz: `SessaoLida = { sessionId: string; status: EstadoDoAgente | null } | 'ausente' | 'ilegivel'` com `type EstadoDoAgente = 'busy' | 'idle' | 'waiting'` (outro valor ou ausente: `null`; a sessão continua válida). `SessoesDasAbas.aoAgente(fn: (terminalId: string, status: EstadoDoAgente | null) => void)`, chamado quando o status do dono muda (e com `null` quando a sessão é limpa ou esquecida); nada muda congelado. `Supervisor.aoAgente(fn: (terminal: { id: string; projetoId: string }, status: EstadoDoAgente | null) => void)` e `Supervisor.aoTerminalSaiu(fn: (terminalId: string) => void)` (encerrou ou fechou).
- Produz: `class AvisosDoAgente { constructor(deps: { agora(): number; idNovo(): string }); status(terminal: { id; projetoId }, status: EstadoDoAgente | null): void; visivel(terminalId: string | null, janelaComFoco: boolean): void; terminalSaiu(terminalId: string): void; projetoFechou(projetoId: string): void; avisos(): AvisoDoAgente[]; marcarLido(id: string): boolean; aoMudar(fn: () => void): () => void }` com `AvisoDoAgente = { id; terminalId; projetoId; quando: number; lido: boolean }`. Regras da decisão 1; um aviso por terminal (novo `waiting` com aviso ativo só atualiza `quando`).

- [ ] **Passo 1: testes que falham:** `status waiting, idle e busy lidos; outro valor dá null com a sessão válida; waitingFor nunca entra no resultado` (canário no `waitingFor`); `PID reaproveitado com status waiting continua ilegivel` (Review Focus); `aoAgente só dispara quando o status muda, e com null ao limpar`; `CA-18.3: waiting fora da tela gera um aviso; busy para idle fora da tela gera um aviso; waiting com o terminal visível e a janela em foco não gera`; `CA-18.3: o terminal ficar visível com a janela em foco tira o aviso; visível sem foco não tira`; `CA-18.16: o aviso some quando o terminal sai, quando o projeto fecha e quando o status volta a busy`; `dois waiting seguidos: um aviso`.
- [ ] **Passo 2:** `npx vitest run --project unitario src/principal/arquivos/sessoes-do-claude.test.ts src/principal/terminais/sessoes-das-abas.test.ts src/principal/notificacoes` → FALHA.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** → PASSA (também os testes já existentes desses dois arquivos da fatia 20).
- [ ] **Passo 5: commit** `feat(notificacoes): agente aguardando pelo status da sessão do Claude`.

### Task 3: Operação nomeada e leitura da consulta ao GitHub

**Arquivos:**
- Modificar: `src/principal/github/executor-do-gh.ts` (operação `avisos-da-conta`)
- Criar: `src/compartilhado/notificacoes.ts` (`TipoDeEvento`, `PRIORIDADE_DOS_EVENTOS: readonly TipoDeEvento[]` na ordem da decisão 8), `src/principal/notificacoes/consulta-do-github.ts`
- Testar: `src/principal/github/executor-do-gh.test.ts`, `src/principal/notificacoes/consulta-do-github.test.ts`

**Interfaces:**
- Produz (executor): `PedidoAoGh` ganha `{ operacao: 'avisos-da-conta' }`; `argumentosDoGh` devolve `['api', 'graphql', '--hostname', 'github.com', '--include', '-f', 'query=' + CONSULTA_DOS_AVISOS]`; `CONSULTA_DOS_AVISOS` é constante exportada, com o nome de operação `MimicAvisos`, `viewer { login }` e as quatro buscas (`type: ISSUE`, `sort:updated-desc`, `archived:false`): `pedidos` (first 10, `is:pr is:open review-requested:@me`, com `timelineItems(last: 5, itemTypes: [REVIEW_REQUESTED_EVENT]) { nodes { ... on ReviewRequestedEvent { id createdAt } } }`), `minhas` (first 20, `is:pr is:open author:@me`, com `headRefName`, `reviews(last: 20) { nodes { id state submittedAt author { login } } }`, `reviewThreads(last: 20) { nodes { comments(last: 10) { nodes { id createdAt author { login } } } } }`, `commits(last: 1) { nodes { commit { oid statusCheckRollup { state } } } }`), `revisadas` (first 10, `is:pr is:open reviewed-by:@me -author:@me`, com `headRefName` e os mesmos `reviewThreads`), `fechadas` (first 10, `is:pr is:closed author:@me`, com `state mergedAt closedAt`); todas com `id number repository { name owner { login } }`. Nunca `title`, `body` nem `name`.
- Produz (leitura): `lerRespostaHttp(saida: string): { status: number; cabecalhos: ReadonlyMap<string, string>; corpo: string } | null` (cabeçalhos em minúsculas, no máximo 64 KiB de cabeçalho); `classificarConsulta(resposta: RespostaDoGh, agora: number): ResultadoDaConsulta` com `ResultadoDaConsulta = { tipo: 'ok'; data: number; corpo: unknown } | { tipo: 'limite'; ate: number } | { tipo: 'sem-acesso' } | { tipo: 'sem-login' } | { tipo: 'sem-gh' } | { tipo: 'sem-rede' } | { tipo: 'inesperada' }` (`nao-encontrado` → `sem-gh`; `tempo-esgotado` e `falhou` → `sem-rede`; 200 com `Date` válido → `ok`; 401 → `sem-login`; 403 ou 429 com `retry-after` → `limite` até `agora + s*1000`; `x-ratelimit-remaining: 0` → `limite` até `x-ratelimit-reset*1000`; outro 403 → `sem-acesso`; sem cabeçalho HTTP, as mesmas regras de `semLogin` e `semConexao` de `pr-do-github.ts`, que passam a ser exportadas; o resto `inesperada`); `eventosDaConta(corpo: unknown, owners: readonly string[]): { login: string; eventos: EventoDoGithub[]; branches: ReadonlyMap<string, string> } | null` com `EventoDoGithub = { tipo: TipoDeEvento; dono: string; nome: string; pr: number; id: string; quando: number | null }` e `TipoDeEvento = 'pedido-de-review' | 'mudancas-pedidas' | 'verificacao-falhou' | 'resposta' | 'aprovacao' | 'comentario' | 'verificacao-passou' | 'mesclada' | 'fechada'` (`branches`: `dono/nome#n` → `headRefName` aceito por `branchAceita`, só em memória). Regras: review de outra pessoa (estado `APPROVED`, `CHANGES_REQUESTED`, `COMMENTED`; `PENDING` e `DISMISSED` fora); `resposta` = comentário de outra pessoa, depois do primeiro comentário da conta, num thread em que a conta comentou (em `minhas` e `revisadas`); verificação pelo `oid` e estado final (id `<oid>:<estado>`, `quando: null`); `mesclada`/`fechada` pelo `mergedAt`/`closedAt`; pedido de review pelo último `ReviewRequestedEvent` (sem ele, id `<id da PR>:pedido` e `quando: null`); filtro de `owner` da decisão 2 fora de `pedidos`; nó inválido sai sozinho; `viewer.login` inválido devolve `null`.

- [ ] **Passo 1: testes que falham:** `avisos-da-conta: argumentos fixos e a consulta sem title, body nem name`; `CA-18.18: a soma dos first da consulta é 50`; `lerRespostaHttp com CRLF, LF, cabeçalho de 70 KiB e sem linha vazia`; `classificarConsulta: cada ramo, com retry-after: 120 dando limite de 120 s`; `Date ausente ou inválido é inesperada` (Review Focus); `eventosDaConta: aprovação, mudanças, comentário e resposta de outros; review e resposta da própria conta não contam; CA-18.23: resposta de outra pessoa num thread meu de PR alheia conta e a minha não`; `owners filtram sem diferenciar caixa e lista vazia não filtra; pedido de review de fora dos owners conta`; `CA-18.7: canários em title, body, author.name e no login do revisor não aparecem em nada que eventosDaConta devolve` (o JSON do resultado não contém nenhum); `nó com dono com barra, número negativo ou id de 200 caracteres sai sem levar os outros`.
- [ ] **Passo 2:** `npx vitest run --project unitario src/principal/github/executor-do-gh.test.ts src/principal/notificacoes/consulta-do-github.test.ts` → FALHA.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** → PASSA.
- [ ] **Passo 5: commit** `feat(notificacoes): consulta nomeada dos avisos do GitHub e leitura tolerante`.

### Task 4: Agenda das contas

**Arquivos:**
- Criar: `src/principal/notificacoes/agenda-das-contas.ts`, `src/principal/notificacoes/contas-a-consultar.ts`
- Testar: `src/principal/notificacoes/agenda-das-contas.test.ts`, `src/principal/notificacoes/contas-a-consultar.test.ts`

**Interfaces:**
- Consome: `ResultadoDaConsulta` (tarefa 3); `ServicoDePerfis` e `VisaoDosProjetos` (18a).
- Produz: `contasAConsultar(visao: Pick<VisaoDosProjetos, 'workspaces'>, perfis: Pick<ServicoDePerfis, 'lista' | 'pastaDaConta' | 'pastaVazia'>): ContaParaConsulta[]` com `ContaParaConsulta = { chave: string; pasta: string | null; perfil: string | null; owners: string[] }` (uma por pasta distinta dos workspaces abertos; `chave` = a pasta ou `'padrao'`; `owners` unidos dos perfis da mesma pasta; a pasta vazia sai; "Nenhum" é a pasta padrão).
- Produz: `class AgendaDasContas { constructor(deps: { consultar(conta: ContaParaConsulta): Promise<ResultadoDaConsulta>; aoResultado(conta: ContaParaConsulta, resultado: ResultadoDaConsulta): void; agora(): number; agendar(fn: () => void, ms: number): () => void; aleatorio(): number }); definirContas(contas: ContaParaConsulta[]): void; retomou(): void; redeVoltou(): void; consultarAgora(): Promise<void>; estado(chave: string): { primeira: boolean; limiteAte: number | null }; encerrar(): void }`. Valores: `INTERVALO_MS = 300_000`; com n contas, a conta i começa em `i * INTERVALO_MS / n`; `retomou` e `redeVoltou`: uma consulta por conta em `aleatorio() * 30_000`, sem duplicar uma já marcada; `TETO_POR_JANELA = 4` consultas por conta em qualquer janela de 5 min (o pedido a mais é adiado para quando cabe); com `limite`, nada daquela conta sai antes de `ate`; uma conta por vez (a fila `fundo` já serializa); conta que sai da lista cancela o que estava marcado e uma consulta em andamento dela tem o resultado descartado; a janela minimizada não muda nada (D-299). `consultarAgora` (gancho de teste) consulta cada conta já, respeitando limite e teto.

- [ ] **Passo 1: testes que falham:** `CA-18.10: dois workspaces de perfis com pastas diferentes dão duas contas; mesma pasta por dois perfis dá uma, com os owners unidos` (Review Focus); `CA-18.10: Geral com Nenhum é a conta padrão; perfil inválido não é consultado`; `escalonadas: 3 contas começam em 0, 100 e 200 s`; `CA-18.18: retomou com 3 contas consulta cada uma uma vez em até 30 s`; `retomou e redeVoltou 10 vezes com um 429 pendente: nenhuma conta passa de 4 em 5 min e nada sai antes do fim da espera` (Review Focus); `CA-18.9: 429 com retry-after 120 não deixa consulta sair antes de 120 s`; `CA-18.10: tirar os workspaces de uma conta para as consultas dela e descarta o resultado em andamento`.
- [ ] **Passo 2:** `npx vitest run --project unitario src/principal/notificacoes/agenda-das-contas.test.ts src/principal/notificacoes/contas-a-consultar.test.ts` → FALHA.
- [ ] **Passo 3:** implementar (relógio falso nos testes, pelo `agendar` e `agora`).
- [ ] **Passo 4:** → PASSA.
- [ ] **Passo 5: commit** `feat(notificacoes): agenda das consultas por conta com teto e limite`.

### Task 5: Registro dos avisos, segredo e `notificacoes.json`

**Arquivos:**
- Modificar: `src/principal/dados/arquivo-de-segredo.ts` (`arquivoDeSegredo(pastaDados, nome)`, com `arquivoDeSegredoDoClickUp` mantido como atalho de `'clickup.bin'`), `src/principal/dados/esquemas.ts` (`EsquemaNotificacoes`, `NotificacoesPadrao`, `VERSAO_NOTIFICACOES = 1`, `MIGRACOES_NOTIFICACOES = {}`), `src/principal/dados/dados-do-mimic.ts` (armazém `notificacoes.json`)
- Criar: `src/principal/notificacoes/segredo-dos-avisos.ts`, `src/principal/notificacoes/registro-de-avisos.ts`
- Testar: `src/principal/notificacoes/registro-de-avisos.test.ts`, `testes/integracao/dados/notificacoes.test.ts`

**Interfaces:**
- Consome: `TipoDeEvento` e `EventoDoGithub` (tarefa 3).
- Produz (esquema, tudo `.catch` campo a campo como os outros esquemas): `{ versaoEsquema: 1; contas: Record<contaChave, { marca: string /* ISO */; ultima: string }>; chaves: Record<string, number /* vistoEm, ms */>; avisos: AvisoGuardado[] }` com `AvisoGuardado = { id: string; tipo: 'github'; contaChave: string; dono: string; nome: string; pr: number; contagens: Partial<Record<TipoDeEvento, number>>; inicio: string; atualizado: string; lido: boolean } | { id: string; tipo: 'versao'; versao: string; atualizado: string; lido: boolean }` (até 200; `versao` com a expressão de `ETIQUETA_DE_VERSAO` sem o `v`). Nada mais.
- Produz: `segredoDosAvisos(arquivo: ArquivoDeSegredo, cifra: Cifra): { carregar(): Promise<{ segredo: Buffer; novo: boolean }> }` (32 bytes aleatórios; sem cifra disponível, ou arquivo ilegível ou de outra conta do Windows, um segredo novo, gravado quando há cifra; `novo: true`).
- Produz: `class RegistroDeAvisos { constructor(deps: { armazem: Pick<Armazem<Notificacoes>, 'ler' | 'alterar'>; segredo: { carregar(): Promise<{ segredo: Buffer; novo: boolean }> }; agora(): number; idNovo(): string }); carregar(): Promise<void>; aplicarConsulta(login: string, data: number, eventos: readonly EventoDoGithub[]): { novos: number; linhaDeBase: boolean }; avisarVersao(versao: string): void; marcarLido(id: string): boolean; marcarTodos(): void; avisos(): readonly AvisoGuardado[]; contaChave(login: string): string; aoMudar(fn: () => void): () => void }`. Regras: chave = HMAC-SHA256(segredo, `login\0dono/nome\0pr\0tipo\0id`, tudo minúsculo exceto o id) em base64url; `contaChave` = HMAC de `conta\0login` cortado em 22 caracteres; linha de base (tudo vira visto, nenhum aviso, `linhaDeBase: true`, marca = `data`) quando a conta não tem marca, quando `data - marca > 7 dias`, ou quando `carregar` achou o segredo `novo` ou o armazém `reiniciado` (aí todas as contas recomeçam); fora disso, evento com `quando !== null && quando < marca - 10 min` nunca vira aviso; chave já vista só renova o `vistoEm`; agrupamento: mesmo `contaChave`, `dono/nome` e `pr`, e o evento dentro de `inicio + 5 min` (pelo `quando`, ou pela `data` sem `quando`) soma na contagem, atualiza `atualizado` e volta a não lido; senão aviso novo; chaves não vistas há 30 dias saem, teto de 5.000 (sai a de `vistoEm` mais antigo); acima de 200 avisos sai o lido mais antigo, e sem lido o mais antigo; versão: um aviso por versão (chave `versao\0<versão>`), também depois de reiniciar; uma gravação por chamada.

- [ ] **Passo 1: testes que falham:** `CA-18.5: primeira consulta com 40 eventos antigos não gera aviso e diz linha de base; evento novo depois gera`; `CA-18.4: o mesmo evento no ciclo seguinte e depois de recarregar não gera de novo; comentário de 40 dias num thread relido não gera`; `CA-18.6: três comentários e uma aprovação em 5 min viram um aviso com as contagens; o sexto minuto abre outro`; `CA-18.19: evento novo num aviso lido o volta a não lido`; `CA-18.15: com 200 avisos sai o lido mais antigo; todos não lidos, sai o mais antigo; marcarTodos zera`; `CA-18.17: a mesma versão gera um aviso só, também depois de recarregar`; `conta sem consulta há 8 dias vira linha de base`; `segredo novo com o arquivo intacto vira linha de base para todas as contas` (Review Focus); integração com o `Armazem` real: `CA-18.5: notificacoes.json apagado vale como linha de base`; `notificacoes.json corrompido com o segredo intacto vira linha de base sem repetir` (Review Focus); `CA-18.22: as contagens voltam iguais depois de reabrir o armazém`; `CA-18.7: canário do login da conta não aparece em notificacoes.json` (o arquivo lido como texto).
- [ ] **Passo 2:** `npx vitest run --project unitario src/principal/notificacoes/registro-de-avisos.test.ts && npx vitest run --project integracao testes/integracao/dados/notificacoes.test.ts` → FALHA.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** → PASSA; `npx vitest run --project unitario src/principal/dados src/principal/contexto` (o cofre do ClickUp continua igual).
- [ ] **Passo 5: commit** `feat(notificacoes): registro de avisos com marca d'água, chave HMAC e notificacoes.json`.

### Task 6: Serviço, canais, destino do clique e ligação no principal

**Arquivos:**
- Criar: `src/principal/notificacoes/servico-de-notificacoes.ts`, `src/principal/notificacoes/repositorios-dos-projetos.ts`, `src/compartilhado/canais-notificacoes.ts`, `src/principal/canais/notificacoes.ts`
- Modificar: `src/compartilhado/canais.ts`, `src/principal/index.ts` (montagem; `powerMonitor` `resume`; `net.isOnline()` a cada 30 s depois de um `sem-rede`; `janela` `focus`/`blur`; estado da atualização com `nova` → `avisarVersao`; ganchos do artefato de teste `consultarAvisosAgora(): Promise<void>` e `avisarVersao(versao: string): void` em `GanchosDeTeste`), `testes/artefato-diario/sem-substitutos.test.ts`, `docs/produto/canais.md`, `testes/meta/inventario-canais.test.ts`, `testes/integracao/canais/matriz.test.ts`
- Testar: `src/principal/notificacoes/servico-de-notificacoes.test.ts`

**Interfaces:**
- Consome: tarefas 2 a 5; `LeitorDeRemoto` e o estado git (branch) de cada projeto aberto; `Sistema.abrirLink`; `ExecutorDoGh` e o resolvedor do `gh`.
- Produz: `repositoriosDosProjetos(deps: { remoto: LeitorDeRemoto; branch(projetoId: string): string | null; pastasDeProjeto(): string[] }): { atualizar(projetos: readonly { id: string; raiz: string }[]): Promise<void>; de(projetoId: string): { dono: string; nome: string } | null }` (só `tipo: 'github'`; relido quando a branch ou a lista de projetos muda).
- Produz (compartilhado): `VisaoDasNotificacoes = { naoLidos: number; buscando: boolean; erros: { chave: string; codigo: 'sem-gh' | 'sem-login' | 'sem-acesso' | 'limite'; login: string | null; perfil: string | null; ate: number | null }[]; linhasDeBase: { login: string; data: number }[]; grupos: { id: string; tipo: 'workspace' | 'outros' | 'mimic'; rotulo: string; avisos: AvisoNaLista[] }[] }` com `AvisoNaLista = { id: string; tipo: TipoDeEvento | 'versao' | 'agente'; contagens: Partial<Record<TipoDeEvento, number>>; projeto: string | null; repositorio: string | null; pr: number | null; versao: string | null; quando: number; lido: boolean }` (o `tipo` dos de GitHub é o rótulo da decisão 8). Grupos: um por workspace (rótulo = nome; aviso de GitHub vai ao workspace do primeiro projeto aberto, na ordem, cujo `origin` é o `dono/repo`; o de agente, ao do projeto), "Outros repositórios (<login>)" por conta (`contaChave` → login da conta em memória; conta desconhecida agora: rótulo "Outros repositórios") e "Mimic" para a versão; dentro do grupo, do mais recente ao mais antigo.
- Produz (canais, todos sem caminho e com ids validados): `notificacoes.estado({}) → VisaoDasNotificacoes`; evento `notificacoes.mudou`; `notificacoes.marcarLido({ avisoId })`; `notificacoes.marcarTodos({})`; `notificacoes.terminalVisivel({ terminalId: identificador | null })`; `notificacoes.abrir({ avisoId }) → DestinoDoAviso` com `DestinoDoAviso = { tipo: 'terminal'; workspaceId: string; projetoId: string; terminalId: string } | { tipo: 'terminal-fechado' } | { tipo: 'pr-no-projeto'; workspaceId: string; projetoId: string } | { tipo: 'navegador'; aberto: boolean } | { tipo: 'configuracoes' } | { tipo: 'nao-encontrado' }` (marca lido; a escolha do projeto pela decisão 7; o navegador pelo `sistema.abrirLink` com o endereço montado aqui).
- O serviço liga: `aoResultado` da agenda → `eventosDaConta` + `registro.aplicarConsulta` (com `ok`) ou o erro da conta (os outros tipos), `sem-rede` calado; `definirContas(contasAConsultar(...))` a cada `projetos.mudou` e `perfis` mudando; `buscando` enquanto alguma conta não teve a primeira resposta e não há aviso.

- [ ] **Passo 1: testes que falham:** `CA-18.19: aviso de repositório aberto cai no workspace dele, de repositório não aberto em Outros repositórios (<login>), a versão em Mimic`; `CA-18.8: dois projetos na mesma branch em repositórios diferentes: abrir ativa o do repositório da PR; sem projeto, abrirLink recebe https://github.com/dono/repo/pull/7`; `abrir escolhe primeiro o projeto do workspace da conta do aviso`; `CA-18.20: abrir um aviso de terminal já fechado dá terminal-fechado e não ativa nada`; `CA-18.12: sem gh ou sem login, o erro da conta aparece e os avisos de agente continuam`; `CA-18.17: verificação que passa e PR mesclada ficam só no sino` (nenhuma outra saída além da visão); `nenhum login, título ou nome vai ao registrar` (espia o `registrar` com canários em toda a resposta do substituto falso); casos da matriz dos canais novos (entrada inválida, campo desconhecido, id desconhecido); em `sem-substitutos`: `a cópia de uso diário não tem consultarAvisosAgora nem avisarVersao`.
- [ ] **Passo 2:** `npx vitest run --project unitario src/principal/notificacoes/servico-de-notificacoes.test.ts` → FALHA.
- [ ] **Passo 3:** implementar o serviço, os canais e a ligação no `index.ts`.
- [ ] **Passo 4:** → PASSA; `npm run tipos`; `npx vitest run --project meta testes/meta/inventario-canais.test.ts`; `npx vitest run --project integracao testes/integracao/canais/matriz.test.ts`.
- [ ] **Passo 5: commit** `feat(notificacoes): serviço, canais e destino do clique`.

### Task 7: O sino na barra de título

**Arquivos:**
- Criar: `src/interface/notificacoes/SinoDeNotificacoes.tsx`, `src/interface/notificacoes/fonte-das-notificacoes.ts`, `src/interface/notificacoes/sino.css`, `src/interface/notificacoes/formatar.ts`
- Modificar: `src/interface/casca/BarraDeTitulo.tsx` (o sino real sempre, cortado no `NIVEL_SEM_SINO`; o `NotificacaoDeRevisao` do protótipo continua só em `__MIMIC_DEV__`), `src/interface/casca/Casca.tsx` (manda `notificacoes.terminalVisivel` quando o terminal na tela muda: projeto ativo, visão com terminal, aba ativa), `src/compartilhado/textos.ts`, `src/interface/modulos/modulos.css` (sai o CSS do protótipo)
- Apagar: `src/interface/modulos/SinoDeNotificacoes.tsx` (protótipo da D-266)
- Testar: `src/interface/notificacoes/formatar.test.ts`, `testes/e2e/notificacoes/CA-18.4-github.spec.ts`, `testes/e2e/notificacoes/CA-18.3-agente.spec.ts`, `testes/e2e/notificacoes/CA-18.19-sino.spec.ts`

**Interfaces:**
- Consome: os canais da tarefa 6; `abrirPainel` e a memória do painel (aba `'pr'`), `abrirConfiguracoes`, `workspaces.ativar`, `projetos.ativar`, `terminais.ativar`, `moduloAtivo.definir('consumo')`.
- Produz (textos, exatos): `rotuloDoSino(n) = "Notificações, " + n + " não lidas"`; selo `n > 99 ? "99+" : String(n)`; `NENHUMA_NOTIFICACAO = "Nenhuma notificação"`; `BUSCANDO_AVISOS = "Buscando avisos do GitHub…"`; `MARCAR_COMO_LIDO = "Marcar como lido"`; `MARCAR_TODOS_COMO_LIDOS = "Marcar todos como lidos"`; `TERMINAL_FECHADO = "Terminal fechado"`; `OUTROS_REPOSITORIOS = (login) => "Outros repositórios (" + login + ")"`; `GRUPO_MIMIC = "Mimic"`; `linhaDeBase(data, login) = "Avisos anteriores a " + data + " de " + login + " foram marcados como vistos"`; erros: `"GitHub: gh não encontrado"`, `"GitHub: sem login no perfil " + perfil` ou `"GitHub: sem login na conta padrão"` (com o botão `"Entrar"`), `"GitHub: sem acesso (" + login + ")"`, `"GitHub: limite de pedidos; volta às " + HH:MM`; rótulos: `"Pedido de review"`, `"Mudanças pedidas"`, `"Verificações com falha"`, `"Resposta ao seu review"`, `"PR aprovada"`, `"Review com comentário"`, `"Verificações passaram"`, `"PR mesclada"`, `"PR fechada"`, `"Versão nova do Mimic"`, `"Agente aguardando"`; contagens (só com mais de um evento): `"1 comentário"`/`"N comentários"`, `"1 aprovação"`/`"N aprovações"`, `"1 pedido de mudanças"`/`"N pedidos de mudanças"`, `"1 resposta"`/`"N respostas"`, `"1 pedido de review"`/`"N pedidos de review"`, na ordem da decisão 8, unidas por ", " e " e " no último (`"3 comentários e 1 aprovação"`).
- Produz (`formatar.ts`): `tempoDoAviso(quando: number, agora: number): string` ("agora" abaixo de 1 min, "há N min" abaixo de 60 min, "há N h" no mesmo dia, "ontem", senão "dd/mm"); `contagemDoAviso(contagens): string | null`.
- Comportamento (R-18.8 menos silêncio e "Não incomodar"): botão com `aria-label` de `rotuloDoSino` e `aria-expanded`; a lista é `role="dialog"` `aria-label="Notificações"`, com cada grupo `role="group"` e o rótulo; abre com o foco no primeiro não lido (sem não lido, no primeiro aviso; vazio, em "Marcar todos como lidos"); setas para cima e para baixo andam entre avisos (tabindex móvel), Tab vai às ações; Esc e clique fora fecham e devolvem o foco ao sino; cada aviso mostra o rótulo, o projeto ou `dono/repo`, `PR #<n>`, a contagem e o tempo; uma região `aria-live="polite"` anuncia "Nova notificação: <rótulo>" (conferência manual, D-312). Clique: `terminal` → ativa workspace, projeto, visão Terminal e a aba; `pr-no-projeto` → ativa e abre o painel na aba PR; `configuracoes` → abre as Configurações na seção Atualização; `terminal-fechado` → o aviso mostra "Terminal fechado" no lugar do tempo e nada abre.

- [ ] **Passo 1: testes que falham:** `formatar: os cinco tempos e as contagens com plural e " e "`; `CA-18.15: selo 99+ com 120 não lidos` (unitário do componente pela fonte falsa, ou pela visão no e2e); e2e `CA-18.4 e CA-18.5: primeira consulta sem aviso com a frase de linha de base; pedido de review novo aparece em Outros repositórios (<login>) com "Notificações, 1 não lidas"; reabrir o Mimic e consultar de novo não duplica`; e2e `CA-18.7: canários do título, do revisor e do comentário do substituto não aparecem na lista, em notificacoes.json nem no log, antes e depois de reabrir`; e2e `CA-18.8: clicar no aviso de PR ativa o projeto do repositório e abre o painel na aba PR`; e2e `CA-18.3 @terminal: claude-status waiting num terminal de projeto em segundo plano gera "Agente aguardando"; clicar leva à aba; o aviso some`; e2e `CA-18.16 @terminal: fechar o terminal tira o aviso`; e2e `CA-18.19: pelo teclado a lista abre no primeiro não lido, as setas andam e Esc devolve o foco ao sino`; e2e `CA-18.15: Marcar todos como lidos zera; aviso de versão (gancho avisarVersao) leva às Configurações`; e2e `CA-18.10: dois workspaces com perfis de pastas diferentes: o registro do substituto tem uma consulta MimicAvisos por pasta a cada consultarAvisosAgora`.
- [ ] **Passo 2:** `npx vitest run --project unitario src/interface/notificacoes && npx playwright test testes/e2e/notificacoes` → FALHA.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** → PASSA; e2e `testes/e2e/janela/barra-de-titulo` (o corte do sino na ordem) e os da 18a que usam a barra de título.
- [ ] **Passo 5: commit** `feat(interface): sino de notificações real na barra de título`.

### Task 8: Verificação da fatia, spec e auditoria de entrega

- [ ] **Passo 1:** editar `docs/produto/spec.md` pela D-313 e pela D-316: R-18.2 passa a ser o `status` do arquivo de sessão (decisão 1, com "fora da tela" e o fim do aviso), sai "O protocolo de status do Claude Code fica fora desta versão" de R-18.2 e de "Fora de escopo"; R-18.1, R-18.10, R-18.11, as partes de silêncio e "Não incomodar" de R-18.7 e R-18.8, e os critérios adiados (lista do topo) ficam marcados "Adiado (D-313)"; R-18.3 e R-18.5 ganham a consulta única com 50 PRs e o filtro de `owner` no Mimic (decisão 2); R-18.6, as verificações sem data (decisão 4); R-18.7, `contaChave` no lugar do login e o grupo calculado (decisão 5); os erros, os textos da decisão 6; R-18.9, a escolha do projeto e "PR apagada" adiado (decisão 7); CA-18.3 reescrito para `waiting` e `busy`→`idle`; CA-18.12 "os avisos de agente continuam"; a lacuna declarada: (b) adiada, (c) respondida pelo fato desta fatia, (a) com a prova da tarefa 1; em "Alterações em regras vigentes": D-047 (integração de shell) e o `Mimic.lnk` de RG-2 adiados.
- [ ] **Passo 2:** religar o gancho de pré-commit (`core.hooksPath`, D-312) e rodar `npm run verificar` inteiro; falha desta fatia é corrigida na tarefa dona, nunca afrouxando o critério; falha de fatia anterior ou do ambiente vai para a lista da auditoria, como na 18a.
- [ ] **Passo 3:** `testes/criterios.json`: cada CA-18.x mantido aponta para o teste que passou (cláusula com `texto`, `tipo`, `arquivo`, `titulo`, `fatia: 19`); os adiados ficam sem cláusula para a parte adiada; `npx vitest run --project meta testes/meta/cobertura-criterios.test.ts` → PASSA.
- [ ] **Passo 4:** auditoria de entrega em `docs/produto/auditorias/<data>-entrega-fatia-19.md` (no formato da `2026-11-28-entrega-fatia-18a.md`): commits, o que passou, o que falhou e de quem é, o que foi adiado e por quê (D-313, D-316), decisões do controlador na execução, Minors adiados, e o que só o Eduardo confere no uso (o anúncio ao leitor de tela, a aparência do sino, um ciclo real com a conta dele).
- [ ] **Passo 5:** `docs/produto/ESTADO.md` com a linha da fatia 19 e o pendente; `decisoes.md` com as decisões novas da execução (D-317 em diante, se houver).
- [ ] **Passo 6: commit** `docs(produto): fatia 19 verificada`.

## Cobertura dos critérios

| Critério | Tarefa | Teste |
|---|---|---|
| CA-18.3 (adaptado: `status`) | 2, 7 | `avisos-do-agente.test.ts`, `CA-18.3-agente.spec.ts` |
| CA-18.4 | 5, 7 | `registro-de-avisos.test.ts`, `CA-18.4-github.spec.ts` |
| CA-18.5 | 5, 7 | `registro-de-avisos.test.ts`, `notificacoes.test.ts` (integração), `CA-18.4-github.spec.ts` |
| CA-18.6 | 5 | `registro-de-avisos.test.ts` |
| CA-18.7 | 3, 5, 6, 7 | `consulta-do-github.test.ts`, `notificacoes.test.ts`, `servico-de-notificacoes.test.ts`, `CA-18.4-github.spec.ts` |
| CA-18.8 | 6, 7 | `servico-de-notificacoes.test.ts`, `CA-18.4-github.spec.ts` |
| CA-18.9 | 3, 4 | `consulta-do-github.test.ts`, `agenda-das-contas.test.ts`; a fila interativa à frente: `executor-do-gh.test.ts` (18a, "a fila interativa não espera") |
| CA-18.10 | 4, 7 | `contas-a-consultar.test.ts`, `agenda-das-contas.test.ts`, `CA-18.19-sino.spec.ts` |
| CA-18.12 (adaptado) | 6 | `servico-de-notificacoes.test.ts` |
| CA-18.15 (sem silenciar) | 5, 7 | `registro-de-avisos.test.ts`, `CA-18.19-sino.spec.ts` |
| CA-18.16 (sem OSC) | 2, 7 | `avisos-do-agente.test.ts`, `CA-18.3-agente.spec.ts` |
| CA-18.17 | 5, 6 | `registro-de-avisos.test.ts`, `servico-de-notificacoes.test.ts` |
| CA-18.18 | 3, 4 | `executor-do-gh.test.ts` (soma 50), `agenda-das-contas.test.ts` |
| CA-18.19 | 5, 6, 7 | `registro-de-avisos.test.ts`, `servico-de-notificacoes.test.ts`, `CA-18.19-sino.spec.ts` |
| CA-18.20 (sem PR apagada) | 6 | `servico-de-notificacoes.test.ts` |
| CA-18.22 | 5 | `notificacoes.test.ts` (integração) |
| CA-18.23 (sem toast) | 3 | `consulta-do-github.test.ts` |
| CA-18.1, 18.2, 18.11, 18.13, 18.14, 18.21 | — | adiados (D-313) |
