# Mimic — Fundação e provas técnicas — Plano de implementação

> **Para quem executa:** SUB-SKILL OBRIGATÓRIA: `superpowers:subagent-driven-development`, com `superpowers:test-driven-development`. Os passos usam caixas (`- [ ]`).

**Objetivo:** deixar de pé o esqueleto do Mimic (três processos, janela segura, contrato entre processos, dados, log, verificação única) e provar nesta máquina o que a spec exige provar antes das telas.

**Arquitetura:** Electron com processo principal, um processo utilitário para terminais e a interface isolada em React, servida por esquema próprio. Regras de negócio em serviços do principal; a interface só chama canais de um inventário fechado. Cada prova técnica tem critério de aprovação escrito na tarefa e o resultado vai para `docs/produto/decisoes.md`.

**Stack:** Electron 45.3.0, electron-vite 6.0.0, React 19, TypeScript, zod, CodeMirror 6 (só nos planos seguintes), @xterm/xterm, node-pty 1.1.0, @parcel/watcher 2.6.0, Vitest 5.1.0, @playwright/test 1.65.0, ESLint. Node 24.22.x, npm com `package-lock.json`.

**Spec:** `docs/produto/spec.md` (v3.4). Decisões: `docs/produto/decisoes.md` (D-044 a D-055, D-072, D-085, D-087, D-091, D-092).

## Restrições globais

- Versões exatas no `package.json` (sem `^` nem `~`); `npm ci`; nada é compilado na máquina: a verificação falha se o node-gyp for acionado (D-044).
- Smart App Control fica ligado. Nenhuma tarefa propõe desligá-lo.
- Janela: `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`, sem `webviewTag`; interface servida por `app://`, nunca `file://`; política de conteúdo sem script inline e sem destino de rede; navegação, novas janelas e permissões negadas (D-051).
- A interface nunca envia caminho absoluto: `projetoId` + `pastaId` + caminho relativo (D-050).
- Pasta de dados: `%APPDATA%\Mimic` (uso diário), `%APPDATA%\Mimic-dev` (desenvolvimento), temporária por teste, definida pela variável `MIMIC_PASTA_DADOS` lida antes da trava de instância. Nenhum teste toca a de uso diário.
- Log em `<dados>\logs\mimic.log`, JSON por linha, 5 MB × 3; nunca conteúdo de arquivo, terminal, área de transferência nem variáveis de ambiente.
- Texto de interface em pt-BR. Commits `tipo(escopo): descrição`, sem coautoria. Sem push.
- Janela mínima 800 × 500. Barra de projetos com 54 px.

## Foco de revisão

1. Caminho com caixa diferente, nome curto ou junção apontando para a mesma pasta: tem de dar a mesma chave. Teste na tarefa 4.
2. Arquivo de dados truncado no meio de uma gravação: o Mimic abre com a cópia boa. Teste na tarefa 5.
3. Segunda instância aberta com argumentos de depuração: nada abre. Teste na tarefa 5.
4. Processo neto (`npm` → `cmd` → `node`) depois de fechar o terminal: não pode sobrar. Teste na tarefa 7.
5. Escrever num terminal cujo shell acabou de sair: não derruba o processo de terminais. Teste na tarefa 7.

---

### Tarefa 1: Esqueleto, verificação única e janela "Mimic"

**Arquivos:**
- Criar: `package.json`, `package-lock.json`, `.nvmrc`, `.gitignore`, `.gitattributes`, `.editorconfig`, `tsconfig.json`, `electron.vite.config.ts`, `eslint.config.js`, `vitest.config.ts`, `playwright.config.ts`, `README.md`
- Criar: `src/principal/index.ts`, `src/preload/index.ts`, `src/interface/index.html`, `src/interface/main.tsx`, `src/interface/App.tsx`
- Criar: `scripts/checar-ambiente.mjs`, `scripts/preparar.mjs`, `.githooks/pre-commit`
- Testes: `src/principal/versao.test.ts`, `testes/e2e/fundacao/abre-janela.spec.ts`, `testes/apoio/abrir-mimic.ts`

