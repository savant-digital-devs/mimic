# Mimic — Continuar como no VS Code (fatia 21) — Plano de implementação

Versão 1, rascunho. Spec: `docs/produto/rascunhos/spec-f20-f21.md`, seção "F-20" (vai a `spec.md` quando aprovada). Decisões D-319 e D-320 (números provisórios, registrados na tarefa 1), sobre D-307, D-308, D-311, D-314 e D-267. Base: a auditoria "Continuar 2" (2026-11-28), cenários A a R.

> **Para quem executa:** SUB-SKILL OBRIGATÓRIA: `superpowers:subagent-driven-development`, com `superpowers:test-driven-development`. Os passos usam caixas (`- [ ]`). Modo rápido (D-312), se ainda vigente: cada tarefa roda só os testes dela, mais `npm run lint && npm run tipos`; a suíte inteira roda na tarefa 8.

**Objetivo:** ao abrir o Mimic, tudo volta como no VS Code: as abas do editor (arquivos, aba ativa, cursor, rolagem), as abas de terminal com o texto da tela, o Claude de cada aba retomado na sessão, na pasta e na conta certas, o botão "Rodar de novo" para o que não era o Claude, e as conversas do Kaiser; e nenhum caminho deixa o Mimic esquecer o ponteiro de uma sessão do Claude.

**Arquitetura:** o principal continua dono de toda a persistência pelo `Armazem` (D-049): `terminais.json` vai ao formato 2 (pasta e conta da sessão, abas que não voltaram, sessões fechadas), nasce `editores.json`, e os dois arquivos do Kaiser passam ao `Armazem`. O que é sensível (texto da tela, comando interrompido) vai só cifrado pela `Cifra` já usada pelo cofre do ClickUp (`src/principal/contexto/cofre-do-clickup.ts`), num cofre de arquivos novo fora do `Armazem` em claro. O processo de terminais manda ao principal o fim do `BufferCircular` e os metadados da integração de shell (marcas 633 com nonce); a interface recebe o texto já filtrado e só repete. A máquina de estados `Retomada` de `sessoes-das-abas.ts` sai: a sessão só deixa a aba por ação da pessoa ou por outro dono, e sempre vai para "Sessões fechadas".

**Stack:** a do projeto (Electron 45.3.0, React 19.3.1, TypeScript 6.0.3, zod 4.6.7, Vitest 5.1.0, @playwright/test 1.65.0). Nenhuma dependência nova (sem `@xterm/addon-serialize` nem `@xterm/headless`).

**Spec:** `docs/produto/rascunhos/spec-f20-f21.md`, "F-20 — Continuar como no VS Code" e "Alterações em regras vigentes (F-20)".

**Fecha:** CA-20.1 a CA-20.35, os textos reescritos de CA-01.4, CA-19.4 e CA-G.8.

## Restrições globais

- Valem as dos planos 01, 03, 18a, 19 e 20. `fs` só nas pastas da regra de lint: os `.json` pelo `Armazem` em `src/principal/dados/`; os cifrados em `src/principal/dados/cofre-de-arquivos.ts` (novo); a leitura de `sessions\<pid>.json`, da data do `.jsonl` e de `cleanupPeriodDays` só em `src/principal/arquivos/sessoes-do-claude.ts`.
- Nada vai em claro a disco nem a log: saída do terminal, linha de comando, pasta da marca P, título. Em claro só o que R-20.34 lista. O uuid, caminhos e comandos nunca vão ao log (R-20.35).
- Nenhum arquivo cifrado é gravado com a `Cifra` indisponível; nunca há queda para texto claro.
- Uuid revalidado (`^[0-9a-f]{8}-…-[0-9a-f]{12}$`) e pasta reconfinada pelo caminho real antes de virar argumento ou pasta de partida (R-20.10). Nada roda fora do projeto.
- "Rodar de novo" nunca roda sem o clique e só com confiança (R-20.29).
- Textos da spec, exatos, em `src/compartilhado/textos.ts`.
- Testes nunca usam o Claude real nem a pasta pessoal real (substituto do Claude, `USERPROFILE` e `HOME` temporários); `test.setTimeout` explícito (180 s nos que reabrem o Mimic); títulos com o ID do critério; `@terminal` e `@tempo` como no plano 20.
- Commits `tipo(escopo): descrição` em pt-BR, sem coautoria, sem push; identidade da Savant conferida antes do primeiro commit.

## Review Focus

