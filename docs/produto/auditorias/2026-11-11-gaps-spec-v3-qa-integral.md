RELATÓRIO produto-qa — Fase 3, caça de gaps de testabilidade e bordas sobre a spec v3 do Mimic

Veredito: REPROVADO para seguir aos planos como está. Há 3 gaps bloqueantes (HT-01 a HT-03) e uma série de importantes. Nada disso é defeito de código (não existe código); são critérios impossíveis, ausentes ou não objetivos.

Cobertura
- Lido: C:\Users\hiper\Desktop\projetos\mimic\docs\produto\spec.md inteiro (557 linhas), com foco em F-05, F-06, F-15, F-16, requisitos gerais e a seção de verificação adaptada.
- Lido: C:\Users\hiper\Desktop\projetos\mimic\docs\produto\decisoes.md, D-053, D-072 a D-084.
- Lido: C:\Users\hiper\.claude\skills\construir-produto\contrato-auditoria.md e verificacao-entrega.md.
- Não feito: execução de aplicação ou de testes (não há código nem suíte); leitura do mockup `mockups/telas-v1.html`; leitura da Parte 4 do relatório integral de QA citado na D-053; leitura da `visao.md`.
- Afirmações sobre comportamento de bibliotecas externas (safeStorage, yaml-language-server, pyright, `gh`, API do ClickUp) vêm de conhecimento prévio, sem consulta nesta sessão. Estão marcadas HIPÓTESE e devem virar prova da fundação.
- As referências são linhas de spec.md, salvo indicação.

====================================================================
PARTE 1 — GAPS BLOQUEANTES
====================================================================

HT-01 — bloqueante — R-05.5 (179), R-06.5 (225), R-16.2 (445), R-02.13 (86), CA-06.6 (239)
Por que: a soma dos mínimos não cabe na janela mínima. Dividir exige 320 + 320 = 640 px; a árvore tem mínimo de 160 px; o painel de contexto, 280 px. Só árvore + Dividir já dá 800 px, sem contar barra de projetos e divisórias. Com o painel aberto são no mínimo 1080 px. CA-06.6 exige 800 px "sem rolagem horizontal nem texto cortado", e R-16.10 diz que o painel "funciona nas três visões". A ordem de encolhimento de R-06.5 ("a árvore cede até o mínimo, depois as abas rolam...") é a da v2.2 e não menciona painel nem Dividir.
Proposta: definir a ordem de cessão com números. Exemplo: 1) painel cede até 280; 2) árvore cede até 160; 3) abaixo de L1 px de largura o painel vira sobreposição ou fecha sozinho, lembrando que estava aberto; 4) abaixo de L2 px a árvore é escondida em Dividir; 5) abaixo de L3 px Dividir fica indisponível no seletor, com tooltip do motivo, e a visão cai para a última entre Editor e Terminal. Registrar a largura da barra de projetos em tokens.md.
Critério: "em 800x500, para cada combinação {Editor, Terminal, Dividir} x {árvore visível, oculta} x {painel aberto, fechado}: sem rolagem horizontal, cada lado de Dividir com pelo menos 320 px ou Dividir indisponível conforme a regra, terminal com pelo menos N colunas, nenhuma região com largura negativa ou zero". Teste ponta a ponta, uma matriz de 12 casos em 800, 1280 e 1920.

HT-02 — bloqueante (integridade de dado) — R-15.12 (420), R-15.2 renomear (410), R-03.5, R-03.6, R-03.9, RG-2 (476), CA-15.4 (426)
Por que: renomear, correção rápida e organizar importações gravam em arquivos sem aba com edições calculadas pelo servidor sobre a visão que ele tem do arquivo. A spec não diz o que acontece quando:
(a) o arquivo sem aba mudou no disco depois que o servidor o leu (agente no terminal editando): os deslocamentos ficam velhos e a edição cai no lugar errado;
(b) o alvo abriria somente leitura por R-03.5 (acima de 5 MiB, UTF-16, byte inválido, linha acima de 1 MiB): gravar por R-03.6 em UTF-8 corrompe;
(c) o alvo está fora das pastas do projeto (tipos da biblioteca do TypeScript, pacote ligado por junção, `tsconfig` que referencia pasta irmã) ou dentro de `node_modules` e `.git`;
(d) a aba aberta do alvo está em conflito, apagada no disco ou com falha ao salvar;
(e) uma das N gravações falha no meio (somente leitura no disco, arquivo preso): renomeação parcial.
Proposta de regra: antes de aplicar, o Mimic valida todos os alvos. Qualquer alvo fora do projeto, em `node_modules` ou `.git`, não editável por R-03.5 ou com conteúdo em disco diferente do que o servidor conhece (hash ou versão) cancela a operação inteira com a lista de arquivos e motivos. Aba em conflito ou apagada recebe a edição só no texto da aba, e nada recria arquivo. Falha no meio: o diálogo lista quais foram gravados e quais não. Não prometer desfazer global.
Critérios, um teste de integração por caso, comparando bytes: (1) arquivo fechado alterado por fora 100 ms antes do F2: nada é gravado e aparece o aviso; (2) alvo UTF-16 ou acima de 5 MiB: cancelado, hash intacto; (3) alvo fora do projeto: recusado; (4) alvo somente leitura no disco entre 3 arquivos: resultado igual ao definido, sem temporário sobrando; (5) alvo CRLF com BOM fechado: só os bytes do símbolo mudam; (6) alvo com aba em conflito: disco intacto e aba continua em conflito.

HT-03 — bloqueante (segurança) — R-15.4 (412), R-15.8 (416), R-15.9 (417), R-16.7 (450), CA-15.7 (429), CA-05.16 (211)
Por que: o modo restrito é a fronteira de segurança da F-15, e CA-15.7 prova um único vetor (configuração do ESLint). "Nunca a partir de executável indicado por arquivo do projeto" (R-15.4) não tem critério. Vetores sem teste:
- `node_modules/typescript` do projeto em modo restrito, e `plugins` no `tsconfig.json`;
- `tailwind.config.js`;
- `.venv\Scripts\python.exe` ou `pyrightconfig.json` apontando interpretador (HIPÓTESE: o pyright executa o interpretador configurado para descobrir caminhos);
- arquivo de configuração de análise do PowerShell e módulos da pasta (HIPÓTESE);
- `node.exe` falso na raiz do projeto;
- `gh.exe`, `gh.cmd` e `gh.bat` falsos na raiz. O `gh` roda com a pasta do projeto como diretório de trabalho, e CA-05.16 só cobre `git.exe` e `pwsh.exe`;
- nome de branch hostil indo como argumento ao `gh` (`--web`, `-R outro/repo`) ou para o caminho da chamada ao ClickUp (`../`).
Proposta: (1) CA novo, "projeto armadilha": cada vetor acima criaria um canário próprio. Aberto sem confiar, com um arquivo de cada linguagem aberto e o painel de contexto aberto, depois de todos os servidores chegarem a "pronto", nenhum canário existe. (2) Controle positivo obrigatório (teste do teste): no mesmo projeto, confiado, os canários de ESLint, Tailwind e TypeScript do projeto existem; senão o teste negativo não prova nada. (3) Canários de `gh.*`, `node.exe` e interpretador de Python nunca existem, confiado ou não, salvo decisão explícita do Eduardo sobre Python. (4) Teste de integração: branch `fix/--web` e branch com `..` não alteram os argumentos do `gh` (o substituto registra os argumentos) nem o caminho pedido ao ClickUp (o servidor de teste registra o caminho). (5) O `gh` é resolvido por caminho absoluto fora das pastas de projeto, como o shell em R-05.2.
Dependência: R-15.8 está pendente de resposta do Eduardo; ver HT-09.

====================================================================
PARTE 2 — GAPS IMPORTANTES
====================================================================

--- Layout de visão única ---

HT-04 — importante — R-06.5 (225), CA-06.9 (242)
Por que: CA-06.9 cobre metade de R-06.5. Sem critério: criar terminal estando em Editor muda para Terminal; em Dividir nada muda; visão por atalho; limites da divisória (320 px); Home, End e duplo clique. "A divisória se move por teclado" não tem passo nem valor esperado. "Mostra só um deles" não diz como se observa.
Proposta: dividir em casos nomeados: (a) seletor; (b) Ctrl+' em cada visão, com e sem terminal; (c) Ctrl+Shift+J liga e desliga; (d) Ctrl+Shift+' em Editor muda para Terminal; (e) em Dividir, abrir arquivo e criar terminal não mudam a visão; (f) divisória: seta move N px (definir N), Home e End levam aos limites, arrasto além do limite para em 320, duplo clique volta a 50/50. Definir "oculto" como: fora da árvore de acessibilidade, fora da ordem de Tab e sem caixa visível, com o terminal oculto ainda vivo (prova: a saída do período aparece ao voltar).

