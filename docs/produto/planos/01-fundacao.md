# Mimic — Fundação e provas técnicas — Plano de implementação

Versão 2, depois da auditoria dos planos (`auditorias/2026-11-11-planos-1.md`, D-094).

> **Para quem executa:** SUB-SKILL OBRIGATÓRIA: `superpowers:subagent-driven-development`, com `superpowers:test-driven-development`. Os passos usam caixas (`- [ ]`).

**Objetivo:** provar nesta máquina o que a spec manda provar antes das telas e deixar de pé o esqueleto do Mimic: três processos, janela segura, contrato entre processos, arquivos confinados, dados, log, verificação única e as peças de teste que as fatias seguintes usam.

**Arquitetura:** Electron com processo principal, um processo utilitário de terminais e a interface isolada em React, servida por esquema próprio. Regras em serviços do principal; a interface só usa uma API gerada de um inventário fechado. As provas vêm primeiro (tarefas 3 a 7), porque o formato do executável e o encerramento de processos mudam o resto. Cada prova tem critério escrito antes de rodar e o resultado vai para `docs/produto/decisoes.md`.

**Stack:** Electron 45.3.0, electron-vite 6.0.0, node-pty 1.1.0, @parcel/watcher 2.6.0, Vitest 5.1.0, @playwright/test 1.65.0, @electron/packager, @electron/fuses, @electron/asar, React 19, TypeScript, Vite, zod, ESLint, @xterm/xterm com os complementos fit e webgl, axe-core. Node 24.22.x, npm com `package-lock.json`. Para os pacotes sem versão acima, a tarefa 1 fixa a versão estável mais recente publicada há pelo menos duas semanas e a registra.

**Spec:** `docs/produto/spec.md` (v3.4). Decisões: D-044 a D-055, D-072, D-085 a D-087, D-091, D-092, D-094.

## Restrições globais

- Versões exatas (sem `^` nem `~`); `npm ci --ignore-scripts` mais os scripts de instalação nomeados (electron, node-pty, @parcel/watcher); nada é compilado: um `node-gyp` falso no PATH do preparo sai com erro se for chamado (D-044).
- Smart App Control ligado; os testes que dependem dele falham se `VerifiedAndReputablePolicyState` não for 1. Nenhuma tarefa propõe desligá-lo.
- Janela: `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`, sem `webviewTag`; interface por `app://`, nunca `file://`; política de conteúdo sem `unsafe-inline`, sem `unsafe-eval` e com `connect-src 'none'`; estilos injetados por biblioteca usam nonce; navegação, novas janelas e permissões negadas (D-051).
- A interface nunca envia caminho absoluto: `projetoId` + `pastaId` + caminho relativo (D-050). Nenhum arquivo fora de `src/principal/arquivos/` importa `fs` (regra de lint).
- Dois artefatos por constante de build `__MIMIC_TESTE__`: o de teste (com ponte de teste e substitutos, sem a trava de depuração) e o de uso diário (sem nada disso). `npm run instalar` só copia o de uso diário.
- Pasta de dados por ambiente, definida antes da trava de instância, com `userData`, `sessionData` e `crashDumps` do Electron redirecionados para dentro dela: `%APPDATA%\Mimic` (uso diário), `%APPDATA%\Mimic-dev` (desenvolvimento), temporária por teste (`MIMIC_PASTA_DADOS`, aceita só no artefato de teste e em desenvolvimento). Arquivos do produto em `<dados>\dados\`.
- Log em `<dados>\logs\mimic.log`, JSON por linha, 5 MB × 3, gravado só pelo principal; nunca conteúdo de arquivo, terminal, área de transferência nem variáveis de ambiente.
- `criar` e `encerrar` terminal só pelo principal (R-05.15).
- Texto de interface em pt-BR. Commits `tipo(escopo): descrição`, sem coautoria. Sem push. O repositório git já existe.
- Máquina de referência das medições: notebook i5-1334U, 15,7 GB, na tomada, antivírus ligados (Kaspersky, McAfee e Defender registrados), sessão sem privilégio de administrador.
- Tetos de memória: teto = pico medido × 1,5, por componente (terminais, editor, cada servidor), com o cenário de medição escrito na tarefa. Depois de registrado, só muda por decisão do Eduardo.

## Foco de revisão

1. Mesma pasta por caixa diferente, nome curto, junção ou unidade `subst`: mesma chave. Tarefa 9.
2. Arquivo de dados preso por antivírus (EBUSY ou EPERM) na leitura: nova tentativa, nunca "reiniciado". Tarefa 10.
3. Processo neto (`npm` → `cmd` → `node`) depois de fechar o terminal, e depois de o processo de terminais morrer: não pode sobrar. Tarefa 4.
4. Interface enviando `criar` terminal, ou escrevendo em terminal de outro projeto, pela porta direta: recusado. Tarefa 8.
5. Cópia de uso diário iniciada com `MIMIC_TESTE=1` ou com opção de depuração: nada muda, nenhuma porta abre. Tarefa 3.

---

### Tarefa 1: Esqueleto, verificação única e `abrirMimic`

**Arquivos:**
- Criar: `package.json`, `package-lock.json`, `.nvmrc`, `.gitignore`, `.gitattributes`, `.editorconfig`, `tsconfig.json`, `electron.vite.config.ts`, `eslint.config.js`, `vitest.config.ts`, `playwright.config.ts`, `README.md`, `scripts/preparar.mjs`, `scripts/checar-ambiente.mjs`, `scripts/verificar.mjs`, `scripts/licencas.mjs`, `.githooks/pre-commit`
- Criar: `src/principal/index.ts`, `src/preload/index.ts`, `src/interface/index.html`, `src/interface/main.tsx`, `src/interface/App.tsx`
- Testes: `src/principal/versao.test.ts`, `testes/e2e/fundacao/abre-janela.spec.ts`, `testes/apoio/abrir-mimic.ts`, `testes/apoio/preparacao-global.ts`, `testes/pulados.json`

**Interfaces:**
- Produz: `npm run preparar` (`npm ci --ignore-scripts`, scripts nomeados, `node node_modules/electron/install.js`, `git config core.hooksPath .githooks`, com `node-gyp` falso no PATH); `npm run dev`; `npm run verificar` (ordem: lint, tipos, licenças, unitário, build dos dois artefatos, empacotar, integração, ponta a ponta, grupo artefato de uso diário; grava `saida/verificado.json` com commit e hash do artefato); `npm run verificar:entrega` (o anterior + 5 repetições dos grupos `terminal`, `observador` e `tempo` + ordem embaralhada no Vitest); `npm run auditar-dependencias` (`npm audit --audit-level=high`, separado, com mensagem clara sem rede); `npm run do-zero` (clona o repositório numa pasta temporária, roda `preparar` e `verificar`).
- Produz: `abrirMimic(opcoes?: { pastaDados?: string; env?: Record<string,string>; artefato?: 'teste' | 'diario' }): Promise<{ app: ElectronApplication; janela: Page; pastaDados: string; requisicoesBarradas(): string[]; fechar(): Promise<void> }>`. Sempre usa pasta de dados temporária; instala na sessão um filtro que cancela e registra toda requisição que não seja `app://`.
- Produz: `preparacao-global.ts`: antes da suíte, fotografa nomes, tamanhos e datas de `%APPDATA%\Mimic`, `%APPDATA%\Mimic-dev` e `%APPDATA%\Electron`; depois, falha se algo mudou, se `requisicoesBarradas` de qualquer teste não está vazio, ou se sobrou processo com a variável `MIMIC_EXECUCAO_TESTE` da execução.
- Playwright: `retries: 0`, `forbidOnly`, projeto `desempenho` com um trabalhador; Vitest com `expect.requireAssertions`; regra `expect-expect` no ESLint dos testes; relatórios JSON em `saida/relatorios/`; a verificação falha com teste pulado que não esteja em `testes/pulados.json`.

