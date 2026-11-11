# Mimic — spec da v1

Estado: VERSÃO 3.4, de 2026-11-11. Incorpora as mudanças pedidas pelo Eduardo ao rever o mockup (D-073 a D-082) e o tratamento da caça de gaps sobre elas (`auditorias/2026-11-11-gaps-spec-v3.md`, D-085 a D-088). Não aprovada. As propostas da rodada 9 foram aceitas (D-089). Reconferida por dois agentes em 2026-11-11, com os ajustes nas versões 3.3 e 3.4 (D-091, D-092). Pendências: aprovação nominal da "Verificação adaptada"; aprovação da spec inteira.

Escopo: D-007 e D-019, com os acréscimos de D-059, D-067, D-068, D-070 e D-081 (inteligência de linguagem e painel de contexto). Usuário único (D-001), sem papéis. Windows 11, local (D-009). Stack: D-025 e D-044.

## Vocabulário e estados

- **Projeto**: um nome, uma cor e uma lista de pastas (na v1, uma pasta). **Projeto ativo**: o que está visível.
- **Aba**: um arquivo aberto no editor. **Terminal**: um shell aberto numa aba da visão Terminal.
- **Em execução** (terminal): o shell tem pelo menos um processo descendente vivo (D-047). Um agente aberto e parado conta (D-061).
- **Visão**: o que a área principal mostra: Editor, Terminal ou Dividir (os dois lado a lado) (D-074).
- **Regiões** da janela, nesta ordem de foco: barra de título (seletor de visão e chip), barra de projetos, árvore, abas do editor, editor, abas do terminal, terminal, painel de contexto, barra de status; regiões que a visão atual não mostra são puladas.

Estados da aba (um por vez, mais o modificador "suja"):
- **limpa**: igual ao disco. **suja**: tem alteração não gravada.
- **em conflito**: suja, e o arquivo mudou no disco. **apagada no disco**: o arquivo não existe mais (renomear por fora equivale a apagar).
- **falha ao salvar**: a última gravação falhou. **somente leitura**: arquivo grande ou de codificação não suportada. **não exibível**: binário.

Estados do projeto: verificando → disponível | indisponível. Estados do terminal: iniciando → vivo → encerrando → encerrado; ou falha ao iniciar.

Onde as mensagens aparecem (vale para toda a spec):
- **Faixa na aba**: estado persistente do arquivo (conflito, apagado, somente leitura, falha ao salvar). Some quando o estado some. Não é dispensável.
- **Aviso flutuante**: evento sem aba (falha ao abrir, acesso negado, dados reiniciados, link bloqueado, erro inesperado). Tem botão de fechar; erro não some sozinho; desfazer quando houver.
- **Diálogo**: só para decisão. Desenhado na interface, nunca nativo. Foco inicial na ação segura; Esc equivale a cancelar; devolve o foco à origem.
- `<motivo>` é sempre texto em pt-BR desta lista: acesso negado; arquivo não encontrado; arquivo em uso por outro programa; disco cheio; caminho longo demais; unidade indisponível; fora das pastas do projeto; tempo esgotado; erro inesperado (detalhe no log).

## F-01 — Projetos abertos

Regras:
- R-01.1 Vários projetos abertos numa única janela; exatamente um é o ativo. Garantido e testado até 5 projetos com 3 terminais cada; acima disso não há trava (D-065).
- R-01.2 Trocar o projeto ativo troca árvore, abas e terminais visíveis. Nada do projeto anterior é fechado: abas, texto, cursor, rolagem, histórico de desfazer, pastas abertas da árvore, modo do preview, região focada e terminais continuam como estavam. Ao trocar, as abas sujas do projeto que sai são gravadas se o salvamento automático estiver ligado (R-08.1).
- R-01.3 A mesma pasta não abre duas vezes: a comparação usa o caminho real resolvido (caixa, barra, `..`, nome curto, junção e unidade mapeada apontam para a mesma pasta). Abrir pasta já aberta ativa o projeto existente.
- R-01.4 Pastas recusadas (D-064): raiz de disco; pasta dentro de um projeto aberto ou que contenha um projeto aberto; a pasta de dados do Mimic. Pasta de rede ou removível abre com o aviso "Pasta em rede ou removível: a atualização automática pode falhar".
- R-01.5 Cada projeto tem um ícone com as iniciais do nome de exibição (os dois primeiros caracteres alfanuméricos, em maiúsculas; se houver só um, um; se não houver nenhum, os dois primeiros caracteres visíveis) sobre a cor do projeto. Dois projetos podem ficar com as mesmas iniciais e, acima de 8, com a mesma cor: distinguem-se pelo nome ao passar o mouse ou focar e pela posição (limitação aceita). Passar o mouse ou focar mostra nome, caminho e atalho.
- R-01.6 Cor: ao abrir, a menor chave da paleta (D-071) não usada entre os projetos abertos; com as 8 em uso, a menos usada e, em empate, a de menor chave.
- R-01.7 São gravados a cada mudança: a lista de projetos, a ordem, o projeto ativo, nome de exibição e cor. Ao reabrir o Mimic, volta o último ativo ou, se indisponível, o primeiro disponível. Abas e terminais não voltam (D-007), salvo a recuperação de F-13. Também são gravados, por projeto: visão, árvore visível por visão, painel de contexto aberto e largura, posição da divisória de Dividir, confiança e vínculos de task por branch. Fechar o projeto mantém esses dados, como nome e cor; "Remover da lista" esquece a confiança.
- R-01.8 Fechar um projeto encerra os terminais dele, fecha as abas e tira o projeto da barra. Nome e cor ficam guardados por pasta e voltam se a mesma pasta for aberta de novo (D-064). Passa pela regra de fechamento de F-14.
- R-01.9 Projeto que não é o ativo e tem terminal em execução mostra um indicador no ícone, com forma própria (triângulo) e texto alternativo "terminal em execução". O indicador aparece e some em até 2 segundos da mudança.
- R-01.10 Ao abrir o Mimic, cada projeto é verificado de forma independente, com limite de 2 segundos; enquanto isso aparece como "verificando". Um projeto lento ou indisponível não atrasa os outros.
- R-01.11 Projeto indisponível (pasta não encontrada, virou arquivo, sem acesso, tempo esgotado) tem selo de alerta com forma própria no ícone, pode ser ativado, e a área principal mostra "A pasta <caminho> não está disponível: <motivo>" com "Tentar de novo", "Localizar pasta" (escolhe o novo caminho e preserva nome e cor) e "Remover da lista". Nunca é removido sozinho.
- R-01.12 Se a pasta fica inacessível com o projeto aberto (unidade removida, permissão retirada; ou apagada ou renomeada, o que o Windows só permite quando nenhum terminal do projeto está vivo), o projeto passa a indisponível na hora; as abas mantêm o texto (estado "apagada no disco") e os terminais seguem até encerrar.
- R-01.13 A barra de projetos rola quando não cabem todos; "Abrir projeto" e "Configurações" ficam fixos no pé.

Sem projeto aberto (tela inicial): ícone do Mimic, a frase "Abra uma pasta para começar", o botão "Abrir projeto" com o atalho Ctrl+O, e a barra de projetos só com os botões do pé. Árvore, editor, terminal e barra de status ficam ocultos. Cancelar o seletor de pasta não muda nada.

Erros:
- Pasta recusada (R-01.4) → aviso "Não é possível abrir <caminho> como projeto: <motivo>" (motivos: é a raiz de um disco; está dentro do projeto X; contém o projeto X; é a pasta de dados do Mimic).
- Sem permissão de leitura ao abrir → aviso "Não foi possível ler <caminho>: acesso negado".
- Dados gravados ilegíveis → D-049: tenta a última cópia boa; campo inválido volta ao padrão; só se nada for recuperável a lista reinicia, com cópia do arquivo guardada e o aviso "A lista de projetos não pôde ser lida e foi reiniciada" (ou "As configurações não puderam ser lidas e voltaram ao padrão").
- Falha ao gravar os dados → o estado vale em memória; aviso único "Não foi possível gravar os dados do Mimic: <motivo>"; nova tentativa na próxima alteração e ao fechar.

Critérios de aceite:
- CA-01.1 Dado nenhum projeto, quando escolho uma pasta em "Abrir projeto", então ela aparece na barra, vira o ativo e a árvore mostra o conteúdo.
- CA-01.2 Com o salvamento automático desligado, dados X com uma aba suja e um terminal imprimindo, quando ativo Y por 10 segundos e volto a X, então texto, cursor, rolagem e histórico de desfazer estão intactos e a saída do terminal contém as linhas do intervalo, sem lacuna.
- CA-01.3 Dado X aberto, quando tento abrir a mesma pasta por caixa diferente, com `..` no caminho, por uma junção e pelo nome curto, então nenhum projeto novo é criado e X fica ativo.
- CA-01.4 Dados três projetos, o segundo ativo, quando fecho e reabro o Mimic, então voltam os três na mesma ordem, com as mesmas cores e nomes, o segundo ativo, sem abas e sem terminais.
- CA-01.5 Dado um projeto cuja pasta foi apagada com o Mimic fechado, ao reabrir ele aparece indisponível com a mensagem e as três ações, e os outros funcionam; com um projeto gravado em caminho de rede inalcançável, o Mimic fica utilizável (CA-G.4) dentro do tempo.
- CA-01.6 Dado um projeto indisponível porque a pasta foi movida, quando uso "Localizar pasta" e escolho o novo caminho, então o projeto volta a disponível com o mesmo nome e a mesma cor.
- CA-01.7 Dado um projeto em segundo plano com um programa que dorme 5 segundos no terminal, então o indicador aparece em até 2 segundos e some em até 2 segundos depois do fim; com o prompt parado, não aparece.
- CA-01.8 Dado um projeto com um servidor iniciado por `npm` (npm → cmd → node), quando fecho o projeto e confirmo, então em até 3 segundos nenhum descendente do shell existe (conferido por PID e data de criação) e a porta está livre.
- CA-01.9 Quando tento abrir `C:\`, uma subpasta de um projeto aberto e a pasta-mãe de um projeto aberto, então cada uma é recusada com a mensagem e o motivo.
- CA-01.10 Dado um projeto com nome "Loja" e cor Menta, quando o fecho e abro a mesma pasta de novo, então ele volta com "Loja" e Menta.
- CA-01.11 Dado um projeto aberto com duas abas e sem terminal, quando a pasta é renomeada por fora, então o projeto fica indisponível e as abas mantêm o texto; dado um projeto com um terminal vivo, quando a leitura da pasta é negada por fora, então o projeto fica indisponível, as abas mantêm o texto e o terminal continua vivo.
- CA-01.12 Dados 9 projetos abertos, então a nona cor repete a menos usada e a barra rola mantendo "Abrir projeto" visível.

Fora de escopo: várias janelas; interface para várias pastas num projeto (entrega 3; o projeto já é gravado como lista de pastas, D-023); reordenar à mão; lista de projetos recentes; projetos aninhados.

Decisões relacionadas: D-007, D-014, D-023, D-047, D-049, D-050, D-052, D-064, D-065, D-071.

## F-02 — Árvore de arquivos e ícones

Regras:
- R-02.1 Mostra pastas e arquivos do projeto ativo, pastas antes, em ordem alfabética sem diferenciar maiúsculas e acentos, com números em ordem natural (`arquivo2` antes de `arquivo10`). Ocultos e ignorados pelo git aparecem. Não aparecem: `.git` (pasta ou arquivo, em qualquer nível) e os temporários de gravação do próprio Mimic (D-048).
- R-02.2 O conteúdo de uma pasta só é lido quando ela é aberta. A leitura é assíncrona; passando de 200 ms aparece um indicador na linha da pasta.
- R-02.3 Clicar num arquivo (ou Enter) abre uma aba ou ativa a aba já aberta, e leva o foco ao editor.
- R-02.4 Mudanças feitas fora do Mimic aparecem em até 2 segundos, contados do fim da operação em disco, sem mover a rolagem nem o foco. Se o observador falhar: aviso "A árvore pode estar desatualizada" com "Atualizar"; "Atualizar" também existe no menu da árvore.
- R-02.5 Pastas abertas e rolagem são mantidas ao trocar de projeto.
- R-02.6 Ativar uma aba destaca o arquivo na árvore, abrindo as pastas-mãe e rolando até ele.
- R-02.7 Ícone por tipo de arquivo, na árvore e na aba. Precedência: nome conhecido antes de extensão. Tipos (identificador fixo: nomes ou extensões): react (`.jsx`, símbolo azul-claro), react-ts (`.tsx`, azul-escuro), typescript (`.ts`, `.mts`, `.cts`), javascript (`.js`, `.mjs`, `.cjs`), json (`.json`, `.jsonc`), html (`.html`, `.htm`), css (`.css`, `.scss`), markdown (`.md`, `.markdown`), sql, yaml (`.yml`, `.yaml`), python (`.py`), shell (`.sh`, `.bash`), powershell (`.ps1`, `.psm1`), npm (`package.json`, `package-lock.json`), vite (`vite.config.*`), tsconfig (`tsconfig*.json`), git (`.gitignore`, `.gitattributes`), env (`.env`, `.env.*`), docker (`Dockerfile`, `docker-compose.*`), leia-me (`README.md`), imagem (`.png`, `.jpg`, `.jpeg`, `.gif`, `.webp`, `.svg`), genérico (todo o resto). Pastas: fechada e aberta.
- R-02.8 Os ícones vêm das famílias Symbols e Material, copiados para o repositório em versão fixa, com licença conferida, verificados no build (sem script, evento ou referência externa) e exibidos como imagem (D-051).
- R-02.9 Linha longa usa reticências e mostra o nome completo ao passar o mouse ou focar. Pasta vazia mostra "Pasta vazia". Pasta sem permissão mostra "Acesso negado", reavaliado ao fechar e abrir.
- R-02.10 Link ou junção aparece com uma marca de link. Alvo dentro do projeto é seguido, e a aba é a do arquivo real. Alvo fora não é seguido: pasta mostra "Fora do projeto"; arquivo dá o aviso "Não foi possível abrir <arquivo>: fora das pastas do projeto".
- R-02.11 Menu de contexto de arquivo e pasta: "Copiar caminho", "Copiar caminho relativo" (D-068), "Mostrar no Explorer"; no espaço vazio: "Atualizar".
- R-02.12 Todo nome vindo do disco é exibido como texto; caracteres de controle e de inversão de direção aparecem como marcador visível.
- R-02.13 A árvore pode ser escondida e mostrada (D-067): Ctrl+Shift+B. Largura ajustável de 160 a 480 px.
- R-02.14 Teclado: setas navegam, direita e esquerda abrem e fecham pasta, Enter abre, Home e End, tecla de menu abre o menu de contexto.

Critérios de aceite:
- CA-02.1 Dado um projeto com pastas e arquivos de caixa mista e acentos, então a raiz aparece ordenada, pastas primeiro, e `.git` não aparece (como pasta e, num worktree, como arquivo).
- CA-02.2 Dada uma pasta fechada, clicar mostra o conteúdo e o ícone de pasta aberta; clicar de novo esconde e volta o de fechada.
- CA-02.3 Quando crio, apago e renomeio um arquivo pelo terminal numa pasta aberta na árvore, então a árvore reflete em até 2 segundos, sem mover rolagem nem foco.
- CA-02.4 Dada uma pasta com 20.000 filhos diretos, quando a abro, então a primeira tela aparece em até 1 segundo, nenhuma tarefa da interface passa de 100 ms durante abertura e rolagem, e um clique responde em até 100 ms no percentil 95.
- CA-02.5 Durante a criação e remoção de 20.000 arquivos numa pasta do projeto (gerador de rajada), a digitação no editor mantém atraso de até 50 ms no percentil 95, e ao fim a árvore está correta.
- CA-02.6 Dados `App.jsx`, `App.tsx`, `server.ts`, `main.js`, `package.json`, `vite.config.ts`, `README.md` e `notas.xyz`, então cada um mostra o ícone do seu tipo na árvore e na aba, e `notas.xyz` o genérico.
- CA-02.7 Dado o projeto "hostil" de teste (nomes com espaço, acento, `#`, `%`, `&`, `[ ]`, aspas, emoji, texto parecido com HTML e caractere de inversão de direção), então todos aparecem como texto, com o marcador no caractere de inversão, e abrem e salvam normalmente.
- CA-02.8 Dadas uma junção para dentro do projeto, uma para fora e uma em ciclo, então a de dentro abre o arquivo real numa aba só, a de fora mostra "Fora do projeto", e com a em ciclo aberta a árvore responde a um clique em até 100 ms.
- CA-02.9 Quando escolho "Copiar caminho relativo" num arquivo, então a área de transferência contém o caminho relativo à pasta do projeto.
- CA-02.10 Com o observador substituído por um que falha, então aparece o aviso com "Atualizar", e "Atualizar" corrige a árvore.
- CA-02.11 Quando ativo uma aba cujo arquivo está em pasta fechada, então as pastas-mãe abrem e a linha fica visível e destacada.
- CA-02.12 Um arquivo em caminho de 300 caracteres abre e salva, ou mostra o erro "caminho longo demais" sem derrubar a árvore.