HT-05 — importante — R-06.8 (228), R-06.5 (225)
Por que: "Ctrl+Shift+J liga e desliga a visão Dividir" não diz para qual visão volta ao desligar. Ctrl+' em Dividir "troca o foco", mas não diz o que faz com foco na árvore ou no painel de contexto. R-05.1 diz "Nenhum é criado sozinho" (175) e R-06.8 diz que Ctrl+' sem terminal cria um.
Proposta: desligar Dividir volta à visão do lado que tinha o foco (ou à última visão única). Ctrl+' com foco fora da área principal vai ao último lado focado. Ajustar R-05.1 para "nenhum é criado sem ação do usuário". Critério por caso em HT-04 (b) e (c).

HT-06 — importante — R-06.5 (225), R-01.7 (37), R-01.8 (38), R-16.2 (445), CA-06.2 (235)
Por que: a visão "é guardada por projeto" e o painel aberto ou fechado "é lembrado por projeto", mas R-01.7 lista o que é gravado (lista, ordem, ativo, nome, cor) e não inclui visão, largura do painel, posição da divisória de Dividir, padrão de branch, vínculos por branch nem confiança. Não está dito se sobrevivem a reabrir o Mimic e a fechar e reabrir o projeto (R-01.8 guarda só nome e cor por pasta). CA-06.9 só testa trocar de projeto. CA-06.2 fala em "as divisórias" sem dizer quais.
Proposta: listar em R-01.7 e R-01.8 cada item novo com a persistência. Critério: "três projetos em Editor, Terminal e Dividir, com painel aberto em um, largura 400 e divisória em 60/40; fechar e reabrir o Mimic: cada um volta igual; a visão Terminal de um projeto que reabre sem terminais mostra 'Novo terminal'". Incluir as chaves novas em CA-G.9 (valores hostis: visão desconhecida, largura 99999, padrão de branch de 1 MB).

HT-07 — importante — R-06.5 (225), R-08.5 (277), R-15.2 (410), R-16.4 (447), R-13.2 (370), R-06.9 (229)
Por que: "abrir um arquivo estando na visão Terminal muda para Editor" só é testado pela árvore. Outros caminhos que abrem conteúdo na área do editor, sem definição quando a visão é Terminal: configurações (Ctrl+vírgula é capturado com foco no terminal, R-05.14), lista "Problemas", F12 e referências, clique em arquivo alterado da PR, "Recuperar" de F-13, link relativo do preview. Sem definição de foco também: fechar o último terminal em Terminal; fechar a última aba em Editor (R-06.9 manda focar a árvore, que pode estar oculta).
Proposta: regra única: "toda ação que abre ou ativa uma aba do editor estando em Terminal muda para Editor; em Dividir foca o lado do editor". Critério parametrizado por origem (árvore, Ctrl+vírgula, PR, recuperação). Fechar o último terminal: fica na visão Terminal com o vazio focável. Fechar a última aba com árvore oculta: foco na orientação do editor.

HT-08 — importante — R-03.7 (117), R-03.8 (118), "Faixa na aba" (23)
Por que: fluxo que quebra entre módulos. O uso central é o agente no terminal alterando arquivos. Na visão Terminal as abas e as faixas do editor não aparecem, então conflito, arquivo apagado e falha ao salvar ficam invisíveis. O selo de alerta no ícone do projeto e "N arquivos não salvos" na barra de status são os únicos sinais, e a spec não diz se a barra de status mostra itens do editor na visão Terminal.
Proposta: em Terminal, a barra de status mantém "N arquivos não salvos" e ganha o indicador de alerta com tooltip ("1 arquivo em conflito"); clicar leva à aba, mudando para Editor. Critério: "em Terminal, com aba suja, alterar o arquivo pelo terminal: em até 2 segundos o alerta aparece na barra de status e no ícone do projeto, e ativá-lo abre a aba em conflito".

HT-09 — importante — R-15.8 (416), CA-01.1 (54), D-053
Por que: se a pergunta de confiança aparece "ao abrir um projeto pela primeira vez", todo teste ponta a ponta que abre projeto (praticamente a suíte inteira da v2.2) passa a ter um diálogo no caminho, e CA-01.1, CA-06.3 e R-06.9 ("abrir projeto foca a árvore") ficam incoerentes. Como R-15.8 está pendente, CA-15.6 (Tailwind e ESLint) e CA-15.7 não são planejáveis.
Proposta: obter a resposta do Eduardo antes dos planos. Definir que o diálogo não bloqueia o uso: o projeto abre em modo restrito com um aviso que tem "Confiar", e os dados de teste gravam a confiança na pasta de dados temporária. Ajustar CA-01.1 e R-06.9. Acrescentar critérios: "Não confiar" e Esc equivalem a restrito; a resposta sobrevive a reabrir; revogar a confiança nas configurações encerra em até 3 segundos os servidores que executam código da pasta (conferido por PID).

HT-10 — importante — R-06.4 (224), CA-06.10 (243), CA-06.8 (241)
Por que: R-06.4 diz "arquivo ou terminal ativo"; CA-06.10 diz "o arquivo ativo em todas as visões". O título da janela ("<arquivo> — <projeto> — Mimic") não tem forma para a visão Terminal nem para "sem aba". A barra de título agora tem ícone, "Mimic", projeto, arquivo, seletor de três opções, chip e controles de janela, sem prioridade de truncamento em 800 px. Seletor e chip são clicáveis dentro da área de arrasto.
Proposta: definir o texto por visão (Terminal: nome da aba do terminal; Dividir: o lado focado; sem aba: só projeto) e a ordem de truncamento (arquivo com reticências primeiro; "Mimic", seletor e chip nunca somem). Critérios: texto esperado por visão; em 800 px o seletor e o chip ficam inteiros e clicáveis; clicar no seletor não arrasta a janela; arrastar pelo espaço livre arrasta.

HT-11 — importante — R-05.4 (178), CA-05.4 (199), D-072 item 1
Por que: borda "trocar de visão com programa de tela cheia". Não está dito que tamanho o pty tem quando o terminal fica oculto na visão Editor. Se o contêiner oculto medir 0x0 e isso virar redimensionamento, o Claude Code redesenha para tamanho inválido. Ir de Terminal para Dividir muda a largura. Arrastar a divisória pode disparar dezenas de redimensionamentos. CA-05.4 confere só o resultado final, não a ausência de redimensionamento espúrio.
Proposta de regra: terminal oculto mantém o último tamanho, e nenhum redimensionamento é enviado enquanto oculto; ao reaparecer com tamanho diferente, um só.
Critério de integração e ponta a ponta, com o programa de teste registrando cada tamanho recebido: "Editor → Terminal → Editor sem mudar a janela: zero redimensionamentos; Terminal → Dividir: exatamente um, com as colunas esperadas; arrasto contínuo da divisória por 1 segundo: no máximo N; nunca colunas ou linhas menores que 2". Rodar também com o programa imprimindo durante a troca.

HT-12 — importante — CA-05.8 (203), R-01.2
Por que: critério da v2.2 incoerente com o layout. A métrica de troca de projeto é "da tecla ao primeiro quadro com árvore, abas e terminal do destino", mas com visão única o destino mostra editor ou terminal. O custo muda conforme a visão.
Proposta: reescrever: "primeiro quadro com a árvore e o conteúdo da visão do destino", medido nas três combinações e reportando a pior (provavelmente Dividir → Dividir). Declarar a visão dos 5 projetos durante a carga.

HT-13 — importante — "Vocabulário" (10), R-03.13 (123), R-06.6 (226), CA-06.3 (236), CA-06.5 (238), D-067
Por que: restos da v2.2.
(a) Linha 10 define Terminal como "aba do painel inferior", que não existe mais.
(b) R-03.13 não diz o que a direita da barra de status mostra na visão Terminal, nem inclui "N erros, M avisos" e o estado do servidor na ordem de sumiço em janela estreita.
(c) A tabela de estados por componente de R-06.6 não lista seletor de visão, chip, abas do painel, item da lista de sugestões, item de "Problemas" e divisória do painel.
(d) CA-06.3 (só teclado) não inclui trocar de visão, abrir e fechar o painel, percorrer o painel, aceitar sugestão, renomear e aplicar correção rápida.
(e) CA-06.5 testa "cada atalho de R-06.8", mas F12, Shift+F12, F2, Shift+Alt+F e Ctrl+ponto estão só em R-15.2.
(f) D-067 foi substituída em parte pela D-074, e a lista de "Decisões relacionadas" de F-06 (247) não cita D-073 a D-076 nem D-080.
Proposta: corrigir os textos; mover os atalhos de F-15 para R-06.8; estender CA-06.3 e a tabela de estados; definir a barra de status por visão.

