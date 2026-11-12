# Mimic — Casca da janela e projetos (fatia 02) — Plano de implementação

Versão 1, escrita depois da D-103 (casca antes do resto da fundação), antes da auditoria do `produto-arquiteto` e do `produto-qa` que a D-103 pede.

> **Para quem executa:** SUB-SKILL OBRIGATÓRIA: `superpowers:subagent-driven-development`, com `superpowers:test-driven-development`. Os passos usam caixas (`- [ ]`).

**Objetivo:** pôr dentro do Mimic a casca do mockup aprovado (`docs/produto/mockups/telas-v1.html`): barra de título própria com o seletor de visão, barra de projetos, área principal com Editor, Terminal e Dividir, regiões e foco, e o ciclo de vida do projeto (abrir, recusar, trocar, fechar, reabrir, indisponível, configurar), com os dados gravados e os avisos.

**Arquitetura:** regra de projeto num serviço do principal (`ServicoDeProjetos`), independente do transporte, sobre o `Armazem` de `projetos.json` (formato 2). A disponibilidade das pastas é conferida fora do principal, por uma sonda descartável, para que uma pasta de rede que não responde nunca prenda o principal. A interface só fala com o serviço pelos canais gerados, nunca envia caminho, e mostra o estado que o principal publica no evento `projetos.mudou`. Árvore, editor e terminal desta fatia são o mínimo para a casca funcionar: a árvore lista o primeiro nível da pasta, o editor mostra a orientação de R-03.12 e o terminal continua sendo a área provisória da fundação; cada um é substituído pela fatia dona.

**Stack:** a do plano 01 (Electron 45.3.0, React 19.3.1, TypeScript 6.0.3, zod 4.6.7, Vitest 5.1.0, @playwright/test 1.65.0). Nenhuma dependência nova.

**Spec:** `docs/produto/spec.md` (v3.4): F-01, F-06 (R-06.1 a R-06.16), F-07, RG-2, RG-5, CA-G.9. Decisões: D-049, D-050, D-051, D-055, D-064, D-071, D-073 a D-076, D-080, D-087, D-097, D-103. Índice: `planos/00-indice.md` (fatia 02).

**Fecha:** CA-01.1, CA-01.3, CA-01.4, CA-01.5, CA-01.6, CA-01.9, CA-01.10, CA-01.12, CA-07.1, CA-07.2, CA-07.3, CA-07.4, CA-07.5, CA-G.9, CA-06.8. **Testa antes de fechar:** cláusulas de CA-06.9, CA-06.10, CA-D.2, CA-D.3 e CA-D.4 (fecham nas fatias 05, 10 e 11), registradas no manifesto com a fatia que as fecha.

## Dependências e ordem

- Antes desta fatia: tarefas 13 (tokens, `PALETA`, `PARES`, `contraste`, `misturar`, `tokens.css`, fontes, `tokens.md`) e 11 (`registrar`, `registrarErro`) do plano 01, revisadas. Nenhuma tarefa daqui começa sem elas.
- As tarefas 1, 2 e 3 deste plano são as tarefas 12, 14 e 15 do plano 01, trazidas para cá sem mudança de conteúdo (D-103): a fatia não se prova sem o seletor de pasta substituível, os dados de teste e o manifesto com o rastreador. No plano 01 elas passam a constar como feitas por este plano; a fundação continua sem fechar enquanto faltarem as tarefas 6, 7 e 16.
- Não entram: tarefa 6 (em execução, CA-01.7 é da fatia 05), tarefa 7 (rede, segredo e `gh`, fatia 11) e tarefa 16 (o teste do teste desta fatia está na tarefa 16 daqui, como manda o fechamento de cada fatia).

## Restrições globais

- Valem todas as do plano 01 (`01-fundacao.md`, "Restrições globais"), em especial: a interface nunca envia caminho absoluto, só `projetoId` + `pastaId` + caminho relativo (D-050); `fs` só em `src/principal/arquivos/` e `src/principal/dados/`; log só pelo `registrar` da tarefa 11, nunca com nome de projeto, caminho completo nem conteúdo.
- Projeto só entra pelo seletor de pasta aberto pelo principal (`Sistema.escolherPasta`) ou pelo `projetos.json` validado (D-050). Nenhum canal recebe caminho para abrir projeto.
- Diálogos, menus e tooltips desenhados na interface, nunca nativos; diálogo com foco inicial na ação segura, Esc cancela e o foco volta à origem (spec, "Onde as mensagens aparecem").
- Textos de interface exatamente os da spec, em `src/compartilhado/textos.ts` (um lugar só); `<motivo>` só pelo `motivoDe` de `src/compartilhado/erros.ts`. Texto que vem do usuário ou do disco (nome, caminho) é sempre texto: nada de `dangerouslySetInnerHTML`, `innerHTML` nem estilo montado com valor do disco.
- Cores só por variável de `tokens.css`; toda cor derivada do projeto sai de `--pc` (tarefa 13 do plano 01). Sem projeto ativo, `--pc` é o destaque neutro. Um teste de meta (tarefa 9) proíbe cor literal fora de `tokens.css`.
- Todo estado selecionado tem um segundo sinal além da cor (R-06.2): anel no projeto ativo, peso da fonte no segmento escolhido, `aria-current` ou `aria-checked`. Indicadores com forma própria: alerta é exclamação.
- Nenhum controle sem efeito na tela: o que ainda não tem fatia não aparece como botão (o rastreador acusa `sem-efeito`). Ver a pergunta 2 em "Perguntas abertas".
- Atalho com Ctrl nunca dispara com Alt ou AltGr pressionado (R-06.7); teclas por posição física (`KeyboardEvent.code`).
- Cada teste de critério leva no título o ID e a cláusula (`CA-01.3: ...`) e entra em `testes/criterios.json` na mesma tarefa, com arquivo, título exato, tipo e fatia (regras do índice).
- Cada estado de tela novo é registrado com `registrarEstado(2, nome, preparar)` na tarefa que o cria e listado em `testes/estados-esperados.json`.
- Commits `tipo(escopo): descrição` em pt-BR, sem coautoria, sem push.

## Foco de revisão

1. Pasta de rede que não responde (ou unidade mapeada caída), na partida, em "Tentar de novo" repetido e ao abrir: o principal, a interface e os outros projetos continuam respondendo; a sonda presa é descartada e substituída. Tarefa 6.
2. "Abrir projeto" acionado duas vezes seguidas (duplo clique, Ctrl+O repetido) e a mesma pasta chegando em dois pedidos ao mesmo tempo: um seletor só e um projeto só. Tarefas 1 e 7.
3. Fechar ou remover o projeto ativo, e fechar o último: o seguinte na barra vira ativo (se era o último da barra, o anterior); sem nenhum, a tela inicial aparece com o foco em "Abrir projeto". Tarefas 7 e 13.
4. Nome de exibição com HTML, emoji composto, marca de direção (U+202E) ou só caracteres invisíveis: aparece como texto, conta por caractere visível, as marcas de direção não entram e as iniciais seguem R-01.5. Tarefas 4 e 14.
5. `projetos.json` lido como "versão mais nova" ou "ilegível": abrir, renomear, trocar de cor e de projeto funcionam em memória, nada é gravado por cima (hash igual ao fechar) e o aviso aparece uma vez. Tarefas 7 e 15.

---

### Tarefa 1: Módulo de sistema — escolher pasta, mostrar no Explorer, abrir link (tarefa 12 do plano 01)

Conteúdo da tarefa 12 do plano 01, sem mudança; os acréscimos desta fatia estão marcados.

**Arquivos:**
- Criar: `src/principal/sistema/sistema.ts`, `src/principal/sistema/sistema-de-teste.ts` (só no artefato de teste)
- Testes: `src/principal/sistema/sistema.test.ts`, `testes/artefato-diario/sem-substitutos.test.ts`

