# Spec — primeira entrega

Estado: RASCUNHO. Não aprovada. Pendências: nome do produto (D-011), o que são "specs" no preview (D-027), caça de gaps pelos agentes (fase 3) e aprovação do Eduardo.

Escopo: D-007, ampliado por D-019 (salvamento automático, branch atual, ações na barra de projetos, configuração de ícones, preview de Markdown). Usuário único (D-001), sem papéis: tudo abaixo é feito pelo dono da máquina. Windows 11, local (D-009).

Vocabulário: **projeto** é uma pasta do disco aberta na IDE. **Projeto ativo** é o que está visível. **Aba** é um arquivo aberto no editor. **Arquivo sujo** é aba com alteração não salva.

## F-01 — Projetos abertos

Regras:
- R-01.1 Vários projetos ficam abertos ao mesmo tempo numa única janela; exatamente um é o ativo.
- R-01.2 Trocar o projeto ativo troca árvore, abas e terminais visíveis. Nada do projeto anterior é fechado: abas, texto não salvo, posição do cursor e terminais continuam como estavam.
- R-01.3 A mesma pasta não abre duas vezes; tentar abrir uma pasta já aberta ativa o projeto existente. A comparação ignora maiúsculas/minúsculas e barra final.
- R-01.4 Cada projeto recebe uma cor da paleta ao ser aberto (D-016) e é identificado no trilho por um ícone com as duas primeiras letras do nome da pasta; o nome completo aparece ao passar o mouse e na barra de título.
- R-01.5 A lista de projetos abertos, a ordem e a cor de cada um são gravadas e voltam ao reabrir a IDE. Abas e terminais não voltam (D-007).
- R-01.6 Fechar um projeto encerra os terminais dele e fecha as abas dele.
- R-01.7 Um projeto com terminal em execução que não é o ativo mostra um indicador no trilho.

Estados: sem projeto (tela inicial com a ação "Abrir projeto") → um ou mais projetos, um ativo. Fechar o ativo ativa o vizinho; fechar o último volta à tela inicial.

Erros:
- Pasta gravada não existe mais ao reabrir → o projeto aparece marcado como indisponível, com a mensagem "A pasta <caminho> não foi encontrada" e as ações "Remover da lista" e "Tentar de novo". Não é removido sozinho.
- Sem permissão de leitura na pasta → o projeto não abre; mensagem "Não foi possível ler <caminho>: acesso negado".
- Arquivo de estado da IDE corrompido → a IDE abre na tela inicial, guarda uma cópia do arquivo corrompido e avisa "A lista de projetos não pôde ser lida e foi reiniciada".

Critérios de aceite:
- CA-01.1 Dado nenhum projeto aberto, quando escolho uma pasta em "Abrir projeto", então ela aparece no trilho, vira o projeto ativo e a árvore mostra o conteúdo dela.
- CA-01.2 Dados os projetos X e Y abertos, com um arquivo sujo e um terminal rodando em X, quando ativo Y e volto para X, então o texto não salvo, a posição do cursor e a saída do terminal de X estão intactos, incluindo o que o terminal imprimiu enquanto X estava em segundo plano.
- CA-01.3 Dado o projeto X aberto, quando abro a mesma pasta de novo (inclusive com caixa diferente no caminho), então nenhum projeto novo é criado e X fica ativo.
- CA-01.4 Dados três projetos abertos, quando fecho e reabro a IDE, então os três voltam na mesma ordem e com as mesmas cores, sem abas e sem terminais.
- CA-01.5 Dado um projeto cuja pasta foi apagada com a IDE fechada, quando reabro a IDE, então ele aparece como indisponível com a mensagem e as duas ações, e os outros projetos funcionam normalmente.
- CA-01.6 Dado um projeto com arquivo sujo, quando peço para fechá-lo, então a IDE pergunta o que fazer (F-03, R-03.6) antes de fechar.
- CA-01.7 Dado um projeto em segundo plano com um comando em execução no terminal, então o ícone dele no trilho mostra o indicador; quando o comando termina, o indicador some.
- CA-01.8 Dado um projeto com terminais em execução, quando o fecho, então os processos desses terminais deixam de existir no sistema.

Fora de escopo: várias janelas; interface para várias pastas num mesmo projeto (entrega 3; o projeto já é gravado como lista de pastas, D-023); reordenar à mão; projetos recentes.