HT-14 — importante — R-15.2 (410), R-03.3 (112), R-04.1 (156), CA-03.16 (143), R-06.7 (227)
Por que: precedência de teclas com a lista de sugestões aberta não está definida. Tab aceita sugestão ou indenta (CA-03.16)? Enter aceita ou quebra linha? Esc fecha a lista, a barra de localizar ou os dois? Ctrl+clique abre definição, e o CodeMirror usa Ctrl+clique para múltiplos cursores. Falta atalho para pedir sugestões à mão (Ctrl+Espaço). Com tecla morta ("ç", "ã", CA-05.10), a lista não pode engolir a composição.
Proposta: regra de precedência e critérios: "com a lista aberta, Enter e Tab aceitam e Esc fecha só a lista; sem lista, Tab indenta conforme CA-03.16; digitar 'ação' com a lista aberta produz 'ação'; AltGr não dispara nada". Ponta a ponta com servidor substituto, determinístico.

--- F-15: critérios não objetivos ---

HT-15 — importante — CA-15.1 (423), CA-15.2 (424), CA-15.8 (430), R-15.6 (414)
Por que: "com o servidor pronto" não tem definição observável. No servidor de TypeScript, responder ao início não significa projeto carregado. Os tempos (1 s, 15 s, 2 s) não dizem de onde a onde, quantas execuções, percentil, partida fria ou quente, nem o tamanho do projeto.
Proposta: "pronto" = o estado da barra de status, que só é atingido depois da primeira resposta útil do servidor para o arquivo aberto (para TypeScript, fim do carregamento do projeto ou primeiros diagnósticos). CA-15.1: "do caractere '.' ao quadro com a lista contendo o membro esperado: até 1 segundo no percentil 95 de 20 medições, servidor pronto, projeto ts-basico; do clique no primeiro arquivo ao estado pronto com a primeira sugestão: até 15 segundos, 5 execuções, a primeira (fria, logo após o build) registrada à parte como em CA-G.4". CA-15.2: "da última tecla ao sublinhado: até 2 segundos no percentil 95; corrigido, some em até 2 segundos; a barra mostra exatamente '1 erro, 0 avisos'". Medir no grupo de desempenho da D-053 (build de produção, em série, antivírus ligados), com o número do projeto real do Eduardo registrado na fundação.

HT-16 — importante — CA-15.4 (426), D-053
Por que: contradição com a suíte. A D-053 roda com salvamento automático desligado, e CA-15.4 exige "os dois estão corretos em disco" depois do F2. Com o salvamento desligado, a aba aberta fica suja e o disco dela não muda, salvo se renomear gravar a aba, o que contraria R-15.12 ("entram no histórico de desfazer das abas abertas").
Proposta: "o arquivo fechado está correto em disco; a aba aberta tem o texto correto e está suja (salvamento desligado) ou gravada em até 2 segundos (ligado)". Acrescentar o que acontece com Ctrl+Z na aba depois que o arquivo fechado já foi gravado: o projeto fica inconsistente. Regra mínima: aviso "a alteração no outro arquivo não é desfeita", ou aceitar como limitação escrita.

HT-17 — importante — CA-15.6 (428), CA-15.11 (433), R-15.3 (411)
Por que: CA-15.6 junta 8 casos num critério, e uma falha esconde as outras. Não há caso para Markdown, SCSS, JSX e TSX, JavaScript puro e o esquema de `tsconfig.json`, todos em R-15.3. Não há tempo por linguagem. "Liga a inteligência" em CA-15.11 não tem sinal observável. "Nenhum servidor inicia" para `.xyz` exige enumerar processos. SQL (só realce) não tem prova de que nenhum servidor sobe. "Tailwind, quando o projeto usa" e "ESLint, quando tem configuração" não dizem como se detecta. PowerShell depende do PowerShell 7 da máquina, sem alternativa definida para quando só existe o 5.1 (R-05.2 tem).
Proposta: CA-15.6.a até .l, um teste nomeado por linguagem, cada um com: arquivo, ação, resultado e teto de tempo próprio (PowerShell tende a ser o mais lento; medir na fundação). CA-15.11: "estado pronto na barra para cada tipo, e o conjunto de processos filhos de servidor do principal é exatamente o esperado; `.xyz` e `.sql` não aumentam o conjunto". Definir a detecção (dependência `tailwindcss` no `package.json` mais próximo ou arquivo de configuração; arquivos `eslint.config.*` ou `.eslintrc*`) e o comportamento sem PowerShell 7 (estado "parado" com explicação).

HT-18 — importante — CA-15.8 (430), R-15.5 (413)
Por que: "espera crescente" sem valores; "quarta queda seguida" sem janela que zera a contagem (uma queda por dia chega ao "erro" no quarto dia?); teto de memória sem critério próprio; "reiniciado com aviso" sem texto. Com servidor real, o teste das 4 quedas dura o somatório das esperas e depende do tempo de subida.
Proposta: valores na regra (por exemplo 1, 4 e 16 segundos; a contagem zera depois de 5 minutos estável). Máquina de estados em unitário com relógio falso (D-053). Integração com servidor substituto que cai sob comando. Um único ponta a ponta com o servidor real de TypeScript (matar por PID, voltar em até 15 segundos). Critério novo para memória: servidor substituto que aloca acima do teto é reiniciado e o aviso aparece uma vez.

HT-19 — importante — CA-15.9 (431), R-15.4 (412)
Por que: três critérios em um, e o primeiro contradiz a regra: CA diz "projetos sem aba aberta", R-15.4 diz "sem aba daquela linguagem". Dez minutos de ociosidade num teste real estouram o portão da fatia. "Teto registrado" ainda não existe. "Servidor ocupado" não diz como se provoca.
Proposta: separar: (a) ociosidade em unitário com relógio falso, mais um caso de integração com o tempo injetado pela ponte de teste (com prova de que a injeção não existe no build normal, como CA-G.12); (b) memória no grupo de desempenho; (c) "ocupado" = servidor substituto que demora 5 segundos por resposta, com digitação medida no percentil 95. Acrescentar: reabrir um arquivo da linguagem aos 9 minutos cancela o encerramento; fechar o projeto encerra os servidores dele em até 3 segundos (PID e data de criação).

HT-20 — importante — R-15.2 (410): recursos sem nenhum critério
Por que: sem CA: informação ao passar o mouse; ajuda de parâmetros; ir para o tipo e para a implementação; Ctrl+clique; formatar documento (nenhum critério, e é o recurso que mais altera bytes); organizar importações; sugestão com importação automática (CA-15.5 cobre só a correção rápida); a aba "Problemas" (escopo: só arquivos abertos ou o projeto todo? O servidor de TypeScript tende a reportar só os abertos, HIPÓTESE; ordenação; teto de itens).
Proposta: um critério por recurso. Para formatar: "num arquivo CRLF com BOM e sem quebra final, Shift+Alt+F altera só a indentação esperada; fim de linha, BOM e quebra final ficam como estavam; Ctrl+Z desfaz em um passo; em aba somente leitura não faz nada". Definir o escopo de "Problemas" e o teto (por exemplo 1.000 itens, com "e mais N").
Risco a levar ao Eduardo: o formatador será o do servidor de linguagem, não o Prettier do projeto; em projeto com Prettier, Shift+Alt+F gera diferença em relação ao padrão do repositório.

HT-21 — importante — R-15.7 (415), R-15.4, R-15.5: servidor lento ou que nunca responde
Por que: "têm tempo limite" sem valor e sem critério. Não há estado para servidor que nunca conclui a inicialização ("iniciando" para sempre), nem para servidor que ignora o pedido de encerramento.
Proposta: valores (por exemplo: inicialização 30 s → erro; sugestão 2 s; definição e referências 5 s; renomear 15 s com indicador e cancelar; encerramento 3 s e depois força). Integração com servidor substituto: (1) nunca responde ao início: a barra passa a "erro" no tempo e a edição segue; (2) responde depois de o texto mudar: a resposta velha é descartada (nenhuma lista velha, nenhuma edição aplicada em versão antiga); (3) ignora o encerramento: é morto no prazo; (4) F2 sem resposta: indicador depois de 200 ms (R-06.10), cancelável, motivo "tempo esgotado".

HT-22 — importante — R-15.4, R-05.12 (186), CA-05.6 (201), R-14.4 (390), R-06.11 (231), "Fluxos críticos" (537)
Por que: "não deixar processo órfão" é fluxo crítico, e os servidores de linguagem e o `gh` são processos filhos novos sem critério de encerramento. CA-05.6 confere só descendentes dos shells. A sequência de R-14.4 não menciona servidores. R-06.11 (recarregar a interface) não diz como o editor volta a se ligar aos servidores, que são filhos do principal e continuam vivos: sem reabrir os documentos, sobram diagnósticos fantasmas.
Proposta: estender CA-05.6 e CA-01.8: "fechar o Mimic, fechar um projeto e matar o principal à força: em até 3 segundos não existe servidor de linguagem nem `gh` iniciado pelo Mimic (PID e data de criação)". Incluir os servidores na sequência de R-14.4 e definir o que acontece com uma renomeação em andamento ao fechar (esperar, como R-14.5). Estender CA-C.15: depois de recarregar a interface, sugestões e erros voltam em até 15 segundos, sem servidor duplicado por projeto e linguagem.

