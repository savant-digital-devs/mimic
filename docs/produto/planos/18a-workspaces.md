# Mimic — Workspaces (fatia 18) — Plano de implementação

Versão 2, revista pelas auditorias do `produto-arquiteto` e do `produto-qa` da versão 1 (3 + 1 bloqueantes). Numeração: F-17 é a fatia 18 e F-18 é a fatia 19 no manifesto (D-310); "18a/18b" eram rótulos de conversa.

> **Para quem executa:** SUB-SKILL OBRIGATÓRIA: `superpowers:subagent-driven-development`, com `superpowers:test-driven-development`. Os passos usam caixas (`- [ ]`). A suíte inteira (`lint`, `tipos`, `unitario`, `meta`) fica verde ao fim de cada tarefa; a integração e o e2e dos arquivos que a tarefa toca também.

**Objetivo:** trocar a barra de projetos por workspaces (grupos de projetos com ícone, cor, tema e perfil do git), com seletor de projetos no explorador, conta do `gh` por workspace sem troca global, gravação de identidade confirmada e migração dos dados para o formato 5.

**Arquitetura:** o serviço de projetos continua o dono único de `projetos.json` (formato 5, com os workspaces). Perfis e identidade moram em `src/principal/identidade/`; procura, classificação de pasta e resultados de procura em `src/principal/workspaces/`. O executor do `gh` é uma instância só, com três filas independentes (interativa, fundo, download), cada uma com um `gh` por vez, e recebe a pasta do `gh` por pedido. A interface recebe a visão por `projetos.mudou` (workspaces e projetos juntos) e manda ids e índices, nunca caminhos. Dependência sem ciclo: o `index.ts` injeta no serviço de projetos as funções de perfil de que ele precisa.

**Stack:** a do projeto (Electron 45.3.0, React 19.3.1, TypeScript 6.0.3, zod 4.6.7, Vitest 5.1.0, @playwright/test 1.65.0). Nenhuma dependência nova; ícones dos workspaces da biblioteca já embutida (D-280).

**Spec:** `docs/produto/spec.md`, "F-17 — Workspaces" e "Alterações em regras vigentes (F-17 e F-18)". Decisões D-294 a D-310. Gaps: `auditorias/2026-11-27-gaps-spec-f17-f18.md`.

**Fecha:** CA-17.1 a CA-17.34, e as cláusulas reescritas de CA-01.12, CA-06.1, CA-06.5, CA-06.10, CA-07.2, CA-D.4, CA-G.1 e CA-16.18 (o `fechaNaFatia` delas passa a 18 no manifesto).

## Restrições globais

- Valem as dos planos 01 e 03. `fs` só em `src/principal/arquivos/`, `src/principal/dados/`, `src/principal/identidade/` e `src/principal/workspaces/` (regra em `eslint.config.js`, ampliada na tarefa 2). Log só pelo `registrar`, nunca com nome de projeto, caminho, nome, e-mail, `ghdir` ou login de perfil (RG-4).
- Textos de interface só em `src/compartilhado/textos.ts`, exatamente os da spec, com singular e plural.
- O Mimic nunca chama `gh auth switch` nem `gh auth token` e nunca escreve em `perfis.conf` nem em `~/.gitconfig`.
- O git que grava roda pelo caminho de `resolverGit`, com `--end-of-options`, só com `config --local user.name|user.email` e `config --local --unset user.name|user.email`.
- Testes nunca leem nem gravam a pasta pessoal real: `abrirMimic` sempre usa a pasta pessoal temporária (`HOME`, `USERPROFILE`, `XDG_CONFIG_HOME`, `APPDATA`, `LOCALAPPDATA` com o `userData` do Electron apontado à parte) e define `MIMIC_TESTE_PERFIS`; no artefato de teste, sem essa variável o leitor de perfis recusa o caminho real; todo git de teste roda com o `env` temporário e `GIT_CONFIG_NOSYSTEM=1`.
- Nenhum teste roda o `gh` de verdade: o executor e os terminais do artefato de teste usam o substituto.
- Testes com prazo levam `@tempo` e os de terminal `@terminal` no título (repetidos 5 vezes na entrega). Um teste por cláusula que pede abertura nova do Mimic; `test.setTimeout` só no de carga.
- Cada teste de critério leva o ID e a cláusula no título e entra em `testes/criterios.json` na mesma tarefa.
- Commits `tipo(escopo): descrição` em pt-BR, sem coautoria, sem push; identidade da Savant conferida por `ident.sh verificar` antes do primeiro commit.

## Review Focus

- `perfis.conf` editado com um diálogo de perfil aberto: o diálogo recarrega a lista e "Gravar" com um perfil que sumiu é recusado com "Perfil <nome> não encontrado" (testes nas tarefas 3 e 14).
- `origin` em SSH (`git@github.com:Dono/repo.git`) e `owner` com outra caixa: dono reconhecido igual ao HTTPS na pré-seleção e no plano de gravação (testes nas tarefas 3, 7 e 9).
- Pasta renomeada por fora com o diálogo "Novo workspace" aberto: "Criar" pula a pasta com aviso e não cria projeto indisponível (teste na tarefa 7).
- Dois workspaces com o mesmo nome: dica da coluna e "Já está no workspace <nome>" mostram também a pasta-raiz (testes nas tarefas 11 e 13).
- Dois "Mover para…" seguidos do mesmo projeto: uma gravação, um workspace (teste na tarefa 6).

---

### Tarefa 1: Commit da D-294 e apoio de testes

**Arquivos:**
- Commit à parte do que já está no disco: `feat(casca): barra de título limpa e conta do GitHub na barra de status (D-294)` com `BarraDeTitulo.tsx`, `BarraDeStatus.tsx`, `barra-de-titulo.css`, `SeletorDoGithub.tsx`, `contas.css`.
- Criar: `testes/programas/gh-substituto.mjs`, `testes/programas/gh.cmd` (chama o substituto pelo `node.exe` embutido), `testes/apoio/pasta-pessoal.ts`, `testes/apoio/repositorios.ts`
- Modificar: `testes/apoio/abrir-mimic.ts`, `testes/apoio/dados-do-mimic.ts`, `src/principal/index.ts` (bordas de teste), `scripts/apoio/criterios.mjs` e `criterios.d.mts` (fatias até 19), `docs/produto/planos/estado.json`, `docs/produto/planos/00-indice.md`, `testes/criterios.json`, `testes/meta/cobertura-criterios.test.ts`, `testes/artefato-diario/sem-substitutos.test.ts`, `scripts/verificar.mjs` (fotografia da pasta pessoal real na primeira etapa e comparação numa última etapa)
- Testar: `testes/meta/substitutos.test.ts`

