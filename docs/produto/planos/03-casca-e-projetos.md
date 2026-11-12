# Mimic — Casca da janela e projetos (fatia 02) — Plano de implementação

Versão 2, revista pela auditoria do `produto-qa` e do `produto-arquiteto` (`auditorias/2026-11-12-plano-fatia-02.md`), com as decisões D-104 a D-111. A versão 1 (commit 747a9da) foi escrita depois da D-103.

> **Para quem executa:** SUB-SKILL OBRIGATÓRIA: `superpowers:subagent-driven-development`, com `superpowers:test-driven-development`. Os passos usam caixas (`- [ ]`).

**Objetivo:** pôr dentro do Mimic a casca do mockup aprovado (`docs/produto/mockups/telas-v1.html`): barra de título própria com o seletor de visão, barra de projetos, área principal com Editor, Terminal e Dividir, regiões e foco, e o ciclo de vida do projeto (abrir, recusar, trocar, fechar, reabrir, indisponível, configurar), com os dados gravados e os avisos.

**Arquitetura:** regra de projeto num serviço do principal (`ServicoDeProjetos`), independente do transporte, sobre o `Armazem` de `projetos.json` (formato 2). A conferência de existência das pastas roda numa sonda descartável (D-106); toda outra E/S de pasta de projeto feita pelo principal passa por um ponto único com prazo de 2 s que devolve `TEMPO_ESGOTADO` e deixa a pasta indisponível (D-105). A interface só fala com o serviço pelos canais gerados, nunca envia caminho, e mostra o estado que o principal publica; visão e divisória mudam na tela na hora e são gravadas em segundo plano (D-108). Árvore, editor e terminal desta fatia são o mínimo para a casca funcionar: a árvore lista o primeiro nível da pasta, o editor mostra a orientação de R-03.12 como texto e o terminal continua sendo a área provisória da fundação; cada um é substituído pela fatia dona.

**Stack:** a do plano 01 (Electron 45.3.0, React 19.3.1, TypeScript 6.0.3, zod 4.6.7, Vitest 5.1.0, @playwright/test 1.65.0). Dependência nova: `axe-core` (já prevista na stack do plano 01, ainda não instalada), com versão exata e licença conferida na tarefa 3.

**Spec:** `docs/produto/spec.md` (v3.4): F-01, F-06 (R-06.1 a R-06.16), F-07, RG-2, RG-5, CA-G.9. Decisões: D-049, D-050, D-051, D-055, D-064, D-071, D-073 a D-076, D-080, D-087, D-097, D-103 a D-111. Índice: `planos/00-indice.md` (fatia 02).

**Fecha:** CA-01.1, CA-01.3, CA-01.4, CA-01.5, CA-01.6, CA-01.9, CA-01.10, CA-01.12, CA-07.1, CA-07.2, CA-07.3, CA-07.4, CA-07.5, CA-G.9, CA-06.8. **Testa antes de fechar** (cláusulas antecipadas, no manifesto com a fatia que as fecha): CA-06.9, CA-06.10, CA-D.2, CA-D.3, CA-D.4 (fatias 05, 10 e 11), CA-C.2 (fatia 08), e parte de R-07.1 e R-01.13 (fatia 07, D-104).

## Dependências e ordem

- Antes desta fatia: tarefas 13 e 11 do plano 01, revisadas. Da tarefa 13 este plano consome, pelo caminho do compartilhado, `src/compartilhado/estilo/` (TS puro): `PALETA`, `NEUTRO`, `TOKENS`, `DERIVADOS`, `contraste`, `misturar`, `resolverCor`; `src/interface/estilo/tokens.ts` só reexporta. De `tokens.md`: a tabela de 800 px e os 16 componentes com 7 estados. Da tarefa 11: `registrar` e `registrarErro`.
- As tarefas 1, 2 e 3 deste plano são as tarefas 12, 14 (parte A, D-111) e 15 do plano 01, trazidas para cá (D-103), com os acréscimos desta fatia marcados como "Acréscimo". A parte B da tarefa 14 (`estados`, `grande`, `markdown`, `git:*`) fica no plano 01 e é feita antes da fatia 03. A fundação continua sem fechar enquanto faltarem as tarefas 6, 7, 14 parte B e 16.
- Não entram: tarefa 6 (CA-01.7 é da fatia 05), tarefa 7 (fatia 11), tarefa 16 (o teste do teste desta fatia está na tarefa 16 daqui).

## Restrições globais

- Valem todas as do plano 01 (`01-fundacao.md`, "Restrições globais"): a interface nunca envia caminho absoluto, só `projetoId` + `pastaId` + caminho relativo (D-050); `fs` e `fs/promises` só em `src/principal/arquivos/` e `src/principal/dados/` (regra de lint); log só pelo `registrar` da tarefa 11, nunca com nome de projeto, caminho completo nem conteúdo.
- Fronteiras de importação (regra `no-restricted-imports`, tarefa 4): `src/compartilhado/` não importa `src/principal/` nem `src/interface/`; `src/interface/` não importa `src/principal/`; `src/sonda/` só importa `src/compartilhado/` e `src/principal/arquivos/verificar-pasta.ts`.
- Toda E/S de pasta de projeto feita pelo principal passa por `comPrazo` (tarefa 1) com 2 s; estourou, devolve `TEMPO_ESGOTADO` e o serviço marca o projeto indisponível (D-105). Risco residual aceito: a chamada presa continua ocupando uma linha do threadpool até o Windows desistir.
- Projeto só entra pelo seletor de pasta aberto pelo principal (`Sistema.escolherPasta`) ou pelo `projetos.json` validado (D-050). Nenhum canal recebe caminho para abrir projeto.
- Diálogos, menus e tooltips desenhados na interface, nunca nativos; diálogo com foco inicial na ação segura, Esc cancela e o foco volta à origem.
- Textos de interface exatamente os da spec e da D-104, num lugar só (`src/compartilhado/textos.ts`); `<motivo>` só por `motivoDe`. Texto que vem do usuário ou do disco é sempre texto: nada de `dangerouslySetInnerHTML`, `innerHTML` nem estilo montado com valor do disco.
- Cores só por variável de `tokens.css` ou por `TOKENS` do compartilhado; toda cor derivada do projeto sai de `--pc`; sem projeto ativo, `--pc` é `NEUTRO`. O teste `cores-literais.test.ts` (tarefa 9) proíbe cor literal fora dos arquivos de tokens.
- Todo estado selecionado tem um segundo sinal além da cor (R-06.2); alerta é exclamação.
- Nenhum controle sem efeito na tela (D-104): "Configurações" só entra na barra na fatia 07; "Novo terminal" e as dicas do editor aparecem como texto até as fatias 05 e 06. R-07.1 e R-01.13 ficam parciais nesta fatia, marcados assim no manifesto.
- Atalho com Ctrl nunca dispara com Alt ou AltGr (R-06.7); teclas por `KeyboardEvent.code`.
- Testes com entrada real do sistema (mouse e teclado por `SendInput`) ficam no grupo `entrada-real` (projeto próprio do Playwright, `testes/entrada-real/`), fora da etapa ponta a ponta, rodado só no `verificar:entrega` com a máquina ociosa; antes de cada entrada o apoio confere que a janela do Mimic é a de primeiro plano e a que está sob o ponto, senão aborta sem clicar.
- Testes de tempo levam `@tempo` no título: os do Playwright entram na repetição do `verificar:entrega` que já existe; os do Vitest são rodados 5 vezes ali (`vitest run --project integracao -t @tempo`, acrescentado na tarefa 6).
- Cada teste de critério leva no título o ID e a cláusula (`CA-01.3: ...`) e entra em `testes/criterios.json` na mesma tarefa, com arquivo, título exato, tipo e fatia. Cada estado de tela novo é registrado com `registrarEstado(2, nome, preparar)` na tarefa que o cria e listado em `testes/estados-esperados.json`.
- Teto de memória: se a prova de carga com a casca passar do teto registrado na D-101, o teto não muda; o resultado vai ao Eduardo.
- Commits `tipo(escopo): descrição` em pt-BR, sem coautoria, sem push.

## Foco de revisão

1. Pasta de rede que não responde (ou unidade mapeada caída), na partida, em "Tentar de novo" repetido, ao abrir e ao listar a árvore: o principal, a interface e os outros projetos continuam respondendo; a sonda presa é descartada; a leitura com prazo deixa o projeto indisponível. Tarefas 1, 6 e 8.
2. "Abrir projeto" acionado duas vezes seguidas e a mesma pasta chegando em dois pedidos ao mesmo tempo, inclusive enquanto a partida ainda verifica: um seletor só e um projeto só. Tarefas 1, 7 e 9.
3. Fechar ou remover o projeto ativo, e fechar o último: o seguinte vira ativo (se era o último da barra, o anterior); sem nenhum, a tela inicial com o foco em "Abrir projeto" (D-104). Tarefas 7 e 14.
4. Nome de exibição com HTML, emoji composto, forma decomposta (NFD), marca de direção ou só caracteres invisíveis, digitado ou vindo do disco: aparece como texto, conta por caractere visível, nunca passa de 40 e as iniciais seguem R-01.5. Tarefas 4, 5, 11 e 13.
5. `projetos.json` lido como "versão mais nova" ou "ilegível": abrir, renomear, trocar de cor e de projeto funcionam em memória, nada é gravado por cima e o aviso aparece uma vez. Tarefas 7 e 15.

---

### Tarefa 1: Módulo de sistema — escolher pasta, mostrar no Explorer, abrir link (tarefa 12 do plano 01)

Conteúdo da tarefa 12 do plano 01; os acréscimos desta fatia estão marcados.

**Arquivos:**
- Criar: `src/principal/sistema/sistema.ts`, `src/principal/sistema/sistema-de-teste.ts` (só no artefato de teste)
- Testes: `src/principal/sistema/sistema.test.ts`, `testes/artefato-diario/sem-substitutos.test.ts`
- Acréscimo, criar: `src/principal/arquivos/prazo.ts`, `src/principal/arquivos/conferir-pasta-local.ts`, `testes/apoio/fotografia-appdata.ts`, `testes/apoio/preparacao-global-vitest.ts`; testes `src/principal/arquivos/prazo.test.ts`, `testes/integracao/arquivos/conferir-pasta-local.test.ts`, `testes/integracao/sistema/explorer-cmd.test.ts`
- Acréscimo, modificar: `testes/apoio/preparacao-global.ts` (usa `fotografia-appdata.ts`), `vitest.config.ts` (`globalSetup` do projeto `integracao`)