- [ ] **Passo 1:** criar `package.json` e as configurações; resolver e fixar as versões exatas (`npm view <pacote> version`, escolhendo a estável mais recente com pelo menos duas semanas); `.gitattributes` com `* text=auto eol=lf` e `testes/dados/** -text`; `scripts/checar-ambiente.mjs` confere Node 24.22.x, npm 11, git e `pwsh` 7 no PATH e o estado do Smart App Control, com mensagem em pt-BR; `.githooks/pre-commit` roda lint, tipos e unitários; `scripts/licencas.mjs` falha com dependência de licença fora da lista permitida (MIT, Apache-2.0, BSD, ISC, 0BSD, CC0, BlueOak).
- [ ] **Passo 2:** `npm run preparar`. Esperado: termina sem chamar o `node-gyp` falso; cada `.node` de `node_modules` vem de uma pasta `prebuilds` ou de pacote por plataforma.
- [ ] **Passo 3:** escrever `abre-janela.spec.ts`: o título é `"Mimic"`, `document.documentElement.lang === "pt-BR"`, `requisicoesBarradas()` vazio.
- [ ] **Passo 4:** rodar `npx playwright test testes/e2e/fundacao/abre-janela.spec.ts`. Esperado: falha por não haver build.
- [ ] **Passo 5:** implementar o mínimo: principal cria uma janela 1280 × 800 (mínimo 800 × 500) com título "Mimic"; interface mostra "Mimic".
- [ ] **Passo 6:** `npm run verificar`. Esperado: verde; o log `Microsoft-Windows-CodeIntegrity/Operational` não tem evento de bloqueio para caminhos do repositório durante a execução. Se uma ferramenta de build for bloqueada: trocar pela variante WASM do mesmo pacote; se não houver, parar e levar ao Eduardo.
- [ ] **Passo 7:** registrar em `decisoes.md` as versões fixadas, o electron-vite e o zod. Commit `chore(fundacao): esqueleto, verificação única e abrirMimic`.

### Tarefa 2: Janela segura, esquema `app://` e bloqueios

**Arquivos:**
- Criar: `src/principal/janela/criar-janela.ts`, `src/principal/janela/protocolo-app.ts`, `src/principal/janela/bloqueios.ts`
- Testes: `src/principal/janela/protocolo-app.test.ts`, `testes/e2e/gerais/CA-G.6.spec.ts`, `testes/e2e/gerais/CA-G.7.spec.ts`, `testes/apoio/servidor-contador.ts`

**Interfaces:**
- Produz: `criarJanela(): BrowserWindow`; `registrarProtocoloApp(raizDoBundle: string): void`; `aplicarBloqueios(conteudo: WebContents): void` (em `app.on('web-contents-created')`), que conta as navegações e aberturas barradas; `resolverCaminhoDoBundle(raiz: string, url: string): string | null`.
- Produz: `servidorContador(): Promise<{ url: string; pedidos(): number; fechar(): Promise<void> }>` (servidor local de teste, fora dos processos do Mimic).

- [ ] **Passo 1:** `protocolo-app.test.ts`: `app://bundle/index.html` resolve; `..%2f..%2fsegredo`, `%5c..%5c`, caminho absoluto e UNC devolvem `null`.
- [ ] **Passo 2:** `CA-G.6.spec.ts`: as preferências efetivas de cada janela são as das Restrições globais; `typeof window.require`, `window.process` e `window.ipcRenderer` são `"undefined"`; o cabeçalho de política de conteúdo não contém `unsafe-inline`, `unsafe-eval` nem destino em `connect-src`; nenhum teste da suíte registra violação de política (evento coletado por `abrirMimic`).
- [ ] **Passo 3:** `CA-G.7.spec.ts`, com o destino no `servidorContador`: `window.open(url)` devolve `null`; clique numa âncora com `target="_blank"`, `location.href = url` e navegação para um `file:` deixam o contador de barradas em 1 cada e `pedidos()` em 0; o tratador de `will-navigate` recusa um endereço `file:` de `.html` (o arrasto real de arquivo vai para `testes/manuais/CA-G.7-arrasto.md`); um pedido de permissão é negado.
- [ ] **Passo 4:** rodar. Esperado: falham. Implementar; política por cabeçalho: `default-src 'none'; script-src 'self'; style-src 'self' 'nonce-<valor>'; img-src 'self' data:; font-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'`. Sem menu padrão; recarregar e ferramentas de desenvolvedor só com `__MIMIC_TESTE__` ou em desenvolvimento.
- [ ] **Passo 5:** rodar. Esperado: passam. Commit `feat(janela): isolamento, protocolo app e bloqueios`.

### Tarefa 3: Prova do empacotamento sob o Smart App Control, dois artefatos e uso diário

**Arquivos:**
- Criar: `scripts/empacotar.mjs`, `scripts/instalar.mjs`, `recursos/icone/mimic.svg`, `recursos/icone/mimic.ico`
- Testes: `testes/artefato-diario/CA-G.11.test.ts`, `testes/artefato-diario/CA-G.12.test.ts`, `testes/artefato-diario/CA-G.5-depuracao.test.ts`, `testes/integracao/empacotamento/travas.test.ts`, `testes/integracao/empacotamento/instalar.test.ts`

