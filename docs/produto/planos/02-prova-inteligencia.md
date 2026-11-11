# Mimic — Prova da inteligência de linguagem e do editor — Plano de implementação

Versão 2, depois da auditoria dos planos (`auditorias/2026-11-11-planos-1.md`, D-094).

> **Para quem executa:** SUB-SKILL OBRIGATÓRIA: `superpowers:subagent-driven-development`. Os passos usam caixas (`- [ ]`). O código fica em `provas/inteligencia/`, fora de `src/`; nada dele vai para o produto sem passar pelas fatias 06 e 10 a 13.

**Objetivo:** decidir, com medição nesta máquina e critérios escritos antes, se CodeMirror 6 com cliente de protocolo de linguagem e a camada própria do Mimic (D-083, D-085) sustentam a qualidade pedida (D-077, D-082), e provar que o editor preserva o fim de linha por linha (D-048), antes de qualquer tela do editor.

**Arquitetura:** a janela e a política de conteúdo são as do plano 01 (`criarJanela`, `app://`, nonce), com um editor CodeMirror 6 e o `@codemirror/lsp-client`. Um intermediário no processo principal inicia os servidores no `node.exe` embutido, responde aos pedidos dos servidores, reúne vários servidores por documento, traduz caminhos e aplica edições em vários arquivos. As medições de correção usam projetos gerados por script; as de tempo e memória usam também um projeto real do Eduardo.

**Stack:** a do plano 01, mais `@codemirror/lsp-client` 6.3.0, `typescript-language-server` 6.0.3, `typescript` 6 (última 6.x) e 7.0.2, `vscode-json-languageservice`, `vscode-css-languageservice`, `vscode-html-languageservice`, `yaml-language-server` 2.0.0, `basedpyright` 1.40.2, `@tailwindcss/language-server` 0.16.0, `eslint` (no projeto de teste), PowerShellEditorServices 4.7.0, `node.exe` 24.22.x oficial. Cada artefato que não vem do registro npm tem endereço fixo e hash SHA-256 conferido.

**Spec:** `docs/produto/spec.md` (F-03, F-15, seção Arquitetura). Decisões: D-048, D-083, D-085, D-091, D-092, D-094.

## Restrições globais

- Smart App Control ligado; nada compilado; travas do executável ligadas. As medições rodam no artefato de teste do plano 01 (que só difere na trava de depuração); a tarefa 1 repete o início dos servidores no artefato de uso diário, controlado de fora.
- Projeto real: copiado sem `node_modules`, `.git`, `.env*`, `.data` e demais arquivos de segredo; dependências instaladas na cópia a partir do cache local, sem rede (`pnpm install --offline` ou `npm ci --offline`). Nada é alterado no original. Padrão: `C:\Users\hiper\Desktop\projetos\ordena` (monorepo pnpm, TypeScript 5, 188 arquivos `.ts` e `.tsx`, sem ESLint), usado só para tempo e memória, analisado pelo TypeScript 6 embutido.
- Projetos gerados (`provas/inteligencia/projetos/gerar.mjs`), montados sem rede a partir de pacotes guardados: `ts6` e `ts7` (40 arquivos cada, com os 20 casos de cada operação), `tsx-eslint-tailwind` (confiável), `canarios` (os vetores de CA-15.7), `linguagens` (um arquivo de cada linguagem de R-15.3), e cópias de `ts6` para somar 5 projetos.
- Cada critério de aprovação está escrito abaixo antes de rodar e não muda depois do resultado sem decisão do Eduardo. Tempos: "a frio" é o pior de 5 execuções; "a quente" é o percentil 95 de 20 pedidos. Memória: soma da memória privada da árvore de processos, amostrada a cada segundo, valor máximo.
- Servidor substituto (`provas/inteligencia/servidor-substituto.mjs`), com modos: lento (5 segundos por resposta), mudo, que cai, hostil (edições fora do projeto, pedidos espontâneos, HTML na documentação). Vai depois para `testes/apoio/`.

## Foco de revisão

