# Mimic — Continuar (fatia 20) — Plano de implementação

Versão 2, revista pelas auditorias do `produto-arquiteto` e do `produto-qa` da versão 1 (5 bloqueantes no total). Decisões D-307 a D-311.

> **Para quem executa:** SUB-SKILL OBRIGATÓRIA: `superpowers:subagent-driven-development`, com `superpowers:test-driven-development`. Os passos usam caixas (`- [ ]`). `lint`, `tipos`, `unitario` e `meta` verdes ao fim de cada tarefa; integração e e2e dos arquivos tocados também (a tarefa 4 roda o e2e inteiro).

**Objetivo:** ao abrir o Mimic, cada projeto volta com as abas de terminal de antes e as sessões do Claude Code de cada aba retomam (`claude --resume <id>`), inclusive depois de desligar o PC.

**Arquitetura:** o vigia manda, quando a lista do console de um shell observado muda, os PIDs com a data de criação de cada um. O principal guarda os PIDs de cada aba e, a cada 1 s, procura `%USERPROFILE%\.claude\sessions\<pid>.json` (pasta de `process.env.USERPROFILE`) e aceita só o arquivo cujo `pid` e `procStart` batem (D-311). Um gravador por projeto mantém `terminais.json` (Armazem), com fusão por projeto e congelamento síncrono antes de encerrar os terminais. Na partida, o supervisor restaura as abas com números e ordem reservados; o shell de uma aba com sessão nasce com o comando de retomada nos argumentos. Observar um terminal vivo passa a ser responsabilidade do próprio supervisor.

**Stack:** a do projeto. Sem dependência nova.

**Spec:** `docs/produto/spec.md`, "F-19 — Continuar" e "Alterações em regras vigentes (F-19)".

**Fecha:** CA-19.1 a CA-19.13 e a cláusula reescrita de CA-01.4.

## Restrições globais

- Valem as dos planos 01 e 03. `fs` só nas pastas permitidas pela regra de lint (`terminais.json` pelo `Armazem`; a leitura de `sessions\<pid>.json` em `src/principal/arquivos/sessoes-do-claude.ts`).
- Nada da saída, linha de comando, título ou pasta atual vai a arquivo ou log; o uuid da sessão nunca vai ao log (R-19.10).
- Testes nunca usam o Claude real nem a pasta pessoal real: `abrirMimic` sempre usa `USERPROFILE` e `HOME` temporários; o substituto vem primeiro no PATH dos terminais e no PATH que `resolverClaude` consulta, e toda pasta do PATH com `claude.exe`, `claude.cmd` ou `claude` sai dele no artefato de teste.
- Textos da spec, exatos, em `src/compartilhado/textos.ts`. Todo e2e desta fatia tem `test.setTimeout` explícito (180 s nos que reabrem o Mimic).
- Commits `tipo(escopo): descrição` em pt-BR, sem coautoria, sem push; identidade da Savant.

## Review Focus

- PID reaproveitado: um `sessions\<pid>.json` de um Claude morto com o mesmo PID de um processo novo não vira sessão, pelo `procStart` (tarefa 2).
- Mesma sessão em dois projetos: retoma uma vez só (tarefa 4).
- Projeto ativo indisponível na partida: nada retoma até ele voltar; os outros esperam a ativação (tarefa 4).
- Encerramento durante a restauração (fechar 1 s depois de abrir): o arquivo continua com todas as abas (tarefa 3).
- Campo desconhecido em `terminais.json`: preservado, sem quebrar a leitura (tarefa 3).

---

### Tarefa 1: Apoio de testes e manifesto