- Retomada que cai três vezes seguidas na mesma partida ("Tentar de novo" repetido): a sessão continua em `terminais.json` e nunca há duas abas vivas com ela (teste na tarefa 2, junto de CA-20.4).
- `cwd` do arquivo de sessão com caixa diferente da raiz (`c:\` × `C:\`) ou nome curto (`PROJET~1`): conta como dentro do projeto pela chave canônica de D-050 e guarda a pasta relativa certa (teste na tarefa 3).
- Texto guardado cortado no meio de uma sequência de escape ou de um caractere UTF-8 de 4 bytes: o filtro não deixa passar o pedaço nem quebra o caractere seguinte (teste na tarefa 6).
- Interface recarregada (CA-C.15) depois da partida: as abas do editor e o texto repetido não duplicam, e a fotografia vazia que a interface manda antes de reconstruir não apaga `editores.json` (teste na tarefa 5).
- Conversa do Kaiser respondendo durante a migração do `localStorage`: a resposta que chega no meio entra no arquivo novo e a migração não roda de novo na partida seguinte (teste na tarefa 4).

---

### Task 1: Provas com o Claude Code real, apoio de testes, D-319/D-320 e sinal de saúde

**Arquivos:**
- Modificar: `testes/programas/claude-substituto.mjs`, `testes/apoio/continuar.ts`, `testes/apoio/abrir-mimic.ts` (`MIMIC_TESTE_SEM_CIFRA`), `docs/produto/decisoes.md`, `docs/produto/planos/00-indice.md` (linha `- 21`), `docs/produto/planos/estado.json`, `testes/criterios.json` (CA-20.x na fatia 21, `pendente`), `scripts/apoio/criterios.mjs` e `criterios.d.mts` (fatias até 22), `src/principal/terminais/sessoes-das-abas.ts`, `src/vigia/descendentes.ts` (imagem do processo junto do PID), `src/interface/configuracoes/PainelDeConfiguracoes.tsx`, `src/compartilhado/textos.ts`
- Criar: `src/principal/terminais/saude-das-sessoes.ts`
- Testar: `testes/meta/substituto-claude.test.ts`, `testes/meta/cobertura-criterios.test.ts`, `src/principal/terminais/saude-das-sessoes.test.ts`, `testes/e2e/continuar/CA-20.2.spec.ts`

**Interfaces:**
- Produz (substituto): grava `cwd` = `process.cwd()` no `<pid>.json`; usa `<CLAUDE_CONFIG_DIR ou USERPROFILE\.claude>\sessions`; acrescenta uma linha por "mensagem" a `<config>\projects\<pasta codificada do cwd>\<uuid>.jsonl` (codificação: todo caractere não alfanumérico vira `-`); sinais em `<USERPROFILE>`: `claude-exigir-pasta` (com ele, `--resume <id>` só retoma se o `cwd` for o registrado para o id; senão imprime `No conversation found with session ID: <id>` e sai com 1), `claude-falhar` (sai com 1 ao subir), `claude-sem-arquivo` (não grava `<pid>.json`); `-p` grava `<pid>.json` próprio e sai; `--resume` sem id registra e fica rodando; `{ pid, args, cwd, configDir }` no registro.
- Produz: `class SaudeDasSessoes { constructor(deps: { agora(): number; registrar; aoMudar(fn: (semSessao: boolean) => void) }); processoClaude(terminalId: string, visto: boolean): void; sessaoValida(terminalId: string): void; tique(): void; semSessao(): boolean }` (10 s com processo Claude sem arquivo válido → `terminais.sessao-nao-encontrada`, uma vez por execução; arquivo válido depois → `semSessao()` falso). O vigia passa a mandar `{ pid, criado, imagem }` (só o nome do executável, `claude.exe` ou `node.exe`, nunca a linha de comando).

- [ ] **Passo 0: provas P-20.1 a P-20.10 (spec, "Lacuna declarada"), feitas pelo executor, sem pedir nada ao Eduardo:** Claude Code real numa pasta descartável em `%LOCALAPPDATA%\Temp\mimic-provas\f20\` com subpasta `sub\`; critério escrito antes de rodar; anotar só nomes de campo, "igual/diferente" entre ids, tempos e códigos de saída; nunca imprimir id nem conteúdo. P-20.8 só com uma conta própria do Mimic já logada; sem ela, lacuna. Resultado que contradiz R-20.3, R-20.10 ou R-20.11 para o trabalho e volta ao Eduardo.
- [ ] **Passo 1: testes que falham:** `o substituto grava cwd e usa CLAUDE_CONFIG_DIR`; `claude-exigir-pasta recusa --resume fora da pasta registrada com a frase do Claude e código 1`; `claude-falhar sai com 1`; `claude-sem-arquivo não grava sessão`; `-p grava sessão própria`; `10 s com claude.exe sem arquivo válido registra sessao-nao-encontrada uma vez, sem uuid`; `arquivo válido depois tira o aviso`; e2e `CA-20.2 @terminal`; meta com as fatias 21 e 22.
- [ ] **Passo 2:** `npx vitest run --project meta testes/meta/substituto-claude.test.ts testes/meta/cobertura-criterios.test.ts` e `npx vitest run --project unitario src/principal/terminais/saude-das-sessoes.test.ts` → FALHA.
- [ ] **Passo 3:** implementar o substituto, o apoio, a saúde e o aviso nas configurações (texto de R-20.2).
- [ ] **Passo 4:** registrar em `decisoes.md` a D-319 (Eduardo, com a citação e a reversão da C4 da D-307 marcada), a D-320 (Claude, itens vetáveis marcados) e, com o número livre seguinte, a decisão de fato das provas ("Fato:" por prova, igual ao formato da D-316); atualizar `00-indice.md` e `estado.json`. CA-20.1 passa pelo meta que confere a decisão de fatos antes do primeiro `feat` da fatia.
- [ ] **Passo 5:** → PASSA; `npm run lint && npm run tipos`.
- [ ] **Passo 6: commit** `test(continuar): provas do Claude real, substituto com pasta e conta, sinal de saúde; D-319 e D-320`.

### Task 2: Retomada que nunca esquece

**Arquivos:**
- Modificar: `src/principal/terminais/sessoes-das-abas.ts` (sai a máquina `Retomada`; `conferirRetomada` e a limpeza de 3 s viram "mover para Sessões fechadas"; descongelar não limpa), `src/principal/terminais/supervisor.ts` (`retomadas` vira "aba viva por sessão"; `retomar` ativa a aba viva; `escolherSessao`), `src/principal/terminais/restaurar.ts` (comando sem id; faixa `nao-retomada`), `src/principal/terminais/guardados.ts` (`sessoesFechadas`; confirmação ao desligar), `src/compartilhado/terminais/aba.ts` e `src/compartilhado/canais-terminais.ts` (faixas `nao-retomada` e `conta-saiu`; canais `terminais.escolherSessao`, `terminais.retomarFechada`, `terminais.esquecerSessao`, `terminais.listarFechadas`), `src/interface/terminal/VisaoTerminal.tsx` e `AbasDeTerminal.tsx` (menu da aba, menu do "+", faixa que não some), `src/compartilhado/textos.ts`, `docs/produto/canais.md`, `testes/integracao/canais/matriz.test.ts`
- Testar: `src/principal/terminais/sessoes-das-abas.test.ts`, `src/principal/terminais/restaurar.test.ts`, `src/principal/terminais/guardados.test.ts`, `testes/e2e/continuar/CA-20.3.spec.ts`, `CA-20.4.spec.ts`, `CA-20.5.spec.ts`, `CA-20.6.spec.ts`, `CA-20.7.spec.ts`, `testes/integracao/terminais/congelamento.test.ts` (CA-20.8), `testes/e2e/continuar/CA-19.4.spec.ts` (texto reescrito)

**Interfaces:**
- Consome: `SaudeDasSessoes` (tarefa 1).
- Produz: `type SessaoFechada = { id: string; pasta: string; conta: string; fechadaEm: string; numero: number }`; `SessoesDasAbas.aoFechar(fn: (terminalId: string, sessao: SessaoGuardada) => void)` (dono saiu, Claude novo na aba, aba fechada, "Esquecer"); `TerminaisGuardados.fechadas(projetoId): SessaoFechada[]` e `.fechar(projetoId, sessao)` (no máximo 20, sai a mais antiga); `Supervisor.retomar(terminalId, origem: 'automatica' | 'manual'): 'retomada' | 'ja-viva' | 'sem-confianca' | 'sem-claude'` (automática uma vez por partida; manual sempre que nenhuma aba viva tem a sessão; `'ja-viva'` ativa a aba); `Supervisor.retomarFechada(projetoId, id): TerminalAberto | 'ja-viva'`; `Supervisor.escolherSessao(terminalId)` (`& '<claude>' --resume`, sem id); `AbaDeTerminal.faixa` ganha `'nao-retomada' | 'conta-saiu' | 'pasta-sumiu'`. A retomada "não subiu" = sem processo Claude em 15 s ou saída em menos de 10 s.
- Tipo `SessaoGuardada = { id: string; pasta: string; conta: string }` (usado pelas tarefas 3 e 4).

- [ ] **Passo 1: testes que falham:** `retomada sem processo em 15 s mantém a sessão e marca nao-retomada`; `retomada que sai em 5 s mantém a sessão` (CA-20.3); `Tentar de novo três vezes seguidas mantém a sessão e nunca duas abas vivas` (Review Focus); `retomar manual com a sessão viva noutra aba devolve ja-viva e ativa a aba` (CA-20.4); `queda do processo de terminais numa aba retomada oferece retomar de novo` (CA-20.4); `processo breve não tira a faixa nem o item do menu`; `Claude novo com sessão pendente leva a anterior a fechadas` (CA-20.5); `fechar aba com sessão leva a fechadas; 21 deixam 20` (CA-20.6); `escolherSessao monta --resume sem id e exige confiança` (CA-20.7); `descongelar com o dono morto não limpa` (CA-20.8); `desligar a opção sem confirmar não esvazia` (CA-20.18, parte de terminais); e2e `CA-20.3`, `CA-20.4`, `CA-20.5`, `CA-20.6`, `CA-20.7` (`@terminal`); `CA-19.4` reescrito (vai a fechadas); matriz dos canais novos.
- [ ] **Passo 2:** → FALHA. **Passo 3:** implementar (textos de R-20.3, R-20.5, R-20.6, R-20.7, R-20.17). **Passo 4:** → PASSA; e2e de `testes/e2e/continuar/`.
- [ ] **Passo 5: commit** `feat(terminais): a sessão do Claude nunca é esquecida sem ação da pessoa`.

### Task 3: Pasta e conta da sessão, dono mais externo e `terminais.json` formato 2

**Arquivos:**
- Modificar: `src/principal/arquivos/sessoes-do-claude.ts` (lê `cwd`; pasta de configuração por parâmetro; data do `.jsonl`; `cleanupPeriodDays`), `src/principal/terminais/sessoes-das-abas.ts` (dono = criação mais antiga; pasta e conta), `src/principal/terminais/ambiente.ts` (conta efetiva da aba), `src/principal/terminais/restaurar.ts` (pasta de partida e `CLAUDE_CONFIG_DIR` na retomada), `src/principal/terminais/supervisor.ts`, `src/principal/dados/esquemas.ts` (`EsquemaTerminaisGuardadosV2`), `src/principal/dados/migracoes.ts` (1 → 2), `src/principal/terminais/guardados.ts` (`naoVoltaram`; "Abrir as outras N"), `src/compartilhado/canais-terminais.ts` (`terminais.abrirNaoVoltaram`), `src/interface/terminal/VisaoTerminal.tsx`, `src/compartilhado/textos.ts`
- Criar: `src/principal/terminais/pasta-da-sessao.ts`
- Testar: `src/principal/arquivos/sessoes-do-claude.test.ts`, `src/principal/terminais/pasta-da-sessao.test.ts`, `src/principal/terminais/sessoes-das-abas.test.ts`, `src/principal/dados/migracoes.test.ts`, `testes/e2e/continuar/CA-20.9.spec.ts`, `CA-20.10.spec.ts`, `CA-20.11.spec.ts`, `CA-20.12.spec.ts`, `CA-20.13.spec.ts`, `CA-20.14.spec.ts`, `CA-20.15.spec.ts`

**Interfaces:**
- Consome: `SessaoGuardada` (tarefa 2).
- Produz: `lerSessaoDoClaude(pastaDaConta: string, pid: number, criado: number): Promise<{ sessionId: string; status: EstadoDoAgente | null; cwd: string | null } | 'ausente' | 'ilegivel'>` (o `cwd` até 1024 caracteres; mantém o `status` da fatia 19); `idadeDaConversa(pastaDaConta: string, cwdAbsoluto: string, id: string): Promise<{ dias: number } | 'ausente' | 'desconhecida'>` (`desconhecida` para pasta codificada acima de 200 caracteres); `prazoDeLimpeza(pastaDaConta: string): Promise<number>` (só `cleanupPeriodDays`, inteiro 1–36500, senão 30); `pastaRelativaDaSessao(raizReal: string, cwd: string): Promise<string | null>` (chave canônica de D-050; `null` = fora do projeto) e `pastaDePartida(raizReal: string, relativa: string): Promise<{ pasta: string; sumiu: boolean }>`; `contaDaAba(ambiente): { conta: string; pasta: string }` (`"sistema"` ou id de conta do Mimic); `EsquemaTerminaisGuardadosV2` (R-20.14) e `migrarTerminais1Para2`.

- [ ] **Passo 1: testes que falham:** `cwd lido e limitado a 1024`; `pastaRelativaDaSessao: subpasta, raiz, caixa diferente e nome curto dão a relativa certa` (Review Focus); `.., junção para fora, UNC, D:\x e C:x dão null`; `pastaDePartida com a pasta apagada volta à raiz com sumiu`; `dono é o de criação mais antiga; filho -p não troca; troca de sessionId no mesmo pid vale` (CA-20.11); `sessão lida da pasta de CLAUDE_CONFIG_DIR da conta e guardada com o id da conta` (CA-20.12); `conta removida dá faixa conta-saiu e mantém a sessão`; `idade de 26 dias com prazo 30 avisa em 4 dias; prazo 60 não avisa; ausente vai a fechadas como já apagada; settings.json intacto` (CA-20.13); `migração 1→2 com .v1 e a cópia anterior não grava por cima` (CA-20.14); `25 abas: 5 em naoVoltaram e Abrir as outras 5` (CA-20.15); e2e `CA-20.9`, `CA-20.10`, `CA-20.11`, `CA-20.12`, `CA-20.13 @tempo`, `CA-20.14`, `CA-20.15`.
- [ ] **Passo 2:** → FALHA. **Passo 3:** implementar. **Passo 4:** → PASSA; e2e de `testes/e2e/continuar/`.
- [ ] **Passo 5: commit** `feat(terminais): a retomada volta na pasta e na conta da sessão, com o Claude mais externo`.

### Task 4: Durabilidade: `terminais.json` e o Kaiser no `Armazem`

**Arquivos:**
- Modificar: `src/principal/dados/armazem.ts` (`renovarBak(intervaloMs)`; nova tentativa em segundo plano para EBUSY e EPERM), `src/principal/dados/dados-do-mimic.ts` (`kaiserSessoes`, `kaiserConversas`, `terminais` com as opções novas), `src/principal/dados/esquemas.ts` (`EsquemaKaiserSessoes`, `EsquemaKaiserConversas`), `src/principal/dados/migracoes.ts`, `src/principal/dados/sessoes-do-kaiser.ts` (passa a usar o `Armazem`; migra o mapa plano), `src/principal/kaiser/sessoes-do-kaiser.ts` (`{ sessao, conta }`; `--resume` com o `CLAUDE_CONFIG_DIR` da conta de origem), `src/principal/index.ts` (restauração espera a nova tentativa; aviso nas configurações), `src/compartilhado/canais-kaiser.ts` (`kaiser.conversas.ler`, `kaiser.conversas.gravar`, `kaiser.conversas.migrar`, `kaiser.continuar`), `src/interface/kaiser/conversas.ts` (sai do `localStorage`; migração uma vez), `src/interface/kaiser/ConversaDoKaiser.tsx` (botão "Continuar"; avisos de conta), `src/compartilhado/textos.ts`, `docs/produto/canais.md`, `testes/integracao/canais/matriz.test.ts`
- Criar: `src/principal/kaiser/conversas-guardadas.ts`
- Testar: `src/principal/dados/armazem.test.ts`, `src/principal/kaiser/sessoes-do-kaiser.test.ts`, `src/principal/kaiser/conversas-guardadas.test.ts`, `src/interface/kaiser/conversas.test.ts`, `testes/integracao/dados/terminais-leitura-adiada.test.ts`, `testes/e2e/agentes/CA-20.32.spec.ts`, `CA-20.33.spec.ts`, `CA-20.34.spec.ts`

**Interfaces:**
- Produz: `new Armazem({ …, novaTentativa?: { vezes: number; janelaMs: number }; renovarBakMs?: number })` (`terminais`: 5 vezes em 30.000 ms; `.bak` a cada 300.000 ms); `Armazem.pronto(): Promise<'lido' | 'bloqueado'>`; `class ConversasGuardadas { ler(): Promise<ConversaGuardada[]>; gravar(conversa: ConversaGuardada): void; migrar(conversas: unknown[]): Promise<number> }` (até 60, 512 KiB por conversa com o corte do começo; a migração é idempotente por id de conversa e marca a versão migrada); `SessoesDoKaiser.lembrar(conversaId, sessao, conta)` e `.sessao(conversaId): { sessao: string; conta: string } | null`.

- [ ] **Passo 1: testes que falham:** `EBUSY por 1 s na partida: lê na nova tentativa e grava depois` (CA-20.16); `EBUSY por 40 s: bloqueia, não grava por cima e avisa` (CA-20.16); `.bak renovado a cada 5 min recupera as abas da execução` (CA-20.17); `kaiser-sessoes.json de 0 byte com .bak recupera; ilegível sem .bak preserva .corrompido e o lembrar seguinte não apaga a cópia; mapa plano migra com conta sistema` (CA-20.31); `migração do localStorage uma vez, idempotente; resposta durante a migração entra no arquivo` (CA-20.32, Review Focus); `conversa de 600 KiB guarda 512 KiB com a frase`; `pergunta vai pela conta de origem; conta removida vai na ativa sem --resume, com aviso` (CA-20.33); `Continuar manda continue só com o clique` (CA-20.34); matriz dos canais; e2e `CA-20.32` (`matar()` 300 ms depois da resposta), `CA-20.33`, `CA-20.34`.
- [ ] **Passo 2:** → FALHA. **Passo 3:** implementar. **Passo 4:** → PASSA.
- [ ] **Passo 5: commit** `feat(dados): terminais.json resiste a leitura presa e o Kaiser vai ao Armazem com a conta`.

### Task 5: Abas do editor voltam

**Arquivos:**
- Criar: `src/principal/editor/editores-guardados.ts`
- Modificar: `src/principal/dados/esquemas.ts` (`EsquemaEditoresGuardados`), `src/principal/dados/dados-do-mimic.ts` (`editores`), `src/principal/index.ts` (congela com `terminais.json`; desligar esvazia os dois), `src/compartilhado/canais-editor.ts` (`editores.estado` interface → principal; `editores.guardados` principal → interface), `src/interface/editor/estado-do-editor.ts` (fotografia com espera de 1 s e na hora no encerramento; abas fantasmas que leem ao ganhar foco), `src/interface/editor/AbasDoEditor.tsx`, `src/interface/editor/copias-de-recuperacao.ts` ("Recuperar" usa a aba que voltou), `src/compartilhado/textos.ts`, `docs/produto/canais.md`, `testes/integracao/canais/matriz.test.ts`
- Testar: `src/principal/editor/editores-guardados.test.ts`, `testes/e2e/continuar/CA-20.19.spec.ts`, `CA-20.20.spec.ts`, `CA-20.21.spec.ts`, `CA-20.22.spec.ts`, `CA-20.23.spec.ts`

**Interfaces:**
- Produz: `EsquemaEditoresGuardados` (R-20.18, `looseObject`, `.catch` por campo, no máximo 50 abas); `class EditoresGuardados { estado(projetoId: string, fotografia: FotografiaDoEditor): void; entrada(projetoId: string): FotografiaDoEditor | null; esquecer(projetoId: string): void; congelar(): void }` com `FotografiaDoEditor = { abaAtiva: number | null; abas: { caminho: string; fixada: boolean; cursor: { linha: number; coluna: number }; primeiraLinha: number }[] }` (cada `caminho` passa pelo confinamento de D-050 no principal antes de entrar; recusado sai sem tocar o disco); fotografia vazia antes da interface sinalizar `pronta` é ignorada.
- Consome: o congelamento de `TerminaisGuardados.congelar` (plano 20).

- [ ] **Passo 1: testes que falham:** `caminho fora do projeto, junção, UNC e nome reservado são recusados sem acesso a disco` (CA-20.20); `51 abas guardam 50`; `fotografia vazia antes de pronta não apaga a entrada` (Review Focus); `congelado não grava`; matriz de `editores.estado`; e2e `CA-20.19` (contador de leituras da ponte de teste: só `c.json` na partida), `CA-20.20` (arquivo apagado sai com a faixa), `CA-20.21 @tempo` (3 projetos, 30 abas, p90 < 3 s em 10 partidas quentes), `CA-20.22` ("Recuperar" na aba que voltou, disco intacto), `CA-20.23` (`matar()` 1 s depois), recarregar a interface não duplica abas.
- [ ] **Passo 2:** → FALHA. **Passo 3:** implementar (textos de R-20.20 e R-20.22). **Passo 4:** → PASSA.
- [ ] **Passo 5: commit** `feat(editor): as abas do editor voltam com cursor e rolagem`.

### Task 6: Cofre de arquivos cifrados e texto da tela

**Arquivos:**
- Criar: `src/principal/dados/cofre-de-arquivos.ts`, `src/terminais/filtro-de-repeticao.ts`, `src/principal/terminais/rolagem-guardada.ts`
- Modificar: `src/terminais/buffer-circular.ts` (`fim(limiteBytes): Buffer`, cortado em limite seguro; marca de tela alternativa), `src/terminais/mensagens.ts` e `src/terminais/index.ts` (pedido `rolagem` e resposta com os bytes), `src/principal/terminais/supervisor.ts` (a cada 60 s, abas que mudaram; no congelamento, prazo de 1 s depois de `terminais.json`), `src/principal/index.ts` (a `Cifra` real ou a indisponível de `MIMIC_TESTE_SEM_CIFRA`), `src/principal/dados/esquemas.ts` (configurações `guardarTextoDosTerminais`, padrão ligado, e `limiteDoTexto`: 65536, 262144 ou 1048576), `src/compartilhado/canais-terminais.ts` (`terminais.textoGuardado` principal → interface, já filtrado), `src/interface/terminal/VisaoTerminal.tsx` (repete com as respostas desligadas, reset de SGR, linha marcadora, depois liga o shell), `src/interface/configuracoes/PainelDeConfiguracoes.tsx`, `src/compartilhado/textos.ts`, `docs/produto/canais.md`, `testes/integracao/canais/matriz.test.ts`
- Testar: `src/principal/dados/cofre-de-arquivos.test.ts`, `src/terminais/filtro-de-repeticao.test.ts`, `src/terminais/buffer-circular.test.ts`, `src/principal/terminais/rolagem-guardada.test.ts`, `testes/e2e/continuar/CA-20.24.spec.ts`, `CA-20.25.spec.ts`, `CA-20.26.spec.ts`, `CA-20.27.spec.ts`

**Interfaces:**
- Consome: `Cifra` (`src/principal/contexto/cofre-do-clickup.ts`).
- Produz: `class CofreDeArquivos { constructor(pasta: string, cifra: Cifra); disponivel(): boolean; gravar(nome: string, bytes: Buffer): Promise<'gravado' | 'sem-cifra' | 'falha'>; ler(nome: string): Promise<Buffer | 'ausente' | 'descartado'>; apagar(nome: string): Promise<void>; apagarPasta(prefixo: string): Promise<void> }` (temporário, `fsync`, renomeação; `nome` só `[a-z0-9-]` e `/`, sem `..`; "não decifra" apaga e devolve `descartado`); `filtrarParaRepeticao(bytes: Buffer): string` (lista permitida de R-20.25; sequência cortada no fim ou no começo sai inteira; UTF-8 incompleto sai); `BufferCircular.fim(limite)`.
- Produz para a tarefa 7: `CofreDeArquivos` com o nome `continuar-cifrado` (conteúdo JSON validado por esquema dentro da cifra).

- [ ] **Passo 1: testes que falham:** `gravar com a cifra indisponível não cria arquivo`; `arquivo de outra cifra é apagado e devolve descartado` (CA-20.27); `nome com .. é recusado`; `o filtro mantém texto, CR, LF, TAB, BS, SGR e CSI K e tira OSC, DCS, APC, DSR, DA, DECSET e movimento de cursor`; `sequência cortada e UTF-8 de 4 bytes cortado no limite` (Review Focus); `fim(262144) de 2 MiB devolve até 256 KiB em limite seguro`; `aba dona de Claude e trecho da tela alternativa não são guardados` (CA-20.26); `grava a cada 60 s só as que mudaram e no congelamento depois de terminais.json`; `desligar a opção confirmado apaga a pasta rolagem`; e2e `CA-20.24 @terminal` (canário nunca em claro nos bytes do arquivo), `CA-20.25 @terminal` (eco vazio, área de transferência e título intactos, mouse não capturado), `CA-20.26 @terminal`, `CA-20.27`.
- [ ] **Passo 2:** → FALHA. **Passo 3:** implementar (textos de R-20.25 e R-20.26). **Passo 4:** → PASSA.
- [ ] **Passo 5: commit** `feat(terminais): o texto da tela volta cifrado e repetido sem efeito`.

### Task 7: Integração de shell e "Rodar de novo"

**Arquivos:**
- Criar: `src/terminais/integracao-de-shell.ts`, `src/principal/terminais/comandos-interrompidos.ts`
- Modificar: `src/principal/terminais/resolver-shell.ts` (argumentos do PowerShell 7 e 5.1 com o script embutido e o nonce por variável), `src/terminais/terminal.ts` (lê as marcas 633 A, B, C, D, E e P com o nonce e as tira da saída antes do buffer), `src/terminais/mensagens.ts` (metadados `{ terminalId, marca, linha?, pasta? }` só ao principal), `src/principal/terminais/supervisor.ts`, `src/compartilhado/terminais/aba.ts` (`comandoInterrompido: string | null` só na aba restaurada, `promptPronto: boolean`), `src/compartilhado/canais-terminais.ts` (`terminais.rodarDeNovo`), `src/interface/terminal/VisaoTerminal.tsx` (botão cortado em 40, dica com o inteiro, desabilitado sem confiança ou sem prompt), `src/compartilhado/textos.ts`, `docs/produto/canais.md`, `testes/integracao/canais/matriz.test.ts`
- Testar: `src/terminais/integracao-de-shell.test.ts`, `src/principal/terminais/comandos-interrompidos.test.ts`, `testes/integracao/terminais/integracao-de-shell.test.ts` (pwsh real sem perfil e com o perfil de fumaça de CA-C.10), `testes/e2e/continuar/CA-20.28.spec.ts`, `CA-20.29.spec.ts`, `CA-20.30.spec.ts`

**Interfaces:**
- Consome: `CofreDeArquivos` (tarefa 6).
- Produz: `scriptDeIntegracao(variavelDoNonce: string): string` (envolve o `prompt` depois do perfil; A e B dentro da string do `prompt`, D-305; C, D, E e P com o nonce); `lerMarca(osc: string, nonce: string): MarcaDeShell | null` com `MarcaDeShell = { tipo: 'A' | 'B' | 'C' | 'D' | 'E' | 'P'; valor?: string }`; `class ComandosInterrompidos { marca(terminalId, marca: MarcaDeShell, raizReal: string): void; doTerminal(terminalId): { linha: string; pasta: string } | null; congelar(): void }` (E sem D guarda; linha com controle, quebra, acima de 1 KiB ou começando por espaço não guarda; aba de Claude não guarda; grava em `continuar-cifrado` pela tarefa 6); `Supervisor.rodarDeNovo(terminalId): 'escrito' | 'sem-confianca' | 'sem-prompt' | 'sem-comando'` (escreve a linha como colagem entre colchetes e Enter).

- [ ] **Passo 1: testes que falham:** `marca com nonce errado é ignorada` (CA-20.29); `linha com quebra, controle ou espaço inicial não é guardada` (CA-20.29); `aba de Claude não guarda` (CA-20.29); `as marcas não chegam ao buffer nem à interface`; `pwsh 7 e 5.1 emitem A, B, C, D, E e P com o nonce; cmd não` (integração); `rodarDeNovo sem confiança e sem prompt não escreve nada`; `rodarDeNovo escreve a colagem entre colchetes e Enter, uma vez`; e2e `CA-20.28 @terminal` (nada roda em 5 s; o clique roda), `CA-20.29`, `CA-20.30` (canário no comando, na saída e na pasta: nunca em claro na pasta de dados nem no log; presente ao decifrar com a `Cifra` de teste).
- [ ] **Passo 2:** → FALHA. **Passo 3:** implementar (texto de R-20.29). **Passo 4:** → PASSA.
- [ ] **Passo 5: commit** `feat(terminais): integração de shell e Rodar de novo, só com clique`.

### Task 8: Regressões, privacidade, verificação e auditoria

**Arquivos:**
- Modificar: `testes/e2e/projetos/CA-01.4.spec.ts` (CA-20.35: voltam editor e terminal, shell novo), `testes/e2e/gerais/CA-G.8.spec.ts` (nunca em claro), `testes/criterios.json` (CA-20.x mapeados; CA-01.4, CA-19.4 e CA-G.8 reescritos), `docs/produto/spec.md` (as seções do rascunho, aprovadas, e as alterações), `docs/produto/ESTADO.md`
- Criar: `docs/produto/auditorias/<data>-entrega-fatia-21.md`

- [ ] **Passo 1: testes que falham:** `CA-20.35` e `CA-G.8` reescritos; o meta de cobertura falha enquanto algum CA-20.x não tiver teste.
- [ ] **Passo 2:** → FALHA. **Passo 3:** ajustar os testes; levar à spec as seções aprovadas pelo Eduardo (sem aprovação, a tarefa para aqui).
- [ ] **Passo 4:** religar o gancho de pré-commit (D-312); `npm run verificar` inteiro → PASSA, sem repetição automática em falha.
- [ ] **Passo 5:** roteiro manual na cópia instalada, pela sessão quando possível: desligar o PC de verdade com um Claude rodando numa subpasta e reabrir (retoma na subpasta); `session-end` real do Windows; texto da tela de volta. O que não puder ser feito vai como lacuna na auditoria.
- [ ] **Passo 6:** auditoria de entrega (`verificacao-entrega.md`), com o teste do teste: quebrar de propósito "não esquecer a sessão" (voltar a limpeza de 3 s), o confinamento da pasta da sessão, o filtro de repetição e a exigência de clique de "Rodar de novo", registrando o vermelho de cada um.
- [ ] **Passo 7: commit** `docs(produto): fatia 21 (Continuar como no VS Code) verificada`.

## Cobertura dos critérios

| Critério | Tarefa | Teste |
|---|---|---|
| CA-20.1 | 1 | `testes/meta/cobertura-criterios.test.ts` (decisão de fatos antes do primeiro `feat`) |
| CA-20.2 | 1 | `saude-das-sessoes.test.ts`, `testes/e2e/continuar/CA-20.2.spec.ts` |
| CA-20.3 a CA-20.7 | 2 | `sessoes-das-abas.test.ts`, `restaurar.test.ts`, `testes/e2e/continuar/CA-20.3.spec.ts` a `CA-20.7.spec.ts` |
| CA-20.8 | 2 | `testes/integracao/terminais/congelamento.test.ts` |
| CA-20.9 a CA-20.15 | 3 | `pasta-da-sessao.test.ts`, `sessoes-do-claude.test.ts`, `migracoes.test.ts`, `testes/e2e/continuar/CA-20.9.spec.ts` a `CA-20.15.spec.ts` |
| CA-20.16, CA-20.17 | 4 | `armazem.test.ts`, `testes/integracao/dados/terminais-leitura-adiada.test.ts` |
| CA-20.18 | 2 e 5 | `guardados.test.ts`, `editores-guardados.test.ts` |
| CA-20.19 a CA-20.23 | 5 | `editores-guardados.test.ts`, `testes/e2e/continuar/CA-20.19.spec.ts` a `CA-20.23.spec.ts` |
| CA-20.24 a CA-20.27 | 6 | `cofre-de-arquivos.test.ts`, `filtro-de-repeticao.test.ts`, `rolagem-guardada.test.ts`, `testes/e2e/continuar/CA-20.24.spec.ts` a `CA-20.27.spec.ts` |
| CA-20.28 a CA-20.30 | 7 | `integracao-de-shell.test.ts`, `comandos-interrompidos.test.ts`, `testes/e2e/continuar/CA-20.28.spec.ts` a `CA-20.30.spec.ts` |
| CA-20.31 | 4 | `sessoes-do-kaiser.test.ts` |
| CA-20.32 a CA-20.34 | 4 | `conversas-guardadas.test.ts`, `conversas.test.ts`, `testes/e2e/agentes/CA-20.32.spec.ts` a `CA-20.34.spec.ts` |
| CA-20.35, CA-01.4, CA-G.8 | 8 | `CA-01.4.spec.ts`, `CA-G.8.spec.ts` |
| CA-19.4 reescrito | 2 | `testes/e2e/continuar/CA-19.4.spec.ts` |

Riscos da auditoria cobertos (cenário → regra → critério): A → R-20.10 → CA-20.9, CA-20.10; B → R-20.3 → CA-20.3; C → R-20.1 (P-20.2 a P-20.5) → CA-20.1; D → R-20.11 → CA-20.11; E → R-20.5, R-20.6 → CA-20.5; F → R-20.4 → CA-20.4; G → R-20.12, R-20.33 → CA-20.12, CA-20.33; H → R-20.30, R-20.31 → CA-20.31, CA-20.32; I → R-20.16 → CA-20.16; J → R-20.16 → CA-20.17; K → R-20.15 → CA-20.15; L → R-20.8 → CA-20.7; M → aceito (500 ms); N → R-20.9 → CA-20.8; O → fora de escopo declarado; P → R-20.17 → CA-20.18; Q → R-20.18 a R-20.21 → CA-20.19 a CA-20.23; R → R-20.30 a R-20.33; ponto único de falha do formato → R-20.2 → CA-20.2; prazo de limpeza do Claude → R-20.13 → CA-20.13.