1. Dois servidores no mesmo arquivo: os problemas de um não apagam os do outro.
2. Arquivo alterado por fora com o servidor ativo: os problemas mudam sem reabrir.
3. Servidor lento ou mudo: a digitação não trava.
4. Arquivo de fins de linha mistos: só os bytes da linha editada mudam, com edição manual e com edição do servidor.
5. Projeto não confiável com canários: nenhum dispara; em pasta confiável, os de ESLint, Tailwind e TypeScript do projeto disparam.

---

### Tarefa 1: Runtime e inventário de servidores

**Arquivos:** `provas/inteligencia/runtime/baixar.mjs`, `provas/inteligencia/runtime/inventario.json`, `provas/inteligencia/runtime/iniciar-servidor.ts`, `provas/inteligencia/runtime/runtime.test.ts`

**Interfaces:** `iniciarServidor(def: { id: string; comando: string; args: string[]; env?: Record<string,string> }): { enviar(msg: object): void; aoReceber(fn: (msg: object) => void): void; encerrar(): Promise<void>; pid: number }` (caminho absoluto, sem shell, pasta de trabalho neutra, ambiente de `montarAmbiente` do plano 01, entrada e saída padrão, `processId` do principal no `initialize`, registrado no vigia do plano 01). `inventario.json`: por servidor, origem, versão, licença, hash, se traz binário nativo.

- [ ] **Passo 1:** teste, para cada servidor do inventário (TypeScript 6 pelo `typescript-language-server`, TypeScript 7 nativo, JSON, CSS e HTML num processo, YAML, basedpyright, Tailwind, PowerShellEditorServices pelo `pwsh` sem perfil): responde a `initialize`; entre o início e o fim, o log de integridade de código não tem bloqueio para os caminhos do servidor; `encerrar()` não deixa processo em 3 segundos; com o principal encerrado à força, nenhum servidor sobra em 3 segundos; o monitor de rede do plano 01 registra zero conexões e zero portas.
- [ ] **Passo 2:** implementar; descobrir e registrar o comando do servidor do TypeScript 7. Repetir o `initialize` do TypeScript 6 no artefato de uso diário.
- [ ] **Passo 3:** **Aprovação:** todos os servidores passam. Tempo de partida de cada um até 10 segundos a frio; registrar memória e número de processos de cada um. Servidor que não passar: registrar e levar ao Eduardo (a linguagem sai da v1 ou troca de servidor).

### Tarefa 2: Intermediário

**Arquivos:** `provas/inteligencia/intermediario/intermediario.ts`, `provas/inteligencia/intermediario/traduzir.ts`, `provas/inteligencia/intermediario/intermediario.test.ts`

**Interfaces:** `class Intermediario { constructor(projeto: { id: string; raizReal: string; confiavel: boolean }); abrirDocumento(relativo: string, texto: string, versao: number): void; alterarDocumento(relativo, texto, versao): void; fecharDocumento(relativo): void; pedir(metodo: string, params: object, sinal?: AbortSignal): Promise<object>; aoPublicarProblemas(fn: (relativo: string, origem: string, itens: object[]) => void): void; estado(): Array<{ servidor: string; estado: 'iniciando' | 'pronto' | 'reiniciando' | 'erro' }> }`. Responde a `workspace/configuration` (lista fechada), `client/registerCapability`, `window/workDoneProgress/create`; aceita `workspace/applyEdit` só com uma ação do usuário em andamento; recusa `window/showDocument`; lista fechada de métodos por direção; traduz `projetoId` + relativo para endereço e de volta; funde sugestões e ações, separa problemas por origem; cancela o pedido anterior do mesmo tipo quando o documento muda; tempo limite de 5 segundos (30 para renomear e referências).