**Interfaces:**
- Produz: `interface Sistema { escolherPasta(): Promise<string | null>; mostrarNoExplorer(caminhoReal: string): Promise<Resultado<void>>; abrirLink(url: string): Promise<Resultado<void>> }`. `abrirLink` só aceita URL absoluta `http:` ou `https:`, sem usuário e senha, até 2.048 caracteres; `mostrarNoExplorer` confere que é pasta local e não monta linha de comando; um só seletor de pasta por vez.
- Produz: no artefato de teste, `window.mimicTeste.sistema`: `proximaPasta(caminho | null)`, `chamadas(): Array<{ acao: string; valor: string }>`.
- Acréscimo: `criarSistema(janela: () => BrowserWindow | null, abrirNoShell = shell.openPath): Sistema`. `escolherPasta` usa `dialog.showOpenDialog(janela, { properties: ['openDirectory'] })`; a segunda chamada enquanto a primeira está aberta devolve a mesma promessa. `mostrarNoExplorer` faz `lstat` sem seguir link e exige pasta (`isDirectory()` e não `isSymbolicLink()`), recusa UNC e `\\?\`, e chama `abrirNoShell(caminho + '\\')`: a barra final faz o Windows recusar o caminho se ele virar arquivo entre a conferência e a abertura. O substituto de teste troca só a chamada final ao shell e a do seletor; a conferência é a mesma do real.

- [ ] **Passo 1:** `sistema.test.ts`: `abrirLink` recusa `file:`, `javascript:`, `data:`, `ms-msdt:`, `search-ms:`, UNC, `mimic:` e URL com credencial, e aceita `https://exemplo.invalid/a`; `mostrarNoExplorer` recusa arquivo e caminho de rede; duas chamadas simultâneas de `escolherPasta` abrem um seletor. Acréscimo: com `abrirNoShell` falso, uma pasta `a, b & c` chega com a barra final; um arquivo sem extensão e um nome cujo único irmão é `nome.cmd` devolvem `NAO_ENCONTRADO` e `abrirNoShell` não é chamado.
- [ ] **Passo 2:** `sem-substitutos.test.ts`: o asar de uso diário não contém `sistema-de-teste`.
- [ ] **Passo 3:** acréscimo, `testes/integracao/sistema/explorer-cmd.test.ts` (rótulo `depende-da-maquina`, com `comElectron` e o `shell.openPath` real): a pasta `loja` trocada por um arquivo `loja` com conteúdo de script e um `loja.cmd` ao lado, ambos gravando um marcador ao rodar; `mostrarNoExplorer` devolve erro e, depois de 2 segundos, o marcador não existe.
- [ ] **Passo 4:** implementar e rodar. Commit `feat(sistema): ponto único de pasta, Explorer e link`.

### Tarefa 2: Dados de teste e montador de cenário (tarefa 14 do plano 01)

Conteúdo da tarefa 14 do plano 01, sem mudança.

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

### Tarefa 3: Manifesto de critérios e rastreador de telas (tarefa 15 do plano 01)

Conteúdo da tarefa 15 do plano 01; o passo 1 inclui também os critérios desta fatia.

**Arquivos:**
- Criar: `testes/criterios.json`, `docs/produto/planos/estado.json`, `scripts/gerar-matriz.mjs`, `testes/meta/cobertura-criterios.test.ts`, `testes/apoio/rastreador.ts`, `testes/apoio/pagina-com-defeitos.html`, `testes/e2e/fundacao/rastreador.spec.ts`

**Interfaces:**
- Produz: `criterios.json`: `{ [ca: string]: { fechaNaFatia: number; clausulas: Array<{ texto: string; tipo: 'unitario' | 'integracao' | 'e2e' | 'artefato-diario' | 'longo' | 'manual'; arquivo: string; titulo: string; fatia: number }> } }`, com as regras do índice. `gerar-matriz.mjs` produz a matriz critério, cláusula, teste e resultado para a evidência da auditoria.
- Produz: `rastrear(janela, estados, larguras: number[]): Promise<Achado[]>`, com `type Achado = { estado: string; largura: number; tipo: 'axe' | 'sem-nome' | 'sem-efeito' | 'sem-resposta-ao-foco' | 'sem-resposta-ao-mouse' | 'rolagem-horizontal' | 'texto-cortado' | 'erro-de-console' | 'violacao-de-politica'; alvo: string }`. Aciona cada elemento interativo e registra efeito (mudança de DOM, foco ou chamada da API).

- [ ] **Passo 1:** preencher `criterios.json` para os critérios do plano 01, cláusula por cláusula, e as entradas dos demais com `fechaNaFatia` do índice; as cláusulas dos critérios da fatia 02 entram com o arquivo e o título que este plano define (sem teste ainda, porque a fatia não está fechada); `estado.json` com nenhuma fatia fechada.
- [ ] **Passo 2:** `cobertura-criterios.test.ts`, com as regras do índice. Autoteste: com um manifesto de exemplo contendo um teste pulado, um sem asserção e uma cláusula sem teste numa fatia marcada como fechada, o verificador acusa os três.
- [ ] **Passo 3:** `rastreador.spec.ts`: sobre `pagina-com-defeitos.html` (botão sem efeito, campo sem rótulo, erro de console, violação do axe, rolagem horizontal em 800 px, texto cortado sem reticências), o rastreador acusa os seis; sobre a janela da fundação em 800, 1280 e 1920, zero achados.
- [ ] **Passo 4:** rodar (falham), implementar, rodar (passam). Commit `test(meta): manifesto de critérios e rastreador`.

### Tarefa 4: Regras puras do projeto — iniciais, próxima cor e nome

**Arquivos:**
- Criar: `src/compartilhado/projetos/cores.ts`, `src/compartilhado/projetos/regras.ts`, `src/compartilhado/textos.ts`
- Modificar: `src/principal/dados/esquemas.ts` (passa a importar `CORES_DE_PROJETO` e `CorDeProjeto` de `cores.ts`)
- Testes: `src/compartilhado/projetos/regras.test.ts`, `src/compartilhado/projetos/CA-07.5.test.ts`

**Interfaces:**
- Produz: `CORES_DE_PROJETO` e `type CorDeProjeto` em `cores.ts` (sem Node, usáveis pelos dois lados).
- Produz: `iniciais(nome: string): string` (R-01.5: os dois primeiros caracteres alfanuméricos, `\p{L}` ou `\p{N}`, em maiúsculas pt-BR; com um só, um; sem nenhum, os dois primeiros grafemas visíveis).
- Produz: `proximaCor(emUso: readonly CorDeProjeto[]): CorDeProjeto` (R-01.6: menor chave livre; com as 8 em uso, a menos usada, empate pela menor chave).
- Produz: `LIMITE_DO_NOME = 40`; `limparNome(texto: string): string` (remove `\p{Cc}` e as marcas de direção U+202A a U+202E e U+2066 a U+2069); `contarVisiveis(texto: string): number` (grafemas por `Intl.Segmenter`); `validarNome(texto: string): { ok: true; nome: string } | { ok: false; erro: 'vazio' | 'longo' }` (aplica `limparNome`, tira os espaços das pontas; `vazio` se não sobrar grafema fora de `\p{White_Space}` e `\p{Cf}`; `longo` acima de 40).
- Produz: `textos.ts` com os textos de F-01 e F-07 como funções: `recusaDePasta(caminho, motivo)`, os quatro motivos de R-01.4 (`'é a raiz de um disco'`, `` `está dentro do projeto ${nome}` ``, `` `contém o projeto ${nome}` ``, `'é a pasta de dados do Mimic'`), `PASTA_EM_REDE`, `semLeitura(caminho)`, `pastaIndisponivel(caminho, motivo)`, `LISTA_REINICIADA`, `CONFIGURACOES_REINICIADAS`, `falhaAoGravarDados(motivo)`, `NOME_OBRIGATORIO = 'Informe um nome para o projeto'`, `ABRA_UMA_PASTA = 'Abra uma pasta para começar'`.