**Arquivos:**
- Criar: `testes/programas/claude-substituto.mjs`, `testes/programas/bin-claude/claude.cmd`
- Modificar: `testes/apoio/abrir-mimic.ts`, `testes/apoio/terminais-na-interface.ts`, `src/principal/index.ts` (bordas de teste), `testes/artefato-diario/CA-G.12.test.ts` (`MARCAS_DE_TESTE` com `MIMIC_TESTE_PATH_EXTRA`), `scripts/apoio/criterios.mjs` e `criterios.d.mts` (fatias até 20), `docs/produto/planos/00-indice.md` (linhas `- 18`, `- 19`, `- 20 … Fecham:`), `docs/produto/planos/estado.json` (fatias 18 a 20), `testes/criterios.json` (CA-17.x na 18, CA-18.x na 19, CA-19.x na 20, `pendente`), `testes/meta/cobertura-criterios.test.ts` (conta os IDs lidos da spec e as fatias do índice)
- Testar: `testes/meta/substituto-claude.test.ts`, `testes/artefato-diario/sem-substitutos.test.ts`

**Interfaces:**
- Produz: `abrirMimic` sempre com pasta pessoal temporária (`pastaPessoal?: string` para reaproveitar entre aberturas); `MimicAberto.matar(): Promise<void>` (fotografa os descendentes, `taskkill /F` no principal, grava barradas e violações, não apaga as pastas, espera o vigia encerrar as árvores e falha se `esperarSumirOuMatar` devolver sobras); o `fechar()` final apaga as pastas reaproveitadas; ganchos só do artefato de teste por `app.evaluate`: `mimicTeste.encerrarSessaoDoWindows()` (emite `query-session-end` e `session-end` na janela) e `mimicTeste.reiniciarSemRelancar()` (o caminho do "Reiniciar" da atualização sem `app.relaunch`). No artefato de teste, `MIMIC_TESTE_PATH_EXTRA` vai à frente do PATH dos terminais e do PATH de `resolverClaude`, e as pastas com Claude real saem; a cópia de uso diário não tem esse código (conferido pelo build).
- O substituto grava `<USERPROFILE>\.claude\sessions\<pid>.json` com `{ pid, sessionId, procStart }` (`procStart` = a própria criação em FILETIME UTC, como o Claude real, D-311; `sessionId` = o de `--resume` ou um uuid novo), acrescenta `{ pid, args }` a `<USERPROFILE>\claude-registro.jsonl`, sai com 0 em `-p` ou quando aparece `<USERPROFILE>\claude-sair`, reescreve o `sessionId` (mesmo PID) quando aparece `<USERPROFILE>\claude-trocar`, e senão fica rodando.

- [ ] **Passo 1: testes que falham:** `o substituto grava a sessão com o pid e o procStart dele e registra pid e argumentos`; `--resume X grava a sessão X`; `-p sai com 0`; `claude-trocar reescreve o sessionId sem mudar o pid`; `o claude resolvido nos terminais de teste é o substituto`; em `sem-substitutos`: `a cópia de uso diário não tem MIMIC_TESTE_PATH_EXTRA nem os ganchos de teste`; o meta de cobertura com as fatias 18 a 20.
- [ ] **Passo 2:** → FALHA. **Passo 3:** implementar. **Passo 4:** → PASSA (`npx vitest run --project meta`).
- [ ] **Passo 5: commit** `test(apoio): substituto do claude, matar o Mimic e manifesto das fatias 18 a 20`.

### Tarefa 2: Sessão do Claude de cada aba e observação no supervisor

**Arquivos:**
- Modificar: `src/vigia/descendentes.ts`, `src/vigia/index.ts` (quando a lista do console de um shell observado muda, fotografa e manda `{ t: 'console', pid, processos: [{ pid, criado }] }`), o tipo `EventoDoVigia` (aceita a lista), `src/principal/terminais/observacao.ts` (`aoConsole`), `src/principal/terminais/supervisor.ts` (filtro de eventos; observar todo terminal que fica vivo, em `registrar`, tirando isso de `ipc.ts`), `src/principal/terminais/ipc.ts`, `src/principal/terminais/entidade.ts` (`sessaoClaude: string | null`)
- Criar: `src/principal/arquivos/sessoes-do-claude.ts`, `src/principal/terminais/sessoes-das-abas.ts`
- Testar: `src/principal/arquivos/sessoes-do-claude.test.ts`, `src/principal/terminais/sessoes-das-abas.test.ts`, `src/vigia/descendentes.test.ts`, `testes/integracao/terminais/observar-no-supervisor.test.ts`