**Interfaces:**
- Produz: `npm run empacotar` (`saida/teste/` e `saida/diario/`, com @electron/packager; nativos fora do asar); `npm run instalar -- [--destino <pasta>]` (padrão `%LOCALAPPDATA%\Programs\Mimic\versoes\<versão>-<commit>`; recusa se `saida/verificado.json` não for do commit e do hash atuais; mantém as 2 versões anteriores; cria o atalho "Mimic" no Menu Iniciar).
- O grupo `testes/artefato-diario/` roda de fora, por processo filho, sobre o executável de `saida/diario/`, com pasta de dados temporária passada por um arquivo de configuração ao lado do executável que só existe na cópia sob teste.

- [ ] **Passo 1:** desenhar o ícone (slime translúcido diante da lápide em arco, D-073) em SVG e gerar o `.ico` com 16, 32, 48 e 256 px.
- [ ] **Passo 2:** escrever os testes:
  - `CA-G.11`: abrir pelo `.lnk` gerado por `instalar --destino <temporária>`; a janela tem título "Mimic" (lido pelo sistema); o atalho aponta para a versão instalada e para o ícone; o `.ico` tem os quatro tamanhos; entre o início e o fim do teste, o log de integridade não tem evento de bloqueio nem de auditoria para caminhos da pasta do artefato; node-pty e @parcel/watcher são carregados (o aplicativo grava no log `nativos.carregados`).
  - `CA-G.12`: o asar de uso diário não contém `mimicTeste` nem os módulos de substituto; iniciado com `MIMIC_TESTE=1` e `MIMIC_PASTA_DADOS`, o comportamento não muda.
  - `CA-G.5-depuracao`: iniciar a cópia de uso diário com `--remote-debugging-port=<porta livre>` e com `--inspect=<porta livre>`: nenhuma porta fica em escuta para os PIDs da árvore do processo.
  - `instalar.test.ts`: em destino temporário, a terceira instalação remove a mais antiga; sem `verificado.json` do commit atual, recusa.
- [ ] **Passo 3:** prova, nesta ordem, registrando cada resultado: (A) `Mimic.exe` com ícone e nome próprios e travas aplicadas (não roda como Node, ignora `NODE_OPTIONS` e `--inspect`, só carrega do asar com integridade); (B) como A, sem alterar o ícone; (C) `electron.exe` só renomeado, bytes intactos, com as travas impossíveis; (D) `electron.exe` original intacto apontando para a pasta do aplicativo. Para cada variante: 5 aberturas, uma delas depois de reiniciar o Windows (registrada à mão em `auditorias/`); o hash do executável é igual entre dois empacotamentos de commits diferentes; o Playwright abre o artefato de teste.
- [ ] **Passo 4:** **Critério de aprovação:** A ou B passam em tudo. Adotar a primeira que passar. Se só C ou D passarem: parar e levar ao Eduardo a perda das travas e do ícone na barra de tarefas (D-054, D-091), com CA-G.6 conferindo só as janelas.
- [ ] **Passo 5:** `travas.test.ts`: lê as travas do executável adotado e compara com a lista decidida.
- [ ] **Passo 6:** registrar a decisão (variante, empacotador e versões, diferença real entre os dois artefatos). Commit `build(empacotamento): prova do Smart App Control, dois artefatos e uso diário`.

### Tarefa 4: Arnês de Electron, processo de terminais e encerramento de árvore

**Arquivos:**
- Criar: `testes/apoio/principal-de-teste.ts`, `testes/apoio/electron-arnes.ts`
- Criar: `src/terminais/index.ts`, `src/terminais/terminal.ts`, `src/terminais/maquina-estados.ts`, `src/terminais/mensagens.ts`, `src/principal/terminais/supervisor.ts`, `src/principal/terminais/resolver-shell.ts`, `src/principal/terminais/ambiente.ts`, `src/principal/terminais/entidade.ts`, `src/vigia/index.ts`
- Criar: `testes/programas/servidor-com-neto.mjs`, `testes/programas/linhas.mjs`, `testes/programas/eco.mjs`, `testes/programas/rajada.mjs`, `testes/programas/dorme.mjs`, `testes/programas/emissor.mjs`
- Testes: `src/terminais/maquina-estados.test.ts`, `src/principal/terminais/resolver-shell.test.ts`, `src/principal/terminais/ambiente.test.ts`, `testes/integracao/terminais/pty.test.ts`, `testes/integracao/terminais/arvore.test.ts`

**Interfaces:**
- Produz: `comElectron<T>(modulo: string, fn: (ponte: { chamar(nome: string, ...args: unknown[]): Promise<unknown>; pidPrincipal: number; matarPrincipal(): Promise<void> }) => Promise<T>): Promise<T>`: abre `principal-de-teste.ts` pelo `electron.exe`, carrega o módulo sob teste e fala com o Vitest.
- Produz: `type EstadoTerminal = 'iniciando' | 'vivo' | 'encerrando' | 'encerrado' | 'falha'`; `transicao(estado, evento: 'iniciou' | 'falhou' | 'pediu-encerrar' | 'saiu'): EstadoTerminal`.
- Produz: `resolverShell(path: string, pastasDeProjeto: string[]): Promise<{ caminho: string; nome: 'pwsh' | 'powershell' }>` e `montarAmbiente(base: NodeJS.ProcessEnv, adicional?: Record<string,string>): Record<string,string>` (remove `ELECTRON_*`, `NODE_OPTIONS`, `NODE_ENV`, `CHROME_*`, `VITE_*`, `npm_*`, `MIMIC_*`), ambos no principal.
- Produz: `type Terminal = { id: string; projetoId: string; tipo: 'shell'; comando: { caminho: string; args: string[] }; envAdicional: Record<string,string>; metadados: Record<string,string>; estado: EstadoTerminal; codigoSaida?: number }` e `class Supervisor { criar(projetoId: string, opcoes?: { args?: string[] }): Promise<Terminal>; encerrar(id: string): Promise<void>; escrever(id: string, dados: string): void; listar(projetoId: string): Terminal[]; aoMudar(fn): void }`.
- Produz: mensagens validadas por zod no processo de terminais. Porta do principal: `criar { terminalId, caminho, args, pasta, env, colunas, linhas }`, `encerrar { terminalId }`, `escrever`, `conceder { terminalId, portaId }`. Porta da interface: só `escrever`, `redimensionar` e `anexar`, para `terminalId` concedido àquela porta.
- Produz: `src/vigia/index.ts`: processo auxiliar único, iniciado pelo principal, que recebe os PIDs do principal, do processo de terminais e dos shells; se o principal ou o processo de terminais morrer, encerra as árvores dos shells registrados (varredura por PID pai e data de criação, depois `taskkill /T /F`).