Fora de escopo: criar, renomear, mover e excluir pela árvore; arrastar; filtro na árvore; ícone por nome de pasta; marcas de git; visualizador de imagem.

Decisões relacionadas: D-017, D-050, D-051, D-052, D-062, D-067, D-068.

## F-03 — Editor e abas

Regras:
- R-03.1 Cada projeto tem as próprias abas. O mesmo arquivo real abre em uma aba só.
- R-03.2 Realce de sintaxe por extensão, com cores fixas em todos os projetos (D-063), no mínimo para: TypeScript, JavaScript, TSX/JSX, JSON, HTML, CSS, Markdown, SQL, YAML, Python, shell e PowerShell. Outras extensões abrem como "Texto simples".
- R-03.3 Edição (D-071): indentação detectada pelo arquivo (tabulação ou N espaços), padrão de 2 espaços; indentação automática; fechamento de pares; comentar linha (Ctrl+/); ir para linha (Ctrl+G); sem quebra visual de linha, exceto em Markdown; numeração de linha; desfazer e refazer por aba (Ctrl+Z, Ctrl+Y), mantidos ao trocar de aba e de projeto; menu de contexto com recortar, copiar, colar e selecionar tudo; caracteres de controle, de largura zero e de inversão de direção com marcador visível.
- R-03.4 Tamanho da fonte do editor e do terminal: de 10 a 24, padrão 13; Ctrl+= aumenta, Ctrl+- diminui, Ctrl+0 volta ao padrão; gravado (D-068).
- R-03.5 Abrir: o tamanho em disco é conferido primeiro: acima de 50 MiB o arquivo não abre, com o aviso "Arquivo grande demais para abrir" e a ação "Mostrar no Explorer"; acima de 5 MiB abre somente leitura (abaixo). Leitura em UTF-8 estrito. BOM é guardado como atributo da aba. Ordem de decisão: marca de UTF-16 ou UTF-32 → somente leitura "Codificação não suportada: aberto somente para leitura"; byte nulo nos primeiros 8 KB → não exibível "Arquivo binário: não é possível exibir", com a ação "Mostrar no Explorer"; byte inválido em UTF-8 → a mesma faixa de codificação; acima de 5 MiB em disco → somente leitura "Arquivo grande: aberto somente para leitura". Digitar em aba somente leitura não altera o texto e destaca a faixa.
  Linha única acima de 1 MiB → somente leitura "Arquivo com linha muito longa: aberto somente para leitura". Estas regras são reaplicadas quando uma aba aberta é recarregada (R-03.8) ou o arquivo reaparece (R-03.9): a aba pode passar a somente leitura ou a não exibível, com a faixa.
- R-03.6 Salvar (Ctrl+S grava a aba ativa) segue a D-048: confere o disco no momento de gravar; substituição atômica; preserva codificação, BOM, atributos e o fim de linha de cada linha não editada (linhas novas usam o fim de linha dominante; arquivo sem quebra usa LF); nunca altera quebra final nem espaços; uma gravação por vez por arquivo; o marcador de não salvo só some se o que foi gravado é o texto atual.
- R-03.7 Aba suja mostra o marcador de não salvo (ponto) e o rótulo acessível "<arquivo>, não salvo". A barra de status mostra "N arquivos não salvos" do projeto ativo (oculto em zero). Aba em conflito, apagada ou com falha mostra a marca mesmo inativa, e o ícone do projeto ganha o selo de alerta.
- R-03.8 Alteração externa (D-056): aba limpa recarrega sozinha em até 2 segundos, com o cursor na mesma linha e coluna se ainda existirem (senão no fim do arquivo) e a mesma primeira linha visível, e a recarga vira um passo do histórico de desfazer; desfazê-la deixa a aba suja e sem salvamento automático até Ctrl+S, com a faixa "Você desfez uma alteração feita fora do Mimic". Aba suja entra em conflito: faixa "Este arquivo mudou no disco" com "Recarregar do disco" e "Manter minha versão"; o salvamento automático para na aba; nenhuma das ações grava; "Manter minha versão" mantém a aba em conflito, suja e sem salvamento automático, e troca a faixa por "Você manteve a sua versão. Ctrl+S sobrescreve o arquivo do disco", ainda com "Recarregar do disco"; Ctrl+S então abre o diálogo "O arquivo mudou no disco. Sobrescrever com a sua versão?" (Sobrescrever / Cancelar); "Recarregar do disco" entra no histórico de desfazer; nova alteração externa reabre a faixa. Mudança só de data, com conteúdo igual, não gera nada. A gravação do próprio Mimic nunca gera recarga nem conflito.
- R-03.9 Arquivo apagado no disco (D-057): a aba mantém o texto, o nome fica riscado e aparece a faixa "Este arquivo foi apagado no disco" com "Salvar para recriar" e "Fechar aba". O salvamento automático nunca recria; Ctrl+S pergunta "Este arquivo foi apagado no disco. Recriar?" e recria também as pastas-mãe que faltarem, dentro do projeto. Se o arquivo reaparece, a aba volta ao normal aplicando R-03.8. A exclusão só é declarada depois de 300 ms, para absorver gravações por renomeação de outros programas.
- R-03.10 Falha ao salvar: bloqueio passageiro tem até 3 tentativas em cerca de 1 segundo; persistindo, a aba fica em "falha ao salvar" com a faixa "Não foi possível salvar <arquivo>: <motivo>" e "Tentar de novo"; o texto fica na aba; nova tentativa só em Ctrl+S, "Tentar de novo" ou na próxima edição (com salvamento automático), sem empilhar avisos.
- R-03.11 Abas: botão de fechar (no lugar do marcador ao passar o mouse), clique do meio e Ctrl+W fecham; Ctrl+W sem aba não faz nada. Muitas abas rolam na horizontal com a ativa sempre visível; nome longo usa reticências e mostra o caminho ao passar o mouse; nomes iguais ganham a pasta como sufixo. Ctrl+Tab e Ctrl+Shift+Tab seguem a ordem visual. Ao fechar, a vizinha da direita fica ativa. Menu da aba: "Fechar", "Fechar outras", "Fechar todas", "Copiar caminho", "Copiar caminho relativo".
- R-03.12 Sem aba aberta, a área do editor mostra uma orientação curta com os atalhos principais (Ctrl+P, Ctrl+O, Ctrl+Shift+').
- R-03.13 Barra de status. À esquerda: branch (F-10) e "N arquivos não salvos". À direita, com aba ativa: "Lin X, Col Y" (a coluna conta caracteres visíveis; tabulação e emoji contam 1), indentação, fim de linha (LF, CRLF ou "misto"), codificação (UTF-8 ou UTF-8 com BOM), linguagem, e "Somente leitura" quando for o caso. Com inteligência de linguagem, a esquerda mostra também "N erros, M avisos" (R-15.16) e a direita o estado do servidor quando não é "pronto". Na visão Terminal, a direita mostra o terminal ativo e o estado dele; em Dividir, segue o lado com foco. Em janela estreita, somem nesta ordem: codificação, fim de linha, indentação, linha e coluna, nome da linguagem; depois a branch encolhe até 12 caracteres. Nunca somem: erros e avisos, arquivos não salvos, estado do servidor fora de "pronto", "Somente leitura" e "modo restrito". Itens sem ação não têm aparência de clicável.

Erros: falha ao abrir → aviso "Não foi possível abrir <arquivo>: <motivo>", sem aba vazia.

Critérios de aceite (salvo indicação, com o salvamento automático desligado):
- CA-03.1 Dado um `.ts`, abrir pela árvore mostra realce; abrir de novo não cria aba nova.
- CA-03.2 Quando digito, o marcador aparece e a barra de status mostra "1 arquivo não salvo"; Ctrl+S grava no disco e o marcador some.
- CA-03.3 Para cada arquivo de teste (LF e CRLF, com e sem BOM, com e sem quebra final, e fins de linha mistos), editar uma linha e salvar altera só os bytes dessa linha; abrir e salvar sem editar não altera o hash do arquivo.
- CA-03.4 Fechar uma aba suja abre a forma curta do diálogo de fechamento (R-14.6), com "Salvar", "Não salvar" e "Cancelar": "Cancelar" mantém a aba e o texto, "Não salvar" fecha sem gravar, "Salvar" grava e fecha.
- CA-03.5 Aba limpa: quando outro programa altera o arquivo, o conteúdo novo aparece em até 2 segundos; Ctrl+Z devolve o texto anterior, a aba fica suja com a faixa e nada é gravado sozinho.
- CA-03.6 Aba suja: quando outro programa altera o arquivo, aparece a faixa de conflito e meu texto continua; Ctrl+S abre o diálogo e "Cancelar" deixa o disco com o conteúdo externo; "Recarregar do disco" mostra o conteúdo externo e Ctrl+Z devolve meu texto.
- CA-03.7 Com o observador desligado por injeção, altero o disco e peço a gravação de uma aba suja: o disco fica com o conteúdo externo e a aba entra em conflito.
- CA-03.8 Salvar 50 vezes seguidas não gera recarga, conflito, perda de cursor nem de histórico de desfazer, e um observador externo conta uma gravação por salvamento.
- CA-03.9 Com falha injetada em cada ponto da gravação, o arquivo fica byte a byte igual ao anterior ou ao novo, não sobra temporário, e nenhum temporário aparece na árvore.
- CA-03.10 Digitando sem parar durante uma gravação lenta, nenhum caractere se perde e a aba continua suja ao fim.
- CA-03.11 Aba aberta cujo arquivo é apagado: nome riscado e faixa; Ctrl+S, confirmado, recria o arquivo com o texto.
- CA-03.12 Arquivo somente leitura no disco: salvar mostra a faixa de falha com o motivo "acesso negado", a aba continua suja com o texto, e o atributo do arquivo não mudou.
- CA-03.13 Arquivo preso por outro processo por 300 ms: salvar conclui sem mensagem de erro; preso em definitivo: faixa com "arquivo em uso por outro programa".
- CA-03.14 Arquivos de teste: 5 MiB exatos abre editável; 5 MiB + 1 byte e 6 MB abrem somente leitura com a faixa, do clique ao primeiro quadro com conteúdo em até 3 segundos, sem tarefa da interface acima de 200 ms; PNG e binário sem extensão mostram a mensagem de binário; ISO-8859-1, UTF-16 com BOM e UTF-8 com um byte inválido depois de 1 MB abrem somente leitura com a faixa de codificação; arquivo vazio abre editável.
- CA-03.15 Arquivo de 4 MB em linha única abre somente leitura com a faixa de linha muito longa, em até 3 segundos, sem tarefa da interface acima de 200 ms.
- CA-03.16 Em YAML indentado com 4 espaços, Tab insere 4 espaços; em arquivo com tabulação, insere tabulação.
- CA-03.17 Com edições numa aba, trocar de projeto, voltar e pressionar Ctrl+Z desfaz a última edição.
- CA-03.18 Arquivo com U+202E e U+200B mostra os marcadores.
- CA-03.19 Com 30 abas, a ativa fica visível, as demais rolam, e dois `index.ts` de pastas diferentes mostram a pasta no nome.
- CA-03.20 Ctrl+= aumenta a fonte do editor e do terminal; fechar e reabrir o Mimic mantém o tamanho.

Fora de escopo: dividir o editor em dois editores, reordenar abas, "Salvar como", criar arquivo novo, minimapa, restaurar abas ao reabrir (salvo F-13), ver diferença no conflito, arquivos fora de UTF-8 editáveis.

Decisões relacionadas: D-012, D-015, D-048, D-056, D-057, D-063, D-068, D-071.

## F-04 — Localizar no arquivo

Regras:
- R-04.1 Ctrl+F abre a barra no canto superior direito do editor, por aba, com o texto selecionado (de uma linha só) preenchido; com a barra aberta, Ctrl+F seleciona o campo. Esc fecha, tira os destaques e devolve o foco ao editor na ocorrência atual.
- R-04.2 A barra tem os botões "Anterior", "Próxima" e "Fechar", com tooltip e atalho. Enter ou F3 vai à próxima; Shift+Enter ou Shift+F3, à anterior; dá a volta.
- R-04.3 Mostra "n de total" ou "Nenhum resultado"; consulta vazia não mostra contador; acima de 999 mostra "999+". O contador é anunciado a leitor de tela.
- R-04.4 "Diferenciar maiúsculas" é um botão de alternância (Alt+C), desligado por padrão.
- R-04.5 A ocorrência atual tem fundo cheio e as demais, contorno. A primeira ocorrência atual é a seguinte à posição do cursor. A busca é literal: acento diferencia.
- R-04.6 Funciona em aba somente leitura. Sem aba, em aba não exibível e no preview de Markdown, Ctrl+F não faz nada.

Critérios de aceite:
- CA-04.1 Com 3 ocorrências de "pedido", Ctrl+F e "pedido" mostram "1 de 3" e as três destacadas; Enter leva a "2 de 3"; na terceira, Enter volta a "1 de 3"; Shift+Enter volta a "3 de 3".
- CA-04.2 Termo inexistente mostra "Nenhum resultado" e o cursor não se move.
- CA-04.3 Com "Pedido" e "pedido", a alternância ligada e a busca "Pedido" contam uma ocorrência.
- CA-04.4 Esc fecha a barra, os destaques somem e o foco volta ao editor.
- CA-04.5 Com uma palavra selecionada, Ctrl+F abre com ela no campo.

Fora de escopo: substituir; expressão regular; busca no conteúdo do projeto.

## F-05 — Terminal

Regras:
- R-05.1 Cada projeto tem os próprios terminais, em abas na visão Terminal, criados com Ctrl+Shift+' ou pelo botão "+". Nenhum é criado sozinho (Ctrl+' sem terminal conta como pedido do usuário); sem terminal, a visão Terminal mostra "Novo terminal (Ctrl+Shift+')" (D-065). Terminal novo abre na pasta do projeto e recebe o foco.
- R-05.2 Shell: PowerShell 7 quando encontrado no PATH e executável (inclusive o da Microsoft Store), senão Windows PowerShell; iniciado por caminho absoluto resolvido fora das pastas de projeto. O perfil do usuário é carregado. Ambiente: o do Mimic no momento em que abriu, sem as variáveis do Electron, do Node e do modo de desenvolvimento (D-051); mudar o PATH do Windows exige reabrir o Mimic.
- R-05.3 Terminais continuam rodando com o projeto em segundo plano, a janela minimizada ou sem foco, a tela bloqueada, e por um dia de trabalho; a saída do período está lá ao voltar. Depois de suspender e retomar o Windows, os terminais continuam vivos; o que não sobreviver fica "encerrado" com a saída preservada.
- R-05.4 Programas de tela cheia desenham corretamente depois de trocar de aba, de projeto, de visão e de redimensionar a janela ou a divisória.
- R-05.5 O terminal acompanha o tamanho da área que ocupa. Na visão Dividir, a divisória é ajustável e deixa no mínimo 320 px para cada lado.
- R-05.6 Copiar e colar: Ctrl+C com seleção copia e limpa a seleção, sem seleção interrompe; Ctrl+Shift+C copia; Ctrl+V e Ctrl+Shift+V colam texto; botão direito cola (ou copia, se houver seleção); Shift+arrastar seleciona mesmo com o programa capturando o mouse. Colagem delimitada ligada; caracteres de controle são removidos, exceto tabulação e quebra; texto de várias linhas colado num programa sem colagem delimitada pede confirmação mostrando o texto.
- R-05.7 Links `http` e `https` na saída abrem no navegador padrão com Ctrl+clique, com o destino real visível ao passar o mouse; qualquer outro esquema é bloqueado com o aviso "Link bloqueado: <esquema>".
- R-05.8 Sequências de escape (D-051): acesso à área de transferência desligado; título do programa aparece na aba como texto puro truncado; campainha e sequências de status dos agentes não são descartadas (D-055).
- R-05.9 Nome da aba: o título definido pelo programa; sem título, "pwsh N" com o menor número livre. Aba com terminal em execução mostra o indicador (triângulo).
- R-05.10 Fechar uma aba de terminal (botão, clique do meio ou Ctrl+Shift+W) encerra o shell e toda a árvore de processos em até 3 segundos (D-046). Com o terminal em execução, o diálogo pergunta "Há um programa em execução neste terminal. Encerrar?".
- R-05.11 Shell que termina sozinho: a aba fica "encerrado", com a saída preservada, o código de saída e a linha "Processo encerrado. Feche a aba ou abra um novo terminal"; digitar nela não faz nada; ação "Reiniciar".
- R-05.12 Fechar o Mimic encerra todos os terminais e suas árvores de processos, também quando o Mimic é encerrado à força (D-046).
- R-05.13 Rolagem de 10 mil linhas por terminal. Paleta das 16 cores do terminal própria, com contraste mínimo de 4,5:1 sobre o fundo.
- R-05.14 Atalhos com o foco no terminal (D-060): o Mimic captura só Ctrl+', Ctrl+Shift+', Ctrl+Shift+W, Ctrl+Shift+C, Ctrl+Shift+V, Ctrl+V, Ctrl+C com seleção, Ctrl+PageUp e Ctrl+PageDown (aba de terminal anterior e próxima), Ctrl+1 a Ctrl+9, Ctrl+vírgula, Ctrl+Shift+E, Ctrl+Shift+B, Ctrl+Shift+J, Ctrl+Shift+K, F6 e Shift+F6. Todo o resto vai para o programa, inclusive Ctrl+O, Ctrl+P, Ctrl+S, Ctrl+W, Ctrl+F, Ctrl+Tab, Shift+Tab, Alt+V, Ctrl+R, Ctrl+G, Esc, Ctrl+=, Ctrl+- e Ctrl+0 (o tamanho da fonte muda nas configurações ou com o foco fora do terminal). Shift+Enter envia nova linha ao programa.
- R-05.15 Criar terminal recebe só o projeto; shell, argumentos, pasta e ambiente são definidos fora da interface (D-051).