**Interfaces:**
- Produz: `lerSessaoDoClaude(pastaPessoal: string, pid: number, criado: number): Promise<{ sessionId: string } | 'ausente' | 'ilegivel'>` (até 64 KiB; só `pid`, `sessionId`, `procStart`; vale só com `pid` igual, `procStart` igual à criação em FILETIME UTC e uuid minúsculo); `class SessoesDasAbas { constructor(deps: { ler; agora; relogio }); console(terminalId, processos: { pid; criado }[]): void; tique(): Promise<void>; sessao(terminalId): string | null; congelar(): void; aoMudar(fn) }` (a cada 1 s relê os arquivos dos PIDs conhecidos; com vários, vale o de criação mais recente; `ausente` e `ilegivel` não mudam o guardado; a sessão só é limpa 3 s depois de o PID dono sair do console, e nunca depois de `congelar()`).

- [ ] **Passo 1: testes que falham:** `sessão lida do pid certo`; `pid diferente, uuid inválido, 70 KiB, JSON quebrado → ilegivel e não limpa`; `procStart diferente da criação → ilegivel` (Review Focus); `troca de sessionId no mesmo pid é vista no próximo tique`; `dono saiu do console → limpa em 3 s`; `depois de congelar, nada limpa`; `o vigia manda processos com criado só quando a lista muda`; `todo terminal que fica vivo é observado, também os que não vieram do IPC`.
- [ ] **Passo 2:** → FALHA. **Passo 3:** implementar. **Passo 4:** → PASSA.
- [ ] **Passo 5: commit** `feat(terminais): sessão do Claude de cada aba pelo arquivo do Claude Code`.

### Tarefa 3: `terminais.json`, aba ativa e congelamento

**Arquivos:**
- Criar: `src/principal/terminais/guardados.ts`
- Modificar: `src/principal/dados/esquemas.ts` (`EsquemaTerminaisGuardados`), `src/principal/dados/dados-do-mimic.ts`, `src/principal/dados/armazem.ts` (`esvaziar()`, que não faz nada com o armazém bloqueado), `src/principal/terminais/supervisor.ts` (gancho `antesDeEncerrar` chamado no topo de `encerrarTudo`), `src/principal/index.ts` (congelar em `antesDeEncerrar`, em `query-session-end`, em `session-end` e antes do `app.quit()` do "Reiniciar"), `src/compartilhado/canais-terminais.ts` (canal `terminais.ativar`), `src/interface/terminal/estado-dos-terminais.ts` (avisa a aba ativa ao principal), `docs/produto/canais.md`, `testes/integracao/canais/matriz.test.ts`
- Testar: `src/principal/terminais/guardados.test.ts`, `src/principal/dados/armazem.test.ts`, `testes/integracao/terminais/congelamento.test.ts`

**Interfaces:**
- Produz: `EsquemaTerminaisGuardados` (formato 1 de R-19.1, `looseObject` e `.catch` por campo); `class TerminaisGuardados { entrada(projetoId); atualizar(projetoId); ativar(projetoId, numero); esquecer(projetoId); congelar(motivo: 'sair' | 'sessao-do-windows' | 'reiniciar'): void; congelado(): boolean }` (`congelar` é síncrono: fotografa, agenda a gravação imediata e trava; projeto pendente, verificando ou indisponível mantém a entrada lida; gravação em até 2,5 s); `Armazem.esvaziar(): Promise<void>`; log `terminais.congelado` com o motivo.

- [ ] **Passo 1: testes que falham:** `CA-19.11: atualizar um projeto não muda a entrada de outro indisponível`; `CA-19.7: uuid inválido vira null, número repetido renumera, projeto desconhecido sai`; `campo desconhecido é preservado` (Review Focus); `CA-19.3: antesDeEncerrar congela antes de qualquer terminal ser encerrado e mudanças depois não gravam` (ordem testada); `queda do processo de terminais fora do encerramento não limpa sessão nem rodando`; `CA-19.13: fechar 1 s depois de abrir mantém todas as abas` (Review Focus); `esvaziar apaga arquivo, .bak, .v* e .corrompido-*, uma gravação pendente não recria, e com o armazém bloqueado não toca nada`; `CA-19.12: versão mais nova não restaura, não usa a cópia .v e não apaga`; `CA-19.10 @tempo: a aba criada está no arquivo em até 2,5 s`; `terminais.ativar grava a aba ativa`; matriz do canal.
- [ ] **Passo 2:** → FALHA. **Passo 3:** implementar. **Passo 4:** → PASSA.
- [ ] **Passo 5: commit** `feat(terminais): terminais.json com aba ativa, gravação por projeto e congelamento`.