**Interfaces:**
- Produz: `criarPastaPessoal(opcoes: { perfis?: string; gitconfig?: string; contasGh?: Record<string, { login: string; logado: boolean; acessoAoMimic?: boolean }> }): Promise<{ raiz: string; env: Record<string, string> }>` (cria as pastas do `gh` por conta em `raiz\.config\gh-<nome>` e a pasta padrão em `raiz\AppData\Roaming\GitHub CLI`); `criarRepositorio(pasta: string, env: Record<string, string>, opcoes: { origin?: string; email?: string }): Promise<void>`; `abrirMimic` ganha `pastaPessoal?: Awaited<ReturnType<typeof criarPastaPessoal>>` e, sem ela, cria uma vazia.
- No artefato de teste: o `resolver` do `gh` devolve `{ arquivo: process.execPath, prefixo: [<gh-substituto.mjs>], env: { ELECTRON_RUN_AS_NODE: '1' } }` quando `MIMIC_TESTE_GH=1` (o executor ganha o campo `prefixo`); os terminais recebem no PATH a pasta de `testes/programas/` (o `gh.cmd`); o caminho do `perfis.conf` vem de `MIMIC_TESTE_PERFIS`. A cópia de uso diário ignora as três variáveis.
- O substituto lê o cenário de `<GH_CONFIG_DIR ou pasta padrão>\substituto.json`, responde `api user`, `auth status`, `api`, `pr list`, `pr view`, `release list/download` por cenário, e acrescenta cada chamada (`argv`, `cwd`, `GH_CONFIG_DIR`, hora) em `MIMIC_TESTE_GH_REGISTRO`.
- Manifesto: fatias 18 (F-17) e 19 (F-18); cada CA-17.x e CA-18.x entra como `pendente`; o meta conta os IDs lidos da spec (275 hoje).

- [ ] **Passo 1: testes que falham:** `o substituto responde a conta da pasta pedida`; `o substituto registra auth switch e auth token`; `abrirMimic sem pastaPessoal não usa o USERPROFILE real nem o APPDATA real`; `criarRepositorio não lê o .gitconfig real` (canário `init.defaultBranch` no real não aparece); em `testes/artefato-diario/sem-substitutos.test.ts`: `a cópia de uso diário ignora MIMIC_TESTE_GH, MIMIC_TESTE_PERFIS e não tem o PATH do substituto`.
- [ ] **Passo 2:** `npx vitest run --project meta testes/meta/substitutos.test.ts` → FALHA.
- [ ] **Passo 3:** implementar o substituto, o `gh.cmd`, a pasta pessoal, os repositórios, os cenários `5-workspaces`, `formato-4-com-tema`, `formato-5-hostil`, as bordas, o manifesto e as etapas de fotografia do `verificar` (inclui `%APPDATA%\GitHub CLI` e `~/.config/gh*` reais).
- [ ] **Passo 3b:** registrar a D-310 (numeração 18 e 19; `npm run publicar` da tarefa 18) em `decisoes.md`.
- [ ] **Passo 4:** `npx vitest run --project meta` → PASSA; `npm run lint && npm run tipos`.
- [ ] **Passo 5: commit** `test(apoio): substituto do gh, pasta pessoal temporária e manifesto das fatias 18 e 19`.

### Tarefa 2: Leitor de `perfis.conf` e conta do perfil

**Arquivos:**
- Criar: `src/compartilhado/identidade.ts`, `src/principal/identidade/perfis.ts`, `src/principal/identidade/conta-do-perfil.ts`
- Modificar: `eslint.config.js` (pastas novas com `fs`)
- Testar: `src/principal/identidade/perfis.test.ts`, `src/principal/identidade/conta-do-perfil.test.ts`

**Interfaces:**
- Produz (compartilhado): `interface Perfil { nome: string; nomeDoAutor: string; email: string; ghuser: string | null; ghdir: string | null; owners: string[] }`; `type MotivoDePerfil = { linha: number; campo: string; codigo: 'sem-email' | 'email-invalido' | 'tamanho' | 'controle' | 'repetido' | 'ghdir-recusado' | 'arquivo-grande' | 'ilegivel' }`.
- Produz (principal): `lerPerfis(texto: string): { perfis: Perfil[]; invalidos: MotivoDePerfil[] }` (puro; git-config; `owner` e `pasta` repetíveis; `#` e `;` comentam; chaves desconhecidas ignoradas); `validarGhdir(real: string, ctx: { pastaDoUsuario: string; pastasDeProjeto: string[]; pastaDeDados: string; eReanalise: boolean; existe: boolean }): 'ok' | 'fora-do-usuario' | 'unc' | 'dispositivo' | 'reanalise' | 'inexistente' | 'em-projeto' | 'em-dados'`; `donoDoRemoto(url: string): string | null` (HTTPS e SSH, minúsculas); `casaOwner(dono: string, owners: string[]): boolean` (sem caixa); `class ServicoDePerfis { constructor(deps: { caminho: string; lerArquivo; observar; pastaDeDados: string; pastaDoUsuario: string; pastasDeProjeto(): string[] }); lista(): Perfil[]; invalidos(): MotivoDePerfil[]; caminho(): string; aoMudar(fn): () => void; pastaDaConta(nome: string | null): string | null }` (`null` = pasta padrão do `gh`; perfil inválido ou sumido devolve `<pasta de dados>\gh-vazio`, criada na partida; revalida os `ghdir` quando os projetos abertos mudam).

- [ ] **Passo 1: testes que falham:** `CA-17.20: perfis válidos aparecem e inválidos dizem linha e campo` (sem `email`, nome repetido, aspas, acento, `=`, quebra de linha); `CA-17.20: arquivo de 70 KiB e binário são recusados inteiros`; `CA-17.20: nenhum valor de perfil vai ao log` (canário no e-mail, espia `registrar`); `CA-17.7 e CA-17.27: ghdir recusado em cada caso`; `donoDoRemoto e casaOwner com SSH e caixa diferente` (Review Focus); `pastaDaConta de perfil inválido ou sumido é gh-vazio`; `perfis.conf editado é relido e o perfil que sumiu sai da lista` (Review Focus); `ghdir que passa a ficar dentro de um projeto aberto é recusado ao abrir o projeto`.
- [ ] **Passo 2:** `npx vitest run --project unitario src/principal/identidade` → FALHA.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** → PASSA.
- [ ] **Passo 5: commit** `feat(identidade): leitor de perfis.conf e conta do perfil validada`.