**Interfaces:**
- Produz: `npm run dev`, `npm run build`, `npm run verificar` (lint, tipos, unitário, integração, build, ponta a ponta, `npm audit --audit-level=high`), `npm run preparar` (`npm ci` + `node node_modules/electron/install.js` + `git config core.hooksPath .githooks`).
- Produz: `abrirMimic(opcoes?: { pastaDados?: string; env?: Record<string,string> }): Promise<{ app: ElectronApplication; janela: Page; pastaDados: string; fechar(): Promise<void> }>` em `testes/apoio/abrir-mimic.ts`, que abre o build de produção desempacotado com pasta de dados temporária.

- [ ] **Passo 1:** escrever `testes/e2e/fundacao/abre-janela.spec.ts`: abre o Mimic e afirma `await janela.title()` igual a `"Mimic"` e `document.documentElement.lang === "pt-BR"`.
- [ ] **Passo 2:** rodar `npx playwright test testes/e2e/fundacao/abre-janela.spec.ts`. Esperado: falha (não há build).
- [ ] **Passo 3:** criar os arquivos de configuração com as versões exatas da seção Stack; `.gitattributes` com `* text=auto eol=lf` e `testes/dados/** -text`; `scripts/checar-ambiente.mjs` confere Node 24.22.x, npm 11, git e `pwsh` 7 no PATH e sai com código 1 e mensagem em pt-BR se faltar algo; `.githooks/pre-commit` roda lint, tipos e unitários.
- [ ] **Passo 4:** implementar o mínimo: principal cria uma janela 1280 × 800 (mínimo 800 × 500) com título "Mimic"; interface mostra "Mimic".
- [ ] **Passo 5:** rodar `npm run verificar`. Esperado: tudo verde; a saída não contém `node-gyp`.
- [ ] **Passo 6:** commit `chore(fundacao): esqueleto, verificação única e janela`.

### Tarefa 2: Janela segura, esquema `app://` e bloqueios

**Arquivos:**
- Criar: `src/principal/janela/criar-janela.ts`, `src/principal/janela/protocolo-app.ts`, `src/principal/janela/bloqueios.ts`
- Testes: `testes/e2e/gerais/CA-G.6.spec.ts`, `testes/e2e/gerais/CA-G.7.spec.ts`, `src/principal/janela/protocolo-app.test.ts`

**Interfaces:**
- Produz: `criarJanela(): BrowserWindow`; `registrarProtocoloApp(raizDoBundle: string): void`; `aplicarBloqueios(conteudo: WebContents): void` (chamado em `app.on('web-contents-created')`).
- Produz: `resolverCaminhoDoBundle(raiz: string, url: string): string | null` (devolve `null` para qualquer caminho fora da raiz).

- [ ] **Passo 1:** `protocolo-app.test.ts`: `resolverCaminhoDoBundle(raiz, 'app://bundle/index.html')` devolve o arquivo; com `..%2f..%2fsegredo`, `%5c..%5c`, caminho absoluto e UNC devolve `null`.
- [ ] **Passo 2:** `CA-G.6.spec.ts`: lê `webContents.getLastWebPreferences()` de cada janela e afirma os quatro valores das Restrições globais; na página, `typeof window.require`, `typeof window.process` e `typeof window.ipcRenderer` são `"undefined"`; a política de conteúdo efetiva não contém `unsafe-inline`, `unsafe-eval` nem destino em `connect-src`.
- [ ] **Passo 3:** `CA-G.7.spec.ts`: `window.open('https://exemplo.com')` devolve `null`; `location.href = 'https://exemplo.com'` não muda `janela.url()`; soltar um arquivo `.html` na janela não navega; um pedido de permissão (`navigator.geolocation`) é negado.
- [ ] **Passo 4:** rodar os três. Esperado: falham.
- [ ] **Passo 5:** implementar. Política de conteúdo por cabeçalho no esquema `app://`: `default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'`. Sem menu padrão no build de produção.
- [ ] **Passo 6:** rodar. Esperado: passam. Commit `feat(janela): isolamento, protocolo app e bloqueios`.

### Tarefa 3: Contrato entre processos, erros e teste de inventário