### Tarefa 4: Restauração, retomada e faixas no contrato

**Arquivos:**
- Modificar: `src/principal/terminais/supervisor.ts` (`restaurar`, `retomar`; `reiniciar` leva `sessaoClaude` e `aRetomar`), `src/principal/terminais/resolver-shell.ts` (`resolverClaude`: `claude.exe`, `claude.cmd` e `claude.bat`, só entradas de `entradasConfiaveisDoPath`), `src/principal/index.ts` (restaurar quando o projeto fica disponível pela primeira vez; retomada só no projeto ativo, os outros na primeira ativação; escalonamento; log `terminais.restaurados`), `src/compartilhado/terminais/aba.ts` e `src/compartilhado/canais-terminais.ts` (`AbaDeTerminal.faixa: 'sessao-a-retomar' | 'rodava' | null`; canais `terminais.retomar` e `terminais.dispensarFaixa`), `src/interface/terminal/estado-dos-terminais.ts` (abas restauradas não ativam visão nem pedem foco; aba ativa vinda do principal), `docs/produto/canais.md`, `testes/integracao/canais/matriz.test.ts`
- Testar: `src/principal/terminais/restaurar.test.ts`, `testes/e2e/continuar/CA-19.1.spec.ts`, `CA-19.2.spec.ts`, `CA-19.3.spec.ts`, `CA-19.4.spec.ts`, `CA-19.5.spec.ts`, `CA-19.11.spec.ts`, `CA-19.13.spec.ts`

**Interfaces:**
- Produz: `Supervisor.restaurar(projetoId, abas: { numero; sessaoClaude: string | null; rodando: boolean }[], opcoes: { retomar: boolean; claude: string | null }): TerminalAberto[]` (reserva números e ordem de uma vez, no máximo 20; aba com sessão, `retomar` e `claude` nasce com `['-NoLogo', '-NoExit', '-Command', "& '<claude>' --resume <uuid>"]`, uuid revalidado e `'` dobrado no caminho; sem isso, `faixa: 'sessao-a-retomar'`; aba com `rodando` sem sessão, `faixa: 'rodava'`); `Supervisor.retomar(terminalId)`; `resolverClaude(path, pastasDeProjeto): Promise<string | null>`. Cada uuid retomado uma vez por partida.

- [ ] **Passo 1: testes que falham:** `restaurar reserva números e ordem e não passa de 20`; `uuid inválido nunca vira argumento`; `mesmo uuid em dois projetos retoma uma vez` (Review Focus); `CA-19.7: claude.cmd na pasta do projeto não é resolvido`; `projeto ativo indisponível: nada retoma até voltar` (Review Focus); `Tentar de novo mantém a sessão a retomar`; `os shells do projeto ativo sobem antes dos outros, um por vez`; `log terminais.restaurados só com contagens`; e2e `CA-19.1` (com a aba ativa, visão e foco), `CA-19.2 @terminal` (a chamada com `--resume` tem o PID descendente do shell daquela aba; outro projeto retoma só ao ser ativado), `CA-19.3 @terminal` (X, `reiniciarSemRelancar` e `encerrarSessaoDoWindows` com o Claude morto antes), `CA-19.4 @terminal` (`claude-sair` limpa e a reabertura não retoma; `claude-trocar` e a reabertura retoma a nova; prazo medido como 3 s mais um tique), `CA-19.5 @terminal` (sem confiança, faixa e botão retomam), `CA-19.11`, `CA-19.13` (recarregar a interface não duplica; matar 1 s depois da partida e reabrir; uma aba restaurada com Claude retomado volta de novo na partida seguinte).
- [ ] **Passo 2:** → FALHA. **Passo 3:** implementar. **Passo 4:** → PASSA; `npx playwright test` inteiro (as reaberturas de outros testes agora recebem abas de volta; ajustar os que esperavam o contrário, listando cada um no relatório).
- [ ] **Passo 5: commit** `feat(terminais): abas voltam na partida e o Claude retoma`.