### Tarefa 3: Executor único do `gh` com três filas e pasta por pedido

**Arquivos:**
- Modificar: `src/principal/github/executor-do-gh.ts`, `src/principal/github/pr-do-github.ts`, `src/principal/contexto/gerente-de-contexto.ts`, `src/principal/github/servico-de-contas-do-github.ts`, `src/principal/github/login-do-gh.ts`, `src/principal/canais/github.ts`, `src/compartilhado/canais-github.ts`, `src/principal/atualizacao/gh-da-atualizacao.ts`, `src/principal/index.ts`, `src/interface/modulos/SeletorDoGithub.tsx`, `src/interface/modulos/ContasDoGithub.tsx`, `testes/meta/inventario-canais.test.ts`, `testes/integracao/canais/matriz.test.ts` (casos de `github.*`), `src/principal/atualizacao/gh-argumentos.test.ts`, `src/principal/atualizacao/gh-contas.test.ts`
- Testar: `src/principal/github/executor-do-gh.test.ts`, `src/principal/github/login-do-gh.test.ts`, `src/principal/atualizacao/gh-da-atualizacao.test.ts`

**Interfaces:**
- Consome: `ServicoDePerfis` (tarefa 2).
- Produz: `type ContextoDoGh = { pasta: string | null; fila: 'interativa' | 'fundo' | 'download' }`; `type ExecutorDoGh = (gh: ResolvidoDoGh, pedido: PedidoAoGh, contexto: ContextoDoGh) => Promise<RespostaDoGh>`; cada fila roda um `gh` por vez, independente das outras; `ambienteDoGh(base, gh, pasta: string | null)` tira `GH_CONFIG_DIR`, `GH_TOKEN`, `GITHUB_TOKEN`, `GH_ENTERPRISE_TOKEN`, `GH_HOST` da base, define `GH_CONFIG_DIR` quando há pasta e sempre `GH_BROWSER` e `BROWSER` = `cmd /c exit`. Saem `trocar-conta-do-gh`, `token-da-conta`, `executarComo` e os canais `github.agir` (ação `trocar`) e `github.contaDoProjeto`. `prs.ler` ganha `pasta: string | null` (provisoriamente `null`; a tarefa 8 injeta a do perfil), na fila interativa. Contas e consumo: conectar e sair por perfil (`login-do-gh` recebe a pasta). A atualização recebe `pastasDosPerfis(): (string | null)[]` (padrão primeiro) e lembra a que funcionou. O `aoMudar` do ativo continua chamando `buscaAutomatica.ativoMudou()` sem passar pela troca de conta.

- [ ] **Passo 1: testes que falham:** `nenhum pedido possível gera auth switch nem auth token`; `a fila interativa não espera um download em curso`; `pedidos de fundo esperam um ao outro e não a interativa`; `GH_TOKEN herdado não chega ao gh e a pasta pedida chega`; `CA-17.24: a atualização acha a versão pela pasta de um perfil`; `CA-17.27: Entrar roda o login com a pasta do perfil e GH_BROWSER e BROWSER neutros`; `trocar o projeto ativo dispara a busca automática`.
- [ ] **Passo 2:** `npx vitest run --project unitario src/principal/github src/principal/atualizacao` → FALHA.
- [ ] **Passo 3:** implementar; ajustar a interface das contas e os testes listados.
- [ ] **Passo 4:** → PASSA; `npm run tipos`; `npx vitest run --project integracao testes/integracao/canais/matriz.test.ts`.
- [ ] **Passo 5: commit** `refactor(github): executor único do gh com filas e pasta por pedido, sem troca de conta`.

### Tarefa 4: Formato 5, migração, saneamento e visão

**Arquivos:**
- Criar: `src/compartilhado/workspaces.ts`
- Modificar: `src/principal/dados/esquemas.ts`, `src/principal/dados/migracoes.ts`, `src/principal/dados/carga-de-projetos.ts`, `src/compartilhado/projetos/visao.ts`, `src/compartilhado/canais-projetos.ts` (`EsquemaVisaoDosProjetos`), `src/principal/projetos/servico.ts` (só `visao()`: um workspace "Geral" sintético para quem ainda não tem), `testes/apoio/dados-do-mimic.ts` (`FORMATO_DE_PROJETOS = 5`), `testes/meta/dados-de-teste.test.ts`
- Testar: `src/principal/dados/migracoes.test.ts`, `src/principal/dados/carga-de-projetos.test.ts`, `testes/integracao/dados/CA-17.13.test.ts`

**Interfaces:**
- Produz: `Workspace = { id; nome; icone; cor; tema; perfil: string | null; aberto: boolean; pastaRaiz: string | null; ultimoProjetoAtivoId: string | null }`; `projetos[].workspaceId: string | null`; raiz com `workspaceAtivoId`, `workspaces`, `workspacesGuardados` (até 50) e `avisoDeWorkspacesPendente`; `VERSAO_PROJETOS = 5`; `projetosDe4Para5` pura (só os abertos entram em `{ id: 'geral', nome: 'Geral', icone: 'pasta', tema: <tema do ativo ou 'padrao'>, perfil: null, aberto: true, pastaRaiz: null }`; sem abertos, nenhum workspace; marca o aviso quando cria); regras de R-17.20 em `sanearProjetos`, cada uma em `descartados`; R-01.6 por workspace em `atribuirCores`.
- `VisaoDosProjetos` ganha `workspaces: WorkspaceNaBarra[]` e `workspaceAtivoId`; `WorkspaceNaBarra = { id; nome; icone; cor; tema; perfil; pastaRaiz; projetoIds; indicadores: { execucao; indisponivel; verificando; alerta } }`; `ProjetoNaBarra` ganha `workspaceId`.

- [ ] **Passo 1: testes que falham:** `4→5: só os abertos entram em Geral, na ordem, com o tema do ativo`; `4→5: sem abertos não cria workspace`; `CA-17.21: cada campo hostil volta pela regra sem perder os outros`; `projeto aberto em workspace fechado reabre o workspace`; `R-01.6: a cor do projeto é a menor livre entre os do mesmo workspace`; `CA-17.13: migra dos formatos 1, 2 e 3; formato 4 truncado migra do .bak; projetos.v4.json fica` (integração com o `Armazem`); `CA-17.13: um Armazem na versão 4 sobre dados no formato 5 fica bloqueado, lê projetos.v4.json e não grava` (pela API pública: `ler()` e `alterar()`).
- [ ] **Passo 2:** → FALHA.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** → PASSA; `npm run tipos`; `npx vitest run --project meta`.
- [ ] **Passo 5: commit** `feat(dados): formato 5 com workspaces, migração e saneamento`.