**Interfaces:**
- Produz: `interface Sistema { escolherPasta(): Promise<string | null>; mostrarNoExplorer(caminhoReal: string): Promise<Resultado<void>>; abrirLink(url: string): Promise<Resultado<void>> }`. `abrirLink` só aceita URL absoluta `http:` ou `https:`, sem usuário e senha, até 2.048 caracteres; `mostrarNoExplorer` confere que é pasta local e não monta linha de comando; um só seletor de pasta por vez.
- Produz: no artefato de teste, `window.mimicTeste.sistema`: `proximaPasta(caminho | null)`, `chamadas(): Array<{ acao: string; valor: string }>`.
- Acréscimo: `comPrazo<T>(operacao: (sinal: AbortSignal) => Promise<Resultado<T>>, limiteMs = 2000): Promise<Resultado<T>>` (estourou: `TEMPO_ESGOTADO`, o sinal é abortado, o resultado tardio é descartado e registrado no log com a duração).
- Acréscimo: `conferirPastaLocal(caminho: string): Promise<Resultado<string>>` em `src/principal/arquivos/`: recusa UNC e `\\?\` sem tocar o disco; `lstat` sem seguir link, exige pasta (`isDirectory()` e não `isSymbolicLink()`), senão `NAO_ENCONTRADO`; com `comPrazo`. Devolve o caminho com barra final.
- Acréscimo: `criarSistema(janela: () => BrowserWindow | null, abrirNoShell = shell.openPath): Sistema`. `escolherPasta` usa `dialog.showOpenDialog(janela, { properties: ['openDirectory'] })`; a segunda chamada enquanto a primeira está aberta devolve a mesma promessa. `mostrarNoExplorer` usa `conferirPastaLocal` e chama `abrirNoShell` com o caminho de barra final (a barra faz o Windows recusar o caminho se ele virar arquivo entre a conferência e a abertura). O substituto de teste troca só a chamada ao shell e a do seletor e ganha `segurarSeletor()` e `liberarSeletor(caminho | null)` em `window.mimicTeste.sistema`, para provar o seletor único com o diálogo ainda aberto.
- Acréscimo: `fotografia-appdata.ts` exporta a fotografia de `%APPDATA%\Mimic`, `Mimic-dev` e `Electron` que hoje mora em `preparacao-global.ts`; `preparacao-global-vitest.ts` a usa no projeto `integracao` do Vitest e falha se algo mudou (CA-G.10).

- [ ] **Passo 1:** `sistema.test.ts`: `abrirLink` recusa `file:`, `javascript:`, `data:`, `ms-msdt:`, `search-ms:`, UNC, `mimic:` e URL com credencial, e aceita `https://exemplo.invalid/a`; `mostrarNoExplorer` recusa arquivo e caminho de rede; duas chamadas simultâneas de `escolherPasta` abrem um seletor. Acréscimo: com `abrirNoShell` falso, a pasta `a, b & c` chega com a barra final; arquivo no lugar da pasta não chama `abrirNoShell`.
- [ ] **Passo 2:** `sem-substitutos.test.ts`: o asar de uso diário não contém `sistema-de-teste`.
- [ ] **Passo 3:** acréscimo, `prazo.test.ts` (relógio falso): operação de 2.001 ms → `TEMPO_ESGOTADO` e o sinal abortado; de 1.999 ms → o resultado dela. `conferir-pasta-local.test.ts` (pasta temporária, ACL restaurada em `finally`): pasta → ok com barra final; arquivo sem extensão e nome cujo único irmão é `nome.cmd` → `NAO_ENCONTRADO`; junção → `NAO_ENCONTRADO`; `\\servidor\x` → recusado sem chamada ao disco (espião).
- [ ] **Passo 4:** acréscimo, `explorer-cmd.test.ts` (com `comElectron` e o `shell.openPath` real): a pasta `loja` trocada por um arquivo `loja` com conteúdo de script e um `loja.cmd` ao lado, ambos gravando um marcador ao rodar; `mostrarNoExplorer` devolve erro; e `shell.openPath('<pasta>\\loja\\')` chamado diretamente também não roda nada: depois de 2 s o marcador não existe.
- [ ] **Passo 5:** rodar (falham), implementar, rodar (passam). Commit `feat(sistema): ponto único de pasta, Explorer e link, com prazo`.

### Tarefa 2: Dados de teste e montador de cenário — parte A (tarefa 14 do plano 01)

Parte A da tarefa 14 do plano 01 (D-111): o que esta fatia usa. A parte B continua no plano 01.

**Arquivos:**
- Criar: `testes/dados/gerar.mjs`, `testes/dados/README.md`, `testes/apoio/projeto-de-teste.ts`, `testes/apoio/dados-do-mimic.ts`, `testes/apoio/montador.ts`
- Testes: `testes/meta/dados-de-teste.test.ts`, `testes/meta/montador.test.ts`

**Interfaces:**
- Produz: `criarProjeto(tipo: 'basico' | 'estados' | 'grande' | 'hostil' | 'markdown' | `git:${string}`, opcoes?: { somenteLeitura?: boolean }): Promise<{ pasta: string; limpar(): Promise<void> }>`, com a assinatura inteira já agora; nesta parte só `basico` e `hostil` são gerados (os itens das listas 1 a 6 da Parte 4 de `auditorias/2026-11-11-gaps-spec-v1-qa-integral.md` que cabem neles), e os demais tipos lançam "gerado na parte B".
- Produz: `criarDadosDoMimic(cenario: 'vazio' | '3-projetos' | '5-projetos' | '9-projetos' | 'pasta-inexistente' | 'corrompido' | 'janela-fora' | 'icone-invalido' | 'autosave-desligado', pastaDados: string): Promise<{ pastas: string[] }>`, gravando o formato atual de `projetos.json` com pastas reais criadas por `criarProjeto('basico')`.
- Produz: `registrarEstado(fatia: number, nome: string, preparar: (janela: Page) => Promise<void>): void` e `estadosDaFatia(fatia: number)`. A lista dos estados do vocabulário da spec (aba, projeto, terminal, diálogos, painel) fica em `testes/estados-esperados.json`, cada um com a fatia que o entrega.

- [ ] **Passo 1:** `dados-de-teste.test.ts`: uma asserção por item de `basico` e `hostil` (nomes hostis do corpus, CRLF com BOM começa com `EF BB BF` e tem `0D 0A`); cada cenário de `criarDadosDoMimic` passa no esquema atual e tem as pastas no disco (menos as de `pasta-inexistente`); o gerador registra em `testes/dados/README.md` o que não é gerável nesta máquina.
- [ ] **Passo 2:** `montador.test.ts`: falha se um estado de `estados-esperados.json` de fatia já fechada (ou da fatia em fechamento, tarefa 3) não tiver montagem registrada.
- [ ] **Passo 3:** rodar (falham), implementar, rodar (passam). Commit `test(dados): geradores básicos e montador de cenário`.

### Tarefa 3: Manifesto de critérios e rastreador de telas (tarefa 15 do plano 01)

Conteúdo da tarefa 15 do plano 01; os acréscimos estão marcados.

**Arquivos:**
- Criar: `testes/criterios.json`, `docs/produto/planos/estado.json`, `scripts/gerar-matriz.mjs`, `testes/meta/cobertura-criterios.test.ts`, `testes/apoio/rastreador.ts`, `testes/apoio/pagina-com-defeitos.html`, `testes/e2e/fundacao/rastreador.spec.ts`
- Acréscimo, modificar: `package.json` e `package-lock.json` (`axe-core` com versão exata), `scripts/licencas.mjs` (se a licença precisar de entrada), `docs/produto/decisoes.md` (versão fixada)

**Interfaces:**
- Produz: `criterios.json`: `{ [ca: string]: { fechaNaFatia: number; clausulas: Array<{ texto: string; tipo: 'unitario' | 'integracao' | 'e2e' | 'entrada-real' | 'artefato-diario' | 'longo' | 'manual'; arquivo: string; titulo: string; fatia: number; parcial?: string }> } }`, com as regras do índice. `gerar-matriz.mjs` produz a matriz critério, cláusula, teste e resultado para a evidência da auditoria.
- Produz: `rastrear(janela, estados, larguras: number[]): Promise<Achado[]>`, com `type Achado = { estado: string; largura: number; tipo: 'axe' | 'sem-nome' | 'sem-efeito' | 'sem-resposta-ao-foco' | 'sem-resposta-ao-mouse' | 'rolagem-horizontal' | 'texto-cortado' | 'erro-de-console' | 'violacao-de-politica'; alvo: string }`. Aciona cada elemento interativo e registra efeito (mudança de DOM, foco ou chamada da API).
- Acréscimo: a variável `MIMIC_FATIA_FECHANDO=<n>` faz `cobertura-criterios.test.ts` e `montador.test.ts` tratarem a fatia `n` como fechada, sem mexer em `estado.json`. O rastreador remonta o estado (`preparar` de novo, reabrindo o Mimic quando o estado exigir) depois de cada acionamento que muda o estado; o seletor de pasta substituto devolve `null` durante o rastreio; as larguras rodam com as alturas 800 × 500, 1280 × 800 e 1920 × 1080.

- [ ] **Passo 1:** preencher `criterios.json` para os critérios do plano 01, cláusula por cláusula, e as entradas dos demais com `fechaNaFatia` do índice; acréscimo: as cláusulas da fatia 02, as antecipadas (com a fatia que as fecha) e as parciais de R-07.1 e R-01.13 (`parcial: "D-104"`), com o arquivo e o título que este plano define; `estado.json` com nenhuma fatia fechada.
- [ ] **Passo 2:** `cobertura-criterios.test.ts`, com as regras do índice. Autoteste: com um manifesto de exemplo contendo um teste pulado, um sem asserção e uma cláusula sem teste numa fatia marcada como fechada, o verificador acusa os três; acréscimo: o mesmo manifesto com a fatia só em `MIMIC_FATIA_FECHANDO` também acusa os três.
- [ ] **Passo 3:** `rastreador.spec.ts`: sobre `pagina-com-defeitos.html` (botão sem efeito, campo sem rótulo, erro de console, violação do axe, rolagem horizontal em 800 px, texto cortado sem reticências), o rastreador acusa os seis; sobre a janela da fundação em 800, 1280 e 1920, zero achados.
- [ ] **Passo 4:** rodar (falham), instalar `axe-core` (estável mais recente com pelo menos duas semanas, sem `^`), conferir a licença, implementar, rodar (passam). Commit `test(meta): manifesto de critérios e rastreador`.

### Tarefa 4: Regras puras do projeto — iniciais, próxima cor e nome

**Arquivos:**
- Criar: `src/compartilhado/projetos/cores.ts`, `src/compartilhado/projetos/regras.ts`, `src/compartilhado/textos.ts`
- Modificar: `src/principal/dados/esquemas.ts` (importa `CORES_DE_PROJETO` de `cores.ts`), `eslint.config.js` (fronteiras de importação)
- Testes: `src/compartilhado/projetos/regras.test.ts`, `src/compartilhado/projetos/CA-07.5.test.ts`, `testes/meta/fronteiras.test.ts`

