# Checkpoints do Mimic — o que cada um entrega e como validar

Escrito em 2026-11-13. Complementa o `MAPA.md` (que traz o custo de sessão de cada checkpoint). Aqui está, para cada um: o que ele aborda, o que fica de fora e como conferir que acabou.

## Situação dos checkpoints

Atualizado em 2026-11-13. Duas situações possíveis para o que já foi feito: **Desenvolvido e validado** (código pronto, revisado e com os testes do checkpoint passando) ou **Desenvolvido, falta testar** (código pronto e revisado, com testes dispensados por decisão registrada).

- **Fundação (fatia 01, versão 0.1.0-alpha.1):** Desenvolvida e validada. Verificação completa passou, com a exceção conhecida do Smart App Control. Restam as pendências do C12.
- **C1 — Correções da bateria de testes:** Desenvolvido e validado por grupo. Cada teste que falhava passa quando rodado no seu grupo; a bateria completa com tudo junto não foi executada de novo.
- **C2 — Fechamento da casca da janela:** Desenvolvido e testado, falta o rastreador de telas. Em 2026-11-14 a dívida de testes foi paga e a bateria completa passou (ver "Resultado da bateria de 2026-11-14"). O rastreador de telas da fatia 02 e a comparação com o mockup estão escritos e não rodaram; ficam para o fim (D-158). Não foi para o repositório da Savant.
- **C3 — Cópia de segurança:** Feito em parte. O código está em `savant-digital-devs/mimic`; a área de processo ainda não foi enviada.
- **C4 — Árvore de arquivos completa e ícones (fatia 03):** Desenvolvido e testado, falta o rastreador de telas. Em 2026-11-14 os testes em dívida foram escritos e a bateria completa passou; ela achou e corrigiu quatro defeitos de produto. O rastreador de telas da fatia 03 foi interrompido no primeiro estado ("arvore-pasta-aberta" falhou, causa não investigada); fica para o fim (D-158). Não foi para o repositório da Savant.
- **C5 — Branch na barra de status (fatia 04):** Desenvolvido, falta testar (D-158). Leitor de git sem executar nada do repositório, gerente com observação da pasta do git, canal `git.estado`, evento `git.mudou` e o item da branch na barra de status (D-159 a D-162). Nada foi visto rodando no Mimic; o leitor foi conferido uma vez contra o git real por script. Risco conhecido: a barra de status virou parada do F6, e testes de ponta a ponta que contam as regiões podem quebrar. Sem entradas de CA-10.x e CA-C.14 em `testes/criterios.json`. Textos da D-161 a confirmar pelo Eduardo.
- **C6 — Terminal completo (fatia 05):** Desenvolvido, falta testar (D-158). Abas de terminal por projeto (criar, fechar com confirmação, reiniciar, estado "encerrado", falha ao iniciar, queda do processo de terminais), copiar e colar pelo principal com as regras de colagem, links só http e https pelo ponto único, atalhos de R-05.14, rolagem de 10 mil linhas, triângulo no ícone do projeto em segundo plano (D-163 a D-170). O código da interface nunca rodou. A conferir pelo Eduardo: a tecla do Ctrl+' (o código usa `Quote`; a spec pede a tecla à esquerda do 1), Shift+Enter enviando LF para o Claude Code, e os textos da D-166. Testes de ponta a ponta de terminal, regiões e visões existentes podem ter quebrado; cinco estados "terminal: …" seguem sem montagem no rastreador; o teto de memória da D-101 precisa ser medido de novo (rolagem e fonte mudaram).
- **C7 — Editor, abas, salvar e localizar (fatia 06):** Desenvolvido, falta testar (D-158). CodeMirror 6 instalado (16 pacotes MIT em versão exata); abrir com as regras de tamanho e codificação e salvar por substituição atômica preservando fim de linha e BOM (D-171 a D-174); abas por projeto, editor com as 12 linguagens, Ctrl+S, tamanho da fonte, barra de status completa do editor, barra de localizar e abrir pela árvore (D-175 a D-180). Nada foi visto rodando. Riscos e o que testar no fim: `TESTES-DO-FIM.md`.
- **C8 — Alteração externa, conflito, salvamento automático e configurações (fatia 07):** Desenvolvido, falta testar (D-158). Vigia dos arquivos abertos, recarga de aba limpa, conflito, arquivo apagado e recriar, salvamento automático ligado por padrão, aba de configurações do Mimic e ícones por tipo (D-181 a D-187). Nada foi visto rodando. Pendências, riscos e pontos a confirmar pelo Eduardo: `TESTES-DO-FIM.md` e D-186.
- **C9 — Recuperação e fechamento (fatia 08):** Desenvolvido, falta testar (D-158). Cópias de recuperação do texto não salvo na pasta de dados, oferta de recuperar ao reabrir, diálogo único de fechamento (aba, projeto, Mimic, remover da lista), fechar a janela passando pela interface, espera das gravações, limpeza de temporários órfãos e tela "Algo deu errado" (D-188 a D-193). Nada foi visto rodando; o fechamento segurado pela interface é o maior risco, e os testes existentes que fecham o Mimic devem quebrar. Pontos a confirmar pelo Eduardo: D-193 e `TESTES-DO-FIM.md`.
- **C10 — Abrir pelo nome e preview de Markdown (fatia 09):** Desenvolvido, falta testar (D-158). Ctrl+P com a lista de arquivos e a busca no principal, e o preview de Markdown por aba desenhado a partir do `@lezer/markdown`, com links pelo ponto único e imagens do projeto pelo esquema `mimic-projeto://` (D-194 a D-199). Nada foi visto rodando. A política de conteúdo ganhou `mimic-projeto:` em `img-src`. Pontos a confirmar pelo Eduardo: relatório do C10 em `TESTES-DO-FIM.md` e D-196/D-199.
- **C11 — Janela completa e cópia de uso diário (fatia 10):** Desenvolvido, falta testar (D-158). Largura ajustável da árvore gravada por projeto, arquivo ou terminal ativo na barra de título e no título da janela, marcas no seletor de visão, terminal ativo na barra de status, dicas com atalho, correções de Ctrl+' e do monitor principal, e conserto do instalador (D-200 a D-206). Nada foi visto rodando nem instalado. A instalação da cópia de uso diário está travada: `npm run instalar` exige `npm run verificar` inteiro passando (D-054), e a bateria não roda antes do fim (D-158); decisão do Eduardo.
- **C12 — Pendências da fundação:** Não iniciado. É quase todo de testes e de respostas do Eduardo (provas de rede, dados de teste, Smart App Control); fica para a rodada do fim.
- **C13 — Painel de contexto, task e PR (fatia 11):** Desenvolvido, falta testar (D-158). Módulo único de rede do ClickUp, token cifrado, PR pelo `gh`, gerente do painel, chip na barra de título, painel com as abas Task e PR, vínculo por branch e seção ClickUp nas configurações (D-207 a D-213). Nenhuma chamada real foi feita: os campos das respostas do ClickUp e do `gh` são supostos (D-209) e só a conferência com o token do Eduardo confirma. A decidir por ele: remoto com apelido de SSH (ex.: `github-savant:`) aparece como "host não permitido", o que atinge os projetos dele com duas contas.
- **C14 — Inteligência de linguagem (fatias 12 a 16):** Em andamento, sem testes novos (D-158). Parte A pronta: base (runtime dos servidores no `node.exe` embutido, supervisor, intermediário com lista fechada e confinamento, cliente no editor) e CSS, HTML e JSON com problemas, sugestões, informação ao passar o mouse e contagem na barra de status (D-214 a D-221). A prova sem janela confirmou a D-083 e a D-085 para essas linguagens (D-218). Partes B e C prontas: lista "Problemas", modo restrito visível, teclas da inteligência e o servidor de TypeScript e JavaScript em modo restrito, com o `tsserver` próprio do Mimic que fecha as extensões (D-222 a D-229); a prova sem janela fechou os três canários do TypeScript. Faltam: navegação, renomear, correções, formatar e TypeScript 7 (fatia 14); YAML, Python e PowerShell (15); confiança, ESLint e Tailwind (16).
- **C15:** Não iniciado. Pela D-158, serão desenvolvidos sem testes novos; os testes mínimos e o rastreador de telas rodam uma vez, no fim.