**Arquivos:**
- Criar: `src/compartilhado/canais.ts`, `src/compartilhado/erros.ts`, `src/principal/canais/registrar.ts`, `src/preload/ponte.ts`, `docs/produto/canais.md`
- Testes: `src/principal/canais/registrar.test.ts`, `testes/meta/inventario-canais.test.ts`, `testes/integracao/canais/matriz.test.ts`

**Interfaces:**
- Produz: `type CodigoErro = 'ACESSO_NEGADO' | 'NAO_ENCONTRADO' | 'EM_USO' | 'DISCO_CHEIO' | 'CAMINHO_LONGO' | 'UNIDADE_INDISPONIVEL' | 'FORA_DO_PROJETO' | 'TEMPO_ESGOTADO' | 'CONFLITO_DISCO' | 'ENTRADA_INVALIDA' | 'INESPERADO'`; `type Resultado<T> = { ok: true; valor: T } | { ok: false; erro: { codigo: CodigoErro; mensagem: string } }`; `mensagemDe(codigo: CodigoErro): string` com os textos em pt-BR da lista de motivos da spec.
- Produz: `definirCanal<E, S>(nome: string, entrada: z.ZodType<E>, saida: z.ZodType<S>): Canal<E, S>`; `registrarCanal<E, S>(canal: Canal<E, S>, tratar: (entrada: E) => Promise<Resultado<S>>): void`; na interface, `window.mimic.chamar(nome, entrada): Promise<Resultado<S>>`.
- Produz: canal inicial `app.versao` (entrada `{}`, saída `{ versao: string }`).

- [ ] **Passo 1:** `registrar.test.ts`: entrada com campo desconhecido devolve `ENTRADA_INVALIDA` e a mensagem não contém o valor enviado; entrada acima de 1 MiB devolve `ENTRADA_INVALIDA`; remetente que não é o quadro principal de `app://` é recusado; exceção no tratador vira `INESPERADO` sem a mensagem original.
- [ ] **Passo 2:** `inventario-canais.test.ts`: a lista de canais registrados em tempo de execução é igual à lista de `docs/produto/canais.md`, e cada canal tem um bloco em `matriz.test.ts`.
- [ ] **Passo 3:** rodar. Esperado: falham.
- [ ] **Passo 4:** implementar; esquemas com `.strict()`.
- [ ] **Passo 5:** rodar. Esperado: passam. Commit `feat(canais): contrato, erros e inventário`.

### Tarefa 4: Caminhos — chave canônica e confinamento

**Arquivos:**
- Criar: `src/principal/caminhos/canonico.ts`, `src/principal/caminhos/confinar.ts`
- Testes: `src/principal/caminhos/canonico.test.ts`, `testes/integracao/caminhos/confinar.test.ts`

**Interfaces:**
- Produz: `chaveCanonica(caminho: string): Promise<string>` (caminho real resolvido, em minúsculas, sem barra final); `normalizarParaExibicao(caminho: string): string`; `validarRelativo(relativo: string): Resultado<string>`; `resolverNoProjeto(raizReal: string, relativo: string): Promise<Resultado<string>>` (devolve o caminho real, conferido componente a componente contra `raizReal`; para arquivo que não existe, confere a pasta-mãe).

- [ ] **Passo 1:** `canonico.test.ts` (tabela, em pasta temporária): caixa diferente, barra normal e invertida, barra final, `a\..\a`, nome curto 8.3 e junção para a mesma pasta dão a mesma chave; duas pastas irmãs `proj` e `proj-outro` dão chaves diferentes.
- [ ] **Passo 2:** `confinar.test.ts`: `validarRelativo` recusa com `FORA_DO_PROJETO` ou `ENTRADA_INVALIDA`: `..\x`, `C:\x`, `\\servidor\x`, `\\?\C:\x`, `a:fluxo`, `CON`, `aux.ts`, `nome.` e `nome ` e caractere de controle. `resolverNoProjeto`: junção para dentro resolve; junção para fora devolve `FORA_DO_PROJETO`; pasta intermediária trocada por junção para fora entre duas chamadas é recusada na segunda.
- [ ] **Passo 3:** rodar. Esperado: falham. Implementar. Rodar. Esperado: passam.
- [ ] **Passo 4:** commit `feat(caminhos): chave canônica e confinamento`.