**Interfaces:**
- Produz: `CORES_DE_PROJETO` e `type CorDeProjeto` em `cores.ts`.
- Produz: `iniciais(nome: string): string` (R-01.5): normaliza em NFC; os dois primeiros grafemas alfanuméricos (`\p{L}` ou `\p{N}`), cada um em maiúsculas pt-BR (`ß` vira `SS`, aceito); com um só, um; sem nenhum, os dois primeiros grafemas visíveis.
- Produz: `proximaCor(emUso: readonly CorDeProjeto[]): CorDeProjeto` (R-01.6: menor chave livre; com as 8 em uso, a menos usada, empate pela menor chave).
- Produz: `LIMITE_DO_NOME = 40`; `limparNome(texto)` (NFC; remove `\p{Cc}` e as marcas de direção U+202A a U+202E e U+2066 a U+2069); `contarVisiveis(texto)` (grafemas por `Intl.Segmenter`); `validarNome(texto): { ok: true; nome: string } | { ok: false; erro: 'vazio' | 'longo' }` (aplica `limparNome`, tira os espaços das pontas; `vazio` sem grafema fora de `\p{White_Space}` e `\p{Cf}`; `longo` acima de 40); `nomeSeguro(nome: string, pasta: string): string` (D-109: `limparNome`, pontas, corta em 40 grafemas; sem grafema visível, o último componente da pasta tratado igual; sem nada, `'Projeto'`).
- Produz: `textos.ts` com os textos de F-01, F-07 e D-104 como funções e constantes: `recusaDePasta(caminho, motivo)` e os quatro motivos de R-01.4, `PASTA_EM_REDE`, `semLeitura(caminho)` ("Não foi possível ler <caminho>: acesso negado"), `pastaIndisponivel(caminho, motivo)`, `LISTA_REINICIADA`, `CONFIGURACOES_REINICIADAS`, `falhaAoGravarDados(motivo)`, `DADOS_VERSAO_MAIS_NOVA`, `dadosIlegiveis(motivo)`, `DADOS_DESCARTADOS` (os três da D-104), `NOME_OBRIGATORIO`, `ABRA_UMA_PASTA`, `PASTA_VAZIA = 'Pasta vazia'`, `ACESSO_NEGADO_NA_ARVORE = 'Acesso negado'` (R-02.9).
- Produz: regra `no-restricted-imports` das "Restrições globais".

- [ ] **Passo 1:** `CA-07.5.test.ts`: `.github` → `GI`, `_old` → `OL`, `x` → `X`, `my app` → `MY`; e `Loja` → `LO`, `ação` (NFC e NFD) → `AÇ`, `🚀🔥` → `🚀🔥`, `👨‍👩‍👧x` → `X`.
- [ ] **Passo 2:** `regras.test.ts`: `proximaCor([])` = `c1`; `['c1','c3']` → `c2`; as 8 uma vez → `c1`; as 8 com `c1` e `c2` duas vezes → `c3`. `validarNome('  Loja  ')` → `Loja`; `''`, `'   '`, `'\u200B'` → `vazio`; 40 letras passa e 41 → `longo`; `'👨‍👩‍👧'` conta 1; `'a\u202Eb'` vira `ab`; `'<b>x</b>'` passa igual. `nomeSeguro('N'.repeat(1_000_000), 'C:\\p\\loja')` tem 40 grafemas; `nomeSeguro('\u200B', 'C:\\p\\loja')` = `loja`; `nomeSeguro('', 'C:\\p\\\u200B')` = `Projeto`.
- [ ] **Passo 3:** `fronteiras.test.ts`: o ESLint acusa um arquivo de exemplo em `src/compartilhado/` importando `src/principal/` e um em `src/interface/` importando `src/principal/`, e nada acusa no código atual.
- [ ] **Passo 4:** rodar (falham), implementar, rodar (passam). Commit `feat(projetos): iniciais, próxima cor, nome e fronteiras de importação`.

### Tarefa 5: Formato 2 de `projetos.json`, campos descartados e carga saneada

**Arquivos:**
- Criar: `src/compartilhado/projetos/interface-do-projeto.ts`
- Modificar: `src/principal/dados/esquemas.ts`, `src/principal/dados/migracoes.ts`, `src/principal/dados/armazem.ts`, `src/principal/dados/dados-do-mimic.ts`, `testes/apoio/dados-do-mimic.ts` (grava o formato 2), `docs/produto/decisoes.md`
- Testes: `src/principal/dados/esquemas.test.ts`, `src/principal/dados/migracoes.test.ts`, `src/principal/dados/armazem.test.ts`, `src/principal/dados/carga-de-projetos.test.ts`

**Interfaces:**
- Produz, em `interface-do-projeto.ts` (zod, sem Node): `EsquemaInterfaceDoProjeto` e `type InterfaceDoProjeto = { visao: 'editor' | 'terminal' | 'dividir'; arvore: { editor: boolean; terminal: boolean; dividir: boolean }; divisoria: number | null }`, cada campo com `.catch` para o padrão `{ visao: 'editor', arvore: { editor: true, terminal: false, dividir: false }, divisoria: null }` (padrões do mockup aprovado). `divisoria` é a fração da área principal ocupada pelo editor em Dividir, de 0,05 a 0,95; os limites de 320 px de cada lado são aplicados na tela, não na gravação.
- Produz: `VERSAO_PROJETOS = 2`. Projeto ganha `aberto: boolean` (`.catch(true)`; fechado e removido ficam `false` e guardam nome e cor por pasta, D-064) e `interface: InterfaceDoProjeto`; cada pasta ganha `ultimaChave: string | null` (D-107, `.catch(null)`); `nomeExibicao` passa a `z.string().catch('')` e é saneado por `nomeSeguro` na carga; `cor` passa a `z.enum(CORES_DE_PROJETO).nullable().catch(null)`.
- Produz: `MIGRACOES_PROJETOS[1]`: 1 → 2, acrescenta `aberto: true`, a `interface` padrão e `ultimaChave: null`, preserva campo desconhecido.
- Produz: `Armazem.ler()` devolve também `descartados: string[]`: os caminhos (como `projetos[2].cor`) em que o valor lido difere do valor depois do esquema, por comparação estrutural do bruto com o resultado, sem registrar valores.
- Produz: `sanearProjetos(lido: Projetos, descartados: string[]): { projetos: Projetos; descartados: string[]; mudou: boolean }` em `src/principal/dados/carga-de-projetos.ts`, com uma regra por caso: projeto aberto sem pasta válida (`pastas: []`) → `aberto: false`; id repetido → fica o primeiro, o seguinte é tirado; mesma pasta em dois abertos → o segundo vira `aberto: false`; pasta de um aberto dentro da de outro aberto → o que vem depois na ordem vira `aberto: false` (as duas comparações em níveis, pela D-107: com `ultimaChave` dos dois lados, só as chaves; senão, o caminho de exibição sem caixa); nome saneado por `nomeSeguro`; cor nula de projeto aberto → regra única da cor (abaixo); `projetoAtivoId` inexistente ou fechado → `null` (o serviço aplica R-01.7). Cada caso acrescenta o caminho em `descartados`. A pasta de dados do Mimic gravada como projeto é tratada no serviço, que conhece a chave dela.
- **Regra única da cor** (vale nas tarefas 5, 7 e 15): projeto aberto com cor nula recebe a menor cor livre entre as cores válidas dos abertos, atribuída em ordem da barra, contando as já atribuídas; com as 8 em uso, `proximaCor`.
- Decisões a registrar: D-107 (última chave conhecida da pasta).

- [ ] **Passo 1:** `esquemas.test.ts`: cor `"red;background:url(x)"` vira `null` e os demais campos do projeto ficam; `visao: "x"` volta a `editor` e `arvore.terminal` lido fica; `divisoria: -5` e `divisoria: 3` viram `null`; projeto sem `aberto` lê como aberto.
- [ ] **Passo 2:** `armazem.test.ts`: dado com cor inválida no segundo projeto devolve `descartados: ['projetos[1].cor']`; dado limpo devolve `[]`; o valor descartado não aparece no log.
- [ ] **Passo 3:** `carga-de-projetos.test.ts`, um caso por regra: cor nula entre `c1` e `c2` → `c3`; duas nulas com `c1` em uso → `c2` e `c3`; `pastas: []`; id repetido; pasta repetida; projetos aninhados; nome de 1 MB → 40 grafemas; nome invisível → nome da pasta; ativo fechado → `null`; cada caso aparece em `descartados` e `mudou` é verdadeiro.
- [ ] **Passo 4:** `migracoes.test.ts`, a partir de cada versão anterior (CA-G.9): dados da versão 1 com dois projetos viram versão 2 com os mesmos ids, nomes, cores e ordem; a cópia `projetos.v1.json` existe antes e é igual ao original; a versão 0 fictícia do teste existente passa por 0 → 1 → 2.
- [ ] **Passo 5:** rodar (falham), implementar, atualizar `criarDadosDoMimic` para o formato 2, rodar (passam). Registrar a D-107. Commit `feat(dados): formato 2 de projetos, campos descartados e carga saneada`.

### Tarefa 6: Sonda de pastas — conferência de existência com limite de 2 segundos

**Arquivos:**
- Criar: `src/principal/arquivos/verificar-pasta.ts`, `src/sonda/index.ts`, `src/principal/projetos/sonda.ts`
- Modificar: `electron.vite.config.ts` (entrada `sonda`), `testes/apoio/electron-arnes.ts` (entrada `sonda` no pacote, como `terminais` e `vigia`), `scripts/verificar.mjs` (repetição dos testes `@tempo` do Vitest no `verificar:entrega`), `docs/produto/decisoes.md`
- Testes: `testes/integracao/arquivos/verificar-pasta.test.ts`, `testes/integracao/projetos/sonda.test.ts`, `testes/integracao/projetos/rede-inalcancavel.test.ts`

**Interfaces:**
- Produz: `verificarPasta(caminho: string): Promise<ResultadoDaVerificacao>`, com `type ResultadoDaVerificacao = { estado: 'disponivel'; chave: string; exibicao: string } | { estado: 'indisponivel'; codigo: CodigoErro }`: `chaveCanonica`, `stat` (pasta, senão `NAO_ENCONTRADO`) e `opendir` com uma leitura (`ACESSO_NEGADO` quando negada).
- Produz: `class Sonda { verificar(caminho: string, limiteMs = 2000): Promise<ResultadoDaVerificacao>; encerrar(): void }` no principal. Roda num `utilityProcess` (`src/sonda/index.ts`), com o ambiente do principal mais `UV_THREADPOOL_SIZE=16`. Regras: não sobe sem pedido; pedido para um caminho que já tem verificação em andamento junta-se a ela; cada pedido tem limite próprio e, estourado, devolve `{ estado: 'indisponivel', codigo: 'TEMPO_ESGOTADO' }`; com pedido estourado e nenhum outro em andamento, o processo é encerrado e o próximo pedido sobe outro; ociosa por 30 s, a sonda encerra; `encerrar()` é chamado no `before-quit`. Mensagens validadas por zod nos dois lados.
- Produz: no artefato de teste, `MIMIC_TESTE_PASTAS_MUDAS` (JSON, lista de caminhos), lida só sob `__MIMIC_TESTE__` pela sonda: esses caminhos nunca respondem.
- Decisão a registrar: D-106 (sonda como processo descartável, só para a conferência de existência, D-105).

- [ ] **Passo 1:** `verificar-pasta.test.ts` (pasta temporária; ACL restaurada em `finally`): pasta existente → `disponivel` com a chave de `chaveCanonica`; apagada → `NAO_ENCONTRADO`; trocada por arquivo → `NAO_ENCONTRADO`; com leitura negada por `icacls` → `ACESSO_NEGADO`.
- [ ] **Passo 2:** `sonda.test.ts` (com `comElectron`; a sonda é aquecida com uma verificação antes de medir): `@tempo` cinco caminhos mudos e uma pasta local pedidos juntos: a local responde em até 500 ms e os cinco devolvem `TEMPO_ESGOTADO` entre 2.000 e 2.500 ms; depois disso não há processo de sonda que não esteja encerrando, e uma nova verificação local responde; vinte "Tentar de novo" seguidos num caminho mudo deixam no máximo um processo de sonda vivo e não encerrando; dois pedidos do mesmo caminho pendente geram uma mensagem à sonda; com relógio falso, 30 s ociosa encerra o processo; mensagem com campo desconhecido é recusada; a sonda sobe com o `PATH` do principal.
- [ ] **Passo 3:** `rede-inalcancavel.test.ts` (com `comElectron`; o processo do Mimic de teste toca `\\192.0.2.1`, o que fica limitado a este teste e é declarado na evidência): `@tempo` `Sonda.verificar('\\\\192.0.2.1\\mimic-teste')` devolve `indisponivel`, com qualquer código, em até 2.500 ms, e uma verificação local feita durante ela responde em até 500 ms.
- [ ] **Passo 4:** rodar (falham), implementar, rodar (passam). Registrar a D-106. Commit `feat(projetos): sonda de pastas com limite de tempo`.