## Resultado da bateria de 2026-11-14

Rodada completa sobre a branch com o C2 e o C4, depois de escritos os testes em dívida:

- Lint e tipos: limpos. Unitários: 1.110 de 1.110. Meta: 257 de 257 (também com `MIMIC_FATIA_FECHANDO=2`).
- Integração: passou. Ponta a ponta: 182 de 182. Desempenho: 5 de 5.
- Artefato de uso diário: 57 de 58; a falha é a do Smart App Control desligado nesta máquina (CA-G.11), esperada.
- Defeitos de produto que os testes acharam, corrigidos: a árvore não virtualizava (pasta de 50.000 itens levava 7,8 s; agora 0,38 s) e não rolava; a observação do disco ficava em `falhou` em todo projeto (o `@parcel/watcher` tentava o Watchman pelo shell); o menu de contexto da árvore perdia o foco para a linha; a seleção se perdia na troca só de caixa do nome. O nome da variável do observador de teste também saía num comentário do pacote de uso diário.
- Lacunas declaradas em `testes/criterios.json` (roteiros manuais escritos e não executados): menu de encaixe do Windows (CA-06.8) e fala do leitor de tela na árvore (CA-02.2).
- Não feito: rastreador de telas das fatias 02 e 03 e comparação com o mockup. O código está sem commit em `.claude/worktrees/agent-a1c7a55c23301b79f` (montagens da árvore, `rastreio-da-fatia.ts`, os dois specs, `mockup.spec.ts`, exceções no rastreador). Com `MIMIC_FATIA_FECHANDO=3` o meta acusa as dez montagens que faltam na branch.
- Não feito: `npm run verificar:entrega` numa rodada só (a entrada real pede a máquina parada) e a asserção do teto de memória (depende do Eduardo).

