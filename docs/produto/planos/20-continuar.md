# Mimic — Continuar (fatia 20) — Plano de implementação

> **Para quem executa:** SUB-SKILL OBRIGATÓRIA: `superpowers:subagent-driven-development`, com `superpowers:test-driven-development`. Os passos usam caixas (`- [ ]`). `lint`, `tipos`, `unitario` e `meta` verdes ao fim de cada tarefa; integração e e2e dos arquivos tocados também.

**Objetivo:** ao abrir o Mimic, cada projeto volta com as abas de terminal de antes e as sessões do Claude Code de cada aba retomam (`claude --resume <id>`), inclusive depois de desligar o PC.

**Arquitetura:** o vigia passa a mandar, para cada shell observado, a lista de PIDs do console (já calculada hoje, D-112). O principal procura `%USERPROFILE%\.claude\sessions\<pid>.json` para esses PIDs e guarda o `sessionId` na entidade do terminal (D-308). Um gravador por projeto mantém `terminais.json` (Armazem), com fusão por projeto e congelamento no início do encerramento. Na partida, o supervisor restaura as abas com números e ordem reservados; o shell de uma aba com sessão nasce com o comando de retomada nos argumentos.

**Stack:** a do projeto. Sem dependência nova.

**Spec:** `docs/produto/spec.md`, "F-19 — Continuar" e "Alterações em regras vigentes (F-19)". Decisões D-307 a D-310.

**Fecha:** CA-19.1 a CA-19.13 e a cláusula reescrita de CA-01.4.

## Restrições globais

- Valem as dos planos 01 e 03. `fs` só nas pastas permitidas pela regra de lint (`terminais.json` pelo `Armazem` em `src/principal/dados/`; a leitura de `sessions\<pid>.json` em `src/principal/arquivos/sessoes-do-claude.ts`).
- Nada da saída, linha de comando, título ou pasta atual vai a arquivo ou log; o uuid da sessão nunca vai ao log (R-19.10).
- Testes nunca usam o Claude real nem a pasta pessoal real: `USERPROFILE` temporário para o Mimic e os terminais, e o substituto `claude.cmd` no PATH dos terminais.
- Textos da spec, exatos, em `src/compartilhado/textos.ts`.
- Commits `tipo(escopo): descrição` em pt-BR, sem coautoria, sem push; identidade da Savant.

## Review Focus

- PID reaproveitado: um `sessions\<pid>.json` velho de um Claude morto com o mesmo PID de um processo novo na aba não vira sessão (teste na tarefa 2, pelo `procStart`).
- Dois projetos com a mesma sessão (`claude --resume X` nos dois): na partida, retoma uma vez só (teste na tarefa 4).
- Partida com o projeto ativo indisponível: nada retoma até ele voltar, e as abas dos outros ficam esperando a ativação (teste na tarefa 4).
- Encerramento durante a restauração (Mimic fechado 1 s depois de abrir): o arquivo continua com todas as abas (teste na tarefa 3).
- `terminais.json` com campo extra desconhecido: preservado, sem quebrar a leitura (teste na tarefa 3).

---

### Tarefa 1: Apoio de testes

**Arquivos:**
- Criar: `testes/programas/claude-substituto.mjs`, `testes/programas/bin-claude/claude.cmd`
- Modificar: `testes/apoio/abrir-mimic.ts` (`matar()`, `pastaPessoal`), `testes/apoio/terminais-na-interface.ts` (PATH com `bin-claude`), `src/principal/index.ts` (no artefato de teste, `MIMIC_TESTE_PATH_EXTRA` entra no PATH dos terminais; a cópia de uso diário ignora)
- Testar: `testes/meta/substituto-claude.test.ts`, `testes/artefato-diario/sem-substitutos.test.ts`

**Interfaces:**
- Produz: `MimicAberto.matar(): Promise<void>` (`taskkill /F` só no principal, grava barradas e violações, não apaga a pasta de dados, espera o vigia encerrar as árvores com `esperarSumirOuMatar`); `abrirMimic({ pastaPessoal?: string })` passa `USERPROFILE` e `HOME` temporários. O substituto grava `<USERPROFILE>\.claude\sessions\<pid>.json` com `{ pid, sessionId, procStart }` (`procStart` = a data de criação do próprio processo, no mesmo formato que o Claude real usa, conferido na tarefa 2), registra os argumentos em `<USERPROFILE>\claude-registro.jsonl`, sai com 0 com `-p` ou quando aparece `<USERPROFILE>\claude-sair`, reescreve o `sessionId` quando aparece `<USERPROFILE>\claude-trocar`, e senão fica rodando.