### Tarefa 5: Serviço: ativar, sucessão e mover

**Arquivos:**
- Modificar: `src/principal/projetos/servico.ts`, `src/compartilhado/canais-projetos.ts`, `src/principal/canais/projetos.ts`, `docs/produto/canais.md`, `testes/integracao/canais/matriz.test.ts`
- Testar: `src/principal/projetos/servico-ativar-mover.test.ts`

**Interfaces:**
- Produz: `ativarWorkspace(id): Promise<Resultado<void>>` (R-17.5); `moverProjeto(projetoId, workspaceId): Promise<Resultado<void>>` (uma gravação, na fila única); `configurarWorkspace(id, parcial: { nome?; icone?; cor?; tema? })`; sucessão de R-17.5 em `fechar`. Canais: `workspaces.ativar`, `workspaces.configurar`, `projetos.moverPara`.

- [ ] **Passo 1: testes que falham:** `ativar vai ao último projeto ativo, senão ao primeiro; indisponível ativa assim mesmo`; `fechar o ativo ativa o anterior do mesmo workspace; sem nenhum, workspace vazio continua ativo`; `dois moverPara seguidos: uma gravação, um workspace` (Review Focus); `configurar nome valida 1 a 40 e recusa 41`; casos da matriz (entrada inválida, id desconhecido, caminho recusado).
- [ ] **Passo 2:** → FALHA. **Passo 3:** implementar. **Passo 4:** → PASSA.
- [ ] **Passo 5: commit** `feat(projetos): ativar, mover e configurar workspaces`.

### Tarefa 6: Serviço: criar, adicionar, fechar, guardados, perfil e migração

**Arquivos:**
- Criar: `src/principal/workspaces/classificar-pasta.ts`
- Modificar: `src/principal/projetos/servico.ts`, `src/compartilhado/canais-projetos.ts`, `src/principal/canais/projetos.ts`, `src/principal/index.ts` (injeta `perfilPreSelecionadoDaMigracao`), `docs/produto/canais.md`, `testes/integracao/canais/matriz.test.ts`
- Testar: `src/principal/projetos/servico-criar-fechar.test.ts`, `src/principal/workspaces/classificar-pasta.test.ts`

**Interfaces:**
- Produz: `classificarPasta(caminho, ctx): Promise<{ tipo: 'projeto' } | { tipo: 'procura' } | { tipo: 'raiz-aberta'; workspaceId } | { tipo: 'raiz-guardada'; valores } | { tipo: 'recusa'; motivo }>` (R-17.7 e a mudança de R-01.4: "contém projeto aberto" só deixa de recusar no tipo `procura`); `criarWorkspace(dados, itens: { resultadoId: string; indices: number[] }): Promise<Resultado<{ workspaceId; pulados: number }>>` (confere cada pasta de novo; em "Geral" move; uma gravação); `adicionarProjeto(...)`; `definirPerfil(id, perfil: string | null)`; `fecharWorkspace(id)` (todos ou nenhum; guarda por `pastaRaiz`, até 50; vazio ou sem raiz não guarda). Na partida, com `avisoDeWorkspacesPendente`, usa a função injetada `perfilPreSelecionadoDaMigracao(): string | null` e publica o aviso de R-17.19. O canal `projetos.abrir` passa a `pastas.abrir`: abre o seletor nativo e devolve a classificação (sem caminho). Canais: `pastas.abrir`, `workspaces.criar`, `workspaces.definirPerfil`, `workspaces.fechar`, `projetos.adicionarA`.

- [ ] **Passo 1: testes que falham:** `classificarPasta: cada ramo e a recusa de R-01.4 fora da procura`; `CA-17.14: criar a partir de projetos em Geral move com o mesmo id`; `criar com pasta renomeada por fora pula com aviso e não cria indisponível` (Review Focus); `CA-17.19: caminho por junção de um projeto já aberto não abre duas vezes`; `CA-17.31: falha de gravação no meio de criar, mover e fechar deixa o antes ou o depois` (armazém falso; a queda de processo é coberta pelo teste de escrita atômica do `Armazem`, D-049); `CA-17.17 (serviço): fechar guarda por pastaRaiz e a mesma raiz devolve os valores, também com um repositório novo`; `CA-17.29 (serviço): com 50 guardados sai o mais antigo`; `CA-17.13 (serviço): pré-seleção do perfil e aviso único só na primeira partida`; matriz dos canais novos.
- [ ] **Passo 2:** → FALHA. **Passo 3:** implementar. **Passo 4:** → PASSA.
- [ ] **Passo 5: commit** `feat(projetos): criar, adicionar e fechar workspaces, com perfil e migração`.

### Tarefa 7: Procura de repositórios e manifesto do Kaiser

**Arquivos:**
- Criar: `src/principal/workspaces/procura.ts`, `src/principal/workspaces/manifesto-do-kaiser.ts`, `src/principal/workspaces/resultados-de-procura.ts`
- Modificar: `src/compartilhado/canais-projetos.ts` (`pastas.procurar`, `pastas.cancelarProcura`, evento `pastas.progresso`), `src/principal/canais/projetos.ts`, `testes/integracao/canais/matriz.test.ts`
- Testar: `src/principal/workspaces/procura.test.ts`, `src/principal/workspaces/manifesto-do-kaiser.test.ts`, `testes/integracao/workspaces/procura-real.test.ts`

**Interfaces:**
- Produz: `procurarRepositorios(raiz, fs: SistemaDeArquivosDaProcura, opcoes: { teto: 2000; prazoMs: 3000; sinal: AbortSignal; aoAvancar(n: number): void }): Promise<{ repositorios: string[]; foraDeAnalise: number; pulados: number; parouNoTeto: boolean }>`; `lerManifestoDoKaiser(raiz, texto, resolverReal): { entradas: string[]; puladas: number } | null` (null = inválido; `resolverReal` nunca é chamado com caminho absoluto, UNC ou com `..` que sai da raiz); `ResultadosDeProcura` guarda por id de uso único; `pastas.procurar` devolve `{ resultadoId; itens: { nome; repositorio: string | null; situacao: 'livre' | 'em-geral' | 'em-outro'; workspace?: { nome; pastaRaiz } }[]; foraDeAnalise; pulados; parouNoTeto }`.