- [ ] **Passo 1:** `CA-07.5.test.ts`: `.github` → `GI`, `_old` → `OL`, `x` → `X`, `my app` → `MY`; e `Loja` → `LO`, `ação` → `AÇ`, `🚀🔥` → `🚀🔥`, `👨‍👩‍👧x` → `X`.
- [ ] **Passo 2:** `regras.test.ts`: `proximaCor([])` = `c1`; `['c1','c3']` → `c2`; as 8 uma vez cada → `c1`; as 8 com `c1` e `c2` duas vezes → `c3`. `validarNome('  Loja  ')` → `Loja`; `''`, `'   '`, `'\u200B'` → `vazio`; 40 letras passa e 41 → `longo`; `'👨‍👩‍👧'` conta 1; `'a\u202Eb'` vira `ab`; `'<b>x</b>'` passa igual.
- [ ] **Passo 3:** rodar (falham), implementar, rodar (passam). Commit `feat(projetos): iniciais, próxima cor e validação do nome`.

### Tarefa 5: Formato 2 de `projetos.json` e carga com cor inválida

**Arquivos:**
- Modificar: `src/principal/dados/esquemas.ts`, `src/principal/dados/migracoes.ts`, `testes/apoio/dados-do-mimic.ts` (grava o formato 2)
- Testes: `src/principal/dados/esquemas.test.ts`, `src/principal/dados/migracoes.test.ts`

**Interfaces:**
- Produz: `VERSAO_PROJETOS = 2`. Projeto ganha `aberto: boolean` (`.catch(true)`; fechado e removido ficam com `false` e guardam nome e cor por pasta, D-064) e `interface: { visao: 'editor' | 'terminal' | 'dividir'; arvore: { editor: boolean; terminal: boolean; dividir: boolean }; divisoria: number | null }`, cada campo com `.catch` para o padrão `{ visao: 'editor', arvore: { editor: true, terminal: false, dividir: false }, divisoria: null }` (padrões tirados do mockup aprovado). `cor` passa a `z.enum(CORES_DE_PROJETO).nullable().catch(null)`: cor ausente ou inválida chega como `null` e quem atribui é o serviço (tarefa 7), com `proximaCor` sobre os projetos abertos lidos antes dele. `divisoria` só inteiro de 320 a 20.000.
- Produz: `MIGRACOES_PROJETOS[1]`: versão 1 → 2, acrescenta `aberto: true` e a `interface` padrão, preserva campo desconhecido.

- [ ] **Passo 1:** `esquemas.test.ts`: cor `"red;background:url(x)"` vira `null` e os demais campos do projeto ficam; `visao: "x"` volta a `editor` e `arvore.terminal` continua o lido; `divisoria: -5` vira `null`; projeto sem `aberto` lê como aberto.
- [ ] **Passo 2:** `migracoes.test.ts`, a partir de cada versão anterior (CA-G.9, "migração testada a partir de cada versão anterior"): dados da versão 1 com dois projetos viram versão 2 com os mesmos ids, nomes, cores e ordem, `aberto: true` e a `interface` padrão; a cópia `projetos.v1.json` existe antes e é igual ao original; a versão 0 fictícia do teste existente continua passando por 0 → 1 → 2.
- [ ] **Passo 3:** rodar (falham), implementar, atualizar `criarDadosDoMimic` para o formato 2, rodar (passam). Commit `feat(dados): formato 2 de projetos com estado da interface por projeto`.

### Tarefa 6: Sonda de pastas — verificação com limite de 2 segundos

**Arquivos:**
- Criar: `src/principal/arquivos/verificar-pasta.ts`, `src/sonda/index.ts`, `src/principal/projetos/sonda.ts`
- Modificar: `electron.vite.config.ts` (entrada `sonda`, como `terminais` e `vigia`), `docs/produto/decisoes.md`
- Testes: `src/principal/arquivos/verificar-pasta.test.ts`, `testes/integracao/projetos/sonda.test.ts`, `testes/integracao/projetos/rede-inalcancavel.test.ts`

**Interfaces:**
- Produz: `verificarPasta(caminho: string): Promise<{ estado: 'disponivel'; chave: string; exibicao: string } | { estado: 'indisponivel'; codigo: CodigoErro }>`: `chaveCanonica`, `stat` (pasta, senão `NAO_ENCONTRADO`) e `opendir` com uma leitura (`ACESSO_NEGADO` quando negada), com os códigos do contrato.
- Produz: `type ResultadoDaVerificacao` = o retorno de `verificarPasta`; `class Sonda { verificar(caminho: string, limiteMs = 2000): Promise<ResultadoDaVerificacao>; encerrar(): void }` no principal. A verificação roda num `utilityProcess` (`src/sonda/index.ts`) iniciado sob demanda, com `UV_THREADPOOL_SIZE=16`; cada pedido tem limite próprio e, estourado, devolve `{ estado: 'indisponivel', codigo: 'TEMPO_ESGOTADO' }`; quando há pedido estourado e nenhum outro em andamento, o processo é encerrado e o próximo pedido sobe outro. Mensagens validadas por zod nos dois lados, como as do processo de terminais.
- Produz: no artefato de teste, `MIMIC_TESTE_PASTAS_MUDAS` (JSON, lista de caminhos), lida só sob `__MIMIC_TESTE__` pela sonda: esses caminhos nunca respondem.
- Decisão a registrar em `decisoes.md`: quarto processo auxiliar (sonda de pastas), com o motivo (uma chamada de disco a uma pasta de rede inalcançável prende uma linha do threadpool do libuv por dezenas de segundos e não pode ser cancelada), a alternativa descartada (threadpool maior no próprio principal: não libera as linhas presas) e o custo de reverter (baixo).

- [ ] **Passo 1:** `verificar-pasta.test.ts` (pasta temporária): pasta existente → `disponivel` com a chave de `chaveCanonica`; apagada → `NAO_ENCONTRADO`; trocada por arquivo → `NAO_ENCONTRADO`; com leitura negada por `icacls` → `ACESSO_NEGADO`.
- [ ] **Passo 2:** `sonda.test.ts` (com `comElectron`): cinco caminhos mudos e uma pasta local pedidos juntos: a local responde em até 500 ms e os cinco devolvem `TEMPO_ESGOTADO` entre 2.000 e 2.500 ms; depois disso o processo da sonda não existe mais e uma nova verificação local responde; vinte "Tentar de novo" seguidos num caminho mudo deixam no máximo um processo de sonda vivo; mensagem com campo desconhecido é recusada.
- [ ] **Passo 3:** `rede-inalcancavel.test.ts` (rótulo `depende-da-maquina`; roda no processo do Vitest, nunca num processo do Mimic): `verificarPasta('\\\\192.0.2.1\\mimic-teste')` dentro de `Sonda` devolve `TEMPO_ESGOTADO` em até 2.500 ms e uma verificação local feita durante ela responde em até 500 ms.
- [ ] **Passo 4:** rodar (falham), implementar, rodar (passam). Registrar a decisão. Commit `feat(projetos): sonda de pastas com limite de tempo`.

### Tarefa 7: Serviço de projetos

**Arquivos:**
- Criar: `src/principal/projetos/servico.ts`, `src/principal/projetos/tipo-de-unidade.ts`, `src/compartilhado/projetos/visao.ts`
- Testes: `src/principal/projetos/servico.test.ts`, `src/principal/projetos/tipo-de-unidade.test.ts`, `testes/integracao/projetos/mesma-pasta.test.ts`