Erros:
- Shell não inicia → a aba mostra "Não foi possível iniciar o PowerShell: <motivo>" e "Tentar de novo".
- Queda do processo de terminais → todas as abas de terminal passam a "encerrado" com a saída preservada e a linha "Os terminais foram encerrados por uma falha interna"; os processos filhos são encerrados; terminal novo funciona em seguida. A janela, as abas do editor e o texto não são afetados.

Critérios de aceite:
- CA-05.1 Terminal novo mostra o prompt na pasta do projeto, inclusive em pasta com espaço, acento e `[ ]` no nome, e reporta PowerShell 7.x.
- CA-05.2 Com um terminal imprimindo uma linha numerada por segundo em X, 10 segundos em Y e de volta: as linhas do intervalo estão na saída, sem lacuna.
- CA-05.3 Com o Mimic minimizado por 30 minutos, o terminal continua vivo com a saída do período (grupo de longa duração, rodado na verificação de entrega). Tela bloqueada por 10 minutos: roteiro manual.
- CA-05.4 Com o programa de teste de tela cheia aberto, depois de trocar de aba, de projeto, redimensionar a janela, passar pelas três visões e mover a divisória, o conteúdo do buffer é igual ao que o programa desenhou para o tamanho atual.
- CA-05.5 Com um servidor iniciado por `npm` num terminal, fechar a aba e confirmar: em até 3 segundos nenhum descendente existe e a porta está livre.
- CA-05.6 Com programas em execução em dois projetos, fechar o Mimic e confirmar, e em outro teste encerrar o processo principal à força: em até 3 segundos nenhum descendente dos shells existe.
- CA-05.7 `exit` deixa a aba "encerrado" com a saída e o código; digitar não gera erro; "Reiniciar" abre um shell novo na mesma aba.
- CA-05.8 Com 5 projetos e 3 terminais cada, todos a 100 linhas por segundo por 60 segundos: troca de projeto (da tecla ao primeiro quadro com a árvore e a visão do projeto de destino desenhadas; medido nas três visões) em até 200 ms no percentil 95 de 20 trocas; digitação no editor em até 50 ms no percentil 95; memória total dos processos do Mimic dentro do teto medido e registrado na fundação; ao fim, fechar o Mimic não deixa processo órfão.
- CA-05.9 Texto selecionado na saída, com acentos, copiado e colado no prompt é idêntico; Ctrl+C sem seleção interrompe um programa em execução.
- CA-05.10 Um comando que imprime acentos e emoji em UTF-8 mostra os dois corretamente; digitar "ação", "é" e "ç" (tecla morta e cedilha) no prompt, no editor e na barra de localizar produz o texto certo.
- CA-05.11 Com o Mimic aberto pelo atalho de uso diário, num projeto com o Kaiser: `claude --version` responde; ao iniciar o Claude Code, o gancho de início do Kaiser roda e `KAISER_HOME` resolve dentro da sessão; Shift+Enter quebra linha sem enviar, Shift+Tab alterna o modo, Ctrl+O abre o transcript, Ctrl+R e Esc funcionam, e a tela do Claude Code continua íntegra depois de trocar de projeto e voltar.
- CA-05.12 Num terminal novo, `Get-ChildItem Env:` não mostra `ELECTRON_RUN_AS_NODE`, `NODE_OPTIONS` nem variáveis do modo de desenvolvimento, e o PATH do usuário está presente.
- CA-05.13 Um arquivo com sequência de escrita e de leitura da área de transferência, link embutido com esquema `file:` e consulta de título, impresso no terminal: a área de transferência não muda, nada volta como entrada e o link não abre.
- CA-05.14 Colar três linhas num programa sem colagem delimitada pede confirmação; colar texto com o marcador de fim de colagem não executa nada sem Enter.
- CA-05.15 Encerrar à força o processo de terminais: a janela e o texto do editor ficam intactos, as abas mostram a mensagem, e um terminal novo abre.
- CA-05.16 Com um `git.exe` e um `pwsh.exe` falsos na raiz do projeto (que criariam um arquivo-canário), abrir o projeto e criar um terminal não cria o canário.
- CA-05.17 Sessão de 8 horas com 5 projetos e o Claude Code aberto: roteiro manual com registro; se não for executado, é lacuna declarada na entrega.

Fora de escopo: Git Bash, cmd e WSL; dividir terminal; renomear aba; restaurar terminais ao reabrir; busca na saída; clicar em caminho de arquivo na saída; comando de limpar o terminal (vale o `cls` do shell); estado do agente e notificações (entrega de agentes).

Decisões relacionadas: D-015, D-043, D-045, D-046, D-047, D-051, D-055, D-060, D-061, D-065, D-067.

## F-06 — Janela, aparência e teclado

Regras:
- R-06.1 Direção visual C (D-014) na versão aprovada em D-080: só tema escuro, com fundo e painéis quase pretos (D-075); os tokens saem do mockup `mockups/telas-v1.html`. A cor do projeto ativo tinge: barra de título, aba ativa (editor e terminal), seleção na árvore, cursor do editor, botão primário, a visão escolhida no seletor, o chip de contexto e links do preview. O código não é tingido (D-063). Sem projeto, o destaque é neutro. Referência: mockups em `docs/produto/mockups/`.
- R-06.2 Contraste: texto 4,5:1; ícones de interface e indicadores 3:1; logotipos dos ícones de arquivo ficam isentos e sempre sobre superfície neutra. Projeto inativo não usa transparência no texto. Todo estado selecionado tem um segundo sinal além da cor. Indicadores têm forma própria: não salvo (ponto), em execução (triângulo), alerta (exclamação).
- R-06.3 Foco: anel duplo (R-06.16), com 3:1 contra todas as superfícies, inclusive a cor do projeto; a região focada é identificável (cursor aceso, cabeçalho marcado); cursor do terminal vazado sem foco.
- R-06.4 Barra de título própria, com os controles de janela do sistema (minimizar, maximizar, fechar, encaixe do Windows 11): ícone do Mimic (D-073), o nome "Mimic" sempre visível (D-076), nome do projeto e arquivo ou terminal ativo, o seletor de visão (Editor, Terminal, Dividir) e o chip de contexto (F-16). Título da janela: R-06.12. Sem barra de menus; recarregar e ferramentas de desenvolvedor só em desenvolvimento.
- R-06.5 Layout: barra de projetos, árvore, área principal, painel de contexto (F-16, quando aberto) e barra de status. A área principal mostra uma visão por vez (D-074): Editor ou Terminal, cada um ocupando a área inteira, ou Dividir, com o editor à esquerda e o terminal à direita. A visão é escolhida no seletor da barra de título ou por atalho, é guardada por projeto e mantida ao trocar de projeto. Abrir um arquivo estando na visão Terminal muda para Editor; criar um terminal estando na visão Editor muda para Terminal; em Dividir nada muda. Divisórias ajustáveis por arrasto e por teclado (setas, Home, End; duplo clique restaura), com limites; tamanhos, janela (posição e tamanho do estado normal, e se estava maximizada) gravados. Se o retângulo gravado não aparecer em nenhum monitor, a janela abre centralizada no principal. Janela mínima: 800 por 500. A área principal tem no mínimo 320 px em visão única e 641 px em Dividir. Quando não cabe, cede nesta ordem: a árvore encolhe até 160 px; o painel de contexto encolhe até 280 px; a árvore se esconde sozinha e volta ao alargar; o painel de contexto passa a sobrepor a área principal em vez de empurrá-la; por último, se ainda não couber (escala alta), Dividir mostra só o lado com foco, com o seletor ainda marcando Dividir. A barra de projetos tem 54 px. Depois as abas rolam e a barra de status oculta itens (R-03.13).
- R-06.12 Barra de título em janela estreita, nesta ordem: o nome do arquivo ou terminal ganha reticências; o nome do projeto ganha reticências até 8 caracteres; o chip mostra só a task, depois só um ícone; o seletor vira três ícones; o nome do arquivo some. Nunca encolhem: ícone, "Mimic", "Administrador", os controles de janela e uma faixa livre de arrasto de pelo menos 48 px. Tudo que foi cortado mostra o texto completo ao passar o mouse ou focar. O texto ao lado do projeto é o arquivo ativo na visão Editor, o terminal ativo na visão Terminal e o do lado com foco em Dividir; título da janela: "<arquivo ou terminal> — <projeto> — Mimic". Sem projeto e em projeto indisponível, seletor e chip não aparecem.
- R-06.13 A visão escondida nunca tem foco: trocar de visão leva o foco para o que apareceu, no elemento em que estava; desligar Dividir volta à visão do lado com foco. Abrir configurações, "Problemas", referências, definição ou arquivo da PR estando na visão Terminal muda para Editor. Ao trocar de visão, cursor e rolagem do editor são mantidos; o terminal só é redimensionado depois de visível, e escondido mantém o tamanho.
- R-06.14 O seletor de visão mostra o que acontece no lado escondido (D-087): o segmento "Editor" ganha o ponto quando há aba suja e a exclamação quando há aba em conflito, apagada ou com falha; o segmento "Terminal" ganha o triângulo quando há terminal em execução e a exclamação quando um terminal encerrou sozinho ou falhou. Com forma própria e texto alternativo.
- R-06.15 A barra de título é a primeira região de F6: o seletor é um grupo de três opções (setas) e o chip é um botão. A visibilidade da árvore é lembrada por projeto e por visão.
- R-06.16 Bordas de campo e de controle, alça das divisórias e borda do chip e do seletor têm contraste de 3:1; o anel de foco é duplo (2 px escuro por dentro, 2 px claro por fora), para valer também sobre a cor do projeto; o texto de detalhe em item selecionado de lista usa o tom esmaecido, não o fraco; o tom fraco tem 4,5:1 também sobre a linha atual e sobre diálogos (D-087).
- R-06.6 Texto de interface em pt-BR. Fontes embutidas no aplicativo, com licença conferida: Sora na interface e JetBrains Mono no código e no terminal. Antes da primeira tela, a fundação registra em `docs/produto/tokens.md` os tokens de cor (todos os derivados da cor do projeto saem de uma variável), tipografia e espaçamento, e a tabela de estados por componente (repouso, sobre, foco, pressionado, selecionado, desabilitado, carregando) para ícone de projeto, linha da árvore, aba, botão, item de menu, opção de cor, interruptor, divisória, segmento do seletor de visão, chip, aba e marca de estado do painel, campo de texto, link, item de sugestão, item de problema e lâmpada; a verificação percorre esses estados. Tooltips próprios, que abrem com o mouse e com o foco, mostrando o atalho da ação. Papéis para leitor de tela em árvore, abas, menus, diálogos, divisórias e barra de status; anúncio de "n de total", "salvo" e mudança de branch; movimento reduzido respeitado. Limitação conhecida: o que o xterm.js não expõe a leitor de tela.
- R-06.7 Toda ação de mouse tem equivalente de teclado. Atalho com Ctrl nunca dispara com Alt ou AltGr pressionado. Ctrl+' usa a posição física da tecla à esquerda do 1.
- R-06.8 Atalhos globais: Ctrl+O abrir projeto; Ctrl+P abrir arquivo pelo nome; Ctrl+vírgula configurações; Ctrl+1 a 9 ativar projeto pela posição (indisponíveis ocupam posição; do décimo em diante não há atalho); F6 e Shift+F6 percorrem as regiões; Ctrl+Shift+E foca a árvore; Ctrl+Shift+B mostra ou esconde a árvore; Ctrl+' alterna entre editor e terminal: troca a visão ou, em Dividir, o foco (sem terminal, cria um); Ctrl+Shift+' novo terminal; Ctrl+Shift+J liga e desliga a visão Dividir; Ctrl+Shift+K abre e fecha o painel de contexto (com o foco no editor o atalho é do Mimic; "apagar linha" não existe na v1). Editor, inteligência de linguagem: Ctrl+Espaço sugestões; Ctrl+Shift+Espaço ajuda de parâmetros; Ctrl+K seguido de Ctrl+I mostra a informação e o erro no cursor; F12, Shift+F12, F2, Shift+Alt+F, Ctrl+ponto; F8 e Shift+F8 próximo e anterior problema; Alt+Esquerda e Alt+Direita voltar e avançar. Esses atalhos só valem com o foco no editor; cursor múltiplo fica fora da v1, então Ctrl+clique é sempre ir para definição. Editor: Ctrl+S, Ctrl+W, Ctrl+F, Ctrl+G, Ctrl+/, Ctrl+Tab, Ctrl+Shift+Tab, Ctrl+Shift+M (preview de Markdown), Ctrl+=, Ctrl+-, Ctrl+0. Terminal: R-05.14.
- R-06.9 Foco depois de cada ação (se o destino estiver escondido, vai para a visão que está na tela): abrir projeto foca a árvore; trocar de projeto volta à região e ao elemento em que aquele projeto estava; fechar a última aba foca a árvore; terminal novo recebe o foco; diálogos e menus devolvem o foco à origem.
- R-06.10 Ações assíncronas: indicador na própria linha, aba ou botão depois de 200 ms; o botão fica bloqueado enquanto a ação corre; um só seletor de pasta por vez.
- R-06.11 Erro inesperado da interface: tela "Algo deu errado" com "Recarregar a interface" e "Abrir pasta de logs". Depois de recarregar, o texto não salvo é oferecido pelo diálogo de F-13 (até 5 segundos de digitação podem se perder); os terminais seguem vivos e voltam com a saída recente, reenviada pelo processo de terminais, e um programa de tela cheia é redesenhado (D-072).