### Tarefa 7: Serviço de projetos

**Arquivos:**
- Criar: `src/principal/projetos/servico.ts`, `src/principal/projetos/tipo-de-unidade.ts`, `src/compartilhado/projetos/visao.ts`
- Modificar: `docs/produto/decisoes.md`
- Testes: `src/principal/projetos/servico.test.ts`, `testes/integracao/projetos/tipo-de-unidade.test.ts`, `testes/integracao/projetos/mesma-pasta.test.ts`, `src/principal/arquivos/canonico.test.ts` (casos novos)

**Interfaces:**
- Consome: `Armazem<Projetos>` e `sanearProjetos` (tarefa 5), `Sonda` (tarefa 6), `proximaCor`, `validarNome`, `nomeSeguro`, `textos` (tarefa 4), `chaveCanonica`, `normalizarParaExibicao`, `estaDentro`, `comPrazo` (tarefa 1), `Supervisor.listar` e `Supervisor.encerrar`.
- Produz, em `visao.ts`: `type EstadoDoProjeto = 'verificando' | 'disponivel' | 'indisponivel'`; `type ProjetoNaBarra = { id: string; pastaId: string; nome: string; cor: CorDeProjeto; caminho: string; estado: EstadoDoProjeto; motivo: string | null; interface: InterfaceDoProjeto }` (`caminho` só para exibição); `type VisaoDosProjetos = { projetos: ProjetoNaBarra[]; ativoId: string | null }`; `type Aviso = { id: string; nivel: 'erro' | 'aviso'; texto: string }`.
- Produz: `class ServicoDeProjetos` com `constructor(deps: { armazem: Armazem<Projetos>; inicial: Projetos; descartados: string[]; somenteMemoria: boolean; sonda: Pick<Sonda, 'verificar'>; tipoDeUnidade(chave: string): Promise<'fixa' | 'removivel' | 'rede' | 'desconhecida'>; chaveDaPastaDeDados: string; terminais: Pick<Supervisor, 'listar' | 'encerrar'>; avisar(aviso: Omit<Aviso, 'id'>): void; novoId(): string })` e os métodos `visao()`, `aoMudar(fn): () => void`, `iniciar(): Promise<void>`, `abrirCaminho(caminho): Promise<Resultado<{ projetoId: string } | null>>` (`null` = recusado ou não lido, com aviso), `ativar(id)`, `fechar(id)`, `removerDaLista(id)`, `renomear(id, nome)`, `mudarCor(id, cor)`, `localizar(id, caminho)`, `tentarDeNovo(id)`, `guardarInterface(id, parcial)`, `marcarIndisponivel(id, codigo)`, todos `Promise<Resultado<void>>` com `NAO_ENCONTRADO` para id desconhecido ou fechado, e `raizDe(projetoId, pastaId): string | null` (caminho real, só de projeto aberto e disponível).
- Regras fixadas aqui:
  - Partida (R-01.7, R-01.10): aplica `sanearProjetos`; cada projeto aberto começa `verificando`; cada verificação tem um número de geração por projeto, e resultado de geração antiga é descartado; se o ativo gravado der indisponível e o usuário ainda não trocou de projeto, ativa o primeiro disponível na ordem da barra; nenhum projeto é removido sozinho; projeto cuja chave é a pasta de dados do Mimic ou está dentro dela vira `aberto: false` e entra em `descartados`.
  - `abrirCaminho`: fila única; espera as verificações da partida em andamento (cada uma já limitada a 2 s); verifica a pasta pela sonda: `ACESSO_NEGADO` → aviso `semLeitura`; outro código → aviso da pergunta 1 de "Perguntas abertas"; nenhum projeto criado. Recusas (função única `motivoDeRecusa(chave)`, usada também por `localizar`), nesta ordem: raiz de disco (raiz da unidade pela chave; caso UNC na pergunta 3), pasta de dados do Mimic ou dentro dela, dentro de projeto aberto, contém projeto aberto. Comparação de projeto aberto ou fechado: chave atual, senão `ultimaChave` (D-107), senão caminho de exibição sem caixa. Mesma chave de aberto → ativa o existente; de fechado → reabre com nome e cor guardados, no fim da barra; nova → `nomeSeguro(nome da pasta)`, `proximaCor` dos abertos, no fim da barra, ativa. `ultimaChave` é gravada a cada verificação disponível.
  - `tipoDeUnidade` (D-110): `rede` ou `removivel` → aviso `PASTA_EM_REDE` e abre; `desconhecida` → abre sem aviso e registra no log.
  - Fechar ou remover o ativo ativa o seguinte, senão o anterior, senão nenhum (D-104). `fechar` marca `aberto: false` primeiro, grava, e encerra os terminais do projeto em segundo plano; falha de encerramento vai ao log.
  - `renomear` usa `validarNome`; `localizar` passa por `motivoDeRecusa`, não aceita chave de outro projeto aberto e preserva id, nome e cor; `mudarCor` aceita cor de outro projeto (R-07.3).
  - `somenteMemoria` (leitura `versao-mais-nova` ou `ilegivel`): nada vai para o `armazem`.
- Produz: `tipoDeUnidade(chave)` (D-110): chave UNC → `rede`, sem processo; letra de unidade → consulta única por letra na sessão, em cache, por `%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe -NoProfile -NonInteractive -Command [System.IO.DriveInfo]::new('<letra>:').DriveType`, caminho absoluto, sem shell, limite de 2 s (estourado: `desconhecida`), feita em paralelo com a verificação da sonda.
- Decisões a registrar: D-110 (detecção de unidade).