**Interfaces:**
- Consome: `Armazem<Projetos>` (tarefa 10 do plano 01), `Sonda` (tarefa 6), `proximaCor`, `validarNome`, `textos` (tarefa 4), `chaveCanonica`, `normalizarParaExibicao`, `estaDentro` (`canonico.ts`), `Supervisor.listar` e `Supervisor.encerrar` (tarefa 4 do plano 01).
- Produz, em `visao.ts` (compartilhado): `type EstadoDoProjeto = 'verificando' | 'disponivel' | 'indisponivel'`; `type ProjetoNaBarra = { id: string; pastaId: string; nome: string; cor: CorDeProjeto; caminho: string; estado: EstadoDoProjeto; motivo: string | null; interface: InterfaceDoProjeto }` (`caminho` só para exibição: tooltip, configurações e mensagem; nunca volta ao principal); `type VisaoDosProjetos = { projetos: ProjetoNaBarra[]; ativoId: string | null }`; `type Aviso = { id: string; nivel: 'erro' | 'aviso'; texto: string }`.
- Produz: `class ServicoDeProjetos` com `constructor(deps: { armazem: Armazem<Projetos>; inicial: Projetos; somenteMemoria: boolean; sonda: Pick<Sonda, 'verificar'>; tipoDeUnidade(caminhoReal: string): Promise<'fixa' | 'removivel' | 'rede' | 'desconhecida'>; chaveDaPastaDeDados: string; terminais: Pick<Supervisor, 'listar' | 'encerrar'>; avisar(aviso: Omit<Aviso, 'id'>): void; novoId(): string })` e os métodos `visao(): VisaoDosProjetos`, `aoMudar(fn: (v: VisaoDosProjetos) => void): () => void`, `iniciar(): Promise<void>`, `abrirCaminho(caminho: string): Promise<Resultado<{ projetoId: string }>>`, `ativar(id)`, `fechar(id)`, `removerDaLista(id)`, `renomear(id, nome)`, `mudarCor(id, cor)`, `localizar(id, caminho)`, `tentarDeNovo(id)`, `guardarInterface(id, parcial: Partial<InterfaceDoProjeto>)`, todos `Promise<Resultado<void>>` com `NAO_ENCONTRADO` para id desconhecido ou fechado, e `raizDe(projetoId: string, pastaId: string): string | null` (caminho real, só de projeto aberto e disponível).
- Regras fixadas aqui: `abrirCaminho` serializa pedidos (fila única) e verifica a pasta pela sonda (chave e leitura); pasta sem leitura → aviso `semLeitura` e nenhum projeto criado; recusa nesta ordem: raiz de disco, pasta de dados do Mimic (chave dela ou dentro dela), dentro de projeto aberto, contém projeto aberto; mesma chave de projeto aberto → ativa o existente; mesma chave de projeto fechado → reabre com nome e cor guardados, no fim da barra; nova → nome = nome da pasta, cor = `proximaCor` dos abertos, no fim da barra, ativa. Projeto indisponível sem chave compara pelo caminho de exibição sem caixa. `tipoDeUnidade` `rede` ou `removivel` → aviso `PASTA_EM_REDE` e abre. Fechar ou remover o ativo ativa o seguinte na barra, senão o anterior, senão nenhum. Fechar encerra os terminais do projeto e marca `aberto: false`. `renomear` usa `validarNome`; `localizar` aceita só pasta cuja chave não pertença a outro projeto aberto e preserva id, nome e cor. Com `somenteMemoria` (leitura `versao-mais-nova` ou `ilegivel`), nada vai para o `armazem`. Na carga, projeto aberto com `cor: null` recebe `proximaCor` em ordem da barra e é gravado.
- Produz: `tipoDeUnidade` por `%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe -NoProfile -NonInteractive -Command [System.IO.DriveInfo]::new('<letra>:').DriveType`, caminho absoluto, sem shell, limite de 2 s (estourado: `desconhecida`); UNC é `rede` sem processo.