- [ ] **Passo 1: testes que falham:** `CA-17.1: dev e analise → só os 10 de dev e a contagem; worktree não conta; sem manifesto, os mesmos`; `CA-17.2: entradas hostis não entram e são contadas; manifesto quebrado → vale a procura; resolverReal nunca recebe UNC nem absoluto` (espião); `CA-17.32: 300 KiB ou 250 entradas → ignorado com aviso`; `CA-17.3 @tempo: fs falso com 3.000 pastas para no teto; junções não seguidas; sinal cancela`; integração `CA-17.3 @tempo: fs real com 3.000 pastas e junções reais termina em até 3 s e o processo principal responde a outro canal durante a procura`; `donoDoRemoto do item com SSH e caixa diferente` (Review Focus); `a interface que manda caminho em vez de resultadoId e índices é recusada`.
- [ ] **Passo 2:** → FALHA. **Passo 3:** implementar. **Passo 4:** → PASSA.
- [ ] **Passo 5: commit** `feat(workspaces): procura de repositórios e manifesto do Kaiser`.

### Tarefa 8: Conta do perfil no terminal e no painel de PR

**Arquivos:**
- Modificar: `src/principal/terminais/ambiente.ts`, `src/principal/terminais/supervisor.ts`, `src/principal/terminais/entidade.ts` (`perfilDeOrigem`), `src/compartilhado/canais-terminais.ts` (`ListaDeAbas` ganha `perfilAnterior: boolean`), `src/principal/contexto/gerente-de-contexto.ts` (pasta do perfil do projeto), `src/principal/index.ts`
- Testar: `src/principal/terminais/ambiente.test.ts`, `testes/integracao/terminais/CA-17.6.test.ts`, `testes/integracao/contexto/CA-17.6-painel.test.ts`

**Interfaces:**
- Consome: `ServicoDePerfis.pastaDaConta` (tarefa 2), workspace do projeto (tarefa 4).
- Produz: `montarAmbiente(base, adicional, conta: { pasta: string | null })`; o supervisor recebe `ambienteDoProjeto(projetoId): { pasta: string | null; perfil: string | null }` e o resolve em `iniciar` (vale no "Reiniciar"); `terminaisComPerfilAnterior(projetoId, perfilAtual): string[]`.

- [ ] **Passo 1: testes que falham:** `os cinco nomes do gh herdados saem`; `perfil inválido dá gh-vazio`; `Reiniciar pega o perfil novo`; `CA-17.6 @terminal: dois workspaces de perfis diferentes, $env:GH_CONFIG_DIR de cada terminal, GH_TOKEN do Mimic ausente no terminal, nenhum auth switch no registro`; `CA-17.27 @terminal: terminal de perfil inválido roda gh auth status e o substituto diz sem login`; `CA-17.6: o painel de PR chega ao gh com a pasta do perfil do projeto`; `CA-17.7: nenhum gh roda com o ghdir recusado` (registro do substituto).
- [ ] **Passo 2:** → FALHA. **Passo 3:** implementar. **Passo 4:** → PASSA.
- [ ] **Passo 5: commit** `feat(terminais): conta do gh do perfil no terminal e no painel de PR`.

### Tarefa 9: Identidade efetiva, gravação confirmada e remoção

**Arquivos:**
- Criar: `src/principal/identidade/identidade-efetiva.ts`, `src/principal/identidade/gravar-identidade.ts`, `src/principal/identidade/identidades-gravadas.ts`, `src/compartilhado/canais-identidade.ts`, `src/principal/canais/identidade.ts`
- Modificar: `src/principal/git/executor.ts` (leitura `config --show-scope --show-origin --get`), `docs/produto/canais.md`, `testes/integracao/canais/matriz.test.ts`
- Testar: `src/principal/identidade/gravar-identidade.test.ts`, `testes/integracao/identidade/CA-17.4.test.ts`, `CA-17.5.test.ts`, `CA-17.16.test.ts`, `CA-17.33.test.ts`

**Interfaces:**
- Produz: `identidadeEfetiva(projetoId)` com `origem: 'local' | 'global' | 'includeIf' | 'ambiente' | null` e `divergencias: ('email' | 'login' | 'sem-login' | 'dono-fora' | 'conta-ativa-diferente')[]` (em "Nenhum", só `sem-login`); `planoDeGravacao(workspaceId, perfil)`; `gravarIdentidade(projetoIds, perfil): AsyncIterable<{ projetoId; estado: 'gravando' | 'gravado' | 'falhou'; motivo? }>` (recusa perfil que sumiu); `removerGravadas(workspaceId)`; `identidades-gravadas.json` pelo `Armazem` (chave canônica + HMAC). Canais: `identidade.doProjeto`, `identidade.planoDeGravacao`, `identidade.gravar` (com evento), `identidade.removerGravadas`, `perfis.listar` e evento `perfis.mudou` (perfis, inválidos, caminho).

- [ ] **Passo 1: testes que falham:** `CA-17.4: grava só nos que divergem e com dono no perfil (owner com outra caixa, origin SSH); o de outro dono intacto; perfis.conf e .gitconfig temporários sem mudar`; `CA-17.5: config.lock falha e os outros gravam; .git arquivo, junção, config link para fora e nome com -- não gravam fora; canário git.exe na pasta não roda`; `CA-17.33: remove só o que bate com o HMAC`; `CA-17.16 @tempo: identidade relida em até 2 s depois de mudar o .git/config`; `D-306: perfil sem ghdir com a conta ativa diferente do ghuser dá conta-ativa-diferente`; `gravar com um perfil que sumiu é recusado com "Perfil <nome> não encontrado"` (Review Focus); `CA-17.20: canário do e-mail do perfil não aparece em projetos.json`.
- [ ] **Passo 2:** → FALHA. **Passo 3:** implementar. **Passo 4:** → PASSA.
- [ ] **Passo 5: commit** `feat(identidade): identidade efetiva, gravação confirmada e remoção`.

### Tarefa 10: Apoio de interface dos testes para workspaces

**Arquivos:**
- Modificar: `testes/apoio/projetos-na-interface.ts` (`abrirPelaInterface` passa por "Abrir pasta…" e "Adicionar a"/"Novo workspace" pelo caminho mais curto; `ativarProjeto` pelo seletor), `testes/apoio/montagens/barra-de-projetos.ts`, `montagens/projetos.ts`, `montagens/menu-do-projeto.ts`, `testes/apoio/configuracoes-do-projeto.ts`, `testes/apoio/barra-de-titulo.ts`
- Testar: `testes/meta/apoio-de-interface.test.ts`