As seções de dívida abaixo ficam como registro do que foi pago nesta rodada.

## Dívida de testes

O que foi dispensado e precisa ser feito antes de a fatia 02 ser dada como validada (D-142):

1. Verificação completa em uma execução só (`npm run verificar`), com todas as correções do C1 e do C2 juntas, e correção do que ela acusar. Conferir em especial `CA-01.6` e `fechar-projeto`, que falharam de forma isolada durante o C1.
2. Verificação de entrega (`npm run verificar:entrega`): repetições dos testes de tempo e o grupo de entrada real (mouse e teclado de verdade), com a máquina sem uso.
3. Testes das correções do C2: observação descartada no vigia (indicador de comando em execução), limite de tempo e segunda gravação ao sair, prova de que o primeiro clique abriu o seletor na tela inicial.
4. Tarefa 16 do plano 03: rastreador de telas nos 18 estados em 800, 1280 e 1920 de largura; comparação com o mockup; teste do teste; manifesto sem cláusula pendente com `MIMIC_FATIA_FECHANDO=2`.
5. Asserção do teto de memória na prova de carga dos terminais (2.349 MiB, D-101), se o Eduardo confirmar.
6. Roteiro manual do encaixe de janela do Windows 11 (`CA-06.8`).
7. Conferir executando o que a auditoria por leitura não pôde ver: o artefato de uso diário sem marcas de teste, a marca de pasta na árvore, a barra de título a 800 px com 150% de escala, a tela durante a carga inicial e a rolagem com 9 ou mais projetos.

Achados menores da auditoria de entrega do C2, sem correção ainda:

- `projetos.json` adulterado pode trazer caminho de dispositivo (`\\?\` e `\\.\`); recusar no esquema.
- Subpasta que estoura o prazo de 2 s marca o projeto inteiro como indisponível; distinguir raiz de subpasta.
- `mimic.teste.json` ao lado do executável redireciona a pasta de dados no artefato de uso diário (fundação).
- Falha do canal entre processos ao renomear, colorir, mostrar no Explorer ou fechar não gera aviso na tela.
- "Fechar" nas configurações do projeto com nome inválido descarta o texto digitado sem avisar.
- Aviso de erro pode ser lido duas vezes pelo leitor de tela (`role="alert"` dentro de região viva).
- Ao sair com a pasta de dados em rede caída, a própria linha de log pode travar e anular o limite de 5 s; falha repetida de gravação avisa duas vezes.

Quando os seis itens estiverem feitos, o C2 passa a "Desenvolvido e validado" e sai o lançamento `0.2.0` sem o `alpha`.

### Dívida do C4 (D-143)

Registrada em 2026-11-14. O C4 (fatia 03, árvore de arquivos completa e ícones) é desenvolvido sem escrever nem rodar testes novos. Nada abaixo foi escrito nem executado. Cada item tem a sua cláusula em `testes/criterios.json` (fatia 3, com o título exato que o teste deve ter; o texto da cláusula começa com "teste em dívida, D-143"), e os dez estados novos da árvore estão em `testes/estados-esperados.json` (fatia 3). As montagens desses estados (`testes/apoio/montagens/arvore.ts`) também estão em dívida. A fatia 03 não entra em `planos/estado.json` até esta dívida ser paga. Os números das tarefas são os do plano `planos/04-arvore-e-icones.md`. Onde o plano dizia 100.000 itens por pasta, vale a emenda 2 da auditoria do plano: 50.000.

Tarefa 1, ícones e verificação no build (CA-02.2, CA-09.4):

- Unitário `src/compartilhado/icones/tipos-de-arquivo.test.ts`: cada nome e extensão de R-02.7, `README.md` e `readme.MD` como leia-me, `package.json` como npm, `tsconfig.app.json`, `vite.config.mts`, `.env.local`, `docker-compose.yml`, `App.JSX`, e `notas.xyz`, `.bashrc` e `Makefile` como genérico.
- Unitário `src/interface/icones/catalogo.test.ts`: Symbols por padrão, fallback para Material e vice-versa, `familiasDe` batendo com os arquivos.
- `testes/meta/verificar-icones.test.ts` (CA-09.4): cada injeção reprova com a mensagem certa (`<script>`, `onload=`, `<image href>` externo, `<use xlink:href>`, `style` com `url(` externa, `<foreignObject>`, DOCTYPE com entidade, hash alterado, SVG sem registro, licença `GPL-3.0`), a pasta original passa, e `npm run build` com o SVG de script injetado sai com código diferente de zero.
- E2e `testes/e2e/arvore/CA-09.4.spec.ts`: um arquivo de cada tipo de R-02.7 e pastas abertas, zero requisição fora de `app://` e todo `img` da árvore com `src` de `app://`.
- Artefato de uso diário `testes/artefato-diario/CA-09.4-licencas.test.ts`: o build desempacotado contém `recursos/licencas-de-icones/` com as duas licenças.

Tarefa 2, leitura de pasta no principal (CA-02.1, CA-C.3, CA-02.4):

- Unitário `src/compartilhado/arvore/escondidos.test.ts`: `.git`, `.GIT`, `.github`, `.gitignore`, o temporário `.~mimic-<16 hex>.tmp` e `caminhoEscondido`.
- Unitário `src/principal/arvore/listagem.test.ts`: pastas antes, ordem com acento e caixa, `arquivo2` antes de `arquivo10`, 50.001 entradas dando 50.000 nomes e total 50.001, listas do mesmo tamanho, `.git` fora do total.
- Integração `testes/integracao/arquivos/listar-links.test.ts`: junção para dentro e para fora, link de arquivo (pulado com linha em `pulados.json` se a máquina não criar link simbólico), alvo apagado, 300 junções dando 256 conferidas e 44 `nao-conferido`, `.git` de worktree.
- Integração `@tempo` `testes/integracao/arvore/listagem-grande.test.ts`: pasta de 20.000 arquivos lida e montada em até 300 ms no percentil 95 de 5 execuções.

Tarefa 3, observador de disco (CA-02.3, CA-C.4, CA-02.10):

- Unitário `src/principal/arvore/caminho-do-evento.test.ts`, `src/principal/arvore/agrupador.test.ts` e `src/principal/arvore/gerente-de-observacao.test.ts`, com os casos do plano e mais um, da emenda 3: toda vez que a assinatura passa a `ativa` (primeira assinatura e reassinatura) o gerente emite `todas`.
- Integração `@tempo` `testes/integracao/arvore/observador-real.test.ts` com o `@parcel/watcher` de verdade: criar, apagar, renomear e renomear só a caixa chegam em até 1 s; 20.000 arquivos criados dão no máximo uma emissão a cada 300 ms e nunca `todas`; depois de `encerrar` o processo de teste sai sem linha pendurada.
- Artefato de uso diário `testes/artefato-diario/CA-02.10-observador-de-teste.test.ts`: o nome `MIMIC_TESTE_OBSERVADOR` não aparece no asar.

Tarefa 4, peças de apoio (CA-02.9, e CA-02.7 para o texto do marcador):

- Unitário `src/principal/sistema/sistema.test.ts`: `copiarTexto` com texto vazio, de 32.768 caracteres e `a`; `selecionarNoExplorer` com caminho UNC sem chamar o shell.
- Integração `testes/integracao/arquivos/conferir-item-local.test.ts`: arquivo, pasta, junção para fora como item, item dentro de junção para fora, inexistente, raiz `\\servidor\x` sem tocar o disco.
- Unitário `src/interface/comum/menu.test.ts`: menu com `ponto` perto da borda direita e Esc devolvendo o foco.
- Unitário `src/compartilhado/textos.test.ts`: `caractereInvisivel('U+202E')` dá "caractere U+202E".

Tarefa 5, canais da árvore (CA-02.1, CA-02.4, CA-02.9, CA-02.3, CA-G.2):

- Integração `testes/integracao/canais/matriz.test.ts`, casos novos com o critério no título: `arvore.listarPasta` com `..\x`, projeto fechado e junção para fora; resposta com listas de tamanhos diferentes recusada pelo esquema; `arvore.copiarCaminho` com relativo vazio.
- Unitário `src/principal/canais/arvore.test.ts`: `TEMPO_ESGOTADO` em subpasta com a sonda dizendo disponível e indisponível, e na raiz; duas subpastas estourando juntas pedem uma conferência só; `copiarCaminho` absoluto e relativo; `mostrarNoExplorer` de projeto em rede.
- E2e `testes/e2e/arvore/CA-02.9.spec.ts`: "Copiar caminho relativo" e "Copiar caminho" registrados pelo substituto do sistema.
- E2e `testes/e2e/gerais/CA-G.2-arvore.spec.ts` (cláusula da fatia 03 de CA-G.2): pedidos forjados a `arvore.listarPasta`, `arvore.copiarCaminho` e `arvore.mostrarNoExplorer`.
- Artefato de uso diário `testes/artefato-diario/CA-02.3-saida-com-observador.test.ts`: fechar o Mimic com projetos abertos termina o processo dentro de 5 s.

Tarefa 6, estado da árvore (CA-02.2, CA-02.3, CA-C.4, CA-02.4):

- Unitário `src/interface/arvore/estado-da-arvore.test.ts`: leitura só ao abrir, resposta velha descartada, uma leitura a mais e não duas, `todas` relista só as abertas, projeto que não é o ativo não lê, `entrar` de volta mantém abertas, seleção e rolagem, troca só de caixa, `NAO_ENCONTRADO` em subpasta, consulta de 32 pastas por rodada, `esquecer` parando o relógio.
- Unitário `src/interface/arvore/linhas.test.ts`: níveis, posição e irmãos, linhas de estado (vazia, negada, lendo) e 50.001 itens dando 50.000 linhas e uma linha "mais".

Tarefa 7, nome visível e teclado (CA-02.7 para o marcador, CA-02.2 para o teclado):

- Unitário `src/interface/arvore/nome-visivel.test.ts` e `src/interface/arvore/teclado-da-arvore.test.ts`, com os casos do plano (U+202E, ESC, DEL, U+200B, HTML, emoji; cada tecla de R-02.14, Ctrl e AltGr, `End` em 20.000, Shift+`F10`).
- E2e `testes/e2e/arvore/CA-02.7-marcador.spec.ts`: o nome de projeto hostil com U+202E mostra o marcador e o leitor de tela lê "caractere U+202E".

Tarefa 8, árvore virtualizada (CA-02.1, CA-C.3, CA-02.2, CA-02.3, CA-02.4, CA-02.10, CA-C.4):

- Unitário `src/interface/arvore/virtualizacao.test.ts`.
- E2e em `testes/e2e/arvore/`: `CA-02.1.spec.ts` (ordem, `.git` de pasta e de worktree), `CA-C.3.spec.ts`, `CA-02.2.spec.ts` (clique, Enter e setas, ícone aberto e fechado), `CA-02.3.spec.ts` (`@tempo`, 2 s, rolagem e foco intactos), `CA-02.10.spec.ts` (observador que falha, faixa e "Atualizar"), `CA-C.4.spec.ts` (pastas abertas ao voltar, "Acesso negado" com ACL restaurada no `finally`, troca só de caixa em 2 s).
- Desempenho `@tempo` `testes/desempenho/CA-02.4.spec.ts` (gerador `grande`, 20.000 filhos diretos): primeira tela em até 1 s, nenhuma tarefa longa acima de 100 ms, percentil 95 do clique até 100 ms.
- Manual `testes/manuais/CA-02.2-leitor-de-tela.md`: "src, expandido, nível 1, 1 de 5" e linha de estado lida como desabilitada.
- Rastreador e axe: os estados novos em 800, 1280 e 1920 sem achado, e `tree` sem violação do axe com 20.000 itens.

Tarefa 9, menu de contexto (CA-02.9, CA-02.10):

- Unitário `src/interface/arvore/menu-da-arvore.test.ts`: itens na ordem de R-02.11, espaço vazio só com "Atualizar", "Copiar caminho relativo" com `forma: 'relativo'`.
- E2e `testes/e2e/arvore/CA-02.9.spec.ts` (botão direito, tecla de menu, Shift+`F10`) e `testes/e2e/arvore/menu-da-arvore.spec.ts` (menu do espaço vazio no ponto, Esc, "Mostrar no Explorer" registrado, arquivo apagado depois de listado com o aviso "Não foi possível ler <caminho>: arquivo não encontrado").

Achados menores da auditoria de entrega do C4, sem correção ainda:

- Com a raiz do projeto em erro de leitura (que não seja acesso negado), não há menu nem botão "Atualizar" na árvore; só trocando de projeto.
- A dica do nome inteiro pode não reaparecer numa linha que saiu e voltou à janela desenhada sem o mouse passar por outra.
- Menu aberto sobre um item que o disco remove em seguida: ao fechar, o foco pode cair no corpo da página.
- A partir do nível 12 de pastas, com a árvore em 214 px, o recuo empurra o nome para fora da vista (a dica mostra o nome).
- Link `nao-conferido` que aponta para arquivo mostra erro de leitura ao ser aberto, em vez de virar linha de arquivo (D-147).
- Arquivo selecionado que só muda de maiúscula para minúscula no disco perde a seleção.
- Os textos de falha do menu ("Não foi possível copiar o caminho", "atualizar a árvore", "mostrar no Explorer") são provisórios, a confirmar pelo Eduardo, junto com as cinco respostas da D-157.

Itens levantados na execução do C4, fora das seções de teste das tarefas:

1. Teste de meta do inventário de canais (`testes/meta/inventario-canais.test.ts`): hoje falham 5 casos, porque `testes/integracao/canais/matriz.test.ts` não tem os casos dos canais novos `arvore.listarPasta`, `arvore.atualizar`, `arvore.estadoDaObservacao`, `arvore.copiarCaminho` e `arvore.mostrarNoExplorer`. O gancho de pré-commit não roda o meta, por isso passou despercebido. Escrever os casos, cada um com o título `<canal>: <caso>` do inventário. Dúvida a resolver antes: o que significa o caso "fora do projeto" em `arvore.copiarCaminho`. O canal não toca o disco e monta o texto só com o caminho de exibição, então "fora" só pode ser relativo com `..` (que a validação já recusa como `ENTRADA_INVALIDA`) ou junção, que ele nem vê. Decidir se o caso entra em `naoSeAplica` com o motivo ou se vira o teste do `..`.
2. Testes de integração existentes em `testes/integracao/arquivos/` que comparam a saída de `listarNoProjeto` podem falhar por causa do campo novo `link` em `EntradaDeListagem`. Rodar e ajustar o que acusar (a comparação com `toEqual` sem o campo).
3. Medir, e não só afirmar, a meta de tempo da listagem e da ordenação com 20.000 e com 50.000 itens (a pasta no teto), e o custo no processo principal: quanto tempo a ordenação por chave e a validação de saída seguram o processo principal, e se isso arrisca a partida e a resposta de outros canais. Se estourar, ajustar `LIMITE_DA_PASTA` ou mover a ordenação.
4. Comportamento real do `@parcel/watcher` no Windows, que só a execução mostra: `.git` ignorado em subpasta de qualquer nível, erro de estouro do buffer do `ReadDirectoryChangesW` chegando a `aoErro` (e a reassinatura depois dele), `unsubscribe` ao fechar o projeto e ao sair, e raiz apagada com o projeto aberto.
5. Junção do Windows tratada como link (`isSymbolicLink()` na junção) e link para caminho UNC resolvido sem tocar a rede (sem esperar prazo de rede nem listar nada do destino).
6. Conferir no build que nenhum SVG de ícone sai como `data:` (`assetsInlineLimit: 0`, D-122): olhar o JavaScript e o HTML gerados e confirmar que todo endereço de ícone é `app://`.

Mais, para o checkpoint de testes do C4:

- Verificação completa (`npm run verificar`) e verificação de entrega (`npm run verificar:entrega`, com os testes `@tempo` e o grupo `entrada-real`) sobre o C4, depois de pagar a dívida do C2, com a máquina sem uso.
- Rastreador de telas sobre `estadosDaFatia(3)` (os dez estados novos) em 800 × 500, 1280 × 800 e 1920 × 1080, com capturas em 800 e 1280, e comparação com a tela "Editor com o painel de contexto" do mockup (árvore com ícones e recuo).
- Teste do teste da fatia (lista do passo 4 da tarefa 11 do plano): `montarListagem` sem tirar `.git`, colador sem `numeric`, agrupador sem teto, gerente que não desassina ao fechar, observação `falhou` sem faixa, relistagem que zera a rolagem, `validarRelativo` fora de `arvore.copiarCaminho`, `verificar-icones` aceitando `<script>`, catálogo sem o fallback de família, `TEMPO_ESGOTADO` de subpasta marcando o projeto sem a sonda.
- Manifesto sem cláusula pendente com `MIMIC_FATIA_FECHANDO=3`.
- Conferir executando o que a auditoria por leitura não pôde ver: ícones nas três larguras e em 150% de escala, rolagem da pasta de 20.000 itens, a faixa da observação, o Explorer marcando o item.
- Reescrever sobre a árvore completa o e2e `testes/e2e/casca/arvore-minima.spec.ts` (a tarefa 11 do plano tira a árvore mínima).

Quando tudo isso estiver feito, o C4 passa a "Desenvolvido e validado" e só então pode ir para o repositório da Savant (D-143 (a)).

---

## Como a validação funciona em todos

Cada checkpoint só é dado como concluído com três provas, guardadas no repositório:

1. **Prova automática.** `npm run verificar` verde (lint, tipos, testes unitários, de integração, ponta a ponta, desempenho e artefato de uso diário) e o manifesto `testes/criterios.json` mostrando que cada critério de aceite do checkpoint tem teste que passou. Nesta máquina a única falha aceita é a do Smart App Control desligado (CA-G.11).
2. **Prova de revisão.** Cada tarefa revisada por um agente independente e a fatia auditada pelos agentes `produto-*`, com o relatório em `docs/produto/auditorias/`.
3. **Prova para o Eduardo.** Uma lista curta, abaixo, do que dá para ver no programa em 2 minutos. Não é obrigação dele testar: a garantia é das duas primeiras provas. A lista existe para ele bater o olho e dizer se é isso.

Para abrir o programa: `npm run dev` na pasta do projeto, ou pedir "abre o programa". Depois de abrir em modo dev é preciso `npm run build` antes de rodar testes (o modo dev regrava a pasta do artefato de teste).

O estado de cada checkpoint fica em `docs/produto/ESTADO.md`.

---

## Curto prazo — casca da janela (fatia 02)

### C1. Correções da bateria de testes

**Aborda:** as falhas que apareceram quando os testes com janela rodaram pela primeira vez sobre a casca completa. Três grupos:
- foco e visões: atalhos que deixavam o foco perdido, visão e divisória que não voltavam ao reabrir, projeto que não reaparecia ativo;
- barra, menu, árvore e formulário: dica e menu 1,5 px dentro da barra lateral, árvore listando `.git`, caractere de controle virando espaço no nome;
- infraestrutura: rastreador de telas, dados hostis, matriz de canais, detecção de comando em execução, prova de carga dos terminais.

Já resolvidos antes dos três grupos: a violação de `eval` na política de segurança (D-139) e os ajustes das respostas do Eduardo (D-138).

**Fica de fora:** rodar a bateria inteira de novo e fechar a fatia (isso é o C2).

**Validação:**
- Automática: cada teste que falhava passa quando rodado sozinho, com a causa descrita no relatório do grupo (`.superpowers/sdd/03-casca-e-projetos/fix-a|b|c-report.md`); unitários e meta verdes; revisão independente de cada grupo.
- Para o Eduardo: nada novo para ver. É conserto.

### C2. Bateria verde e fechamento da fatia 02

**Aborda:** rodar a verificação completa sobre tudo junto, corrigir o que sobrar, rastrear as telas em 800, 1280 e 1920 de largura (sem botão morto, sem problema de contraste, sem rolagem horizontal), comparar com o mockup e fazer a auditoria de entrega.

Critérios que fecham aqui: CA-01.1, CA-01.3 a CA-01.6, CA-01.9, CA-01.10, CA-01.12, CA-07.1 a CA-07.5, CA-G.9 e CA-06.8.

**Fica de fora:** editor de verdade, árvore com subpastas, abas de terminal, painel de contexto.

**Validação:**
- Automática: `npm run verificar` verde salvo o Smart App Control; `MIMIC_FATIA_FECHANDO=2` sem cláusula pendente; relatório em `docs/produto/auditorias/<data>-fatia-02-1.md` sem achado bloqueante ou importante.
- Para o Eduardo, no programa:
  - abrir uma pasta com "Abrir projeto" ou Ctrl+O e ver o ícone dela na barra lateral, com a cor na barra de título;
  - abrir duas ou três pastas e trocar com clique e com Ctrl+1, Ctrl+2;
  - botão direito no ícone: configurações (mudar nome e cor), mostrar no Explorer, fechar;
  - trocar entre Editor, Terminal e Dividir e arrastar a divisória;
  - fechar o Mimic e abrir de novo: os projetos voltam na mesma ordem, com nome, cor e visão;
  - renomear uma pasta por fora e reabrir: o projeto aparece como indisponível, com "Tentar de novo", "Localizar pasta" e "Remover da lista".

### C3. Cópia de segurança

**Aborda:** push da branch de trabalho e da área de processo (`processo/continuidade`) para o GitHub.

**Validação:** `git status` limpo e `git log origin/fatia/01-fundacao` igual ao local; a branch `processo/continuidade` com a data do dia. Precisa do "pode dar push" do Eduardo.

---

## Médio prazo — Mimic utilizável no dia a dia (parte 1 da v1)

Os critérios exatos de cada fatia estão em `docs/produto/planos/00-indice.md`. O plano detalhado de cada uma é escrito e auditado no início do checkpoint.

### C4. Fatia 03 — árvore de arquivos e ícones

**Aborda:** árvore completa (abrir e fechar pastas, rolagem em pasta grande, ícones por tipo, o que fica escondido), atualização quando arquivos mudam no disco.
Critérios: CA-02.1 a CA-02.4, CA-02.9, CA-02.10, CA-C.3, CA-C.4, CA-09.4.

**Validação para o Eduardo:** abrir um projeto real, expandir pastas fundas, criar e apagar um arquivo pelo Explorer e ver a árvore acompanhar; abrir uma pasta com milhares de arquivos sem travar.

### C5. Fatia 04 — branch na barra de status

**Aborda:** nome da branch do git do projeto ativo na barra de status, atualizado quando muda.
Critérios: CA-10.1 a CA-10.5, CA-C.14.

**Validação para o Eduardo:** abrir um repositório, ver a branch; trocar de branch no terminal e ver a barra mudar; abrir uma pasta sem git e ver que não aparece nada errado.

### C6. Fatia 05 — terminal completo

**Aborda:** abas de terminal por projeto, "Novo terminal", nomes, indicador de comando rodando, fechar terminal matando os processos filhos, atalhos do Mimic funcionando com o foco no terminal.
Critérios: CA-05.1 a CA-05.5, CA-05.7, CA-05.9, CA-05.11 a CA-05.14, CA-05.16, CA-01.7, CA-C.10 a CA-C.13, CA-D.2.

**Validação para o Eduardo:** abrir três terminais num projeto, rodar `npm run dev` em um e ver o indicador; trocar de projeto e voltar com os terminais intactos; fechar um terminal com servidor rodando e conferir no Gerenciador de Tarefas que não sobrou `node`.

### C7. Fatia 06 — editor, abas, salvar e localizar

**Aborda:** editor de verdade (CodeMirror), abas de arquivos, realce de sintaxe, salvar com segurança (sem corromper, preservando fim de linha e codificação), localizar e substituir no arquivo. É a maior fatia.
Critérios: os de F-03 (sem alteração externa) e F-04 listados no índice.

**Validação para o Eduardo:** abrir arquivos pela árvore, editar, salvar com Ctrl+S, conferir no `git diff` que só mudou o que ele mexeu; abrir um arquivo grande; localizar um texto.

### C8. Fatia 07 — alteração externa, salvamento automático e configurações

**Aborda:** arquivo que muda no disco enquanto está aberto (recarregar ou conflito), salvamento automático, tela de configurações do Mimic (e o botão "Configurações" volta à barra, fechando a D-104).
Critérios: CA-03.5 a CA-03.7, CA-03.11, CA-08.1 a CA-08.8, CA-C.6, CA-C.7, CA-09.1 a CA-09.3.

**Validação para o Eduardo:** editar um arquivo aberto por outro programa e ver o aviso de conflito; ligar o salvamento automático e ver salvar sozinho; mudar uma preferência e ela valer depois de reabrir.

### C9. Fatia 08 — recuperação e fechamento

**Aborda:** o que acontece quando o Mimic ou a máquina cai com arquivo não salvo, e o fechamento com alterações pendentes.
Critérios: CA-13.1 a CA-13.4, CA-14.1 a CA-14.5, CA-C.2, CA-C.15, CA-01.8, CA-05.6.

**Validação para o Eduardo:** digitar sem salvar, matar o Mimic pelo Gerenciador de Tarefas, reabrir e ver o texto de volta; fechar com alterações e ver a pergunta.

### C10. Fatia 09 — abrir pelo nome e preview de Markdown

**Aborda:** Ctrl+P para abrir arquivo digitando parte do nome; preview de Markdown ao lado do editor.
Critérios: CA-12.1 a CA-12.3, CA-11.1 a CA-11.5.

**Validação para o Eduardo:** Ctrl+P num projeto grande e achar um arquivo em menos de um segundo; abrir um `.md` e ver o preview acompanhar a edição.

### C11. Fatia 10 — janela completa e primeira entrega de uso diário

**Aborda:** o que atravessa as fatias anteriores (comportamento em 800 px, escalas, 5 projetos abertos), desempenho e a instalação da cópia de uso diário com atalho.
Critérios: CA-06.1 a CA-06.3, CA-06.6, CA-06.9 e os demais da fatia 10 no índice.

**Validação para o Eduardo:** `npm run instalar`, abrir o Mimic pelo atalho e trabalhar um dia nele. Esse é o marco "posso usar para trabalhar".

### C12. Pendências da fundação

**Aborda:** provas de rede, segredo e `gh` (tarefa 7, espera confirmação das duas chamadas de rede), dados de teste restantes, teste do teste e fechamento formal da fatia 01, e a decisão sobre o Smart App Control desta máquina.

**Validação:** auditoria da fatia 01 sem pendência; perguntas abertas 1, 2, 3, 4, 6, 7 e 8 do `ESTADO.md` respondidas.

---

## Longo prazo — resto da v1

### C13. Fatia 11 — painel de contexto (task e PR)

**Aborda:** painel à direita com a task do ClickUp e o PR do GitHub ligados à branch (D-078, D-084).
Critérios: CA-16.1 a CA-16.20, CA-D.18 a CA-D.24, CA-06.11, CA-06.13, CA-D.4.

**Validação para o Eduardo:** numa branch `feature/<id>`, ver a task e o PR certos no painel; sem rede, ver o painel avisar em vez de travar. Precisa das credenciais dele.

### C14. Fatias 12 a 16 — inteligência de linguagem

**Aborda:** autocompletar, erros, ir para definição, renomear, formatar. Em ordem: prova técnica, CSS/HTML/JSON, TypeScript/JavaScript, navegação e correções, YAML/Python/PowerShell, confiança na pasta com ESLint e Tailwind.
Critérios: os CA-15.x e CA-D.5 a CA-D.17 do índice.

**Validação para o Eduardo:** em cada fatia, abrir um projeto real dele e conferir autocompletar e erros numa linguagem a mais; no fim, renomear um símbolo num projeto TypeScript e o build continuar passando.

### C15. Fatia 17 — fechamento da v1

**Aborda:** roteiros manuais e de longa duração (um dia inteiro aberto, encaixe de janela do Windows), auditoria final de tudo.
Critérios: CA-G.1, CA-G.2, CA-G.3, CA-G.8, CA-G.13, CA-06.5, CA-06.7.

**Validação:** auditoria final sem achado bloqueante ou importante; os 218 critérios da spec marcados como entregues no manifesto; uma semana de uso real sem perda de dado.