Critérios de aceite:
- CA-06.1 Com dois projetos de cores diferentes, alternar muda a cor de barra de título, aba ativa, seleção e cursor; o realce do código é idêntico nos dois.
- CA-06.2 Arrastar as divisórias, fechar maximizado e reabrir: tamanhos mantidos e janela maximizada; com a janela gravada num monitor que não existe mais, ela abre visível no principal.
- CA-06.3 Só com o teclado: abrir projeto, focar a árvore, abrir um arquivo, editar, salvar, localizar, abrir pelo nome, alternar o preview, criar terminal, trocar de aba de terminal, fechar o terminal, abrir o menu do projeto, mudar a cor, alternar de projeto e mover uma divisória; após cada passo o elemento ativo não é o corpo da página e tem o anel de foco.
- CA-06.4 Calculado a partir dos tokens. Para cada uma das 8 cores: texto sobre superfícies tingidas com 4,5:1; ícones de interface, indicadores e anel de foco com 3:1; texto do projeto inativo com 4,5:1. Cores fixas: número de linha, comentário, cada cor do realce de sintaxe e cada uma das 16 cores do terminal com 4,5:1 sobre o fundo.
- CA-06.5 Cada atalho de R-06.8 executa a ação; AltGr+W, AltGr+Q e AltGr+1 não disparam atalho e produzem o caractere; com o foco no terminal, Ctrl+S, Ctrl+W, Ctrl+F, Ctrl+O e Ctrl+P chegam ao programa (conferido por um programa que ecoa os bytes).
- CA-06.6 Em 800, 1280 e 1920 de largura e em escala do Windows de 100, 125 e 150 por cento, não há rolagem horizontal da janela nem texto cortado (texto com reticências e o texto completo ao passar o mouse ou focar não conta como cortado); a janela não encolhe abaixo de 800 por 500.
- CA-06.7 Verificação automática de acessibilidade sem violação em cada tela e estado do roteiro.
- CA-06.8 Minimizar, maximizar, restaurar, arrastar pela barra de título e duplo clique nela funcionam.
- CA-06.9 O seletor troca entre Editor, Terminal e Dividir; em Editor e em Terminal a área principal mostra só um deles; em Dividir os dois aparecem lado a lado e a divisória se move por arrasto e por teclado; trocar de projeto e voltar mantém a visão de cada um; abrir um arquivo pela árvore estando em Terminal muda para Editor.
- CA-06.10 A barra de título mostra "Mimic" e o projeto em todas as visões; ao lado, o arquivo ativo em Editor, o terminal ativo em Terminal e o do lado com foco em Dividir.
- CA-06.11 Em 800 px de largura: com árvore, Dividir e painel de contexto ligados, não há rolagem horizontal nem texto cortado, e o estado é: árvore escondida, painel sobreposto à área principal e os dois lados de Dividir visíveis; para cada combinação de visão, árvore e painel em 800 px o resultado segue a tabela de `tokens.md`; com projeto e arquivo de nomes longos, a barra de título segue R-06.12 e os controles de janela e a faixa de arrasto continuam inteiros; com escala de 150 por cento, o mesmo.
- CA-06.12 Na visão Terminal, uma aba que entra em conflito acende a exclamação no segmento "Editor"; na visão Editor, um programa que termina apaga o triângulo do segmento "Terminal" e um terminal que cai acende a exclamação.
- CA-06.13 Digitar logo depois de trocar de visão vai para o elemento visível; ir a Terminal e voltar a Editor mantém cursor e rolagem; Ctrl+Shift+K com o foco no editor abre o painel e o texto não muda.
- CA-06.14 Calculado a partir dos tokens: anel de foco com 3:1 sobre cada uma das 8 cores; bordas de campo, alças e borda do chip com 3:1; tom fraco com 4,5:1 sobre fundo, linha atual e diálogo; sublinhados de erro e de aviso com 3:1 sobre fundo, linha atual e seleção de texto.

Fora de escopo: tema claro; temas personalizados; reorganizar painéis além de esconder a árvore, das três visões e do painel de contexto; dividir em cima e embaixo; tela de atalhos.

Decisões relacionadas: D-013, D-014, D-042, D-063, D-067, D-071.

## F-07 — Barra de projetos: ações e configurações do projeto

Regras:
- R-07.1 Pé da barra: "Abrir projeto" (Ctrl+O) e "Configurações" (Ctrl+vírgula), sempre visíveis.
- R-07.2 Menu do projeto (botão direito, tecla de menu ou Shift+F10), desenhado na interface: "Configurações do projeto", "Mostrar no Explorer", "Fechar projeto". No projeto indisponível: só "Remover da lista".
- R-07.3 Configurações do projeto: diálogo com o caminho da pasta (só leitura), o nome de exibição (obrigatório, de 1 a 40 caracteres visíveis, espaços das pontas removidos, sem caractere de controle, com contador) e a cor (grupo de 8 opções, com o nome de cada cor e marca de visto na escolhida; cor já usada por outro projeto é permitida). A cor vale na hora; o nome vale ao sair do campo ou com Enter, depois de validado. Esc fecha. O diálogo tem também: "Task na branch" (modelo "tipo/identificador" ou "nenhum", com a prova ao vivo "Na branch atual: <identificador>" ou "Nenhuma task encontrada na branch atual") e "Confiar nesta pasta" (interruptor com o texto de R-15.8 e "Confiável desde <data>").
- R-07.4 "Mostrar no Explorer" confere que o caminho é uma pasta local e abre sem montar linha de comando; se não for, mostra a mensagem de pasta indisponível.

Erros: nome vazio ou só com espaços → o campo mantém o digitado, mostra "Informe um nome para o projeto" e o nome anterior continua em uso.

Critérios de aceite:
- CA-07.1 Trocar o nome para "Loja": ícone "LO", barra de título "Loja", e o nome continua ao reabrir o Mimic.
- CA-07.2 Trocar a cor do projeto ativo muda a moldura na hora.
- CA-07.3 Apagar o nome e sair do campo: mensagem de erro, foco no campo e nome anterior mantido; nome com 41 caracteres não é aceito.
- CA-07.4 "Mostrar no Explorer" pede a abertura da pasta do projeto, inclusive de uma pasta chamada `a, b & c`; com o caminho trocado por um arquivo `.cmd` de mesmo nome, mostra o erro e nada é executado.
- CA-07.5 Nomes `.github`, `_old`, `x` e "my app" geram as iniciais "GI", "OL", "X" e "MY".

Fora de escopo: pastas do projeto e contexto nas configurações (entregas seguintes); iniciais editáveis.

Decisões relacionadas: D-021, D-023, D-064, D-071.

## F-08 — Salvamento automático e configurações do Mimic

Regras:
- R-08.1 Ligado por padrão (D-020). A aba suja é gravada entre 1 e 2 segundos depois da última tecla (cada tecla reinicia a contagem) e imediatamente quando: o editor perde o foco para outra região; troca de aba; troca de projeto (todas as abas sujas do projeto que sai); a janela perde o foco; fechar aba, projeto ou o Mimic.
- R-08.2 O salvamento automático nunca grava aba em conflito, apagada no disco ou marcada por R-03.8 como "desfez alteração externa", e nunca recria arquivo.
- R-08.3 Falha: R-03.10.
- R-08.4 Desligado, só Ctrl+S grava, e fechar segue F-14. Ligar o salvamento automático grava na hora as abas sujas que ele pode gravar; desligar cancela a contagem em andamento.
- R-08.5 Configurações do Mimic (Ctrl+vírgula ou o botão do pé da barra): abre como aba especial na área do editor, com: salvamento automático (interruptor, com o apoio "Grava logo depois de você parar de digitar e ao trocar de aba, de projeto ou de janela"); tamanho da fonte; ícones por tipo (F-09); e "Sobre" (versão, licenças de terceiros, "Abrir pasta de logs"). Valem na hora e são gravadas; falha ao gravar usa o aviso de F-01.

Critérios de aceite:
- CA-08.1 Ligado: depois da última tecla, o conteúdo está no disco em até 2 segundos e o marcador some (teste ponta a ponta); com relógio falso, não grava antes de 1 segundo e cada tecla reinicia a contagem (teste unitário).
- CA-08.2 Ligado: digitar e, em menos de 1 segundo, trocar de aba, ir ao terminal com Ctrl+', trocar de projeto ou fechar a aba: o arquivo está gravado e nenhum diálogo aparece.
- CA-08.3 Ligado: outro programa grava o arquivo 200 ms depois da minha última tecla numa aba suja: o conteúdo do programa não é sobrescrito e a faixa de conflito aparece.
- CA-08.4 Ligado: com a aba limpa, outro programa altera o arquivo e eu digito 200 ms depois, antes de o observador avisar: nada do programa é perdido (a aba entra em conflito ou recarrega antes de aceitar a tecla).
- CA-08.5 Ligado: digitar numa aba apagada no disco não recria o arquivo.
- CA-08.6 Desligar: digitar não grava e o marcador permanece até Ctrl+S; a escolha continua ao reabrir.
- CA-08.7 Ligado, arquivo somente leitura: a faixa de falha aparece uma vez, a aba continua suja e a digitação mantém atraso de até 50 ms no percentil 95.
- CA-08.8 Ligado: um observador externo conta uma gravação por pausa de digitação.

Decisões relacionadas: D-020, D-048, D-056, D-057, D-058.

## F-09 — Ícones por tipo de arquivo configuráveis

Regras:
- R-09.1 Padrão: Symbols para todos os tipos.
- R-09.2 Na aba de configurações, a lista dos tipos de R-02.7 (mais pasta fechada, pasta aberta e genérico), em ordem alfabética, com campo de filtro. Cada linha é um grupo de duas opções, com os dois ícones visíveis e rotulados: Symbols ou Material (D-062). Tipo sem ícone em uma família mostra essa opção desabilitada e usa o ícone da outra, inclusive no padrão e nas ações em massa.
- R-09.3 Ações em massa: "Symbols para todos" e "Material para todos", cada uma seguida de um aviso com "Desfazer".
- R-09.4 Vale na hora na árvore e nas abas de todos os projetos. Grava-se só o que difere do padrão; chave ou valor desconhecido é ignorado.

Critérios de aceite:
- CA-09.1 Escolher Material para typescript e manter o resto: arquivos `.ts` mostram o ícone Material e os demais, Symbols, na árvore e nas abas.
- CA-09.2 "Material para todos" e depois "Desfazer" devolvem a mistura anterior.
- CA-09.3 Ao reabrir o Mimic, o mapeamento continua; um arquivo de configurações com tipo e valor desconhecidos abre sem erro e usa o padrão.
- CA-09.4 O build falha com um SVG de teste contendo script ou referência externa; ao listar uma pasta com todos os tipos, nenhuma requisição de rede acontece.

Fora de escopo: ícones enviados pelo usuário; tipos novos; ícone por nome de pasta.

Decisões relacionadas: D-017, D-026, D-062.

## F-10 — Branch atual do projeto

Regras:
- R-10.1 A barra de status mostra, à esquerda, o estado git da pasta do projeto, lido conforme D-051 e D-052 (sem `git status`, sem executar nada do repositório, sem travas). Vale também quando o projeto é subpasta de um repositório ou um worktree.
- R-10.2 Formatos: `main` (em dia); `main ↑2 ↓1` (a enviar e a puxar, segundo o último fetch); `feature/x · só local` (sem upstream configurado ou sem remoto); `main · remoto apagado`; `abc1234 · HEAD destacado`; `main · sem commits`; `main · rebase em andamento` e `main · merge em andamento`; `sem git`; `git não encontrado`; `git indisponível` (com o motivo ao passar o mouse). Nada aparece antes da primeira leitura.
- R-10.3 Atualiza sozinha em até 2 segundos depois de troca de branch, commit, push e fetch feitos por fora. A mudança é anunciada a leitor de tela.
- R-10.4 Nome longo usa reticências, com o nome completo e a explicação "2 a enviar, 1 a puxar, segundo o último fetch" ao passar o mouse ou focar.
- R-10.5 O Mimic só lê: não faz fetch, não altera o repositório e não usa credenciais.

Critérios de aceite (repositórios de teste com configuração global isolada e remoto local):
- CA-10.1 Para cada repositório de teste (sem git; sem commit; `main` publicada e em dia; branch só local; 2 a enviar; 1 a puxar após fetch; HEAD destacado; upstream apagado; rebase em andamento; worktree; projeto em subpasta do repositório), a barra mostra o formato correspondente.
- CA-10.2 Criar uma branch, commitar, enviar e fazer fetch pelo terminal: cada mudança aparece em até 2 segundos.
- CA-10.3 Com dois projetos em branches diferentes, alternar mostra a branch do ativo.
- CA-10.4 Com um repositório cujo `.git/config` define monitor de arquivos, pasta de ganchos, paginador, comparador externo e alias que criariam um arquivo-canário, abrir o projeto e deixá-lo ativo por 30 segundos não cria o canário nem altera a data do índice.
- CA-10.5 Com o Mimic aberto no projeto, 20 commits em sequência pelo terminal não falham por trava do repositório.

Fora de escopo: trocar de branch, commit, enviar, puxar e fetch pelo Mimic (entrega 2).

Decisões relacionadas: D-022, D-051, D-052.

## F-11 — Preview de Markdown

Regras:
- R-11.1 Abas de `.md` e `.markdown` têm um botão à direita da barra de abas (Ctrl+Shift+M) que alterna entre código e visualização: títulos, parágrafos, ênfases, listas, caixas de tarefa (só leitura), tabelas, citações, blocos de código com realce, linhas horizontais, links e imagens.
- R-11.2 O modo é por aba e mantido ao trocar de aba e de projeto. A visualização acompanha o conteúdo da aba, inclusive não salvo e alterado por outro programa, em até 2 segundos. É somente leitura; a barra de status mostra só a linguagem.
- R-11.3 HTML embutido aparece como texto literal (D-066). Só os elementos de R-11.1 existem; a árvore do documento vira elementos da interface, sem passar por HTML.
- R-11.4 Links: `http` e `https` abrem no navegador padrão, com o destino visível; relativo para arquivo do projeto abre em aba; âncora rola; para fora do projeto ou de outro esquema, aviso "Link bloqueado".
- R-11.5 Imagens: só caminho relativo dentro das pastas do projeto, dos tipos PNG, JPEG, GIF, WebP e SVG (sempre como imagem), até 5 MiB. Qualquer outra mostra o texto alternativo e "Imagem não carregada".
- R-11.6 Documento acima de 5 MiB não tem visualização.

Critérios de aceite:
- CA-11.1 Um `.md` com todos os elementos de R-11.1 e uma imagem local mostra cada um formatado.
- CA-11.2 Com a visualização aberta, quando outro programa altera o arquivo, o conteúdo novo aparece em até 2 segundos.
- CA-11.3 O arquivo malicioso de teste (script; imagem com manipulador de erro; SVG com script; quadro, objeto, base, meta de redirecionamento e formulário; estilo e folha de estilo externa; imagem de internet, de caminho de rede, de `file:`, de `..` para fora, absoluta e `data:`; link com `javascript:`, `file:` e esquemas do Windows; nome de linguagem com aspas) é exibido sem executar script, sem mudar o estilo do Mimic, sem nenhuma requisição (inclusive de rede local) e sem carregar imagem de fora do projeto; nenhuma violação da política de conteúdo é necessária para barrar.
- CA-11.4 Clicar num link relativo para outro `.md` do projeto abre a aba dele; um link `https` pede a abertura no navegador padrão; `file:` mostra "Link bloqueado".
- CA-11.5 Alternar para a visualização, trocar de projeto e voltar: a aba continua na visualização.

