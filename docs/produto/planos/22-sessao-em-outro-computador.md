# Mimic — Sessão em outro computador (fatia 22) — Plano de implementação

Versão 1, rascunho. Spec: `docs/produto/rascunhos/spec-f20-f21.md`, seção "F-21" (vai a `spec.md` quando aprovada). Decisões D-321 (Eduardo), D-322 (Claude, vetável) e D-323 (Claude), números provisórios registrados na tarefa 1. Depende da fatia 21 (pasta e conta da sessão, `CofreDeArquivos`, "Sessões fechadas") e de F-17 (conta do perfil, executor único do `gh`).

> **Para quem executa:** SUB-SKILL OBRIGATÓRIA: `superpowers:subagent-driven-development`, com `superpowers:test-driven-development`. Os passos usam caixas (`- [ ]`). Modo rápido (D-312), se ainda vigente: cada tarefa roda só os testes dela, mais `npm run lint && npm run tipos`; a suíte inteira roda na tarefa 7.

**Objetivo:** com a funcionalidade ligada numa conta do GitHub, cada sessão do Claude dos projetos dessa conta fica guardada, cifrada, no repositório privado `<login>/mimic-sessoes`, e noutro computador "Continuar aqui" mostra as divergências do projeto, toma a sessão e a retoma na pasta certa, sem nunca escrever por cima de uma versão que não foi enviada.

**Arquitetura:** tudo no principal, em `src/principal/sessoes-remotas/`, sem `fs` nem rede próprios. A cifra é um módulo puro (`node:crypto`: scrypt e AES-256-GCM). O pacote da sessão é montado por uma lista permitida de caminhos da pasta da conta e enviado por acréscimo. A cópia do repositório vive na pasta de dados e é mexida só pelo executor único (git e `gh`, operações nomeadas, credencial do `gh` da conta do perfil). Uma concessão por sessão, cifrada no repositório, diz qual computador é o dono; tomar é commit e push sem força. "Continuar aqui" é uma sequência explícita: buscar, conferir divergência (git do projeto só leitura), tomar, montar os arquivos na pasta da conta da aba, retomar pela fatia 21.

**Stack:** a do projeto. Nenhuma dependência nova.

**Spec:** `docs/produto/rascunhos/spec-f20-f21.md`, "F-21 — Sessão em outro computador" e "Alterações em regras vigentes (F-21)".

**Fecha:** CA-21.1 a CA-21.22 e o CA-G.1 com a funcionalidade ligada.

## Restrições globais