Decisões relacionadas: D-007, D-014, D-016.

## F-02 — Árvore de arquivos

Regras:
- R-02.1 Mostra pastas e arquivos do projeto ativo, pastas antes de arquivos, em ordem alfabética sem diferenciar maiúsculas. Arquivos ocultos e ignorados pelo git aparecem (a IDE não filtra nada), exceto a pasta `.git`.
- R-02.2 Pastas abrem e fecham com clique; o conteúdo de uma pasta só é lido quando ela é aberta.
- R-02.3 Clicar num arquivo abre uma aba (F-03) ou ativa a aba já aberta dele.
- R-02.4 Mudanças feitas fora da IDE (arquivo criado, apagado ou renomeado por terminal, agente ou outro programa) aparecem na árvore sem ação do usuário, em até 2 segundos.
- R-02.5 O estado aberto/fechado das pastas é mantido ao trocar de projeto e voltar.
- R-02.6 O arquivo da aba ativa fica destacado na árvore.
- R-02.7 Cada arquivo tem um ícone que identifica a linguagem ou tecnologia, como é padrão nas IDEs, na árvore e na aba do editor. O ícone é escolhido pelo nome e pela extensão: `.jsx` usa o símbolo do React em azul-claro e `.tsx` o mesmo símbolo em azul-escuro; TypeScript, JavaScript, JSON, HTML, CSS, Markdown, SQL, YAML, Python, shell e PowerShell têm ícone próprio, assim como arquivos conhecidos pelo nome (`package.json`, `vite.config.*`, `tsconfig.json`, `.gitignore`, `.env`, `Dockerfile`, `README.md`). Tipo desconhecido usa um ícone genérico de arquivo.
- R-02.8 Pastas usam ícone de pasta fechada e de pasta aberta, conforme o estado.
- R-02.9 Os ícones vêm de um conjunto de código aberto cuja licença permita o uso; a licença é conferida antes de entrar no repositório.

Erros: pasta sem permissão de leitura → aparece na árvore e, ao abrir, mostra "Acesso negado" no lugar do conteúdo.

Critérios de aceite:
- CA-02.1 Dado um projeto com pastas e arquivos, quando ele é ativado, então a raiz aparece ordenada (pastas primeiro) e `.git` não aparece.
- CA-02.2 Dada uma pasta fechada, quando clico nela, então o conteúdo aparece; quando clico de novo, some.
- CA-02.3 Dado o projeto aberto, quando crio, apago ou renomeio um arquivo pelo terminal numa pasta que está aberta na árvore, então a árvore reflete a mudança em até 2 segundos.
- CA-02.4 Dada uma pasta `node_modules` com mais de 10 mil entradas, quando a abro, então a IDE continua respondendo (rolagem e cliques em menos de 100 ms) e a pasta é listada.
- CA-02.5 Dado um `npm install` rodando no terminal do projeto, então a interface continua respondendo durante a instalação.

- CA-02.6 Dados os arquivos `App.jsx`, `App.tsx`, `server.ts`, `main.js`, `package.json`, `vite.config.ts` e `notas.xyz`, então cada um mostra o ícone da sua tecnologia na árvore e na aba (React azul-claro, React azul-escuro, TypeScript, JavaScript, npm, Vite) e `notas.xyz` mostra o ícone genérico.
- CA-02.7 Dada uma pasta fechada, então ela mostra o ícone de pasta fechada; ao abri-la, o de pasta aberta; ao fechá-la, volta.

Fora de escopo: criar, renomear, mover e excluir pela árvore; arrastar; busca na árvore; ícone próprio por nome de pasta (`src`, `test`); ícone de tecnologia no trilho de projetos; marcas de git.

Decisões relacionadas: D-007, D-017.

## F-03 — Editor e abas