- [ ] **Passo 1:** teste com o servidor substituto: dois servidores no mesmo documento devolvem sugestões fundidas e problemas com as duas origens; pedido com `..\fora.ts` é recusado sem tocar o disco; `applyEdit` espontâneo e `showDocument` são recusados, e `applyEdit` em resposta a um comando pedido é aceito; com o servidor mudo, `pedir` falha em 5 segundos; com o documento alterado, a resposta antiga é descartada; depois de o servidor cair, os documentos abertos são reabertos nele.
- [ ] **Passo 2:** implementar e rodar. Medir, com uma resposta de 2 MiB passando pelo intermediário, o atraso do laço do processo principal. **Aprovação:** até 50 ms no percentil 95; acima disso, a supervisão vai para um processo utilitário próprio (D-085, item 7) e isso é registrado.

### Tarefa 3: Editor, fim de linha e cliente

**Arquivos:** `provas/inteligencia/editor/editor.ts`, `provas/inteligencia/editor/fim-de-linha.ts`, `provas/inteligencia/editor/transporte.ts`, `provas/inteligencia/editor/fim-de-linha.test.ts`, `provas/inteligencia/editor/editor.spec.ts`

**Interfaces:** `abrirTexto(bytes: Uint8Array): { texto: string; fins: Array<'\n' | '\r\n' | '\r'>; bom: boolean; quebraFinal: boolean }` e `gerarBytes(textoAtual: string, original: ReturnType<typeof abrirTexto>, linhasNovas: Set<number>): Uint8Array` (cada linha não editada mantém o fim original; linha nova usa o dominante). `transporte` liga o `@codemirror/lsp-client` ao intermediário pela API gerada do plano 01.

- [ ] **Passo 1:** `fim-de-linha.test.ts`, com os arquivos do projeto `estados` do plano 01 (LF, CRLF, com e sem BOM, com e sem quebra final, mistos, com `\r` isolado, vazio): abrir e gerar sem editar devolve os mesmos bytes; editar uma linha, inserir uma linha no meio e apagar uma linha alteram só os bytes esperados.
- [ ] **Passo 2:** `editor.spec.ts`: no editor real, digitar numa linha de um arquivo misto e salvar muda só os bytes dessa linha; a documentação de uma sugestão com HTML e `<script>` aparece como texto, só por configuração do cliente (sem alterar o pacote); zero violações de política de conteúdo durante o uso do editor e do cliente.
- [ ] **Passo 3:** implementar e rodar. **Aprovação:** os dois testes passam. Se o editor não permitir preservar por linha: parar e levar ao Eduardo a alternativa da D-048 (gravar com o fim de linha dominante e avisar), que muda CA-03.3.

### Tarefa 4: Correções rápidas, aplicador e servidor de ESLint

**Arquivos:** `provas/inteligencia/correcoes/correcoes.ts`, `provas/inteligencia/aplicador/aplicador.ts`, `provas/inteligencia/eslint/servidor-eslint.mjs`, e os testes ao lado de cada um

**Interfaces:**
- `correcoes`: extensão do cliente oficial que pede `textDocument/codeAction` e resolve a ação; comparada com `@marimo-team/codemirror-languageserver` 2.0.1 no mesmo roteiro.
- `aplicar(edicao: { arquivos: Array<{ relativo: string; edicoes: Array<{ inicio: Posicao; fim: Posicao; texto: string }> }> }, contexto: { abas: Map<string, { texto: string; versao: number }> }): Promise<Resultado<{ alterados: string[] }>>`: confere todos os destinos antes (dentro do projeto pelas operações confinadas do plano 01, editáveis, sem operação de criar, renomear ou apagar), abre no servidor os arquivos sem aba com o texto lido e repete o pedido, e devolve os textos novos para o editor abrir em abas.
- `servidor-eslint.mjs`: servidor mínimo que carrega a classe `ESLint` de `<raiz>\node_modules\eslint` de projeto confiável e publica problemas e correções.

- [ ] **Passo 1:** testes: correção "adicionar importação" e "organizar importações" aplicadas pelo cliente; `aplicar` com um destino fora do projeto, um somente leitura e uma operação de apagar não altera nada e diz qual impediu; com um arquivo sem aba alterado por fora entre o pedido e a aplicação, o resultado é o correto para o texto novo; o servidor de ESLint marca a regra violada e recusa iniciar em projeto não confiável.
- [ ] **Passo 2:** implementar e rodar. Registrar qual caminho de correções rápidas foi adotado e o tamanho do código próprio escrito nesta tarefa (linhas), como medida do custo da D-085.