- [ ] **Passo 1:** testes unitários: tabela de transições (transição proibida lança; `escrever` fora de `vivo` é ignorado); `resolverShell` com PATH injetado ignora entrada relativa e entrada dentro de pasta de projeto que contém um `pwsh.exe` falso, e cai para `powershell` quando não há `pwsh`; `montarAmbiente` remove cada prefixo da lista e mantém `PATH` e `USERPROFILE`.
- [ ] **Passo 2:** `pty.test.ts` (com `comElectron`, shell com `-NoProfile`): terminal em pasta com espaço e acento responde `MIMIC-7-ação` a `"MIMIC-" + $PSVersionTable.PSVersion.Major + "-ação"`; `exit` leva a `encerrado` com `codigoSaida: 0`; escrever depois não derruba o processo de terminais; criar e encerrar 20 terminais em sequência não deixa processo; pela porta da interface, `criar`, `escrever` em terminal não concedido, campo desconhecido e lote acima de 1 MiB são recusados.
- [ ] **Passo 3:** `arvore.test.ts` (prova, D-046), com `servidor-com-neto.mjs` iniciado por `npm` → `cmd` → `node` (grava PID próprio, do neto, de um neto desanexado e a porta). Quatro caminhos: fechar o terminal; fechar o Mimic; principal encerrado à força; processo de terminais encerrado à força. Mecanismos, nesta ordem: (a) só fechar o pseudoterminal; (b) `taskkill /T /F` no shell; (c) vigia. Em cada combinação, em até 3 segundos nenhum PID (conferido por PID e data de criação) existe e a porta abre de novo; repetido 5 vezes dentro do teste.
- [ ] **Passo 4:** implementar. **Critério de aprovação:** os quatro caminhos passam em 5 de 5 com (a), (b) ou (c), exceto o neto desanexado, que é limite declarado (R-05.10, D-046). Se algum caminho não passar: parar e levar ao Eduardo, com a opção de Job Object por módulo nativo e o risco.
- [ ] **Passo 5:** registrar o mecanismo adotado por caminho. Commit `feat(terminais): processo utilitário, vigia e encerramento de árvore`.

### Tarefa 5: Terminal na interface, anexar e prova de carga

**Arquivos:**
- Criar: `src/interface/terminal/VisaoTerminal.tsx`, `src/interface/terminal/porta-terminais.ts`, `src/terminais/buffer-circular.ts`, `src/preload/ponte-teste.ts` (só entra no artefato de teste), `testes/programas/tela-cheia.mjs`
- Testes: `src/terminais/buffer-circular.test.ts`, `testes/e2e/fundacao/tela-cheia.spec.ts`, `testes/e2e/fundacao/carga-terminais.spec.ts` (projeto `desempenho`)

**Interfaces:**
- Produz: `class BufferCircular { constructor(limiteBytes: number); acrescentar(dados: Uint8Array): void; conteudo(): Uint8Array }` (2 MiB, D-072); `anexar { terminalId }` devolve o conteúdo e é seguido de um redimensionamento.
- Produz: `window.mimicTeste`: `textoDoTerminal(terminalId): string`, `tamanhoDoTerminal(terminalId)`, `contarRedimensionamentos(terminalId): number`, `marcas(): Array<{ nome: string; ms: number }>`, `barradas(): number`.

- [ ] **Passo 1:** `buffer-circular.test.ts`: acima do limite, mantém os últimos 2 MiB; o conteúdo nunca começa no meio de uma sequência de escape nem de um caractere UTF-8 (corta no primeiro limite seguro).
- [ ] **Passo 2:** `tela-cheia.spec.ts`: com `tela-cheia.mjs` (entra em tela alternativa e desenha uma moldura do tamanho atual a cada redimensionamento): esconder e mostrar o terminal e redimensionar a janela deixam a moldura do tamanho atual no buffer; escondido, `contarRedimensionamentos` não aumenta; depois de mais de 2 MiB de saída, recarregar a interface e anexar mostra a moldura inteira; nenhuma violação de política de conteúdo.
- [ ] **Passo 3:** `carga-terminais.spec.ts` (prova, D-015): 15 terminais com `linhas.mjs` a 100 linhas por segundo por 60 segundos, alternando o visível 20 vezes; depois 60 segundos com a janela minimizada. **Critério de aprovação:** troca em até 200 ms no percentil 95; uma caixa de texto de teste recebe teclas com atraso de até 50 ms no percentil 95; a numeração das linhas de cada terminal não tem lacuna, inclusive no período minimizado; ao fim não sobra processo. Registrar o pico de memória privada da árvore (medido a cada segundo): o teto dos terminais é esse pico × 1,5.
- [ ] **Passo 4:** implementar: uma instância de xterm por terminal; renderização por GPU só no visível; `MessagePort` direto com o processo de terminais; lotes de 16 ms; pausa do pty quando a fila passa de 1 MiB; `backgroundThrottling: false`. Rodar. Se o critério falhar: parar e levar ao Eduardo.
- [ ] **Passo 5:** registrar os números. Commit `feat(terminais): interface, anexar e carga`.

### Tarefa 6: Prova da detecção de "em execução"

**Arquivos:**
- Criar: `src/vigia/descendentes.ts`
- Teste: `testes/integracao/terminais/descendentes.test.ts`

**Interfaces:**
- Produz: no vigia da tarefa 4, `observar(pidDoShell: number)` e o evento `em-execucao { pid, valor }`. Mecanismo: uma sessão persistente de `pwsh -NoProfile` no vigia consulta `Win32_Process` (PID e PID pai) uma vez por segundo para todos os shells. `wmic` não é usado.

- [ ] **Passo 1:** teste: shell parado → `false`; `node testes/programas/dorme.mjs 5` → `true` em até 2 segundos e `false` em até 2 segundos depois do fim; com 15 shells por 60 segundos, a CPU somada do vigia e do aumento de `WmiPrvSE.exe` (comparado com 60 segundos sem o vigia) fica abaixo de 3 por cento de um núcleo.
- [ ] **Passo 2:** implementar e rodar. **Critério de aprovação:** o do passo 1. Se falhar: registrar a medição e levar ao Eduardo; a alternativa de consultar a cada 2 segundos muda R-01.9 e CA-01.7 (4 segundos) e é decisão dele.
- [ ] **Passo 3:** commit `feat(vigia): detecção de processos descendentes`.

### Tarefa 7: Provas curtas de rede, segredo e `gh`