Regras:
- R-03.1 Cada projeto tem o próprio conjunto de abas. O mesmo arquivo abre em uma aba só.
- R-03.2 Realce de sintaxe escolhido pela extensão, no mínimo para: TypeScript, JavaScript, TSX/JSX, JSON, HTML, CSS, Markdown, SQL, YAML, Python, shell e PowerShell. Extensão desconhecida abre como texto puro.
- R-03.3 Salvar com Ctrl+S grava a aba ativa. A gravação preserva a codificação UTF-8 (com ou sem BOM, como o arquivo estava) e o tipo de fim de linha do arquivo (LF ou CRLF). Arquivo novo em pasta sem padrão detectável usa LF.
- R-03.4 A gravação é atômica: ou o arquivo fica com o conteúdo novo inteiro, ou fica como estava.
- R-03.5 Aba com alteração não salva mostra o marcador de arquivo sujo; a barra de status informa quantos arquivos sujos o projeto ativo tem.
- R-03.6 Fechar aba suja, fechar projeto com aba suja ou fechar a IDE com qualquer aba suja abre uma confirmação com "Salvar", "Não salvar" e "Cancelar". Nenhum texto não salvo é descartado sem essa confirmação.
- R-03.7 Arquivo alterado no disco por outro programa: se a aba não está suja, o conteúdo é recarregado sozinho, mantendo a posição do cursor quando possível; se a aba está suja, aparece um aviso na aba com "Recarregar do disco" e "Manter minha versão", e nada é sobrescrito sozinho.
- R-03.8 Arquivo apagado no disco com aba aberta: a aba fica marcada como "apagado no disco" e mantém o texto; salvar recria o arquivo.
- R-03.9 Arquivo acima de 5 MB abre somente leitura com o aviso "Arquivo grande: aberto somente para leitura" (D-015). Arquivo binário não abre: a aba mostra "Arquivo binário: não é possível exibir".
- R-03.10 Arquivo que não é UTF-8 válido abre somente leitura com o aviso "Codificação não suportada: aberto somente para leitura", para nunca corromper o conteúdo ao salvar.
- R-03.11 Desfazer e refazer (Ctrl+Z, Ctrl+Y) funcionam por aba e sobrevivem à troca de aba e de projeto. Fechar a aba com Ctrl+W.
- R-03.12 A barra de status mostra linha e coluna do cursor e a linguagem da aba ativa.

Erros:
- Falha ao salvar (sem permissão, disco cheio, arquivo bloqueado) → o texto continua na aba, que continua suja, e aparece "Não foi possível salvar <arquivo>: <motivo>".
- Falha ao abrir → "Não foi possível abrir <arquivo>: <motivo>", sem aba vazia.

Critérios de aceite:
- CA-03.1 Dado um arquivo `.ts`, quando o abro pela árvore, então ele aparece numa aba com realce; quando clico nele de novo, nenhuma aba nova é criada.
- CA-03.2 Dada uma aba aberta, quando digito, então o marcador de sujo aparece e a barra de status conta 1 arquivo não salvo; quando pressiono Ctrl+S, o conteúdo está no disco e o marcador some.
- CA-03.3 Dado um arquivo com CRLF e BOM, quando edito e salvo, então o arquivo no disco continua com CRLF e BOM e só as linhas editadas mudaram.
- CA-03.4 Dada uma aba suja, quando tento fechá-la, então aparece a confirmação; "Cancelar" mantém a aba e o texto, "Não salvar" fecha sem gravar, "Salvar" grava e fecha.
- CA-03.5 Dadas abas sujas em dois projetos, quando tento fechar a IDE, então a confirmação lista os arquivos sujos e "Cancelar" mantém a IDE aberta com todo o texto intacto.
- CA-03.6 Dada uma aba não suja, quando outro programa altera o arquivo, então o conteúdo novo aparece na aba em até 2 segundos.
- CA-03.7 Dada uma aba suja, quando outro programa altera o arquivo, então aparece o aviso com as duas ações, meu texto continua na aba, e Ctrl+S antes de escolher não sobrescreve o disco sem eu confirmar.
- CA-03.8 Dada uma aba aberta, quando o arquivo é apagado no disco, então a aba fica marcada como apagada com o texto preservado; ao salvar, o arquivo volta a existir.
- CA-03.9 Dado um arquivo de 6 MB, quando o abro, então ele abre somente leitura com o aviso, em menos de 3 segundos, e a interface continua respondendo.
- CA-03.10 Dado um arquivo binário (por exemplo `.png`), quando clico nele, então vejo a mensagem de arquivo binário e nenhum conteúdo ilegível.
- CA-03.11 Dado um arquivo somente leitura no disco, quando edito e salvo, então vejo o erro com o motivo e a aba continua suja com meu texto.
- CA-03.12 Dada uma aba com edições, quando troco de projeto, volto e pressiono Ctrl+Z, então a última edição é desfeita.
- CA-03.13 Dado um arquivo em ISO-8859-1 com acentos, quando o abro, então ele abre somente leitura com o aviso de codificação.