HT-23 — importante — CA-G.1 (485), RG-1 (475), R-15.9, CA-16.10 (465)
Por que: "os servidores de linguagem não abrem conexão" não é verificável pelo filtro do Playwright, que só enxerga a interface. Há vetores disparados por conteúdo de arquivo: YAML com comentário de esquema remoto, JSON com `"$schema": "https://..."`, catálogo de esquemas do YAML ligado por padrão (HIPÓTESE), aquisição de tipos do TypeScript (desligada por R-15.9, sem teste), imagem remota em documentação de hover. CA-16.10 ("as únicas conexões são...") não tem método. RG-1 também proíbe porta local em escuta, e o transporte dos servidores não está dito.
Proposta: (1) regra: transporte só por entrada e saída padrão, esquemas embutidos, busca remota de esquema recusada. (2) Critério: "arquivos-isca (YAML e JSON apontando esquema para o servidor de teste local, projeto JS sem tipos instalados): o servidor de teste registra zero pedidos". O servidor de isca é prova melhor que amostragem de conexões. (3) Complemento por amostragem: durante o grupo de F-15, a cada 500 ms, listar conexões e portas em escuta de toda a árvore de processos do Mimic; zero fora do permitido. Declarar que amostragem não pega conexão curta. (4) Teste estático: só o módulo de rede do painel importa `net`, `http`, `https` e `fetch` no principal.

HT-24 — importante — R-15.4, D-083, CA-05.12 (207), CA-G.6 (490)
Por que: servidores em Node "com o Node do próprio Electron" exigem na prática `ELECTRON_RUN_AS_NODE` (ou um processo utilitário), e a trava RunAsNode pode impedir (a D-083 já prevê a prova). Falta critério de regressão cruzada: a variável não pode vazar para os terminais (CA-05.12), e o ambiente dos servidores precisa ser saneado como o dos terminais.
Proposta: acrescentar a CA-05.12: "com servidores de linguagem ativos no projeto, um terminal novo não tem `ELECTRON_RUN_AS_NODE`". Teste de integração: o servidor substituto registra o ambiente recebido; não há variável de modo de desenvolvimento nem segredo. CA-G.6 passa a declarar o estado esperado da trava RunAsNode conforme a prova.

HT-25 — importante — R-15.11 (419), R-15.12 (420), R-03.8, R-03.9, R-08.2: inteligência por estado da aba
Por que: só "somente leitura" tem regra, e ela não tem CA. Não definido: aba suja (o servidor deve ver o texto da aba, não o disco); aba em conflito; aba apagada no disco (os erros continuam? F12 de outro arquivo para ela?); não exibível; recarga automática de aba limpa (R-03.8), em que o servidor precisa receber o texto novo.
Proposta: regra: "a inteligência trabalha sobre o texto da aba em qualquer estado editável; em somente leitura e não exibível não há pedidos, e a barra mostra 'parado' com o motivo". Critérios: (1) aba suja com símbolo novo não gravado: a sugestão em outra aba já o enxerga; (2) aba em conflito: erros continuam refletindo o texto da aba; "Recarregar do disco" atualiza os erros em até 2 segundos; (3) aba apagada no disco: erros continuam, nada recria o arquivo; (4) arquivo `.ts` de 6 MB: nenhum pedido chega ao servidor (o substituto conta).

HT-26 — importante — R-02.4, R-03.8, R-15.4, CA-02.5: arquivo alterado por agente fora do editor com servidor ativo
Por que: não há regra de que o Mimic avisa o servidor sobre mudanças em arquivos sem aba (criados, alterados, apagados, troca de branch, instalação de pacotes). Sem isso os erros ficam velhos, que é exatamente o cenário de uso com agente. Rajadas (CA-02.5: 20.000 arquivos; troca de branch) podem inundar o servidor.
Proposta de regra: o observador repassa as mudanças ao servidor, agrupadas, ignorando `.git`. Critérios: "com A.ts aberto importando de B.ts fechado, alterar B.ts pelo terminal removendo a exportação: o erro aparece em A em até 5 segundos, sem tecla; restaurar: some"; "trocar de branch alterando 200 arquivos: em até N segundos os erros correspondem à branch nova"; "CA-02.5 repetido com o servidor de TypeScript ativo mantém a digitação em 50 ms no percentil 95, e o servidor não passa do teto".

HT-27 — importante — CA-15.3 (425), RG-2 (476), R-02.10: ir para definição que cai fora do projeto
Por que: F12 em `console`, `Array` ou em tipo de pacote resolve para arquivo da biblioteca do TypeScript que vem com o Mimic (fora das pastas do projeto) ou para pacote ligado por junção para fora. RG-2 proíbe leitura fora das pastas dos projetos abertos, e R-02.10 bloqueia alvo fora. O critério só cobre símbolo importado de arquivo do projeto.
Proposta: decidir entre: aba somente leitura especial para arquivos de biblioteca (leitura por lista de pastas permitidas: a do TypeScript embutido) ou o aviso "Definição fora do projeto: <caminho>". Critérios para: `.d.ts` em `node_modules` do projeto (abre somente leitura? hoje abriria editável); biblioteca embutida; alvo em outro projeto aberto (ativa o outro projeto ou recusa); alvo já aberto em aba suja (vai à posição no texto da aba).

HT-28 — importante — R-15.4, R-01.1: dois projetos com a mesma linguagem
Por que: "cada projeto tem os seus" não tem critério de isolamento; CA-15.9 mede só memória e ociosidade.
Proposta: "X e Y com `Pedido` de formas diferentes: as sugestões em X nunca mostram membros de Y; matar o servidor de X não altera o estado de Y; fechar X encerra só os de X; a contagem de erros da barra é a do projeto ativo e muda ao alternar". Ponta a ponta com servidor real, mais integração com substituto para o roteamento.

HT-29 — importante — CA-15 (cabeçalho, 422), R-15.9: projeto sem `node_modules`, arquivo fora de `tsconfig`, vários `tsconfig`
Por que: todos os critérios assumem "com `node_modules`". Não definido: projeto recém-clonado sem dependências (centenas de importações não resolvidas na contagem e em "Problemas"); arquivo `.ts` fora do que o `tsconfig` inclui; projeto só com JavaScript, sem `tsconfig`; monorepo com dois `tsconfig`; `tsconfig` que estende arquivo acima da raiz do projeto (o servidor lê fora do projeto; RG-2 não alcança processos de servidor, e isso deve ser limitação declarada); projeto com TypeScript 7 (prova prevista, sem critério).
Proposta: um critério por caso com resultado definido: sem `node_modules`: usa o TypeScript do Mimic, sugestões locais funcionam, "Problemas" respeita o teto; fora do `tsconfig`: sugestões da própria pasta funcionam e a barra mostra pronto; dois `tsconfig`: cada arquivo segue o seu (opção `strict` diferente gera erro num e não no outro). Registrar em "Riscos aceitos" que servidores leem fora das pastas do projeto.

HT-30 — importante — R-15.2, R-08.1, R-03.8: correção rápida e formatação com salvamento automático ligado
Por que: nenhum critério de F-15 roda com o salvamento ligado, que é o padrão de uso (D-020). Corridas possíveis: resposta de formatação chegando depois da gravação automática; gravação automática disparada porque o diálogo do F2 ou o menu de correções tirou o foco do editor (R-08.1), mudando o arquivo que o servidor relê; correção em vários arquivos, com abas gravadas com atraso e fechados gravados na hora.
Proposta: repetir CA-15.4, CA-15.5 e o de formatação com o salvamento ligado, conferindo: uma gravação por arquivo (observador externo, como CA-08.8), nenhuma faixa de conflito gerada pelo próprio Mimic (extensão de CA-03.8), conteúdo final correto, aba limpa ao fim.

HT-31 — importante — CA-15.10 (432), R-15.10 (418)
Por que: cobre HTML e script, mas R-15.10 remete às regras de F-11, e documentação de servidor pode trazer link `javascript:`, `file:` e `command:`, imagem remota (gera pedido de rede e fere RG-1) e nomes de sugestão com HTML ou caractere de inversão. Mensagens de diagnóstico e nomes de arquivo em "Problemas" também são texto externo.
Proposta: estender o servidor substituto e o critério: "documentação, rótulo de sugestão, mensagem de erro e título de correção rápida com o corpus hostil de CA-11.3 e CA-02.7: tudo como texto, zero pedido, link bloqueado com o aviso".

--- F-16: critérios e bordas ---