**Arquivos:**
- Criar: `provas/fundacao/tls.mjs`, `provas/fundacao/segredo.ts`, `provas/fundacao/gh.mjs`, `testes/apoio/monitor-de-rede.ts`, `provas/fundacao/RESULTADO.md`
- Teste: `testes/integracao/apoio/monitor-de-rede.test.ts`

**Interfaces:**
- Produz: `monitorDeRede(pidRaiz: number): { parar(): Promise<{ conexoes: Array<{ pid: number; destino: string }>; portasEmEscuta: Array<{ pid: number; porta: number }> }> }`, sem privilégio de administrador (consulta `Get-NetTCPConnection` da árvore a cada 250 ms; o limite por ser amostragem fica declarado no retorno).

- [ ] **Passo 1:** `monitor-de-rede.test.ts` (controle positivo): um processo de teste que conecta ao `servidorContador` por 1 segundo e outro que abre uma porta são detectados; um processo sem rede dá listas vazias. Registrar o tempo mínimo de conexão que o monitor ainda detecta.
- [ ] **Passo 2:** `tls.mjs`: pelo Node do Electron, um GET em `https://api.clickup.com/api/v2/user` sem token, com a validação de certificado ligada. **Aprovação:** resposta 401 do ClickUp (TLS íntegro com os antivírus ligados). Se a validação falhar: repetir com o repositório de certificados do Windows; nunca desligar a validação; se ainda falhar, levar ao Eduardo.
- [ ] **Passo 3:** `segredo.ts` (com `comElectron`): cifrar e decifrar um valor de teste com o armazenamento seguro do Electron, gravar num arquivo da pasta de dados temporária, reiniciar o processo e decifrar. **Aprovação:** disponível depois do `ready`, sobrevive ao reinício, e o arquivo não contém o valor em claro.
- [ ] **Passo 4:** `gh.mjs`: `gh pr view` e `gh pr list` com `--repo` explícito, `--json`, pasta de trabalho neutra e ambiente limpo, num repositório público. **Aprovação:** os campos de R-16.4 (estado, título, branches, autor, revisores, verificações, arquivos, comentários) saem em JSON; registrar quais subcomandos e campos são necessários e a versão mínima do `gh`.
- [ ] **Passo 5:** preencher `RESULTADO.md` e registrar em `decisoes.md`. Estas provas fazem rede a partir da máquina de desenvolvimento; não entram no produto. Commit `docs(provas): rede, segredo e gh`.

### Tarefa 8: Contrato entre processos — canais, eventos e API gerada

**Arquivos:**
- Criar: `src/compartilhado/canais.ts`, `src/compartilhado/erros.ts`, `src/principal/canais/registrar.ts`, `src/preload/api.ts`, `scripts/gerar-inventario.mjs`, `docs/produto/canais.md` (gerado)
- Testes: `src/principal/canais/registrar.test.ts`, `testes/meta/inventario-canais.test.ts`, `testes/integracao/canais/matriz.test.ts`

**Interfaces:**
- Produz: `type CodigoErro = 'ACESSO_NEGADO' | 'NAO_ENCONTRADO' | 'EM_USO' | 'DISCO_CHEIO' | 'CAMINHO_LONGO' | 'UNIDADE_INDISPONIVEL' | 'FORA_DO_PROJETO' | 'TEMPO_ESGOTADO' | 'CONFLITO_DISCO' | 'ENTRADA_INVALIDA' | 'INESPERADO'`; `type Resultado<T> = { ok: true; valor: T } | { ok: false; erro: { codigo: CodigoErro; mensagem: string } }`; `motivoDe(codigo): string` com os nove textos da lista de motivos da spec. `CONFLITO_DISCO` nunca vira `<motivo>` (é estado de aba) e `ENTRADA_INVALIDA` aparece como "erro inesperado (detalhe no log)".
- Produz: `definirCanal<E, S>(nome, entrada: z.ZodType<E>, saida: z.ZodType<S>, opcoes?: { limiteBytes?: number; casos: Array<'sucesso' | 'entrada-invalida' | 'campo-desconhecido' | 'projeto-inexistente' | 'fora-do-projeto' | 'recurso-inexistente'>; naoSeAplica?: Record<string, string> })`; `definirEvento<D>(nome, dados: z.ZodType<D>)` (principal para interface); `registrarCanal(canal, tratar)`. Limite padrão de 1 MiB por mensagem.
- Produz: na interface, `window.mimic.<grupo>.<acao>(entrada)` e `window.mimic.aoEvento.<grupo>.<nome>(fn)`, gerados do inventário; não existe função genérica de chamada.
- Produz: canais iniciais `app.versao` e, só no artefato de teste, `teste.lerRelativo { projetoId, pastaId, relativo }`, para exercitar os seis casos; as mensagens das duas portas de terminal (tarefa 4) entram no inventário.

- [ ] **Passo 1:** `registrar.test.ts`: campo desconhecido devolve `ENTRADA_INVALIDA` e a mensagem não contém o valor; acima do limite, idem; remetente que não é o quadro principal de `app://` é recusado; exceção no tratador vira `INESPERADO` sem o texto original.
- [ ] **Passo 2:** `inventario-canais.test.ts`: os canais e eventos registrados em tempo de execução, mais as mensagens das portas de terminal, são exatamente os de `canais.md`; cada caso declarado em `casos` tem um teste com esse título em `matriz.test.ts`; cada caso ausente tem motivo em `naoSeAplica`.
- [ ] **Passo 3:** `matriz.test.ts`: os seis casos para `teste.lerRelativo` e os casos aplicáveis dos demais.
- [ ] **Passo 4:** rodar (falham), implementar com esquemas `.strict()`, rodar (passam). Commit `feat(canais): contrato, eventos, API gerada e inventário`.

### Tarefa 9: Caminhos e operações de arquivo confinadas

**Arquivos:**
- Criar: `src/principal/arquivos/canonico.ts`, `src/principal/arquivos/confinar.ts`, `src/principal/arquivos/operacoes.ts`
- Testes: `src/principal/arquivos/canonico.test.ts`, `testes/integracao/arquivos/confinar.test.ts`, `testes/integracao/arquivos/operacoes.test.ts`