Fora de escopo: autocompletar por linguagem, ir para definição, erros de linguagem, formatação, multi-cursor como requisito, dividir editor, reordenar abas, "Salvar como", criar arquivo novo pela IDE, minimapa, restaurar abas ao reabrir.

Decisões relacionadas: D-007, D-012, D-015.

## F-04 — Localizar no arquivo

Regras:
- R-04.1 Ctrl+F abre a barra de localizar na aba ativa, já com o texto selecionado preenchido; Esc fecha e devolve o foco ao editor.
- R-04.2 Enter e Shift+Enter vão para a ocorrência seguinte e anterior, dando a volta no fim e no começo do arquivo.
- R-04.3 A barra mostra "n de total" ou "Nenhum resultado".
- R-04.4 Opção de diferenciar maiúsculas de minúsculas, desligada por padrão.
- R-04.5 Todas as ocorrências ficam destacadas enquanto a barra está aberta.

Critérios de aceite:
- CA-04.1 Dado um arquivo com 3 ocorrências de "pedido", quando pressiono Ctrl+F e digito "pedido", então vejo "1 de 3" e as três destacadas; Enter leva a "2 de 3", e na terceira o próximo Enter volta a "1 de 3".
- CA-04.2 Dado um termo inexistente, então vejo "Nenhum resultado" e o cursor não se move.
- CA-04.3 Dado "Pedido" e "pedido" no arquivo, quando ligo a opção de maiúsculas e procuro "Pedido", então só a ocorrência com P maiúsculo conta.
- CA-04.4 Quando pressiono Esc, a barra fecha, os destaques somem e o foco volta ao editor na posição da ocorrência atual.

Fora de escopo: substituir; expressão regular; busca no projeto inteiro.

Decisões relacionadas: D-007.

## F-05 — Terminal

Regras:
- R-05.1 Cada projeto tem os próprios terminais, em abas no painel inferior. Terminal novo abre na pasta raiz do projeto.
- R-05.2 O shell é o PowerShell 7 (`pwsh`) quando instalado; senão, o Windows PowerShell. O perfil do usuário é carregado, e as variáveis de ambiente são as da sessão do Windows.
- R-05.3 Terminais continuam rodando com o projeto em segundo plano e com a janela minimizada ou sem foco; a saída produzida nesse período está lá ao voltar.
- R-05.4 Programas de tela cheia no terminal (por exemplo Claude Code, `vim`) desenham corretamente, inclusive depois de trocar de aba, de projeto e de redimensionar a janela.
- R-05.5 O terminal acompanha o tamanho do painel; a divisória entre editor e terminal é arrastável.
- R-05.6 Copiar com Ctrl+Shift+C ou seleção + Enter, colar com Ctrl+Shift+V ou botão direito; Ctrl+C sem seleção interrompe o comando. Links `http(s)` na saída abrem no navegador padrão com Ctrl+clique.
- R-05.7 Fechar a aba de um terminal encerra o shell e todos os processos que ele iniciou. Se houver comando em execução, a IDE confirma antes: "Há um comando em execução neste terminal. Encerrar?".
- R-05.8 Se o shell terminar sozinho (por exemplo `exit`), a aba fica marcada como "encerrado" com a saída preservada, até ser fechada.
- R-05.9 Fechar a IDE encerra todos os terminais de todos os projetos e seus processos; com comando em execução em algum deles, a confirmação de fechamento informa isso.
- R-05.10 Histórico de rolagem de 10 mil linhas por terminal.
- R-05.11 A IDE opera com 5 projetos abertos e 3 terminais em cada (D-015).

Erros:
- Shell não inicia → a aba mostra "Não foi possível iniciar o PowerShell: <motivo>" e a ação "Tentar de novo".
- Falha em um terminal não derruba a IDE nem os outros terminais.