- [ ] **Passo 1: testes que falham:** `o substituto grava a sessão com o pid dele e registra os argumentos`; `-p sai com 0`; `claude-trocar reescreve o sessionId`; em `sem-substitutos`: `a cópia de uso diário ignora MIMIC_TESTE_PATH_EXTRA`.
- [ ] **Passo 2:** → FALHA. **Passo 3:** implementar. **Passo 4:** → PASSA.
- [ ] **Passo 5: commit** `test(apoio): substituto do claude, matar o Mimic e pasta pessoal temporária`.

### Tarefa 2: Sessão do Claude de cada aba

**Arquivos:**
- Modificar: `src/vigia/descendentes.ts` e `src/vigia/index.ts` (manda `{ t: 'console', pid, pids }` para cada shell observado, só quando a lista muda), `src/principal/terminais/observacao.ts` (`aoConsole(ouvinte)`), `src/principal/terminais/entidade.ts` (`sessaoClaude: string | null`), `src/principal/terminais/supervisor.ts`
- Criar: `src/principal/arquivos/sessoes-do-claude.ts`
- Testar: `src/principal/arquivos/sessoes-do-claude.test.ts`, `src/principal/terminais/sessao-da-aba.test.ts`, `src/vigia/descendentes.test.ts`

**Interfaces:**
- Produz: `lerSessaoDoClaude(pastaPessoal: string, pid: number, criacao: number | undefined): Promise<string | null>` (lê `sessions\<pid>.json` até 64 KiB; só `pid`, `sessionId`, `procStart`; aceita só se `pid` bate, `sessionId` é uuid minúsculo e, com `criacao` conhecida, `procStart` corresponde a ela; qualquer falha → `null` e conta `terminais.sessao-ilegivel`); o supervisor guarda em `sessaoClaude` a sessão do Claude de início mais recente na aba; quando nenhum Claude resta, limpa depois de 3 s, a não ser que o encerramento tenha começado; evento `terminais.sessaoMudou(terminalId)` interno ao principal.

- [ ] **Passo 1: confirmar o formato do `procStart`** com o Claude real desta máquina: comparar o `procStart` de um `sessions\<pid>.json` vivo com a data de criação do processo pelo Windows, sem ler outros campos; registrar o formato no comentário do leitor.
- [ ] **Passo 2: testes que falham:** `sessão lida do pid certo`; `pid diferente, uuid inválido, 70 KiB, JSON quebrado → null`; `procStart que não bate com a criação → null` (Review Focus); `o vigia só manda a lista quando ela muda`; `CA-19.4: Claude que sai limpa a sessão em 3 s; troca de sessionId atualiza`; `durante o encerramento, Claude que morre não limpa`.
- [ ] **Passo 3:** → FALHA. **Passo 4:** implementar. **Passo 5:** → PASSA.
- [ ] **Passo 6: commit** `feat(terminais): sessão do Claude de cada aba pelo arquivo do Claude Code`.

### Tarefa 3: `terminais.json`: esquema, gravador e congelamento

**Arquivos:**
- Criar: `src/principal/terminais/guardados.ts`
- Modificar: `src/principal/dados/esquemas.ts` (`EsquemaTerminaisGuardados`), `src/principal/dados/dados-do-mimic.ts`, `src/principal/dados/armazem.ts` (`esvaziar()`: cancela o relógio, espera a fila, bloqueia novas gravações, apaga o arquivo, `.bak`, `.v*` e `.corrompido-*`), `src/principal/index.ts` (congelar no primeiro `before-quit`, em `query-session-end`, `session-end` e antes do "Reiniciar" da atualização; ordem: congelar → encerrar terminais)
- Testar: `src/principal/terminais/guardados.test.ts`, `src/principal/dados/armazem.test.ts`, `testes/integracao/terminais/congelamento.test.ts`