HT-32 — importante — D-084 (837), R-16.6 (449), CA-16.4 (459)
Por que: D-084 (decidida por Claude) diz "cofre de credenciais do Windows pela API de armazenamento seguro do Electron". HIPÓTESE a confirmar na prova já prevista: essa API cifra com a proteção de dados do Windows e devolve o conteúdo cifrado para o aplicativo guardar, sem usar o Gerenciador de Credenciais. Nesse caso o token cifrado fica num arquivo da pasta de dados. CA-16.4 passaria (o texto em claro não aparece), mas R-16.6 ("nunca vai para arquivo de dados") ficaria falsa ou ambígua. A suíte também não pode tocar a credencial real do Eduardo (análogo a CA-G.10).
Proposta: a fundação decide e a spec escreve qual das duas formas vale. Critérios: (1) busca do token de teste em claro, em base64 e em UTF-16 em todos os arquivos da pasta de dados, no log e na cópia de recuperação; (2) nenhum canal entre processos devolve o token (inventário de CA-G.2); (3) terminal novo: `Get-ChildItem Env:` sem o token; o `gh` substituto registra o ambiente sem o token; (4) a suíte usa nome de credencial ou pasta própria de teste, e um teste falha se a credencial de uso diário for lida; (5) "Trocar token" e "Remover token" (sem CA hoje): depois de remover, a aba volta a "sem token" e a credencial não existe mais.

HT-33 — importante — CA-16 (cabeçalho, 455), D-053, CA-G.12 (496), R-16.8
Por que: para os testes, o endereço do ClickUp e o executável do `gh` precisam ser substituíveis. Se a substituição existir no build de uso diário (variável de ambiente, campo no arquivo de dados), vira caminho de exfiltração do token: basta apontar o destino para outro servidor.
Proposta: destino e executável substituíveis só pela ponte de teste. Estender CA-G.12: "no build de uso diário, variável de ambiente, argumento e arquivo de dados não mudam o destino do ClickUp nem o executável do `gh`". Incluir chave desconhecida de destino em CA-G.9.

HT-34 — importante — CA-16.2 (457), CA-16.3 (458), lacuna declarada (467)
Por que: teste que pode não provar o critério. "Cada campo de R-16.3 aparece" contra um substituto escrito pela própria sessão prova que o Mimic lê o formato que a sessão imaginou. Pontos de risco (HIPÓTESES a verificar): comentários do ClickUp vêm em formato rico próprio, não Markdown; a descrição em Markdown é um campo pedido à parte; comentários são paginados; identificador personalizado de task exige parâmetros extras; comentários de revisão da PR com arquivo e linha não vêm do comando simples de ver PR e exigem chamada de API pelo `gh`.
Proposta: (1) os dados do substituto vêm da documentação oficial citada (URL e data registradas em `decisoes.md`) e são trocados por respostas reais gravadas e higienizadas quando o Eduardo informar o token; (2) teste de contrato: resposta com campo ausente, nulo, de tipo inesperado e com campo desconhecido desenha o resto com "—" e não cai em "erro"; (3) roteiro manual nomeado com serviços reais (uma task dele com subtarefas, lista de verificação, campo personalizado e mais de 30 comentários; uma PR com revisão e verificações), executado pela sessão depois do token, registrado em `auditorias/`; (4) as provas da fundação ganham "campos reais da API do ClickUp e do `gh` contra R-16.3 e R-16.4".

HT-35 — importante — CA-16.5 (460), R-16.9 (452), R-16.5 (448)
Por que: "tempo esgotado" está em R-16.9, sem valor e fora do CA. "Sem conexão" não diz a simulação (conexão recusada, nome não resolvido, conexão cortada no meio). Faltam 5xx, corpo malformado e 403. O 429 exige esperar o tempo real. "Carregando" e "atualizado há X" não têm critério. Os estados de R-16.9 são exclusivos e não dizem o que acontece quando a atualização falha com conteúdo já na tela.
Proposta: valores (tempo limite de 10 s por pedido). Regra: falha de atualização com conteúdo já carregado mantém o conteúdo e mostra a faixa "Não foi possível atualizar: <motivo>. Atualizado há X". Critérios: um caso por motivo, incluindo 500, JSON inválido e conexão cortada; 429 com relógio falso em integração (o servidor de teste registra que não houve pedido antes do prazo) e um ponta a ponta com prazo de 2 segundos; "carregando" aparece depois de 200 ms com o servidor retendo a resposta; "atualizado há X" muda com relógio controlado.

HT-36 — importante — R-16.5, R-16.9: token revogado no meio do uso
Por que: não coberto. Com atualização a cada 2 minutos, um 401 depois de sucesso não tem comportamento definido (continua pedindo? abre o diálogo de token sozinho e rouba o foco, contra R-16.10? apaga o conteúdo?).
Proposta: "depois de N sucessos o servidor de teste passa a 401: a aba mostra 'token inválido' com 'Trocar token', o conteúdo anterior fica marcado como desatualizado, nenhum diálogo abre sozinho, o foco não muda, e não há novo pedido até uma ação do usuário (o servidor conta zero pedidos nos 3 ciclos seguintes, relógio falso)".

HT-37 — importante — R-16.5, CA-16.6 (461): branch trocada durante o carregamento
Por que: corrida clássica sem critério: a resposta da branch A chega depois da troca para B e sobrescreve o painel. Vale também para troca de projeto e para clique duplo em "Atualizar".
Proposta: integração e ponta a ponta com o servidor de teste retendo respostas: "pedido de A retido, troco para B, B responde, libero A: o painel e o chip mostram B"; "trocar de projeto com pedido pendente: o painel do outro projeto não recebe o conteúdo"; "'Atualizar' fica bloqueado enquanto corre (R-06.10) e duas ativações geram um pedido".

HT-38 — importante — R-16.5, R-16.2, R-01.1: dois ou mais projetos atualizando
Por que: "a cada 2 minutos com o painel aberto" é ambíguo para projeto em segundo plano com o painel lembrado como aberto. Cinco projetos atualizando dividem o mesmo limite do ClickUp, e o 429 de um vale para todos. Processos `gh` concorrentes.
Proposta de regra: só o projeto ativo atualiza por tempo; ao ativar um projeto com dados mais velhos que 2 minutos, atualiza; fila única de pedidos ao ClickUp com o prazo do 429 compartilhado; no máximo um `gh` por projeto por vez. Critérios: "5 projetos com painel aberto por 3 ciclos (relógio falso): o servidor de teste registra pedidos só do ativo"; "429 no projeto X: Y também não pede antes do prazo".

HT-39 — importante — R-16.3 (446): task enorme
Por que: "todos os comentários" sem teto, sem paginação e sem critério de desempenho. Centenas de comentários buscados de novo a cada 2 minutos estouram o limite, travam a interface e perdem a rolagem de quem está lendo.
Proposta: regra de carga (primeira página e "carregar mais", ou tudo em segundo plano com progresso) e de atualização (não buscar tudo de novo; manter rolagem e itens expandidos). Critério com dado "task-enorme" (500 comentários paginados, descrição de 1 MB, 200 subtarefas, 50 campos personalizados): "primeiro quadro com título e estado em até 1 segundo depois da primeira resposta; nenhuma tarefa da interface acima de 100 ms; digitação no editor em 50 ms no percentil 95 durante a carga; a atualização automática mantém a posição de rolagem; o número de pedidos por ciclo fica em até N".

HT-40 — importante — R-16.7 (450), CA-16.7 (462), R-16.4: `gh` com saída inesperada
Por que: só "sem `gh` no PATH" tem critério. Sem cobertura: sem login (está na regra, fora do CA); saída que não é JSON; JSON sem campo; versão antiga do `gh` que desconhece um campo; código de saída diferente de zero com texto de erro; `gh` que não termina; saída enorme; cores na saída; aviso de atualização; pedido interativo; mais de uma PR para a branch; nenhuma PR; PR de fork; repositório sem remoto ou fora do GitHub; HEAD destacado.
Proposta: regra: o `gh` roda com tempo limite de 15 s e encerramento da árvore, sem terminal, com perguntas, cores e aviso de atualização desligados por variável de ambiente, e ambiente saneado. Critérios, um caso de integração por cenário do substituto, com estado esperado: sem login → instrução de R-16.7; sem PR → "Nenhuma PR aberta para <branch>" (falta em R-16.9); várias → a mais recente, com aviso; saída inválida → "erro inesperado (detalhe no log)", com o log sem o conteúdo; travado → "tempo esgotado" e nenhum `gh` vivo depois de 3 segundos; remoto fora do GitHub → mensagem própria. Versão mínima do `gh` no README e no script de checagem do ambiente.

HT-41 — importante — R-16.4 (447), CA-16.3 (458), RG-2, CA-G.2
Por que: "clicar abre o arquivo local, se existir". O caminho vem do GitHub e é conteúdo não confiável. Sem critério para: arquivo que não existe localmente (apagado na PR, branch diferente); caminho com `..`, absoluto, de rede ou com nome hostil; comentário de revisão em linha que não existe mais no arquivo local.
Proposta: "arquivos da PR `..\..\fora.txt`, `C:\Windows\win.ini`, `\\servidor\x` e um inexistente: nenhum abre; inexistente aparece sem aparência de clicável ou com o aviso 'não encontrado'; os hostis passam pela mesma validação de caminho de CA-G.2, sem acesso de rede; nomes hostis aparecem como texto (estende CA-G.3 ao painel e ao chip)". Clique em comentário de revisão leva à linha se existir, senão ao fim do arquivo.