Critérios de aceite:
- CA-05.1 Dado um projeto ativo, quando crio um terminal, então o prompt aparece com a pasta do projeto como diretório atual.
- CA-05.2 Dado um terminal imprimindo uma linha por segundo em X, quando fico 10 segundos em Y e volto, então as linhas desse intervalo estão na saída, sem lacuna.
- CA-05.3 Dada a IDE minimizada por 60 segundos com um comando em execução, quando a restauro, então o terminal continua vivo, com a saída do período.
- CA-05.4 Dado um programa de tela cheia aberto no terminal, quando troco de aba e volto, troco de projeto e volto e redimensiono a janela, então a tela do programa está íntegra, sem texto embaralhado.
- CA-05.5 Dado um servidor de desenvolvimento rodando num terminal, quando fecho a aba e confirmo, então o processo do servidor não existe mais e a porta está livre.
- CA-05.6 Dados terminais com processos em execução em dois projetos, quando fecho a IDE e confirmo, então nenhum desses processos continua no sistema.
- CA-05.7 Dado um terminal, quando digito `exit`, então a aba fica marcada como encerrado, a saída continua visível, e digitar nela não gera erro nem derruba a IDE.
- CA-05.8 Dados 5 projetos com 3 terminais cada, todos imprimindo saída contínua, então trocar de projeto leva menos de 200 ms e digitar no editor continua fluido; ao fim, fechar a IDE não deixa processo órfão.
- CA-05.9 Dado texto selecionado na saída, quando copio e colo no prompt, então o texto colado é igual ao selecionado, inclusive com acentos.
- CA-05.10 Dado um comando que imprime acentos e emoji em UTF-8, então os acentos aparecem corretos.

Fora de escopo: Git Bash, cmd e WSL; dividir terminal; renomear aba; restaurar terminais ao reabrir; busca na saída; qualquer integração especial com agentes (eles rodam como qualquer programa).

Decisões relacionadas: D-007, D-012, D-015.

## F-06 — Janela e aparência

Regras:
- R-06.1 Direção visual C (D-014), só tema escuro: fundo neutro escuro; a cor do projeto ativo tinge a barra de título, a aba ativa, a seleção e os destaques. Referência: `docs/produto/mockups/direcoes-visuais.html`.
- R-06.2 Layout: trilho de projetos à esquerda, árvore, área principal com editor em cima e terminal embaixo, barra de status. Larguras da árvore e altura do terminal são ajustáveis por arrasto e gravadas.
- R-06.3 Tamanho e posição da janela são gravados e restaurados; se o monitor gravado não existir mais, a janela abre visível no monitor principal.
- R-06.4 Texto de interface em pt-BR. Toda ação de mouse da primeira entrega tem equivalente de teclado e foco visível; texto sobre fundo com contraste mínimo de 4,5:1 em todas as 8 cores de projeto.
- R-06.5 Atalhos: Ctrl+O abrir projeto; Ctrl+S salvar; Ctrl+W fechar aba; Ctrl+F localizar; Ctrl+Tab próxima aba; Ctrl+' alternar foco entre editor e terminal; Ctrl+Shift+' novo terminal; Ctrl+1 a Ctrl+9 ativar o projeto pela posição.

Critérios de aceite:
- CA-06.1 Dados dois projetos de cores diferentes, quando alterno entre eles, então a barra de título, a aba ativa e os destaques assumem a cor do projeto ativo.
- CA-06.2 Quando arrasto a divisória do terminal e a da árvore, fecho e reabro a IDE, então os tamanhos são os que deixei.
- CA-06.3 Usando só o teclado, consigo abrir um projeto, abrir um arquivo pela árvore, editar, salvar, localizar, criar um terminal e alternar de projeto, com o foco sempre visível.
- CA-06.4 Para cada uma das 8 cores de projeto, o texto e os ícones sobre superfícies tingidas atingem contraste de 4,5:1.
- CA-06.5 Cada atalho de R-06.5 executa a ação descrita; dentro do terminal, Ctrl+S, Ctrl+W e Ctrl+F vão para o programa do terminal, e não para a IDE.

Fora de escopo: tema claro; temas personalizados; reorganizar painéis; modos Profissional e Pessoal.

Decisões relacionadas: D-013, D-014.

## F-07 — Barra de projetos: ações e configurações do projeto

Regras:
- R-07.1 A barra de projetos tem a ação "Adicionar projeto" sempre visível.
- R-07.2 Cada projeto tem um menu (botão direito ou tecla de menu) com: Configurações do projeto, Abrir pasta no Explorer, Fechar projeto.
- R-07.3 Configurações do projeto: nome de exibição (padrão: nome da pasta; de 1 a 40 caracteres; não pode ficar vazio) e cor (uma das 8 da paleta). As iniciais do ícone seguem o nome de exibição.
- R-07.4 As alterações valem na hora e são gravadas.