- [ ] **Passo 1:** `servico.test.ts` (sonda, unidade, terminais e armazém falsos; relógio falso):
  - recusas com o texto exato: `C:\` ("é a raiz de um disco"), subpasta de X ("está dentro do projeto X"), pasta-mãe de X ("contém o projeto X"), a pasta de dados e uma subpasta dela ("é a pasta de dados do Mimic"); `proj-outro` ao lado de `proj` abre; `localizar` com cada uma das quatro recusa igual e o projeto continua indisponível;
  - duas chamadas simultâneas de `abrirCaminho` com a mesma pasta criam um projeto; `abrirCaminho` de uma pasta igual à de um projeto ainda `verificando` espera e ativa o existente; de uma pasta igual à `ultimaChave` de um projeto indisponível ativa o existente;
  - sonda devolve `ACESSO_NEGADO` → aviso "Não foi possível ler <caminho>: acesso negado" e nenhum projeto; `TEMPO_ESGOTADO` → aviso e nenhum projeto; `tipoDeUnidade` `rede` → aviso "Pasta em rede ou removível: a atualização automática pode falhar" e o projeto abre;
  - fechar X com "Loja" e `c4` e abrir a mesma pasta de novo devolve "Loja" e `c4` no fim da barra;
  - fechar o ativo do meio ativa o seguinte; o último da barra ativa o anterior; o único deixa `ativoId: null`; com um terminal cujo `encerrar` rejeita, o projeto sai da barra e a falha vai ao log;
  - na partida, um projeto que a sonda devolve em 10 ms fica `disponivel` sem esperar outro que devolve `TEMPO_ESGOTADO` em 2 s, com `motivo` "tempo esgotado"; ativo gravado indisponível → o primeiro disponível vira ativo; se o usuário ativou outro antes do resultado, nada muda; um resultado de geração antiga que chega depois de um "Tentar de novo" mais novo é ignorado;
  - `localizar` mantém id, nome e cor e passa a `disponivel`; `tentarDeNovo` com a pasta de volta passa a `disponivel`; `marcarIndisponivel` passa na hora a `indisponivel` com o motivo;
  - com `somenteMemoria`, abrir, renomear, mudar cor e ativar mudam a `visao()` e o armazém não recebe `alterar`;
  - `renomear(id, '   ')` devolve `ENTRADA_INVALIDA` e o nome anterior continua.
- [ ] **Passo 2:** `mesma-pasta.test.ts` (pastas reais, sonda real): a mesma pasta por caixa diferente, com `..`, por junção e pelo nome curto (gerado como em `canonico.test.ts`) dá um projeto só e o mantém ativo.
- [ ] **Passo 3:** `canonico.test.ts`: a raiz de uma unidade `subst` para `C:\...\proj` tem a chave de `proj` (não é raiz de disco); `tipo-de-unidade.test.ts`: `C:` → `fixa`; a segunda consulta da mesma letra não cria processo; executor falso de 3 s com relógio falso → `desconhecida`; chave UNC → `rede` sem executor. Medir e registrar na evidência o tempo real do `powershell.exe` nesta máquina.
- [ ] **Passo 4:** rodar (falham), implementar, rodar (passam). Registrar a D-110. Commit `feat(projetos): serviço de projetos com recusas, mesma pasta e verificação`.

### Tarefa 8: Canais de projetos, árvore mínima e avisos

**Arquivos:**
- Criar: `src/compartilhado/canais-projetos.ts`, `src/principal/canais/projetos.ts`, `src/principal/projetos/administrador.ts`, `src/principal/projetos/avisos.ts`
- Modificar: `src/compartilhado/canais.ts`, `src/principal/canais/instalar.ts`, `src/principal/index.ts`, `docs/produto/canais.md` (regerado)
- Testes: `testes/integracao/canais/matriz.test.ts` (casos novos), `testes/meta/inventario-canais.test.ts` (sem mudança), `src/principal/projetos/administrador.test.ts`, `src/principal/projetos/avisos.test.ts`, `testes/artefato-diario/flags-de-teste.test.ts`

**Interfaces:**
- Produz canais (com `casos` e `naoSeAplica`): `projetos.listar {}` → `VisaoDosProjetos`; `projetos.abrir {}` → `{ projetoId } | null` (o principal abre o seletor; cancelar, recusa e falha de leitura devolvem `null`, as duas últimas com aviso); `projetos.ativar`, `projetos.fechar`, `projetos.removerDaLista`, `projetos.tentarDeNovo`, `projetos.localizarPasta` (abre o seletor; cancelar não muda nada), `projetos.mostrarNoExplorer`, todos `{ projetoId }` → `null`; `projetos.renomear { projetoId, nome: string (até 400) }`; `projetos.mudarCor { projetoId, cor }`; `projetos.guardarInterface { projetoId, visao?, arvore?, divisoria? }` (não emite `projetos.mudou`, D-108); `arvore.listar { projetoId, pastaId, relativo }` → `{ itens: Array<{ nome: string; tipo: 'arquivo' | 'pasta' | 'outro' }>; total: number }`, por `comPrazo(listarNoProjeto(raizDe(...), relativo))`, pastas antes, depois por nome com `localeCompare('pt-BR', { numeric: true })`, no máximo 2.000 itens (o resto conta em `total`); `avisos.listar {}` → `Aviso[]` (os ativos, inclusive os de antes de a interface carregar); `avisos.dispensar { id }` → `null`; `app.estado {}` → `{ administrador: boolean }`.
- Produz eventos: `projetos.mudou` (`VisaoDosProjetos`) e `avisos.novo` (`Aviso`).
- Produz: `ListaDeAvisos` no principal (`acrescentar`, `listar`, `dispensar`); erro fica até ser dispensado; `aviso` sai da lista em 8 s.
- Produz: `TEMPO_ESGOTADO` ou `NAO_ENCONTRADO` em `arvore.listar` e em `mostrarNoExplorer` chamam `servico.marcarIndisponivel` (D-105, R-07.4). `mostrarNoExplorer` de projeto em pasta de rede (recusado por não ser local) mostra o aviso `pastaIndisponivel(caminho, motivoDe('UNIDADE_INDISPONIVEL'))` sem mudar o estado do projeto.
- Produz: `ehAdministrador(executar = execFile): Promise<boolean>`: `%SystemRoot%\System32\whoami.exe /groups` contém `S-1-16-12288`; limite de 2 s, falha = `false`. No artefato de teste, `MIMIC_TESTE_ADMINISTRADOR=1` força `true`.
- `index.ts` monta o serviço com `somenteMemoria` = leitura de `projetos.json` em `versao-mais-nova` ou `ilegivel`. O `Supervisor`, `projetos-de-teste.ts` e `teste.lerRelativo` não mudam nesta fatia: o shell continua abrindo na pasta de dados até a fatia 05.

- [ ] **Passo 1:** `matriz.test.ts`: para cada canal novo, os casos declarados, com os títulos exatos; `projeto-inexistente` com id desconhecido e com id de projeto fechado; `arvore.listar` com `relativo` `..\\x` devolve `ENTRADA_INVALIDA` sem tocar o disco; `projetos.renomear` com 401 caracteres é recusado pelo esquema; `arvore.listar` de uma pasta com 2.001 itens devolve 2.000 e `total: 2001`.
- [ ] **Passo 2:** `avisos.test.ts` (relógio falso): erro continua depois de 60 s; aviso some aos 8 s; `dispensar` tira só aquele. `administrador.test.ts`: saída com `S-1-16-12288` → `true`; sem → `false`; executor que não responde em 2 s → `false`.
- [ ] **Passo 3:** `flags-de-teste.test.ts`: o asar de uso diário não contém `MIMIC_TESTE_PASTAS_MUDAS` nem `MIMIC_TESTE_ADMINISTRADOR`; a cópia de uso diário iniciada com as duas variáveis (e um projeto gravado numa pasta da lista) mostra o projeto disponível e sem "Administrador".
- [ ] **Passo 4:** rodar (falham), implementar, `npm run gerar-inventario`, rodar (passam, com `inventario-canais.test.ts`). Commit `feat(canais): projetos, árvore mínima e avisos`.

### Tarefa 9: Casca — layout, estado da interface, atalhos e avisos flutuantes

**Arquivos:**
- Criar: `src/interface/casca/Casca.tsx`, `src/interface/casca/casca.css`, `src/interface/casca/TelaInicial.tsx`, `src/interface/estado/loja.ts`, `src/interface/atalhos/atalhos.ts`, `src/interface/avisos/Avisos.tsx`, `src/interface/comum/Tooltip.tsx`
- Modificar: `src/interface/App.tsx`, `src/interface/main.tsx`, `src/interface/estilos.css`, `src/interface/terminal/sessao-terminal.ts` (tema do xterm de `TOKENS`), `src/interface/terminal/gancho-teste.ts`, `docs/produto/decisoes.md`
- Testes: `src/interface/atalhos/atalhos.test.ts`, `src/interface/estado/loja.test.ts`, `testes/meta/cores-literais.test.ts`, `testes/e2e/casca/tela-inicial.spec.ts`

**Interfaces:**
- Produz: `loja` (`useSyncExternalStore`) com `{ projetos: VisaoDosProjetos; avisos: Aviso[]; administrador: boolean; focoPorProjeto: Map<string, { regiao: Regiao; elemento: string | null }> }`, alimentada por `projetos.listar`, `avisos.listar` e pelos eventos. `mudarInterface(projetoId, parcial)` aplica na hora (otimista) e chama `projetos.guardarInterface` em segundo plano; falha volta ao valor anterior (D-108). Nada em `localStorage` (D-049).
- Produz: `type Regiao = 'barra-de-titulo' | 'barra-de-projetos' | 'arvore' | 'editor' | 'terminal' | 'barra-de-status'`.
- Produz: `registrarAtalho(def: { codigo: string; ctrl?: boolean; shift?: boolean; contexto: 'global' | Regiao; acao: () => void }): () => void` e `tratarTecla(evento, regiaoAtual): boolean`, por `KeyboardEvent.code`; com `altKey` ou `getModifierState('AltGraph')` nada dispara.
- Produz: `Casca`: grade do mockup (barra de título 38 px, barra de projetos 54 px, árvore, área principal, barra de status 26 px); sem projeto, `TelaInicial` (ícone `recursos/icone/mimic.svg` como imagem de `'self'`, `ABRA_UMA_PASTA`, botão "Abrir projeto" com `Ctrl O`). `--pc` na raiz = cor do ativo ou `NEUTRO`. `document.title` = `"<projeto> — Mimic"`, ou `"Mimic"`. Até a tarefa 12, a área de terminais provisória continua como hoje (aparece na área principal quando a ponte de teste mostra um terminal, com ou sem projeto); os testes da fundação não mudam nesta tarefa.
- Produz: `Avisos`: pilha no canto inferior direito, com o texto e o botão "Fechar" (`avisos.dispensar`); `role="status"` para aviso e `role="alert"` para erro; o tempo de 8 s vem do principal.
- Produz: `Tooltip` próprio, que abre com o mouse e com o foco e mostra o atalho (R-06.6).
- Produz: marca `pronto` no gancho de teste, em ms desde a época, quando a tela inicial está desenhada (a tarefa 12 completa para a árvore do ativo).
- Decisões a registrar (adiantando itens da tarefa 16 do plano 01): estado da interface (loja única alimentada pelo principal, D-108 para a parte otimista); registro de atalhos por contexto; abordagem de estilo (um `.css` por componente, só com tokens).

- [ ] **Passo 1:** `atalhos.test.ts`: Ctrl+O global dispara; Ctrl+Alt+O (`ctrlKey` e `altKey`) não; evento com `getModifierState('AltGraph')` verdadeiro não; `Digit1` com Ctrl dispara a posição 1 também com `key` `!`; atalho de contexto `arvore` só na região `arvore`.
- [ ] **Passo 2:** `loja.test.ts`: `projetos.mudou` substitui a visão; `avisos.novo` acrescenta; `mudarInterface` muda na hora, e com `guardarInterface` falhando volta ao anterior.
- [ ] **Passo 3:** `cores-literais.test.ts`: nenhum `#hex`, `rgb(`, `hsl(` nem nome de cor em `src/interface/**/*.{css,ts,tsx}` fora dos arquivos de tokens.
- [ ] **Passo 4:** `tela-inicial.spec.ts` (`page.clock` para os tempos): sem dados, aparecem o ícone, "Abra uma pasta para começar" e "Abrir projeto" com o atalho; árvore, área principal e barra de status não existem; o título da janela é "Mimic"; `proximaPasta(null)` não muda nada; com `segurarSeletor()`, dois cliques e um Ctrl+O resultam em uma chamada de `escolherPasta`, o botão fica bloqueado e o indicador aparece só depois de 200 ms; `liberarSeletor(null)` desbloqueia; um aviso some aos 8 s e um erro continua aos 60 s até "Fechar"; avisos dados pelo principal antes da carga aparecem. Registrar `tela-inicial` e `aviso-erro`.
- [ ] **Passo 5:** rodar (falham), implementar, rodar (passam) junto com `testes/e2e/fundacao/` inteiro. Registrar as decisões. Commit `feat(interface): casca, estado, atalhos e avisos`.

### Tarefa 10: Barra de título e controles da janela

**Arquivos:**
- Criar: `src/interface/casca/BarraDeTitulo.tsx`, `src/interface/casca/barra-de-titulo.css`, `src/compartilhado/barra-de-titulo.ts`, `testes/apoio/entrada-do-sistema.ts`, `testes/apoio/entrada-do-sistema.ps1`
- Modificar: `src/principal/janela/criar-janela.ts`, `src/principal/index.ts` (`setTitleBarOverlay` a cada mudança do ativo ou da cor), `playwright.config.ts` (projeto `entrada-real`), `scripts/verificar.mjs` (etapa `entrada-real` só no `verificar:entrega`, regra já registrada no índice)
- Testes: `src/compartilhado/barra-de-titulo.test.ts`, `testes/e2e/janela/barra-de-titulo.spec.ts`, `testes/entrada-real/CA-06.8.spec.ts`, `testes/entrada-real/barra-de-titulo-clique.spec.ts`, `testes/manuais/CA-06.8-encaixe.md`

**Interfaces:**
- Consome: `PALETA`, `NEUTRO`, `TOKENS`, `misturar`, `contraste` de `src/compartilhado/estilo/`.
- Produz: `corDaBarraDeTitulo(cor: CorDeProjeto | null): { fundo: string; simbolo: string }`, fonte única do tingimento da barra (`--pc` a 13 % sobre o fundo, como no mockup) em hexadecimal; a barra da interface usa o mesmo valor por uma variável `--barra-titulo` definida a partir dele, não por `color-mix`. Símbolo dos controles com 4,5:1.
- Produz: janela com `titleBarStyle: 'hidden'` e `titleBarOverlay: { height: 38, color, symbolColor }`; o principal chama `setTitleBarOverlay` quando o ativo ou a cor dele muda.
- Produz: `BarraDeTitulo`: ícone, "Mimic" (D-076), nome do projeto ativo, "Administrador" quando `app.estado` diz, e o seletor de visão (tarefa 12) só com projeto ativo e disponível (R-06.12). A barra é `app-region: drag`; ícone, nomes e seletor não; pelo menos 48 px livres de arrasto; a área dos controles reservada por `env(titlebar-area-x)` e `env(titlebar-area-width)`. Nome com reticências até 8 caracteres e o completo no `Tooltip`.
- Produz: `entradaDoSistema`: `mover`, `clicar`, `duploClique`, `arrastar` por `SendInput` num `pwsh -NoProfile` de teste, em coordenadas de tela convertidas pela escala; antes de cada entrada confere `GetForegroundWindow` e `WindowFromPoint` iguais à janela do Mimic (pelo `HWND` de `getNativeWindowHandle`), senão lança sem clicar.