- [ ] **Passo 1:** escrever os ajudantes novos (`abrirWorkspaceCom(pastas)`, `ativarProjetoPeloSeletor(nome)`, `menuDoProjeto(nome)`, `janelaDoMimic()` que acha pelo título "Mimic Labs" e falha em 10 s com mensagem clara) com os seletores da tarefa 11 e 12 (`nav[aria-label="Workspaces"]`, `[role=combobox][aria-label="Projeto"]`).
- [ ] **Passo 2:** o meta confere que nenhum arquivo de `testes/` usa mais `button.icone-projeto`, `navigation 'Projetos'` ou o título `'— Mimic'`.
- [ ] **Passo 3:** → o meta PASSA (os e2e que usam os ajudantes passam a valer depois das tarefas 11 e 12; até lá ficam marcados no `pulados.json` com o motivo "fatia 18 em andamento", e a tarefa 17 tira todos).
- [ ] **Passo 4: commit** `test(apoio): ajudantes de interface para workspaces`.

### Tarefa 11: Coluna da esquerda: ícone do Mimic, workspaces, módulos e pé

**Arquivos:**
- Criar: `src/interface/workspaces/ColunaDeWorkspaces.tsx`, `BotaoDeWorkspace.tsx`, `coluna.css`
- Modificar: `src/interface/projetos/BarraDeProjetos.tsx`, `src/interface/projetos/atalhos-dos-projetos.ts`, `src/interface/modulos/BarraDeModulos.tsx` ("Mais módulos"), `src/compartilhado/textos.ts`
- Testar: `testes/e2e/workspaces/CA-17.8-coluna.spec.ts`, `CA-17.8-janela-baixa.spec.ts`, `CA-17.8-atalhos.spec.ts`, `testes/entrada-real/altgr.spec.ts` (reescrito), `testes/e2e/workspaces/CA-17.12-coluna.spec.ts`, `CA-17.29-foco.spec.ts`

**Interfaces:**
- Consome: `VisaoDosProjetos.workspaces`, `workspaces.ativar`.
- Produz: `nav` "Workspaces", `toolbar` "Módulos"; dica "<nome> · N projetos · Ctrl+N" e, com nome repetido, "<nome> · <pastaRaiz>".

- [ ] **Passo 1: testes que falham:** `CA-17.8: ícone do Mimic, workspaces sem iniciais, divisória, módulos`; `CA-17.8: 800×500 com 9 módulos e 6 workspaces: pé inteiro, 2 visíveis com rolagem, "Mais módulos"`; `CA-17.8 @terminal: Ctrl+2 ativa o segundo no último projeto, também com foco no terminal`; entrada-real `CA-17.8: AltGr+2 produz ² e não troca`; `CA-17.12: indicador de execução no botão`; `CA-17.29: depois de fechar um workspace o foco vai ao seguinte`; `nome repetido: dicas com a pasta-raiz` (Review Focus); axe sem violação.
- [ ] **Passo 2:** → FALHA. **Passo 3:** implementar. **Passo 4:** → PASSA.
- [ ] **Passo 5: commit** `feat(interface): coluna de workspaces com o ícone do Mimic e os módulos`.

### Tarefa 12: Seletor de projetos, menu do projeto, "Mimic Labs" e textos herdados

**Arquivos:**
- Criar: `src/interface/workspaces/SeletorDeProjetos.tsx`, `seletor.css`
- Modificar: `src/interface/arvore/ArvoreDeArquivos.tsx` (topo), `src/interface/casca/BarraDeTitulo.tsx` ("Mimic Labs" nunca encolhe; contas de IA e sino na ordem de corte depois do chip; clique no nome abre o seletor), `src/compartilhado/textos.ts` (`tituloDaJanela`, "Todos os projetos", "Só este projeto", "Workspace do ClickUp"), `src/interface/terminal/teclas-do-mimic.ts` (Ctrl+Shift+O), `src/interface/projetos/MenuDoProjeto.tsx`, `src/interface/modulos/PainelDoKaiser.tsx`, `src/interface/modulos/TelaDeAgentes.tsx`
- Testar: `testes/e2e/workspaces/CA-17.9-seletor.spec.ts`, `CA-17.9-atalho.spec.ts`, `CA-17.9-menu.spec.ts`, `CA-17.10.spec.ts`, `src/compartilhado/textos.test.ts`

**Interfaces:**
- Produz: `SeletorDeProjetos({ flutuante: boolean })` (combobox `aria-label="Projeto"`, listbox, filtro acima de 8, busca pela digitação, indicadores por opção); `tituloDaJanela(workspace, projeto, item): string` com os quatro casos.

- [ ] **Passo 1: testes que falham:** `CA-17.9: indicadores nas opções; escolher troca árvore, abas e terminais`; `CA-17.9 @terminal: Ctrl+Shift+O com foco no terminal e com a árvore escondida abre o flutuante`; `CA-17.9: botão direito e "⋯" abrem o menu com Configurações do projeto, Mostrar no Explorer, Mover para… e Fechar projeto; axe com a lista aberta`; `CA-17.10: "Mimic Labs" e os quatro títulos; "Mimic Labs" não encolhe a 800 px`; `textos: "Todos os projetos", "Só este projeto", "Workspace do ClickUp"`.
- [ ] **Passo 2:** → FALHA. **Passo 3:** implementar. **Passo 4:** → PASSA.
- [ ] **Passo 5: commit** `feat(interface): seletor de projetos e barra de título Mimic Labs`.

### Tarefa 13: Diálogo "Novo workspace" com a procura

**Arquivos:**
- Criar: `src/interface/workspaces/DialogoNovoWorkspace.tsx`, `dialogos.css`
- Testar: `testes/e2e/workspaces/CA-17.1-dialogo.spec.ts`, `CA-17.14.spec.ts`, `CA-17.19-dialogo.spec.ts`, `CA-17.22.spec.ts`, `CA-17.32-aviso.spec.ts`

- [ ] **Passo 1: testes que falham:** `CA-17.1: progresso e Cancelar; Marcar e Desmarcar todos; contagem de analise`; `CA-17.14: Mover de Geral marcável; criar move com abas e terminais intactos`; `CA-17.19: repositório em outro workspace bloqueado com "Já está no workspace <nome>" e a pasta-raiz quando o nome repete` (Review Focus); `CA-17.22: Criar sem nome, 41 caracteres, Esc com alteração pergunta, clique duplo cria um, pré-seleção muda até a escolha manual`; `CA-17.32: aviso do manifesto ignorado`.
- [ ] **Passo 2:** → FALHA. **Passo 3:** implementar. **Passo 4:** → PASSA.
- [ ] **Passo 5: commit** `feat(interface): diálogo Novo workspace com a procura`.