**Interfaces:**
- Produz: `EsquemaTerminaisGuardados` (formato 1 de R-19.1, com `looseObject` e `.catch` por campo); `class TerminaisGuardados { constructor(deps: { armazem; supervisor; projetos; agora }); entrada(projetoId): EntradaGuardada | null; atualizar(projetoId): void; esquecer(projetoId): void; congelar(motivo: 'sair' | 'sessao-do-windows' | 'reiniciar'): Promise<void>; congelado(): boolean }` (atualizar só reescreve projeto já restaurado; projeto pendente, verificando ou indisponível mantém a entrada lida; gravação em até 2,5 s); `Armazem.esvaziar(): Promise<void>`.

- [ ] **Passo 1: testes que falham:** `atualizar um projeto não muda a entrada de outro indisponível` (CA-19.11 parte); `uuid inválido no arquivo vira null; número repetido renumera; projeto desconhecido sai` (CA-19.7 parte); `campo desconhecido é preservado` (Review Focus); `congelar grava o estado do instante e ignora mudanças depois` (CA-19.3 parte); `queda do processo de terminais fora do encerramento não limpa sessão nem rodando`; `fechar 1 s depois de abrir mantém todas as abas` (Review Focus, CA-19.13 parte); `esvaziar apaga arquivo, .bak, .v* e .corrompido-* e uma gravação pendente não recria`; `versão mais nova: não restaura, não usa a cópia .v, não apaga` (CA-19.12 parte); `CA-19.10 @tempo: a aba criada está no arquivo em até 2,5 s`.
- [ ] **Passo 2:** → FALHA. **Passo 3:** implementar. **Passo 4:** → PASSA.
- [ ] **Passo 5: commit** `feat(terminais): terminais.json com gravação por projeto e congelamento no encerramento`.

### Tarefa 4: Restauração e retomada

**Arquivos:**
- Modificar: `src/principal/terminais/supervisor.ts` (`restaurar`), `src/principal/terminais/resolver-shell.ts` (`resolverClaude`, mesmas regras de `entradasConfiaveisDoPath`), `src/principal/index.ts` (restaurar quando o projeto fica disponível pela primeira vez; retomada só no projeto ativo, os outros quando ativados; escalonamento)
- Testar: `src/principal/terminais/restaurar.test.ts`, `testes/e2e/continuar/CA-19.1.spec.ts`, `CA-19.2.spec.ts`, `CA-19.3.spec.ts`, `CA-19.5.spec.ts`, `CA-19.11.spec.ts`, `CA-19.13.spec.ts`

**Interfaces:**
- Consome: `TerminaisGuardados` (tarefa 3), `sessaoClaude` (tarefa 2).
- Produz: `Supervisor.restaurar(projetoId, abas: { numero: number; sessaoClaude: string | null; rodando: boolean }[], opcoes: { retomar: boolean; claude: string | null }): TerminalAberto[]` (reserva números e ordem de uma vez; abas acima de 20 ficam de fora; aba com sessão, `retomar` e `claude` resolvido nasce com `['-NoLogo', '-NoExit', '-Command', "& '<claude>' --resume <uuid>"]`, com o uuid revalidado e o caminho com `'` dobrado; sem isso, marca `aRetomar: true`); `Supervisor.retomar(terminalId)` (o botão); `resolverClaude(path, pastasDeProjeto): Promise<string | null>`. Cada uuid retomado uma vez por partida. As abas restauradas não emitem o "terminal novo" que ativa visão e foco.

- [ ] **Passo 1: testes que falham:** `restaurar reserva números e ordem e não passa de 20`; `uuid inválido nunca vira argumento`; `mesmo uuid em dois projetos retoma uma vez` (Review Focus); `claude.cmd na pasta do projeto não é resolvido` (CA-19.7 parte); `projeto ativo indisponível: nada retoma até voltar` (Review Focus); e2e: `CA-19.1`; `CA-19.2 @terminal (inclui o projeto não ativo que retoma ao ser ativado)`; `CA-19.3 @terminal: X, Reiniciar simulado e session-end simulado`; `CA-19.5 @terminal: sem confiança, faixa e botão`; `CA-19.11`; `CA-19.13: recarregar a interface não duplica; matar 1 s depois da partida e reabrir`. Cada e2e com `test.setTimeout(180_000)`.
- [ ] **Passo 2:** → FALHA. **Passo 3:** implementar. **Passo 4:** → PASSA.
- [ ] **Passo 5: commit** `feat(terminais): abas voltam na partida e o Claude retoma`.