- [ ] **Passo 1:** `barra-de-titulo.test.ts`: para as 8 cores e o neutro, `contraste(simbolo, fundo) >= 4.5`.
- [ ] **Passo 2:** `barra-de-titulo.spec.ts` (cláusulas antecipadas de CA-06.10 e CA-D.4): o fundo calculado da barra é `corDaBarraDeTitulo(cor).fundo`; com projeto, a barra mostra "Mimic" e o nome nas três visões; sem aba e sem terminal, só "Mimic" e o projeto; o título da janela é "<projeto> — Mimic"; com `MIMIC_TESTE_ADMINISTRADOR=1`, "Administrador" aparece; em 800 px com nome de 40 caracteres, reticências, `Tooltip` com o completo, nada invade o retângulo dos controles e há 48 px de arrasto; o seletor tem `app-region: no-drag`; a chamada a `setTitleBarOverlay`, envolvida pelo teste por `app.evaluate`, recebe a cor certa ao trocar de projeto. Registrar `barra-de-titulo-nome-longo`.
- [ ] **Passo 3:** `CA-06.8.spec.ts` (grupo `entrada-real`): clicar em minimizar → `isMinimized()`; restaurar pela API → visível; clicar em maximizar → `isMaximized()`; clicar de novo → restaurada; arrastar a faixa livre 200 px para a direita → `getBounds().x` aumenta 200 ± 4; duplo clique na faixa → maximizada, e de novo → restaurada. Com outra janela de teste posta na frente, a entrada lança e nada é clicado.
- [ ] **Passo 4:** `barra-de-titulo-clique.spec.ts` (grupo `entrada-real`, CA-D.4): clicar em "Terminal" no seletor troca a visão e `getBounds()` não muda.
- [ ] **Passo 5:** `CA-06.8-encaixe.md`: roteiro manual do menu de encaixe ao passar o mouse sobre maximizar, com data e resultado.
- [ ] **Passo 6:** rodar (falham), implementar, rodar (passam), com `npx playwright test --project=entrada-real`. Commit `feat(janela): barra de título própria com os controles do sistema`.

### Tarefa 11: Barra de projetos

**Arquivos:**
- Criar: `src/interface/projetos/BarraDeProjetos.tsx`, `src/interface/projetos/IconeDeProjeto.tsx`, `src/interface/projetos/barra-de-projetos.css`
- Testes: `testes/e2e/projetos/barra-de-projetos.spec.ts`, `testes/entrada-real/altgr.spec.ts`

**Interfaces:**
- Consome: `loja`, `iniciais`, `PALETA`, `Tooltip`, `registrarAtalho`, canais `projetos.*`.
- Produz: `BarraDeProjetos` (`nav` "Projetos", 54 px): um botão por projeto aberto, na ordem, com as iniciais sobre a cor (inativo no tom do mockup), o ativo com o anel do mockup e `aria-current="true"`; `verificando` no estado "carregando" de `tokens.md`; `indisponivel` com a exclamação (texto alternativo "pasta indisponível"); `Tooltip` com nome, caminho e atalho (`Ctrl+N` até o nono). A lista rola; o pé fica fixo com "Abrir projeto" (`Ctrl+O`); "Configurações" entra na fatia 07 (D-104). Clique ativa; Ctrl+1 a Ctrl+9 ativam pela posição, contando indisponíveis; o projeto ativado ou focado fora da área visível rola para a vista. Ctrl+O e o botão chamam `projetos.abrir`, bloqueados enquanto o seletor está aberto, com indicador depois de 200 ms.

- [ ] **Passo 1:** `barra-de-projetos.spec.ts` (`criarDadosDoMimic('3-projetos')`): três botões com as iniciais e a cor de cada um; o ativo tem `aria-current` e o anel; Ctrl+2 ativa o segundo; Ctrl+Alt+Digit2 (despachado com `ctrlKey` e `altKey`) não; o `Tooltip` abre pelo foco e mostra nome, caminho e "Ctrl+2"; o nome `<img src=x onerror=alert(1)>` aparece como texto e a página não ganha `img`. Registrar `barra-3-projetos`.
- [ ] **Passo 2:** `altgr.spec.ts` (grupo `entrada-real`, layout ABNT2 instalado na sessão de teste): AltGr+2 real com o foco na barra não troca de projeto.
- [ ] **Passo 3:** rodar (falham), implementar, rodar (passam). Commit `feat(projetos): barra de projetos`.

### Tarefa 12: Visões, Dividir, árvore mínima, regiões e foco

**Arquivos:**
- Criar: `src/interface/visoes/AreaPrincipal.tsx`, `src/interface/visoes/SeletorDeVisao.tsx`, `src/interface/visoes/Divisoria.tsx`, `src/interface/visoes/layout.ts`, `src/interface/visoes/visoes.css`, `src/interface/visoes/EditorProvisorio.tsx`, `src/interface/terminal/AreaDeTerminaisProvisoria.tsx`, `src/interface/arvore/ArvoreMinima.tsx`, `src/interface/foco/regioes.ts`
- Modificar: `src/interface/terminal/gancho-teste.ts`, `testes/e2e/fundacao/tela-cheia.spec.ts`, `testes/e2e/fundacao/porta-remontagem.spec.ts`, `testes/desempenho/carga-terminais.spec.ts` (abrem com `criarDadosDoMimic('3-projetos')`)
- Testes: `src/interface/foco/regioes.test.ts`, `src/interface/visoes/layout.test.ts`, `testes/e2e/casca/visoes.spec.ts`, `testes/e2e/casca/regioes.spec.ts`, `testes/e2e/casca/arvore-minima.spec.ts`, `testes/e2e/casca/largura-800.spec.ts`

**Interfaces:**
- Produz: `SeletorDeVisao`: grupo de três opções (`role="radiogroup"`, setas, `aria-checked`), "Editor", "Terminal", "Dividir"; o escolhido com `--pc` e peso 600. Troca por `loja.mudarInterface`.
- Produz: `AreaPrincipal`: Editor ou Terminal ocupando a área toda, ou Dividir com editor à esquerda, `Divisoria` e terminal à direita; a visão escondida fica `inert`; o terminal só é redimensionado depois de visível (R-06.13). `EditorProvisorio` mostra a orientação de R-03.12 como texto; `AreaDeTerminaisProvisoria` é a área da fundação (uma aba por terminal criado pela ponte) e, sem terminal, mostra "Novo terminal (Ctrl+Shift+')" como texto (D-104). `mimicTeste.mostrarTerminal(id)` põe a visão em Terminal antes.
- Produz, em `layout.ts`: `posicaoDaDivisoria(fracao: number, tecla: 'ArrowLeft' | 'ArrowRight' | 'Home' | 'End', largura: number): number` (passo de 16 px, limites de 320 px de cada lado, devolve fração) e `distribuir(larguraDaJanela: number, escala: number, opcoes: { visao; arvoreVisivel: boolean }): { larguraDaArvore: number | null; ladosVisiveis: Array<'editor' | 'terminal'> }`, com a parte de R-06.5 que não depende do painel: área principal com 320 px em visão única e 641 px em Dividir; a árvore encolhe até 160 px, depois se esconde sozinha e volta ao alargar; se ainda não couber, Dividir mostra só o lado com foco, com o seletor marcando Dividir. Duplo clique na divisória divide ao meio. A divisória grava ao soltar o arrasto e a cada tecla.
- Produz: `ArvoreMinima`: `role="tree"` com o nome do projeto no topo e o primeiro nível por `arvore.listar` (`role="treeitem"`, setas movem, sem abrir pastas). Estados: carregando (indicador depois de 200 ms, R-06.10), vazia (`PASTA_VAZIA`), acesso negado (`ACESSO_NEGADO_NA_ARVORE`), mais de 2.000 itens (os 2.000 primeiros e o texto da pergunta 2), tempo esgotado (o projeto passa a indisponível, tarefa 8). Visível conforme `interface.arvore[visao]`.
- Produz: `proximaRegiao(atual, visiveis, sentido): Regiao` e os atalhos F6 e Shift+F6, Ctrl+Shift+E (foca a árvore, mostrando-a), Ctrl+Shift+B, Ctrl+Shift+J (desligar volta à visão do lado com foco), Ctrl+'. Trocar de visão leva o foco ao elemento em que estava na visão que apareceu; trocar de projeto volta à região e ao elemento daquele projeto (R-06.9).
- Produz: marca `pronto` também quando a barra de projetos e a árvore do ativo estão desenhadas.

- [ ] **Passo 1:** `regioes.test.ts`: de `barra-de-projetos`, F6 vai a `arvore`; com a árvore escondida, pula para `editor`; Shift+F6 de `barra-de-titulo` dá a volta. `layout.test.ts`: passos de 16 px, limites de 320 px, Home e End; em 800 px com árvore e Dividir, a árvore some e os dois lados ficam; em 800 px com escala 150 %, Dividir mostra um lado; as linhas sem painel da tabela de 800 px de `tokens.md` dão o resultado da tabela.
- [ ] **Passo 2:** `visoes.spec.ts` (cláusulas antecipadas de CA-06.9, CA-D.2 e CA-D.3): o seletor troca as três visões e em Editor e Terminal só uma aparece; em Dividir as duas, e a divisória se move por arrasto e por setas, Home e End vão aos limites e duplo clique divide ao meio; X em Terminal e Y em Editor, trocar e voltar mantém cada visão; reabrir o Mimic mantém visão, árvore por visão e divisória de cada projeto; reabrir com outra largura de janela mantém a proporção dentro dos limites. Registrar `visao-editor`, `visao-terminal`, `visao-dividir`, `arvore-escondida`.
- [ ] **Passo 3:** `regioes.spec.ts`: só com o teclado, F6 percorre barra de título, barra de projetos, árvore e área visível; após cada passo o elemento ativo não é o `body` e tem o anel duplo (contorno calculado com as duas cores de `TOKENS`); Ctrl+Shift+E foca a árvore; Ctrl+Shift+J duas vezes volta a Editor com o foco nele; trocar de X (foco na árvore) para Y e voltar devolve o foco à árvore de X.
- [ ] **Passo 4:** `arvore-minima.spec.ts`: pasta vazia mostra "Pasta vazia"; pasta com 2.001 arquivos mostra 2.000 e o texto do resto; pasta com leitura negada por `icacls` (restaurada em `finally`) mostra "Acesso negado"; `arvore.listar` atrasado mostra o indicador depois de 200 ms. Registrar `arvore-vazia` e `arvore-carregando`.
- [ ] **Passo 5:** `largura-800.spec.ts`: em 800 × 500, para cada combinação de visão e árvore, sem painel, o resultado segue a tabela de `tokens.md` e não há rolagem horizontal.
- [ ] **Passo 6:** rodar (falham), implementar, rodar (passam), junto com os testes da fundação modificados e a prova de carga (se a memória passar do teto da D-101, o teto não muda e o resultado vai ao Eduardo). Commit `feat(interface): visões, Dividir, árvore mínima e regiões`.

### Tarefa 13: Menu e configurações do projeto

**Arquivos:**
- Criar: `src/interface/projetos/MenuDoProjeto.tsx`, `src/interface/projetos/ConfiguracoesDoProjeto.tsx`, `src/interface/comum/Dialogo.tsx`, `src/interface/comum/Menu.tsx`
- Testes: `testes/e2e/projetos/CA-07.1.spec.ts`, `CA-07.2.spec.ts`, `CA-07.3.spec.ts`, `CA-07.4.spec.ts`, `CA-07.5.spec.ts`, `menu-do-projeto.spec.ts`, `configuracoes-formulario.spec.ts` (todos em `testes/e2e/projetos/`)