Fora de escopo: editor e visualização lado a lado; exportar; diagramas; localizar na visualização; HTML renderizado.

Decisões relacionadas: D-027, D-030, D-051, D-066.

## F-12 — Abrir arquivo pelo nome

Regras:
- R-12.1 Ctrl+P (fora do terminal) abre um campo sobre a janela que lista arquivos do projeto ativo conforme se digita, por correspondência aproximada com o caminho relativo; os melhores 50, o primeiro selecionado. Setas escolhem, Enter abre em aba, Esc fecha.
- R-12.2 A lista ignora `.git` e `node_modules` e para em 50.000 arquivos, mostrando "Lista limitada aos primeiros 50.000 arquivos". É montada de forma assíncrona na primeira vez e atualizada pelo observador.
- R-12.3 Campo vazio mostra os arquivos abertos em aba, do mais recente ao mais antigo. Sem resultado: "Nenhum arquivo encontrado".

Critérios de aceite:
- CA-12.1 Com `src/pedidos/pedido.service.ts` no projeto, Ctrl+P e "pedserv" mostram esse arquivo em primeiro; Enter abre a aba.
- CA-12.2 Um arquivo criado pelo terminal aparece na lista em até 2 segundos; arquivos de `node_modules` não aparecem.
- CA-12.3 Num projeto com 300 mil arquivos (a maioria em `node_modules`), o campo abre em até 100 ms e o primeiro resultado aparece em até 500 ms depois da primeira montagem.

Fora de escopo: busca no conteúdo; símbolos; arquivos de outros projetos.

Decisões relacionadas: D-070.

## F-13 — Recuperação de texto não salvo

Regras:
- R-13.1 O texto de cada aba suja é copiado para a pasta de dados do Mimic a cada 5 segundos, com o projeto, o caminho e a base do disco. A cópia é apagada quando a aba é salva, fechada ou descartada.
- R-13.2 Na abertura seguinte a um encerramento anormal (queda, encerramento forçado, desligamento do Windows), e depois de recarregar a interface (R-06.11), o Mimic mostra o diálogo "Há texto não salvo de N arquivos" com a lista e, por arquivo, "Recuperar" (reabre a aba, suja, com o texto; em conflito se o disco mudou) e "Descartar", que pede a confirmação "Descartar o texto não salvo de <arquivo>?". Nada é gravado no arquivo original sem Ctrl+S.
- R-13.3 Ao encerrar a sessão do Windows, o Mimic grava as cópias antes de sair, sem diálogo.
- R-13.4 As cópias ficam só na máquina e não entram no log.

Critérios de aceite:
- CA-13.1 Com o salvamento automático desligado e texto digitado há mais de 5 segundos, encerrar o Mimic à força e reabrir: o diálogo lista o arquivo; "Recuperar" traz o texto numa aba suja e o arquivo no disco não mudou.
- CA-13.2 "Descartar" apaga a cópia e ela não é oferecida de novo.
- CA-13.3 Depois de fechar normalmente, nenhuma cópia existe na pasta de dados.
- CA-13.4 Se o arquivo mudou no disco depois da cópia, "Recuperar" abre a aba em conflito.

Fora de escopo: histórico de versões; recuperação de terminais.

Decisões relacionadas: D-012, D-059.

## F-14 — Fechamento

Regras (D-058):
- R-14.1 Fechar aba, projeto ou o Mimic com o salvamento automático ligado grava antes, em silêncio, as abas sujas que ele pode gravar (R-08.2 lista as que ele nunca grava).
- R-14.2 Um diálogo único aparece quando, depois disso, resta alguma pendência: aba que o salvamento automático não grava (falha, conflito, apagada no disco, ou marcada por R-03.8 como "desfez alteração externa"), aba suja com o salvamento automático desligado, ou terminal em execução. Ele lista, por projeto, os arquivos e os terminais, com as ações "Salvar tudo e fechar" (quando há arquivo), "Fechar sem salvar" e "Cancelar"; só com terminais: "Encerrar e fechar" e "Cancelar". Foco inicial em "Cancelar".
- R-14.3 "Salvar tudo e fechar" grava todos; aba em conflito ou apagada só é gravada depois da confirmação própria; se qualquer gravação falhar, o fechamento é abortado e o diálogo mostra qual.
- R-14.4 Sequência: coletar pendências, confirmar, salvar, encerrar terminais (prazo de 3 segundos, depois encerramento forçado), gravar os dados do Mimic, sair. Salvar vem antes de encerrar terminais.
- R-14.5 Gravações em andamento são esperadas antes da decisão.
- R-14.6 Fechar uma única aba usa a forma curta do mesmo diálogo, com o nome do arquivo e o motivo, e as ações "Salvar", "Não salvar" e "Cancelar".
- R-14.7 "Remover da lista" de um projeto indisponível segue as mesmas regras de fechar projeto, inclusive este diálogo, e guarda nome e cor.

Critérios de aceite:
- CA-14.1 Desligado o salvamento automático, com abas sujas em dois projetos e um terminal em execução, fechar o Mimic mostra um diálogo só, com os arquivos e o terminal; "Cancelar" mantém tudo intacto.
- CA-14.2 "Salvar tudo e fechar" com um dos arquivos somente leitura: o Mimic não fecha e o diálogo mostra o arquivo e o motivo.
- CA-14.3 Ligado o salvamento automático, sem terminal em execução: fechar o Mimic dentro de 1 segundo da última tecla fecha sem diálogo e o arquivo está gravado.
- CA-14.4 Fechar um projeto com um terminal em execução pergunta antes; "Cancelar" mantém o projeto e o terminal.
- CA-14.5 Fechar com um agente aberto e parado num terminal pergunta antes (D-061).

Decisões relacionadas: D-046, D-058, D-061.

## F-15 — Inteligência de linguagem

Decisão técnica: D-083. O editor continua CodeMirror 6; a inteligência vem de servidores de linguagem que acompanham o Mimic.

Regras:
- R-15.1 Automática (D-082): ao abrir um arquivo, o Mimic reconhece o tipo e liga o que houver para ele. Não há nada para o usuário instalar ou configurar.
- R-15.2 Recursos: sugestões ao digitar, com importação automática quando houver; erros e avisos sublinhados no editor e contados na barra de status ("N erros, M avisos"), que abre a lista "Problemas" numa aba, com arquivo e linha, e clicar leva ao ponto; informação ao passar o mouse; ajuda de parâmetros; ir para definição (F12 ou Ctrl+clique), para o tipo e para a implementação; localizar referências (Shift+F12); renomear símbolo (F2) em todos os arquivos do projeto, abertos ou não; formatar documento (Shift+Alt+F); correções rápidas (Ctrl+ponto), inclusive adicionar importação e organizar importações.
- R-15.3 Linguagens da v1: TypeScript e JavaScript (com TSX e JSX); JSON (com os esquemas embutidos de `package.json` e `tsconfig.json`); CSS e SCSS; HTML; YAML; Python; PowerShell; Tailwind, quando o projeto usa; ESLint, quando o projeto tem configuração. Markdown fica com realce e preview, sem servidor. SQL fica só com realce.
- R-15.4 Os servidores vêm com o Mimic, em versão fixa, listados num inventário com origem, versão, licença e hash (D-085). Rodam como processos filhos do processo principal, nunca na interface: os escritos em Node rodam num `node.exe` oficial embutido, com hash conferido; a trava que impede usar o executável do Mimic como Node continua ligada. Todo servidor inicia por caminho absoluto, sem shell, com pasta de trabalho neutra do Mimic e ambiente limpo (como o do terminal, sem `NODE_OPTIONS`), fala só por entrada e saída padrão e entra no encerramento de árvore da D-046. Servidores que não dependem do projeto (JSON, CSS, HTML, YAML) rodam num processo compartilhado entre projetos. Um servidor de projeto inicia quando o primeiro arquivo daquela linguagem é aberto e encerra depois de 10 minutos sem aba daquela linguagem, quando o projeto fecha e, se o projeto não é o ativo há 30 minutos, até ele voltar (ao voltar, a inteligência leva alguns segundos para ficar pronta).
- R-15.5 Queda de servidor: reinício automático, até 3 vezes com espera crescente; depois fica em "erro" com a ação "Reiniciar". Depois de reiniciar, o Mimic reabre no servidor todas as abas com o texto atual. A memória é medida pela árvore de processos do servidor; passar do teto (medido e registrado na fundação) reinicia uma vez com o aviso "O servidor de <linguagem> foi reiniciado por uso de memória"; na segunda vez fica "parado por memória", com a ação manual. Nada disso afeta a edição. Espera entre reinícios: 1, 5 e 15 segundos; a contagem de quedas zera depois de 10 minutos sem queda.
- R-15.6 Estado visível: a barra de status mostra a linguagem e, fora de "pronto", o pior estado entre os servidores do arquivo (iniciando, reiniciando, erro, parado por memória, indisponível com o motivo), com forma própria. Clicar abre a lista de servidores do arquivo, com estado, motivo e "Reiniciar". "Modo restrito" é estado do projeto, mostrado à parte com a ação "Confiar nesta pasta". Com servidor fora de "pronto", a contagem de problemas mostra "—". Mudança para erro é anunciada a leitor de tela.
- R-15.7 Digitar nunca espera o servidor: pedidos são cancelados quando o texto muda e têm tempo limite. Tempos limite: 10 segundos para iniciar; 5 segundos por pedido (30 para renomear e referências, com indicador e cancelar); servidor que não encerra em 3 segundos é encerrado à força.
- R-15.8 Confiança na pasta (D-085, D-089). Sem confiança concedida pelo usuário, nada da pasta é executado: o projeto fica em modo restrito, com TypeScript e JavaScript pelo TypeScript que vem com o Mimic e sem extensões do `tsconfig`, JSON, CSS, HTML e YAML; Python sem executar interpretador (sem os pacotes do ambiente do projeto) e PowerShell só com realce, até a matriz de canários mostrar que podem mais. O Mimic não pergunta ao abrir: quando existe algo que depende de confiança (ESLint, Tailwind, TypeScript próprio do projeto, ambiente do Python), aparece uma faixa não bloqueante: "Modo restrito: <itens> desta pasta estão desligados porque executam código do projeto", com "Confiar nesta pasta" e "Manter restrito". O diálogo de confirmar a confiança mostra o caminho e o texto "Se confiar, o Mimic executa código desta pasta automaticamente ao abrir arquivos, com as suas permissões: esse código pode ler e alterar qualquer arquivo seu e usar a rede", com foco em "Não confiar"; teclas dos primeiros 500 ms são ignoradas. A confiança é guardada por pasta (caminho real), só nos dados do Mimic, nunca herdada de pasta-mãe; nenhum arquivo da pasta a concede; "Remover da lista" a esquece; valor ausente ou inválido vale "não confiável". Revogar (nas configurações do projeto ou na barra de status) encerra na hora os servidores do projeto. Iniciado como administrador, todo projeto fica restrito. O Mimic nunca lê configuração de servidor de arquivo da pasta (`.vscode` e semelhantes); os pedidos de configuração dos servidores são respondidos por lista fechada do Mimic.
- R-15.9 TypeScript: o Mimic embute as versões 6 e 7. Em projeto confiável, usa o TypeScript de `<raiz>\node_modules\typescript`, se o caminho real estiver dentro do projeto e a versão na faixa suportada; fora disso, e em modo restrito, usa o embutido da mesma versão maior. Rede desligada em todos os servidores: aquisição de tipos, esquemas remotos de JSON e YAML (um `$schema` remoto é ignorado, com aviso em texto), catálogo de esquemas, telemetria e verificação de atualização do PowerShell. Faixa suportada do TypeScript do projeto: 6.x e 7.x; projeto em versão anterior é analisado pelo TypeScript 6 embutido, com o aviso no estado do servidor.
- R-15.10 Todo texto vindo de servidor (documentação, mensagem e código de problema, rótulo de sugestão, título de correção, progresso) é texto ou Markdown no perfil "externo": sem imagem, sem caminho relativo, link só `http` e `https` pelo ponto único, tamanho limitado; nunca HTML ativo. As mensagens aparecem no idioma em que o servidor as envia (TypeScript em inglês). Saída de erro e log de servidor não vão para o log do Mimic.
- R-15.11 Arquivo somente leitura por tamanho ou codificação (R-03.5) não tem inteligência.
- R-15.12 Alterações em vários arquivos (renomear, correção rápida, organizar importações) passam por um aplicador único no processo principal (D-085). Antes de tocar em qualquer arquivo, todos os destinos são conferidos: dentro das pastas do projeto pelo caminho real, editáveis, sem aba em conflito, apagada, com falha ou somente leitura; se algum falhar, nada é alterado e o Mimic diz qual e por quê. Criar, renomear e apagar arquivo não são aceitos. Os arquivos sem aba são abertos em abas, com a alteração no histórico de desfazer, e gravados pelo caminho normal de salvar; antes, o diálogo "Renomear X para Y em N arquivos?" lista os arquivos, destaca os de `node_modules` e ignorados pelo git, e acima de 20 arquivos pede confirmação própria. Edições pedidas pelo servidor sem ação do usuário são recusadas. Texto novo vindo do servidor usa o fim de linha dominante do arquivo; formatar é edição do usuário e pode alterar espaços. O diálogo de confirmação aparece sempre que a alteração atinge mais de um arquivo; acima de 20 arquivos ele exige marcar "Entendi que são N arquivos". Depois de aplicada, a alteração fica nas abas: com o salvamento automático ligado é gravada pelo caminho normal; desligado, as abas ficam sujas até Ctrl+S. Se uma gravação falhar depois da conferência, as abas ficam com o texto novo, a que falhou entra em "falha ao salvar" e as já gravadas não são revertidas; o Mimic lista o que foi e o que não foi gravado. Um renomear que atingiria mais de 100 arquivos não é aplicado pelo Mimic: mostra a contagem e sugere fazer pelo agente ou pelo terminal.