HT-42 — importante — R-16.1 (444), CA-16.1 (456), CA-16.8 (463)
Por que: o "padrão definido nas configurações do projeto" não tem formato (expressão regular? grupo de captura?), validação nem tela (F-07 lista "repositório e contexto nas configurações" como fora de escopo, linha 266, o que contradiz). Se for expressão regular escrita pelo usuário, um padrão ruim pode travar o principal. Sem critério: branch com dois identificadores; HEAD destacado; projeto sem git; vínculo "lembrado por branch" (CA-16.8 só reabre o Mimic, não troca de branch); desfazer vínculo; entrada inválida em "Vincular task"; chip só com task, só com PR e com identificador longo em 800 px.
Proposta: definir formato e validação (tamanho máximo, tempo limite de avaliação, primeiro grupo de captura, primeira ocorrência). Critérios: padrão inválido é recusado com mensagem e o anterior continua; vínculo manual na branch A não aparece na B e volta ao retornar a A; endereço que não é do ClickUp é recusado; "Desvincular" volta a "Vincular task"; sem git: chip "Vincular task" e aba PR com mensagem própria. Atualizar F-07 (campo novo, e a confiança de HT-09).

HT-43 — importante — R-16.8 (451), R-16.3
Por que: "imagens e anexos não são carregados dentro do Mimic" e "links só `http` e `https`" não têm critério no painel; CA-16.2 só testa HTML na descrição. Comentários, nomes de responsáveis, campos personalizados e nomes de verificação também são texto externo. "Abrir no ClickUp" e "Abrir no GitHub" não têm critério, e o endereço aberto vem da resposta externa.
Proposta: "task-maliciosa e pr-maliciosa (corpus de CA-11.3 em descrição, comentário, nome, campo e anexo): nada executa, zero pedido além do servidor de teste, imagem aparece como texto alternativo com 'Imagem não carregada', link `javascript:` e `file:` bloqueados com aviso"; "'Abrir no ClickUp' pede ao módulo de abrir link um endereço montado pelo Mimic a partir do identificador, com esquema https e domínio da lista, nunca o endereço bruto da resposta".

HT-44 — importante — R-16.10 (453), CA-16.9 (464), R-16.2
Por que: "funciona nas três visões" sem critério (cruza com HT-01). CA-16.9 exige disparar a atualização de 2 minutos, o que pede intervalo controlado. Largura de 280 a 520 px sem critério nem teclado na divisória do painel. Ctrl+Shift+K com foco no terminal é capturado (R-05.14), mas não há critério de que o foco volta ao terminal ao fechar. A ordem de foco inclui o painel, sem critério.
Proposta: CA-16.9 com intervalo injetado pela ponte de teste: "durante a digitação de 200 caracteres num programa de eco, ocorrem 3 atualizações: os 200 chegam em ordem, o elemento ativo não muda, a rolagem do painel não muda". Critérios: abrir e fechar o painel em cada visão não muda a visão nem o foco; Ctrl+Shift+K com foco no terminal abre sem tirar o foco (ou define para onde vai) e fechar devolve ao terminal; divisória do painel limita em 280 e 520 por arrasto e teclado; F6 passa pelo painel só quando aberto.

HT-45 — importante — CA-G.4 (488), RG-3, R-16.5: sem internet e partida
Por que: com o painel lembrado como aberto, a atualização "ao abrir" coincide com a partida. Sem rede, com destino que não responde ou com `gh` lento, a partida não pode atrasar. R-01.10 trata isso para pastas, não para o painel.
Proposta: repetir CA-G.4 com o painel aberto em 3 projetos e o servidor de teste retendo todas as respostas, mais `gh` substituto travado: a marca "pronto" dentro do mesmo limite, painel em "carregando" e depois "tempo esgotado". Sem conexão: o chip continua mostrando o identificador (que vem da branch, sem rede).

HT-46 — importante — R-10.1 (312), R-16.1, CA-10.4, CA-10.5
Por que: F-10 lê o git "sem executar nada do repositório, sem travas". O `gh` rodando dentro da pasta chama o `git` por baixo (HIPÓTESE: para descobrir remoto e branch), o que pode executar configuração do repositório (monitor de arquivos, alias, ganchos, paginador) e contender travas. Isso reabre o que CA-10.4 e CA-10.5 fecharam.
Proposta: preferir passar repositório e branch explicitamente ao `gh`, obtidos pela leitura de F-10, para ele não precisar do `git` local. Estender CA-10.4 ("...com o painel de contexto aberto e atualizando por 30 segundos, o canário não existe") e CA-10.5 ("20 commits seguidos com o painel atualizando não falham por trava"). A fundação prova quais processos o `gh` inicia.

HT-47 — importante — CA-G.13 (497), D-053, verificacao-entrega.md passos 4 e 6
Por que: a regra "critério sem teste falha" passa a cobrir critérios compostos (CA-15.6, CA-15.9, CA-16.5, CA-06.9), em que um teste nomeado satisfaz o mapa sem exercitar todas as cláusulas. A lista de roteiros manuais de CA-G.13 não inclui a conferência com ClickUp e GitHub reais. Os fluxos críticos para "teste do teste" (537) não incluem os novos: modo restrito, token e edição em vários arquivos.
Proposta: o mapa passa a ser por cláusula (CA-15.6.a etc.), e o teste de cobertura falha se faltar cláusula. Incluir a conferência real de F-16 nos roteiros de CA-G.13. Acrescentar aos fluxos críticos: "código da pasta não executa sem confiança", "token não vaza", "edição em vários arquivos não corrompe". Em cada um, quebrar o código de propósito e ver o teste ficar vermelho.

HT-48 — importante — "Verificação adaptada" (527-538), CA-06.7 (240)
Por que: a equivalência proposta ao Eduardo não cita os estados novos que o rastreador e a verificação de acessibilidade precisam percorrer, nem a tradução de "erros HTTP que a tela trata" para o painel, que agora tem HTTP de verdade.
Proposta: acrescentar à proposta: "cada erro HTTP que a tela trata → os motivos de R-16.9, um teste cada"; "estados do roteiro" passam a incluir: três visões, painel em cada estado de R-16.9, lista de sugestões aberta, hover, "Problemas" vazia e cheia, diálogo de confiança, diálogo de token, diálogo de renomear, barra de status em cada estado de servidor. Capturas de tela em 800 e 1280 de cada um (passo 5).

--- Regras novas sem critério de aceite (resumo) ---

HT-49 — importante — lista consolidada
R-06.5: criar terminal em Editor muda para Terminal; Dividir não muda; visão por atalho; limites e teclado da divisória; persistência ao reabrir; ordem de encolhimento com painel. (HT-01, 04, 05, 06)
R-06.4: seletor e chip na barra de título; truncamento. (HT-10)
R-15.2: hover; ajuda de parâmetros; ir para tipo e implementação; Ctrl+clique; formatar; organizar importações; sugestão com importação automática; aba "Problemas". (HT-20)
R-15.3: Markdown, SCSS, JSX e TSX, JavaScript, esquema do `tsconfig.json`; detecção de Tailwind e ESLint; SQL sem servidor. (HT-17)
R-15.4: versão fixa (teste que compara versões instaladas com a lista fixada); nunca executável do projeto (HT-03); encerramento ao fechar projeto (HT-19, HT-22).
R-15.5: teto de memória; valores de espera; janela de contagem. (HT-18)
R-15.6: estados "parado" e "iniciando"; tooltip; anúncio a leitor de tela. Propor critério que percorre os 6 estados com servidor substituto.
R-15.7: cancelamento e tempo limite. (HT-21)
R-15.8: "Não confiar"; lembrar; mudar nas configurações. (HT-09)
R-15.9: TypeScript do projeto em confiável contra o do Mimic em restrito (critério: projeto com versão diferente da embutida, o estado ou tooltip mostra a versão em uso); aquisição de tipos desligada. (HT-23)
R-15.11: nenhum critério. (HT-25)
R-15.12: desfazer de correção rápida e de formatação; aviso só quando há arquivo sem aba (e o caso sem aviso). (HT-02, HT-16)
R-16.1: vínculo por branch; padrão. (HT-42)
R-16.2: largura; lembrar aberto ou fechado; "Vincular task" no chip. (HT-06, HT-44)
R-16.3: ordem dos comentários; "Abrir no ClickUp". (HT-39, HT-43)
R-16.4: "se existir"; "Abrir no GitHub". (HT-41, HT-43)
R-16.5: botão "Atualizar"; ciclo de 2 minutos; "atualizado há X". (HT-35, HT-38)
R-16.6: "Trocar token", "Remover token"; variável de ambiente e terminal; validação do token sem conexão (recusa ou guarda? definir). (HT-32)
R-16.7: sem login. (HT-40)
R-16.8: imagens, anexos e links. (HT-43)
R-16.9: "carregando", "tempo esgotado", "sem vínculo", PR não encontrada. (HT-35, HT-40)
R-16.10: três visões. (HT-44)