Erros: nome vazio ou só com espaços → "Informe um nome para o projeto", e o nome anterior é mantido.

Critérios de aceite:
- CA-07.1 Quando troco o nome de exibição para "Loja", então o ícone mostra "LO", a barra de título mostra "Loja" e, ao reabrir a IDE, o nome continua.
- CA-07.2 Quando troco a cor do projeto ativo, então barra de título, aba ativa e destaques mudam na hora.
- CA-07.3 Quando apago o nome e confirmo, então vejo a mensagem de erro e o nome anterior continua.
- CA-07.4 Quando escolho "Abrir pasta no Explorer", então o Explorer do Windows abre na pasta do projeto.

Fora de escopo: pastas do projeto, repositório e contexto nas configurações (entregas 2 e 3).

Decisões relacionadas: D-021, D-023.

## F-08 — Salvamento automático e configurações da IDE

Regras:
- R-08.1 Com o salvamento automático ligado (padrão), a aba suja é gravada 1 segundo depois da última tecla e imediatamente ao trocar de aba, trocar de projeto ou a janela perder o foco.
- R-08.2 O salvamento automático não grava por cima de um arquivo que mudou no disco enquanto a aba estava suja: vale o aviso de R-03.7.
- R-08.3 Falha no salvamento automático segue o erro de F-03 e a aba continua suja; a IDE não repete a tentativa em laço.
- R-08.4 Desligado, vale Ctrl+S e as confirmações de R-03.6.
- R-08.5 A tela de configurações da IDE (Ctrl+,) tem: salvamento automático (ligado/desligado) e ícones por tipo de arquivo (F-09). As alterações valem na hora e são gravadas.

Critérios de aceite:
- CA-08.1 Com o salvamento automático ligado, quando digito e paro por 1 segundo, então o conteúdo está no disco e o marcador de sujo some.
- CA-08.2 Com ele ligado, quando digito e troco de aba em menos de 1 segundo, então o arquivo já está gravado.
- CA-08.3 Com ele ligado, dada uma aba suja cujo arquivo foi alterado por outro programa, então nada é gravado sozinho e aparece o aviso de R-03.7.
- CA-08.4 Quando desligo o salvamento automático, então digitar não grava nada e o marcador de sujo permanece até Ctrl+S; a escolha continua ao reabrir a IDE.
- CA-08.5 Com ele ligado e um arquivo somente leitura, então vejo o erro uma vez, a aba continua suja e a IDE continua respondendo.

Decisões relacionadas: D-020.

## F-09 — Ícones por tipo de arquivo configuráveis

Regras:
- R-09.1 A IDE traz duas famílias de ícones, Symbols e Material. O padrão é Symbols para todos os tipos.
- R-09.2 Nas configurações, a lista de tipos de arquivo (os de R-02.7) mostra o ícone atual de cada um; para cada tipo o usuário escolhe o ícone de qualquer das duas famílias. É possível aplicar uma família inteira de uma vez e restaurar o padrão.
- R-09.3 A escolha vale na hora na árvore e nas abas, para todos os projetos, e é gravada.

Critérios de aceite:
- CA-09.1 Quando escolho o ícone Material para `.ts` e mantenho Symbols para o resto, então arquivos `.ts` mostram o ícone Material e os demais continuam Symbols, na árvore e nas abas.
- CA-09.2 Quando aplico "Material para todos" e depois "Restaurar padrão", então todos os tipos voltam a Symbols.
- CA-09.3 Ao reabrir a IDE, o mapeamento escolhido continua.

Fora de escopo: ícones enviados pelo usuário; criar tipos de arquivo novos; ícones por nome de pasta.

Decisões relacionadas: D-017, D-026.

## F-10 — Branch atual do projeto

Regras:
- R-10.1 Se a pasta do projeto está num repositório git, a barra de status mostra o nome da branch atual; em HEAD destacado, mostra o hash curto do commit.
- R-10.2 Ao lado da branch: "só local" quando ela não tem correspondente no remoto; quando tem, a quantidade de commits a enviar e a puxar, segundo o último fetch.
- R-10.3 Pasta sem repositório mostra "sem git". Git não instalado mostra "git não encontrado".
- R-10.4 A informação se atualiza sozinha em até 2 segundos quando a branch muda por fora (terminal, agente).
- R-10.5 A IDE só lê: não faz fetch, não altera o repositório e não usa credenciais.