- R-15.13 O que o servidor enxerga: arquivo com aba vale o texto da aba, inclusive suja, em conflito e em projeto inativo; recarga externa atualiza o servidor. Arquivo sem aba vale o disco, observado pelo próprio servidor. Mudança em arquivo de configuração conhecido (`tsconfig`, `package.json`, configuração do ESLint e do Tailwind) reinicia ou avisa o servidor correspondente.
- R-15.14 Endereço vindo de servidor é entrada não confiável: só arquivo local, sem caminho de rede, conferido pelo confinamento antes de qualquer toque no disco. Ir para definição que cai fora do projeto: nas bibliotecas do próprio Mimic e no TypeScript embutido, abre em aba somente leitura com a faixa "Arquivo de biblioteca: somente leitura"; em qualquer outro lugar, mostra "A definição fica fora do projeto: <caminho>". Pedidos do servidor para abrir documento são recusados.
- R-15.15 O canal de linguagem entre a interface e o processo principal entra no inventário de canais (D-050) com lista fechada de métodos por direção, todo endereço conferido contra o projeto dono do servidor e limite de tamanho. Vários servidores no mesmo arquivo (TypeScript, ESLint e Tailwind num `.tsx`) são reunidos por uma camada do Mimic, que também responde aos pedidos que os servidores fazem ao editor. A interface nunca usa caminho absoluto neste canal: usa id do projeto, id da pasta e caminho relativo, e a camada do processo principal traduz nos dois sentidos (a D-050 fica intacta). As bibliotecas do próprio Mimic são uma pasta virtual somente leitura, com id próprio. No processo compartilhado, a conferência é contra o projeto do documento que originou o pedido.
- R-15.16 Problemas: a contagem e a lista são dos arquivos com aba aberta do projeto ativo, e a aba traz no topo "Problemas dos arquivos abertos"; ordem: erros antes de avisos, por arquivo e linha, com a origem (TypeScript, ESLint); vazio: "Nenhum problema nos arquivos abertos"; fechar a aba tira os itens. Erro tem sublinhado ondulado, aviso tracejado e informação pontilhado, com marca na margem de forma própria; código não usado não é esmaecido.
- R-15.17 Sugestões: abrem ao digitar e por Ctrl+Espaço; Enter e Tab aceitam só com a lista aberta e item selecionado (Enter aceita); Esc fecha só a lista; continuar digitando filtra; no máximo 10 itens visíveis, com rolagem; a lista inverte quando falta espaço e passa por cima de painéis vizinhos; item de importação automática mostra a origem; não interfere em tecla morta. Enquanto o servidor inicia, Ctrl+Espaço mostra "Carregando sugestões..."; sem resultado em pedido manual, "Nenhuma sugestão". Aba somente leitura não tem lista.
- R-15.18 Informação ao passar o mouse abre depois de 400 ms, fica enquanto o mouse está sobre ela, junta erro e tipo, tem tamanho máximo com rolagem, e fecha com Esc, ao digitar e ao rolar. Ajuda de parâmetros abre em "(" e ",", marca o parâmetro atual com negrito e sublinhado e troca de assinatura com Alt+seta. Ordem do Esc: lista de sugestões, ajuda de parâmetros, informação, barra de localizar.
- R-15.19 Renomear abre um campo junto ao símbolo com o nome atual selecionado; Enter confirma, Esc cancela; nome vazio ou igual não envia; "Este elemento não pode ser renomeado" e "A inteligência de <linguagem> não está pronta" quando for o caso. Correções rápidas: lâmpada na margem da linha, clicável; vazio "Nenhuma correção disponível aqui". Referências e definições múltiplas abrem a aba "Referências de <símbolo>", agrupada por arquivo com linha e trecho; "Nenhuma referência encontrada" e "Nenhuma definição encontrada" quando for o caso.
- R-15.20 Formatar documento: usa o formatador do servidor da linguagem; em projeto com Prettier configurado, não formata e mostra "Este projeto usa Prettier: formate pelo terminal". Sem formatador: "Não há formatador para <linguagem>". A formatação é um passo único de desfazer.
- R-15.21 O menu de contexto do editor ganha: Ir para definição, Ir para o tipo, Ir para a implementação, Localizar referências, Renomear símbolo, Correções rápidas, Organizar importações e Formatar documento, com o atalho ao lado e desabilitados com o motivo quando não há inteligência.

Critérios de aceite (projetos de teste gerados por script, com `node_modules`):
- CA-15.1 Em projeto TypeScript com dois arquivos, digitar `pedido.` mostra os membros do tipo. Com o servidor "pronto" (o estado da barra, lido pela ponte de teste), a lista aparece em até 1 segundo no percentil 95 de 20 pedidos; a frio, do primeiro arquivo aberto até a primeira sugestão, até 15 segundos no pior de 5 execuções.
- CA-15.2 Um erro de tipo digitado aparece sublinhado em até 2 segundos, entra na contagem da barra de status e na lista "Problemas"; clicar no item leva à linha; corrigido, some.
- CA-15.3 F12 num símbolo importado abre o arquivo da definição na linha certa; Shift+F12 lista as referências em dois arquivos.
- CA-15.4 F2 renomeia um símbolo usado em um arquivo aberto e em um fechado: o Mimic informa que 1 arquivo sem aba será alterado, e com o salvamento automático ligado, depois os dois estão corretos em disco; desligado, as duas abas ficam sujas com o texto novo; Ctrl+Z em cada aba desfaz a parte dela.
- CA-15.5 Num uso de símbolo sem importação, Ctrl+ponto oferece adicionar a importação e a aplica.
- CA-15.6 Um critério por linguagem, cada um com teto de 15 segundos a frio e 2 segundos com o servidor pronto. Em qualquer projeto: valor inválido em `package.json` e em `tsconfig.json` é marcado; propriedade CSS e SCSS é sugerida; etiqueta HTML é sugerida; indentação errada em YAML é marcada; num `.js` sem `tsconfig` e num `.jsx`, os membros de um objeto são sugeridos; variável indefinida em Python é marcada. Só em projeto confiável: comando do PowerShell é sugerido; com Tailwind (detectado pela dependência no `package.json`), classe é sugerida; com ESLint (detectado pelo arquivo de configuração), a regra violada é marcada. Sem PowerShell 7 na máquina, o estado mostra "indisponível: PowerShell 7 não encontrado".
- CA-15.7 Matriz de canários: projeto de teste com um arquivo-canário por vetor (configuração do ESLint; configuração do Tailwind; extensão declarada no `tsconfig`, local e com `..`; `node_modules/typescript` adulterado; `.vscode/settings.json` apontando executáveis; `pyrightconfig.json` e `.venv` com `python.exe` falso; `python.exe`, `git.exe`, `gh.exe`, `node.exe`, `npm.cmd` e `pwsh.exe` falsos na raiz; regras do analisador de PowerShell; `.ps1` com `using module`; `NODE_OPTIONS` no ambiente; `$schema` remoto em JSON e YAML). Aberto sem confiar, com um arquivo de cada linguagem aberto e editado e com F2, formatar e Ctrl+ponto acionados: nenhum canário existe, nenhuma conexão sai da árvore de processos do Mimic e a barra mostra "modo restrito". Um teste falha se houver servidor no inventário sem linha na matriz. Depois de "Confiar nesta pasta", os avisos do ESLint aparecem; ao revogar, os servidores do projeto somem em até 2 segundos.
- CA-15.8 Encerrar à força o servidor de TypeScript: a barra mostra "reiniciando" e as sugestões voltam em até 15 segundos; na quarta queda seguida, mostra "erro" com "Reiniciar"; durante tudo isso a digitação segue normal.
- CA-15.9 Com 5 projetos TypeScript abertos e os tempos de ociosidade reduzidos por configuração de teste, os servidores sem aba daquela linguagem encerram depois do tempo ocioso; a memória total fica dentro do teto registrado; com um servidor que atrasa cada resposta em 5 segundos, a digitação mantém atraso de até 50 ms no percentil 95.
- CA-15.10 Um servidor de teste que devolve HTML e script na documentação: aparece como texto e nada executa.
- CA-15.11 Abrir um arquivo de cada linguagem de R-15.3 que tem servidor faz o estado do servidor chegar a "pronto" sem nenhuma ação do usuário (em projeto confiável, para as que exigem confiança); um `.md`, um `.sql` e um `.xyz` não iniciam nenhum servidor de projeto e a barra mostra só a linguagem ou "Texto simples".

- CA-15.12 Servidor de teste hostil: responde a F2 com edição em `..\fora.txt`, em caminho de rede e com operação de apagar, e envia por conta própria pedido de edição e de abrir documento: nenhum arquivo muda, dentro ou fora do projeto, nada abre, nenhuma conexão sai, e a mensagem lista o que foi recusado.
- CA-15.13 F2 com 3 arquivos, um deles preso por outro programa (e, em outro teste, um somente leitura e um com aba em conflito): nada é alterado e a mensagem diz qual arquivo impediu. F2 com um arquivo alterado por fora entre o pedido e a aplicação: o resultado em disco está correto ou a operação é recusada; nunca texto corrompido.
- CA-15.25 F2 em 5 arquivos com falha injetada na gravação do terceiro: as 5 abas têm o texto novo, a terceira está em "falha ao salvar", e o aviso lista os gravados e o que falhou. Com 2 arquivos o diálogo aparece; com 21 exige a marcação.
- CA-15.26 Projeto de teste em TypeScript 7: sugestão, erro, ir para definição, renomear e correção rápida com importação funcionam pelo servidor dessa versão. Projeto em TypeScript 5: a barra mostra "TypeScript 5 do projeto fora da faixa suportada: usando a versão 6" ao passar o mouse.
- CA-15.14 Num `.tsx` de projeto confiável com ESLint e Tailwind, as sugestões do TypeScript e do Tailwind aparecem na mesma lista e os problemas do TypeScript e do ESLint aparecem juntos, cada um com a origem.
- CA-15.15 Com A aberto importando de B sem aba, alterar B por fora (e, em outro teste, trocar de branch) faz o erro aparecer ou sumir em A em até 5 segundos.
- CA-15.16 F12 em `Array` abre a declaração em aba somente leitura com a faixa de biblioteca; F12 para um pacote ligado por junção para fora mostra a mensagem com o caminho; Alt+Esquerda volta ao ponto de origem.
- CA-15.17 Encerrar o Mimic à força com servidores ativos: em até 3 segundos nenhum servidor existe; fechar um projeto libera a pasta dele.
- CA-15.18 Aplicar renomear, formatar e organizar importações em arquivos LF, CRLF e de fins de linha mistos altera só os bytes esperados.
- CA-15.19 Com um servidor de teste que nunca responde: a digitação mantém atraso de até 50 ms no percentil 95, a lista não abre, e F12 mostra "A inteligência de <linguagem> não está pronta" depois do tempo limite.
- CA-15.20 Enter no fim de uma linha sem lista aberta quebra a linha; com a lista aberta e item selecionado, aceita; Tab sem lista indenta; digitar "ação" com tecla morta com a lista aberta produz o texto certo.
- CA-15.21 Um erro e um aviso na mesma tela diferem pela forma do sublinhado e pela marca na margem; Ctrl+K Ctrl+I com o cursor no erro mostra a mensagem sem usar o mouse; F8 vai ao próximo problema.
- CA-15.22 Com dois projetos TypeScript abertos, as sugestões de cada um vêm do próprio projeto; com o segundo inativo há mais de 30 minutos, o servidor dele encerra e volta ao reativar.
- CA-15.23 O `node.exe` embutido, os executáveis do TypeScript 7 e os demais binários dos servidores rodam com o Smart App Control ligado, sem registro de bloqueio; o teste de configuração do executável (CA-G.6) confirma que o Mimic não aceita rodar como Node; se a fundação concluir que o executável original do Electron precisa ficar intacto, isso não se aplica e volta ao Eduardo como risco a aceitar.
- CA-15.24 Os projetos de teste com `node_modules` são montados sem rede, a partir de pacotes guardados no repositório de testes.

Fora de escopo: inteligência de Markdown e de SQL; cursor múltiplo; dicas embutidas no código (inlay hints); realce semântico; estrutura do arquivo (outline) e trilha de navegação; busca de símbolo no projeto; SQL com conexão ao banco; depurador; extensões; servidores instalados pelo usuário.

Decisões relacionadas: D-077, D-081, D-082, D-083, D-085, D-088, D-089.

## F-16 — Painel de contexto: task e PR

Decisões: D-078, D-079, D-084. Só leitura na v1.

Regras:
- R-16.1 Cada projeto pode ter uma task do ClickUp e uma PR em pauta. PR: a mais recente da branch atual, em qualquer estado (aberta, rascunho, mesclada, fechada). Task: descoberta pelo identificador no nome da branch, por um modelo escolhido nas configurações do projeto entre modelos prontos; o padrão é "tipo/identificador" (D-090): depois de `feature/`, `feat/`, `fix/`, `hotfix/` ou `incident/`, a sequência inicial de 7 a 12 letras minúsculas e dígitos; sem correspondência, o usuário vincula colando o endereço ou o identificador. O vínculo manual vence o modelo, é lembrado por branch e pode ser trocado ou desfeito ("Trocar task", "Desvincular desta branch"); vínculo de branch que não existe mais é limpo. O modelo fica só nos dados do Mimic. O identificador é validado por lista fechada de caracteres e tamanho antes de qualquer uso; endereço colado só é aceito de `app.clickup.com`, e dele se usa só o identificador.
- R-16.2 A barra de título mostra o chip de contexto com o identificador da task e o número da PR quando existem; sem nenhum, mostra "Vincular task". Clicar no chip ou Ctrl+Shift+K abre e fecha o painel, à direita, com as abas "Task" e "PR". Largura ajustável de 280 a 520 px; aberto ou fechado é lembrado por projeto.
- R-16.3 Aba Task: estado, identificador, prioridade, título, responsáveis, datas, lista e sprint, descrição, listas de verificação, subtarefas, campos personalizados, anexos (nome e tamanho) e todos os comentários, do mais recente ao mais antigo; e "Abrir no ClickUp", que abre o navegador padrão.
- R-16.4 Aba PR: estado, título, branches, autor, revisores e estado da revisão, verificações com o estado de cada uma, arquivos alterados (clicar abre o arquivo local, se existir) e comentários de revisão com arquivo e linha; e "Abrir no GitHub".
- R-16.5 Atualização: a PR é descoberta quando o projeto fica ativo pela primeira vez e a cada troca de branch, sem bloquear; para o projeto que já nasce ativo, depois que o Mimic está utilizável, nunca antes (essa consulta automática ao GitHub); a task é buscada quando o painel é aberto. Depois: pelo botão "Atualizar" e a cada 2 minutos, só para o projeto ativo, com a janela visível e o painel aberto, e uma vez ao voltar. O conteúdo fica só em memória, por projeto e branch: ao trocar de projeto aparece na hora o que já se tinha, com "atualizado há X". Resposta de um pedido antigo (branch ou projeto trocado no meio) é descartada. Um limitador único vale para todos os projetos. Com o limite do ClickUp atingido, espera o tempo indicado, com contagem regressiva e os botões desabilitados. Tempo limite por pedido ao ClickUp: 10 segundos. Teto por atualização: 6 pedidos; por resposta: 5 MiB. A atualização automática mantém rolagem, seções abertas e foco.
- R-16.6 Token do ClickUp: pedido num diálogo do Mimic com o campo "Token pessoal do ClickUp" (tipo senha, sem preenchimento automático, espaços removidos ao colar, formato conferido antes de enviar), validado na hora e guardado cifrado pela proteção de dados do Windows, num arquivo próprio só de segredo, sem cópia de segurança (D-086). Nenhum canal devolve o token à interface: ela só sabe se há token e o nome da conta. Nunca vai para arquivo de dados, log, mensagem de erro, variável de ambiente ou terminal; o campo não entra na recuperação de F-13. As configurações do Mimic têm a seção "ClickUp": sem token, "Informar token"; com token, "Conectado como <nome>", "Trocar token" e "Remover token", este com a confirmação "Remover o token do ClickUp? A aba Task de todos os projetos deixa de carregar até você informar outro. Os vínculos por branch são mantidos".
- R-16.7 GitHub: o Mimic usa o `gh` instalado e autenticado, sem guardar credencial e sem nunca pedir o token dele. O `gh` é iniciado por caminho absoluto resolvido fora das pastas de projeto, sem shell, com pasta de trabalho neutra e ambiente limpo; o Mimic lê a branch e o remoto pelo próprio leitor de git, valida host, dono e repositório e chama o `gh` com o repositório explícito, só com subcomandos de uma lista fechada, tempo limite de 10 segundos e saída validada. Hosts permitidos: `github.com`; outro host mostra "Repositório em host não permitido". Sem `gh`: "Instale o GitHub CLI para ver a PR"; sem login: "Autentique o GitHub CLI (`gh auth login`) para ver a PR".
- R-16.8 Segurança (D-086): a rede sai de um módulo único do processo principal, com destino fixo no código (`https://api.clickup.com/api/v2/`), só leitura, por operações nomeadas; redirecionamento é erro; o certificado é sempre validado; os cabeçalhos são só os necessários, com identificação `Mimic/<versão>`; ao ClickUp nunca vão nome de projeto nem de branch (a busca da PR envia o nome da branch ao GitHub). A interface continua sem acesso à rede. Tudo que vem de fora é conteúdo não confiável, no perfil "externo" (R-15.10): sem imagem e sem caminho relativo; todo campo é texto com limite; "Abrir no ClickUp" e "Abrir no GitHub" usam endereço montado pelo Mimic; caminho de arquivo da PR passa pelo confinamento. O conteúdo de terceiros fica numa área marcada com autor e origem, e pedidos do Mimic (token, confiança) nunca aparecem dentro dela. Conteúdo do painel nunca é enviado a terminal, agente, arquivo ou área de transferência por iniciativa do Mimic. Nada do conteúdo vai para disco nem para o log; e-mails não são exibidos. Uma regra automática de verificação falha se qualquer arquivo fora do módulo de rede importar cliente HTTP.
- R-16.9 Estados de cada aba, com texto: sem vínculo ("Nenhuma task ligada à branch <nome>", com o campo de vincular; "Nenhuma PR para a branch <nome>"; "Este repositório não está no GitHub"; "Este projeto não é um repositório git"); sem token ("Informe seu token do ClickUp para ver a task"); carregando (esqueleto, depois de 200 ms); erro sem conteúdo anterior, com o motivo e "Tentar de novo" ("Sem conexão com o ClickUp"; "O token do ClickUp foi recusado", com "Trocar token"; "Task <id> não encontrada ou sem acesso", com "Trocar task"; "Limite de pedidos atingido. Nova tentativa em N s"; "O ClickUp demorou demais para responder"; "Resposta inesperada do ClickUp"); conteúdo; e conteúdo com falha de atualização (o conteúdo fica, com a faixa "Não foi possível atualizar: <motivo>. Mostrando dados de há X").
- R-16.10 O painel funciona nas três visões e não tira o foco do editor nem do terminal ao atualizar.