====================================================================
PARTE 3 — GAPS MENORES
====================================================================

HT-50 — menor — R-15.2: atalhos F12 e Shift+F12 com foco no terminal vão ao programa (coerente com R-05.14). Vale uma frase dizendo que os atalhos de F-15 só valem com foco no editor, e um caso em CA-06.5.

HT-51 — menor — R-15.6: "modo restrito" aparece como estado do servidor, mas é estado do projeto. Em modo restrito o servidor de TypeScript está "pronto". Separar: selo do projeto ("restrito") e estado do servidor. Evita teste ambíguo em CA-15.7.

HT-52 — menor — CA-16.6: 5 segundos para o chip, mas o identificador vem da branch (F-10 atualiza em 2 segundos, sem rede). Propor: chip em até 2 segundos; conteúdo do painel em até 5 segundos com o servidor de teste respondendo em menos de 100 ms.

HT-53 — menor — R-16.5: "atualizado há X" sem granularidade. Propor "agora", "há N min", "há N h", atualizado a cada minuto sem anunciar a leitor de tela a cada mudança.

HT-54 — menor — F-13 com F-15: a cópia de recuperação de uma aba cujo texto veio de renomeação ou correção rápida. Um caso em CA-13.1 ("texto alterado por F2 há mais de 5 segundos é recuperado") basta.

====================================================================
PARTE 4 — VERIFICABILIDADE POR CRITÉRIO NOVO OU ALTERADO
====================================================================

CA-05.4 (alterado): automático, ponta a ponta mais ponte de teste (texto do buffer). Falta: contagem de redimensionamentos e tamanho com o terminal oculto (HT-11).
CA-06.9: automático, ponta a ponta. Falta: definição de oculto, passo de teclado, limites, criar terminal, atalhos, persistência (HT-04, 05, 06).
CA-06.10: automático, ponta a ponta. Falta: texto por visão e sem aba; truncamento em 800 px (HT-10).
CA-06.2, CA-06.3, CA-06.5, CA-06.6, CA-06.7 (afetados): automáticos; precisam ser estendidos (HT-01, 06, 13, 48).
CA-05.8 (afetado): automático, grupo de desempenho. Métrica precisa ser redefinida por visão (HT-12).
CA-15.1: ponta a ponta com servidor real, grupo de desempenho. Falta: "pronto", percentil, quente ou frio, tamanho do projeto, máquina (HT-15).
CA-15.2: ponta a ponta com servidor real. Falta: origem do tempo, contagem exata, escopo de "Problemas", tempo para sumir (HT-15, HT-20).
CA-15.3: ponta a ponta com servidor real. Falta: alvo fora do projeto e em `node_modules` (HT-27).
CA-15.4: integração (bytes em disco) mais ponta a ponta (diálogo e Ctrl+Z). Falta: comportamento com salvamento desligado e todos os casos de falha (HT-02, HT-16, HT-30).
CA-15.5: ponta a ponta com servidor real. Depende da prova da fundação (o cliente não traz correções rápidas). Falta o caso com o salvamento ligado.
CA-15.6: ponta a ponta com servidores reais, um teste por linguagem. Falta: separar, tempos, linguagens ausentes, pré-requisito do PowerShell 7, confiança (HT-09, HT-17).
CA-15.7: ponta a ponta mais integração. Falta: controle positivo, demais vetores, tempo de espera antes de afirmar "não existe" (HT-03).
CA-15.8: unitário (máquina de estados, relógio falso), integração (substituto que cai) e um ponta a ponta real. Falta: valores e janela (HT-18).
CA-15.9: unitário e integração para ociosidade; grupo de desempenho para memória e digitação. Falta: separar, tempo injetável, teto, definição de "ocupado" (HT-19).
CA-15.10: integração e ponta a ponta com substituto. Totalmente automático. Estender o corpus (HT-31).
CA-15.11: ponta a ponta com servidores reais. Falta: sinal observável e enumeração de processos (HT-17).
CA-16.1: ponta a ponta com repositório de teste e `gh` substituto. Falta: formato do padrão (HT-42).
CA-16.2: ponta a ponta com servidor de teste. Risco de não provar o critério por fidelidade do substituto (HT-34).
CA-16.3: ponta a ponta com `gh` substituto. Mesmo risco; falta arquivo inexistente e caminho hostil (HT-41).
CA-16.4: ponta a ponta mais varredura de arquivos. Falta: forma de guarda, codificações na varredura, isolamento da credencial de teste (HT-32).
CA-16.5: integração (relógio falso) mais ponta a ponta. Falta: tempo limite, forma de "sem conexão", 5xx e malformado (HT-35).
CA-16.6: ponta a ponta. Falta: separar chip e conteúdo; corrida (HT-37, HT-52).
CA-16.7: integração e ponta a ponta com PATH simulado. Falta: sem login e demais saídas (HT-40).
CA-16.8: ponta a ponta. Falta: por branch, entrada inválida, desvincular (HT-42).
CA-16.9: ponta a ponta com intervalo injetado e programa de eco. Falta o mecanismo para disparar a atualização (HT-44).
CA-16.10: não é verificável de forma conclusiva. Servidor de isca, amostragem e teste estático dão evidência forte, não prova (HT-23). Declarar como tal.
CA-G.1 (alterado): parte (a) cobre só a interface; a parte dos servidores precisa do método de HT-23.
Manual ou lacuna declarada: conferência com ClickUp e GitHub reais (depende do token); qualidade percebida do IntelliSense no projeto real do Eduardo (a prova da fundação registra números, mas "caprichar", D-082, não tem critério; propor uma lista de 10 ações no projeto real com resultado esperado, executada pela sessão e registrada).

====================================================================
PARTE 5 — COMO ESTABILIZAR TESTES COM SERVIDORES DE LINGUAGEM REAIS
====================================================================

1. Três camadas, seguindo a D-053.
- Unitário (Vitest, relógio falso): supervisor de servidores (iniciar, reiniciar com espera, contagem, ociosidade, teto de memória), escolha de servidor por tipo de arquivo, regras de confiança, validação de edição em vários arquivos, fila do painel.
- Integração em Node: cliente e transporte contra um servidor de linguagem substituto roteirizável (processo Node falando o protocolo por entrada e saída padrão, com cenários: atrasar, nunca responder, cair no pedido N, devolver HTML na documentação, devolver edição em vários arquivos, inundar de diagnósticos, alocar memória, registrar ambiente e pedidos recebidos). É aqui que ficam CA-15.8, CA-15.9 (ocupado), CA-15.10, cancelamento, tempo limite e HT-02.
- Ponta a ponta com servidores reais: só o caminho feliz por linguagem e os critérios que dependem do servidor de verdade (CA-15.1 a 15.7, 15.11), num grupo próprio, em série.

2. Esperar por condição, nunca por tempo. A ponte de teste expõe, por projeto e linguagem: estado do servidor, versão do documento do último diagnóstico recebido e número de pedidos pendentes. O teste espera "estado pronto e diagnóstico da versão N" antes de afirmar presença ou ausência de erro. Afirmar ausência (canário, "o erro sumiu", "nenhum servidor iniciou") sempre depois de um sinal positivo de que o servidor já processou aquela versão. Sem isso o teste passa por ser rápido demais.

3. Tetos de espera folgados e números medidos à parte. No grupo funcional, teto de 60 segundos para a subida; no de desempenho, os números de CA-15.1 e 15.2 com percentil. A primeira subida depois do build (antivírus varrendo os executáveis) é registrada à parte, como a partida fria de CA-G.4.

4. Isolamento. Cada teste recebe cópia própria do projeto de teste em pasta temporária (renomear e formatar alteram arquivos) e pasta de dados própria. `node_modules` dos projetos de teste são pequenos e escritos à mão (pacotes com `.d.ts`), copiados, nunca ligados por junção (junção para fora cai em R-02.10 e muda o caminho real). Ao fim de cada teste, um verificador falha o teste se sobrou servidor vivo (PID e data de criação). Isso pega vazamento e dependência entre testes.

5. Afirmações robustas à versão. Versões dos servidores fixas (R-15.4). Afirmar "a lista contém o item X", não a lista inteira nem a ordem; em diagnóstico, o código e o intervalo (por exemplo o código do erro de tipo), não o texto da mensagem.

6. Sem repetição automática no portão. Na fundação, rodar o grupo de F-15 dez vezes seguidas e registrar a taxa de falha por teste. Teste que falhar uma vez em dez não entra como está. Rodar a suíte em ordem embaralhada ao menos uma vez por fatia.

7. Pré-requisitos não viram teste pulado. PowerShell 7 e `gh` (para o roteiro real) entram no script de checagem do ambiente do README. Se faltar, o portão falha com mensagem.