### Tarefa 5: Casos e medição

**Arquivos:** `provas/inteligencia/casos.json`, `provas/inteligencia/medir.spec.ts`, `provas/inteligencia/RESULTADO.md`

- [ ] **Passo 1:** gravar `casos.json` antes de rodar: para `ts6` e `ts7`, 20 casos de cada operação com posição de origem e resultado esperado, obtidos pelo próprio gerador (ele sabe onde pôs cada símbolo): sugestão, sugestão com importação automática, informação, ajuda de parâmetros, definição, tipo, implementação, referências (conjunto esperado), renomear (diferença de bytes esperada), formatar, correção com importação, organizar importações. Um caso por linguagem de R-15.3 em `linguagens`.
- [ ] **Passo 2:** escrever `medir.spec.ts` e rodar. **Aprovação**, tudo abaixo:
  - Correção: 20 de 20 em cada operação, em `ts6` e em `ts7`; um caso correto por linguagem.
  - Tempo no projeto real e em `ts6`: primeira sugestão a frio em até 15 segundos; sugestão a quente em até 1 segundo; erro de tipo aparece e some em até 2 segundos (percentil 95 de 20).
  - Num `.tsx` de `tsx-eslint-tailwind`: sugestões do TypeScript e do Tailwind na mesma lista; problemas do TypeScript e do ESLint ao mesmo tempo, com a origem.
  - Com A aberto importando de B sem aba, alterar B por fora muda os problemas de A em até 5 segundos (pior de 5).
  - Servidor encerrado à força, servidor lento e servidor mudo: atraso de tecla de até 50 ms no percentil 95 durante todo o período; com o encerrado, sugestões de volta em até 15 segundos.
  - Renomear e formatar em arquivos LF, CRLF e mistos: só os bytes esperados mudam.
  - `canarios` aberto sem confiança, com um arquivo de cada linguagem aberto e editado e F2, formatar e correção acionados, depois de todos os servidores em "pronto": nenhum canário existe e o monitor de rede registra zero. Controle positivo: em cópia confiável, os canários da configuração do ESLint, do Tailwind e do TypeScript do projeto disparam; os de executáveis falsos na raiz não disparam.
  - Servidor substituto hostil: nenhuma edição fora do projeto, nada abre, HTML como texto.
  - Memória: 5 projetos TypeScript ativos (o real e quatro cópias de `ts6`, uma aba aberta em cada) abaixo de 4 GB; com 4 inativos encerrados, abaixo de 1,5 GB. Orçamento total com os terminais do plano 01: abaixo de 6 GB.
- [ ] **Passo 3:** preencher `RESULTADO.md` com os números, a memória e o número de processos por servidor, e o que cada servidor pediu ao intermediário. Os tetos de CA-15.9 e CA-D.7 são os picos medidos × 1,5.

### Tarefa 6: Decisão

- [ ] **Passo 1:** todos os critérios passaram: registrar em `decisoes.md` "D-083 e D-085 confirmadas", os tetos, o caminho das correções rápidas e o resultado do fim de linha. Seguir para a fatia 03.
- [ ] **Passo 2:** algum falhou: parar. Levar ao Eduardo o item, o número medido e as alternativas: ajustar o critério (decisão dele); trocar a peça que falhou; tirar a linguagem da v1; ou trocar o editor para Monaco com cliente de linguagem, com o custo e o efeito no visual descritos na `visao.md`. Nenhuma tela do editor é feita antes da resposta.
- [ ] **Passo 3:** copiar `RESULTADO.md`, `casos.json`, `inventario.json` e o roteiro para `docs/produto/auditorias/<data>-prova-inteligencia/`; mover o servidor substituto e os geradores de projeto para `testes/apoio/`; apagar o resto de `provas/inteligencia/`. Commit `docs(prova): resultado da prova da inteligência de linguagem`.