### Tarefa 5: Interface das faixas e opção "Continuar de onde parei"

**Arquivos:**
- Modificar: `src/interface/terminal/VisaoTerminal.tsx` (faixas acima do terminal, `role="status"`, só a visível anunciada, "Dispensar", e a faixa do limite de 20 na área de terminais do projeto), `src/interface/terminal/AbasDeTerminal.tsx` (nome falado), `src/interface/configuracoes/PainelDeConfiguracoes.tsx` (interruptor com o apoio), `src/principal/dados/esquemas.ts` (configuração `continuar`, padrão ligado), `src/principal/terminais/guardados.ts` e `src/principal/index.ts` (desligar chama `esvaziar`, ligar grava na hora, desligado não restaura), `src/compartilhado/textos.ts`
- Testar: `testes/e2e/continuar/CA-19.6.spec.ts`, `CA-19.9.spec.ts`, `CA-19.12.spec.ts`

- [ ] **Passo 1: testes que falham:** `CA-19.6 @terminal: faixa "Algo estava rodando…" com dorme.mjs; Dispensar e rodar algo tiram`; `CA-19.9: desligado não volta e não sobra arquivo; religar grava na hora`; `CA-19.12 (setTimeout 240 s): 25 abas → 20 e "Só as 20 primeiras abas voltaram; 5 não voltaram"; ilegível ou versão mais nova: nenhuma aba e a partida não trava`; `só a faixa da aba visível é anunciada`; axe sem violação com as faixas.
- [ ] **Passo 2:** → FALHA. **Passo 3:** implementar. **Passo 4:** → PASSA.
- [ ] **Passo 5: commit** `feat(interface): faixas de retomada e opção Continuar de onde parei`.

### Tarefa 6: Regressões, privacidade e verificação

**Arquivos:**
- Modificar: `testes/e2e/projetos/CA-01.4.spec.ts` (shell novo com PID diferente; `setTimeout` explícito), `testes/criterios.json` (CA-01.4 reescrito)
- Criar: `testes/e2e/continuar/CA-19.7.spec.ts`, `testes/e2e/continuar/CA-19.8.spec.ts`

- [ ] **Passo 1: testes que falham:** `CA-19.7: terminais.json com "x; calc", número repetido e projeto desconhecido: nada roda; claude.cmd canário na raiz não é chamado`; `CA-19.8: canários na saída, na linha de comando e no título fora de terminais.json e do log; uuid fora do log`.
- [ ] **Passo 2:** → FALHA. **Passo 3:** ajustar CA-01.4. **Passo 4:** `npm run verificar` inteiro → PASSA.
- [ ] **Passo 5:** auditoria de entrega (`verificacao-entrega.md`), evidência em `docs/produto/auditorias/<data>-entrega-fatia-20.md`; `ESTADO.md` e `testes/criterios.json` atualizados.
- [ ] **Passo 6: commit** `docs(produto): fatia 20 (Continuar) verificada`.

## Cobertura dos critérios

| Critério | Tarefa | Teste |
|---|---|---|
| CA-19.1, 19.2, 19.3, 19.4, 19.5, 19.11, 19.13 | 4 (e 2, 3) | `testes/e2e/continuar/*.spec.ts`, `restaurar.test.ts`, `guardados.test.ts`, `sessoes-das-abas.test.ts` |
| CA-19.6, 19.9, 19.12 | 5 (e 3) | `testes/e2e/continuar/*.spec.ts`, `guardados.test.ts` |
| CA-19.7, 19.8 | 6 (e 3, 4) | `CA-19.7.spec.ts`, `CA-19.8.spec.ts` |
| CA-19.10 | 3 | `guardados.test.ts` |
| CA-01.4 reescrito | 6 | `CA-01.4.spec.ts` |