Critérios de aceite:
- CA-10.1 Dado um projeto na branch `main` publicada e em dia, então a barra mostra `main` sem pendências.
- CA-10.2 Dada uma branch criada agora no terminal e nunca enviada, então a barra mostra o nome dela e "só local" em até 2 segundos.
- CA-10.3 Dados 2 commits locais não enviados numa branch publicada, então a barra mostra 2 a enviar.
- CA-10.4 Dada uma pasta sem repositório, então a barra mostra "sem git".
- CA-10.5 Dados dois projetos em branches diferentes, quando alterno entre eles, então a barra mostra a branch do projeto ativo.

Fora de escopo: trocar de branch, commit, enviar, puxar e fetch pela IDE (entrega 2).

Decisões relacionadas: D-022.

## F-11 — Preview de Markdown

Regras:
- R-11.1 Abas de arquivos `.md` têm um botão para alternar entre código e visualização renderizada (títulos, listas, tabelas, blocos de código com realce, links, imagens locais do projeto, caixas de tarefa).
- R-11.2 A visualização acompanha o conteúdo da aba, inclusive alterações não salvas e alterações feitas por outro programa.
- R-11.3 HTML e scripts dentro do Markdown não são executados; links externos abrem no navegador padrão; imagens de fora das pastas do projeto e da internet não são carregadas (RG-1, RG-2).

Critérios de aceite:
- CA-11.1 Dado um `.md` com título, lista, tabela e bloco de código, quando alterno para a visualização, então cada elemento aparece formatado.
- CA-11.2 Dada a visualização aberta, quando um agente altera o arquivo no disco, então a visualização mostra o conteúdo novo em até 2 segundos.
- CA-11.3 Dado um `.md` com `<script>` e com imagem de um endereço da internet, então nenhum script roda e nenhuma requisição de rede sai.

Fora de escopo: editor e visualização lado a lado; exportar; diagramas; outros formatos de "spec" até o Eduardo dizer quais (D-027).

Decisões relacionadas: D-027.

## Requisitos gerais

- RG-1 Sem rede: a IDE não faz nenhuma requisição externa, não tem telemetria nem atualização automática.
- RG-2 Segurança do aplicativo: a interface não tem acesso direto ao sistema; leitura e escrita de arquivo só acontecem dentro das pastas de projetos abertos (caminhos fora delas, inclusive via `..` e links, são recusados); conteúdo de arquivo e saída de terminal nunca são interpretados como HTML ou código da interface.
- RG-3 Abrir a IDE com 3 projetos gravados leva menos de 3 segundos até estar utilizável, na máquina do Eduardo.
- RG-4 Uma falha num projeto, arquivo ou terminal não derruba a IDE; erro inesperado mostra mensagem e fica registrado em arquivo de log local, sem conteúdo de arquivos do usuário.
- RG-5 Uma só instância: abrir a IDE de novo traz a janela existente para a frente.

Critérios de aceite:
- CA-G.1 Durante uma sessão completa de uso, nenhuma conexão de rede sai do aplicativo.
- CA-G.2 Um pedido de leitura ou escrita para um caminho fora dos projetos abertos é recusado, inclusive com `..\` e por link simbólico que aponte para fora.
- CA-G.3 Um arquivo cujo nome ou conteúdo contém `<script>` e uma saída de terminal com HTML aparecem como texto.
- CA-G.4 Com 3 projetos gravados, a IDE fica utilizável em menos de 3 segundos.
- CA-G.5 Com a IDE aberta, executá-la de novo não cria segunda janela.

## Arquitetura

Stack decidida em D-025: Electron + React + TypeScript; CodeMirror 6 no editor; xterm.js + node-pty no terminal; @parcel/watcher para observar arquivos. Três camadas: processo principal (janela, estado gravado, arquivos, observador), um processo separado só para os terminais (para que falha de terminal não derrube a IDE) e a interface, isolada, falando com as outras duas por um conjunto fechado de mensagens validadas. Estado gravado em JSON na pasta de dados do usuário.

## Fora de escopo desta entrega

Agentes integrados, ClickUp, git integrado, modos Profissional e Pessoal, contexto compartilhado entre projetos (D-002 a D-005 ficam para entregas seguintes); busca no projeto, abrir arquivo pelo nome, operações de arquivo pela árvore, Git Bash, restauração de abas (cortados em D-007); LSP, depurador, extensões; instalador, assinatura de código e atualização automática.