**Interfaces:**
- Produz: `chaveCanonica(caminho: string): Promise<string>` (caminho real resolvido pelo sistema, comparado sem diferenciar caixa); `normalizarParaExibicao(caminho): string`; `validarRelativo(relativo): Resultado<string>`.
- Produz: `lerNoProjeto(raizReal: string, relativo: string): Promise<Resultado<{ bytes: Uint8Array; caminhoReal: string }>>`; `abrirParaGravarNoProjeto(raizReal, relativo): Promise<Resultado<{ gravar(bytes: Uint8Array): Promise<Resultado<void>>; fechar(): Promise<void> }>>`; `listarNoProjeto(raizReal, relativo)`. Cada uma abre o arquivo e reconfere o caminho real do que foi aberto antes de ler ou gravar. Um ponto de injeção `aoAbrir` existe só para teste.
- Regra de lint: `fs` e `fs/promises` só dentro de `src/principal/arquivos/` e `src/principal/dados/`.

- [ ] **Passo 1:** `canonico.test.ts` (tabela, pasta temporária): caixa diferente, barra normal e invertida, barra final, `a\..\a`, nome curto 8.3, junção e unidade `subst` para a mesma pasta dão a mesma chave; `proj` e `proj-outro` dão chaves diferentes.
- [ ] **Passo 2:** `confinar.test.ts`: `validarRelativo` recusa `..\x`, `C:\x`, `\\servidor\x`, `\\?\C:\x`, `\\.\C:`, `a:fluxo`, `arquivo.txt::$DATA`, `CON`, `aux.ts`, `nome.`, `nome ` e caractere de controle; um espião no módulo de arquivos mostra zero chamadas ao disco para os caminhos de rede.
- [ ] **Passo 3:** `operacoes.test.ts`: junção para dentro lê o arquivo real; junção para fora, nome curto apontando para fora e raiz `proj` com destino em `proj-outro` devolvem `FORA_DO_PROJETO`; com `aoAbrir` trocando a pasta intermediária por uma junção para fora entre validar e abrir, a operação devolve `FORA_DO_PROJETO` e nada é lido; arquivo inexistente devolve `NAO_ENCONTRADO`.
- [ ] **Passo 4:** rodar (falham), implementar, rodar (passam). Commit `feat(arquivos): chave canônica e operações confinadas`.

### Tarefa 10: Dados do Mimic, pasta por ambiente e instância única

**Arquivos:**
- Criar: `src/principal/dados/pasta-dados.ts`, `src/principal/dados/armazem.ts`, `src/principal/dados/esquemas.ts`, `src/principal/dados/migracoes.ts`, `src/principal/instancia-unica.ts`
- Testes: `src/principal/dados/armazem.test.ts`, `src/principal/dados/migracoes.test.ts`, `testes/integracao/dados/CA-C.16.test.ts`, `testes/e2e/gerais/CA-G.5.spec.ts`, `testes/e2e/gerais/CA-G.9-dados.spec.ts`, `testes/e2e/gerais/CA-G.10.spec.ts`

**Interfaces:**
- Produz: `prepararPastaDeDados(): string` (chamado antes de tudo; define `userData`, `sessionData` e `crashDumps` dentro da pasta do ambiente).
- Produz: `class Armazem<T> { constructor(arquivo, esquema: z.ZodType<T>, padrao: T, versaoAtual: number, migracoes: Record<number, (antigo: unknown) => unknown>); ler(): Promise<{ valor: T; aviso?: 'reiniciado' | 'recuperado' | 'versao-mais-nova' | 'ilegivel' }>; alterar(fn: (v: T) => T): void; aoFalharGravacao(fn: (motivo: CodigoErro) => void): void; descarregar(): Promise<void> }`. Gravação com atraso de 500 ms que funde alterações, por temporário + renomear com até 3 tentativas em EBUSY e EPERM; `<arquivo>.bak` da última leitura boa; `<arquivo>.v<N>.json` antes de migrar; campo desconhecido preservado.
- Produz: `projetos.json`, `configuracoes.json` e `janela.json` em `<dados>\dados\`, com os esquemas `Projetos` (`{ versaoEsquema, projetoAtivoId, projetos: [{ id, nomeExibicao, cor: 'c1'..'c8', pastas: [{ id, caminho }], config: {} }] }`), `Configuracoes` (`{ versaoEsquema, salvamentoAutomatico, tamanhoFonte, icones }`) e `Janela` (`{ versaoEsquema, x, y, largura, altura, maximizada, paineis }`).

- [ ] **Passo 1:** `armazem.test.ts` (relógio falso para os tempos): ausente → padrão, sem aviso; 0 byte e arquivo truncado com `.bak` íntegro → `.bak`, `'recuperado'`; inválido sem `.bak` → padrão, `'reiniciado'`, com cópia `*.corrompido-<data>.json` (no máximo 5); EBUSY e EPERM injetados na leitura → 3 tentativas e depois `'ilegivel'`, e `alterar` não grava por cima; campo inválido volta ao padrão e os demais ficam; `versaoEsquema` maior → `'versao-mais-nova'`, sem gravar, arquivo intacto byte a byte; 50 `alterar` em 100 ms → uma gravação; EBUSY na renomeação → nova tentativa, e na falha final `aoFalharGravacao` é chamado uma vez; `alterar` seguido de `descarregar` deixa o valor em disco; queda entre escrever o temporário e renomear deixa o arquivo anterior íntegro.
- [ ] **Passo 2:** `migracoes.test.ts` e `CA-C.16.test.ts`, com um esquema fictício de versão 0 e migração para 1: a cópia `.v0.json` é criada antes, igual ao original; com dados de versão 2 e cópia `.v1.json` presentes, uma build na versão 1 carrega a cópia e não toca o arquivo da versão 2 (hash conferido).
- [ ] **Passo 3:** `CA-G.9-dados.spec.ts` (cláusulas que fecham aqui): dados com 0 byte e `.bak` íntegro recuperam sem perda; arquivo de versão mais nova não é sobrescrito; dados com cor `"red;background:url(x)"`, nome de 1 MB, caminho `C:\` e janela em `x: 99999`: o Mimic abre com a janela visível, o arquivo regravado não contém os valores hostis e nenhum estilo da página contém o texto da cor. As cláusulas "recebe a próxima cor" e "o Mimic avisa" fecham na fatia 03.
- [ ] **Passo 4:** `CA-G.5.spec.ts`: com o Mimic aberto e minimizado, iniciar outra instância com `C:\Windows --remote-debugging-port=<porta livre>`: o segundo processo sai; continua havendo uma janela; ela não está minimizada e o pedido de foco foi registrado; `projetos.json` não mudou; nenhuma porta em escuta para os PIDs da árvore (o foco real do sistema fica num teste rotulado `depende-da-maquina`).
- [ ] **Passo 5:** `CA-G.10.spec.ts`: `userData` e `sessionData` estão dentro de `MIMIC_PASTA_DADOS`; com uma instância aberta em outra pasta de dados durante o teste, as duas mantêm a própria trava. A fotografia de `%APPDATA%` é a da preparação global (tarefa 1).
- [ ] **Passo 6:** rodar (falham), implementar (trava pedida depois de `prepararPastaDeDados` e antes de ler dados; argumentos ignorados), rodar (passam). Commit `feat(dados): armazenamento versionado e instância única`.

### Tarefa 11: Log

**Arquivos:**
- Criar: `src/principal/log/log.ts`
- Teste: `src/principal/log/log.test.ts`

**Interfaces:**
- Produz: `registrar(evento: { nivel: 'info' | 'aviso' | 'erro'; origem: string; codigo: string; dados?: Partial<Record<'canal' | 'operacao' | 'caminho' | 'duracaoMs' | 'pid' | 'estado' | 'tentativa' | 'versao', string | number>> }): void` e `registrarErro(origem: string, codigo: string, erro: unknown): void` (grava só nome e código do erro). O processo de terminais e o vigia enviam eventos ao principal, que é o único que grava.

- [ ] **Passo 1:** teste: cada linha é JSON com `quando` em UTC ISO 8601; acima de 5 MB rotaciona e há no máximo 3 arquivos; `registrarErro` com mensagem contendo `SEGREDO-CANARIO` não grava o marcador; um valor de `dados` com mais de 300 caracteres é cortado; uma chave fora da lista é erro de tipo.
- [ ] **Passo 2:** rodar (falha), implementar, rodar (passa); `no-console` no código de produção. Commit `feat(log): log local sem conteúdo`.

### Tarefa 12: Módulo de sistema — escolher pasta, mostrar no Explorer, abrir link

> Passou para o plano 03 (`03-casca-e-projetos.md`, tarefa 1) pela D-103, com acréscimos marcados lá (prazo de E/S, `conferirPastaLocal`, seletor seguro no substituto, fotografia de `%APPDATA%` no Vitest). O texto abaixo é o original.

**Arquivos:**
- Criar: `src/principal/sistema/sistema.ts`, `src/principal/sistema/sistema-de-teste.ts` (só no artefato de teste)
- Testes: `src/principal/sistema/sistema.test.ts`, `testes/artefato-diario/sem-substitutos.test.ts`

**Interfaces:**
- Produz: `interface Sistema { escolherPasta(): Promise<string | null>; mostrarNoExplorer(caminhoReal: string): Promise<Resultado<void>>; abrirLink(url: string): Promise<Resultado<void>> }`. `abrirLink` só aceita URL absoluta `http:` ou `https:`, sem usuário e senha, até 2.048 caracteres; `mostrarNoExplorer` confere que é pasta local e não monta linha de comando; um só seletor de pasta por vez.
- Produz: no artefato de teste, `window.mimicTeste.sistema`: `proximaPasta(caminho | null)`, `chamadas(): Array<{ acao: string; valor: string }>`.

- [ ] **Passo 1:** `sistema.test.ts`: `abrirLink` recusa `file:`, `javascript:`, `data:`, `ms-msdt:`, `search-ms:`, UNC, `mimic:` e URL com credencial, e aceita `https://exemplo.invalid/a`; `mostrarNoExplorer` recusa arquivo e caminho de rede; duas chamadas simultâneas de `escolherPasta` abrem um seletor.
- [ ] **Passo 2:** `sem-substitutos.test.ts`: o asar de uso diário não contém `sistema-de-teste`.
- [ ] **Passo 3:** implementar e rodar. Commit `feat(sistema): ponto único de pasta, Explorer e link`.