- [ ] **Passo 1:** `servico.test.ts` (sonda, unidade, terminais e armazém falsos; relógio falso):
  - recusas com o texto exato: `C:\` ("é a raiz de um disco"), subpasta de X ("está dentro do projeto X"), pasta-mãe de X ("contém o projeto X"), a pasta de dados ("é a pasta de dados do Mimic"); `proj-outro` ao lado de `proj` abre;
  - duas chamadas simultâneas de `abrirCaminho` com a mesma pasta criam um projeto e ativam o mesmo id;
  - fechar X com nome "Loja" e cor `c4` e abrir a mesma pasta de novo devolve "Loja" e `c4` no fim da barra;
  - fechar o ativo do meio ativa o seguinte; o último da barra ativa o anterior; o único deixa `ativoId: null`; fechar encerra cada terminal de `terminais.listar(id)`;
  - na partida, cada projeto começa `verificando`; um que a sonda devolve em 10 ms fica `disponivel` sem esperar outro que devolve `TEMPO_ESGOTADO` em 2 s; o indisponível tem `motivo` "tempo esgotado"; ativo indisponível continua ativo (R-01.11); nenhum projeto é removido sozinho;
  - `localizar` mantém id, nome e cor e passa a `disponivel`; `tentarDeNovo` com a pasta de volta passa a `disponivel`;
  - cor `null` na carga, com `c1` e `c2` em uso, vira `c3` e é gravada; os demais projetos ficam iguais;
  - com `somenteMemoria`, abrir, renomear, mudar cor e ativar mudam a `visao()` e o armazém não recebe nenhum `alterar`;
  - `renomear(id, '   ')` devolve `ENTRADA_INVALIDA` e o nome anterior continua.
  - a sonda devolve `ACESSO_NEGADO` para a pasta escolhida: aviso "Não foi possível ler <caminho>: acesso negado" e nenhum projeto criado; `tipoDeUnidade` `rede`: aviso "Pasta em rede ou removível: a atualização automática pode falhar" e o projeto abre.
- [ ] **Passo 2:** `mesma-pasta.test.ts` (pastas reais, sonda real): a mesma pasta por caixa diferente, com `..`, por junção e pelo nome curto (gerado como em `canonico.test.ts`) dá um projeto só e o mantém ativo.
- [ ] **Passo 3:** `tipo-de-unidade.test.ts`: `C:\` → `fixa` (integração leve); executor falso que demora 3 s → `desconhecida`; `\\servidor\x` → `rede` sem chamar o executor.
- [ ] **Passo 4:** rodar (falham), implementar, rodar (passam). Commit `feat(projetos): serviço de projetos com recusas, mesma pasta e verificação`.

### Tarefa 8: Canais de projetos, árvore mínima e avisos

**Arquivos:**
- Criar: `src/compartilhado/canais-projetos.ts`, `src/principal/canais/projetos.ts`, `src/principal/projetos/administrador.ts`
- Modificar: `src/compartilhado/canais.ts`, `src/principal/canais/instalar.ts`, `src/principal/index.ts`, `src/principal/sistema/sistema-de-teste.ts`, `docs/produto/canais.md` (regerado)
- Testes: `testes/integracao/canais/matriz.test.ts` (casos novos), `testes/meta/inventario-canais.test.ts` (sem mudança; passa com o inventário regerado), `src/principal/projetos/administrador.test.ts`

**Interfaces:**
- Produz canais (todos com `casos` e `naoSeAplica` declarados): `projetos.listar {}` → `VisaoDosProjetos`; `projetos.abrir {}` → `{ projetoId: string } | null` (o principal abre o seletor; cancelar devolve `null` sem mudar nada); `projetos.ativar`, `projetos.fechar`, `projetos.removerDaLista`, `projetos.tentarDeNovo`, `projetos.localizarPasta` (abre o seletor), `projetos.mostrarNoExplorer`, todos `{ projetoId }` → `null`; `projetos.renomear { projetoId, nome: string (até 400) }`; `projetos.mudarCor { projetoId, cor }`; `projetos.guardarInterface { projetoId, visao?, arvore?, divisoria? }`; `arvore.listar { projetoId, pastaId, relativo }` → `Array<{ nome: string; tipo: 'arquivo' | 'pasta' | 'outro' }>`, por `listarNoProjeto(raizDe(...), relativo)`, pastas antes, depois por nome com `localeCompare('pt-BR', { numeric: true })`; `app.estado {}` → `{ administrador: boolean }`.
- Produz eventos: `projetos.mudou` (`VisaoDosProjetos`) e `avisos.novo` (`Aviso`).
- Produz: `mostrarNoExplorer` do canal falha → o serviço reverifica o projeto, que passa a `indisponivel` (R-07.4: "mostra a mensagem de pasta indisponível").
- Produz: `ehAdministrador(executar = execFile): Promise<boolean>`: `%SystemRoot%\System32\whoami.exe /groups` contém `S-1-16-12288`; limite de 2 s, falha = `false`. No artefato de teste, `MIMIC_TESTE_ADMINISTRADOR=1` força `true`.
- Produz: a barra de título do sistema (`setTitleBarOverlay`) acompanha a cor do projeto ativo a cada `projetos.mudou` (tarefa 10 define a cor).
- O principal monta tudo em `index.ts`: `ServicoDeProjetos` com `somenteMemoria` = aviso de leitura de `projetos.json` em `versao-mais-nova` ou `ilegivel`; o `Supervisor` não muda nesta fatia.

- [ ] **Passo 1:** `matriz.test.ts`: para cada canal novo, os casos declarados, com os títulos exatos; `projeto-inexistente` com id desconhecido e com id de projeto fechado; `arvore.listar` com `relativo` `..\\x` devolve `ENTRADA_INVALIDA` sem tocar o disco; `projetos.renomear` com `nome` de 401 caracteres é recusado pelo esquema.
- [ ] **Passo 2:** `administrador.test.ts`: saída falsa com `S-1-16-12288` → `true`; sem → `false`; executor que não responde em 2 s → `false`.
- [ ] **Passo 3:** rodar (falham), implementar, `npm run gerar-inventario`, rodar (passam, com `inventario-canais.test.ts`). Commit `feat(canais): projetos, árvore mínima e avisos`.

### Tarefa 9: Casca — layout, estado da interface, atalhos e avisos flutuantes

**Arquivos:**
- Criar: `src/interface/casca/Casca.tsx`, `src/interface/casca/casca.css`, `src/interface/casca/TelaInicial.tsx`, `src/interface/estado/loja.ts`, `src/interface/atalhos/atalhos.ts`, `src/interface/avisos/Avisos.tsx`, `src/interface/comum/Tooltip.tsx`, `src/interface/comum/icone-mimic.tsx`
- Modificar: `src/interface/App.tsx`, `src/interface/main.tsx`, `src/interface/estilos.css`, `src/interface/terminal/gancho-teste.ts`, `docs/produto/decisoes.md`
- Testes: `src/interface/atalhos/atalhos.test.ts`, `src/interface/estado/loja.test.ts`, `testes/meta/cores-literais.test.ts`, `testes/e2e/casca/tela-inicial.spec.ts`

**Interfaces:**
- Produz: `loja` (`useSyncExternalStore`) com `{ projetos: VisaoDosProjetos; avisos: Aviso[]; administrador: boolean; focoPorProjeto: Map<string, { regiao: Regiao; elemento: string | null }> }`, alimentada por `projetos.listar` e pelos eventos `projetos.mudou` e `avisos.novo`. Nada em `localStorage` (D-049).
- Produz: `type Regiao = 'barra-de-titulo' | 'barra-de-projetos' | 'arvore' | 'editor' | 'terminal' | 'barra-de-status'` (as regiões do vocabulário que existem nesta fatia, nessa ordem).
- Produz: `registrarAtalho(def: { codigo: string; ctrl?: boolean; shift?: boolean; contexto: 'global' | Regiao; acao: () => void }): () => void` e `tratarTecla(evento: KeyboardEvent, regiaoAtual: Regiao | null): boolean`, por `KeyboardEvent.code`; com `altKey` ou `getModifierState('AltGraph')` nada dispara.
- Produz: `Casca`: grade do mockup (barra de título 38 px; barra de projetos 54 px; árvore; área principal; barra de status 26 px); sem projeto, `TelaInicial` (ícone do Mimic, `ABRA_UMA_PASTA`, botão "Abrir projeto" com `Ctrl O`) e árvore, área principal e barra de status ocultas. `--pc` na raiz do documento = cor do projeto ativo, ou o neutro de `tokens.css`. `document.title` = `"<projeto> — Mimic"`, ou `"Mimic"` sem projeto (R-06.12; o arquivo ou terminal entra nas fatias 05 e 06).
- Produz: `Avisos`: pilha no canto inferior direito, cada aviso com o texto e o botão "Fechar"; erro não some sozinho; `aviso` some em 8 s; `role="status"` (aviso) e `role="alert"` (erro).
- Produz: `Tooltip` próprio, que abre com o mouse e com o foco e mostra o atalho (R-06.6).
- Produz: marca `pronto` no gancho de teste (`marcas()`), em ms desde a época, quando a barra de projetos e a árvore do ativo (ou a tela inicial) estão desenhadas.
- A área de terminais provisória da fundação deixa de ser o `App`: vai para a visão Terminal (tarefa 12); `mimicTeste.mostrarTerminal(id)` passa a pôr a visão em Terminal antes.
- Decisões a registrar em `decisoes.md` (adiantando itens da tarefa 16 do plano 01): onde mora o estado da interface (loja única alimentada pelo principal, sem armazenamento da página); registro de atalhos por contexto (este módulo); abordagem de estilo (um `.css` por componente, só com variáveis de `tokens.css`).

- [ ] **Passo 1:** `atalhos.test.ts`: Ctrl+O global dispara; com `altKey` e com AltGraph não dispara; `Digit1` com Ctrl dispara o atalho de posição 1 em layout que produz `!`; atalho de contexto `arvore` só com a região `arvore`.
- [ ] **Passo 2:** `loja.test.ts`: `projetos.mudou` substitui a visão; `avisos.novo` acrescenta; fechar remove só aquele.
- [ ] **Passo 3:** `cores-literais.test.ts`: nenhum `#hex`, `rgb(`, `hsl(` nem nome de cor em `src/interface/**/*.css` e `*.tsx` fora de `tokens.css` e `tokens.ts`.
- [ ] **Passo 4:** `tela-inicial.spec.ts`: sem dados, aparecem o ícone, "Abra uma pasta para começar" e o botão "Abrir projeto" com o atalho; árvore, área principal e barra de status não existem; o título da janela é "Mimic"; cancelar o seletor (`proximaPasta(null)`) não muda nada; dois cliques seguidos no botão abrem um seletor só (`chamadas()` com um `escolherPasta`); `--pc` é o neutro. Registrar o estado `tela-inicial`.
- [ ] **Passo 5:** rodar (falham), implementar, rodar (passam); rodar também `testes/e2e/fundacao/tela-cheia.spec.ts`, `testes/e2e/fundacao/porta-remontagem.spec.ts` e a prova de carga de `testes/desempenho/`, que passam a abrir com `criarDadosDoMimic('3-projetos')` e continuam verdes sem outra mudança. Registrar as decisões. Commit `feat(interface): casca, estado, atalhos e avisos`.

### Tarefa 10: Barra de título e controles da janela

**Arquivos:**
- Criar: `src/interface/casca/BarraDeTitulo.tsx`, `src/interface/casca/barra-de-titulo.css`, `src/compartilhado/barra-de-titulo.ts`, `testes/apoio/entrada-do-sistema.ts`, `testes/apoio/entrada-do-sistema.ps1`
- Modificar: `src/principal/janela/criar-janela.ts`
- Testes: `src/compartilhado/barra-de-titulo.test.ts`, `testes/e2e/janela/barra-de-titulo.spec.ts`, `testes/e2e/janela/CA-06.8.spec.ts`, `testes/manuais/CA-06.8-encaixe.md`