- R-16.11 Chip: mostra o que existir (task, PR ou os dois), com no máximo 24 caracteres; painel aberto tem aparência pressionada com segundo sinal; com problema (token recusado, erro) ganha a exclamação com o motivo ao passar o mouse; projeto sem git não tem chip.
- R-16.12 Composição do painel: abas "Task" e "PR #<número>" à esquerda; "Atualizar" e fechar à direita; numa segunda linha fixa, "atualizado há X" e "Abrir no ClickUp" ou "Abrir no GitHub". O corpo rola na vertical; seções recolhíveis com o estado lembrado; comentários e arquivos em lotes de 30, com "Mostrar mais"; tabela e bloco de código rolam dentro do próprio bloco; imagem vira "Imagem: <nome> — abrir no ClickUp"; anexo mostra nome e tamanho. A aba PR mostra também o resumo "N arquivos · +X −Y", os comentários gerais e os resumos de revisão em ordem de tempo, os resolvidos recolhidos sob "N resolvidos"; arquivo que não existe localmente aparece sem aparência de link, com o motivo. A task mostra também a branch, o workspace e a lista. O estado usa quatro marcas próprias do Mimic (aberto, em andamento, concluído, fechado), nunca a cor vinda de fora. Datas no formato "14/11/2026 15:30", no fuso da máquina; tempos relativos "agora", "há N min", "há N h", "ontem"; prazo vencido com o texto "vencida".
- R-16.13 Foco: abrir o painel pelo teclado ou pelo chip leva o foco à aba ativa do painel; fechar devolve à origem; a aba que abre é a última usada no projeto.

Critérios de aceite (ClickUp substituído por um servidor de teste e `gh` por um substituto; ver a lacuna abaixo):
- CA-16.1 Numa branch `fix/86ajvrv2w-reserva`, com o modelo padrão, o chip mostra a task `86ajvrv2w`; com uma PR aberta para a branch, mostra também o número dela.
- CA-16.2 Clicar no chip abre o painel com a task completa: cada campo de R-16.3 aparece, a descrição em Markdown é formatada e um HTML na descrição aparece como texto.
- CA-16.3 A aba PR mostra cada campo de R-16.4; clicar num arquivo alterado abre a aba dele no editor.
- CA-16.4 Sem token, a aba Task pede o token; um token inválido é recusado com mensagem; um válido é guardado, e depois disso o texto do token não aparece em nenhum arquivo da pasta de dados nem no log, e não volta a ser exibido.
- CA-16.5 Com o servidor de teste respondendo sem conexão, 401, 404 e 429: cada caso mostra o motivo em pt-BR e a ação de R-16.9 ("Tentar de novo"; em 401, também "Trocar token"; em 429, os botões desabilitados com a contagem). Em 429 o Mimic não repete o pedido antes do tempo indicado; depois de um 401, não faz novo pedido até o token ser trocado, e nenhum diálogo abre sozinho.
- CA-16.6 Trocar de branch pelo terminal atualiza a task no chip em até 2 segundos (sem rede) e a PR no chip e o conteúdo do painel em até 5 segundos com os substitutos respondendo na hora.
- CA-16.7 Sem `gh` no PATH (simulado), a aba PR mostra a instrução; a aba Task continua funcionando.
- CA-16.8 Com o modelo "nenhum" ou numa branch que não casa, "Vincular task" aceita um endereço do ClickUp e um identificador; o vínculo continua depois de reabrir o Mimic.
- CA-16.9 Com o painel aberto e o foco no terminal, a atualização automática não tira o foco nem interrompe a digitação.
- CA-16.10 Durante o uso do painel, as únicas conexões dos processos do Mimic são para o destino do ClickUp e as feitas pelo `gh`.

- CA-16.11 Branch com `..%2F`, `?`, `#`, espaço, começando por `-` e com 300 caracteres: nenhum pedido sai, o chip mostra "Vincular task" e o `gh` não recebe o nome como opção. Servidor de teste devolvendo redirecionamento para outro endereço: o segundo endereço recebe zero pedidos. Endereço colado de `app.clickup.com.outro.com` é recusado.
- CA-16.12 Na cópia de uso diário, alterar dados e variáveis de ambiente para apontar outro destino não muda o destino das chamadas; o substituto de teste não existe nela.
- CA-16.13 Token-canário informado no diálogo, com e sem caracteres inválidos, e com o servidor de teste devolvendo 401 e 500 com o token no corpo: o marcador não aparece em arquivo de dados, log, texto da interface, mensagem de erro nem em nenhuma mensagem do processo principal para a interface. Depois de "Remover token", o arquivo de segredo não existe.
- CA-16.14 Servidor de teste devolvendo o arquivo malicioso de CA-11.3 em descrição, comentário, título, nome de anexo, nome de verificação e caminho de arquivo, além de sequências de escape de terminal: nada executa, nenhuma requisição, nenhum arquivo local é lido, nenhum clique abre arquivo fora do projeto, nada chega a nenhum terminal e a barra de título mostra texto.
- CA-16.15 Canários de `gh.exe` e `git.exe` na raiz do projeto e `.git/config` com comandos: abrir o projeto e o painel não cria canário; o substituto do `gh` registra pasta de trabalho neutra e repositório explícito.
- CA-16.16 Falhas: servidor de teste com 500, resposta malformada, resposta de 50 MB e sem responder por 15 segundos; `gh` com código de erro, saída inválida e sem responder: cada caso mostra o motivo em pt-BR, a memória fica dentro do teto e o conteúdo anterior continua na tela com a faixa.
- CA-16.17 Task com 500 comentários: o painel mostra os 30 mais recentes e "Mostrar mais"; a contagem de pedidos por atualização fica dentro do limite registrado.
- CA-16.18 Trocar de branch durante o carregamento não mostra a task da branch anterior; com dois projetos, só o ativo atualiza a cada 2 minutos; com a janela minimizada, nenhum pedido sai.
- CA-16.19 Sem internet, o Mimic abre dentro do tempo de CA-G.4 e o painel mostra "Sem conexão".
- CA-16.20 Uma PR mesclada aparece com a marca "mesclada"; "Desvincular desta branch" tira a task e ela não volta sozinha.

Lacuna declarada: os testes automatizados usam substitutos. A conferência com o ClickUp e o GitHub reais depende do token do Eduardo, que ele informa no próprio Mimic; até isso acontecer, o painel não é chamado de pronto. Limites de pedidos do plano do workspace e campos disponíveis são conferidos nesse momento.

Fora de escopo: mudar estado, comentar, lançar horas ou qualquer escrita no ClickUp; comentar, aprovar ou mesclar a PR; ver as diferenças da PR; várias tasks por branch; outros gerenciadores de tarefas; o painel do Kaiser.

Decisões relacionadas: D-004, D-078, D-079, D-081, D-084, D-086, D-088, D-089, D-090.

## Requisitos gerais

- RG-1 Rede só com destino nomeado: a única rede feita pelo Mimic é a do painel de contexto (F-16): `api.clickup.com`, pelo processo principal, e `github.com` e `api.github.com`, pelo `gh`. Os servidores de linguagem não fazem rede; o código da própria pasta, executado em projeto confiável, fica fora desta regra, como os programas dos terminais. Fora isso, os processos do Mimic (principal, interface, auxiliares e o de terminais) não fazem conexão de saída nem escutam porta, inclusive local. Sem telemetria, relatório de falha, corretor ortográfico online, atualização automática ou recurso carregado por endereço. Ficam fora da regra os programas que rodam nos terminais e o navegador aberto por ação do usuário. Exceções só fora do uso diário: a instalação de dependências usa rede; o modo de desenvolvimento e os testes abrem portas locais (servidor de desenvolvimento e depuração usada pelo Playwright). A cópia de uso diário não tem outra exceção além do painel de contexto.
- RG-2 Segurança (D-050, D-051): a interface não tem acesso direto ao sistema; toda mensagem entre processos é validada; leitura e escrita só dentro das pastas dos projetos abertos, pelo caminho real, com uma exceção nomeada: leitura das bibliotecas do próprio Mimic (R-15.14); conteúdo de arquivo, nomes e saída de terminal nunca são interpretados como HTML ou código da interface; sem confiança concedida pelo usuário para aquela pasta, abrir ou exibir nunca executa nada que venha dela; com confiança, só os pontos de R-15.8 executam; fechar um projeto revoga o acesso às pastas dele.
- RG-3 Desempenho de partida: com 3 projetos gravados, o Mimic fica utilizável (árvore do projeto ativo desenhada e editor aceitando foco) em menos de 3 segundos.
- RG-4 Robustez: falha num projeto, arquivo ou terminal não derruba o Mimic. Erro inesperado mostra mensagem e vai para o log local (D-049), que nunca contém conteúdo de arquivo, entrada ou saída de terminal, área de transferência nem variáveis de ambiente.
- RG-5 Uma só instância por pasta de dados: abrir de novo traz a janela para a frente. Argumentos de linha de comando são ignorados; a cópia de uso diário encerra se for iniciada com opções de depuração remota. Iniciado como administrador, o Mimic mostra "Administrador" na barra de título, porque terminais e agentes herdam o privilégio. Uso diário, desenvolvimento e testes têm pastas de dados e travas separadas (D-049).
- RG-6 Dados do Mimic conforme D-049: versionados, migrados, com cópia boa anterior.
- RG-7 Entrega (D-054): a v1 é uma cópia de uso diário fora da pasta de desenvolvimento, aberta por atalho, com o nome Mimic no título e o ícone da D-042 na janela e no atalho, nos tamanhos de 16, 32, 48 e 256 px.
- RG-8 Dependências (D-044, D-051): instalação reprodutível, só binários pré-compilados, auditoria sem vulnerabilidade alta ou crítica, licenças conferidas.