### Tarefa 13: Tokens, contraste e `tokens.md`

**Arquivos:**
- Criar: `src/interface/estilo/tokens.css`, `src/interface/estilo/tokens.ts`, `src/interface/estilo/pares-de-contraste.ts`, `docs/produto/tokens.md`, `src/interface/fontes/` (Sora e JetBrains Mono, com as licenças)
- Testes: `src/interface/estilo/CA-06.4.test.ts`, `src/interface/estilo/CA-06.14.test.ts`, `testes/meta/tokens-md.test.ts`

**Interfaces:**
- Produz: `PALETA: Record<'c1'..'c8', { nome: string; hex: string }>` (D-071); tokens do mockup `docs/produto/mockups/telas-v1.html`; toda cor derivada do projeto sai de `--pc`; `contraste(a, b): number`; `misturar(cor, base, proporcao): string`.
- Produz: `PARES: Array<{ nome: string; frente: string; fundo: string; minimo: 3 | 4.5; porCorDeProjeto: boolean; origem: string }>`, a tabela única de pares, cobrindo as superfícies tingidas de R-06.1 (barra de título, aba ativa do editor e do terminal, seleção da árvore, cursor, botão primário, segmento escolhido do seletor, chip, link do preview), os três indicadores, o texto do projeto inativo, o anel de foco duplo, bordas, alças, tom fraco, número de linha, comentário, cada cor de realce, as 16 cores do terminal e os sublinhados de erro e de aviso.

- [ ] **Passo 1:** `CA-06.4.test.ts` e `CA-06.14.test.ts` percorrem `PARES` e afirmam o mínimo de cada um, para as 8 cores quando `porCorDeProjeto`; um teste falha se uma superfície de R-06.1 não tiver linha em `PARES`.
- [ ] **Passo 2:** `tokens-md.test.ts`: `tokens.md` tem os 16 componentes de R-06.6 com os 7 estados cada, e as 12 combinações de 800 px (3 visões × árvore visível ou não × painel aberto ou não) com o resultado esperado de R-06.5.
- [ ] **Passo 3:** rodar (falham). Definir os tokens; onde um valor do mockup não passar, ajustar e anotar em `tokens.md` o antes e o depois. Escrever `tokens.md`.
- [ ] **Passo 4:** rodar (passam). Commit `feat(estilo): tokens, fontes e contraste`.

### Tarefa 14: Dados de teste e montador de cenário

> Dividida pela D-111. Parte A (`basico`, `hostil`, `criarDadosDoMimic`, montador) passou para o plano 03, tarefa 2, pela D-103. Parte B (`estados`, `grande`, `markdown` e os repositórios `git:*`, com as asserções das listas 1 a 6 que dependem deles) continua aqui e é feita antes da fatia 03; a fundação não fecha sem ela. O texto abaixo é o original.

**Arquivos:**
- Criar: `testes/dados/gerar.mjs`, `testes/dados/README.md`, `testes/apoio/projeto-de-teste.ts`, `testes/apoio/dados-do-mimic.ts`, `testes/apoio/montador.ts`
- Testes: `testes/meta/dados-de-teste.test.ts`, `testes/meta/montador.test.ts`