**Interfaces:**
- Produz: `Menu` desenhado (`role="menu"`, setas, Enter, Esc devolve o foco à origem) e `Dialogo` (`role="dialog"`, `aria-modal`, foco preso, Esc fecha, foco volta à origem).
- Produz: `MenuDoProjeto` por botão direito, tecla de menu ou Shift+F10 no ícone: "Configurações do projeto", "Mostrar no Explorer", "Fechar projeto"; no indisponível, só "Remover da lista" (R-07.2; até a fatia 08, remove direto, porque o projeto não tem aba nem terminal próprios).
- Produz: `ConfiguracoesDoProjeto`: caminho (só leitura), "Nome de exibição *" com contador `n/40` e foco inicial, e a cor como grupo de 8 opções (`role="radiogroup"`, nome de `PALETA`, marca de visto). A cor vale na hora; o nome vale ao sair do campo ou com Enter, depois de `validarNome`; vazio mostra `NOME_OBRIGATORIO`, mantém o digitado, devolve o foco ao campo e o nome anterior continua. O campo aplica `limparNome` ao digitar e ao colar e não passa de 40 caracteres visíveis (o 41º não entra; colagem maior é cortada em 40; D-109). "Task na branch" e "Confiar nesta pasta" entram nas fatias 11 e 16.

- [ ] **Passo 1:** escrever os testes:
  - `CA-07.1`: trocar o nome para "Loja": ícone "LO", barra de título "Loja", e o nome continua depois de reabrir o Mimic.
  - `CA-07.2`: trocar a cor do projeto ativo: no mesmo quadro `--pc` e o fundo calculado da barra de título mudam; `setTitleBarOverlay` recebe a cor nova; `projetos.json` tem a cor nova depois de 1 s.
  - `CA-07.3`: apagar o nome e sair do campo: "Informe um nome para o projeto", foco no campo, nome anterior na barra e no disco; digitar 41 caracteres deixa 40 e o contador em "40/40"; colar 41 deixa 40.
  - `CA-07.4`: "Mostrar no Explorer" pede a abertura da pasta (`chamadas()` com o caminho e a barra final), inclusive de `a, b & c`; com a pasta trocada por um arquivo `.cmd` de mesmo nome (e, em outro caso, por um arquivo sem extensão), o projeto passa a indisponível com a mensagem, `chamadas()` não tem abertura e o marcador do `.cmd` não existe depois de 2 s.
  - `CA-07.5`: projetos de pastas `.github`, `_old`, `x` e `my app` mostram "GI", "OL", "X" e "MY".
  - `menu-do-projeto.spec.ts`: o menu abre pelo botão direito, pela tecla de menu e por Shift+F10; Esc devolve o foco ao ícone; no indisponível só há "Remover da lista"; no diálogo, Esc fecha e o foco volta ao ícone. Registrar `menu-do-projeto`, `configuracoes-do-projeto` e `configuracoes-nome-vazio`.
  - `configuracoes-formulario.spec.ts` (matriz de formulários da fatia, um teste por linha, no manifesto): vazio; só espaços; 1 caractere; 40; 41; colagem longa; caractere de controle e marca de direção (`👨‍👩‍👧 a\u202Eb` vira `👨‍👩‍👧 ab` com "4/40"); HTML; emoji composto; forma NFD; Esc no meio da edição (o nome anterior fica); sair do campo com Tab e com clique.
- [ ] **Passo 2:** rodar (falham), implementar, rodar (passam). Commit `feat(projetos): menu e configurações do projeto`.

### Tarefa 14: Fluxos de projeto ponta a ponta

**Arquivos:**
- Criar: `src/interface/projetos/ProjetoIndisponivel.tsx`, `testes/apoio/projetos-na-interface.ts`
- Testes: `CA-01.1.spec.ts`, `CA-01.3.spec.ts`, `CA-01.4.spec.ts`, `CA-01.5.spec.ts`, `CA-01.6.spec.ts`, `CA-01.9.spec.ts`, `CA-01.10.spec.ts`, `CA-01.12.spec.ts`, `CA-C.2.spec.ts`, `fechar-projeto.spec.ts` (em `testes/e2e/projetos/`), `testes/desempenho/CA-01.5-partida.spec.ts`

**Interfaces:**
- Produz: `ProjetoIndisponivel`: na área principal do ativo indisponível, `pastaIndisponivel(caminho, motivo)` e os botões "Tentar de novo", "Localizar pasta" e "Remover da lista"; sem árvore e sem seletor.
- Produz: `abrirPelaInterface(mimic, pasta)`, `projetosDaBarra(janela): Promise<Array<{ iniciais: string; nome: string; cor: string; ativo: boolean; estado: string }>>`, `esperarPronto(janela): Promise<number>`.
- Foco: abrir projeto foca a árvore; ao fechar o último, foco em "Abrir projeto".