Critérios de aceite:
- CA-G.1 Rede só para o destino nomeado: (a) a suíte ponta a ponta inteira roda com um filtro que cancela e conta toda requisição que não seja do próprio aplicativo nem dos destinos de F-16 (substituídos por um servidor de teste), e a contagem é zero; durante a suíte inteira (excluída a porta de depuração usada pelo Playwright), um monitor do sistema registra conexões e portas por processo de toda a árvore do Mimic, e a contagem é zero; (b) durante o roteiro de aceite, fora dos passos de F-16 os processos do Mimic não têm conexão aberta nem porta em escuta, e nos passos de F-16 só para os destinos nomeados.
- CA-G.2 Um teste por canal entre processos: sucesso, entrada inválida, campo desconhecido, projeto inexistente ou fechado, caminho fora do projeto, recurso inexistente. Um teste falha se existir canal fora do inventário. Pedidos forjados com `..`, junção para fora, caminho de rede, prefixo de dispositivo, nome reservado, fluxo alternativo, nome curto, prefixo parecido e troca por junção entre validação e abertura são recusados sem acesso de rede.
- CA-G.3 O corpus de nomes hostis (CA-02.7), o conteúdo com HTML e a saída de terminal com HTML aparecem como texto em árvore, aba, tooltip, barra de título, barra de status e mensagens de erro.
- CA-G.4 Partida: do início do processo à marca "pronto", 10 execuções quentes, percentil 90 abaixo de 3 segundos; a partida fria é registrada à parte.
- CA-G.5 Com o Mimic aberto, executá-lo de novo com `C:\Windows --remote-debugging-port=9222` não cria janela, não abre projeto e não abre porta, e a janela existente é restaurada e focada. Com o Mimic fechado, iniciar a cópia de uso diário com `--remote-debugging-port=9222` ou `--inspect` não deixa porta aberta.
- CA-G.6 Um teste lê a configuração efetiva de cada janela e as travas do executável e falha se o isolamento estiver diferente do definido na D-051 (se a fundação concluir que o executável original do Electron precisa ficar intacto, o teste confere só as janelas e a ausência das travas entra nos riscos aceitos, D-072); na interface, `require`, `process` e o canal bruto de mensagens não existem.
- CA-G.7 Arrastar um `.html` para a janela não navega; link com nova janela, abertura por script e mudança de endereço injetados em teste não abrem nem navegam.
- CA-G.8 Provocar um erro ao salvar um arquivo com o marcador `SEGREDO-CANARIO`, com o mesmo marcador digitado no terminal e numa variável de ambiente: o marcador não aparece em nenhum arquivo da pasta de dados, exceto na cópia de recuperação de F-13.
- CA-G.9 Dados do Mimic: arquivo de 0 byte ou truncado com cópia boa íntegra recupera sem perda; um projeto com cor inválida recebe a próxima cor e os demais ficam; arquivo de versão mais nova não é sobrescrito e o Mimic avisa; valores hostis (caminho `C:\`, cor com texto de estilo, nome de 1 MB, janela absurda) são ignorados com aviso; migração testada a partir de cada versão anterior.
- CA-G.10 Nenhum teste automatizado toca `%APPDATA%\Mimic`; a suíte roda com o Mimic de uso diário aberto.
- CA-G.11 Entrega: pelo atalho, o Mimic abre com o Smart App Control ligado, com o título e o ícone corretos, e o log de integridade de código do Windows não registra bloqueio.
- CA-G.12 A ponte de teste não existe no build de uso diário (um teste prova).
- CA-G.13 Cada critério de aceite desta spec, cláusula por cláusula, está mapeado a um teste nomeado; um teste falha se houver critério sem teste. Os fluxos críticos da verificação de entrega incluem: não perder texto, não deixar processo órfão, confinamento de caminho, Markdown inerte, modo restrito sem execução, token sem vazamento e alteração em vários arquivos. Os de roteiro manual (CA-05.17, suspender e retomar, segundo monitor, desligamento do Windows) são executados pela sessão quando possível ou declarados como lacuna.

Critérios complementares (regras já escritas que não tinham critério):
- CA-C.1 Salvar preserva o atributo oculto; salvar um arquivo aberto por um link grava no alvo e o link continua sendo link; Ctrl+S durante uma gravação automática resulta em uma segunda gravação com o texto mais recente, sem cruzamento.
- CA-C.2 Projeto indisponível: com a pasta de volta, "Tentar de novo" o torna disponível; "Remover da lista" tira o projeto e guarda nome e cor; abrir uma pasta sem permissão de leitura mostra o aviso de acesso negado e não cria projeto.
- CA-C.3 Na árvore, `arquivo2` vem antes de `arquivo10`; um arquivo oculto e um ignorado pelo git aparecem; uma pasta `.git` dentro de subpasta não aparece.
- CA-C.4 As pastas abertas da árvore continuam abertas depois de trocar de projeto e voltar; uma pasta com leitura negada mostra "Acesso negado"; renomear um arquivo mudando só a caixa aparece na árvore em até 2 segundos.
- CA-C.5 Um arquivo de cada uma das 12 linguagens de R-03.2 abre com realce e com o nome da linguagem na barra de status; numa linha com tabulação e emoji, a coluna mostrada segue R-03.13.
- CA-C.6 Ligar o salvamento automático com duas abas sujas grava as duas; desligar 500 ms depois de uma tecla não grava.
- CA-C.7 Recarga de aba limpa: com o cursor na linha 40, coluna 5, e a alteração externa na linha 10, o cursor continua em 40:5 e a primeira linha visível é a mesma; se o arquivo passou a ter 20 linhas, o cursor vai para o fim.
- CA-C.8 Clicar num arquivo removido depois de listado mostra o aviso de falha ao abrir, sem aba vazia; com disco cheio injetado, salvar mostra a faixa com o motivo "disco cheio"; um arquivo de 60 MiB não abre e mostra o aviso com "Mostrar no Explorer".
- CA-C.9 Localizar com o cursor depois da primeira ocorrência começa na segunda; "acao" não encontra "ação".
- CA-C.10 A suíte roda o shell sem perfil, com um teste de fumaça usando o perfil real; com o PATH simulado sem `pwsh`, o terminal abre o Windows PowerShell e CA-05.10 vale nele.
- CA-C.11 Com a perda do contexto gráfico do terminal provocada em teste, o terminal volta a desenhar sem perder a saída.
- CA-C.12 Com o executável do shell inexistente (injetado), a aba mostra a mensagem com "Tentar de novo"; criar e fechar 20 terminais em sequência rápida não gera erro nem deixa processo.
- CA-C.13 Depois de 12.000 linhas impressas, as 10.000 últimas estão na rolagem; durante uma rajada de 1 milhão de linhas, Ctrl+C interrompe em até 2 segundos e a memória fica dentro do teto registrado.
- CA-C.14 Barra de branch: com o PATH simulado sem git mostra "git não encontrado"; com repositório corrompido ou git que não responde em 3 segundos mostra "git indisponível"; com merge em andamento mostra o formato de R-10.2.
- CA-C.15 Um erro injetado na interface mostra a tela "Algo deu errado"; "Recarregar a interface" traz o diálogo de recuperação com o texto não salvo e os terminais com a saída recente; o arquivo de log existe depois de um erro e é rotacionado ao passar de 5 MB.
- CA-C.16 Dados do Mimic: antes de migrar para uma versão nova do formato fica uma cópia da versão anterior; a cópia anterior do Mimic, ao encontrar dados de versão mais nova, carrega a cópia da versão que conhece e não grava por cima dos dados novos.

Critérios complementares da versão 3 (regras de F-06, F-15 e F-16 que não tinham critério):
- CA-D.1 Visões: criar um terminal estando em Editor muda para Terminal; em Dividir nada muda; fechar a última aba em visão Terminal não move o foco; "Recuperar" de F-13 em visão Terminal muda para Editor; Ctrl+' com o foco na árvore vai ao editor.
- CA-D.2 Divisória de Dividir por teclado: setas movem em passos de 16 px, Home e End vão aos limites de 320 px, duplo clique divide ao meio. Durante o arrasto, a ponte de teste conta no máximo um redimensionamento do terminal a cada 100 ms; um terminal escondido recebe zero e, ao reaparecer, um.
- CA-D.3 Visão, árvore por visão, painel aberto e largura, e divisória continuam depois de reabrir o Mimic e depois de fechar e reabrir o projeto; valores hostis nesses campos dos dados voltam ao padrão.
- CA-D.4 F6 passa pela barra de título (seletor e chip) e pelo painel de contexto quando aberto; seletor e chip respondem ao clique sem arrastar a janela; sem aba e sem terminal, a barra de título mostra só "Mimic" e o projeto.
- CA-D.5 Confiança: a faixa só aparece em projeto com ESLint, Tailwind, TypeScript próprio ou ambiente de Python; "Manter restrito" esconde a faixa e é lembrado; a confiança continua depois de reabrir o Mimic; abrir como projeto uma subpasta de pasta confiável começa restrito; iniciado como administrador, um projeto confiável fica restrito; no diálogo, o foco começa em "Não confiar" e um Enter nos primeiros 500 ms não confia.
- CA-D.6 Controle positivo dos canários: em pasta confiável, os canários da configuração do ESLint, do Tailwind e do TypeScript do projeto disparam; os de `gh.exe`, `git.exe`, `node.exe`, `npm.cmd`, `python.exe` e `pwsh.exe` na raiz não disparam nem em pasta confiável. A ausência só é afirmada depois de todos os servidores chegarem a "pronto".
- CA-D.7 Estado do servidor: a barra mostra "iniciando" até "pronto"; com o servidor parado, a contagem de problemas mostra "—"; clicar no estado lista os servidores do arquivo com "Reiniciar"; com o teto de memória reduzido por configuração de teste, o servidor reinicia uma vez com o aviso e na segunda fica "parado por memória".
- CA-D.8 Um `.ts` de 6 MB (somente leitura) não gera nenhum pedido ao servidor; numa aba suja, em conflito ou apagada no disco, as sugestões usam o texto da aba.
- CA-D.9 Com o salvamento automático ligado: aplicar uma correção rápida e formatar resultam em uma gravação cada, sem conflito nem recarga; renomear em dois arquivos deixa os dois corretos em disco.
- CA-D.10 Alterar o `tsconfig.json` de um projeto (ativar uma regra mais rígida) faz os problemas mudarem em até 10 segundos, sem ação do usuário. Com a rajada de CA-02.5 e o servidor de TypeScript ativo, a digitação mantém o atraso do critério.
- CA-D.11 Informação pelo mouse abre depois de 400 ms e fecha com Esc; a ajuda de parâmetros abre ao digitar "(" e marca o parâmetro atual; com sugestões, ajuda e informação abertas, cada Esc fecha uma, nessa ordem; Tab com a lista aberta aceita o item.
- CA-D.12 Ir para o tipo e para a implementação pelo menu de contexto abrem o arquivo certo; Ctrl+clique vai para a definição; aceitar uma sugestão com importação acrescenta a linha de importação; cada item do menu de contexto de R-15.21 executa a ação ou aparece desabilitado com o motivo.
- CA-D.13 Renomear: o campo abre com o nome selecionado; Esc cancela sem alterar; nome igual não envia; numa palavra-chave, "Este elemento não pode ser renomeado". Ctrl+ponto sem correção mostra "Nenhuma correção disponível aqui". Shift+F12 sem uso mostra "Nenhuma referência encontrada".
- CA-D.14 Formatar: num projeto sem Prettier, Shift+Alt+F formata e um Ctrl+Z desfaz tudo; com Prettier no `package.json`, mostra a mensagem e não altera; em `.xyz`, "Não há formatador"; em aba somente leitura, nada.
- CA-D.15 Projetos de teste: sem `node_modules` (sugestões do próprio projeto funcionam e importações de pacotes aparecem como erro); arquivo fora do `tsconfig` (tem sugestões); dois `tsconfig` em subpastas (cada arquivo segue o seu); em projeto confiável com TypeScript próprio na faixa, o estado mostra a versão do projeto, e em modo restrito, a embutida.
- CA-D.16 Encerrar à força o servidor do projeto X não muda o estado do servidor do projeto Y; a contagem de problemas é a do projeto ativo; depois de "Recarregar a interface", as sugestões voltam sem reabrir os arquivos.
- CA-D.17 Servidor de teste devolvendo HTML, link `javascript:` e imagem remota em rótulo de sugestão, mensagem de problema e título de correção: tudo aparece como texto e nenhuma requisição sai.
- CA-D.18 Token: num terminal novo e no ambiente recebido pelo substituto do `gh`, o token não aparece; "Trocar token" substitui o anterior e o painel volta a carregar; os testes usam um arquivo de segredo na pasta de dados temporária, nunca o do uso diário.
- CA-D.19 Substituto do ClickUp devolvendo campo ausente, nulo e desconhecido: o painel mostra o que há, sem erro. Os dados do substituto vêm de respostas reais gravadas e anonimizadas, com a origem registrada no repositório de testes.
- CA-D.20 Painel: "carregando" aparece depois de 200 ms; "atualizado há X" muda de "agora" para "há 1 min"; o botão "Atualizar" fica bloqueado enquanto corre; a atualização automática (intervalo reduzido por configuração de teste) não move a rolagem nem fecha seções; a largura vai de 280 a 520 por arrasto e por teclado; fechar pelo teclado devolve o foco ao terminal de onde saiu.
- CA-D.21 PR: sem login no `gh`, sem PR para a branch, repositório em host não permitido e repositório sem remoto mostram cada um o texto de R-16.7 ou R-16.9; com duas PRs para a branch, aparece a mais recente; um `gh` que não responde é encerrado em 10 segundos e não deixa processo.
- CA-D.22 Vínculo: uma task vinculada à mão na branch A não aparece na branch B e volta em A; em HEAD destacado o chip mostra só a PR ou nada; apagar a branch remove o vínculo guardado.
- CA-D.23 Painel, composição: os campos de R-16.12 aparecem (branch, workspace, lista, resumo de alterações, comentários gerais, "N resolvidos"); prazo vencido mostra "vencida"; datas no formato definido; e-mails não aparecem; os cabeçalhos recebidos pelo servidor de teste são exatamente os de R-16.8; o chip com nome longo corta em 24 caracteres.
- CA-D.24 Roteiros com serviços reais, executados pela sessão quando o Eduardo informar o token no Mimic, ou declarados como lacuna: task real com cada campo de R-16.3; PR real com cada campo de R-16.4; conexões do `gh` só para `github.com` e `api.github.com` (CA-16.10).

## Arquitetura

Decisões: D-085 (arquitetura da inteligência), D-086 (segurança do painel), D-087 (layout e contraste), D-088 (telas da inteligência e do painel), D-083, D-084, D-072 (ajustes da conferência), D-044 (versões e binários), D-045 (processos), D-046 (árvore de processos), D-048 (gravação), D-049 (dados), D-050 (contrato e caminhos), D-051 (segurança), D-052 (observador e git), D-053 (testes), D-054 (uso diário), D-055 (pontos de extensão).

Resumo: Electron 45 + React + TypeScript; CodeMirror 6; xterm.js + node-pty; @parcel/watcher. Processo principal (janela, dados, arquivos, observador, git, regras), processo utilitário de terminais e interface isolada. Dados em JSON versionado em `%APPDATA%\Mimic`.

A fundação (primeiro plano) prova, com resultado registrado em `decisoes.md`, o que a prova de 2026-11-11 não cobriu: node-pty dentro do processo utilitário; encerramento de árvore por Job Object; carga de 15 terminais com o teto de memória; programa de tela cheia; executável empacotado com ícone próprio sob o Smart App Control; Playwright abrindo o aplicativo; preservação de fim de linha por linha no editor; travas do executável junto com o Smart App Control e o Playwright; detecção de processos descendentes com o custo medido para 15 terminais; se fechar o terminal já derruba a árvore npm → cmd → node sem Job Object; a inteligência de linguagem ponta a ponta (cliente no editor, servidor de TypeScript rodando no `node.exe` embutido, tempo até a primeira sugestão e memória, num projeto real do Eduardo), incluindo renomear e correções rápidas. A inteligência tem um plano de prova próprio, descartável, feito antes de qualquer tela do editor, com o critério de aprovação escrito antes de rodar: `node.exe` embutido com as travas ligadas; o servidor do TypeScript 7 entregando os recursos de R-15.2; dois servidores no mesmo arquivo; pedidos do servidor respondidos pela camada do Mimic; edição de servidor em arquivo de fins de linha mistos; queda e reconexão; memória e número de processos com 5 projetos; encerramento à força sem servidor órfão; um canário por vetor do modo restrito; cada binário sob o Smart App Control; PowerShell pelo `pwsh` da Store; rede zero na árvore de processos; armazenamento cifrado do token; `gh` com repositório explícito devolvendo os campos de R-16.4; TLS com os antivírus ligados. F-15 é entregue em fatias: TypeScript básico; navegação, renomear e correções; JSON, CSS, HTML e YAML; lista de problemas; Python e PowerShell; confiança, ESLint e Tailwind. Resultado negativo em qualquer item volta ao Eduardo antes de seguir.

O primeiro plano também registra em `decisoes.md`, com alternativa e custo de reverter: empacotador do executável, onde mora cada estado da interface, renderizador de Markdown, biblioteca de validação, abordagem de estilo e registro de atalhos por contexto. E cria: `README.md` com pré-requisitos e versões, preparo do zero com um comando e script de checagem do ambiente; `.gitattributes`, `.gitignore` e `.editorconfig`; e a barreira local de commit (lint, tipos e unitários) em ganchos versionados do git.

## Verificação adaptada a aplicativo desktop (pendente de aprovação nominal do Eduardo)

Os padrões da skill foram escritos para sistemas web. Proposta de equivalência, que só vale depois de ele aprovar citando o item:
- Larguras de 360, 768, 1280 e 1920 → janela mínima de 800 por 500, verificada em 800, 1280 e 1920 e em escala de 100, 125 e 150 por cento (CA-06.6).
- Rota de API → canal de mensagem entre processos, mais telas e diálogos (CA-G.2).
- Banco de dados e migrations → arquivos de dados do Mimic e bytes dos arquivos do projeto (RG-6, CA-G.9).
- Seed → dados de teste gerados por script (D-053).
- Perfis e login → usuário único; não se aplica.
- Erros HTTP → lista de motivos em pt-BR (seção "Vocabulário e estados") e, no painel de contexto, os motivos de R-16.9.
- Duas abas ou sessões → segunda instância (CA-G.5).
- Fluxos críticos → não perder texto, não deixar processo órfão, confinamento de caminho, Markdown inerte.
- Alvo de toque de 44 px, URL e botão voltar, breadcrumbs → não se aplicam.

## Riscos aceitos e limitações conhecidas

- Sem assinatura de código, um processo do próprio usuário, inclusive um agente, pode alterar o Mimic. Nenhuma regra da v1 protege o Mimic do que roda no terminal.
- Sem atualização automática, correções do Electron dependem de reconstrução manual.
- O salvamento automático grava estados intermediários e reinicia servidores com recarga automática; há o interruptor.
- Arquivos fora de UTF-8 não são editáveis.
- A substituição atômica troca a identidade do arquivo (hardlink e fluxos alternativos se perdem); há uma janela de milissegundos entre conferir o disco e gravar.
- O terminal segura a pasta do projeto enquanto vive: não dá para renomeá-la ou apagá-la por fora.
- Hardlink para fora do projeto não é detectável.
- Em projeto confiável, qualquer alteração na pasta (pull, agente, dependência) passa a executar sem nova pergunta, com as permissões do usuário. Os servidores de linguagem não têm isolamento: rodam com acesso total do usuário a disco.
- O token do ClickUp fica legível por qualquer programa que rode como o usuário, inclusive agentes no terminal, e dá acesso de leitura e escrita a todos os workspaces da conta, embora o painel só leia. Troca forçada de senha do Windows pode invalidar o token guardado.
- Com uma visão por vez, abrir um arquivo a partir do painel ou de um problema tira o terminal da tela; o seletor mostra o que acontece no lado escondido.
- A v1 embute cerca de dez servidores de linguagem e um `node.exe`; cada atualização repete as provas do Smart App Control, e sem atualização automática o TypeScript embutido envelhece em relação aos projetos.
- Caminhos acima de 260 caracteres dependem da configuração do Windows (hoje desligada).
- Os ganchos e a barra de status do Orca na configuração do Claude Code rodam também nos terminais do Mimic.
- Dois antivírus de terceiros estão ativos na máquina; os números de desempenho são medidos com eles ligados.
- O "Acesso controlado a pastas" do Windows está desligado hoje; se for ligado, um aplicativo sem assinatura pode ser impedido de gravar na Área de Trabalho, onde ficam os projetos. É reconferido antes da entrega.

## Fora de escopo da v1

Agentes integrados, Ask Kaiser, Kaiser na interface, escrita no ClickUp e no GitHub (o painel de F-16 é só leitura), aba de git, modos Profissional e Pessoal, várias pastas por projeto, contexto do projeto, contas, navegador embutido, tarefas agendadas (entregas seguintes); busca no conteúdo do projeto, operações de arquivo pela árvore, Git Bash, restauração de abas e terminais; depurador, extensões; instalador, assinatura de código e atualização automática; linha de comando `mimic <pasta>`; visualizador de imagem.