### Tarefa 5: Dados do Mimic, pasta por ambiente e instância única

**Arquivos:**
- Criar: `src/principal/dados/armazem.ts`, `src/principal/dados/esquemas.ts`, `src/principal/dados/migracoes.ts`, `src/principal/dados/pasta-dados.ts`, `src/principal/instancia-unica.ts`
- Testes: `src/principal/dados/armazem.test.ts`, `src/principal/dados/migracoes.test.ts`, `testes/e2e/gerais/CA-G.5.spec.ts`, `testes/e2e/gerais/CA-G.9.spec.ts`, `testes/meta/CA-G.10.test.ts`, `testes/integracao/dados/CA-C.16.test.ts`

**Interfaces:**
- Produz: `pastaDeDados(): string` (lê `MIMIC_PASTA_DADOS`; senão `Mimic` empacotado e `Mimic-dev` em desenvolvimento).
- Produz: `class Armazem<T> { constructor(arquivo: string, esquema: z.ZodType<T>, padrao: T, versaoAtual: number); ler(): Promise<{ valor: T; aviso?: 'reiniciado' | 'recuperado' | 'versao-mais-nova' }>; alterar(fn: (v: T) => T): void; descarregar(): Promise<void> }`. Gravação com atraso de 500 ms que funde alterações, por temporário + renomear, mantendo `<arquivo>.bak` da última leitura boa e `<arquivo>.v<N>.json` antes de migrar.
- Produz: esquemas `Projetos` (`{ versaoEsquema, projetoAtivoId, projetos: [{ id, nomeExibicao, cor: 'c1'..'c8', pastas: [{ id, caminho }], config: {} }] }`), `Configuracoes` (`{ versaoEsquema, salvamentoAutomatico, tamanhoFonte, icones }`) e `Janela` (`{ versaoEsquema, x, y, largura, altura, maximizada, paineis }`).