### Tarefa 14: "Abrir pasta…", "Adicionar a", workspace vazio, configurações e fechar

**Arquivos:**
- Criar: `src/interface/workspaces/DialogoAdicionarA.tsx`, `ConfiguracoesDoWorkspace.tsx`, `WorkspaceVazio.tsx`
- Modificar: `src/interface/casca/BotaoAbrirProjeto.tsx` ("Abrir pasta…"), `TelaInicial.tsx`, `Casca.tsx`
- Testar: `testes/e2e/workspaces/CA-17.17.spec.ts`, `CA-17.17-reabrir.spec.ts`, `CA-17.18-vazio.spec.ts`, `CA-17.18-tela-inicial.spec.ts`, `CA-17.25.spec.ts`, `CA-17.25-sem-workspace.spec.ts`, `CA-17.26.spec.ts`, `CA-17.13-primeira-abertura.spec.ts`

- [ ] **Passo 1: testes que falham:** `CA-17.17: confirmação única com aba suja e terminal em execução; cancelar não fecha`; `CA-17.17: reabrir a raiz com repositório novo devolve os valores`; `CA-17.18: último projeto fechado → vazio`; `CA-17.18: último workspace fechado → tela inicial; reabrir volta ao vazio`; `CA-17.25: pasta com um repositório → Adicionar a; repositório que contém projeto aberto é recusado; raiz de workspace aberto → só os novos`; `CA-17.25: sem workspace nenhum vai ao Novo workspace`; `CA-17.26: nome, ícone, cor e tema valem na hora; Adicionar pasta…`; `CA-17.13: primeira abertura com dados no formato 4 mostra Geral, o ativo, tema Free, o perfil e o aviso`.
- [ ] **Passo 2:** → FALHA. **Passo 3:** implementar. **Passo 4:** → PASSA.
- [ ] **Passo 5: commit** `feat(interface): abrir pasta, adicionar, workspace vazio, configurações e fechar`.

### Tarefa 15: Identidade na barra, confirmação de perfil, tema e cor do workspace

**Arquivos:**
- Criar: `src/interface/workspaces/DialogoDoPerfil.tsx`, `src/interface/identidade/ItemDaIdentidade.tsx`
- Modificar: `src/interface/casca/BarraDeStatus.tsx`, `src/interface/casca/Casca.tsx` (`data-tema` e `--pc` do workspace), `src/compartilhado/barra-de-titulo.ts` (`corDaBarraDeTitulo(cor, tema)`), `src/principal/janela/barra-de-titulo.ts` (controles nativos com a cor e o tema do workspace ativo), `src/interface/projetos/ConfiguracoesDoProjeto.tsx` (tema sai)
- Testar: `testes/e2e/workspaces/CA-17.4-dialogo.spec.ts`, `CA-17.11.spec.ts`, `CA-17.16.spec.ts`, `CA-17.28-estados.spec.ts`, `CA-17.28-janela-estreita.spec.ts`, `CA-17.28-perfis-mudam.spec.ts`, `CA-17.20-sem-arquivo.spec.ts`, `src/compartilhado/barra-de-titulo.test.ts`, `src/principal/janela/barra-de-titulo.test.ts`

- [ ] **Passo 1: testes que falham:** `CA-17.4: atual → novo, dono de fora desmarcado, já certo sem caixa, linha a linha com Tentar de novo`; `CA-17.11: mesmo workspace não muda a cor; diferentes mudam cor, data-tema e os controles da janela`; `CA-17.16 @tempo: exclamação com e-mail divergente some em até 2 s depois de corrigir no terminal`; `CA-17.28: carregando reserva espaço; sem gh; sem git sem item; Nenhum sem exclamação com login; nota do Git Credential Manager`; `CA-17.28: 800 px só marca e exclamação`; `CA-17.28: editar o perfis.conf com o Mimic aberto atualiza a lista e o item; perfil removido mostra "Perfil <nome> não encontrado"`; `CA-17.20: sem o arquivo, só Nenhum e o texto de apoio`; `CA-17.30: contraste das 8 cores nos 4 temas e fundo da barra por tema`.
- [ ] **Passo 2:** → FALHA. **Passo 3:** implementar. **Passo 4:** → PASSA.
- [ ] **Passo 5: commit** `feat(interface): identidade na barra de status, confirmação de perfil e tema do workspace`.

### Tarefa 16: Marca de terminal e aviso de perfil anterior

**Arquivos:**
- Modificar: `src/interface/terminal/AbasDeTerminal.tsx`, `src/interface/casca/BarraDeStatus.tsx`, `docs/produto/tokens.md`, `src/compartilhado/textos.ts`
- Testar: `testes/e2e/workspaces/CA-17.12-aba.spec.ts`, `CA-17.15-perfil.spec.ts`, `CA-17.15-mover.spec.ts`

- [ ] **Passo 1: testes que falham:** `CA-17.12 @terminal: barra de 3 px na cor do projeto, dica "<projeto> · <workspace>", nome falado sem "›", barra de status com o prefixo que sai antes do nome ao estreitar`; `CA-17.15 @terminal: trocar o perfil com 2 terminais mostra o aviso no plural e a marca; terminal novo nasce com a pasta nova; cancelar a confirmação volta ao anterior`; `CA-17.15 @terminal: Mover para… um workspace de outro perfil oferece a confirmação e o mesmo aviso`.
- [ ] **Passo 2:** → FALHA. **Passo 3:** implementar. **Passo 4:** → PASSA.
- [ ] **Passo 5: commit** `feat(terminal): marca do projeto e aviso de perfil anterior`.

### Tarefa 17: Regressões das regras vigentes

**Arquivos (todos os que dependem da barra antiga, do título "Mimic", de "Abrir projeto" ou da conta por projeto):**
- e2e: `testes/e2e/projetos/` (`barra-de-projetos`, `CA-01.1`, `CA-01.3`, `CA-01.4`, `CA-01.5`, `CA-01.6`, `CA-01.9`, `CA-01.10`, `CA-01.12`, `CA-07.1`, `CA-07.2`, `menu-do-projeto`, `tema-do-projeto`, `fechar-projeto`, `abrir-pela-tela-inicial`, `dados-somente-memoria`, `configuracoes-formulario`), `testes/e2e/arvore/*` (incl. `CA-C.2`, `CA-C.4`), `testes/e2e/casca/{regioes,tela-inicial,visoes}`, `testes/e2e/janela/barra-de-titulo`, `testes/e2e/git/branch-ao-trocar`, `testes/e2e/gerais/{CA-G.2-arvore,CA-G.9-dados}`, `testes/e2e/fundacao/abre-janela`
- desempenho: `CA-01.5-partida`, `CA-02.4`; entrada-real: `barra-de-titulo-clique`
- artefato diário: `CA-G.11`, `CA-G.12`, `CA-G.5-depuracao`, `CA-G.7-url-de-desenvolvimento`, `flags-de-teste`
- integração: `matriz.test.ts` (rótulo do ClickUp)
- Criar: `testes/e2e/gerais/CA-G.1-workspaces.spec.ts` (destinos de rede nomeados), `testes/integracao/dados/R-10.5-escritas.test.ts` (a única escrita no repositório é a de R-17.11; leituras de RG-2 só as nomeadas)