8. Projetos com ESLint e Tailwind precisam dos pacotes reais em `node_modules`. Decisão a registrar na fundação: instalação a partir de arquivo de trava fixo, sem scripts de instalação, com cópia local dos pacotes, feita uma vez pelo preparo do ambiente (RG-1 já aceita rede na instalação de dependências) e copiada por teste. Declarar o tamanho e o tempo de cópia.

9. PowerShell e Python. Medir a subida na fundação antes de fixar teto. Rodar esses dois por último no grupo e com cópia de projeto mínima. HIPÓTESE: o servidor do PowerShell carrega o perfil do usuário; rodar sem perfil, como CA-C.10.

10. Provas extras para a fundação (além das já listadas na linha 523): servidor substituto funcionando contra o cliente; ponte de teste com os três sinais do item 2; `gh` substituto e servidor de teste do ClickUp com registro de pedidos; forma de guarda do token (HT-32); quais processos o `gh` inicia (HT-46); se o servidor de YAML e o de JSON tentam rede (HT-23); se o servidor de Python executa interpretador da pasta (HT-03).

====================================================================
PARTE 6 — DADOS DE TESTE QUE A FUNDAÇÃO PRECISA CRIAR (por script, D-053)
====================================================================

Inteligência de linguagem
- ts-basico: `pedido.ts` (tipo com membros conhecidos), `uso.ts` (usa e importa), um uso sem importação, `tsconfig.json`, `node_modules` escrito à mão com um pacote tipado.
- ts-renomear: símbolo em arquivo aberto e em fechado. Variantes: fechado com CRLF e BOM; terceiro arquivo somente leitura no disco; arquivo preso por outro processo; referência em arquivo UTF-16 e em arquivo acima de 5 MiB; alvo dentro de `node_modules`; alvo por junção para fora.
- ts-sem-node-modules; ts-fora-do-tsconfig (arquivo excluído); ts-dois-tsconfig (opção `strict` diferente); ts-tsconfig-estende-fora; js-sem-tsconfig; ts7 (projeto que usa TypeScript 7); ts-versao-diferente (TypeScript do projeto diferente do embutido).
- ts-x e ts-y (mesmo nome de tipo, formas diferentes) e 5 projetos TypeScript para CA-15.9; ts-grande (por exemplo 2.000 arquivos gerados) para medir memória e "ocupado" real.
- Um por linguagem: `package.json` com valor inválido; `tsconfig.json` com opção inválida; CSS; SCSS; HTML; YAML com indentação errada; Markdown; Python com variável indefinida; `.ps1`; projeto com Tailwind; projeto com ESLint e uma regra violada; `.sql`; `.xyz`.
- Iscas de rede: YAML e JSON com esquema apontando para o servidor de teste; projeto JS que dispararia aquisição de tipos.
- projeto-armadilha (HT-03): canários em configuração do ESLint (formato antigo e novo), `tailwind.config.js`, extensão no `tsconfig`, `node_modules/typescript` falso, `.venv\Scripts\python.exe` falso, configuração de análise do PowerShell, `node.exe`, `gh.exe`, `gh.cmd` e `gh.bat` na raiz.
- Estados de aba: os arquivos de CA-03.14 em versão `.ts` (6 MB, UTF-16, byte inválido) para R-15.11.
- Servidor de linguagem substituto roteirizável (Parte 5, item 1).

Painel de contexto
- Servidor de teste do ClickUp com registro de pedidos (caminho, cabeçalhos, horário) e cenários: task-completa (todos os campos de R-16.3); task-minima (campos nulos e ausentes); task-enorme (500 comentários paginados, descrição de 1 MB, 200 subtarefas, 50 campos personalizados de tipos variados); task-maliciosa (corpus de CA-11.3 e CA-02.7 em todos os campos de texto); identificador personalizado; 401; 401 depois de N sucessos; 403; 404; 429 com prazo; 500; JSON inválido; conexão cortada; resposta retida até liberação; nunca responde.
- `gh` substituto (script Node chamado pelo módulo substituível, registrando argumentos, ambiente e diretório) com cenários: PR completa (todos os campos de R-16.4); sem PR; várias PRs; PR de fork; sem login; remoto fora do GitHub; saída que não é JSON; JSON sem campo; campo desconhecido (versão antiga); código de saída 1 com erro; travado; saída enorme; cores; arquivos alterados hostis (`..`, absoluto, de rede, nomes de CA-02.7, inexistente).
- Repositórios git (estendendo os de CA-10.1): branch `fix/86abc-reserva`; branch sem identificador; branch com dois identificadores; branches hostis (`fix/--web`, com `..`, com acento e emoji); HEAD destacado; sem remoto; pasta sem git.
- Token de teste com marcador reconhecível (como `SEGREDO-CANARIO` de CA-G.8) e armazenamento de credencial isolado para a suíte.

Infraestrutura
- Intervalos injetáveis pela ponte de teste: ociosidade de 10 minutos, ciclo de 2 minutos, esperas de reinício, prazo do 429, tempos limite. Com teste de que nada disso existe no build de uso diário.
- Estado de confiança por pasta gravado nos dados temporários dos testes (HT-09).
- Matriz de janela: 800, 1280 e 1920 x três visões x árvore x painel (HT-01).
- Programa de tela cheia de teste estendido para registrar cada tamanho recebido (HT-11).
- Verificador de processos órfãos por teste (servidores de linguagem e `gh`), reaproveitando o de CA-01.8.

====================================================================
PARTE 7 — CRITÉRIOS DA v2.2 INCOERENTES COM O LAYOUT NOVO (índice)
====================================================================

- Vocabulário, linha 10: "aba do painel inferior". (HT-13)
- R-06.5, ordem de encolhimento, e CA-06.6 em 800 px: aritmética impossível com Dividir e painel. (HT-01)
- CA-06.2: "as divisórias" e persistência, sem visão nem painel. (HT-06)
- CA-06.3: roteiro só de teclado sem visão nem painel. (HT-13)
- CA-06.5: não alcança os atalhos de F-15. (HT-13)
- CA-05.8: "primeiro quadro com árvore, abas e terminal do destino". (HT-12)
- R-03.13: barra de status sem definição na visão Terminal e sem os itens novos na ordem de sumiço. (HT-13)
- R-03.7 e faixas na aba: invisíveis na visão Terminal. (HT-08)
- R-06.9: foco ao fechar a última aba ou o último terminal em visão única. (HT-07)
- R-08.5: configurações abrem "na área do editor" estando em Terminal. (HT-07)
- R-05.1 contra R-06.8: "nenhum é criado sozinho" e Ctrl+' cria. (HT-05)
- R-06.4 contra CA-06.10: "arquivo ou terminal ativo" e "arquivo ativo em todas as visões". (HT-10)
- R-01.7 e R-01.8: lista do que é gravado não inclui visão, painel, padrão, vínculo e confiança. (HT-06)
- CA-01.1 e R-06.9: abrir projeto, com o diálogo de confiança no caminho. (HT-09)
- CA-05.6, CA-01.8 e R-14.4: órfãos e sequência de fechamento sem servidores de linguagem e `gh`. (HT-22)
- CA-05.12: ambiente do terminal com servidores usando o Node do Electron. (HT-24)
- CA-10.4 e CA-10.5: garantias do git com o `gh` rodando na pasta. (HT-46)
- CA-G.1: o filtro de rede não alcança processos filhos. (HT-23)
- CA-G.2, CA-G.3 e CA-G.9: canais, superfícies de texto externo e chaves de dados novas não listadas. (HT-06, 32, 41)
- CA-G.12: substituições de teste de F-16 no build de uso diário. (HT-33)
- CA-G.13 e "Verificação adaptada": critérios compostos, roteiros manuais e fluxos críticos novos. (HT-47, HT-48)
- F-07, fora de escopo (linha 266): "repositório e contexto nas configurações" contradiz o padrão de branch e a confiança, que entram nas configurações do projeto. (HT-42)
- F-06, "Decisões relacionadas" (linha 247): sem D-073 a D-076 nem D-080. (HT-13)

Riscos sobre decisões do Eduardo (não são achados)
- D-081 (tudo na v1): a superfície de teste dobra, e a suíte passa a depender de 10 servidores reais. O portão único por fatia pode ficar lento; convém medir a duração do grupo de F-15 na fundação e decidir se ele entra no comando de cada fatia ou só nas fatias que tocam o editor.
- D-074 (visão única) com o uso de agente no terminal: ver HT-08.

Arquivos relevantes
- C:\Users\hiper\Desktop\projetos\mimic\docs\produto\spec.md
- C:\Users\hiper\Desktop\projetos\mimic\docs\produto\decisoes.md
- C:\Users\hiper\.claude\skills\construir-produto\contrato-auditoria.md
- C:\Users\hiper\.claude\skills\construir-produto\verificacao-entrega.md