- [ ] **Passo 1:** escrever os testes:
  - `CA-01.1`: sem projeto, escolher uma pasta em "Abrir projeto": ela aparece na barra, vira ativa, a árvore mostra o primeiro nível (nomes conferidos com o disco) e tem o foco.
  - `CA-01.3`: com X aberto, abrir a mesma pasta por caixa diferente, com `..`, por junção e pelo nome curto: um projeto só e X ativo depois de cada tentativa.
  - `CA-01.4`: três projetos abertos pela interface, o segundo ativo, e um terminal criado pela ponte de teste; fechar o Mimic e abrir na mesma pasta de dados: os três na mesma ordem, cores e nomes, o segundo ativo, `terminais.listar` vazio e o PID do shell antigo inexistente; `projetos.json` tem a ordem, o ativo e as cores.
  - `CA-01.5`: dados com três projetos, o primeiro ativo e com a pasta apagada com o Mimic fechado, o segundo disponível, o terceiro em `MIMIC_TESTE_PASTAS_MUDAS`: o primeiro aparece indisponível com a exclamação e o segundo vira o ativo (R-01.7); ativado à mão, o primeiro mostra a mensagem com "arquivo não encontrado", as três ações e nenhum seletor de visão; o segundo desenha a árvore enquanto o terceiro ainda está `verificando`; o terceiro passa a indisponível com "tempo esgotado". Registrar `projeto-indisponivel` e `projeto-verificando`.
  - `CA-01.5-partida.spec.ts` (projeto `desempenho`, `@tempo`, cláusula "utilizável dentro do tempo" pelo método do CA-G.4): com os mesmos três projetos, 10 partidas quentes; o p90 de `pronto` menos `process.getCreationTime()` do principal fica abaixo de 3.000 ms.
  - `CA-01.6`: projeto indisponível porque a pasta foi movida; "Localizar pasta" com o seletor cancelado não muda nada; com o novo caminho, volta a disponível com o mesmo nome e a mesma cor, e a árvore mostra a pasta nova.
  - `CA-01.9`: tentar abrir `C:\`, uma subpasta e a pasta-mãe de um projeto aberto: cada uma mostra o aviso com o texto exato e o motivo, e a barra não muda; idem com a pasta de dados do Mimic. Registrar `aviso-pasta-recusada`.
  - `CA-01.10`: projeto renomeado para "Loja" com cor Menta pelas configurações; fechar pelo menu e abrir a mesma pasta: "Loja" e Menta.
  - `CA-01.12`: nove projetos abertos pela interface: o nono tem Coral (`c1`); em 800 × 500 a barra rola até o nono, "Abrir projeto" continua visível e clicável, e Ctrl+9 ativa o nono e o traz para a vista. Registrar `barra-9-projetos`.
  - `CA-C.2.spec.ts` (cláusulas antecipadas, fecham na fatia 08): pasta de volta + "Tentar de novo" → disponível; "Remover da lista" e abrir a mesma pasta → mesmo nome e cor; escolher uma pasta com leitura negada por `icacls` (restaurada em `finally`) → "Não foi possível ler <caminho>: acesso negado" e nenhum projeto.
  - `fechar-projeto.spec.ts` (foco de revisão 3): fechar o ativo do meio ativa o seguinte; o último da barra, o anterior; o único mostra a tela inicial com o foco em "Abrir projeto".
- [ ] **Passo 2:** rodar (falham), implementar, rodar (passam). Commit `feat(projetos): abrir, trocar, fechar, reabrir e indisponível`.

### Tarefa 15: Avisos dos dados do Mimic

**Arquivos:**
- Modificar: `src/principal/index.ts`, `testes/e2e/gerais/CA-G.9-dados.spec.ts`
- Testes: `testes/e2e/gerais/CA-G.9-dados.spec.ts` (cláusulas que fecham aqui), `testes/e2e/projetos/dados-somente-memoria.spec.ts`

**Interfaces:**
- Produz: as fontes dos avisos de dados, na `ListaDeAvisos` da tarefa 8, uma vez por arquivo e por partida: `reiniciado` de `projetos.json` → `LISTA_REINICIADA`; de `configuracoes.json` → `CONFIGURACOES_REINICIADAS`; `versao-mais-nova` → `DADOS_VERSAO_MAIS_NOVA`; `ilegivel` → `dadosIlegiveis(motivo)`; `descartados` não vazio (do `Armazem` e de `sanearProjetos`) → `DADOS_DESCARTADOS`; falha de gravação → `falhaAoGravarDados(motivo)`, uma vez até a próxima gravação boa. `recuperado` não avisa. Textos da D-104.

- [ ] **Passo 1:** em `CA-G.9-dados.spec.ts`, tirar a nota "fecham na fatia 03" e acrescentar: projeto com cor inválida entre `c1` e `c2` aparece com Lilás (`c3`), os outros dois iguais, e o aviso de descartados aparece; arquivo de versão mais nova: o aviso da D-104 aparece e o arquivo continua igual byte a byte depois de abrir e renomear um projeto e fechar o Mimic; valores hostis (caminho `C:\`, cor com texto de estilo, nome de 1 MB, janela em `x: 99999`) mostram o aviso de descartados e o resto abre, com o nome cortado em 40.
- [ ] **Passo 2:** `dados-somente-memoria.spec.ts` (foco de revisão 5): com `projetos.json` em versão 99, abrir uma pasta, renomear, mudar a cor e ativar outro funcionam na tela; ao fechar, o hash do arquivo é o mesmo; o aviso aparece uma vez. Registrar `aviso-dados`.
- [ ] **Passo 3:** rodar (falham), implementar, rodar (passam). Commit `feat(dados): avisos de leitura e gravação dos dados`.

### Tarefa 16: Fechamento da fatia 02

**Arquivos:**
- Modificar: `testes/criterios.json`, `testes/estados-esperados.json`, `docs/produto/planos/estado.json`, `docs/produto/decisoes.md`, `docs/produto/ESTADO.md`
- Criar: `testes/e2e/casca/rastreador-fatia-02.spec.ts`, `testes/e2e/casca/mockup.spec.ts`, `docs/produto/auditorias/<data>-fatia-02-1.md`

- [ ] **Passo 1:** `rastreador-fatia-02.spec.ts`: `rastrear` sobre `estadosDaFatia(2)` em 800 × 500, 1280 × 800 e 1920 × 1080: zero achados; capturas em 800 e 1280 em `saida/capturas/fatia-02/`.
- [ ] **Passo 2:** `mockup.spec.ts`: asserções geométricas e de tokens contra o mockup (barra de título 38 px, barra de projetos 54 px, barra de status 26 px, ícone de projeto 36 px com raio 10 px, anel do ativo, cores calculadas iguais a `TOKENS`); captura do mockup renderizado no mesmo tamanho (telas "Tela inicial", "Projeto indisponível", "Menu e configurações do projeto", "Terminal em tela cheia", "Dividir") ao lado da captura do Mimic; a lista de diferenças vai para a evidência, cada uma classificada como intencional, de outra fatia ou defeito (defeito reprova).
- [ ] **Passo 3:** a matriz de formulários é `configuracoes-formulario.spec.ts` (tarefa 13); registrar na evidência a lista dos itens da verificação que não se aplicam, com o motivo.
- [ ] **Passo 4:** teste do teste, um por vez, revertendo depois: `abrirCaminho` sem a recusa de pasta-mãe; "mesma pasta" por texto em vez de chave; `proximaCor` sempre `c1`; `Sonda` sem limite de tempo; `conferirPastaLocal` sem `lstat`; `somenteMemoria` gravando; `localizar` sem recusas; `arvore.listar` sem `raizDe` (aceitando projeto fechado); ativo indisponível sem a regra de R-07.1 na partida; `validarNome` aceitando vazio; atalhos disparando com AltGr; um botão sem efeito plantado na `TelaInicial` (o rastreador acusa `sem-efeito`). Esperado: vermelho em cada um; registrar qual teste acusou.
- [ ] **Passo 5:** conferir os pontos da D-055 que a fatia toca (endereçamento por projeto e pasta, terminais por projeto como dado, área principal aceitando tipos de aba além de arquivo) e anotar onde a casca os atende.
- [ ] **Passo 6:** `MIMIC_FATIA_FECHANDO=2 npm run verificar:entrega` verde, sem repetição automática (inclui o grupo `entrada-real` com a máquina ociosa e os `@tempo` repetidos). Auditoria de entrega pelos agentes, com a evidência em `auditorias/<data>-fatia-02-1.md` (matriz de `gerar-matriz.mjs`, telas, comparação com o mockup, achados, lacunas, roteiro manual do encaixe, o acesso de rede do teste de rede inalcançável). Marcar a fatia 02 em `estado.json` só depois da auditoria. Commit `docs(fatia-02): evidências e fechamento da casca e projetos`.

## Perguntas abertas ao Eduardo

1. Abrir uma pasta que não pode ser lida por outro motivo que não acesso negado (tempo esgotado, unidade indisponível, caminho longo): a spec só escreve o texto do acesso negado. Proposta: o mesmo modelo com o motivo da lista, "Não foi possível ler <caminho>: <motivo>".
2. A árvore mínima desta fatia lista até 2.000 itens do primeiro nível (a árvore completa da fatia 03 resolve pastas grandes). Proposta de texto para o resto: "e mais <n> itens", como última linha, sem ação.
3. Raiz de compartilhamento de rede (`\\servidor\pasta`) conta como "raiz de um disco" para a recusa de R-01.4? Proposta: sim, recusada com o mesmo motivo. (Raiz de unidade `subst` não conta: a pasta real é a que vale, e ela abre.)

## Tratamento da auditoria

QA:
- B1: grupo `entrada-real` (projeto próprio, só no `verificar:entrega`, máquina ociosa), conferência de janela em primeiro plano e sob o ponto antes de cada entrada; Restrições globais, tarefa 10, regra em `00-indice.md` ("Regras que valem para todos os planos").
- I1: `MIMIC_FATIA_FECHANDO` nos dois verificadores, com autoteste; tarefa 3 (passo 2), tarefa 2 (passo 2), tarefa 16 (passo 6).
- I2 (com I-7): ativo gravado indisponível → primeiro disponível, se o usuário ainda não trocou; tarefa 7 (regra e unitário), CA-01.5 confere o ativo.
- I3: menu e configurações passam para a tarefa 13, antes dos fluxos (agora tarefa 14).
- I4: `Armazem.ler()` devolve `descartados`; tarefa 5 (passo 2); tarefa 15 consome.
- I5 (com M-2): regra única da cor, escrita uma vez na tarefa 5 e citada nas 7 e 15.
- I6: `sanearProjetos` com uma regra por caso (`pastas: []`, id e pasta repetidos, aninhados, pasta de dados, ativo inexistente ou fechado, nome); tarefa 5 (passo 3) e tarefa 7.
- I7: `motivoDeRecusa` única, usada por `localizar`; unitários na tarefa 7; seletor cancelado no CA-01.6.
- I8: (a) `rede-inalcancavel.test.ts` com `comElectron`; (b) aceita indisponível com qualquer código em 2.500 ms; (c) a pasta muda é simulada na sonda, e `arvore.listar` só lê com `raizDe` de projeto disponível, conferido no teste do teste; tarefas 6 e 16.
- I9: `electron-arnes.ts` com a entrada `sonda`; tarefa 6.
- I10: tempo de partida do CA-01.5 em `testes/desempenho/` com 10 partidas quentes e p90; `@tempo` repetido no `verificar:entrega`; sonda aquecida antes dos 500 ms; tarefas 6 e 14.
- I11: unitário com Ctrl+Alt e `AltGraph`; e2e com `ctrlKey` e `altKey`; AltGr real no grupo `entrada-real`; tarefas 9 e 11.
- I12: CA-01.4 cria um terminal antes de fechar e confere lista vazia, PID inexistente e `projetos.json`; tarefa 14.
- I13: `explorer-cmd.test.ts` chama também `shell.openPath` real com a barra final; tarefa 1 (passo 4).
- I14: `flags-de-teste.test.ts` no grupo artefato-diario; tarefa 8 (passo 3).
- I15: `preparacao-global-vitest.ts` com a fotografia de `%APPDATA%` no projeto `integracao`; tarefa 1.
- I16: `axe-core` declarado com versão exata e licença; Stack e tarefa 3.
- I17: rastreador remonta o estado, seletor devolve `null`, tamanhos fixos; botão sem efeito plantado no teste do teste; tarefas 3 e 16.
- I18: `CA-C.2.spec.ts` com as cláusulas antecipadas e o acesso negado; tarefa 14; manifesto na tarefa 3.
- I19: abrir pasta com tempo esgotado → aviso e nenhum projeto; `abrirCaminho` espera as verificações pendentes; tarefa 7; texto na pergunta 1.
- I20: estados carregando, vazia, acesso negado, acima de 2.000 e tempo esgotado da árvore mínima, com teste e registro; tarefa 12 (passo 4); texto na pergunta 2.
- I21: matriz como `configuracoes-formulario.spec.ts` (tarefa 13); comparação com o mockup por `mockup.spec.ts` com asserções e capturas lado a lado (tarefa 16).
- I22: D-104 registrada; textos em `textos.ts`; R-07.1 e R-01.13 parciais no manifesto; Restrições globais.

Arquitetura:
- I-1: D-105; `comPrazo` (tarefa 1) em `arvore.listar` e `conferirPastaLocal`; `marcarIndisponivel`; escopo da sonda na D-106; Arquitetura e Restrições globais.
- I-2: sonda junta pedidos do mesmo caminho, encerra ociosa em 30 s, não sobe sem pedido, `encerrar` no `before-quit`; teste conta só processos que não estão encerrando; tarefa 6.
- I-3: estilo pelo `src/compartilhado/estilo/`; `no-restricted-imports` com teste; tarefas 4 e 10.
- I-4: `EsquemaInterfaceDoProjeto` em `src/compartilhado/projetos/`; tarefa 5.
- I-5: `setTitleBarOverlay` só na tarefa 10; terminal provisório fica onde está até a tarefa 12; `pronto` da tela inicial na 9, completo na 12.
- I-6: `ListaDeAvisos`, `avisos.listar` e `avisos.dispensar` na tarefa 8; a tarefa 15 só acrescenta fontes.
- I-7: ver I2.
- I-8: `ultimaChave` gravada por pasta (D-107); comparação em três níveis; `abrirCaminho` espera as verificações da partida; tarefas 5 e 7.
- I-9: número de geração por projeto, resultado antigo descartado, caso no `servico.test.ts`; tarefa 7.
- I-10: visão e divisória otimistas na loja (D-108); `guardarInterface` sem eco; divisória grava ao soltar; tarefas 8, 9 e 12.
- I-11: `distribuir` com a parte de R-06.5 sem painel e `largura-800.spec.ts`; tarefa 12.
- I-12: `conferirPastaLocal` em `src/principal/arquivos/`, consumida pelo `Sistema`; tarefa 1.
- I-13: `nomeSeguro` na criação e na carga (D-109); tarefas 4, 5 e 7.
- I-14: `segurarSeletor` e `liberarSeletor` no substituto; tarefa 1; prova na tarefa 9.
- I-15: rede pela chave UNC, unidade `subst` provada em `canonico.test.ts`, consulta por letra em cache e em paralelo, `desconhecida` sem aviso e com log (D-110); Explorer em pasta de rede recusado por R-07.4; tarefas 1 e 7.

Menores:
- M1: passo "rodar (falham)" na tarefa 1.
- M2: tarefas 12, 14 e 15 do `01-fundacao.md` apontam para este plano, com a divisão da 14.
- M3: `tipo-de-unidade.test.ts` e `verificar-pasta.test.ts` em `testes/integracao/`, ACL restaurada em `finally`, relógio falso no caso de 3 s, tempo real do `powershell.exe` medido; tarefas 6 e 7.
- M4: `page.clock` no `tela-inicial.spec.ts` para 200 ms, seletor repetido, 8 s e erro que fica; tarefa 9.
- M5: NFC nas iniciais e no nome, `ß` aceito como `SS`; tarefa 4.
- M6: clique no seletor sem mover a janela em `barra-de-titulo-clique.spec.ts`; tarefa 10.
- M7: CA-07.2 confere `projetos.json`; CA-01.5 confere que o seletor some no indisponível; tarefas 13 e 14.
- M8: CA-01.12 com Ctrl+9 e rolagem até o ativo; tarefa 14.
- M9: os cinco casos acrescentados ao teste do teste; tarefa 16.
- M10: `subst` decidido e testado (não é raiz); UNC na pergunta 3.
- M11: teto da D-101 não muda sem o Eduardo; Restrições globais e tarefa 12.
- M-1: tema do xterm por `TOKENS` em `sessao-terminal.ts`; ícone por `recursos/icone/mimic.svg`; tarefa 9.
- M-2: ver I5.
- M-3: o `Supervisor`, `projetos-de-teste.ts` e `teste.lerRelativo` ficam como estão até a fatia 05; tarefa 8.
- M-4: `fechar` marca `aberto: false` primeiro e encerra em segundo plano, falha no log; tarefa 7.
- M-5: divisória gravada como fração, limites aplicados na tela; tarefas 5 e 12.
- M-6: árvore mínima com teto de 2.000; tarefas 8 e 12.
- M-7: tarefa 2 dividida (D-111).
- M-8: `projetos.abrir` recusado devolve `null` com aviso; tingimento de uma fonte só (`corDaBarraDeTitulo`); paralelismo do `entrada-real` e p90 já tratados; tarefas 8 e 10.
- M-9: sonda com o ambiente do principal mais `UV_THREADPOOL_SIZE`; tarefa 6.

Menores adiados: nenhum.

## Fora deste plano

Árvore completa (abrir pastas, ícones, ordenação natural, ocultos, marca de link: fatia 03); passagem a indisponível com o projeto aberto pelo observador (R-01.12, CA-01.11: fatias 03 e 06); terminais por projeto, "Novo terminal" e os sinais do seletor (R-05.1, R-06.14: fatia 05); editor, abas e texto ao lado do projeto na barra de título (fatia 06); configurações do Mimic e o botão "Configurações" (fatia 07, D-104); diálogo de fechamento com pendências (F-14: fatia 08); indicador de terminal em execução (CA-01.7: fatia 05); estreitamento completo da barra de título, painel de contexto e chip (R-06.12, F-16: fatias 10 e 11); tarefas 6, 7, 14 parte B e 16 do plano 01.