### Tarefa 5: Interface: aba ativa, faixas e configuração

**Arquivos:**
- Modificar: `src/compartilhado/canais-terminais.ts` (`AbaDeTerminal` ganha `faixa: 'sessao-a-retomar' | 'rodava' | null`; canais `terminais.ativar`, `terminais.retomar`, `terminais.dispensarFaixa`), `src/interface/terminal/estado-dos-terminais.ts` (aba ativa do principal; abas restauradas não pedem foco), `src/interface/terminal/AbasDeTerminal.tsx` (nome falado), `src/interface/visoes/VisaoTerminal.tsx` (faixas e a faixa do limite de 20), `src/interface/configuracoes/PainelDeConfiguracoes.tsx` ("Continuar de onde parei"), `src/principal/dados/esquemas.ts` (configuração `continuar`), `src/compartilhado/textos.ts`, `docs/produto/canais.md`, `testes/integracao/canais/matriz.test.ts`
- Testar: `testes/e2e/continuar/CA-19.6.spec.ts`, `CA-19.9.spec.ts`, `CA-19.12.spec.ts`, `src/interface/terminal/estado-dos-terminais.test.ts`

- [ ] **Passo 1: testes que falham:** `CA-19.6 @terminal: faixa "Algo estava rodando…", Dispensar e rodar algo tiram`; `CA-19.9: desligado não volta e não sobra arquivo; religar grava na hora`; `CA-19.12: 25 abas → 20 e a faixa "Só as 20 primeiras abas voltaram; 5 não voltaram"; ilegível ou versão mais nova: nenhuma aba e a partida não trava`; `abas restauradas não mudam a visão nem o foco`; `só a faixa da aba visível é anunciada`; axe sem violação com as faixas; matriz dos canais novos.
- [ ] **Passo 2:** → FALHA. **Passo 3:** implementar. **Passo 4:** → PASSA.
- [ ] **Passo 5: commit** `feat(interface): faixas de retomada, aba ativa guardada e opção Continuar de onde parei`.

### Tarefa 6: Regressões, privacidade e verificação

**Arquivos:**
- Modificar: `testes/e2e/projetos/CA-01.4.spec.ts` (shell novo com PID diferente), `testes/criterios.json` (CA-01.4 reescrito; CA-19.x na fatia 20), `docs/produto/planos/00-indice.md` e `estado.json` (fatia 20), `scripts/apoio/criterios.mjs` (fatias até 20)
- Criar: `testes/e2e/continuar/CA-19.8.spec.ts`, `testes/e2e/continuar/CA-19.7.spec.ts`

- [ ] **Passo 1: testes que falham:** `CA-19.7: terminais.json com "x; calc", número repetido e projeto desconhecido: nada roda; claude.cmd canário na raiz não é chamado`; `CA-19.8: canários na saída, linha de comando e título fora de terminais.json e do log; uuid fora do log`.
- [ ] **Passo 2:** → FALHA até o ajuste; **Passo 3:** ajustar CA-01.4 e o manifesto; **Passo 4:** `npm run verificar` inteiro → PASSA.
- [ ] **Passo 5:** auditoria de entrega (`verificacao-entrega.md`), evidência em `docs/produto/auditorias/<data>-entrega-fatia-20.md`; `ESTADO.md` atualizado.
- [ ] **Passo 6: commit** `docs(produto): fatia 20 (Continuar) verificada`.

## Cobertura dos critérios

| Critério | Tarefa | Teste |
|---|---|---|
| CA-19.1, 19.2, 19.3, 19.5, 19.11, 19.13 | 4 (e 3) | `testes/e2e/continuar/*.spec.ts`, `restaurar.test.ts`, `guardados.test.ts` |
| CA-19.4 | 2 | `sessao-da-aba.test.ts` |
| CA-19.6, 19.9, 19.12 | 5 (e 3) | `testes/e2e/continuar/*.spec.ts`, `guardados.test.ts` |
| CA-19.7, 19.8 | 6 (e 3, 4) | `CA-19.7.spec.ts`, `CA-19.8.spec.ts` |
| CA-19.10 | 3 | `guardados.test.ts` |
| CA-01.4 reescrito | 6 | `CA-01.4.spec.ts` |