**Interfaces:**
- Consome: `PALETA` e `misturar` de `src/interface/estilo/tokens.ts` (tarefa 13 do plano 01).
- Produz: `corDaBarraDeTitulo(cor: CorDeProjeto | null): { fundo: string; simbolo: string }`: o mesmo tingimento do mockup (`--pc` a 13 % sobre o fundo) em hexadecimal, e o símbolo dos controles com 4,5:1 sobre ele; `null` dá o neutro.
- Produz: janela com `titleBarStyle: 'hidden'` e `titleBarOverlay: { height: 38, color, symbolColor }` (controles do sistema, com o encaixe do Windows 11); o principal chama `setTitleBarOverlay` quando o ativo ou a cor dele muda.
- Produz: `BarraDeTitulo`: ícone do Mimic, "Mimic" (D-076), nome do projeto ativo, "Administrador" quando `app.estado` diz, e o seletor de visão (tarefa 12) só com projeto ativo e disponível (R-06.12). A barra é `app-region: drag`; ícone, nomes e seletor não são; pelo menos 48 px livres de arrasto; a área dos controles é reservada por `env(titlebar-area-x)` e `env(titlebar-area-width)`. Nome do projeto com reticências até 8 caracteres e o completo no `Tooltip`.
- Produz: `entradaDoSistema`: `mover(x, y)`, `clicar(x, y)`, `duploClique(x, y)`, `arrastar(de, para)` por `SendInput` (user32) num `pwsh -NoProfile` de teste, em coordenadas de tela convertidas pela escala do monitor.

- [ ] **Passo 1:** `barra-de-titulo.test.ts`: para as 8 cores e o neutro, `contraste(simbolo, fundo) >= 4.5` e `fundo` igual ao tingimento de `tokens.css`.
- [ ] **Passo 2:** `barra-de-titulo.spec.ts` (CA-06.10 e CA-D.4, cláusulas antecipadas): com projeto, a barra mostra "Mimic" e o nome nas três visões; sem aba e sem terminal, só "Mimic" e o projeto; o título da janela é "<projeto> — Mimic"; com `MIMIC_TESTE_ADMINISTRADOR=1`, "Administrador" aparece; em 800 px com nome de 40 caracteres, o nome tem reticências e o `Tooltip` mostra o completo, nenhum elemento invade o retângulo dos controles e há 48 px de arrasto; o seletor tem `app-region: no-drag`. Registrar `barra-de-titulo-nome-longo`.
- [ ] **Passo 3:** `CA-06.8.spec.ts` (rótulo `depende-da-maquina`; janela em primeiro plano): pelo `entradaDoSistema`, clicar em minimizar → `isMinimized()`; restaurar pela API → visível; clicar em maximizar → `isMaximized()`; clicar de novo → restaurada; arrastar a faixa livre da barra 200 px para a direita → `getBounds().x` aumenta 200 ± 4; duplo clique na faixa → maximizada, e de novo → restaurada. As posições dos botões vêm da largura dos controles lida de `env(titlebar-area-width)`.
- [ ] **Passo 4:** `CA-06.8-encaixe.md`: roteiro manual do menu de encaixe ao passar o mouse sobre maximizar, com espaço para data e resultado.
- [ ] **Passo 5:** rodar (falham), implementar, rodar (passam). Commit `feat(janela): barra de título própria com os controles do sistema`.

### Tarefa 11: Barra de projetos

**Arquivos:**
- Criar: `src/interface/projetos/BarraDeProjetos.tsx`, `src/interface/projetos/IconeDeProjeto.tsx`, `src/interface/projetos/barra-de-projetos.css`
- Testes: `testes/e2e/projetos/barra-de-projetos.spec.ts`

**Interfaces:**
- Consome: `loja`, `iniciais`, `PALETA`, `Tooltip`, `registrarAtalho`, canais `projetos.*`.
- Produz: `BarraDeProjetos` (`nav` "Projetos", 54 px): um botão por projeto aberto, na ordem, com as iniciais sobre a cor (inativo com o tom do mockup, `.pj.off`), o ativo com o anel duplo do mockup e `aria-current="true"`; `verificando` usa o estado "carregando" de `tokens.md`; `indisponivel` leva a exclamação do mockup (`.pj .al`, texto alternativo "pasta indisponível"); `Tooltip` com nome, caminho e atalho (`Ctrl+N` até o nono). A lista rola; o pé fica fixo com "Abrir projeto" (`Ctrl+O`) e, quando houver a fatia 07, "Configurações" (R-01.13, R-07.1). Clique ativa; Ctrl+1 a Ctrl+9 ativam pela posição, contando indisponíveis; Ctrl+O e o botão chamam `projetos.abrir`, bloqueados enquanto o seletor está aberto, com indicador depois de 200 ms (R-06.10).

- [ ] **Passo 1:** `barra-de-projetos.spec.ts` (`criarDadosDoMimic('3-projetos')`): três botões com as iniciais certas e a cor de cada um; o ativo tem `aria-current` e o anel; Ctrl+2 ativa o segundo; AltGr+2 não; o `Tooltip` abre pelo foco e mostra nome, caminho e "Ctrl+2"; o nome `<img src=x onerror=alert(1)>` aparece como texto e a página não ganha `img`. Registrar `barra-3-projetos`.
- [ ] **Passo 2:** rodar (falha), implementar, rodar (passa). Commit `feat(projetos): barra de projetos`.

### Tarefa 12: Visões, Dividir, árvore mínima, regiões e foco

**Arquivos:**
- Criar: `src/interface/visoes/AreaPrincipal.tsx`, `src/interface/visoes/SeletorDeVisao.tsx`, `src/interface/visoes/Divisoria.tsx`, `src/interface/visoes/visoes.css`, `src/interface/visoes/EditorProvisorio.tsx`, `src/interface/terminal/AreaDeTerminaisProvisoria.tsx`, `src/interface/arvore/ArvoreMinima.tsx`, `src/interface/foco/regioes.ts`
- Testes: `src/interface/foco/regioes.test.ts`, `src/interface/visoes/divisoria.test.ts`, `testes/e2e/casca/visoes.spec.ts`, `testes/e2e/casca/regioes.spec.ts`

**Interfaces:**
- Produz: `SeletorDeVisao`: grupo de três opções (`role="radiogroup"`, setas trocam, `aria-checked`), "Editor", "Terminal", "Dividir"; o escolhido com `--pc`, peso 600 e cor de texto do mockup. Troca chama `projetos.guardarInterface` e é mantida por projeto (R-06.5).
- Produz: `AreaPrincipal`: Editor ou Terminal ocupando a área toda, ou Dividir com editor à esquerda, `Divisoria` e terminal à direita; a visão escondida é desmontada do foco (`inert`) e o terminal só é redimensionado depois de visível (R-06.13). `EditorProvisorio` mostra a orientação de R-03.12 como texto; `AreaDeTerminaisProvisoria` é a área da fundação (uma aba por terminal criado pela ponte de teste) e, sem terminal, mostra "Novo terminal (Ctrl+Shift+')" como texto.
- Produz: `posicaoDaDivisoria(atual: number, tecla: 'ArrowLeft' | 'ArrowRight' | 'Home' | 'End', largura: number): number` (passo de 16 px, limites de 320 px de cada lado) e duplo clique que divide ao meio; valor gravado em `divisoria`.
- Produz: `ArvoreMinima`: `role="tree"` com o nome do projeto no topo e o primeiro nível da pasta por `arvore.listar` (`role="treeitem"`, setas movem, sem abrir pastas); visível conforme `interface.arvore[visao]`.
- Produz: `proximaRegiao(atual: Regiao | null, visiveis: Regiao[], sentido: 1 | -1): Regiao` e os atalhos F6 e Shift+F6 (regiões visíveis com algo focável, na ordem do vocabulário), Ctrl+Shift+E (foca a árvore, mostrando-a se escondida), Ctrl+Shift+B (mostra ou esconde a árvore da visão atual), Ctrl+Shift+J (liga e desliga Dividir; desligar volta à visão do lado com foco), Ctrl+' (troca Editor e Terminal; em Dividir troca o foco). Trocar de visão leva o foco ao elemento em que estava na visão que apareceu; trocar de projeto volta à região e ao elemento daquele projeto (R-06.9).