- Valem as dos planos 01, 03, 18a, 19, 20 e 21. `src/principal/sessoes-remotas/` não importa `fs`, `net`, `http`, `https` nem `child_process`: o disco vem por `src/principal/dados/` (cópia do repositório, `sessoes-substituidas\`) e `src/principal/arquivos/pacote-da-sessao-fs.ts` (leitura e escrita da lista de R-21.6 na pasta da conta); git e `gh` só pelo executor.
- O Mimic nunca chama `gh auth switch` nem `gh auth token`; nunca faz push forçado; nunca roda escrita do git no repositório de um projeto (`pull`, `checkout`, `stash`, `reset`, `commit`).
- Lista permitida, nunca lista negada: só os três caminhos por sessão de R-21.6 saem da pasta do Claude.
- Nada vai em claro ao repositório além do que R-21.21 lista; nada de uuid, login, computador, caminho ou `origin` no log (R-21.22).
- Nada é escrito na pasta do Claude Code sem o clique de R-21.16, R-21.17 ou R-21.18; nada é apagado de lá: o que sai vai antes, cifrado, para `sessoes-substituidas\`.
- A frase nunca é guardada; a chave derivada só pela `Cifra`; sem a `Cifra`, a funcionalidade não ativa.
- Textos da spec, exatos, em `src/compartilhado/textos.ts`.
- Testes nunca tocam `github.com` nem o Claude real: remoto `--bare` local (`MIMIC_TESTE_REMOTO_DE_SESSOES`), substituto do `gh`, substituto do Claude, dois Mimics com pastas de dados e pessoais separadas. Títulos com o ID do critério; `@terminal` e `@tempo` como nos planos 20 e 21; `test.setTimeout` explícito (300 s nos de duas máquinas).
- Commits `tipo(escopo): descrição` em pt-BR, sem coautoria, sem push; identidade da Savant conferida antes do primeiro commit.

## Review Focus

- Energia cai no meio de "Continuar aqui", entre tomar a concessão e montar os arquivos: na partida seguinte a concessão é deste computador, os arquivos não estão (ou estão como temporários) e a sessão aparece com "Trazer do repositório", sem retomar uma conversa pela metade (teste na tarefa 5).
- O `.jsonl` muda enquanto o envio lê (o Claude escreve no meio): o envio vai só até o último fim de linha lido e o resumo do começo confere no próximo envio, sem marcar conflito falso (teste na tarefa 2).
- `origin` do projeto em `git@github.com:Dono/Repo.git` num computador e `https://github.com/dono/repo` no outro: é o mesmo projeto (teste na tarefa 5).
- Relógios diferentes nos dois computadores (um 10 minutos adiantado): a ordem das versões vem do contador e do histórico do git do repositório, nunca da hora local (teste na tarefa 4).
- Duas contas ativadas com o mesmo projeto em workspaces diferentes: a sessão vai só ao repositório da conta do workspace do projeto, nunca aos dois (teste na tarefa 4).

---

### Task 1: Provas de mover uma sessão entre pastas e usuários, apoio de testes e decisões

**Arquivos:**
- Modificar: `testes/programas/claude-substituto.mjs` (busca do Claude: pasta codificada do `cwd`, depois as outras, "No conversation found" com zero ou mais de uma; `--resume <caminho>.jsonl`; `--fork-session` com id novo; uma linha por mensagem no `.jsonl`; `file-history\<uuid>\` com um ponto de volta), `testes/programas/gh-substituto.mjs` (`repo view <dono>/mimic-sessoes --json visibility,isArchived,viewerPermission`, `repo create <dono>/mimic-sessoes --private`, `auth git-credential get` respondendo uma credencial de teste da pasta pedida; registro de `argv` e `GH_CONFIG_DIR`), `testes/apoio/pasta-pessoal.ts`, `testes/apoio/abrir-mimic.ts` (`MIMIC_TESTE_REMOTO_DE_SESSOES`; dois Mimics ao mesmo tempo com pastas separadas), `docs/produto/decisoes.md`, `docs/produto/planos/00-indice.md` (linha `- 22`), `docs/produto/planos/estado.json`, `testes/criterios.json` (CA-21.x na fatia 22, `pendente`)
- Criar: `testes/apoio/duas-maquinas.ts`, `testes/apoio/remoto-de-sessoes.ts`
- Testar: `testes/meta/substituto-claude.test.ts`, `testes/meta/substitutos.test.ts`, `testes/meta/duas-maquinas.test.ts`

**Interfaces:**
- Produz (apoio): `abrirDuasMaquinas(opcoes: { repositorioDoProjeto: string }): Promise<{ a: MimicAberto; b: MimicAberto; raizA: string; raizB: string; remoto: string; fechar(): Promise<void> }>` (projeto clonado em `…\maquina-a\Users\ana\projetos\loja` e `…\maquina-b\Users\bia\trabalho\loja`; mesmo remoto `--bare`); `criarRemotoDeSessoes(): Promise<string>`; `lerRemoto(remoto, frase): Promise<Map<string, Buffer>>` (decifra pelo cabeçalho, para os testes de canário).
- Produz (substituto do `gh`): cenário `sessoes` da pasta: `{ visibilidade?: 'PRIVATE' | 'PUBLIC'; existe?: boolean; arquivado?: boolean; permissao?: 'ADMIN' | 'WRITE' | 'READ' }`.

- [ ] **Passo 0: provas P-21.1 a P-21.8 (spec, "Lacuna declarada"), feitas pelo executor, sem pedir nada ao Eduardo:** uma sessão descartável do Claude Code real ("diga oi e crie o arquivo a.txt") em `%LOCALAPPDATA%\Temp\mimic-provas\f21\maquina-a\Users\ana\proj`, copiada para `…\maquina-b\Users\bia\proj` (mesma conta, pasta codificada do destino); critério escrito antes; anotar só retomou ou não, igual ou diferente, nomes de pasta, códigos de saída e tempos; nunca imprimir id, conteúdo ou login. P-21.6 sem criar repositório (só `git ls-remote` com o auxiliar do `gh` num repositório privado já existente de cada uma das duas contas logadas, D-306), salvo autorização do Eduardo. Apagar a sessão descartável e as pastas no fim. Se a P-21.2 mostrar que o Claude depende dos caminhos absolutos do arquivo, a fatia para e volta ao Eduardo (pergunta 4 do rascunho).
- [ ] **Passo 1: testes que falham:** `o substituto acha a sessão pela pasta codificada do cwd`; `duas cópias do mesmo id: No conversation found`; `--resume <caminho>.jsonl retoma de qualquer pasta`; `--fork-session grava id novo e mantém o original`; `o substituto do gh cria privado e responde visibility da pasta pedida`; `auth git-credential responde pela pasta de GH_CONFIG_DIR`; `abrirDuasMaquinas sobe dois Mimics com pastas e projetos separados no mesmo remoto`.
- [ ] **Passo 2:** `npx vitest run --project meta testes/meta/substituto-claude.test.ts testes/meta/substitutos.test.ts testes/meta/duas-maquinas.test.ts` → FALHA.
- [ ] **Passo 3:** implementar os substitutos e o apoio.
- [ ] **Passo 4:** registrar a D-321 (Eduardo, com a citação), a D-322 (Claude, "o Eduardo pode vetar", com a alternativa em claro), a D-323 (Claude) e, com o número livre seguinte, a decisão de fato das provas (forma de retomar escolhida entre `--resume <uuid>` e `--resume <caminho>.jsonl`, codificação da pasta, regra para caminho acima de 200 caracteres, parâmetros do scrypt medidos); `00-indice.md` e `estado.json` com a fatia 22. CA-21.1 passa pelo meta.
- [ ] **Passo 5:** → PASSA; `npm run lint && npm run tipos`.
- [ ] **Passo 6: commit** `test(sessoes): provas de mover a sessão, substitutos e duas máquinas; D-321 a D-323`.

### Task 2: Cifra e pacote da sessão

**Arquivos:**
- Criar: `src/principal/sessoes-remotas/cifra-da-frase.ts`, `src/principal/sessoes-remotas/pacote.ts`, `src/principal/arquivos/pacote-da-sessao-fs.ts`
- Testar: `src/principal/sessoes-remotas/cifra-da-frase.test.ts`, `src/principal/sessoes-remotas/pacote.test.ts`, `src/principal/arquivos/pacote-da-sessao-fs.test.ts`

**Interfaces:**
- Produz: `derivarChave(frase: string, cabecalho: Cabecalho): Promise<Buffer>` (scrypt com `{ N: 131072, r: 8, p: 1, maxmem: 256 MiB }` ou os da decisão de fato da tarefa 1; 32 bytes); `criarCabecalho(frase: string): Promise<{ cabecalho: Cabecalho; chave: Buffer }>` com `Cabecalho = { formato: 1; algoritmo: 'scrypt+aes-256-gcm'; N: number; r: number; p: number; sal: string (base64, 16 bytes); verificador: string }`; `conferirFrase(frase, cabecalho): Promise<Buffer | 'nao-confere'>`; `cifrar(chave: Buffer, caminhoNoRepositorio: string, dados: Buffer): Buffer` (nonce de 12 bytes aleatório + texto cifrado + etiqueta; dado autenticado = `caminho` e `formato`); `decifrar(chave, caminho, bytes): Buffer | 'invalido'`; `nomeNoRepositorio(chave: Buffer, idDaSessao: string): string` (HMAC-SHA-256 com a subchave `HKDF(chave, 'nomes')`, 32 caracteres hexadecimais).
- Produz: `type RegistroDaSessao = { origin: string; projeto: string; pasta: string; nome: string | null; branch: string | null; commit: string | null; aFrente: number; atras: number; alterados: string[]; computador: { id: string; nome: string }; enviadoEm: string; versao: number }` (`alterados` até 200, cada um relativo e até 1024 caracteres); `planejarEnvio(anterior: EstadoEnviado | null, atual: ArquivosDaSessao): PlanoDeEnvio` (acréscimo: só os bytes depois do último enviado, até o último `\n`, se o SHA-256 do começo confere; senão inteiro; partes de até 95 MiB; pastas por arquivo novo ou mudado; `file-history` acima de 64 MiB fora com a marca; pacote acima de 256 MiB devolve `{ recusado: 'limite' }`); `lerArquivosDaSessao(pastaDaConta, pastaCodificada, id): Promise<ArquivosDaSessao>` (só os três caminhos de R-21.6; não segue junção nem link; até 256 MiB); `montarArquivosDaSessao(pastaDaConta, pastaCodificada, id, arquivos): Promise<'montado' | 'disco-cheio' | 'falha'>` (temporário e renomeação; temporários apagados na falha).

- [ ] **Passo 1: testes que falham:** `a frase certa decifra; a errada dá nao-confere`; `frase de 11 caracteres é recusada` (CA-21.4); `1 byte trocado dá invalido` (CA-21.5); `trocar o caminho autenticado dá invalido`; `o nome no repositório não contém o id e muda com a chave` (CA-21.5); `o acréscimo manda só os bytes novos até o último fim de linha`; `arquivo mudando durante a leitura não vira conflito falso` (Review Focus); `começo diferente manda inteiro`; `120 MiB em partes de até 95 MiB; 300 MiB recusado; file-history de 70 MiB fora` (CA-21.7); `lerArquivosDaSessao não lê .credentials.json, .claude.json, settings, sessions, .key, history.jsonl, todos, tasks, memory nem link para fora` (CA-21.6, parte local); `montar com disco cheio não deixa temporário`.
- [ ] **Passo 2:** `npx vitest run --project unitario src/principal/sessoes-remotas src/principal/arquivos/pacote-da-sessao-fs.test.ts` → FALHA.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** → PASSA.
- [ ] **Passo 5: commit** `feat(sessoes): cifra por frase e pacote da sessão por lista permitida`.

### Task 3: Repositório de sessões: executor, ativação e frase

**Arquivos:**
- Modificar: `src/principal/github/executor-do-gh.ts` (operações `repo-de-sessoes`, `criar-repo-de-sessoes`; login validado pela expressão `LOGIN`), `src/principal/git/executor.ts` (operações `clonar-sessoes`, `buscar-sessoes`, `enviar-sessoes`, com a pasta da cópia, o endereço montado, `-c credential.helper=` e o auxiliar do `gh`, `GH_CONFIG_DIR` da conta, `core.hooksPath` vazio, só `https`, autor fixo; nunca `--force`), `src/principal/dados/esquemas.ts` (`EsquemaSessoesRemotas`: contas ativadas por `contaChave`, `maquinaId`), `src/principal/dados/dados-do-mimic.ts`, `src/principal/index.ts`, `src/compartilhado/canais-sessoes.ts` (novo: `sessoes.estado`, `sessoes.ativar`, `sessoes.criarRepositorio`, `sessoes.criarFrase`, `sessoes.digitarFrase`, `sessoes.desativar`), `src/interface/configuracoes/PainelDeConfiguracoes.tsx` (seção "Sessão em outro computador"), `src/compartilhado/textos.ts`, `docs/produto/canais.md`, `testes/integracao/canais/matriz.test.ts`
- Criar: `src/principal/sessoes-remotas/repositorio.ts`, `src/principal/dados/chaves-das-sessoes.ts`
- Testar: `src/principal/github/executor-do-gh.test.ts`, `src/principal/sessoes-remotas/repositorio.test.ts`, `testes/integracao/sessoes/executor-de-sessoes.test.ts`, `testes/e2e/sessoes/CA-21.2.spec.ts`, `CA-21.3.spec.ts`, `CA-21.4.spec.ts`, `CA-21.19.spec.ts`

**Interfaces:**
- Consome: `criarCabecalho`, `conferirFrase` (tarefa 2); `Cifra`.
- Produz: `class RepositorioDeSessoes { constructor(deps: { gh; git; chaves: ChavesDasSessoes; dados; agora }); estado(contaChave): EstadoDaConta; ativar(conta): Promise<'pedir-criar' | 'pedir-frase-nova' | 'pedir-frase' | RecusaDoRepositorio>; criar(conta): Promise<'criado' | RecusaDoRepositorio>; criarFrase(conta, frase): Promise<'ativado' | 'curta'>; digitarFrase(conta, frase): Promise<'ativado' | 'nao-confere'>; conferirVisibilidade(conta): Promise<'ok' | RecusaDoRepositorio> (no máximo uma consulta a cada 10 min); desativar(conta): Promise<void>; buscar(conta): Promise<'ok' | 'sem-rede' | RecusaDoRepositorio>; enviar(conta, mensagem: string): Promise<'enviado' | 'recusado-nao-avanco' | 'sem-rede' | RecusaDoRepositorio> }` com `RecusaDoRepositorio = 'publico' | 'alheio' | 'arquivado' | 'sem-permissao' | 'sem-gh' | 'sem-login'`; `ChavesDasSessoes` guarda a chave por `contaChave` pela `Cifra` (`indisponivel` sem ela) e a `maquinaId`.

- [ ] **Passo 1: testes que falham:** `ativar sem repositório pede criar e Cancelar não chama repo create` (CA-21.2); `Criar chama repo create --private uma vez, pela pasta da conta`; `repositório público ou sem cabeçalho recusa e não envia` (CA-21.2); `repositório que vira público para o envio seguinte` (CA-21.3, com o relógio de 10 min); `segundo computador: frase errada não confere; a certa ativa; reabrir não pede` (CA-21.4); `sem Cifra não ativa` (CA-21.4); `todo git e gh com a pasta da conta, o auxiliar do gh e sem outro auxiliar; sem auth switch, auth token nem --force` (CA-21.10); `gancho pre-push na cópia não roda` (CA-21.10); `desativar apaga a chave e a cópia e não chama nada de apagar no gh` (CA-21.19); matriz dos canais; e2e `CA-21.2`, `CA-21.3`, `CA-21.4`, `CA-21.19`.
- [ ] **Passo 2:** → FALHA. **Passo 3:** implementar (textos de R-21.1 a R-21.3 e R-21.19). **Passo 4:** → PASSA.
- [ ] **Passo 5: commit** `feat(sessoes): repositório privado por conta, ativação e frase`.

### Task 4: Concessão e envio

**Arquivos:**
- Criar: `src/principal/sessoes-remotas/concessoes.ts`, `src/principal/sessoes-remotas/agenda-de-envio.ts`
- Modificar: `src/principal/terminais/sessoes-das-abas.ts` (avisa mudança de data e tamanho da conversa e a saída do dono), `src/principal/terminais/restaurar.ts` e `src/principal/terminais/supervisor.ts` (retomada automática consulta a concessão com prazo de 3 s; faixas `continuou-noutro` e `assumida-noutro`), `src/principal/index.ts` (envio ao fechar com prazo de 10 s; nada no `session-end`; pendentes na partida), `src/compartilhado/terminais/aba.ts` (dica "Guardada no repositório às HH:MM" e "Envio pendente"), `src/interface/terminal/VisaoTerminal.tsx`, `src/compartilhado/textos.ts`
- Testar: `src/principal/sessoes-remotas/concessoes.test.ts`, `src/principal/sessoes-remotas/agenda-de-envio.test.ts`, `testes/e2e/sessoes/CA-21.8.spec.ts`, `CA-21.9.spec.ts`, `CA-21.12.spec.ts`, `CA-21.13.spec.ts`, `CA-21.17.spec.ts`

**Interfaces:**
- Consome: `RepositorioDeSessoes` (tarefa 3), `planejarEnvio`, `cifrar` (tarefa 2), `SessaoGuardada` (plano 21).
- Produz: `type Concessao = { computador: { id: string; nome: string }; desde: string; versao: number }`; `class Concessoes { de(conta, idDaSessao): Promise<Concessao | null | 'sem-rede'>; tomar(conta, idDaSessao, versaoVista: number): Promise<'tomada' | { outro: Concessao } | 'sem-rede'>; minha(conta, idDaSessao): boolean }` (tomar = commit e push; push recusado → buscar e devolver o outro; a ordem é a `versao` e o histórico do repositório, nunca a hora); `class AgendaDeEnvio { mudou(idDaSessao): void; donoSaiu(idDaSessao): void; aoFechar(prazoMs: number): Promise<void>; pendentes(): string[]; tique(): Promise<void> }` (2 min depois da última mudança, no máximo um a cada 5 min por sessão; a sessão vai só ao repositório da conta do workspace do projeto); `consultarAntesDeRetomar(sessao): Promise<'retomar' | 'retomar-nao-conferida' | { continuouNoutro: Concessao }>`.

- [ ] **Passo 1: testes que falham:** `10 mudanças em 2 min dão um envio 2 min depois da última; 20 min contínuos dão no máximo 4` (CA-21.8 @tempo); `o segundo envio tem só a parte nova` (CA-21.8); `sem rede fica pendente e sai no ciclo seguinte; matar com pendente envia na partida` (CA-21.9); `session-end não espera a rede`; `ao fechar, prazo de 10 s`; `B toma e A vê assumida em até 5 min; o Claude de A não é encerrado` (CA-21.12); `A reaberto não retoma sozinho e mostra continuou no B` (CA-21.12); `tomadas quase juntas: um push recusado, o perdedor vê o outro; nunca --force` (CA-21.13); `relógio de A 10 min adiantado não muda quem é mais novo` (Review Focus); `duas contas ativadas com o mesmo projeto: envia só à do workspace` (Review Focus); `partida sem rede com concessão alheia: retoma a local marcada não conferida` (CA-21.17); e2e `CA-21.8`, `CA-21.9`, `CA-21.12`, `CA-21.13`, `CA-21.17` com `abrirDuasMaquinas`.
- [ ] **Passo 2:** → FALHA. **Passo 3:** implementar (textos de R-21.11 a R-21.13). **Passo 4:** → PASSA.
- [ ] **Passo 5: commit** `feat(sessoes): um computador dono por sessão e envio por acréscimo`.

### Task 5: "Continuar aqui": divergência, pasta e montagem

**Arquivos:**
- Criar: `src/principal/sessoes-remotas/continuar-aqui.ts`, `src/principal/sessoes-remotas/divergencia.ts`, `src/principal/sessoes-remotas/origin-canonico.ts`
- Modificar: `src/principal/git/leitor.ts` (branch, HEAD, à frente e atrás, `status --porcelain` até 200, `cat-file -e <commit>`, só leitura), `src/principal/terminais/supervisor.ts` (aba com a retomada na pasta e na conta deste computador, pela forma da decisão de fato), `src/compartilhado/canais-sessoes.ts` (`sessoes.listarDoProjeto`, `sessoes.divergencia`, `sessoes.continuarAqui`, `sessoes.trazer`, `sessoes.remover`), `src/interface/terminal/AbasDeTerminal.tsx` (menu do "+"), `src/interface/sessoes/DialogoContinuarAqui.tsx` (novo), `src/interface/projetos/SeletorDeProjetos.tsx` (indicador "sessão em outro computador"), `src/compartilhado/textos.ts`, `docs/produto/canais.md`, `testes/integracao/canais/matriz.test.ts`
- Testar: `src/principal/sessoes-remotas/divergencia.test.ts`, `src/principal/sessoes-remotas/origin-canonico.test.ts`, `src/principal/sessoes-remotas/continuar-aqui.test.ts`, `testes/e2e/sessoes/CA-21.11.spec.ts`, `CA-21.16.spec.ts`, `CA-21.18.spec.ts`, `CA-21.20.spec.ts`

**Interfaces:**
- Consome: `Concessoes`, `RepositorioDeSessoes`, `decifrar`, `montarArquivosDaSessao`, `pastaDePartida` e `contaDaAba` (plano 21).
- Produz: `originCanonico(url: string): string | null` (`https://github.com/<d>/<r>(.git)?` e `git@github.com:<d>/<r>(.git)?` → `d/r` em minúsculas; outro host → `null`); `type Divergencia = { branch?: [string | null, string | null]; commit?: { la: string; aqui: string | null; existeAqui: boolean }; aFrenteLa?: number; alteradosLa?: string[]; alteradosAqui?: number; igual: boolean }`; `calcularDivergencia(registro: RegistroDaSessao, local: EstadoDoGit): Divergencia`; `class ContinuarAqui { listar(projetoId): Promise<SessaoRemota[]>; divergencia(projetoId, idNoRepositorio): Promise<Divergencia>; continuar(projetoId, idNoRepositorio): Promise<'retomada' | { outro: Concessao } | 'disco-cheio' | 'projeto-nao-aberto' | 'conflito'>; trazer(projetoId, idNoRepositorio): Promise<…mesmo…>; remover(conta, idNoRepositorio): Promise<void> }` (sequência de R-21.16; a escrita na pasta do Claude só no passo 4; queda entre o passo 3 e o 4 deixa a sessão em "Trazer do repositório").

- [ ] **Passo 1: testes que falham:** `origin ssh e https com caixa diferente dão o mesmo projeto` (Review Focus); `outro host não casa`; `divergência com branch, commit inexistente aqui, 2 à frente lá, 3 alterados lá e 1 aqui dá as cinco linhas; iguais dá igual` (CA-21.16); `nenhum comando de escrita do git roda no projeto` (CA-21.16, registro do git de teste); `continuar monta em projects\<pasta codificada de B>, abre na subpasta e retoma o mesmo uuid com as linhas de A e o file-history` (CA-21.11); `subpasta ausente em B retoma da raiz com a linha`; `queda entre tomar e montar deixa Trazer do repositório e não retoma pela metade` (Review Focus); `Claude apagou a conversa em A; Trazer do repositório monta e retoma` (CA-21.18); `Remover do repositório tira da árvore e mantém a local` (CA-21.20); e2e `CA-21.11`, `CA-21.16`, `CA-21.18`, `CA-21.20` com `abrirDuasMaquinas`.
- [ ] **Passo 2:** → FALHA. **Passo 3:** implementar (textos de R-21.14 a R-21.16 e R-21.20). **Passo 4:** → PASSA.
- [ ] **Passo 5: commit** `feat(sessoes): Continuar aqui com divergência e a pasta do outro computador`.

### Task 6: Conflito: nada escrito por cima

**Arquivos:**
- Criar: `src/principal/sessoes-remotas/conflitos.ts`, `src/principal/dados/sessoes-substituidas.ts`
- Modificar: `src/principal/sessoes-remotas/continuar-aqui.ts` (passo 4 chama `conflitos.antesDeMontar`), `src/principal/sessoes-remotas/agenda-de-envio.ts` (envio depois de concessão perdida vai a `conflitos\`), `src/principal/terminais/supervisor.ts` ("Abrir a versão deste computador" com `--fork-session`), `src/compartilhado/canais-sessoes.ts` (`sessoes.abrirVersaoLocal`), `src/interface/terminal/VisaoTerminal.tsx`, `src/compartilhado/textos.ts`, `docs/produto/canais.md`, `testes/integracao/canais/matriz.test.ts`
- Testar: `src/principal/sessoes-remotas/conflitos.test.ts`, `src/principal/dados/sessoes-substituidas.test.ts`, `testes/e2e/sessoes/CA-21.14.spec.ts`, `CA-21.15.spec.ts`

**Interfaces:**
- Consome: `CofreDeArquivos` (plano 21), `cifrar`, `RepositorioDeSessoes.enviar`.
- Produz: `classificarLocal(local: Buffer | null, chegou: Buffer): 'ausente' | 'igual' | 'comeco' | 'divergente'` (por SHA-256 do começo); `class Conflitos { antesDeMontar(conta, sessao, local: ArquivosDaSessao | null, outrasCopias: string[]): Promise<'seguir' | 'conflito'>; versaoLocal(idDaSessao): Promise<string | null> }` (`comeco` → cópia em `sessoes-substituidas\` por 30 dias e segue; `divergente` → cópia cifrada local, envio a `conflitos\<hmac>\<computador>-<data>.bin` e `conflito`; outras cópias do mesmo id noutra pasta de projeto → movidas cifradas para `sessoes-substituidas\` antes de montar); `class SessoesSubstituidas { guardar(id, arquivos): Promise<string>; caminhoParaRetomar(id): Promise<string | null>; limpar(agora): Promise<void> }` (30 dias; a versão divergente não expira).

- [ ] **Passo 1: testes que falham:** `começo da que chegou: substitui depois de guardar a cópia`; `divergente: nada apagado, cópia local cifrada, envio a conflitos e aviso` (CA-21.14); `Abrir a versão deste computador retoma com --fork-session numa aba nova com as mensagens de A` (CA-21.14); `cópia antiga noutra pasta de projeto sai para substituidas e o substituto retoma` (CA-21.15); `a cópia de 30 dias sai; a divergente fica`; e2e `CA-21.14`, `CA-21.15` com `abrirDuasMaquinas`.
- [ ] **Passo 2:** → FALHA. **Passo 3:** implementar (texto de R-21.17). **Passo 4:** → PASSA.
- [ ] **Passo 5: commit** `feat(sessoes): conflito guarda as duas versões e abre a local como sessão separada`.

### Task 7: Privacidade, rede, regressões, verificação e auditoria

**Arquivos:**
- Criar: `testes/e2e/sessoes/CA-21.6.spec.ts`, `CA-21.21.spec.ts`, `CA-21.22.spec.ts`, `testes/e2e/sessoes/CA-21.5.spec.ts`, `testes/e2e/sessoes/CA-21.7.spec.ts`, `testes/e2e/sessoes/CA-21.10.spec.ts`, `docs/produto/auditorias/<data>-entrega-fatia-22.md`
- Modificar: `testes/e2e/gerais/CA-G.1.spec.ts` (com a funcionalidade ligada no remoto de teste), `testes/criterios.json`, `docs/produto/spec.md` (seções aprovadas e alterações), `docs/produto/ESTADO.md`

- [ ] **Passo 1: testes que falham:** `CA-21.6` (canários nos arquivos proibidos, no texto da tela, no comando e no token do ClickUp nunca no repositório nem decifrados; os da conversa, da pasta da sessão e do `file-history` só decifrados, por `lerRemoto`); `CA-21.5` e `CA-21.7` ponta a ponta; `CA-21.10` ponta a ponta (registro do executor); `CA-21.21` (log das duas máquinas sem uuid, login, computador, caminho, `origin` nem canário); `CA-21.22` (CA-G.1 zero com a funcionalidade ligada).
- [ ] **Passo 2:** → FALHA onde faltar cobertura. **Passo 3:** ajustar; levar à spec as seções aprovadas pelo Eduardo (sem aprovação, a tarefa para aqui).
- [ ] **Passo 4:** `npm run verificar` inteiro → PASSA, sem repetição automática em falha.
- [ ] **Passo 5:** auditoria de entrega (`verificacao-entrega.md`), com o teste do teste: quebrar de propósito a lista permitida (deixar passar `.credentials.json`), a autenticação do AES-GCM, a recusa de push forçado e a guarda da versão divergente, registrando o vermelho de cada um. Declarar como lacuna a conferência entre dois computadores de verdade e com o `github.com` real (uso do Eduardo).
- [ ] **Passo 6: commit** `docs(produto): fatia 22 (Sessão em outro computador) verificada`.

## Cobertura dos critérios

| Critério | Tarefa | Teste |
|---|---|---|
| CA-21.1 | 1 | `testes/meta/cobertura-criterios.test.ts` (decisão de fatos antes do primeiro `feat`) |
| CA-21.2, 21.3, 21.4, 21.19 | 3 | `repositorio.test.ts`, `testes/e2e/sessoes/CA-21.2.spec.ts`, `CA-21.3.spec.ts`, `CA-21.4.spec.ts`, `CA-21.19.spec.ts` |
| CA-21.5, 21.7 | 2 e 7 | `cifra-da-frase.test.ts`, `pacote.test.ts`, `CA-21.5.spec.ts`, `CA-21.7.spec.ts` |
| CA-21.6 | 2 e 7 | `pacote-da-sessao-fs.test.ts`, `CA-21.6.spec.ts` |
| CA-21.8, 21.9, 21.12, 21.13, 21.17 | 4 | `concessoes.test.ts`, `agenda-de-envio.test.ts`, `testes/e2e/sessoes/CA-21.8.spec.ts`, `CA-21.9.spec.ts`, `CA-21.12.spec.ts`, `CA-21.13.spec.ts`, `CA-21.17.spec.ts` |
| CA-21.10 | 3 e 7 | `testes/integracao/sessoes/executor-de-sessoes.test.ts`, `CA-21.10.spec.ts` |
| CA-21.11, 21.16, 21.18, 21.20 | 5 | `divergencia.test.ts`, `continuar-aqui.test.ts`, `testes/e2e/sessoes/CA-21.11.spec.ts`, `CA-21.16.spec.ts`, `CA-21.18.spec.ts`, `CA-21.20.spec.ts` |
| CA-21.14, 21.15 | 6 | `conflitos.test.ts`, `testes/e2e/sessoes/CA-21.14.spec.ts`, `CA-21.15.spec.ts` |
| CA-21.21, 21.22 | 7 | `CA-21.21.spec.ts`, `CA-21.22.spec.ts`, `CA-G.1.spec.ts` |

Exigências do pedido → regra → critério: um computador dono por vez → R-21.10, R-21.13, R-21.16 → CA-21.12, CA-21.13; divergência → R-21.15 → CA-21.16; pastas de usuário diferentes → R-21.16, P-21.1, P-21.2 → CA-21.11; `file-history` → R-21.6 → CA-21.11; `cleanupPeriodDays` → R-21.18 (e R-20.13) → CA-21.18; executor único com a conta do perfil → R-21.5 → CA-21.10; os dois mudaram a mesma sessão → R-21.17 → CA-21.14, CA-21.15; cifra → R-21.3, R-21.4 → CA-21.4, CA-21.5; o que nunca vai → R-21.7 → CA-21.6; limites → R-21.8 → CA-21.7.