- [ ] **Passo 1:** `armazem.test.ts`: arquivo ausente devolve o padrão sem aviso; 0 byte com `.bak` íntegro devolve o `.bak` com `'recuperado'`; JSON inválido sem `.bak` devolve o padrão com `'reiniciado'` e deixa uma cópia `*.corrompido-<data>.json` (no máximo 5); campo inválido volta ao padrão e os demais ficam; `versaoEsquema` maior que a atual devolve `'versao-mais-nova'` e `alterar` não grava; 50 chamadas de `alterar` em 100 ms resultam em uma gravação; queda simulada entre escrever o temporário e renomear deixa o arquivo anterior íntegro.
- [ ] **Passo 2:** `CA-G.9.spec.ts`: dados com projeto de cor `"red;background:url(x)"`, nome de 1 MB, caminho `C:\` e janela em `x: 99999`: o Mimic abre e a janela está visível no monitor principal.
- [ ] **Passo 3:** `CA-G.5.spec.ts`: com o Mimic aberto, iniciar outra instância com `C:\Windows --remote-debugging-port=9222`: o segundo processo sai, existe uma janela só, ela está focada e a porta 9222 não está em escuta.
- [ ] **Passo 4:** `CA-G.10.test.ts`: nenhum arquivo de `testes/` nem de `src/` contém `APPDATA` fora de `pasta-dados.ts`; `abrirMimic` sempre define `MIMIC_PASTA_DADOS`.
- [ ] **Passo 5:** rodar. Esperado: falham. Implementar (a trava de instância é pedida antes de ler qualquer dado; argumentos são ignorados). Rodar. Esperado: passam.
- [ ] **Passo 6:** commit `feat(dados): armazenamento versionado e instância única`.

### Tarefa 6: Log

**Arquivos:**
- Criar: `src/principal/log/log.ts`
- Teste: `src/principal/log/log.test.ts`

**Interfaces:**
- Produz: `registrar(evento: { nivel: 'info' | 'aviso' | 'erro'; origem: string; codigo: string; dados?: Record<string, string | number | boolean> }): void`. Só aceita os campos do tipo; não há função que registre objeto arbitrário.

- [ ] **Passo 1:** teste: cada linha é JSON com `quando` em UTC ISO 8601; ao passar de 5 MB o arquivo é rotacionado e existem no máximo 3; um `Error` cuja mensagem contém `SEGREDO-CANARIO` registrado por `registrarErro(origem, codigo, erro)` não grava o marcador.
- [ ] **Passo 2:** rodar (falha), implementar, rodar (passa). Regra de lint: `no-console` no código de produção.
- [ ] **Passo 3:** commit `feat(log): log local sem conteúdo`.

### Tarefa 7: Processo de terminais e prova de encerramento de árvore

**Arquivos:**
- Criar: `src/terminais/index.ts`, `src/terminais/terminal.ts`, `src/terminais/maquina-estados.ts`, `src/terminais/encerrar-arvore.ts`, `src/terminais/resolver-shell.ts`, `src/principal/terminais/supervisor.ts`
- Criar: `testes/programas/servidor-com-neto.mjs`, `testes/programas/linhas.mjs`, `testes/programas/eco.mjs`
- Testes: `src/terminais/maquina-estados.test.ts`, `testes/integracao/terminais/arvore.test.ts`, `testes/integracao/terminais/pty.test.ts`

**Interfaces:**
- Produz: `type EstadoTerminal = 'iniciando' | 'vivo' | 'encerrando' | 'encerrado' | 'falha'`; `transicao(estado: EstadoTerminal, evento: 'iniciou' | 'falhou' | 'pediu-encerrar' | 'saiu'): EstadoTerminal` (lança em transição proibida).
- Produz: `resolverShell(env: NodeJS.ProcessEnv, pastasDeProjeto: string[]): Promise<{ caminho: string; nome: 'pwsh' | 'powershell' }>` (procura no PATH ignorando entradas relativas e dentro de projeto; confirma executando `-NoLogo -NoProfile -Command exit`).
- Produz: mensagens do processo de terminais: `criar { terminalId, pasta, env, colunas, linhas }`, `escrever { terminalId, dados }`, `redimensionar { terminalId, colunas, linhas }`, `encerrar { terminalId }`; eventos `dados { terminalId, lote }`, `estado { terminalId, estado, codigoSaida? }`.
- Produz: `encerrarArvore(pid: number): Promise<void>`.

- [ ] **Passo 1:** `maquina-estados.test.ts`: tabela de transições; `escrever` e `redimensionar` fora de `vivo` são ignorados sem erro.
- [ ] **Passo 2:** `pty.test.ts`: num processo utilitário do Electron, criar um terminal em pasta temporária com espaço e acento, enviar `"MIMIC-" + $PSVersionTable.PSVersion.Major + "-ação"`, receber `MIMIC-7-ação`; `exit` leva a `encerrado` com `codigoSaida: 0`; escrever depois disso não derruba o processo; criar e encerrar 20 terminais em sequência não deixa processo.
- [ ] **Passo 3:** `arvore.test.ts` (prova, D-046): iniciar `npm` → `cmd` → `node testes/programas/servidor-com-neto.mjs` (grava PID próprio, do neto e a porta num arquivo); medir, nesta ordem: (a) só fechar o terminal; (b) `taskkill /T /F`; (c) Job Object, se houver pacote pré-compilado que o Smart App Control aceite. Para cada um, em até 3 segundos, nenhum PID (conferido por PID e data de criação) existe e a porta abre de novo. Repetir encerrando à força o processo principal.
- [ ] **Passo 4:** implementar o mínimo para (a) e (b); rodar; registrar em `docs/produto/decisoes.md` qual mecanismo passou em cada caminho (fechar terminal, fechar Mimic, Mimic encerrado à força). **Critério de aprovação:** os três caminhos passam em 5 de 5 execuções. Se "Mimic encerrado à força" só passar com Job Object e não houver binário aceito, parar e levar ao Eduardo (risco a aceitar, D-046).
- [ ] **Passo 5:** commit `feat(terminais): processo utilitário e encerramento de árvore`.

### Tarefa 8: xterm na interface, ponte de teste e prova de carga

**Arquivos:**
- Criar: `src/interface/terminal/VisaoTerminal.tsx`, `src/interface/terminal/canal-terminais.ts`, `src/preload/ponte-teste.ts`, `testes/programas/tela-cheia.mjs`
- Testes: `testes/e2e/fundacao/carga-terminais.spec.ts`, `testes/e2e/fundacao/tela-cheia.spec.ts`, `testes/e2e/gerais/CA-G.12.spec.ts`

**Interfaces:**
- Consome: mensagens da tarefa 7, por `MessagePort` direto entre interface e processo de terminais.
- Produz: `window.mimicTeste` (só com `MIMIC_TESTE=1`): `textoDoTerminal(terminalId): string`, `tamanhoDoTerminal(terminalId): { colunas: number; linhas: number }`, `marcas(): Array<{ nome: string; ms: number }>`, `contarRedimensionamentos(terminalId): number`.
- Produz: buffer circular de 2 MiB por terminal no processo de terminais, reenviado em `anexar { terminalId }` (D-072).

- [ ] **Passo 1:** `CA-G.12.spec.ts`: sem `MIMIC_TESTE`, `typeof window.mimicTeste === 'undefined'`.
- [ ] **Passo 2:** `tela-cheia.spec.ts`: com `tela-cheia.mjs` (desenha uma moldura com o tamanho atual a cada redimensionamento), esconder e mostrar o terminal e redimensionar a janela: o texto do buffer contém a moldura do tamanho atual; escondido, `contarRedimensionamentos` não aumenta.
- [ ] **Passo 3:** `carga-terminais.spec.ts` (prova, D-015): 15 terminais rodando `linhas.mjs` a 100 linhas por segundo por 60 segundos; alternar o terminal visível 20 vezes. **Critério de aprovação:** troca em até 200 ms no percentil 95; uma caixa de texto de teste recebe teclas com atraso de até 50 ms no percentil 95; nenhum terminal fica sem saída; ao fim não sobra processo. Registrar o pico de memória da árvore de processos: ele vira o teto de CA-05.8 em `docs/produto/decisoes.md`.
- [ ] **Passo 4:** implementar (uma instância de xterm por terminal, renderização por GPU só no visível, lotes de 16 ms, pausa do pty quando a fila passa de 1 MiB, `backgroundThrottling: false`). Rodar. Se o critério falhar, parar e levar ao Eduardo.
- [ ] **Passo 5:** commit `feat(terminais): interface, ponte de teste e carga`.

### Tarefa 9: Prova da detecção de "em execução"

**Arquivos:**
- Criar: `src/terminais/descendentes.ts`
- Teste: `testes/integracao/terminais/descendentes.test.ts`

**Interfaces:**
- Produz: `class VigiaDeDescendentes { constructor(intervaloMs: number); observar(pidDoShell: number, aoMudar: (emExecucao: boolean) => void): () => void }` (um único processo auxiliar persistente responde por todos os shells numa consulta por intervalo, D-072).

- [ ] **Passo 1:** teste: shell parado → `false`; `node -e "setTimeout(()=>{},5000)"` → `true` em até 2 segundos e `false` em até 2 segundos depois do fim; com 15 shells, o custo médio de CPU do auxiliar fica abaixo de 2 por cento de um núcleo em 60 segundos.
- [ ] **Passo 2:** implementar; rodar. **Critério de aprovação:** o do passo 1. Se o custo passar, registrar a medição e levar ao Eduardo a alternativa (intervalo de 2 segundos).
- [ ] **Passo 3:** commit `feat(terminais): detecção de processos descendentes`.

### Tarefa 10: Empacotamento, Smart App Control e cópia de uso diário

**Arquivos:**
- Criar: `scripts/empacotar.mjs`, `scripts/instalar.mjs`, `recursos/icone/mimic.ico`, `recursos/icone/mimic.svg`
- Testes: `testes/e2e/gerais/CA-G.11.spec.ts`, `testes/integracao/empacotamento/travas.test.ts`

**Interfaces:**
- Produz: `npm run empacotar` (pasta `saida/Mimic-win32-x64/`), `npm run instalar` (só com `verificar` verde: copia para `%LOCALAPPDATA%\Programs\Mimic\versoes\<versão>-<commit>`, mantém as 2 anteriores e cria o atalho "Mimic" no Menu Iniciar).

- [ ] **Passo 1:** `CA-G.11.spec.ts`: abrir o executável empacotado; a janela tem título "Mimic"; o log `Microsoft-Windows-CodeIntegrity/Operational` não tem evento 3077 nem 3033 nos últimos 5 minutos; um terminal abre nele (node-pty carregado).
- [ ] **Passo 2:** prova em três variantes, nesta ordem, registrando o resultado de cada uma: (A) `Mimic.exe` com ícone e nome próprios e travas aplicadas (RunAsNode, NODE_OPTIONS e `--inspect` desligados; só carrega do asar); (B) como A, sem alterar ícone; (C) `electron.exe` original intacto apontando para a pasta do aplicativo, com o ícone no atalho e na janela. Para cada uma: `CA-G.11` e se o Playwright consegue abrir (com a trava de inspeção, o artefato de teste é gerado sem ela, D-072).
- [ ] **Passo 3:** adotar a primeira variante que passar e registrar em `docs/produto/decisoes.md`. **Critério de aprovação:** A ou B passam. Se só C passar, registrar a perda das travas e do ícone na barra de tarefas e levar ao Eduardo antes de seguir (D-054, D-091).
- [ ] **Passo 4:** `travas.test.ts`: lê as travas do executável adotado e compara com a lista decidida.
- [ ] **Passo 5:** desenhar o ícone (slime diante da lápide em arco, D-073) em SVG e gerar o `.ico` com 16, 32, 48 e 256 px.
- [ ] **Passo 6:** commit `build(empacotamento): executável, prova do Smart App Control e uso diário`.

### Tarefa 11: Tokens, contraste e `tokens.md`

**Arquivos:**
- Criar: `src/interface/estilo/tokens.css`, `src/interface/estilo/tokens.ts`, `docs/produto/tokens.md`, `src/interface/fontes/` (Sora e JetBrains Mono, com as licenças)
- Teste: `src/interface/estilo/contraste.test.ts`

**Interfaces:**
- Produz: `PALETA: Record<'c1'|'c2'|'c3'|'c4'|'c5'|'c6'|'c7'|'c8', { nome: string; hex: string }>` com os valores da D-071; variáveis CSS com os tokens do mockup `docs/produto/mockups/telas-v1.html` (`--bg #08080a`, `--panel #0d0d10`, `--fg #ededf0`, `--mute #a1a3aa`, `--faint #8b8e97`, `--edge #5d606b`, `--ok`, `--warn`, `--err`, cores de realce); toda cor derivada do projeto sai de `--pc`.
- Produz: `contraste(a: string, b: string): number` e `misturar(cor: string, base: string, proporcao: number): string`.