- [ ] **Passo 1:** reescrever cada teste para a regra nova ("Alterações em regras vigentes"); tirar do `pulados.json` tudo o que a tarefa 10 marcou.
- [ ] **Passo 2: testes novos que falham:** `CA-G.1: com workspaces e o substituto do gh, só os destinos nomeados`; `R-10.5 e RG-2: nenhuma escrita no repositório fora de R-17.11 e nenhuma leitura fora das nomeadas` (monitor de arquivos da fundação).
- [ ] **Passo 3:** `npm run lint && npm run tipos && npx vitest run --project unitario --project meta --project integracao && npx playwright test` → PASSA inteiro.
- [ ] **Passo 4: commit** `test: regras vigentes ajustadas aos workspaces`.

### Tarefa 18: `npm run publicar`

**Arquivos:** criar `scripts/publicar.mjs`; modificar `package.json`; testar `testes/integracao/scripts/publicar.test.ts`.

**Interfaces:** `node scripts/publicar.mjs --etiqueta v<semver>`: recusa sem `saida/verificado.json` do commit atual com `modo: entrega`, com árvore suja ou etiqueta fora de `ETIQUETA_DE_VERSAO`; monta `saida/Mimic-<versão>-<commit7>-windows-x64.zip` com `diario\` na raiz (tar do Windows) e confere `diario/Mimic.exe`; não envia nada.

- [ ] **Passo 1: testes que falham:** `recusa sem verificado.json do commit`; `recusa com árvore suja`; `recusa etiqueta inválida`; `o zip tem diario/Mimic.exe e o nome com o commit`.
- [ ] **Passo 2:** → FALHA. **Passo 3:** implementar. **Passo 4:** → PASSA.
- [ ] **Passo 5: commit** `build: npm run publicar monta o zip do lançamento só de build verificado`.

### Tarefa 19: Carga, verificação da fatia e auditoria de entrega

- [ ] **Passo 1: teste de carga** `testes/desempenho/CA-17.23.spec.ts` (`test.setTimeout(180_000)`): 6 workspaces com temas alternados, 25 projetos, 3 terminais em 5; troca entre workspaces de temas diferentes dentro das metas de CA-05.8; sem órfãos ao fechar.
- [ ] **Passo 2:** `npm run verificar` inteiro (inclui a fotografia da pasta pessoal real, CA-17.34); falha é corrigida na tarefa dona, nunca relaxando o critério.
- [ ] **Passo 3:** auditoria de entrega (`verificacao-entrega.md`); evidência em `docs/produto/auditorias/<data>-entrega-fatia-18.md`.
- [ ] **Passo 4:** `testes/criterios.json` com cada CA-17.x apontando para o teste que passou; `ESTADO.md` atualizado.
- [ ] **Passo 5: commit** `docs(produto): fatia 18 verificada`.

## Cobertura dos critérios

| Critério | Tarefa | Teste |
|---|---|---|
| CA-17.1 | 7, 13 | `procura.test.ts`, `CA-17.1-dialogo.spec.ts` |
| CA-17.2, 17.32 | 7, 13 | `manifesto-do-kaiser.test.ts`, `CA-17.32-aviso.spec.ts` |
| CA-17.3 | 7 | `procura.test.ts`, `procura-real.test.ts` |
| CA-17.4 | 9, 15 | `CA-17.4.test.ts`, `CA-17.4-dialogo.spec.ts` |
| CA-17.5, 17.33 | 9 | `CA-17.5.test.ts`, `CA-17.33.test.ts` |
| CA-17.6 | 8 | `CA-17.6.test.ts`, `CA-17.6-painel.test.ts` |
| CA-17.7 | 2, 8 | `conta-do-perfil.test.ts`, `CA-17.6.test.ts` (registro) |
| CA-17.8 | 11 | três `.spec.ts` da tarefa 11 e `entrada-real/altgr.spec.ts` |
| CA-17.9, 17.10 | 12 | `.spec.ts` da tarefa 12 |
| CA-17.11, 17.16, 17.28, 17.30 | 15 (e 9) | `.spec.ts` da tarefa 15, `CA-17.16.test.ts`, `barra-de-titulo.test.ts` |
| CA-17.12 | 11, 16 | `CA-17.12-coluna.spec.ts`, `CA-17.12-aba.spec.ts` |
| CA-17.13 | 4, 6, 14 | `migracoes.test.ts`, `CA-17.13.test.ts`, `servico-criar-fechar.test.ts`, `CA-17.13-primeira-abertura.spec.ts` |
| CA-17.14, 17.19, 17.22 | 6, 13 | `servico-criar-fechar.test.ts`, `.spec.ts` da tarefa 13 |
| CA-17.15 | 16 | `CA-17.15-perfil.spec.ts`, `CA-17.15-mover.spec.ts` |
| CA-17.17, 17.18, 17.25, 17.26 | 6, 14 | `servico-criar-fechar.test.ts`, `.spec.ts` da tarefa 14 |
| CA-17.20 | 2, 9, 15 | `perfis.test.ts`, `CA-17.4.test.ts`, `CA-17.20-sem-arquivo.spec.ts` |
| CA-17.21 | 4 | `carga-de-projetos.test.ts` |
| CA-17.23 | 19 | `CA-17.23.spec.ts` |
| CA-17.24 | 3 | `gh-da-atualizacao.test.ts` |
| CA-17.27 | 2, 3, 8 | `conta-do-perfil.test.ts`, `login-do-gh.test.ts`, `CA-17.6.test.ts` |
| CA-17.29 | 6, 11 | `servico-criar-fechar.test.ts`, `CA-17.29-foco.spec.ts` |
| CA-17.31 | 6 | `servico-criar-fechar.test.ts` + teste de escrita atômica do `Armazem` |
| CA-17.34 | 1, 19 | etapas de fotografia do `verificar` |
| Vigentes reescritos | 17 | os testes listados na tarefa 17 |