**Interfaces:**
- Produz: `criarProjeto(tipo: 'basico' | 'estados' | 'grande' | 'hostil' | 'markdown' | `git:${string}`, opcoes?: { somenteLeitura?: boolean }): Promise<{ pasta: string; limpar(): Promise<void> }>`, cobrindo os itens 1 a 6 da Parte 4 de `auditorias/2026-11-11-gaps-spec-v1-qa-integral.md`. `grande` (20.000 filhos diretos) é gerado uma vez por execução e usado somente leitura. Os repositórios git usam configuração global isolada (`GIT_CONFIG_GLOBAL` e `GIT_CONFIG_NOSYSTEM`), remoto local, datas e autores fixos.
- Produz: `criarDadosDoMimic(cenario: 'vazio' | '3-projetos' | '5-projetos' | '9-projetos' | 'pasta-inexistente' | 'corrompido' | 'janela-fora' | 'icone-invalido' | 'autosave-desligado', pastaDados: string): Promise<void>`.
- Produz: `registrarEstado(fatia: number, nome: string, preparar: (janela: Page) => Promise<void>): void` e `estadosDaFatia(fatia: number)`. A lista dos estados do vocabulário da spec (aba, projeto, terminal, diálogos, painel) fica em `testes/estados-esperados.json`, cada um com a fatia que o entrega.

- [ ] **Passo 1:** `dados-de-teste.test.ts`: uma asserção por item das listas 1 a 6 (entre elas: CRLF com BOM começa com `EF BB BF` e tem `0D 0A`; 5 MiB exatos e 5 MiB + 1; junção para dentro, para fora e cíclica; cada um dos 11 repositórios git no estado certo); a configuração efetiva do git dentro do gerador não cita arquivo da pasta do usuário; o gerador testa se consegue criar link simbólico de arquivo e, se não, registra em `testes/dados/README.md` o que não é gerável nesta máquina.
- [ ] **Passo 2:** `montador.test.ts`: falha se um estado de `estados-esperados.json` de fatia já fechada não tiver montagem registrada.
- [ ] **Passo 3:** rodar (falham), implementar, rodar (passam). Commit `test(dados): geradores e montador de cenário`.

### Tarefa 15: Manifesto de critérios e rastreador de telas

> Passou para o plano 03 (`03-casca-e-projetos.md`, tarefa 3) pela D-103, com acréscimos marcados lá (`axe-core`, modo `MIMIC_FATIA_FECHANDO`, rastreador que remonta o estado, critérios da fatia 02). O texto abaixo é o original.

**Arquivos:**
- Criar: `testes/criterios.json`, `docs/produto/planos/estado.json`, `scripts/gerar-matriz.mjs`, `testes/meta/cobertura-criterios.test.ts`, `testes/apoio/rastreador.ts`, `testes/apoio/pagina-com-defeitos.html`, `testes/e2e/fundacao/rastreador.spec.ts`

**Interfaces:**
- Produz: `criterios.json`: `{ [ca: string]: { fechaNaFatia: number; clausulas: Array<{ texto: string; tipo: 'unitario' | 'integracao' | 'e2e' | 'artefato-diario' | 'longo' | 'manual'; arquivo: string; titulo: string; fatia: number }> } }`, com as regras do índice. `gerar-matriz.mjs` produz a matriz critério, cláusula, teste e resultado para a evidência da auditoria.
- Produz: `rastrear(janela, estados, larguras: number[]): Promise<Achado[]>`, com `type Achado = { estado: string; largura: number; tipo: 'axe' | 'sem-nome' | 'sem-efeito' | 'sem-resposta-ao-foco' | 'sem-resposta-ao-mouse' | 'rolagem-horizontal' | 'texto-cortado' | 'erro-de-console' | 'violacao-de-politica'; alvo: string }`. Aciona cada elemento interativo e registra efeito (mudança de DOM, foco ou chamada da API).

- [ ] **Passo 1:** preencher `criterios.json` para os critérios do plano 01, cláusula por cláusula, e as entradas dos demais com `fechaNaFatia` do índice; `estado.json` com nenhuma fatia fechada.
- [ ] **Passo 2:** `cobertura-criterios.test.ts`, com as regras do índice. Autoteste: com um manifesto de exemplo contendo um teste pulado, um sem asserção e uma cláusula sem teste numa fatia marcada como fechada, o verificador acusa os três.
- [ ] **Passo 3:** `rastreador.spec.ts`: sobre `pagina-com-defeitos.html` (botão sem efeito, campo sem rótulo, erro de console, violação do axe, rolagem horizontal em 800 px, texto cortado sem reticências), o rastreador acusa os seis; sobre a janela da fundação em 800, 1280 e 1920, zero achados.
- [ ] **Passo 4:** rodar (falham), implementar, rodar (passam). Commit `test(meta): manifesto de critérios e rastreador`.

### Tarefa 16: Teste do teste, decisões e evidência da fundação

**Arquivos:**
- Modificar: `docs/produto/decisoes.md`, `docs/produto/ESTADO.md`, `README.md`, `docs/produto/planos/estado.json`
- Criar: `docs/produto/auditorias/<data>-fundacao-1.md`

- [ ] **Passo 1:** teste do teste, um por vez, revertendo depois: `lerNoProjeto` sem a reconferência do caminho real; encerramento de árvore vazio; `abrirLink` aceitando qualquer esquema; filtro de rede desligado. Esperado: a suíte fica vermelha em cada um; registrar qual teste acusou.
- [ ] **Passo 2:** registrar em `decisoes.md`, uma decisão por item, com alternativa e custo de reverter: resultado de cada prova (tarefas 3 a 7) com os números e a máquina; tetos de memória pela fórmula; onde mora cada estado da interface; abordagem de estilo; registro de atalhos por contexto; renderizador de Markdown. Conferir e anotar cada ponto da D-055 (onde o esqueleto o atende).
- [ ] **Passo 3:** `README.md`: pré-requisitos com versão, `preparar`, `dev`, `verificar`, `verificar:entrega`, `instalar`, `do-zero`.
- [ ] **Passo 4:** `npm run do-zero` e `npm run verificar:entrega`. Gravar a evidência (estado auditado, matriz gerada, telas revisadas, achados, lacunas, itens manuais pendentes). Marcar a fatia 01 em `estado.json` só depois da auditoria de entrega. Commit `docs(fundacao): decisões e evidências`.

## Fora deste plano

Editor (a prova do fim de linha por linha está no plano 02), árvore, projetos, visões, inteligência de linguagem e painel de contexto.