- [ ] **Passo 1:** `contraste.test.ts` (CA-06.4 e CA-06.14): para cada uma das 8 cores: texto sobre barra de título tingida, aba ativa e seleção ≥ 4,5; texto escuro sobre a cor cheia ≥ 4,5; borda do chip e do seletor ≥ 3; anel de foco duplo ≥ 3 sobre a cor cheia. Fixos: `--faint` ≥ 4,5 sobre fundo, linha atual e diálogo; número de linha, comentário e cada cor de realce ≥ 4,5; as 16 cores do terminal ≥ 4,5; bordas de campo e alça de divisória ≥ 3; sublinhado de erro e de aviso ≥ 3 sobre fundo, linha atual e seleção de texto.
- [ ] **Passo 2:** rodar (falha). Definir os tokens; onde um valor do mockup não passar, ajustar o valor e anotar em `tokens.md` o antes e o depois.
- [ ] **Passo 3:** escrever `tokens.md`: tokens de cor, tipografia e espaçamento; tabela de estados (repouso, sobre, foco, pressionado, selecionado, desabilitado, carregando) para cada componente de R-06.6; tabela de combinações em 800 px (visão × árvore × painel) com o resultado esperado de R-06.5.
- [ ] **Passo 4:** rodar (passa). Commit `feat(estilo): tokens, fontes e contraste`.