- [ ] **Passo 1:** `regioes.test.ts`: de `barra-de-projetos`, F6 vai a `arvore`; com a árvore escondida, pula para `editor`; Shift+F6 de `barra-de-titulo` dá a volta para a última visível. `divisoria.test.ts`: passos de 16 px, limites de 320 px, Home e End nos limites.
- [ ] **Passo 2:** `visoes.spec.ts` (cláusulas antecipadas de CA-06.9 e CA-D.2): o seletor troca as três visões e em Editor e Terminal só uma aparece; em Dividir aparecem as duas e a divisória se move por arrasto e por setas (16 px), Home e End vão aos limites e duplo clique divide ao meio; X em Terminal e Y em Editor, trocar e voltar mantém cada visão; reabrir o Mimic mantém visão, árvore por visão e divisória de cada projeto. Registrar `visao-editor`, `visao-terminal`, `visao-dividir`, `arvore-escondida`.
- [ ] **Passo 3:** `regioes.spec.ts`: só com o teclado, F6 percorre barra de título, barra de projetos, árvore e área visível; após cada passo o elemento ativo não é o `body` e tem o anel duplo (contorno calculado com as duas cores de `tokens.css`); Ctrl+Shift+E foca a árvore; Ctrl+Shift+J com o foco no editor provisório e de novo volta a Editor com o foco nele; trocar de X (foco na árvore) para Y e voltar devolve o foco à árvore de X.
- [ ] **Passo 4:** rodar (falham), implementar, rodar (passam). Commit `feat(interface): visões, Dividir, árvore mínima e regiões`.

### Tarefa 13: Fluxos de projeto ponta a ponta

**Arquivos:**
- Criar: `src/interface/projetos/ProjetoIndisponivel.tsx`, `testes/apoio/projetos-na-interface.ts`
- Testes: `testes/e2e/projetos/CA-01.1.spec.ts`, `CA-01.3.spec.ts`, `CA-01.4.spec.ts`, `CA-01.5.spec.ts`, `CA-01.6.spec.ts`, `CA-01.9.spec.ts`, `CA-01.10.spec.ts`, `CA-01.12.spec.ts` (todos em `testes/e2e/projetos/`)

**Interfaces:**
- Produz: `ProjetoIndisponivel`: na área principal do projeto ativo indisponível, o texto `pastaIndisponivel(caminho, motivo)` e os botões "Tentar de novo", "Localizar pasta" e "Remover da lista" (até a fatia 08 ligar o diálogo de F-14, remove direto, porque nesta fatia o projeto não tem aba nem terminal próprios). Sem árvore, sem seletor.
- Produz: `abrirPelaInterface(mimic: MimicAberto, pasta: string): Promise<void>` (`proximaPasta` + clique em "Abrir projeto"), `projetosDaBarra(janela): Promise<Array<{ iniciais: string; nome: string; cor: string; ativo: boolean; estado: string }>>`, `esperarPronto(janela): Promise<number>`.
- Foco: abrir projeto foca a árvore; ao fechar o último, foco em "Abrir projeto" da tela inicial.