### Tarefa 12: Dados de teste gerados por script

**Arquivos:**
- Criar: `testes/dados/gerar.mjs`, `testes/dados/README.md`, `testes/apoio/projeto-de-teste.ts`
- Teste: `testes/meta/dados-de-teste.test.ts`

**Interfaces:**
- Produz: `criarProjeto(tipo: 'basico' | 'estados' | 'grande' | 'hostil' | 'git:<cenario>' | 'markdown', destino?: string): Promise<{ pasta: string; limpar(): Promise<void> }>`, cobrindo os itens 1 a 6 da Parte 4 de `docs/produto/auditorias/2026-11-11-gaps-spec-v1-qa-integral.md` (arquivos em cada estado, 20.000 filhos diretos, nomes hostis e junções, repositórios git com configuração global isolada e remoto local, Markdown malicioso).

- [ ] **Passo 1:** teste: `estados` contém um arquivo com CRLF e BOM cujos primeiros bytes são `EF BB BF` e que tem `0D 0A`; um de 5 MiB exatos e um de 5 MiB + 1; `hostil` contém junção para dentro, para fora e cíclica; `git:so-local` tem uma branch sem upstream; os arquivos gerados não aparecem em `git status` do repositório do Mimic.
- [ ] **Passo 2:** rodar (falha), implementar, rodar (passa). Commit `test(dados): geradores de projetos de teste`.