- [ ] **Passo 1:** escrever os testes:
  - `CA-01.1`: sem projeto, escolher uma pasta em "Abrir projeto": ela aparece na barra, vira ativa, a árvore mostra o primeiro nível da pasta (nomes conferidos com o disco) e tem o foco.
  - `CA-01.3`: com X aberto, abrir a mesma pasta por caixa diferente, com `..`, por junção e pelo nome curto: a barra continua com um projeto e X ativo depois de cada tentativa.
  - `CA-01.4`: três projetos abertos pela interface, o segundo ativo; fechar o Mimic e abrir na mesma pasta de dados: os três na mesma ordem, cores e nomes, o segundo ativo, sem abas e sem terminais (`terminais.listar` vazio).
  - `CA-01.5`: dados com três projetos, a pasta do segundo apagada com o Mimic fechado e o terceiro em `MIMIC_TESTE_PASTAS_MUDAS`: o segundo aparece indisponível com a exclamação e, ativado, mostra a mensagem com "arquivo não encontrado" e as três ações; o primeiro fica disponível e desenha a árvore enquanto o terceiro ainda está `verificando`; o terceiro passa a indisponível com "tempo esgotado"; a marca `pronto` chega em menos de 3.000 ms depois de `process.getCreationTime()` do principal. Registrar `projeto-indisponivel` e `projeto-verificando`.
  - `CA-01.6`: projeto indisponível porque a pasta foi movida; "Localizar pasta" com o novo caminho: volta a disponível com o mesmo nome e a mesma cor, e a árvore mostra a pasta nova.
  - `CA-01.9`: tentar abrir `C:\`, uma subpasta de um projeto aberto e a pasta-mãe de um projeto aberto: cada uma mostra o aviso com o texto exato e o motivo, e a barra não muda; idem com a pasta de dados do Mimic. Registrar `aviso-pasta-recusada`.
  - `CA-01.10`: projeto renomeado para "Loja" com cor Menta (pelas configurações do projeto); fechar e abrir a mesma pasta: "Loja" e Menta.
  - `CA-01.12`: nove projetos abertos pela interface: o nono tem a cor Coral (`c1`, a menos usada com empate); em 800 × 500 a barra rola até o nono e "Abrir projeto" continua visível e clicável. Registrar `barra-9-projetos`.
  - Foco de revisão 3: fechar o ativo do meio ativa o seguinte; fechar o único mostra a tela inicial com o foco em "Abrir projeto".
- [ ] **Passo 2:** rodar (falham), implementar, rodar (passam). Commit `feat(projetos): abrir, trocar, fechar, reabrir e indisponível`.

### Tarefa 14: Menu e configurações do projeto

**Arquivos:**
- Criar: `src/interface/projetos/MenuDoProjeto.tsx`, `src/interface/projetos/ConfiguracoesDoProjeto.tsx`, `src/interface/comum/Dialogo.tsx`, `src/interface/comum/Menu.tsx`
- Testes: `testes/e2e/projetos/CA-07.1.spec.ts`, `CA-07.2.spec.ts`, `CA-07.3.spec.ts`, `CA-07.4.spec.ts`, `CA-07.5.spec.ts`, `testes/e2e/projetos/menu-do-projeto.spec.ts`

**Interfaces:**
- Produz: `Menu` desenhado (`role="menu"`, setas, Enter, Esc devolve o foco à origem) e `Dialogo` (`role="dialog"`, `aria-modal`, foco preso, Esc fecha, foco volta à origem).
- Produz: `MenuDoProjeto` por botão direito, tecla de menu ou Shift+F10 no ícone: "Configurações do projeto", "Mostrar no Explorer", "Fechar projeto"; no indisponível, só "Remover da lista" (R-07.2).
- Produz: `ConfiguracoesDoProjeto`: caminho (só leitura), "Nome de exibição *" com contador `n/40` e foco inicial, e a cor como grupo de 8 opções (`role="radiogroup"`, nome de `PALETA`, marca de visto na escolhida). A cor vale na hora (`projetos.mudarCor`); o nome vale ao sair do campo ou com Enter, depois de `validarNome`; vazio mostra `NOME_OBRIGATORIO` junto do campo, mantém o digitado, devolve o foco ao campo e o nome anterior continua em uso. O campo aplica `limparNome` ao digitar e ao colar e não passa de 40 caracteres visíveis (o 41º não entra; colagem maior é cortada em 40). "Task na branch" e "Confiar nesta pasta" entram nas fatias 11 e 16.

- [ ] **Passo 1:** escrever os testes:
  - `CA-07.1`: trocar o nome para "Loja": ícone "LO", barra de título "Loja", e o nome continua depois de reabrir o Mimic.
  - `CA-07.2`: trocar a cor do projeto ativo: no mesmo quadro, `--pc` e o fundo calculado da barra de título mudam para a cor nova; a chamada a `setTitleBarOverlay` da janela, envolvida pelo teste por `app.evaluate` antes da troca, recebeu `corDaBarraDeTitulo` da cor nova.
  - `CA-07.3`: apagar o nome e sair do campo: "Informe um nome para o projeto", foco no campo, nome anterior na barra e no disco; digitar 41 caracteres deixa 40 no campo e o contador em "40/40"; colar 41 deixa 40.
  - `CA-07.4`: "Mostrar no Explorer" pede a abertura da pasta do projeto, inclusive de `a, b & c` (`chamadas()` com o caminho e a barra final); com a pasta trocada por um arquivo `.cmd` de mesmo nome (e, em outro caso, por um arquivo sem extensão), o projeto passa a indisponível com a mensagem, `chamadas()` não tem abertura e o marcador do `.cmd` não existe.
  - `CA-07.5`: projetos de pastas `.github`, `_old`, `x` e `my app` mostram "GI", "OL", "X" e "MY".
  - `menu-do-projeto.spec.ts`: o menu abre pelo botão direito, pela tecla de menu e por Shift+F10; Esc devolve o foco ao ícone; no indisponível só há "Remover da lista"; no diálogo, Esc fecha e o foco volta ao ícone; o nome `👨‍👩‍👧 a\u202Eb` vira `👨‍👩‍👧 ab` com contador "4/40". Registrar `menu-do-projeto`, `configuracoes-do-projeto` e `configuracoes-nome-vazio`.
- [ ] **Passo 2:** rodar (falham), implementar, rodar (passam). Commit `feat(projetos): menu e configurações do projeto`.

### Tarefa 15: Avisos dos dados do Mimic

**Arquivos:**
- Modificar: `src/principal/index.ts`, `src/compartilhado/textos.ts`, `testes/e2e/gerais/CA-G.9-dados.spec.ts`
- Testes: `testes/e2e/gerais/CA-G.9-dados.spec.ts` (cláusulas que fecham aqui), `testes/e2e/projetos/dados-somente-memoria.spec.ts`

**Interfaces:**
- Produz: os avisos de leitura e gravação dos dados viram `avisos.novo`, uma vez por arquivo e por partida, com os textos da spec: `reiniciado` de `projetos.json` → `LISTA_REINICIADA`; de `configuracoes.json` → `CONFIGURACOES_REINICIADAS`; falha de gravação → `falhaAoGravarDados(motivo)` uma vez até a próxima gravação boa; `versao-mais-nova`, `ilegivel` e valores hostis descartados na leitura → os textos da pergunta 1 de "Perguntas abertas" (até a resposta, os propostos lá). `recuperado` não avisa (nada se perdeu). Avisos que acontecem antes de a interface carregar ficam guardados no principal e são entregues por `projetos.listar` na primeira chamada.

- [ ] **Passo 1:** acrescentar ao `CA-G.9-dados.spec.ts` e tirar dele a nota "fecham na fatia 03": um projeto com cor inválida entre dois válidos (`c1`, `c2`) aparece com Lilás (`c3`) e os outros dois iguais; arquivo de versão mais nova: o aviso aparece e o arquivo continua igual byte a byte depois de abrir e renomear um projeto e fechar o Mimic; valores hostis (caminho `C:\`, cor com texto de estilo, nome de 1 MB, janela em `x: 99999`) mostram o aviso e o resto abre.
- [ ] **Passo 2:** `dados-somente-memoria.spec.ts` (foco de revisão 5): com `projetos.json` em versão 99, abrir uma pasta, renomear, mudar a cor e ativar outro funcionam na tela; ao fechar, o hash do arquivo é o mesmo; o aviso aparece uma vez. Registrar `aviso-dados`.
- [ ] **Passo 3:** rodar (falham), implementar, rodar (passam). Commit `feat(dados): avisos de leitura e gravação dos dados`.

### Tarefa 16: Fechamento da fatia 02

**Arquivos:**
- Modificar: `testes/criterios.json`, `testes/estados-esperados.json`, `docs/produto/planos/estado.json`, `docs/produto/decisoes.md`, `docs/produto/ESTADO.md`
- Criar: `testes/e2e/casca/rastreador-fatia-02.spec.ts`, `docs/produto/auditorias/<data>-fatia-02-1.md`

- [ ] **Passo 1:** `rastreador-fatia-02.spec.ts`: `rastrear` sobre `estadosDaFatia(2)` em 800, 1280 e 1920 de largura: zero achados; capturas em 800 e 1280 em `saida/capturas/fatia-02/`. Comparar as capturas com as telas do mockup "Tela inicial", "Projeto indisponível", "Menu e configurações do projeto", "Terminal em tela cheia" e "Dividir" e anotar na evidência cada diferença e se é intencional (o que é de outra fatia, como árvore completa, abas e barra de status, fica listado).
- [ ] **Passo 2:** matriz de formulários (o único é o das configurações do projeto: vazio, só espaços, 1, 40 e 41 caracteres, colagem longa, controle e direção, HTML, emoji composto, Esc no meio da edição, sair do campo com Tab e com clique) e a lista dos itens da verificação que não se aplicam, com o motivo.
- [ ] **Passo 3:** teste do teste, um por vez, revertendo depois: `abrirCaminho` sem a recusa de pasta-mãe; `proximaCor` sempre `c1`; `Sonda` sem limite de tempo; `mostrarNoExplorer` sem `lstat`; `validarNome` aceitando vazio; atalhos disparando com AltGr. Esperado: a suíte fica vermelha em cada um; registrar qual teste acusou.
- [ ] **Passo 4:** conferir os pontos da D-055 que a fatia toca (endereçamento por projeto e pasta, terminais por projeto como dado, área principal aceitando tipos de aba além de arquivo) e anotar onde a casca os atende.
- [ ] **Passo 5:** `npm run verificar:entrega` verde, sem repetição automática. Auditoria de entrega pelos agentes, com a evidência em `auditorias/<data>-fatia-02-1.md` (matriz gerada por `gerar-matriz.mjs`, telas, achados, lacunas, roteiro manual do encaixe). Marcar a fatia 02 em `estado.json` só depois da auditoria. Commit `docs(fatia-02): evidências e fechamento da casca e projetos`.

## Perguntas abertas ao Eduardo

1. Textos de três avisos que a spec manda dar e não escreve (CA-G.9): dados de versão mais nova ("Os dados do Mimic foram gravados por uma versão mais nova e não serão alterados por esta"), dados que não puderam ser lidos ("Não foi possível ler os dados do Mimic: <motivo>. Nada será gravado até reabrir") e valores inválidos descartados ("Alguns dados do Mimic eram inválidos e voltaram ao padrão"). Proposta: estes três.
2. Até as fatias 05, 06 e 07 chegarem, "Configurações" (pé da barra), "Novo terminal" e a orientação do editor com atalhos não fazem nada. Proposta: "Configurações" fica fora da barra até a fatia 07, e as duas orientações aparecem como texto, sem botão.
3. A spec não diz quem vira ativo ao fechar ou remover o projeto ativo. Proposta (já no plano): o seguinte na barra; se era o último, o anterior; sem nenhum, a tela inicial.

## Fora deste plano

Árvore completa (abrir pastas, ícones, ordenação natural, ocultos, marca de link: fatia 03); passagem a indisponível com o projeto aberto, que depende do observador (R-01.12, CA-01.11: fatias 03 e 06); terminais por projeto, "Novo terminal" e os sinais do seletor (R-05.1, R-06.14: fatia 05); editor, abas e texto ao lado do projeto na barra de título (fatia 06); configurações do Mimic e o botão "Configurações" (fatia 07); diálogo de fechamento com pendências e "Remover da lista" por ele (F-14, CA-C.2: fatia 08); indicador de terminal em execução no ícone (CA-01.7: fatia 05, depende da tarefa 6 do plano 01); estreitamento completo da barra de título, painel de contexto e chip (R-06.12, F-16: fatias 10 e 11); tarefas 6, 7 e 16 do plano 01.