### Tarefa 13: Cobertura de critérios e rastreador de telas

**Arquivos:**
- Criar: `testes/meta/cobertura-criterios.test.ts`, `testes/apoio/rastreador.ts`, `testes/e2e/fundacao/rastreador.spec.ts`, `testes/criterios-adiados.json`

**Interfaces:**
- Produz: `rastrear(janela: Page, estados: Array<{ nome: string; preparar(): Promise<void> }>): Promise<Array<{ estado: string; violacoesAxe: number; elementosSemNome: string[]; errosDeConsole: string[] }>>` (para cada estado: roda axe-core, lista elementos interativos sem nome acessível e sem resposta visual ao foco, e coleta erros de console e violações de política de conteúdo).

- [ ] **Passo 1:** `cobertura-criterios.test.ts`: extrai todos os IDs `CA-...` de `docs/produto/spec.md`; cada um tem um arquivo de teste com o ID no nome, ou uma linha em `testes/criterios-adiados.json` com o número do plano (do índice) que o entrega; falha se um ID não estiver em nenhum dos dois ou se um plano já fechado ainda tiver critério adiado.
- [ ] **Passo 2:** `rastreador.spec.ts`: sobre a janela da fundação, zero violações do axe, zero erros de console.
- [ ] **Passo 3:** preencher `criterios-adiados.json` a partir de `docs/produto/planos/00-indice.md`. Rodar. Esperado: passam.
- [ ] **Passo 4:** commit `test(meta): cobertura de critérios e rastreador`.

### Tarefa 14: Registro das decisões da fundação

**Arquivos:**
- Modificar: `docs/produto/decisoes.md`, `docs/produto/ESTADO.md`, `README.md`

- [ ] **Passo 1:** registrar, uma decisão por item, com alternativa e custo de reverter: resultado das provas das tarefas 7, 8, 9 e 10 (com os números medidos e a máquina: notebook i5-1334U, 15,7 GB, na tomada, antivírus ligados); empacotador adotado; onde mora cada estado da interface; biblioteca de validação (zod); abordagem de estilo; registro de atalhos por contexto.
- [ ] **Passo 2:** `README.md`: pré-requisitos com versão, `npm run preparar`, `npm run dev`, `npm run verificar`, `npm run instalar`.
- [ ] **Passo 3:** rodar `npm run verificar` e guardar a saída em `docs/produto/auditorias/<data>-fundacao.md`. Commit `docs(fundacao): decisões e evidências das provas`.

## Fora deste plano

Editor, árvore, projetos, visões, inteligência de linguagem e painel de contexto (planos 02 a 12 do índice). O renderizador de Markdown e o registro de atalhos são decididos na tarefa 14 e implementados nos planos que os usam.
