# Decisões

## D-001 — Uso pessoal, no dia a dia do Eduardo
Data: 2026-11-11
Decidido por: Eduardo
Contexto: primeira pergunta de rumo: ferramenta pessoal ou produto para terceiros.
Decisão: a IDE é para uso pessoal do Eduardo no dia a dia, focada no trabalho.
Alternativas descartadas: produto para terceiros → não foi o que ele pediu.
Consequências: sem cadastro, cobrança, multiusuário ou distribuição pública no escopo inicial; roda na máquina dele (Windows 11).
Custo de reverter: médio — virar produto exige contas, licenças de distribuição, assinatura de código e suporte.
Status: vigente

## D-002 — Foco em desenvolvimento de código via agentes de IA
Data: 2026-11-11
Decidido por: Eduardo
Contexto: definição do que a IDE é.
Decisão: o centro do produto é desenvolver código por meio de agentes (Claude Code, Codex "e por aí vai"), não a edição manual clássica.
Alternativas descartadas: IDE de edição tradicional com IA como acessório → não é o foco declarado.
Consequências: a integração com os agentes é o núcleo; editor, LSP e depuração são secundários e entram só no que o fluxo com agentes exigir. Quais agentes além de Claude Code e Codex: em aberto.
Custo de reverter: alto — define a arquitetura inteira.
Status: vigente

## D-003 — Dois modos: Profissional e Pessoal
Data: 2026-11-11
Decidido por: Eduardo
Contexto: requisito citado por ele.
Decisão: a IDE tem um modo Profissional e um modo Pessoal.
Alternativas descartadas: nenhuma discutida.
Consequências: o que cada modo separa (projetos, identidade git, contas, ClickUp, aparência) está em aberto e vai para o grill.
Custo de reverter: médio — depende de quanto o modo permear dados e credenciais.
Status: vigente

## D-004 — Integração com git e ClickUp
Data: 2026-11-11
Decidido por: Eduardo
Contexto: requisito citado por ele.
Decisão: a IDE se conecta a git e ao ClickUp.
Alternativas descartadas: nenhuma discutida.
Consequências: profundidade de cada integração (só leitura, criar branch a partir de task, mudar status, comentar, PR no GitHub) em aberto para o grill.
Custo de reverter: baixo — integrações são módulos.
Status: vigente

## D-006 — Primeira entrega: IDE simples (editar, vários projetos, terminal)
Data: 2026-11-11
Decidido por: Eduardo
Contexto: ele definiu por onde começar, em palavras dele: "primeiro começar construindo uma IDE simples, que dê pra editar o código, abrir projetos simultaneamente e ter acesso a um terminal. Comece com isso".
Decisão: a primeira entrega cobre só edição de código, vários projetos abertos ao mesmo tempo e terminal integrado. Agentes de IA, ClickUp, integração git, modos Profissional/Pessoal e contexto compartilhado entre projetos ficam para entregas seguintes.
Alternativas descartadas: começar pelo fluxo de agentes (D-002) → ele preferiu a base primeiro.
Consequências: a arquitetura da base precisa deixar lugar para o que vem depois (D-002 a D-005) sem implementá-lo agora. É corte de escopo, não dispensa de etapa do processo.
Custo de reverter: baixo.
Status: vigente

## D-005 — Referência: "Orca", só que melhor e mais bonito
Data: 2026-11-11
Decidido por: Eduardo
Contexto: direção de produto e visual.
Decisão: a referência é o Orca; o produto deve ser muito parecido, melhor e mais bonito visualmente.
Alternativas descartadas: nenhuma discutida.
Consequências: falta confirmar qual produto é o Orca (link) e o que exatamente é "melhor" e "mais bonito" para ele. Referência de funcionamento, não cópia de nome, marca ou identidade visual.
Custo de reverter: baixo.
Status: vigente

## D-007 — Recorte mínimo da primeira entrega
Data: 2026-11-11
Decidido por: Eduardo (aceitou a recomendação; pediu "escopo pequeno a princípio" e respondeu "vamo aí" ao recorte consolidado)
Contexto: a rodada 1 do grill propôs um recorte; ele pediu escopo menor e o recorte foi enxugado.
Decisão: entram — uma janela com os projetos abertos na lateral, e trocar de projeto troca árvore, abas e terminais sem fechar nada do anterior; árvore de arquivos para navegar e abrir; abas; realce de sintaxe; salvar; localizar no arquivo; aviso de arquivo não salvo; vários terminais PowerShell por projeto, abrindo na pasta do projeto; lista de projetos lembrada ao reabrir; tema escuro.
Alternativas descartadas: recorte da rodada 1 com busca no projeto, abrir arquivo pelo nome, criar/renomear/excluir pela árvore, Git Bash e restauração de abas → cortados para manter o escopo pequeno; uma janela por projeto → perde a base para contexto compartilhado.
Consequências: ficam fora desta entrega os itens cortados acima, além de agentes integrados, ClickUp, git integrado, modos, contexto compartilhado, autocompletar por linguagem, depurador e extensões.
Custo de reverter: baixo — os itens cortados são acréscimos.
Status: vigente; em parte substituída pela D-307 (terminais voltam)

## D-008 — Construir do zero, com o Orca só como referência
Data: 2026-11-11
Decidido por: Eduardo (aceitou a recomendação)
Contexto: o Orca é MIT (conferido na API do GitHub em 2026-11-11), então fork era possível.
Decisão: aplicativo novo; o Orca é referência de funcionamento.
Alternativas descartadas: fork do Orca → herda base grande com release diário, 8.381 issues e PRs abertos e telemetria, e limita o visual próprio.
Consequências: tudo que o Orca já faz precisa ser construído; nome, marca e identidade visual dele não são copiados.
Custo de reverter: médio — o que for construído não se aproveita num fork.
Status: vigente

## D-009 — Aplicativo desktop só para Windows 11, local e sem custo
Data: 2026-11-11
Decidido por: Eduardo (aceitou a recomendação)
Contexto: plataforma e custo da primeira entrega.
Decisão: desktop, Windows 11, sem servidor, sem conta, sem hospedagem.
Alternativas descartadas: multiplataforma ou web → sem necessidade para uso pessoal.
Consequências: sem WSL, SSH ou remoto nesta entrega; build local sem assinatura de código.
Custo de reverter: médio.
Status: vigente

## D-010 — Commits locais pela sessão; push só com confirmação
Data: 2026-11-11
Decidido por: Eduardo (aceitou a recomendação)
Contexto: política de commit do projeto.
Decisão: repositório git local; a sessão commita a cada fatia concluída; push ou criação de repositório remoto só com confirmação na hora.
Alternativas descartadas: Eduardo commita tudo → não foi o pedido aqui.
Consequências: nenhum remoto configurado até ele pedir.
Custo de reverter: baixo.
Status: vigente

## D-011 — Nome provisório `ide`
Data: 2026-11-11
Decidido por: Eduardo (aceitou a recomendação)
Contexto: o produto ainda não tem nome.
Decisão: segue `ide` na pasta; ele batiza antes da aprovação da spec.
Alternativas descartadas: nenhuma.
Consequências: nome de janela, pacote e instalador ficam parametrizados.
Custo de reverter: baixo.
Status: substituída por D-041

## D-012 — Critério de sucesso da primeira entrega
Data: 2026-11-11
Decidido por: Eduardo (aceitou a recomendação)
Contexto: o que seria fracasso.
Decisão: sucesso é ele passar um dia de trabalho abrindo projetos, editando e usando o terminal na IDE sem voltar ao editor atual para essas três coisas. Travar com projeto grande ou perder texto não salvo é fracasso.
Alternativas descartadas: nenhuma.
Consequências: a spec precisa de critérios de aceite para projeto grande e para proteção de texto não salvo.
Custo de reverter: baixo.
Status: vigente

## D-013 — Direção visual escolhida por mockup
Data: 2026-11-11
Decidido por: Eduardo (aceitou a recomendação)
Contexto: "mais bonito" é critério dele.
Decisão: a sessão monta 2 ou 3 direções visuais como mockups e ele escolhe antes de a interface ser codada; só tema escuro nesta entrega.
Alternativas descartadas: codar direto e ajustar depois → mais caro de errar.
Consequências: a spec só fecha a direção visual depois da escolha.
Custo de reverter: baixo.
Status: vigente

## D-014 — Direção visual C: cor por projeto
Data: 2026-11-11
Decidido por: Eduardo ("opção C")
Contexto: três direções apresentadas em mockup (`docs/produto/mockups/direcoes-visuais.html`).
Decisão: direção C — cada projeto tem uma cor; os projetos ficam num trilho estreito de ícones e a cor do projeto ativo tinge a moldura, as abas e os destaques; fundo neutro escuro.
Alternativas descartadas: A Grafite e B Tinta → não escolhidas.
Consequências: a cor do projeto é dado do produto (persistida por projeto); todo destaque de interface deriva dela, então cada cor da paleta precisa de contraste legível sobre o fundo.
Custo de reverter: baixo — os tokens de cor ficam centralizados.
Status: vigente

## D-015 — Limites da primeira entrega: 5 projetos × 3 terminais; arquivo acima de 5 MB somente leitura
Data: 2026-11-11
Decidido por: Claude
Contexto: D-012 define travar com projeto grande como fracasso; o Orca congela com cerca de 5 terminais no Windows (issue #11363). Proposto ao Eduardo na rodada 2 (Q3), sem resposta específica; é detalhe técnico de critério de aceite.
Decisão: a IDE deve operar com 5 projetos abertos e 3 terminais em cada sem travar; arquivo acima de 5 MB abre somente leitura com aviso; arquivo binário não abre no editor.
Alternativas descartadas: sem limite declarado → critério de "não travar" ficaria sem teste; limite maior de arquivo → risco de travar o editor sem ganho para o uso descrito.
Consequências: há teste automatizado de carga de terminais e de abertura de arquivo grande.
Custo de reverter: baixo — são constantes.
Status: vigente

## D-016 — Cor do projeto atribuída automaticamente
Data: 2026-11-11
Decidido por: Claude
Contexto: a direção C exige uma cor por projeto; escolher a cor à mão não está no recorte (D-007).
Decisão: ao abrir um projeto, a IDE atribui a próxima cor livre de uma paleta fixa de 8 cores; a cor fica gravada com o projeto. Trocar a cor à mão fica para depois.
Alternativas descartadas: seletor de cor já na primeira entrega → aumenta o escopo; cor derivada do nome → colisões entre projetos abertos.
Consequências: com mais de 8 projetos abertos as cores se repetem.
Custo de reverter: baixo.
Status: vigente

## D-017 — Ícones por linguagem/tecnologia e de pasta aberta/fechada
Data: 2026-11-11
Decidido por: Eduardo
Contexto: ao aprovar a direção C, ele pediu, em palavras dele: "quero ícones identificando cada linguagem/tecnologia [...] projeto react js símbolo azul do react, se for com typescript daí vai ser azul escuro [...] pastas com ícones de pasta aberta e fechada, bem como é padrão nas IDEs".
Decisão: árvore e abas mostram ícone por tipo de arquivo (React azul-claro para `.jsx`, azul-escuro para `.tsx`, e os demais por extensão e por nome conhecido); pastas têm ícone de fechada e aberta. Entra na primeira entrega, substituindo o item "ícones por tipo de arquivo" que estava fora de escopo no rascunho da spec.
Alternativas descartadas: árvore só com texto → não é o que ele quer.
Consequências: usar um conjunto de ícones de código aberto com licença conferida (decisão técnica da sessão, a registrar na fase 3); logotipos de tecnologias são marcas dos respectivos donos, usados só para identificar o tipo de arquivo. Interpretação da sessão, a confirmar: o pedido é sobre arquivos e pastas; o ícone do projeto no trilho continua sendo as iniciais com a cor.
Custo de reverter: baixo.
Status: vigente

## D-018 — Recurso "Ask Kaiser": perguntas rápidas ao agente da IDE
Data: 2026-11-11
Decidido por: Eduardo
Contexto: pedido dele durante o levantamento de requisitos: "fazer perguntas rápidas para o agente da IDE que seria o Kaiser, a estrutura dele vamos construir à parte".
Decisão: a IDE terá um recurso de perguntas rápidas ao agente próprio da IDE, chamado Kaiser. Nome do recurso: "Ask Kaiser" (forma correta em inglês; "ask for Kaiser" significaria pedir pelo Kaiser). A estrutura do Kaiser dentro da IDE é um trabalho separado.
Alternativas descartadas: nenhuma discutida.
Consequências: fica fora da primeira entrega; depende da estrutura do Kaiser e da integração de agentes (D-002). Em aberto para o grill dessa entrega: onde aparece na tela, que contexto recebe (projeto ativo, arquivo aberto, contexto do projeto), se só responde ou também age, e a relação com o Kaiser que hoje roda no Claude Code.
Custo de reverter: baixo.
Status: vigente

## D-019 — Sequência das entregas
Data: 2026-11-11
Decidido por: Eduardo (aceitou a recomendação; respondeu "coisa linda" à lista das nove recomendações da rodada 3, alterando só a dos ícones)
Contexto: os pedidos novos (git, várias pastas, contexto, Ask Kaiser) não cabem no escopo pequeno da primeira entrega.
Decisão: entrega 1 — base (D-007) mais salvamento automático, branch atual, ações na barra de projetos, configuração de ícones e preview de Markdown; entrega 2 — aba de git completa; entrega 3 — projeto com várias pastas e contexto do projeto; depois — agentes, Ask Kaiser, ClickUp, modos.
Alternativas descartadas: tudo numa entrega só → deixa de ser escopo pequeno e atrasa o uso diário.
Consequências: o levantamento de requisitos cobre todas as entregas; spec e planos são escritos por entrega.
Custo de reverter: baixo.
Status: vigente

## D-020 — Salvamento automático ligado por padrão
Data: 2026-11-11
Decidido por: Eduardo (aceitou a recomendação)
Contexto: pedido dele de ter opção de salvamento automático.
Decisão: grava 1 segundo depois de parar de digitar e ao trocar de aba ou de projeto; pode ser desligado nas configurações da IDE; desligado, vale Ctrl+S com aviso de não salvo.
Alternativas descartadas: desligado por padrão → com agentes editando os mesmos arquivos, texto não salvo gera conflito.
Consequências: a primeira entrega passa a ter uma tela de configurações da IDE.
Custo de reverter: baixo.
Status: vigente

## D-021 — Ações na barra de projetos e configurações do projeto
Data: 2026-11-11
Decidido por: Eduardo (pediu as ações; aceitou a recomendação do conteúdo)
Contexto: "essa barra onde ficam os projetos tem que ter ações, como configurações de projeto, permitir adicionar novo projeto".
Decisão: a barra tem "adicionar projeto" e um menu por projeto com nome de exibição, cor, abrir a pasta no Explorer e fechar o projeto. Pastas do projeto, repositório e contexto entram nesse mesmo lugar nas entregas seguintes. O ícone do projeto continua sendo as iniciais com a cor.
Alternativas descartadas: símbolo de tecnologia no ícone do projeto → a cor é a identidade do projeto.
Consequências: substitui em parte a D-016: a cor inicial continua automática, mas pode ser trocada à mão.
Custo de reverter: baixo.
Status: vigente

## D-022 — Branch atual visível, com indicação de local ou publicada
Data: 2026-11-11
Decidido por: Eduardo (pediu; aceitou a interpretação)
Contexto: "ver qual a branch atual daquele projeto em caso de repo conectado e ver se a branch é local ou remota".
Decisão: a barra de status mostra a branch e se ela existe só na máquina ("só local") ou está publicada no remoto, com commits a enviar e a puxar; pasta sem repositório mostra "sem git". Na entrega 1 a IDE só lê, e a contagem reflete o último fetch feito pelo usuário.
Alternativas descartadas: fetch automático pela IDE na entrega 1 → rede e credenciais ficam para a entrega de git.
Consequências: a entrega 1 depende do git instalado na máquina para essa leitura.
Custo de reverter: baixo.
Status: vigente

## D-023 — Projeto pode ter várias pastas
Data: 2026-11-11
Decidido por: Eduardo (pediu; aceitou a recomendação)
Contexto: "talvez tenhamos projetos compartilhados que sejam duas pastas diferentes".
Decisão: o projeto é um nome e uma cor com uma ou mais pastas (por exemplo backend e frontend); cada pasta é raiz na árvore, com git e branch próprios. A interface para várias pastas vem na entrega 3; o modelo de dados já nasce como lista de pastas na entrega 1.
Alternativas descartadas: um projeto por pasta para sempre → não atende sistemas divididos em repositórios.
Consequências: toda regra da entrega 1 que fala em "pasta do projeto" vale para a primeira pasta de uma lista.
Custo de reverter: médio.
Status: vigente

## D-024 — Contexto do projeto mantido pela IDE
Data: 2026-11-11
Decidido por: Eduardo (pediu; aceitou a leitura da sessão)
Contexto: "a própria IDE tem que ter um contexto do projeto" e "compartilhar contexto".
Decisão: cada projeto tem um documento de contexto mantido pela IDE, editável nela, guardado fora dos repositórios, válido para todas as pastas do projeto e entregue aos agentes quando eles entrarem. Entrega 3.
Alternativas descartadas: nenhuma discutida.
Consequências: formato, local e forma de entrega aos agentes ficam para o grill da entrega 3.
Custo de reverter: baixo.
Status: vigente

## D-025 — Stack: Electron + React + TypeScript, CodeMirror 6, xterm.js + node-pty
Data: 2026-11-11
Decidido por: Eduardo (aceitou a recomendação)
Contexto: escolha de stack com base na comparação da `visao.md`.
Decisão: Electron + React + TypeScript; CodeMirror 6 no editor; xterm.js + node-pty no terminal.
Alternativas descartadas: Tauri → backend em Rust e fora do caminho trilhado pela categoria; Monaco → mais rígido para o visual próprio e mais pesado.
Consequências: app de 100 MB ou mais; diff e inteligência de linguagem serão pacotes à parte; compilar node-pty exige ferramentas de build no Windows.
Custo de reverter: alto.
Status: vigente

## D-026 — Ícone por tipo de arquivo escolhido pelo usuário, misturando famílias
Data: 2026-11-11
Decidido por: Eduardo
Contexto: "me permita decidir qual tipo de arquivo vai ter determinado ícone independente de ser Symbols ou Material. Posso usar só uma família ou outra ou posso mesclar".
Decisão: a IDE traz as duas famílias (Symbols e Material) e, nas configurações, o usuário escolhe o ícone de cada tipo de arquivo, de qualquer das duas. Padrão inicial: Symbols.
Alternativas descartadas: uma família fixa → não é o que ele quer.
Consequências: conferir a licença do Material antes de incluí-lo; o mapeamento tipo → ícone é dado gravado da IDE.
Custo de reverter: baixo.
Status: vigente

## D-027 — Preview de Markdown
Data: 2026-11-11
Decidido por: Eduardo
Contexto: "também quero um preview de md e specs".
Decisão: arquivos Markdown têm visualização renderizada na IDE. Entra na entrega 1.
Alternativas descartadas: nenhuma.
Consequências: em aberto o que ele chama de "specs" (documentos de spec em Markdown ou outro formato, como OpenAPI).
Custo de reverter: baixo.
Status: vigente

## D-028 — Extras do Orca que entram: coordenador, navegador embutido, tarefas agendadas e uso dos limites
Data: 2026-11-11
Decidido por: Eduardo ("todos os 4")
Contexto: rodada 4, Q7: quais extras do Orca ele realmente quer. A sessão recomendou só o uso dos limites; ele quis os quatro.
Decisão: a IDE terá agente coordenador que distribui trabalho para outros agentes, navegador embutido, tarefas agendadas e uso dos limites da assinatura na barra de status.
Alternativas descartadas: só o uso dos limites → não é o que ele quer.
Consequências: são quatro frentes grandes, cada uma com entrega e grill próprios, depois da integração de agentes; a relação do coordenador com o Kaiser está em aberto.
Custo de reverter: baixo — nada construído ainda.
Status: vigente

## D-029 — Várias contas dos agentes, com troca sem perda de contexto
Data: 2026-11-11
Decidido por: Eduardo
Contexto: rodada 4, Q6, em palavras dele: "permita o uso e troca de contas sem perda de contexto também".
Decisão: a IDE permite usar mais de uma conta dos agentes e trocar de conta sem perder o contexto do trabalho.
Alternativas descartadas: conta única → não atende.
Consequências: em aberto quantas contas e de quais serviços, se a troca é por projeto, por sessão ou no meio de uma conversa, e o motivo principal (limite estourado ou separação trabalho/pessoal). HIPÓTESE a verificar antes da spec: se os programas oficiais permitem continuar a mesma conversa depois de trocar de conta, e o que os termos de uso permitem; a IDE não pode guardar nem intermediar credenciais de assinatura (ver `visao.md`).
Custo de reverter: baixo.
Status: vigente

## D-030 — "Specs" são documentos escritos para a IA; o preview de Markdown os cobre
Data: 2026-11-11
Decidido por: Eduardo (explicou o termo) | Claude (conclusão sobre o formato)
Contexto: a D-027 deixou em aberto o que ele chama de "specs". Resposta dele: "as specs geralmente são criadas para a IA saber o que ela tem que fazer no desenvolvimento ou determinada situação específica, é meio que um documento".
Decisão: specs são documentos de instrução para os agentes. Na entrega 1 são tratados como arquivos Markdown e atendidos pelo preview de F-11; não há formato próprio.
Alternativas descartadas: visualizador de outro formato (por exemplo OpenAPI) → não é o que ele descreveu.
Consequências: quando o contexto do projeto (D-024) e os agentes entrarem, vale perguntar se as specs ganham lugar próprio na IDE (lista por projeto, entrega ao agente).
Custo de reverter: baixo.
Status: vigente

## D-031 — Agente roda como programa oficial num terminal da IDE
Data: 2026-11-11
Decidido por: Eduardo (aceitou a recomendação; "sim para tudo" à lista de nove itens das rodadas 4 e 5)
Contexto: como integrar Claude Code, Codex e outros (D-002).
Decisão: o agente é o programa oficial rodando num terminal da IDE, reconhecido por ela como sessão de agente. Chat próprio da IDE fica para depois.
Alternativas descartadas: chat próprio sobre SDK já de início → uso com assinatura é zona cinzenta nos termos da Anthropic e quebra mais a cada versão dos programas.
Consequências: funciona com qualquer agente; Kaiser e plugins continuam funcionando; a IDE só enxerga a estrutura da conversa pelo que os programas expõem (hooks, arquivos de sessão).
Custo de reverter: médio.
Status: vigente

## D-032 — Claude Code e Codex com botão próprio; outros agentes por comando cadastrado
Data: 2026-11-11
Decidido por: Eduardo (aceitou a recomendação; "sim para tudo" à lista de nove itens das rodadas 4 e 5)
Contexto: quais agentes no primeiro dia da integração.
Decisão: Claude Code e Codex têm ação pronta para abrir sessão; qualquer outro agente entra por um comando que o usuário cadastra.
Alternativas descartadas: lista fixa de agentes → não cobre "e por aí vai".
Consequências: estado da sessão (D-033) pode ser menos preciso para agentes cadastrados por comando.
Custo de reverter: baixo.
Status: vigente

## D-033 — Estado por sessão de agente, com notificação
Data: 2026-11-11
Decidido por: Eduardo (aceitou a recomendação; "sim para tudo" à lista de nove itens das rodadas 4 e 5)
Contexto: tocar vários agentes em vários projetos sem conferir um por um.
Decisão: cada sessão mostra se o agente está trabalhando, esperando o usuário ou terminou; o estado aparece no ícone do projeto e numa lista de sessões; notificação do Windows quando o agente precisa do usuário.
Alternativas descartadas: sem estado → é o que diferencia de um terminal comum.
Consequências: depende dos hooks de cada programa; precisa de regra para não virar enxurrada de notificações.
Custo de reverter: baixo.
Status: vigente

## D-034 — Cópia separada do repositório (worktree) opcional por sessão
Data: 2026-11-11
Decidido por: Eduardo (aceitou a recomendação; "sim para tudo" à lista de nove itens das rodadas 4 e 5)
Contexto: isolamento do trabalho de agentes em paralelo.
Decisão: por padrão o agente trabalha na pasta do projeto; ao abrir a sessão o usuário pode escolher cópia separada, e a IDE cria branch e git worktree para a tarefa.
Alternativas descartadas: worktree obrigatório para tudo, como no Orca → muda o jeito atual de trabalhar sem necessidade.
Consequências: a IDE precisa cuidar de criar, listar e remover worktrees e de levar arquivos ignorados (como `.env`) para a cópia.
Custo de reverter: médio.
Status: vigente

## D-035 — Revisão das alterações do agente com comentário por linha devolvido a ele
Data: 2026-11-11
Decidido por: Eduardo (aceitou a recomendação; "sim para tudo" à lista de nove itens das rodadas 4 e 5)
Contexto: revisar o que o agente fez.
Decisão: tela de alterações com antes e depois por arquivo; comentário numa linha vira pedido de ajuste para o agente. Entra depois da aba de git.
Alternativas descartadas: revisar só pelo terminal → perde o principal ganho da categoria.
Consequências: exige componente de diff e um canal para enviar texto à sessão do agente.
Custo de reverter: baixo.
Status: vigente

## D-036 — Contas: conta certa por projeto e continuar em outra conta ao bater o limite
Data: 2026-11-11
Decidido por: Eduardo (aceitou a recomendação; "sim para tudo" à lista de nove itens das rodadas 4 e 5)
Contexto: detalhamento da D-029.
Decisão: cada projeto usa a conta definida para ele (trabalho ou pessoal); quando uma conta bate o limite no meio de uma tarefa, o usuário passa para outra e segue do ponto em que parou.
Alternativas descartadas: conta global, como no Orca → sessão roda na conta errada.
Consequências: depende da pesquisa de viabilidade e de termos em andamento (D-029); em aberto quantas contas e de quais serviços.
Custo de reverter: baixo.
Status: vigente

## D-037 — O coordenador de agentes é o Kaiser
Data: 2026-11-11
Decidido por: Eduardo (aceitou a recomendação; "sim para tudo" à lista de nove itens das rodadas 4 e 5)
Contexto: D-028 incluiu um agente coordenador.
Decisão: o coordenador é o próprio Kaiser, com a estrutura construída à parte; a IDE dá a ele os meios de abrir sessões de outros agentes e acompanhar o estado delas.
Alternativas descartadas: coordenador novo só para a IDE → duplicaria o Kaiser.
Consequências: a IDE precisa expor comandos para um agente dirigir o ambiente.
Custo de reverter: médio.
Status: vigente

## D-038 — Navegador embutido só para o sistema em desenvolvimento
Data: 2026-11-11
Decidido por: Eduardo (aceitou a recomendação; "sim para tudo" à lista de nove itens das rodadas 4 e 5)
Contexto: D-028 incluiu navegador embutido.
Decisão: serve para ver o sistema rodando (localhost do projeto) ao lado do código e para o agente enxergar a tela; não é navegador de uso geral.
Alternativas descartadas: navegador de uso geral → escopo e risco de segurança maiores.
Consequências: sem favoritos, extensões ou contas; endereços fora do desenvolvimento abrem no navegador padrão.
Custo de reverter: baixo.
Status: vigente

## D-039 — Tarefas agendadas valem com a IDE aberta
Data: 2026-11-11
Decidido por: Eduardo (aceitou a recomendação; "sim para tudo" à lista de nove itens das rodadas 4 e 5)
Contexto: D-028 incluiu tarefas agendadas.
Decisão: pedido a um agente em horário marcado ou em intervalo, por projeto, executado só com a IDE aberta.
Alternativas descartadas: serviço em segundo plano no Windows → fica para depois.
Consequências: tarefa cujo horário passou com a IDE fechada precisa de regra (rodar ao abrir ou pular).
Custo de reverter: baixo.
Status: vigente

## D-040 — O Kaiser inteiro integrado à IDE
Data: 2026-11-11
Decidido por: Eduardo
Contexto: em palavras dele: "hoje eu tenho o Kaiser aqui, que serve como assistente e tem um painel, quero que essa IDE, já que vai ser de uso pessoal, tenha todo o contexto/regras/skills/equipe que temos hoje aqui, integrado e à disposição dessa IDE".
Decisão: a IDE incorpora o Kaiser atual: contexto, regras, skills, equipe de personas e o painel ficam integrados e disponíveis dentro dela.
Alternativas descartadas: Kaiser só como plugin dentro das sessões de terminal, sem presença na interface → não é o que ele quer.
Consequências: reforça D-018 (Ask Kaiser) e D-037 (Kaiser coordenador). Em aberto: em qual entrega entra, o que significa "integrado" em cada parte (painel dentro da IDE, tasks e estado visíveis, equipe e regras consultáveis, memória), e se o Kaiser continua existindo também fora da IDE. A estrutura atual do Kaiser está sendo mapeada pela sessão antes das perguntas.
Custo de reverter: baixo — nada construído ainda.
Status: vigente

## D-041 — O produto se chama Mimic
Data: 2026-11-11
Decidido por: Eduardo ("Mimic, esse vai ser o nome do nosso editor")
Contexto: a D-011 deixou o nome provisório `ide`; ele pediu ideias, depois nomes de Elden Ring, e escolheu a partir de "Mimic Tear".
Decisão: o nome do produto é Mimic. A pasta do projeto passa a ser `C:\Users\hiper\Desktop\projetos\mimic`.
Alternativas descartadas: Drakkar, Roundtable, Grace e outros → não escolhidos.
Consequências: nome de janela, pacote e pasta de dados do aplicativo usam "Mimic"/"mimic". "Mimic Tear" é nome de propriedade da FromSoftware/Bandai Namco; "Mimic" sozinho é palavra comum, mas a disponibilidade como nome de produto não foi verificada e só importa se um dia for publicado (D-001: uso pessoal).
Custo de reverter: baixo.
Status: vigente

## D-042 — Ícone do Mimic inspirado no item Mimic Tear
Data: 2026-11-11
Decidido por: Eduardo ("o ícone do projeto vai ser igual ao item de feitiço")
Contexto: escolhido o nome Mimic, ele definiu o ícone. Leitura da sessão, dita a ele: é o ícone do aplicativo (janela, barra de tarefas), não os ícones dos projetos na barra lateral.
Decisão: o ícone do aplicativo remete ao item Mimic Tear de Elden Ring (a lágrima prateada).
Alternativas descartadas: nenhuma discutida.
Consequências: a sessão desenha um ícone original inspirado na ideia, sem copiar o arquivo de arte do jogo, que é propriedade da FromSoftware/Bandai Namco. Se ele quiser a imagem exata na própria máquina, ele mesmo fornece o arquivo.
Custo de reverter: baixo.
Status: vigente

## D-043 — Kaiser na interface entra depois da v1
Data: 2026-11-11
Decidido por: Eduardo (aceitou a recomendação; respondeu "pode seguir")
Contexto: a D-040 pede o Kaiser inteiro integrado ao Mimic; faltava decidir em qual entrega.
Decisão: a v1 fica como está na spec; nela o Kaiser já funciona completo pelo terminal do Mimic. Painel, tasks, estado, equipe e regras na interface entram na entrega seguinte à v1.
Alternativas descartadas: incluir na v1 -> aumenta o escopo que ele pediu pequeno e atrasa o uso diário.
Consequências: a v1 precisa garantir que os terminais herdam o ambiente do Windows (KAISER_HOME, pwsh 7 no PATH); a ordem das entregas seguintes (Kaiser na interface, aba de git, várias pastas e contexto) é revista no grill delas.
Custo de reverter: baixo.
Status: vigente

## D-044 — Versões fixas e só binários pré-compilados; nada é compilado na máquina
Data: 2026-11-11
Decidido por: Claude
Contexto: gaps GQ-1, GI-1, GI-2, GI-3. A máquina não tem Build Tools nem Windows SDK e o Smart App Control está ligado. A prova técnica de 2026-11-11 (em `auditorias/2026-11-11-gaps-spec-v1.md`) mostrou Electron 45.3.0 carregando node-pty 1.1.0 e @parcel/watcher 2.6.0 pré-compilados e abrindo o PowerShell 7 da Store, com o Smart App Control ligado e nenhum bloqueio no log.
Decisão: Electron 45.3.0; Node 24.22.x no desenvolvimento; npm com `package-lock.json`, `npm ci` e versões exatas; electron-vite; node-pty 1.1.0; @parcel/watcher 2.6.0; Vitest; Playwright. Só binários pré-compilados: build de origem e rebuild automático ficam proibidos, e a verificação falha se o node-gyp for acionado. A premissa da D-025 de que o node-pty exige ferramentas de build não vale para esta versão.
Alternativas descartadas: instalar Visual Studio Build Tools e SDK → vários GB e binário local sem reputação no Smart App Control; pnpm → restringe scripts de instalação e complica módulo nativo no empacotamento; desligar o Smart App Control → irreversível sem reinstalar o Windows e nunca é recomendação da sessão.
Consequências: o npm 11 não roda scripts de instalação sozinho: o binário do Electron precisa de passo explícito no preparo do projeto; atualizar Electron ou node-pty exige repetir a prova do Smart App Control.
Custo de reverter: baixo.
Status: vigente

## D-045 — Modelo de processos: principal, processo utilitário de terminais e interface isolada
Data: 2026-11-11
Decidido por: Claude
Contexto: gaps GQ-2, GQ-3, GQ-6, GQ-20, GS-9, GA-17. A spec citava "processo separado de terminais" sem definir tipo, supervisão nem queda.
Decisão: três processos. (1) Principal: janela, estado gravado, arquivos, observador, git, regras. (2) Terminais: um processo utilitário do Electron, filho do principal, não daemon; mantém uma máquina de estados por terminal (criando, vivo, encerrando, encerrado), recusa escrita e redimensionamento fora de "vivo" e serializa criação e encerramento. (3) Interface: isolada, sem acesso ao sistema. A saída dos terminais vai por canal direto entre o processo de terminais e a interface, sem passar pelo principal, em lotes e com controle de fluxo. Cada terminal tem uma instância de xterm.js mantida viva na interface; renderização por GPU só nos terminais visíveis; redimensionamento só de terminal visível; a janela não reduz temporizadores em segundo plano. Queda do processo de terminais: todas as abas passam a "encerrado" com a saída preservada e mensagem própria, os processos filhos são encerrados e o processo reinicia.
Alternativas descartadas: daemon destacado como o do Orca → é a origem do defeito de sessões caindo com a janela em segundo plano (#16797) e a v1 não restaura terminais; um processo por projeto → isola melhor mas custa supervisão, reavaliar só se a queda for frequente; emulador de terminal sem tela no processo de terminais → só necessário para sobreviver à recarga da interface.
Consequências: a regra "falha em um terminal não derruba os outros" é reescrita para o que o desenho entrega; encerramento de árvore de processos (D-046) e carga de 15 terminais precisam ser provados na fundação.
Custo de reverter: alto.
Status: vigente

## D-046 — Encerrar terminal encerra toda a árvore de processos, inclusive em queda do Mimic
Data: 2026-11-11
Decidido por: Claude
Contexto: gaps GQ-2, GT-06, GI-14. No Windows não há grupo de processos; netos (npm → cmd → node) ficam órfãos segurando portas.
Decisão: os processos de cada terminal ficam num Job Object do Windows que encerra tudo ao ser fechado: um para o processo de terminais e um por terminal. Critério: em até 3 segundos não existe nenhum descendente do shell, inclusive netos, ao fechar aba, projeto ou IDE, e também quando o Mimic é encerrado à força. Se a prova na fundação mostrar que o Job Object não é viável com binários aceitos pelo Smart App Control, a alternativa é `taskkill /T /F` com varredura de descendentes, e o caso "Mimic encerrado à força" vai ao Eduardo como risco a aceitar.
Alternativas descartadas: confiar no encerramento do node-pty → issue #437 aberta desde 2020.
Consequências: processos lançados destacados de propósito pelo usuário ficam fora da garantia; o terminal segura a pasta do projeto enquanto vive (limitação conhecida do Windows).
Custo de reverter: médio.
Status: vigente

## D-047 — "Em execução" na v1 significa: o shell do terminal tem processo descendente vivo
Data: 2026-11-11
Decidido por: Claude
Contexto: gaps GQ-5, GT-05, GA-13. Quatro critérios dependiam de "comando em execução" sem definição.
Decisão: um terminal está "em execução" quando o shell tem pelo menos um descendente vivo, conferido a cada 1 segundo; o indicador aparece e some em até 2 segundos. A spec usa um termo só. O estado fino do agente (trabalhando, esperando) é da entrega de agentes (D-033), quando entram as marcas de integração de shell.
Alternativas descartadas: integração de shell com marcas OSC 133 já na v1 → mais precisa e base da D-033, mas mexe no prompt do perfil do usuário; fica para a entrega de agentes; atividade de saída → errado para o critério.
Consequências: um agente aberto e parado conta como "em execução": o indicador fica aceso e fechar pede confirmação. Efeito visível levado ao Eduardo na rodada 7.
Custo de reverter: baixo.
Status: vigente; em parte substituída por R-18.1 (F-18)

## D-048 — Gravação de arquivos do usuário: versão-base por aba, conferência no momento de gravar, fila por arquivo, substituição atômica
Data: 2026-11-11
Decidido por: Claude
Contexto: gaps GD-1, GD-2, GD-3, GQ-4, GQ-10, GT-01, GT-09, GA-9. Sem isso o salvamento automático sobrescreve o que um agente gravou ou acusa conflito falso com a própria gravação.
Decisão: cada aba guarda a base do disco (tamanho, data e hash do último conteúdo lido ou gravado). Toda gravação, manual ou automática, confere o disco imediatamente antes de escrever, sem depender do observador; se diferir, não grava e a aba entra em conflito. Evento do observador cujo conteúdo bate com a base é ignorado. Uma fila por arquivo, uma gravação por vez; o marcador de não salvo só some se a versão gravada é a atual. Mecanismo: temporário na mesma pasta com nome reservado e aleatório, criação exclusiva, descarga em disco e renomeação por cima; o padrão de nome não aparece na árvore nem no observador; órfãos são limpos ao abrir o projeto; arquivo que é link é gravado no alvo, dentro do projeto; o atributo somente leitura é conferido antes; bloqueio passageiro (arquivo em uso) tem até 3 tentativas em cerca de 1 segundo. Fins de linha: preservados por linha, inclusive em arquivo misto; a IDE nunca altera quebra final nem espaços. Leitura em UTF-8 estrito; BOM guardado como atributo da aba.
Alternativas descartadas: gravar no lugar sem atomicidade → afrouxaria R-03.4; depender só do observador → corrida de até 2 segundos.
Consequências: limitações declaradas: janela residual de milissegundos entre conferir e renomear; a substituição troca a identidade do arquivo (hardlink e fluxos alternativos de dados se perdem); observadores de terceiros veem apagar e criar. A preservação por linha no CodeMirror 6 precisa ser confirmada na fatia do editor; se não for viável, volta ao Eduardo.
Custo de reverter: médio.
Status: vigente

## D-049 — Estado do Mimic em JSON por domínio, versionado, com identidade estável de projeto e pasta de dados por ambiente
Data: 2026-11-11
Decidido por: Claude
Contexto: gaps GD-4 a GD-9, GD-17 a GD-21, GQ-9, GI-6 a GI-8, GS-13, GA-23. A spec atribuía à D-025 escolhas que ela não continha.
Decisão: pasta `%APPDATA%\Mimic\dados\` com `projetos.json` (projetos, projeto ativo), `configuracoes.json` (salvamento automático, ícones) e `janela.json` (janela, painéis), cada um com `versaoEsquema`. Projeto: `id` UUID imutável, nome de exibição, cor como chave da paleta, `pastas` como lista de objetos. Só o processo principal lê e grava; gravação com atraso curto que funde alterações, por temporário e renomeação, com descarga ao sair. Leitura validada por esquema: arquivo ausente = primeira execução; erro de leitura = nova tentativa e nunca é tratado como corrupção; JSON inválido = restaura a última cópia boa (`.bak`); campo inválido = volta ao padrão sem derrubar o resto. Migrações sequenciais testadas; versão mais nova que a conhecida não é sobrescrita. Nada de estado em armazenamento da interface. Nenhum campo causa execução nem guarda segredo. Pasta de dados e trava de instância separadas para uso diário (`Mimic`), desenvolvimento (`Mimic-dev`) e cada execução de teste (temporária). Dado que só cresce vai em arquivo de acréscimo com rotação. Log em `%APPDATA%\Mimic\logs\mimic.log`, JSON por linha, 5 MB com 3 arquivos, sem conteúdo de arquivo, entrada ou saída de terminal, área de transferência nem variáveis de ambiente.
Alternativas descartadas: SQLite → mais um módulo nativo sem ganho para poucos KB com um só escritor; arquivo único → uma corrupção levaria projetos e configurações juntos.
Consequências: backup é copiar a pasta de dados com o Mimic fechado; sem portabilidade entre máquinas. Reavaliar SQLite quando houver consulta sobre histórico ou mais de um processo escrevendo.
Custo de reverter: médio.
Status: vigente

## D-050 — Contrato entre processos, confinamento de caminhos e identidade de pasta
Data: 2026-11-11
Decidido por: Claude
Contexto: gaps GQ-7, GQ-8, GS-3, GS-4, GD-12 a GD-15, GT-44, GA-24, GA-26.
Decisão: inventário fechado de canais com esquema de entrada e saída, validado no processo que executa, com rejeição de campo desconhecido e limite de tamanho; erro único com código estável e mensagem em pt-BR; um teste falha se existir canal fora do inventário. A interface nunca envia caminho absoluto: envia id do projeto, id da pasta e caminho relativo. Projeto só entra pelo diálogo nativo aberto pelo principal ou pelo arquivo de estado validado. Confinamento sobre o caminho real resolvido, por componente, refeito na abertura; recusados antes de tocar o disco: UNC e prefixos de dispositivo vindos da interface, `:` no nome, nomes reservados, final em ponto ou espaço, caractere de controle. Identidade de pasta pela chave canônica do caminho real, usada na regra de "mesma pasta" e no confinamento, com uma função única testada por tabela. Link ou junção: aparece na árvore com marca; alvo dentro do projeto é seguido e a aba é identificada pelo caminho real; alvo fora não é seguido e mostra mensagem; o observador não segue links. Regra de negócio em serviços do principal, independentes do transporte.
Alternativas descartadas: comparação textual de caminho → junção, nome curto, unidade mapeada e prefixos enganam.
Consequências: hardlink para fora do projeto não é detectável: risco aceito e declarado.
Custo de reverter: alto.
Status: vigente

## D-051 — Segurança do aplicativo: configuração do Electron, conteúdo não confiável e execução
Data: 2026-11-11
Decidido por: Claude
Contexto: gaps GS-1, GS-2, GS-5 a GS-8, GS-10 a GS-12, GS-14 a GS-20, GS-22 a GS-24, GQ-14, GQ-16.
Decisão: janela com isolamento de contexto, sandbox, sem integração com Node, sem `webview`; preload com funções nomeadas; fuses do executável restritos; interface servida por esquema próprio, nunca `file://`; arquivos do projeto exibidos por outro esquema e outra origem; política de conteúdo restrita por cabeçalho, sem script inline; navegação, novas janelas e pedidos de permissão sempre negados; sem menu padrão; recarga e ferramentas de desenvolvedor só em desenvolvimento. Rede: os processos do Mimic não fazem conexão nem escutam porta; os programas dos terminais ficam fora dessa regra. Links: um ponto único no principal abre só `http` e `https`. Markdown: HTML embutido aparece como texto; lista fechada de elementos; imagem só relativa, dentro do projeto, de tipos fechados. Terminal: área de transferência por sequência de escape desligada; link embutido passa pelo ponto único; título do programa tratado como texto. Abrir ou exibir uma pasta nunca executa nada que venha dela: a leitura de branch não usa `git status`, roda sem shell, por caminho absoluto do `git.exe` resolvido pelo PATH do sistema (ignorando entradas dentro de projeto), com monitor de arquivos e hooks desligados, sem travas opcionais, com tempo limite; `pwsh.exe` e `powershell.exe` também por caminho absoluto, detectados por resolução no PATH e execução (o pwsh desta máquina é alias da Store). Ambiente do terminal: o do processo do Mimic no momento em que ele abriu, sem as variáveis do Electron, do Node e do modo de desenvolvimento; a interface não envia variável nenhuma; segredo nunca entra em variável de ambiente. Ícones SVG de terceiros copiados em versão fixa, verificados no build e exibidos como imagem. Dependências: instalação reprodutível, scripts de instalação só os nomeados, `npm audit` sem alta ou crítica como portão, licenças conferidas. Linha de comando ignorada na v1; sem protocolo próprio nem associação de arquivo. Os critérios de segurança são testes automatizados permanentes (corpus de Markdown, corpus de nomes, matriz de canais, canários de git e de executável, filtro de rede).
Alternativas descartadas: HTML do Markdown limpo por lista de tags → mais bonito em READMEs, mais superfície de ataque na página que tem o canal do terminal; levado ao Eduardo na rodada 7.
Consequências: riscos aceitos e declarados: sem assinatura, um processo do próprio usuário (inclusive um agente) pode alterar o código do Mimic; nenhuma regra da v1 protege o Mimic do que roda no terminal. A `KAISER_HOME` não é variável do Windows: é injetada pelo Claude Code a partir do `settings.json` dele; o critério da D-043 passa a ser "o Claude Code sobe e os ganchos do Kaiser rodam".
Custo de reverter: médio.
Status: vigente

## D-052 — Observador de arquivos e leitura de git atrás de interfaces próprias
Data: 2026-11-11
Decidido por: Claude
Contexto: gaps GQ-13, GQ-14, GA-26, GA-28, GD-14.
Decisão: observador atrás de uma interface com substituto para teste; um observador por pasta de projeto; o principal mantém as assinaturas (pastas abertas na árvore, arquivos em aba, pasta do git) e repassa à interface "pasta mudou" agrupado em janelas de 100 a 300 ms; a interface relista a pasta. Em estouro ou erro: relistar e reconferir abas; em falha permanente: aviso "A árvore pode estar desatualizada" com a ação "Atualizar", que também existe como comando permanente. Pasta do projeto que some com o Mimic aberto: o projeto passa a indisponível, as abas mantêm o texto e os terminais seguem até encerrar. Verificação de cada projeto no arranque é assíncrona, independente e com limite de 2 segundos. Git: leitor atrás de interface, assíncrono, uma execução por repositório por vez; observa a pasta do git resolvida mesmo fora da raiz do projeto (worktree, subpasta de repositório); "só local" = branch sem upstream configurado; estados extras: sem commits, HEAD destacado, upstream apagado, rebase ou merge em andamento, git indisponível.
Alternativas descartadas: `fs.watch` recursivo do Node → fica como reserva se o @parcel/watcher der problema.
Consequências: disco local NTFS é o alvo; pasta em rede ou removível abre com aviso de que a atualização automática pode falhar.
Custo de reverter: baixo.
Status: vigente

## D-053 — Estratégia de teste e verificação única local
Data: 2026-11-11
Decidido por: Claude
Contexto: gaps GQ-18, GT-03, GT-04, GT-07, GT-08, GI-5, GI-12, GI-16, GD-20.
Decisão: unitário (Vitest) para regra pura e máquinas de estado, com relógio falso para limites inferiores de tempo; integração em Node com recursos reais em pasta temporária (arquivos, observador, repositórios git, processo de terminais com pwsh real, PID e porta); ponta a ponta com Playwright contra o build de produção desempacotado, com pasta de dados temporária por teste. Confirmações e avisos são desenhados na interface, nunca diálogos nativos; um módulo único embrulha escolher pasta, abrir no Explorer e abrir link, substituível só em teste; ponte de teste (texto do buffer do terminal, marcas de desempenho) ativa só com variável de teste, com um teste que prova que ela não existe no build normal. Esperas por condição com teto, nunca pausa fixa. A suíte roda com salvamento automático desligado por padrão, exceto os testes de F-08. Desempenho: medido no build de produção, na tomada, com os antivírus ligados, em série, com marcas gravadas pelo aplicativo; máquina de referência registrada em cada evidência (notebook i5-1334U, 15,7 GB). Dados de teste gerados por script (lista na Parte 4 do relatório integral de QA); `.gitattributes` desde o primeiro commit de código, porque `core.autocrlf=true` converteria os arquivos de fim de linha. Portão: um comando local único (lint, tipos, unitários, integração, build, ponta a ponta, auditoria de dependências); cada critério de aceite mapeado para um teste nomeado, e um teste falha se houver critério sem teste. Não automatizável nesta máquina (suspender e retomar, segundo monitor, desligamento do Windows, teclado físico): roteiro manual executado pela sessão quando possível, ou lacuna declarada.
Alternativas descartadas: testar contra o modo de desenvolvimento → números e comportamento diferentes do que o Eduardo usa.
Consequências: a tradução dos itens da `verificacao-entrega.md` e do `padrao-front.md` que não se aplicam a aplicativo desktop depende de aprovação do Eduardo (rodada 7).
Custo de reverter: baixo.
Status: vigente

## D-054 — Uso diário por cópia versionada fora do repositório
Data: 2026-11-11
Decidido por: Claude
Contexto: gaps GI-4, GI-9, GA-32, GA-33, GQ-1. O Eduardo vai desenvolver o Mimic dentro do Mimic; rodar da árvore de trabalho quebraria a IDE em uso.
Decisão: a cópia de uso diário fica em `%LOCALAPPDATA%\Programs\Mimic\versoes\<versão>`, gerada por um comando que só roda com a verificação verde; mantém as 2 anteriores; a nova vale na próxima abertura; voltar é reapontar o atalho. Atalho no Menu Iniciar. Sem instalador, sem atualizador. Formato do executável: decidido na fundação pela prova com o Smart App Control: `Mimic.exe` empacotado se for aceito; senão, o `electron.exe` original intacto apontando para a pasta do aplicativo, com o ícone (D-042) no atalho e na janela.
Alternativas descartadas: rodar sempre em modo de desenvolvimento → lento e instável para uso diário.
Consequências: se o executável com ícone próprio for bloqueado, o ícone na barra de tarefas pode ser o do Electron; isso vai ao Eduardo quando a prova for feita.
Custo de reverter: baixo.
Status: vigente

## D-055 — Pontos de extensão da v1 para as entregas já decididas
Data: 2026-11-11
Decidido por: Claude
Contexto: gaps GQ-19, GS-21. A D-006 pede que a base deixe lugar para o que vem depois.
Decisão: sem implementar nada das entregas seguintes, a v1 nasce com: endereçamento por projeto, pasta e caminho relativo (D-023); observador e leitor de git por pasta; entidade terminal com tipo, comando, ambiente adicional e metadados, e lista de terminais do projeto como dado (D-031 a D-033); o processo de terminais aceita escrita vinda do principal (D-035); ambiente do terminal resolvido no principal a partir da configuração do projeto (D-036); comandos como serviços independentes do transporte (D-037); painel lateral como lista de vistas com uma registrada e área principal aceitando tipos de aba além de arquivo (aba de git, D-040); a camada de terminal não descarta campainha nem sequências de status dos agentes. Regras permanentes: rede futura só pelo processo principal, por lista de destinos por integração; segredos atrás de uma interface própria no cofre do Windows, nunca na interface, no estado, no log ou no ambiente dos terminais; conteúdo web de terceiros em área própria, sem preload; dado vindo de agente é entrada não confiável.
Alternativas descartadas: sistema de extensões, barramento de eventos genérico ou camada de provedores → excesso para o que foi decidido.
Consequências: os planos são conferidos contra esta lista.
Custo de reverter: médio.
Status: vigente

## D-056 — Conflito entre o texto do usuário e uma alteração externa
Data: 2026-11-11
Decidido por: Eduardo (aceitou a recomendação; "sim para tudo" à rodada 7)
Contexto: gaps GA-1, GF-5, GD-1: a máquina de estados do conflito não fechava.
Decisão: aba suja cujo arquivo muda no disco entra em conflito: o salvamento automático para naquela aba e aparece o aviso com "Recarregar do disco" e "Manter minha versão". Nenhuma das duas grava sozinha. "Manter minha versão" fecha o aviso e mantém a aba suja e sem salvamento automático; Ctrl+S então pergunta "O arquivo mudou no disco. Sobrescrever com a sua versão?". "Recarregar do disco" entra no histórico de desfazer (Ctrl+Z devolve o texto). Nova alteração externa reabre o aviso. Na v1 a escolha é sem ver a diferença.
Alternativas descartadas: salvar a versão do usuário num arquivo ao lado → não pedido; ver diferença → depende da entrega de git.
Consequências: recarga automática de aba limpa também vira um passo do histórico de desfazer (GA-4).
Custo de reverter: baixo.
Status: vigente

## D-057 — Arquivo apagado por fora nunca é recriado pelo salvamento automático
Data: 2026-11-11
Decidido por: Eduardo (aceitou a recomendação; "sim para tudo" à rodada 7)
Contexto: gaps GA-5, GD-16, GQ-11: trocar de branch com aba aberta recriava arquivo fantasma.
Decisão: o salvamento automático nunca recria arquivo apagado; só Ctrl+S, depois de perguntar "Este arquivo foi apagado no disco. Recriar?". Renomear por fora equivale a apagar. Se o arquivo reaparece, a aba volta ao normal.
Alternativas descartadas: recriar automaticamente → arquivo fantasma entra no próximo commit do agente.
Consequências: aba limpa de arquivo apagado continua aberta, marcada, até o usuário fechar.
Custo de reverter: baixo.
Status: vigente

## D-058 — Fechamento: grava em silêncio e pergunta só quando há risco
Data: 2026-11-11
Decidido por: Eduardo (aceitou a recomendação; "sim para tudo" à rodada 7)
Contexto: gaps GA-3, GA-11, GF-4, GQ-17.
Decisão: com o salvamento automático ligado, fechar aba, projeto ou o Mimic grava antes, em silêncio. A confirmação só aparece se a gravação falhar, se houver aba em conflito ou apagada no disco, ou se houver terminal em execução. É um aviso único que lista arquivos e terminais; "Salvar tudo e fechar" aborta se qualquer gravação falhar e mostra qual. Fechar um projeto com terminal em execução também pergunta. Com o salvamento automático desligado, toda aba suja entra no aviso.
Alternativas descartadas: perguntar sempre → ruído diário; fechar sem gravar → perda de texto.
Consequências: substitui a leitura incondicional de R-03.6 do rascunho.
Custo de reverter: baixo.
Status: vigente

## D-059 — Recuperação de texto não salvo após encerramento anormal
Data: 2026-11-11
Decidido por: Eduardo (aceitou a recomendação; "sim para tudo" à rodada 7)
Contexto: gaps GA-10, GQ-12, GI-14. D-012: perder texto não salvo é fracasso. Acréscimo de escopo aceito por ele.
Decisão: o Mimic guarda cópia do texto de abas sujas na pasta de dados a cada poucos segundos e, na abertura seguinte a um encerramento anormal (queda, reinício do Windows), oferece "Recuperar" ou "Descartar" por arquivo.
Alternativas descartadas: aceitar o risco → contraria a D-012.
Consequências: a cópia fica só na máquina, na pasta de dados do Mimic, e é apagada quando a aba é salva ou fechada normalmente.
Custo de reverter: baixo.
Status: vigente

## D-060 — Com o foco no terminal, o Mimic só captura atalhos de navegação
Data: 2026-11-11
Decidido por: Eduardo (aceitou a recomendação; "sim para tudo" à rodada 7)
Contexto: gaps GA-2, GF-3. Atalhos do rascunho colidiam com os do Claude Code (Ctrl+O, Shift+Tab, Alt+V, Shift+Enter).
Decisão: com o foco no terminal, o Mimic captura só uma lista fechada de atalhos de navegação; todo o resto vai para o programa, inclusive Ctrl+O, Ctrl+P, Ctrl+Tab, Shift+Tab e Alt+V. "Abrir projeto" por Ctrl+O vale fora do terminal. Shift+Enter envia nova linha ao programa. Os ganchos do Orca e o `cswap` da configuração do Claude Code continuam rodando também nos terminais do Mimic.
Alternativas descartadas: capturar os atalhos do Mimic sempre → quebra o uso central com agentes.
Consequências: a v1 ganha critério de aceite com o Claude Code e o Kaiser rodando no terminal do Mimic.
Custo de reverter: baixo.
Status: vigente

## D-061 — Indicador "em execução" inclui agente aberto e parado
Data: 2026-11-11
Decidido por: Eduardo (aceitou a recomendação; "sim para tudo" à rodada 7)
Contexto: efeito visível da D-047.
Decisão: o indicador acende quando há programa rodando além do shell. Um agente aberto e parado mantém o indicador aceso, e fechar o Mimic ou o projeto com agente aberto sempre pergunta.
Alternativas descartadas: distinguir agente trabalhando de agente esperando na v1 → é da entrega de agentes (D-033).
Consequências: nenhuma além das descritas.
Custo de reverter: baixo.
Status: vigente

## D-062 — Ícones: duas opções por tipo de arquivo
Data: 2026-11-11
Decidido por: Eduardo (aceitou a recomendação; "sim para tudo" à rodada 7)
Contexto: gaps GF-7, GD-19, GA-30: a D-026 admitia duas leituras.
Decisão: para cada tipo de arquivo o usuário escolhe entre o ícone daquele tipo no Symbols e no Material. Pastas (aberta e fechada) e o ícone genérico entram como linhas. Grava-se só o que difere do padrão.
Alternativas descartadas: catálogo livre com todos os ícones das duas famílias → seletor com centenas de opções.
Consequências: tipo sem ícone em uma das famílias usa o da outra.
Custo de reverter: baixo.
Status: vigente

## D-063 — Código com cores fixas; a cor do projeto fica na moldura
Data: 2026-11-11
Decidido por: Eduardo (aceitou a recomendação; "sim para tudo" à rodada 7)
Contexto: gap GF-23: no mockup as palavras-chave usavam a cor do projeto, e a spec não dizia.
Decisão: o realce de sintaxe tem cores fixas em todos os projetos. A cor do projeto tinge barra de título, aba ativa, seleção, cursor e destaques.
Alternativas descartadas: realce tingido pela cor do projeto → muda a leitura do código a cada projeto e exige contraste em 8 cores.
Consequências: o mockup é corrigido.
Custo de reverter: baixo.
Status: vigente

## D-064 — Projetos: nome e cor voltam ao reabrir; pastas recusadas
Data: 2026-11-11
Decidido por: Eduardo (aceitou a recomendação; "sim para tudo" à rodada 7)
Contexto: gaps GA-22, GA-24, GF-15, GD-13.
Decisão: nome de exibição e cor escolhidos são guardados por pasta e voltam se o projeto for fechado e reaberto, sem lista de recentes na interface. O Mimic recusa abrir raiz de disco, pasta que esteja dentro de um projeto aberto ou que contenha um projeto aberto, e a própria pasta de dados do Mimic. Pasta de rede ou removível abre com aviso.
Alternativas descartadas: projetos aninhados com buffer compartilhado → mais complexo sem necessidade na v1.
Consequências: a D-049 guarda projetos fechados como registros sem interface.
Custo de reverter: baixo.
Status: vigente

## D-065 — 5 projetos com 3 terminais é garantia, não teto; nenhum terminal é criado sozinho
Data: 2026-11-11
Decidido por: Eduardo (aceitou a recomendação; "sim para tudo" à rodada 7)
Contexto: gaps GA-15, GA-16, GI-15, GF-10. Detalha a D-015.
Decisão: o desempenho é garantido e testado até 5 projetos com 3 terminais cada; acima disso não há trava. O Mimic não cria terminal sozinho: o painel vazio mostra o botão "Novo terminal" com o atalho.
Alternativas descartadas: teto rígido → bloquearia uso legítimo; criar terminal ao ativar projeto → processos abertos sem pedido.
Consequências: teto de memória medido no teste de carga.
Custo de reverter: baixo.
Status: vigente

## D-066 — Markdown: HTML embutido aparece como texto; links entre documentos abrem em aba
Data: 2026-11-11
Decidido por: Eduardo (aceitou a recomendação; "sim para tudo" à rodada 7)
Contexto: gaps GA-29, GS-8, GF-18.
Decisão: HTML dentro do arquivo Markdown aparece como texto literal. Link relativo para arquivo do projeto abre em aba; âncora rola a visualização; link para fora do projeto é recusado com mensagem.
Alternativas descartadas: HTML limpo por lista de tags → mais superfície de ataque na página que tem o canal do terminal.
Consequências: READMEs que usam HTML ficam menos bonitos.
Custo de reverter: baixo.
Status: vigente

## D-067 — Maximizar o terminal e esconder a árvore entram na v1
Data: 2026-11-11
Decidido por: Eduardo (aceitou a recomendação; "sim para tudo" à rodada 7)
Contexto: gap GA-20: com agentes o terminal é a área principal.
Decisão: há atalho e botão para maximizar e restaurar o terminal e para esconder e mostrar a árvore.
Alternativas descartadas: deixar para depois → o uso central ficaria apertado.
Consequências: substitui "reorganizar painéis" fora de escopo só nesses dois gestos.
Custo de reverter: baixo.
Status: vigente

## D-068 — Pequenos acréscimos da v1 e itens declarados fora
Data: 2026-11-11
Decidido por: Eduardo (aceitou a recomendação; "sim para tudo" à rodada 7)
Contexto: gaps GA-35, GA-36, GF-11, GF-17.
Decisão: entram: botão de fechar nas abas do editor e do terminal (e clique do meio), "Copiar caminho" e "Copiar caminho relativo" de um arquivo, e tamanho de fonte do editor e do terminal. Ficam fora: visualizador de imagem, clicar em caminho de arquivo na saída do terminal e abrir pelo comando `mimic <pasta>`.
Alternativas descartadas: nenhuma.
Consequências: a linha de comando segue ignorada (D-051).
Custo de reverter: baixo.
Status: vigente

## D-069 — Uso diário por cópia separada; Smart App Control nunca é desligado
Data: 2026-11-11
Decidido por: Eduardo (aceitou a recomendação; "sim para tudo" à rodada 7)
Contexto: efeito visível da D-054.
Decisão: o Mimic de uso diário roda de uma cópia separada da pasta de desenvolvimento, aberta por atalho. Se o Windows bloquear o executável com ícone próprio, ele roda pelo Electron original e o ícone do Mimic aparece na janela e no atalho.
Alternativas descartadas: desligar o Smart App Control → irreversível sem reinstalar o Windows.
Consequências: o ícone na barra de tarefas pode ser o do Electron, a confirmar na fundação.
Custo de reverter: baixo.
Status: vigente

## D-070 — Abrir arquivo pelo nome (Ctrl+P) volta para a v1
Data: 2026-11-11
Decidido por: Eduardo (aceitou a recomendação; "sim para tudo" à rodada 7)
Contexto: risco RI-1 do analista: sem isso e sem busca no projeto, achar um arquivo em repositório grande ameaça o critério de sucesso (D-012). Reverte em parte o corte da D-007.
Decisão: a v1 tem abrir arquivo pelo nome com Ctrl+P. A busca no conteúdo do projeto continua fora.
Alternativas descartadas: manter o corte → maior chance de ele voltar ao editor atual.
Consequências: a lista de arquivos ignora `.git` e `node_modules` (decisão técnica da sessão, na spec).
Custo de reverter: baixo.
Status: vigente

## D-071 — Paleta de 8 cores de projeto e preferências fixas do editor
Data: 2026-11-11
Decidido por: Claude
Contexto: gaps GF-9, GF-17, GA-7, GD-17: valores inexistentes em qualquer documento.
Decisão: paleta, na ordem de atribuição: Coral #E58F6A, Céu #6FB7D9, Lilás #B9A3EE, Menta #6FCFA5, Âmbar #E2B55A, Rosa #E58BB3, Turquesa #5CC8C8, Limão #B5CF6A. Gravada como chave (c1 a c8), não como valor. Próxima cor = menor chave não usada entre os projetos abertos; com todas em uso, a menos usada. Indicadores (não salvo, em execução, erro) têm forma própria além da cor. Editor: indentação detectada pelo arquivo, padrão de 2 espaços; sem quebra visual de linha, exceto Markdown; numeração de linha; fechamento de pares; comentar linha com Ctrl+/; ir para linha com Ctrl+G; fonte JetBrains Mono embutida, tamanho padrão 13.
Alternativas descartadas: gravar a cor em hexadecimal → envelhece quando a paleta for ajustada.
Consequências: os valores são mostrados ao Eduardo no mockup estendido antes da aprovação da spec; contraste verificado por teste.
Custo de reverter: baixo.
Status: vigente

## D-072 — Ajustes técnicos da conferência de cobertura da spec
Data: 2026-11-11
Decidido por: Claude
Contexto: a conferência da spec v2 (dois agentes, 2026-11-11) apontou contradições entre as decisões D-045, D-047, D-051, D-053 e a spec.
Decisão: (1) Saída do terminal: o processo de terminais guarda, por terminal, um buffer circular dos bytes mais recentes (2 MiB) e o reenvia quando a interface é anexada de novo, seguido de um redimensionamento para forçar o redesenho; ajusta a D-045, que mantinha o histórico só na interface. (2) Travas do executável (fuses): entram nas provas da fundação junto com o Smart App Control e o Playwright; o artefato de teste difere do de uso diário só na trava de depuração; se o executável original do Electron precisar ficar intacto, as travas não se aplicam e isso entra nos riscos aceitos. (3) Detecção de "em execução" (D-047): o mecanismo é provado na fundação com o custo medido para 15 terminais; primeiro caminho a provar, um único processo auxiliar persistente que responde pelos descendentes de todos os terminais numa consulta por segundo. (4) Árvore de processos (D-046): antes de adotar dependência para Job Object, medir se fechar o terminal já derruba npm → cmd → node. (5) Portão: os testes de longa duração (minimizado por 30 minutos, sessão de 8 horas) formam um grupo à parte, rodado só na verificação de entrega; o comando único de cada fatia não os inclui. (6) Barreira de commit: ganchos versionados do git com lint, tipos e unitários; os ganchos do Kaiser são do Claude Code e continuam valendo por cima. (7) Volta de versão: cópia dos dados antes de cada migração; a versão antiga carrega a cópia que conhece e não grava por cima de dados mais novos. (8) Abertura de arquivo: o tamanho é conferido antes de ler, com teto de 50 MiB.
Alternativas descartadas: manter o histórico do terminal só na interface → recarregar a interface apagaria a saída e quebraria a tela de um agente aberto; emulador de terminal completo no processo de terminais → mais código do que o buffer de bytes resolve.
Consequências: 30 MiB de memória a mais com 15 terminais, incluídos no teto medido; a spec passa à versão 2.2.
Custo de reverter: baixo.
Status: vigente

## D-073 — Ícone do Mimic refeito a partir da imagem do Mimic Tear (a forma de slime)
Data: 2026-11-11
Decidido por: Eduardo
Contexto: ao ver o mockup das telas ele disse "odiei o icon atual" e enviou a imagem do item do jogo: "como pode ver ele parece um slime, então nós vamos utilizar isso como base para poder criar um ícone bonito".
Decisão: o ícone do aplicativo é redesenhado com base na forma da imagem enviada: um slime translúcido prateado-azulado, com brilho, diante de uma lápide em arco. Substitui o desenho de gota da primeira versão.
Alternativas descartadas: a gota prateada do primeiro mockup → rejeitada por ele.
Consequências: continua valendo a D-042: desenho original inspirado na imagem, sem copiar o arquivo de arte do jogo.
Custo de reverter: baixo.
Status: vigente

## D-074 — Área principal mostra editor ou terminal; os dois juntos só dividindo a tela por escolha
Data: 2026-11-11
Decidido por: Eduardo
Contexto: em palavras dele: "a visualização deve ser ou terminal ou editor de código, se quiser os dois precisamos escolher dividir a tela".
Decisão: a área principal mostra uma coisa por vez, editor ou terminal, ocupando todo o espaço. Para ver os dois, o usuário escolhe dividir a tela.
Alternativas descartadas: editor em cima e terminal embaixo sempre visíveis (rascunhos e spec v2.2) → rejeitado por ele.
Consequências: substitui o layout de R-06.5 e a D-067 no que diz respeito a maximizar o terminal; a spec e o mockup são refeitos nesse ponto. Em aberto: orientação da divisão.
Custo de reverter: médio.
Status: vigente

## D-075 — Tema mais escuro e tela mais bem preenchida
Data: 2026-11-11
Decidido por: Eduardo
Contexto: em palavras dele: "sobre cores queria ela mais dark" e "quero espaço de tela mais bem preenchido".
Decisão: o fundo e os painéis ficam mais escuros que no mockup de 2026-11-11, e o layout reduz áreas vazias.
Alternativas descartadas: nenhuma.
Consequências: os tokens de cor e o contraste (CA-06.4) são recalculados sobre o fundo novo.
Custo de reverter: baixo.
Status: vigente

## D-076 — A barra de título mostra sempre o nome Mimic, além do projeto e do arquivo
Data: 2026-11-11
Decidido por: Eduardo
Contexto: em palavras dele: "legal mostrar o nome do projeto/arquivo, mas continue mostrando o nome mimic".
Decisão: a barra de título mostra o ícone, o nome "Mimic" e, em seguida, projeto e arquivo.
Alternativas descartadas: só projeto e arquivo → rejeitado por ele.
Consequências: ajusta R-06.4.
Custo de reverter: baixo.
Status: vigente; em parte substituída por R-17.3 (D-295)

## D-077 — O máximo de IntelliSense possível
Data: 2026-11-11
Decidido por: Eduardo
Contexto: em palavras dele: "quero o máximo de intellisense possível nesses projetos". Reverte o corte da D-007 (autocompletar por linguagem, ir para definição e erros estavam fora).
Decisão: o Mimic terá inteligência de linguagem no editor: autocompletar, ir para definição, erros, informação ao passar o mouse e o que mais for viável.
Alternativas descartadas: editor sem inteligência de linguagem → era o corte da D-007.
Consequências: em aberto: em qual entrega entra (na v1 ou logo depois), quais linguagens são prioridade, e se a escolha de editor da D-025 (CodeMirror 6 em vez de Monaco) continua a melhor com esse requisito; pesquisa em andamento antes da pergunta.
Custo de reverter: alto — pode mudar o editor.
Status: vigente

## D-078 — Painel de contexto à direita com a task do ClickUp e a PR da sessão
Data: 2026-11-11
Decidido por: Eduardo
Contexto: em palavras dele: "se aquele projeto ou aquela sessão estiver falando sobre uma task/PR específica, ou seja um incident como é nosso caso aqui, mostre em algum lugar e daí abra um canvas à direita, mostrando task do ClickUp completinha [...] já na PR a mesma coisa". Ele deixou a forma de integração para a sessão decidir (iframe, API, token ou MCP).
Decisão: quando o projeto ou a sessão trata de uma task ou PR, o Mimic indica isso e permite abrir um painel à direita com a task do ClickUp completa e com a PR.
Alternativas descartadas: nenhuma.
Consequências: antecipa parte da D-004 (ClickUp) e da D-040 (Kaiser na interface). Em aberto: em qual entrega entra e como o Mimic sabe qual task ou PR está em pauta.
Custo de reverter: baixo.
Status: vigente

## D-079 — Integração do painel de contexto: API do ClickUp com token no cofre do Windows, e PR pelo `gh`
Data: 2026-11-11
Decidido por: Claude
Contexto: a D-078 deixou a forma de integração para a sessão. Fatos da `visao.md`: o ClickUp recomenda token pessoal para uso pessoal; o MCP do ClickUp é só OAuth e pensado para assistentes; o Kaiser já lê o ClickUp pela API com `CLICKUP_API_TOKEN` e lê PRs pelo `gh`, que já está autenticado na máquina.
Decisão: ClickUp: o processo principal chama a API do ClickUp com o token pessoal do Eduardo, guardado no cofre de credenciais do Windows e pedido a ele uma vez; os dados são desenhados no visual do Mimic. PR: o processo principal usa o `gh` já instalado e autenticado, sem guardar token. Na primeira versão do painel, só leitura. A task ou PR em pauta é descoberta pelo identificador no nome da branch e pela PR aberta da branch, com escolha manual quando não houver.
Alternativas descartadas: iframe do ClickUp ou do GitHub → exige login dentro do Mimic, pode ser bloqueado pelos sites e traria conteúdo web de terceiros para dentro da janela; MCP → é interface para agentes, com limite diário e OAuth, e o Mimic não precisa de um modelo para ler uma task; reaproveitar o painel web do Kaiser → fica para a integração do Kaiser (D-040).
Consequências: é a primeira rede feita pelo próprio Mimic: a regra "sem rede" (RG-1) passa a ter uma exceção nomeada (ClickUp e GitHub, só pelo processo principal, D-055). HIPÓTESE a verificar na entrega: limites de taxa do plano do workspace e campos disponíveis na API.
Custo de reverter: baixo.
Status: vigente

## D-080 — Mockup da segunda versão aprovado: ícone, tema, layout e painel de contexto
Data: 2026-11-11
Decidido por: Eduardo ("esses ajustes de agora ficaram perfeitos [...] ficou tudo muito bom mesmo")
Contexto: mockup `mockups/telas-v1.html`, versão 2 (https://claude.ai/artifact/1tWZJVvzRq6wzjnFGu86B7), feito a partir das D-073 a D-078.
Decisão: valem como referência visual da v1: o ícone do slime diante da lápide em arco; o tema bem escuro; a barra de título com "Mimic", projeto e arquivo, o seletor de visão (Editor, Terminal, Dividir) e o chip de contexto; a área principal com uma visão por vez; a divisão lado a lado com divisória arrastável; o painel de contexto à direita com as abas Task e PR; a paleta de 8 cores da D-071.
Alternativas descartadas: o mockup da primeira versão (gota prateada, editor em cima e terminal embaixo).
Consequências: fecha os gaps GF-9 e GF-57 no que depende do aceite visual; os tokens de cor são tirados deste mockup e o contraste é reconferido por teste.
Custo de reverter: baixo.
Status: vigente

## D-081 — IntelliSense e painel de contexto entram na v1
Data: 2026-11-11
Decidido por: Eduardo ("tudo isso entra na v1")
Contexto: a sessão recomendou deixar o IntelliSense (D-077) e o painel de task e PR (D-078) para a entrega seguinte à v1; ele decidiu que entram na v1.
Decisão: a v1 inclui a inteligência de linguagem no editor e o painel de contexto com a task do ClickUp e a PR.
Alternativas descartadas: entrega seguinte à v1 → recomendação da sessão, não aceita.
Consequências: a v1 fica maior e o primeiro uso diário mais distante; a regra "sem rede" (RG-1) ganha a exceção nomeada do painel (D-079); a spec volta a ser ampliada e os pontos novos passam por caça de gaps antes da aprovação; substitui a D-019 e a D-043 no que diz respeito ao conteúdo da v1.
Custo de reverter: médio.
Status: vigente

## D-082 — IntelliSense: o Mimic identifica o tipo do arquivo e liga a inteligência sozinho; a forma técnica fica com a sessão
Data: 2026-11-11
Decidido por: Eduardo
Contexto: em palavras dele: "sobre a intellisense, você vai ter que caprichar nisso aí. Entender o tipo do arquivo e mandar ver".
Decisão: a inteligência de linguagem é automática: ao abrir um arquivo, o Mimic reconhece o tipo e ativa o que houver para ele, sem configuração do usuário. A qualidade desse recurso é prioridade da v1. A escolha técnica (editor, cliente e servidores de linguagem) foi delegada à sessão.
Alternativas descartadas: nenhuma.
Consequências: a sessão decide, com base na pesquisa em andamento, se o editor continua CodeMirror 6 ou passa a Monaco (D-025), e registra a decisão com alternativa e custo de reverter.
Custo de reverter: baixo.
Status: vigente

## D-083 — Inteligência de linguagem: CodeMirror 6 continua, com cliente LSP e servidores embutidos
Data: 2026-11-11
Decidido por: Claude (delegado pelo Eduardo na D-082)
Contexto: a D-077 e a D-081 puseram o máximo de IntelliSense na v1 e isso reabria a escolha de editor da D-025. Pesquisa do produto-analista de 2026-11-11 (resumo na `visao.md`): o Monaco sozinho não entende projeto (o Orca usa Monaco e tem quatro issues abertas pedindo isso); o caminho completo com Monaco puxa o `@codingame/monaco-vscode-api`, preso a uma versão exata do VS Code, com quebra frequente e o visual do VS Code; o cliente oficial `@codemirror/lsp-client` 6.3.0 (MIT, mantido) cobre sugestões, hover, ajuda de parâmetros, erros, definição, tipo, implementação, referências, renomear e formatar, e não cobre correções rápidas, dicas embutidas, realce semântico nem símbolos.
Decisão: o editor continua CodeMirror 6 (mantém a D-025). A inteligência usa o protocolo de servidores de linguagem, com `@codemirror/lsp-client` como base e uma implementação própria do espaço de trabalho (abrir e alterar arquivo sem aba, vários arquivos); as correções rápidas, ausentes do cliente oficial, são construídas por cima da extensão do cliente ou com o cliente do marimo (`@marimo-team/codemirror-languageserver`), o que a prova da fundação indicar. Os servidores vêm com o Mimic em versão fixa, sem compilar nada, e rodam como processos filhos do principal, com o Node do próprio Electron quando forem em Node: TypeScript e JavaScript (`typescript-language-server` com TypeScript até a versão 6; o servidor nativo do TypeScript 7 quando o projeto usa essa versão), JSON, CSS e HTML (bibliotecas de linguagem do VS Code), YAML (`yaml-language-server`), Markdown, Python (`basedpyright`), PowerShell (PowerShellEditorServices, com o PowerShell 7 da máquina), Tailwind e ESLint. A camada de servidores e de transporte é independente do editor.
Alternativas descartadas: Monaco com o cliente em modo estendido → entrega quase a experiência do VS Code, ao custo do visual próprio (aprovado na D-080) e de uma dependência pesada e instável para um produto de uma pessoa; Monaco em modo clássico → desaconselhado pelo próprio fornecedor e com o mesmo trabalho de servidores; inteligência só em memória sem servidor → serve para playground, não para projeto com `node_modules`.
Consequências: ficam fora da v1, por não existirem no cliente: dicas embutidas, realce semântico, estrutura do arquivo e busca de símbolo. Provas obrigatórias na fundação, com retorno ao Eduardo se falharem: o cliente no editor com um projeto real dele; o servidor rodando com o Node do Electron (a trava RunAsNode dos fuses pode impedir); o comando do servidor do TypeScript 7; quais servidores exigem recursos que o cliente não traz. Parte dos servidores executa código da pasta (ESLint, Tailwind, extensões e versão do TypeScript do projeto): a spec propõe um passo de confiança por pasta, pendente de resposta do Eduardo. Se a prova mostrar que o cliente não sustenta a qualidade pedida, a troca para Monaco volta ao Eduardo antes de qualquer tela do editor ser feita.
Custo de reverter: médio antes de o editor ser implementado, alto depois.
Status: vigente

## D-084 — Painel de contexto: descoberta da task, atualização e guarda do token
Data: 2026-11-11
Decidido por: Claude
Contexto: detalhamento da D-078 e da D-079 para a spec.
Decisão: a task é descoberta por um padrão de identificador no nome da branch, configurado por projeto, com vínculo manual lembrado por branch quando não houver correspondência; a PR é a aberta para a branch atual. Atualização ao abrir, ao trocar de branch, a pedido e a cada 2 minutos com o painel aberto. Token guardado no cofre de credenciais do Windows pela API de armazenamento seguro do Electron, pedido num diálogo do próprio Mimic. Conteúdo vindo do ClickUp e do GitHub é tratado como não confiável e segue as regras do preview de Markdown. Os testes usam substitutos do ClickUp e do `gh`.
Alternativas descartadas: ler o identificador da memória do Kaiser → acopla a v1 ao Kaiser, que entra na interface só depois (D-043); atualização por webhook → exige endereço público.
Consequências: a conferência com os serviços reais depende do token do Eduardo e fica como lacuna declarada até ele informá-lo no Mimic; a regra de rede (RG-1) passa a ter destino nomeado.
Custo de reverter: baixo.
Status: vigente

## D-085 — Arquitetura da inteligência de linguagem depois da caça de gaps
Data: 2026-11-11
Decidido por: Claude
Contexto: gaps HQ-1 a HQ-14, HQ-23 a HQ-25, HS-1, HS-3, HS-5 a HS-8, HS-16, HS-17, HT-02, HT-03. O arquiteto leu o código do `@codemirror/lsp-client` 6.3.0 e do `typescript-language-server` 6.0.3: o servidor de TypeScript cria o tsserver com `fork`, que usaria o executável do Mimic; o cliente recusa todo pedido vindo do servidor, aceita um cliente por editor e pula em silêncio arquivos sem editor ao renomear.
Decisão: ajusta a D-083. (1) Os servidores em Node rodam num `node.exe` oficial embutido, com hash conferido; a trava RunAsNode do executável continua desligada para uso como Node (D-051 intacta). (2) Uma camada do Mimic no processo principal fica entre a interface e os servidores: responde aos pedidos dos servidores (configuração por lista fechada, registro, progresso), reúne vários servidores do mesmo arquivo, guarda os problemas por projeto e valida o canal de linguagem (lista fechada de métodos, todo endereço conferido contra o projeto, limite de tamanho); o `@codemirror/lsp-client` cobre só o lado editor para servidor. (3) Um aplicador único de edições em vários arquivos, tudo ou nada, com conferência prévia e sem criar, renomear ou apagar arquivo. (4) Modo restrito como lista de vetores fechados, cada um com canário; servidor por caminho absoluto, pasta neutra e ambiente limpo; nenhuma configuração lida de arquivo da pasta; rede desligada por servidor. (5) Inventário de servidores com origem, versão, licença e hash; JSON, CSS e HTML por um servidor próprio pequeno sobre as bibliotecas de linguagem do VS Code, num processo compartilhado com YAML; ESLint por um servidor próprio mínimo que chama o ESLint do projeto confiável; PowerShellEditorServices baixado no preparo, com endereço fixo e hash; TypeScript 6 e 7 embutidos. (6) Ciclo de vida: ociosidade por linguagem e por projeto inativo, teto de memória pela árvore de processos, encerramento de árvore da D-046. (7) A supervisão começa no processo principal; se a medição mostrar atraso, passa a um processo utilitário próprio. (8) Plano de prova próprio antes de qualquer tela do editor.
Alternativas descartadas: rodar os servidores com o executável do Mimic → exige religar a trava e não resolve o `fork` interno; repassar o protocolo sem validar → a interface leria qualquer arquivo do disco; gravar direto em arquivos sem aba → sem desfazer e com corrida contra agentes.
Consequências: cerca de 80 MB a mais por cópia de uso diário; a RG-2, a D-049 e a D-051 passam a ter a exceção nomeada da confiança; se a prova falhar em qualidade, a troca para Monaco volta ao Eduardo.
Custo de reverter: médio.
Status: vigente

## D-086 — Segurança do painel de contexto: destino fixo, `gh` endurecido e guarda do token
Data: 2026-11-11
Decidido por: Claude
Contexto: gaps HS-2, HS-4, HS-9 a HS-15, HS-18 a HS-20, HQ-15 a HQ-20. A D-084 dizia "cofre de credenciais pela API de armazenamento seguro do Electron", que são mecanismos diferentes.
Decisão: ajusta a D-079 e a D-084. Token cifrado pela proteção de dados do Windows (armazenamento seguro do Electron), num arquivo próprio só de segredo, sem cópia `.bak`, um por ambiente, atrás da interface de segredos da D-055, com chave por conta; passa uma única vez pela interface, por canal só de escrita. Rede por um módulo único no processo principal, pela pilha do Node, com destino constante no código, só GET por operações nomeadas, sem seguir redirecionamento, certificado sempre validado, sem reutilizar conexão; o substituto de teste entra pela interface do cliente e não existe na cópia de uso diário; a política de conteúdo e o filtro da interface não mudam. `gh` por caminho absoluto, sem shell, pasta neutra, ambiente limpo, repositório explícito, subcomandos de lista fechada, tempo limite e saída validada. Conteúdo de fora no perfil "externo" do renderizador, só em memória, com tetos e paginação; nunca enviado a terminal ou agente. Para a escrita futura: vínculo com origem marcada (descoberto ou confirmado), escrita só em vínculo confirmado, por gesto do usuário, com confirmação do texto exato.
Alternativas descartadas: Gerenciador de Credenciais do Windows → exige mais um módulo nativo sob o Smart App Control, e também é legível por processos do usuário; pilha de rede do navegador embutido → usa o proxy do sistema e misturaria a exceção com a interface.
Consequências: o token é legível por qualquer processo do usuário, inclusive agentes (risco aceito escrito na spec); o TLS com os dois antivírus ligados é provado na fundação.
Custo de reverter: baixo.
Status: vigente

## D-087 — Layout de visões: mínimos, barra de título, sinais do lado escondido e contraste do tema escuro
Data: 2026-11-11
Decidido por: Claude
Contexto: gaps HF-1, HF-2, HF-4, HF-20, HF-22, HF-24, HF-32 a HF-35, HQ-21, HQ-22, HT-01. O agente de telas renderizou o mockup e mediu: a barra de título do exemplo soma 799,9 px; árvore, Dividir e painel pedem 1.081 px; o anel de foco tem de 1,58 a 2,26 sobre as cores de projeto; bordas e divisórias ficam entre 1,03 e 1,46.
Decisão: ordem de quem cede em janela estreita e regra de encolhimento da barra de título (propostas ao Eduardo); indicadores no seletor de visão para o lado escondido; foco sempre na visão que aparece; anel de foco duplo; bordas, alças e chip com 3:1; tom fraco reforçado; tokens e tabela de estados ampliados para os componentes novos, registrados em `tokens.md` antes da primeira tela.
Alternativas descartadas: manter as bordas do mockup → divisória e campos quase invisíveis no tema novo.
Consequências: o visual aprovado na D-080 muda em detalhe (bordas e alças mais claras, indicadores no seletor); o mockup é atualizado e mostrado a ele.
Custo de reverter: baixo.
Status: vigente

## D-088 — Telas da inteligência de linguagem e do painel: estados, textos e atalhos
Data: 2026-11-11
Decidido por: Claude
Contexto: gaps HF-5 a HF-19, HF-21, HF-23, HF-25 a HF-31, HF-36 a HF-42, HT-13 a HT-54.
Decisão: registrados na spec (R-15.16 a R-15.21, R-16.9, R-16.11 a R-16.13): estados e textos de sugestões, informação, ajuda de parâmetros, renomear, correções, referências e problemas; atalhos de F-15 só com o foco no editor; menu de contexto ampliado; cursor múltiplo fora da v1; estados e textos do painel, do chip, do diálogo do token e da seção ClickUp; formatos de data. O mockup ganha as telas que faltam (sugestões, erro sublinhado, problemas, estados não felizes do painel, diálogo do token, janela em 800 px) antes dos planos de tela.
Alternativas descartadas: deixar para cada plano decidir → comportamentos diferentes entre fatias.
Consequências: as escolhas que mudam o que ele pode fazer foram para a rodada 9.
Custo de reverter: baixo.
Status: vigente

## D-089 — Respostas da rodada 9 (decisões do dono sobre a spec v3.1)
Data: 2026-11-11
Decidido por: Eduardo (aceitou as recomendações; "sim pra tudo, só manda ver aí")
Contexto: doze itens vindos da caça de gaps da versão 3, marcados PROPOSTA na spec.
Decisão: (1) confiança na pasta por faixa não bloqueante, sem pergunta ao abrir; projeto abre em modo restrito; (2) renomear em vários arquivos abre os arquivos fechados em abas, com Ctrl+Z, e pergunta acima de 20 arquivos; (3) Enter e Tab aceitam a sugestão com a lista aberta; (4) definição em biblioteca abre em aba somente leitura, e entram voltar e avançar (Alt+seta); (5) em projeto com Prettier o Mimic não formata e avisa; (6) mensagens dos servidores em inglês, como vêm; (7) Markdown e SQL sem inteligência na v1; (8) servidores de projeto inativo há 30 minutos encerram; em pasta não confiável, PowerShell só com realce e Python sem os pacotes do projeto; (9) consulta automática ao GitHub ao ativar o projeto e ao trocar de branch, só `github.com`, PR mesclada continua visível; (11) ordem de quem cede em janela estreita e na barra de título; (12) riscos aceitos: em pasta confiável o que mudar depois executa sem nova pergunta; token do ClickUp legível por programas do usuário, inclusive agentes; manutenção de cerca de dez servidores de linguagem.
Alternativas descartadas: as opostas a cada recomendação, descritas na rodada 9.
Consequências: as marcas PROPOSTA saem da spec. O item 10 (formato das branches) não teve resposta dele e foi resolvido por fato, na D-090. A aprovação nominal da verificação adaptada continua pendente: o "sim pra tudo" não cita o item.
Custo de reverter: baixo.
Status: vigente

## D-090 — Modelo do identificador da task na branch: o que o Kaiser já usa
Data: 2026-11-11
Decidido por: Claude
Contexto: o item 10 da rodada 9 perguntava o formato das branches; em vez de esperar, a sessão conferiu. Nos `project.json` da memória do Kaiser, o campo `regex_task` começa por `^(?:feature|feat|fix|hotfix)/(?<taskId>[a-z0-9]{9...` (um projeto inclui também `incident`), e as branches remotas do geopay-back seguem `feature/86ajvrv2w` e `fix/17ttbukxq02`.
Decisão: o modelo padrão do Mimic é "tipo/identificador": depois de `feature/`, `feat/`, `fix/`, `hotfix/` ou `incident/`, o identificador é a sequência inicial de letras minúsculas e dígitos, de 7 a 12 caracteres, seguida do fim do nome ou de um hífen. Vale para todo projeto sem configuração; o segundo modelo pronto é "nenhum" (só vínculo manual).
Alternativas descartadas: expressão regular livre digitada pelo usuário → risco de travar o processo principal (HS-13).
Consequências: projetos pessoais sem ClickUp simplesmente não casam e mostram "Vincular task".
Custo de reverter: baixo.
Status: vigente

## D-091 — Ajustes da reconferência da spec v3.2 e notas de leitura das decisões anteriores
Data: 2026-11-11
Decidido por: Claude
Contexto: reconferência de arquitetura e segurança (produto-arquiteto, 2026-11-11): nenhum gap sem tratamento, 6 parciais e 14 contradições de texto.
Decisão: (1) No canal de linguagem a interface usa id do projeto, id da pasta e caminho relativo; o processo principal traduz para o endereço do protocolo; bibliotecas do Mimic são pasta virtual somente leitura. (2) Alterações em vários arquivos: diálogo sempre que atingir mais de um arquivo; depois de aplicar, vale o caminho normal de salvar; falha na gravação não reverte as já gravadas e é listada. (3) TypeScript do projeto: faixa 6.x e 7.x; anterior usa o 6 embutido com aviso. (4) Verificação automática proíbe cliente HTTP fora do módulo de rede; o monitor de conexões por processo roda na suíte inteira. (5) Notas de leitura, sem mudar o status das decisões: a D-051 ("abrir uma pasta nunca executa nada", "não fazem conexão") vale com as exceções da confiança (D-085) e do painel (D-079, D-086); a D-055 e o título da D-079 ("cofre do Windows") leem-se como "segredo cifrado pela proteção de dados do Windows" (D-086); na D-083, "Node do próprio Electron" foi trocado por `node.exe` embutido (D-085), o servidor de Markdown saiu (D-089) e a confiança deixou de estar pendente (D-089); na D-085, "trava RunAsNode" quer dizer que o executável do Mimic não roda como Node; a D-067 vale só para esconder a árvore, o resto foi substituído pela D-074.
Alternativas descartadas: reescrever as decisões antigas → o arquivo de decisões nunca é apagado nem reescrito.
Consequências: spec na versão 3.3. Os indicadores no seletor de visão (D-087) mudam o visual aprovado na D-080 e precisam do aceite do Eduardo no mockup atualizado.
Custo de reverter: baixo.
Status: vigente

## D-092 — Ajustes da reconferência de testes e telas da spec v3.2
Data: 2026-11-11
Decidido por: Claude
Contexto: reconferência de testes e telas (produto-qa, 2026-11-11): nenhum bloqueante sem tratamento; os três bloqueantes de teste parciais; 5 importantes não cobertos; critérios antigos incoerentes com as regras novas e regras novas sem critério.
Decisão: critérios antigos corrigidos (medição de troca de projeto por visão; critérios por linguagem com confiança; tempos com percentil e definição de "pronto" pelo estado da barra; ações de erro do painel); critérios complementares CA-D.1 a CA-D.24; valores fixados: barra de projetos 54 px, reinícios em 1, 5 e 15 segundos, tempos limite dos servidores (10 s para iniciar, 5 s por pedido, 30 s para renomear e referências), 10 s por pedido ao ClickUp, 6 pedidos por atualização. Tempos longos (ociosidade, atualização do painel, teto de memória) são reduzidos por configuração só de teste. Os dados do substituto do ClickUp vêm de respostas reais gravadas e anonimizadas. Renomear que atingiria mais de 100 arquivos não é aplicado pelo Mimic. As configurações do projeto ganham "Task na branch" e "Confiar nesta pasta".
Alternativas descartadas: deixar os números para cada plano → critérios não objetivos.
Consequências: spec na versão 3.4. `tokens.md` (tabela de estados e de combinações em 800 px) continua a ser criado na fundação, antes da primeira tela. A versão 3.4 não passou por nova conferência por agente; os planos são auditados contra ela.
Custo de reverter: baixo.
Status: vigente

## D-093 — Spec da v1 aprovada (versão 3.4) e indicadores do seletor aceitos
Data: 2026-11-11
Decidido por: Eduardo ("aprovo vamo aí", em resposta ao pedido de três aprovações: spec da v1, verificação adaptada e indicadores no seletor de visão)
Contexto: fim da fase 3 da construir-produto. Spec v3.4 com 16 funcionalidades e 218 critérios de aceite, reconferida por agentes.
Decisão: a spec da v1 está aprovada e os indicadores no seletor de visão (D-087) estão aceitos. Segue a fase 4 (planos).
Alternativas descartadas: nenhuma.
Consequências: a resposta não cita por nome a "Verificação adaptada a aplicativo desktop". Pela regra da skill, dispensa de item do padrão exige que ele nomeie o item; a sessão registra a resposta literal e mantém a citação como pendência a fechar antes da primeira auditoria de entrega (fase 6), que é onde a adaptação é usada. Os planos não dependem dela.
Custo de reverter: baixo.
Status: vigente

## D-094 — Ajustes dos planos depois da auditoria (fase 4)
Data: 2026-11-11
Decidido por: Claude
Contexto: auditoria dos planos por produto-qa e produto-arquiteto (`auditorias/2026-11-11-planos-1.md`): os dois reprovaram; 7 bloqueantes somados (portão de critérios burlável; canal de terminais fora do contrato; provas da spec sem tarefa; testes em executável diferente do de uso diário; ordem das fatias com dependências invertidas; projeto real da prova sem ESLint e em TypeScript 5; pasta `userData` do Electron não redirecionada).
Decisão: (1) Índice com 16 fatias, reordenadas (casca da janela e projetos antes do terminal; editor em três fatias; inteligência em quatro, com o modo restrito e os canários do TypeScript já na primeira), cada critério fechando em exatamente uma fatia. Diverge das seis fatias de F-15 descritas na spec: lista de problemas com o TypeScript básico; Python e PowerShell com JSON, CSS, HTML e YAML. (2) Manifesto `testes/criterios.json` por cláusula, conferido contra os relatórios dos testes, no lugar da convenção de nome de arquivo. (3) Dois artefatos por constante de build (teste e uso diário), com um grupo de testes que roda de fora sobre o de uso diário; a diferença entre eles passa a ser a ponte de teste, os substitutos e a trava de depuração (amplia a D-072, item 2). (4) `criar` e `encerrar` terminal só pelo principal; a porta da interface só escreve, redimensiona e anexa em terminal concedido. (5) API do preload gerada do inventário, sem função genérica de chamada; eventos do principal para a interface também no inventário. (6) Operações de arquivo confinadas num módulo único, que reconfere o caminho real depois de abrir; `fs` proibido fora dele por lint. (7) Um vigia único, processo auxiliar, para detectar "em execução" e para encerrar as árvores quando o principal ou o processo de terminais morre; Job Object só se a prova mostrar que é necessário. (8) Provas na frente no plano 01 (empacotamento, árvore, carga, vigia, rede, segredo, `gh`); fim de linha por linha e servidores no plano 02. (9) Tetos de memória = pico medido × 1,5, por componente; mudança depois de registrada é decisão do Eduardo. (10) A prova da inteligência usa projetos gerados para os critérios de correção e o projeto real só para tempo e memória.
Alternativas descartadas: manter a ordem terminal, projetos, editor → o terminal não fecharia sem as outras; um arquivo de teste por critério → burlável por arquivo vazio.
Consequências: a afirmação do auditor de QA de que a pasta não é repositório git é falsa (o repositório existe desde o primeiro commit desta sessão). Os planos 03 a 16 seguem sendo detalhados quando a fatia anterior fechar. A versão 2 dos planos não passou por nova auditoria por agente; cada plano seguinte é auditado ao ser escrito.
Custo de reverter: baixo — nada foi codado.
Status: vigente

## D-095 — Versões fixadas na fundação (tarefa 1 do plano 01), electron-vite e zod
Data: 2026-11-11
Decidido por: Claude
Contexto: a tarefa 1 do plano 01 manda fixar versões exatas, escolhendo a estável mais recente publicada há pelo menos duas semanas (corte em 2026-10-28) para os pacotes que o plano não nomeia.
Decisão: (1) Nomeadas pelo plano e mantidas: electron 45.3.0, electron-vite 6.0.0, node-pty 1.1.0, @parcel/watcher 2.6.0, vitest 5.1.0 e @playwright/test 1.65.0 (as duas últimas têm menos de duas semanas, por serem as do plano). (2) Escolhidas pela regra: vite 8.3.5, react e react-dom 19.3.1, @types/react e @types/react-dom 19.3.0, zod 4.6.7, eslint 10.13.0, @eslint/js 10.0.1, typescript-eslint 8.72.1, eslint-plugin-playwright 2.12.1, @vitest/eslint-plugin 1.6.28, globals 17.13.0, @types/node 24.19.2 (série do Node 24 do desenvolvimento). (3) TypeScript 6.0.3, não o 7.0.2: o typescript-eslint 8.72.x só aceita TypeScript abaixo de 6.1; o 7 é a versão nativa e fica para quando o typescript-eslint o aceitar (a D-091 já fixa a faixa 6.x e 7.x só para o projeto aberto no editor). (4) electron-vite 6.0.0 com vite 8: gera principal e preload em CommonJS (`index.cjs`, porque o preload com sandbox não pode ser módulo ES) e a interface em `saida/build-<artefato>/`; o pacote tem `"type": "module"` para os arquivos de configuração. (5) zod 4.6.7 entra como dependência de produção para os contratos entre processos das tarefas seguintes; ainda sem uso na tarefa 1. (6) Verificação de licenças com três exceções nomeadas, todas só de build e fora do artefato: lightningcss e seu binário (MPL-2.0, dependência do vite) e caniuse-lite (CC-BY-4.0, dados do browserslist, dependência do electron-vite). (7) `npm audit` aponta 10 vulnerabilidades moderadas, todas de ferramentas de build; fica no comando separado `npm run auditar-dependencias` (nível alto), que não passa pela verificação.
Alternativas descartadas: TypeScript 7.0.2 → incompatível com o typescript-eslint; eslint-plugin-vitest 0.5.4 → aceita só ESLint 8 e 9, trocado pelo @vitest/eslint-plugin; @vitejs/plugin-react → sem necessidade na fundação (a transformação de JSX do próprio Vite basta); ampliar a lista de licenças permitidas → mudaria uma regra do plano, em vez de nomear exceções só de build.
Consequências: atualizar qualquer versão acima é mudança deliberada com nova verificação; atualizar Electron, node-pty ou @parcel/watcher exige repetir a prova do Smart App Control (D-044).
Custo de reverter: baixo.
Status: vigente

## D-096 — Prova do empacotamento sob o Smart App Control (tarefa 3): nenhuma variante adotada, decisão volta ao Eduardo
Data: 2026-11-11
Decidido por: Claude
Contexto: a D-054 manda decidir o formato do executável pela prova com o Smart App Control. Critério escrito antes: a variante A (`Mimic.exe` com ícone e nome próprios e travas) ou a B (como A, sem alterar o ícone) passa em tudo, ou nada é adotado. Máquina: notebook i5-1334U, 15,7 GB, na tomada, Kaspersky, McAfee e Defender registrados, Smart App Control ligado (`VerifiedAndReputablePolicyState` = 1), sessão sem administrador. Empacotador: @electron/packager 20.3.0 (BSD-2-Clause), @electron/fuses 2.1.3 e @electron/asar 4.3.1 (MIT), com Electron 45.3.0; nenhum precisou compilar nem tem script de instalação.
Decisão: a prova foi feita (`node scripts/prova-empacotamento.mjs <A|B|C|D>`, resultados em `saida/prova/<variante>/resultado.json`) e nenhuma variante foi adotada, porque nem A nem B passam. Medido, 5 aberturas do artefato de uso diário por variante (a abertura depois de reiniciar o Windows está pendente, ver `testes/manuais/CA-G.11-pos-reinicio.md`): (A) 0 de 5 abrem: `spawn UNKNOWN` em cerca de 20 s, e o log CodeIntegrity registra, para cada tentativa, os eventos 3033 e 3077 (política do Smart App Control) para `Mimic.exe`, 10 eventos em 5 aberturas; o hash do executável muda entre dois empacotamentos (a integridade do asar fica gravada dentro do executável); (B) as 5 abrem (a primeira em 50 s, depois cerca de 3,4 s), sem evento, o Playwright abre o artefato de teste (11 s, depois de a primeira avaliação passar; o limite de 40 s da prova o reprovou na primeira tentativa), mas o hash do executável também muda a cada empacotamento (diário e teste) e o executável do segundo empacotamento (outro hash) foi bloqueado: 3033 e 3077, `spawn UNKNOWN`; portanto cada versão nova nasce sem reputação e é bloqueada, e B não passa no critério do hash igual; (C) `electron.exe` só renomeado para `Mimic.exe`, bytes intactos: 5 de 5 abrem (25 s a primeira, cerca de 2,5 s depois), hash igual entre os dois empacotamentos, sem evento, Playwright abre; (D) `electron.exe` original apontando para a pasta `app`: 5 de 5 abrem (cerca de 20 a 29 s a primeira, 0,8 a 3,5 s depois), hash igual, sem evento, Playwright abre. Perda real em C e D: as travas são impossíveis (RunAsNode e `--inspect` ficam ligados, sem integridade do asar); o teste CA-G.5-depuracao falha nelas (com `--remote-debugging-port` e `--inspect` uma porta fica em escuta) e o ícone próprio fica só no atalho. Diferença real entre os dois artefatos (já pronta, vale em qualquer variante): o de teste tem `__MIMIC_TESTE__` verdadeira (ponte de teste e substitutos, depuração permitida) e o de uso diário a tem falsa (a busca no asar por `__mimicBloqueios` só acha no de teste); a pasta de dados do de uso diário só vem de `mimic.teste.json` ao lado do executável (que `npm run instalar` nunca copia) e ele ignora `MIMIC_PASTA_DADOS`.
Alternativas descartadas: adotar C ou D por conta própria → perde as travas e o ícone na barra de tarefas (D-054, D-091), que o critério reserva ao dono do produto; desligar o Smart App Control ou pedir exceção → fora de cogitação (D-044); assinar o executável → sem certificado.
Consequências: `npm run empacotar` exige `--variante` ou `MIMIC_VARIANTE` enquanto nada for adotado; as etapas "empacotar" e "artefato de uso diário" de `npm run verificar` só rodam com `MIMIC_VARIANTE`. O Eduardo decide entre C, D ou outra saída (por exemplo, uma variante A que não mude o hash a cada commit exigiria desligar a integridade do asar, o que o critério não admite). `npm run instalar` foi implementado e testado só em pasta temporária; a instalação padrão não foi rodada.
Custo de reverter: baixo.
Status: resolvida pela decisão seguinte (D-098)

## D-097 — Entrega da v1 em partes, do mais simples ao maior, com a inteligência de linguagem por último
Data: 2026-11-11
Decidido por: Eduardo ("vamos dividir em partes"; "colocamos o intellisense depois, pega as coisas mais fáceis para as mais complicadas e maiores, então ajusta aí os planos")
Contexto: ele perguntou quanto falta; a sessão estimou dias de execução para a v1 inteira e apontou a inteligência de linguagem como o maior bloco.
Decisão: a v1 é entregue em três partes, sem corte de escopo: parte 1, Mimic utilizável no dia a dia (projetos, árvore, branch, terminal, editor com salvamento seguro, abrir pelo nome, preview de Markdown, janela completa); parte 2, painel de task e PR; parte 3, inteligência de linguagem (TypeScript e JavaScript primeiro, depois navegação e correções, demais linguagens, confiança com ESLint e Tailwind). Dentro da parte 1 a ordem vai do mais simples ao maior. O Eduardo passa a usar o Mimic ao fim da parte 1.
Alternativas descartadas: v1 inteira antes do primeiro uso (D-081) → primeiro uso distante demais.
Consequências: substitui a ordem da D-094 e ajusta a D-081 (IntelliSense e painel continuam na v1, mas depois do primeiro uso). A prova da inteligência de linguagem (plano 02) passa a anteceder a parte 3; a prova do fim de linha por linha vai para o começo da fatia do editor. O risco de a prova da inteligência falhar passa a ser conhecido só depois do editor pronto: se falhar, a troca para Monaco custaria refazer o editor (custo alto, D-083); aceito ao priorizar o uso mais cedo, e dito ao Eduardo. Índice na versão 3, com 17 fatias.
Custo de reverter: baixo — reordenação.
Status: vigente

## D-098 — Empacotamento: executável original do Electron, renomeado e com os bytes intactos, com proteções no código
Data: 2026-11-11
Decidido por: Eduardo (aceitou a recomendação; "pode seguir")
Contexto: prova da tarefa 3 do plano 01 (D-096): o Smart App Control bloqueia o `Mimic.exe` com ícone próprio (variante A: 0 de 5 aberturas, eventos 3033 e 3077 conferidos no log pela sessão principal) e, com as travas embutidas, o executável muda a cada versão e a segunda já foi bloqueada (variante B). Só o executável original do Electron passa (variantes C e D).
Decisão: a cópia de uso diário usa o `electron.exe` original, só renomeado para `Mimic.exe` (variante C), sem alterar nenhum byte. As travas do executável não se aplicam; no lugar delas, o Mimic encerra na partida se for iniciado com opções de depuração (`--inspect`, `--remote-debugging-port` e variações). O ícone do Mimic vai na janela e no atalho, com identificador próprio do aplicativo para a barra de tarefas.
Alternativas descartadas: assinar o executável com certificado → custo anual e elegibilidade não confirmada para pessoa física no Brasil; desligar o Smart App Control → irreversível sem reinstalar o Windows, nunca recomendado.
Consequências: risco aceito: o executável aceita `ELECTRON_RUN_AS_NODE` e `NODE_OPTIONS` como qualquer Electron instalado, e o aplicativo fica em pasta gravável pelo usuário (já aceito na spec). CA-G.6 confere só as preferências das janelas e a recusa das opções de depuração; CA-15.23 perde a cláusula "não aceita rodar como Node". Se o ícone não aparecer na barra de tarefas, isso é dito ao Eduardo com a evidência. Resolve a D-096.
Custo de reverter: baixo — troca-se o passo de empacotamento se um dia houver certificado.
Status: vigente

## D-099 — Inteligência de linguagem começa por uma linguagem pequena (CSS e HTML), com prova curta antes do editor
Data: 2026-11-11
Decidido por: Eduardo ("focando em uma intellisense específica e menor, sei lá html [...] ou css"), com a forma definida pela sessão
Contexto: a D-097 deixou a prova da inteligência de linguagem para depois do editor, com o risco de ter de refazer o editor se a peça de ligação não servir.
Decisão: antes da fatia do editor, uma prova curta e descartável liga o editor a um servidor de CSS e de HTML (os mais simples: não dependem do projeto nem executam nada da pasta) e confere sugestões, erros e informação ao passar o mouse, a política de conteúdo e o `node.exe` embutido sob o Smart App Control. Na parte 3, a primeira fatia de inteligência entrega CSS, HTML e JSON; TypeScript e JavaScript vêm em seguida.
Alternativas descartadas: prova completa com TypeScript antes do editor → cerca de um dia a mais antes do primeiro uso.
Consequências: a prova curta valida a ligação entre editor, camada do Mimic e servidores, mas não a qualidade do TypeScript (renomear em vários arquivos, correções rápidas, vários servidores no mesmo arquivo), que continua sendo provada na parte 3; o risco de troca de editor por causa do TypeScript diminui e não some.
Custo de reverter: baixo.
Status: vigente

## D-100 — Encerramento da árvore de processos: fechar o pseudoterminal, com o vigia como reforço; limite de `--inspect-brk`
Data: 2026-11-12
Decidido por: Claude (resultado de prova técnica, dentro do critério fixado na D-046 e no plano 01)
Contexto: a tarefa 4 da fundação mediu três mecanismos (só fechar o pseudoterminal; `taskkill /T /F` no shell; vigia) nos quatro caminhos de encerramento (fechar o terminal, fechar o Mimic, principal encerrado à força, processo de terminais encerrado à força), 5 repetições cada, com a cadeia npm → cmd → node. A tarefa 3 mediu quais opções de depuração o código consegue recusar na variante C (D-098).
Decisão: (1) O mecanismo adotado nos quatro caminhos é só fechar o pseudoterminal: 5 de 5 em todos, com cerca de 0,87 s para fechar o terminal e o Mimic e menos de 0,1 s nos dois encerramentos à força, contra o prazo de 3 s. (2) O vigia fica ligado por padrão como reforço, fora do critério: cobre filho do shell que escapa do pseudoterminal (morre em cerca de 1,7 s), confere PID e data de criação antes de qualquer encerramento e é religado até 3 vezes por minuto se cair. (3) Nenhuma dependência de Job Object é adotada. (4) Processo que se desanexa de propósito continua vivo: limite declarado (R-05.10). (5) Na variante C, `--inspect-brk` e `--inspect-brk-node` não são recusáveis pelo código, porque o Node pausa com a porta aberta antes de qualquer linha do Mimic; ficam como limitação conhecida, com teste que acusa mudança de comportamento. As demais opções de depuração, em qualquer caixa e com `--`, `-` ou `/`, encerram o Mimic com código 3 antes de abrir janela; o Chromium pode manter a porta aberta por fração de segundo até esse encerramento.
Alternativas descartadas: `taskkill /T /F` como mecanismo principal → mata por PID e só é mais rápido em 0,2 s; Job Object por módulo nativo → exigiria binário novo sob o Smart App Control sem necessidade medida.
Consequências: fechar um terminal leva pelo menos 1 s até o aviso de saída do node-pty chegar; a fatia do terminal avalia encurtar isso. O item (5) é da mesma classe do risco aceito na D-098 e fica para o Eduardo conferir.
Custo de reverter: baixo — os três mecanismos existem no código e são escolhidos por configuração.
Status: vigente

## D-101 — Prova de carga dos terminais aprovada; teto de memória dos terminais
Data: 2026-11-12
Decidido por: Claude (resultado de prova técnica, dentro do critério fixado no plano 01; o recorte do teto fica para o Eduardo conferir)
Contexto: a tarefa 5 da fundação ligou o terminal à interface (xterm 6.0.0 com WebGL e queda para o renderizador comum) e rodou a prova de carga: 15 terminais a 100 linhas por segundo, 60 s alternando o terminal visível 20 vezes e 60 s com a janela minimizada, na máquina de referência.
Decisão: (1) A prova passou: troca de terminal com p95 de 36,9 ms e máximo de 100 ms (limite 200 ms); atraso de tecla com p95 de 5,5 ms até o evento e 10,9 ms até a pintura (limite 50 ms, afirmado nas duas medidas); nenhuma lacuna de numeração nos 15 terminais, inclusive minimizado; nenhum processo sobrando. Em execuções anteriores do mesmo cenário o p95 da troca ficou entre 42,7 e 63,4 ms e o máximo chegou a 175,4 ms. (2) Teto de memória dos terminais, pela regra do plano (pico × 1,5): pico de 1565,8 MiB de memória privada na árvore inteira do Mimic (o maior das três execuções; cerca de 820 MiB dos processos do Electron, o restante dos shells `pwsh` e dos programas `node` de carga), teto de 2349 MiB neste cenário. (3) A saída vai do processo de terminais à interface em lotes de 16 ms; a interface confirma o que consumiu (mensagem `consumido`, de 1 byte a 16 MiB por confirmação); o pseudoterminal pausa com mais de 1 MiB não confirmado e retoma em 256 KiB. `anexar` devolve o buffer circular de 2 MiB. (4) A janela é criada com `backgroundThrottling: false`; a prova é de configuração (CA-G.6), porque sob o Playwright o Chromium não desacelera a janela minimizada e a rajada de 3 MiB minimizada passa em cerca de 0,8 s com ou sem a opção. (5) A prova de carga roda em etapa própria do `verificar`, depois do e2e, e a etapa reprova se o relatório dela faltar ou não tiver teste aprovado.
Alternativas descartadas: teto só sobre os processos do Electron → o plano fixa a regra por componente no cenário medido, e mudar o recorte é decisão do Eduardo; prova de comportamento da janela minimizada fora do Playwright → exigiria outro arnês só para isso.
Consequências: a troca sem GPU (renderizador comum) não foi medida. O ConPTY repete algumas linhas ao repintar (29 a 149 por terminal na prova), sem perda. O efeito real de `backgroundThrottling: false` com a janela minimizada entra nos roteiros manuais da fatia 17.
Custo de reverter: baixo.
Status: vigente

## D-102 — Repositório remoto privado e continuação em outra máquina
Data: 2026-11-12
Decidido por: Eduardo (pediu o repositório com tudo, para continuar em um computador mais potente); a forma é da sessão
Contexto: o notebook de referência ficou sem memória para a verificação completa (cerca de 4 GB livres), e o trabalho vai continuar em outra máquina. Parte do que é preciso para continuar ficava fora do git: a área de processo `.superpowers/` (ignorada), o stash da tarefa 6 e a skill e os agentes do processo, que ficam na pasta do usuário.
Decisão: (1) Repositório privado `JorgeEduardoSilveiraDev/mimic` no GitHub, com `master` e `fatia/01-fundacao`. (2) O stash da tarefa 6 vai como a branch `wip/t6-deteccao-wmi` (o próprio commit de stash). (3) A área de processo e a cópia da skill `construir-produto`, da `grilling`, dos agentes `produto-*` e de duas memórias vão na branch sem código `processo/continuidade`, gravada por `scripts/guardar-processo.sh`; `.superpowers/` continua ignorada nas branches de código. (4) O roteiro de retomada é `docs/produto/CONTINUAR.md`. (5) A transcrição da conversa e as dos subagentes vão na mesma branch, em `ambiente-claude/conversa/`, a pedido do Eduardo ("não posso perder contexto"), depois de uma varredura por tokens e chaves sem achados.
Alternativas descartadas: deixar de ignorar `.superpowers/` na branch de trabalho → pacotes de revisão e relatórios entrariam no diff da fatia e na revisão final; mandar o stash só como arquivo de patch → perde a base exata do commit.
Consequências: a branch `processo/continuidade` não se atualiza sozinha; precisa ser regravada e enviada antes de trocar de máquina de novo. A máquina de referência das medições passa a ser uma pergunta aberta (pergunta 7 do `ESTADO.md`): os números já registrados são do notebook.
Custo de reverter: baixo — apagar o repositório remoto ou as branches extras.
Status: vigente

## D-103 — Casca da janela antes do resto da fundação
Data: 2026-11-12
Decidido por: Eduardo (escolheu a opção recomendada: "Casca da janela primeiro")
Contexto: na máquina nova o Eduardo pediu para ver as telas do mockup `telas-v1.html` dentro do programa, e não só no HTML. Pela ordem do plano 01, a casca da janela (fatia 02) só começava depois das tarefas 6, 7 e 11 a 16 da fundação, e as tarefas 6 e 7 estão paradas à espera de respostas dele.
Decisão: depois da verificação completa devida (tarefas 8 e 10), a fundação faz primeiro só o que a tela precisa: tarefa 13 (tokens, contraste e `tokens.md`) e tarefa 11 (log). Em seguida entra a fatia 02 (barra de título, seletor de visão, Dividir, regiões e foco, barra de projetos, abrir, trocar, fechar e configurar projeto). As tarefas 6, 7, 12, 14, 15 e 16 ficam para depois, e a fundação não é dada como fechada sem elas. O processo continua o mesmo (TDD, revisão por tarefa, verificação completa e auditoria de entrega).
Alternativas descartadas: seguir o plano como está → as telas apareceriam bem mais tarde e dependem de duas respostas pendentes; abrir só o que existe hoje → não mostra as telas.
Consequências: o plano da fatia 02 precisa ser detalhado (fase 4) antes de começar, com auditoria do `produto-arquiteto` e do `produto-qa`. O que a fatia 02 tomar emprestado das tarefas 14 a 16 (dados de teste, manifesto de critérios, rastreador de telas) entra como dependência explícita no plano dela.
Custo de reverter: baixo — é só ordem de execução.
Status: vigente

## D-104 — Avisos dos dados do Mimic, botões sem função e projeto ativo ao fechar
Data: 2026-11-12
Decidido por: Eduardo (aceitou a recomendação: "Sim, as três")
Contexto: o plano da fatia 02 encontrou três pontos que a spec não fecha.
Decisão: (1) Textos dos avisos de CA-G.9: dados de versão mais nova = "Os dados do Mimic foram gravados por uma versão mais nova e não serão alterados por esta"; dados ilegíveis = "Não foi possível ler os dados do Mimic: <motivo>. Nada será gravado até reabrir"; valores inválidos descartados = "Alguns dados do Mimic eram inválidos e voltaram ao padrão". (2) "Configurações" só aparece na barra a partir da fatia 07, quando funciona (desvio temporário de R-07.1 e R-01.13, que pedem o botão sempre visível); "Novo terminal" e as dicas de atalho do editor aparecem só como texto até as fatias 05 e 06. (3) Ao fechar ou remover o projeto ativo, ativa o seguinte da barra; se era o último, o anterior; sem nenhum, a tela inicial.
Alternativas descartadas: botões visíveis sem função → botão morto, que o rastreador de telas acusa; deixar o texto dos avisos para a implementação → texto de interface é decisão do Eduardo quando a spec não dá.
Consequências: a fatia 07 precisa pôr "Configurações" na barra e fechar R-07.1 e R-01.13 inteiros; o manifesto de critérios marca essas cláusulas como antecipadas parcialmente.
Custo de reverter: baixo.
Status: vigente

## D-105 — Pasta de rede que cai: prazo e aviso em toda leitura de pasta de projeto
Data: 2026-11-12
Decidido por: Eduardo (aceitou a recomendação: "Prazo + aviso")
Contexto: a auditoria de arquitetura do plano da fatia 02 mostrou que a sonda de pastas protege só a conferência de existência na partida, em "Tentar de novo" e ao abrir. Ler a árvore, mostrar no Explorer e, nas fatias seguintes, editor, observador e git continuam no processo principal, e uma unidade de rede que cai no meio do uso pode prender as linhas de E/S dele.
Decisão: toda operação de E/S sobre pasta de projeto feita pelo principal ganha um prazo de 2 s; ao estourar, a operação devolve TEMPO_ESGOTADO e a interface mostra a pasta como indisponível, sem travar. A sonda continua sendo um processo descartável só para a conferência de existência. O texto da decisão da sonda declara esse escopo.
Alternativas descartadas: mover toda a E/S de projeto para um processo isolado → proteção total, mas mudança grande de arquitetura que atrasa a casca e as fatias seguintes; nenhuma proteção extra → o Mimic congelaria com rede caída.
Consequências: risco residual aceito: uma leitura presa no kernel continua ocupando uma linha do threadpool do principal até o Windows desistir; várias presas ao mesmo tempo podem atrasar outras operações de disco. Reavaliar se acontecer no uso real.
Custo de reverter: médio — as operações já passam por um ponto único com prazo; trocar por processo isolado exige mudar esse ponto.
Status: vigente

## D-106 — Sonda de pastas: processo descartável só para conferir se a pasta existe
Data: 2026-11-12
Decidido por: Claude
Contexto: auditoria do plano da fatia 02 (`auditorias/2026-11-12-plano-fatia-02.md`). Uma chamada de disco a uma pasta de rede inalcançável prende uma linha do threadpool do libuv por dezenas de segundos e não pode ser cancelada; com 4 linhas, poucas pastas mudas travam toda a E/S do processo. Escopo limitado pela D-105.
Decisão: a conferência de existência das pastas de projeto (partida, "Tentar de novo", abrir e localizar) roda num `utilityProcess` próprio, com `UV_THREADPOOL_SIZE=16` e o ambiente do principal; prazo de 2 s por pedido; pedidos do mesmo caminho se juntam; com pedido estourado e nenhum outro em andamento, o processo é encerrado e o próximo sobe outro; ocioso por 30 s, encerra; não sobe sem pedido. O resto da E/S de pasta de projeto continua no principal, com o prazo da D-105.
Alternativas descartadas: worker thread → o threadpool é do processo, a linha presa continua presa; usar o processo de terminais → misturaria uma falha de rede com os terminais vivos; threadpool maior no principal → não libera as linhas presas.
Consequências: um quarto processo auxiliar (além de terminais e vigia), com custo de memória do V8 e tempo de subida na partida, medido pelo CA-G.4; o executável é o mesmo, sem binário novo sob o Smart App Control. A sonda é encerrada no `before-quit`; as mensagens dos dois lados passam por esquema zod estrito. Um processo descartado pode demorar a sair enquanto a chamada presa no kernel não volta: fica contado como "encerrando" e não impede subir o próximo. No artefato de teste, `MIMIC_TESTE_PASTAS_MUDAS` (lista JSON de caminhos) faz a própria sonda nunca responder a esses caminhos; fora dele a variável é ignorada.
Custo de reverter: baixo — a sonda fica atrás da interface `Sonda.verificar`.
Status: vigente

## D-107 — Última chave conhecida de cada pasta de projeto é gravada
Data: 2026-11-12
Decidido por: Claude
Contexto: auditoria do plano da fatia 02 (I-8). Sem chave atual (projeto verificando, indisponível ou fechado), a regra de "mesma pasta" e as recusas de R-01.3 e R-01.4 caíam na comparação de texto, que junção, nome curto e unidade mapeada enganam.
Decisão: cada pasta de `projetos.json` (formato 2) guarda `ultimaChave`, a chave canônica da última verificação disponível. A comparação usa a chave atual; sem ela, `ultimaChave`; sem as duas, o caminho de exibição sem caixa. Abrir projeto espera as verificações da partida em andamento antes de decidir.
Alternativas descartadas: só a chave atual → abrir de novo uma pasta cujo projeto está verificando criaria projeto repetido; recalcular a chave de projetos fechados ao abrir → toca o disco de pastas que podem estar inalcançáveis.
Consequências: a chave gravada pode estar velha (pasta movida e outra criada no lugar); a próxima verificação disponível a corrige. A chave é um caminho e fica só no arquivo de dados, nunca no log.
Custo de reverter: baixo — campo opcional, ignorado se ausente.
Status: vigente

## D-108 — Visão e divisória mudam na tela na hora e são gravadas em segundo plano
Data: 2026-11-12
Decidido por: Claude
Contexto: auditoria do plano da fatia 02 (I-10). Trocar de visão e arrastar a divisória com ida e volta ao principal antes de redesenhar atrasaria a tela e, no arrasto, geraria um evento por movimento.
Decisão: a loja da interface aplica visão, árvore por visão e divisória na hora e chama `projetos.guardarInterface` em segundo plano; o principal não emite `projetos.mudou` por isso; se a gravação falhar, a loja volta ao valor anterior. A divisória é gravada ao soltar o arrasto e a cada tecla, como fração da área principal.
Alternativas descartadas: estado só no principal, com eco → atraso visível e tráfego por movimento; estado só na interface → perde-se ao reabrir e contraria a D-049.
Consequências: por um instante a interface pode estar à frente do que está gravado; a fonte da verdade continua sendo o principal na próxima leitura.
Custo de reverter: baixo.
Status: vigente

## D-109 — Nome de exibição longo ou invisível vindo do disco ou da pasta
Data: 2026-11-12
Decidido por: Claude
Contexto: auditoria do plano da fatia 02 (I6 e I-13). R-07.3 limita o nome a 1 a 40 caracteres visíveis no diálogo, mas um nome pode chegar pelo `projetos.json` (até 1 MB nos dados hostis do CA-G.9) ou pelo nome da pasta ao abrir, sem passar pelo campo.
Decisão: na criação e na carga, o nome passa por `nomeSeguro`: normaliza em NFC, remove caracteres de controle e marcas de direção, tira os espaços das pontas e corta em 40 grafemas; sem grafema visível, usa o último componente da pasta tratado do mesmo jeito; sem nada, "Projeto" (o padrão que o esquema já usava). No campo, o 41º caractere não entra e a colagem maior é cortada em 40. Nome corrigido na carga conta como dado descartado e dá o aviso da D-104.
Alternativas descartadas: recusar o projeto com nome inválido → perderia um projeto por causa do nome; aceitar o nome como veio → quebraria a barra de título e o limite da spec.
Consequências: uma pasta com nome acima de 40 caracteres abre com o nome cortado, que o usuário pode trocar nas configurações.
Nota (2026-11-13): "marcas de direção" são todos os `Bidi_Control` (ALM, LRM e RLM, encaixes e isolamentos), removidos por `limparNome` desde a D-141 (3).
Custo de reverter: baixo.
Status: vigente

## D-110 — Tipo da unidade: rede pela chave, removível por consulta única por letra
Data: 2026-11-12
Decidido por: Claude
Contexto: auditoria do plano da fatia 02 (I-15). R-01.4 pede aviso para pasta em rede ou removível. O Node não expõe o tipo da unidade; rodar `powershell.exe` a cada abertura custa centenas de milissegundos e falha em silêncio.
Decisão: rede é decidida pela chave canônica (UNC depois de resolver junção, `subst` e unidade mapeada), sem processo. Removível é consultada uma vez por letra de unidade na sessão, por `powershell.exe` com caminho absoluto, sem shell, limite de 2 s, em paralelo com a sonda, com cache. Resultado `desconhecida` abre sem aviso e vai ao log.
Alternativas descartadas: `powershell.exe` a cada abertura → custo repetido; módulo nativo com `GetDriveType` → binário novo sob o Smart App Control; `fsutil` → saída traduzida pelo idioma do Windows.
Consequências: um pendrive inserido numa letra já consultada na sessão como fixa só é reconhecido ao reabrir o Mimic; aceito, porque o aviso é informativo.
Custo de reverter: baixo.
Status: vigente

## D-111 — Tarefa 14 do plano 01 dividida: parte A na fatia 02, parte B antes da fatia 03
Data: 2026-11-12
Decidido por: Claude
Contexto: auditoria do plano da fatia 02 (M-7). A tarefa 14 do plano 01 gera, entre outros, 20.000 arquivos, projetos de Markdown e 11 repositórios git, que a casca não usa; trazê-la inteira atrasaria as telas que a D-103 pôs na frente.
Decisão: a parte A (assinatura completa de `criarProjeto` com `basico` e `hostil`, `criarDadosDoMimic` e o montador de cenário) vira a tarefa 2 do plano 03; a parte B (`estados`, `grande`, `markdown`, `git:*` e as asserções das listas 1 a 6 que dependem deles) continua na tarefa 14 do plano 01, feita antes da fatia 03, e a fundação não fecha sem ela.
Alternativas descartadas: trazer a tarefa inteira → mais um dia antes das telas, sem uso nesta fatia; gerar dentro de cada teste → espalharia geradores e quebraria a regra do plano 01.
Consequências: os tipos ainda não gerados lançam erro claro até a parte B; a revisão da tarefa 14 acontece em duas vezes.
Custo de reverter: baixo.
Status: vigente

## D-112 — Detecção de "em execução" no terminal pela lista de processos do console
Data: 2026-11-12
Decidido por: Eduardo (aceitou a recomendação)
Contexto: a tarefa 6 do plano 01 previa consultar `Win32_Process` por WMI uma vez por segundo; a prova reprovou no critério de CPU (26,3% de um núcleo com 15 terminais contra o limite de 3%). As medições estão em `.superpowers/sdd/01-fundacao/task-6-report.md` (branch `processo/continuidade`) e o trabalho parado em `wip/t6-deteccao-wmi`.
Decisão: o vigia pergunta ao Windows quais processos estão ligados ao console de cada terminal (lista de processos do console, pelo binário do node-pty já presente), uma vez por segundo. Medido: 0,36% de um núcleo, sem dependência nova. R-01.9 e CA-01.7 (indicador em até 2 s) ficam como estão.
Alternativas descartadas: .NET na sessão do pwsh → 2,2% a 2,6%, margem apertada; WMI a cada 2 s → ainda cerca de 13% e mudaria R-01.9 e CA-01.7 para 4 s.
Consequências: programa que se desprende do console de propósito não é visto como "em execução" (limite declarado, junto ao de R-05.10). Os testes usam shells com `-NoProfile`; com o perfil do usuário, ferramenta carregada pelo perfil que deixa um processo preso ao console (prompt, agente) faz o terminal aparecer como "em execução" o tempo todo (limite do mesmo tipo). O brief da tarefa 6 é refeito com este mecanismo; o stash `wip/t6-deteccao-wmi` não é aplicado. Estabilidade e risco residual: D-116.
Custo de reverter: baixo — o mecanismo fica atrás de `observar(pid)` no vigia.
Status: vigente

## D-113 — Casca da janela: aviso genérico de leitura, teto da árvore mínima e raiz de compartilhamento
Data: 2026-11-12
Decidido por: Eduardo (aceitou a recomendação: "Sim, as três")
Contexto: a revisão do plano da fatia 02 pela auditoria (achados I19, M-6 e M10) levantou três pontos de texto ou regra que a spec não decide.
Decisão: (1) Abrir pasta que falha por outro motivo que não acesso negado (tempo esgotado, unidade indisponível, caminho longo) usa o mesmo modelo de aviso: "Não foi possível ler <caminho>: <motivo>". (2) A árvore mínima da fatia 02 mostra até 2.000 itens do primeiro nível e, havendo mais, uma última linha sem ação: "e mais <n> itens"; a árvore completa (F-02) vem na fatia 03. (3) A raiz de um compartilhamento de rede (`\servidor\pasta`) conta como raiz de disco e é recusada como projeto, com o mesmo motivo de `C:\`; a raiz de uma unidade `subst` não conta, porque vale a pasta real.
Alternativas descartadas: texto próprio por motivo → mais texto de interface para decidir sem ganho; árvore sem teto → 20.000 `treeitem` sem virtualização travam a casca; aceitar raiz UNC → projeto que é um compartilhamento inteiro, contra RG-2.
Consequências: a fatia 03 substitui o teto por virtualização.
Custo de reverter: baixo.
Status: vigente

## D-114 — Ritmo: verificação completa só no fim de cada fatia e tarefas em paralelo
Data: 2026-11-12
Decidido por: Eduardo ("estamos focando em rapidez"; escolheu "Acelerar sem cortar")
Contexto: na máquina nova cada verificação completa leva cerca de 20 minutos e estava sendo rodada a cada junção de tarefa, travando o paralelismo.
Decisão: (1) A verificação completa roda uma vez no fim de cada fatia (e quando a sessão julgar necessário por risco cruzado), não a cada junção. (2) Entre junções, cada tarefa roda só os testes próprios, lint e tipos; o pre-commit continua rodando os unitários. (3) Até 3 ou 4 tarefas independentes rodam em paralelo, cada uma em um git worktree próprio, e a sessão principal as junta por merge. (4) Testes por tarefa e revisão por tarefa continuam; o Eduardo recusou cortá-los.
Alternativas descartadas: cortar a revisão por tarefa → erros se acumulam até o fim da fatia; implementar tudo sem teste e testar no fim → entrega sem garantia e retrabalho.
Consequências: regressão cruzada entre tarefas só aparece na verificação do fim da fatia; o fechamento da fatia pode exigir uma rodada de correção maior.
Custo de reverter: nenhum.
Status: vigente

## D-115 — Campos descartados do armazém e carga saneada antes da primeira gravação
Data: 2026-11-12
Decidido por: Claude
Contexto: tarefa 5 do plano 03 (I4, I6). O plano manda o `Armazem` devolver os caminhos em que o valor lido difere do resultado do esquema e a carga sanear `projetos.json`, mas não diz como contar campo ausente, como achar o elemento tirado de uma lista nem em que momento o saneamento chega ao disco.
Decisão: (1) Campo ausente no arquivo e preenchido pelo padrão do esquema não entra em `descartados` (nada do disco foi perdido; `ultimaChave` é opcional pela D-107). (2) Elemento tirado de lista aparece pelo índice lido (`projetos[1]`); para achá-lo, cada elemento do resultado casa com o primeiro do arquivo, dentro da folga de tirados (no máximo 64 à frente), que for igual a ele, senão com o de mesmo `id`, senão com o próximo; os seguintes não são acusados. Nome de campo que não é identificador simples de até 64 caracteres entra como `?`; valores nunca entram. Os caminhos que `sanearProjetos` acrescenta usam o índice da lista já lida pelo esquema. (3) O `Armazem` aceita a opção `sanear`, aplicada depois do esquema e antes de decidir se regrava; `projetos.json` a usa com `sanearProjetos`, então nome de 1 MB, cor nula de aberto e conflitos já saem corrigidos na primeira gravação, no arquivo e no `.bak`. O serviço (tarefa 7) aplica `sanearProjetos` de novo sem efeito e trata a pasta de dados do Mimic. (4) Recuperar de um `.bak` de versão anterior guarda antes a cópia `<base>.v<N>.json` desse `.bak`, como na migração direta; sem ela nada é gravado. (5) Arquivo principal inválido com `.bak` de versão mais nova: guarda a cópia `.corrompido` do principal e segue como versão mais nova (bloqueado, carrega a `.v<atual>` se houver, aviso `versao-mais-nova`); o `.bak` nunca é regravado (CA-G.9). (6) Na carga, "mesma pasta" e "aninhada" seguem a D-107 em níveis: com `ultimaChave` dos dois lados, só as chaves; senão, o caminho de exibição sem caixa (decisão do controlador na revisão da tarefa 5, para a carga concordar com `abrirCaminho` da tarefa 7).
Alternativas descartadas: acusar campo ausente → todo arquivo antigo daria o aviso de descartados sem ter perdido nada; comparar listas posição a posição → um elemento tirado acusaria todos os seguintes; sanear só no serviço → o arquivo e o `.bak` ficariam com o nome de 1 MB até a próxima alteração; recuperar de `.bak` antigo sem cópia → a regravação do `.bak` apagaria a única versão anterior; `.bak` de versão mais nova tratado como inválido ("reiniciado") → a gravação seguinte do principal levaria à sobrescrita do `.bak` na partida depois; "mesma pasta" por caminho OU chave → com unidade remapeada, a tarefa 7 abriria o projeto e a carga seguinte o fecharia, a cada partida.
Consequências: o casamento de listas é heurístico; num caso raro (dois elementos sem `id` e diferentes do resultado, ou mais de 64 inválidos seguidos) pode acusar o índice vizinho, mas a lista acusada nunca fica vazia quando algo foi tirado. Como os índices do armazém (lidos) e os de `sanearProjetos` (depois do esquema) podem apontar para projetos diferentes, quem consome `descartados` (tarefa 15, aviso `DADOS_DESCARTADOS`) usa só a presença de itens, nunca o índice. Num arquivo do formato 2, `aberto` ausente vale `true` (`.catch(true)`) e, por (1), não conta como descartado: um projeto fechado cujo campo sumiu volta à barra em silêncio (raro e reversível).
Custo de reverter: baixo — a comparação e a opção `sanear` ficam no `Armazem`, atrás de `ler()`.

## D-116 — "Em execução": fechar o console com o vigia anexado; handshake antes de encerrar e risco residual
Data: 2026-11-12
Decidido por: Claude
Contexto: a lista de processos do console (D-112) é lida com AttachConsole no console do shell. Prova de estabilidade (tarefa 6, `.superpowers/sdd/01-fundacao/task-6-report-v2.md`), com o consultante em Electron como node e em laço apertado: o shell sair sozinho (56 saídas, cerca de 59 mil consultas) e Ctrl+C (1.250, cerca de 159 mil consultas) não o afetaram; fechar o pseudoterminal com o shell vivo (`pty.kill()`, que fecha o console) o encerrou em 2 a 26 fechamentos, código 0xC000013A (STATUS_CONTROL_C_EXIT): o Windows encerra quem está anexado ao console no instante em que ele fecha. Handlers de SIGINT, SIGBREAK e SIGHUP não evitam. O vigia é quem limpa árvores órfãs, então ele não pode morrer a cada terminal fechado.
Decisão: antes de fechar um terminal observado, o supervisor manda `desobservar {pid}` e espera `desobservado {pid}` por até 1 s (ou o vigia cair). Como a consulta é síncrona e o vigia tem uma thread só, quando ele responde não está nem volta a ficar anexado àquele console. Estourado o prazo, o encerramento segue (o terminal não pode ficar impossível de fechar) e o log registra `vigia.desobservar-sem-confirmacao`. Shell que sai sozinho não precisa do handshake. Se o vigia desistir de observar um shell (consultas falhando), avisa `observacao-parou`; o supervisor pede de novo uma vez se o terminal está vivo, senão limpa o indicador.
Alternativas descartadas por enquanto: consultante separado, processo filho do vigia, religado se morrer: zera o risco residual, mas custa mais um Electron como node (cerca de 45 MB). Fica como decisão pendente do Eduardo (pergunta aberta 9 do ESTADO (criada na junção)).
Consequências: risco residual sem handshake possível, quando os consoles fecham de uma vez sem aviso: (a) queda do processo de terminais: se o vigia estiver anexado a um dos consoles naquele instante, morre (estimativa: consulta de 0,5 a 1 ms por shell por segundo, cerca de 0,1% por console, perto de 1% por queda com 15 shells); o supervisor o religa e reenvia a queda recente (o PID morto do processo de terminais e os shells que falharam por ela, com as datas originais e o instante da queda como limite superior da criação dos filhos), para o vigia novo varrer os órfãos. Essa mitigação depende de o vigia ser religado em até 60 s e dentro do limite de 3 religações por minuto; fora disso, os órfãos daquela queda não são varridos. A queda guardada é esquecida quando um processo de terminais novo sobe (senão o vigia religado varreria os shells em uso); (b) queda do principal: o processo de terminais morre junto e fecha os consoles no mesmo instante em que o vigia começa a varredura; se o vigia morrer aí (mesma ordem, cerca de 1%), ninguém o religa e os órfãos daquela queda ficam. Fechar o terminal observado ganha uma ida e volta ao vigia (milissegundos; no máximo 1 s).
Custo de reverter: baixo — trocar o consultante de processo não muda `observar(pid)` nem o evento.
Nota (2026-11-13): um `observar` que não passa na conferência do vigia (shell ainda sem registro com data conferida, ou varredura em curso) também avisa `observacao-parou`, com motivo `nao-conferido`; a nova tentativa única do supervisor, nesse motivo, vai depois de 500 ms (na hora cairia na mesma situação), e o segundo aviso limpa o indicador.

## D-117 — axe-core 4.14.0 no rastreador de telas, com exceção de licença
Data: 2026-11-12
Decidido por: Claude (regra de versões da D-044 e da tarefa 1 do plano 01; plano 03, tarefa 3, auditoria I16)
Contexto: o rastreador de telas (`testes/apoio/rastreador.ts`) precisa da verificação automática de acessibilidade de CA-06.7; o `axe-core` estava na stack do plano 01 e não tinha sido instalado.
Decisão: `axe-core` 4.14.0, a estável mais recente publicada há pelo menos duas semanas (5 de outubro de 2026; a 4.14.0-canary é pré-lançamento), como dependência de desenvolvimento com versão exata, instalada com `--ignore-scripts` (é JavaScript puro, nada compila). A licença é MPL-2.0, fora da lista permitida: entra como exceção nomeada em `scripts/licencas.mjs`, porque é usada sem modificação e só nos testes, injetada na página pelo Playwright; não vai para o artefato nem para o instalador. O rastreador roda as regras WCAG 2.0, 2.1 e 2.2 A e AA (sem as de boas práticas).
Alternativas descartadas: escrever as regras de acessibilidade à mão → cobertura muito menor que a do axe; Lighthouse → muito maior e com rede.
Consequências: atualizar o axe-core muda o conjunto de regras; uma tela que passava pode passar a ter achado, o que se trata como achado novo.
Custo de reverter: baixo — o axe fica atrás de `rastrear`.

## D-120 — Estado da interface: loja única alimentada pelo principal
Data: 2026-11-12
Decidido por: Claude
Contexto: plano 03, tarefa 9 (adianta item da tarefa 16 do plano 01). A casca precisa do estado dos projetos e dos avisos, que o principal publica, e de estado só de tela (foco por projeto, seletor de pasta aberto). Números D-115 a D-119 deixados livres para as tarefas em paralelo (tarefa 5 também registra decisões).
Decisão: uma loja só (`src/interface/estado/loja.ts`), sem biblioteca, lida por `useSyncExternalStore`; cada mudança troca o retrato inteiro. Lê `projetos.listar`, `avisos.listar` e `app.estado` na carga e ouve `projetos.mudou` e `avisos.novo`; evento que chega durante a leitura vale sobre a resposta. A origem dos dados é uma porta (`FonteDaLoja`, um método por canal da tarefa 8), para a loja ser testada sem Electron e ligada ao `window.mimic` na junção. Visão, árvore por visão e divisória são aplicadas na hora e gravadas em segundo plano (D-108); a falha de uma gravação só desfaz os campos que nenhuma mudança mais nova tocou. Aviso de nível "aviso" sai da tela 8 s depois de chegar a ela (o contrato não tem evento de remoção); erro fica até "Fechar". Os dois lados contam o prazo, cada um no seu relógio: o principal tira o aviso da lista dele em 8 s (`ListaDeAvisos`, tarefa 8) e a interface o tira da tela 8 s depois de recebê-lo; por isso um aviso devolvido por `avisos.listar` na carga pode ficar até 8 s a mais na tela do que na lista (aceito pelo controlador na rodada de correção 1 da tarefa 9). Cada canal da carga vale por si: o que rejeita ou devolve erro não impede os outros, a tela é desenhada mesmo assim e aparece o erro local "Não foi possível carregar o estado do Mimic: <motivo>" (texto provisório, decidido por Claude, a confirmar com o Eduardo), que "Fechar" tira sem ir ao principal. Na reversão de uma gravação falha, a tela volta ao último valor confirmado do campo (o publicado pelo principal ou o de uma gravação que deu certo), quando nenhuma outra gravação do campo está em andamento. "Abrir projeto" é um pedido por vez (R-06.10). Nada em localStorage (D-049).
Alternativas descartadas: estado em cada componente → o mesmo projeto ativo lido de três lugares e corridas entre eventos; biblioteca de estado (Redux, Zustand) → dependência nova para uma loja pequena; contexto do React com o estado inteiro → redesenho de toda a árvore a cada aviso.
Consequências: a tarefa 8 entrega `fonteDoPrincipal(window.mimic)` e troca `FONTE_SEM_PROJETOS` em `main.tsx`; até lá a tela inicial aparece, mas "Abrir projeto" não abre o seletor. A constante de 8 s vai para `src/compartilhado` na mesma junção, para o principal e a interface usarem o mesmo valor. No artefato de teste, `mimicTeste.simularAvisoNovo` entrega um aviso à loja pelo caminho de `avisos.novo`, para o prazo ser testado com `page.clock` sem depender do relógio do principal.
Custo de reverter: médio — os componentes leem a loja por `useEstadoDaLoja`.
Nota: o texto "Não foi possível carregar o estado do Mimic: <motivo>" deixou de ser provisório, confirmado pela D-138.
Status: vigente

## D-121 — Atalhos registrados por contexto, pela posição física da tecla
Data: 2026-11-12
Decidido por: Claude
Contexto: plano 03, tarefa 9. R-06.7 e R-06.8 pedem atalhos globais e por região, que nunca disparam com Alt ou AltGr, e Ctrl+' pela posição física.
Decisão: `registrarAtalho({ codigo, ctrl?, shift?, contexto, acao })` devolve a função que desfaz o registro; `contexto` é `global` ou uma região (`data-regiao` do ancestral do elemento com foco). A casca escuta `keydown` na janela, na fase de bolha, e chama `tratarTecla`: casa por `KeyboardEvent.code` com Ctrl e Shift exatos; Alt, AltGr (`getModifierState('AltGraph')`), Meta e evento já tratado (`defaultPrevented`, como o xterm faz com o que manda ao programa) não disparam; o atalho da região atual vem antes do global de mesma tecla.
Alternativas descartadas: casar por `KeyboardEvent.key` → muda com o layout e com Shift (Ctrl+1 viraria Ctrl+! em alguns); fase de captura → tomaria do terminal teclas que o programa precisa receber (CA-06.5); cada componente com o próprio ouvinte → ordem de precedência espalhada.
Consequências: componentes registram e desfazem os atalhos num efeito; as tarefas 11 e 12 registram Ctrl+1 a 9, F6, Ctrl+Shift+E, B, J e Ctrl+'.
Custo de reverter: baixo.
Status: vigente

## D-122 — Estilo da interface: um .css por componente, só com tokens
Data: 2026-11-12
Decidido por: Claude
Contexto: plano 03, tarefa 9. A política de conteúdo não aceita estilo em linha e a casca é a primeira tela de verdade.
Decisão: cada componente importa o próprio arquivo `.css` ao lado (`casca.css`, `tela-inicial.css`, `avisos.css`, `tooltip.css`); o que é comum (base, anel de foco, botão, atalho, indicador) fica em `estilos.css`. Classes com o nome do componente e do elemento (`tela-inicial__titulo`). Cor só por variável de `tokens.css`, e no TypeScript só por `TOKENS` e `PALETA` (o tema do xterm); `testes/meta/cores-literais.test.ts` recusa hexadecimal, funções de cor e nomes de cor em `src/interface` fora dos arquivos de tokens. A cor do projeto chega pelo `data-cor` no `<html>` (D-071), nunca por estilo montado com valor. Imagens do pacote saem como arquivo servido por app:// (`assetsInlineLimit: 0`), nunca `data:`.
Alternativas descartadas: CSS-in-JS → estilo em linha, barrado pela política de conteúdo (e um nonce por regra); CSS Modules → nomes gerados atrapalham os seletores dos testes e o rastreador; um arquivo de estilo só → conflito constante entre tarefas paralelas.
Consequências: medidas de ícone (20, 34, 72 px) seguem o mockup em px, porque tokens.md não tem token de tamanho de ícone.
Custo de reverter: baixo.
Status: vigente

## D-118 — Serviço de projetos: ativo da partida, ordem das comparações e tipo de unidade não guardado quando falha
Data: 2026-11-12
Decidido por: Claude
Contexto: tarefa 7 do plano 03 (I2, I-7, I-8, I-9, I-15, M-4). O plano fixa as regras do serviço de projetos, mas não diz o que fazer com o ativo nulo na partida, quando "o primeiro disponível na ordem da barra" fica decidido se um anterior ainda verifica, em que ordem "mesma pasta" e recusa se cruzam, onde fica a pasta de uma unidade `subst` aberta pela raiz, nem se `desconhecida` entra no cache da D-110.
Decisão: (1) Partida: sem ativo gravado válido e com projetos abertos, o primeiro aberto vira o ativo antes das verificações. Se o ativo der indisponível e o usuário ainda não trocou de projeto (ativar outro, abrir, fechar o ativo; ativar o próprio ativo não conta), vale o primeiro disponível na ordem da barra, decidido só quando todos os anteriores a ele terminaram de verificar (cada um no máximo 2 s); sem nenhum disponível, o ativo gravado continua. (2) Cada verificação leva um número de geração, de um contador único do serviço (nunca se repete, nem depois de fechar e reabrir); "Tentar de novo", `localizar`, `marcarIndisponivel`, abrir e reabrir tomam geração nova, fechar apaga o estado, e o resultado de geração antiga é descartado. (3) Em `abrirCaminho`, com a sonda do caminho novo pedida junto com a espera das verificações em andamento e a decisão depois das duas: a mesma pasta de um projeto aberto ativa o existente; depois vêm as recusas (raiz de disco, pasta de dados, dentro de aberto, contém aberto); depois a mesma pasta de um fechado o reabre, gravando o caminho escolhido agora (o antigo pode ser de unidade remapeada); senão, projeto novo. A comparação é a regra única da carga (`relacaoEntrePastas`, D-107 e D-115): chave dos dois lados, senão caminho de exibição sem caixa; a chave do projeto é a da verificação atual, senão `ultimaChave`. (4) Projeto aberto cuja chave verificada cai na pasta de dados do Mimic (junção, `subst`) também é fechado e entra em `descartados`, não só o que já estava gravado lá; do mesmo jeito, dois abertos cuja chave verificada se revela igual ou aninhada fecham o mais à direita na barra (R-01.3). (5) Pasta aberta pela raiz de uma unidade `subst` (aceita, D-113) grava como caminho a pasta real, com a caixa do disco, porque o esquema recusa raiz; o nome vem do último componente dela. (6) A sonda devolve, além da chave (sem caixa, para comparar), o caminho real exato (`caminhoExato` do `realpath`, com a caixa gravada em disco); `raizDe` devolve esse caminho real, que vale também em pastas com distinção de caixa (WSL). (7) Tipo de unidade: `Fixed` e `Ram` são fixa; `Removable` e `CDRom`, removível; `Network`, rede; o resto, `desconhecida`. `desconhecida` (prazo estourado, falha, tipo sem par) não fica no cache: a próxima abertura naquela letra consulta de novo. (8) `guardarInterface` aceita só campos conhecidos com valor válido (o resto é `ENTRADA_INVALIDA`), grava e não avisa quem ouve (D-108); responde `ok` quando o valor em memória mudou, antes de o armazém gravar no disco (falha de gravação segue o aviso único de F-01, e a repetição é do armazém). (9) O aviso de rede ou removível sai depois que `abrirCaminho` e `localizar` respondem, fora da fila: a consulta da unidade (até 2 s) não segura abrir.
Alternativas descartadas: escolher o ativo pelo primeiro resultado disponível que chegar → o ativo dependeria da velocidade de cada pasta e não da ordem da barra; recusa antes de "mesma pasta" → abrir de novo a pasta de um projeto aberto daria "está dentro do projeto X" em vez de ativá-lo (R-01.3); guardar `desconhecida` no cache → um `powershell.exe` lento na primeira vez (Smart App Control) calaria o aviso de rede ou removível pela sessão inteira; gravar a raiz `subst` como caminho → o projeto sumiria na próxima leitura.
Consequências: com `desconhecida` repetida (PowerShell bloqueado), cada abertura naquela letra cria um processo que vive no máximo 2 s, em paralelo com a sonda. O aviso de rede ou removível pode chegar à tela um instante depois de o projeto aparecer.
Custo de reverter: baixo — tudo fica dentro de `ServicoDeProjetos` e de `criarTipoDeUnidade`.
Nota: o item (1) é emendado pela D-137 na camada de publicação (`visao()`): enquanto a escolha da partida espera, o ativo gravado indisponível sai como "verificando". O item (3) é emendado pela D-138 (3): a mesma pasta de um aberto indisponível passa pelas recusas, grava o caminho novo e o deixa disponível antes de ativá-lo.

## D-123 — Barra de título própria com os controles do sistema por `titleBarOverlay`
Data: 2026-11-12
Decidido por: Claude
Contexto: plano 03, tarefa 10 (R-06.4, R-06.12, CA-06.8; auditoria I-3, I-5 e M-8). A barra de título é da interface (ícone, "Mimic", projeto, seletor), mas minimizar, maximizar, fechar, o arrasto, o duplo clique e o menu de encaixe do Windows 11 precisam continuar sendo os do sistema. A política de conteúdo não aceita estilo em linha.
Decisão: a janela é criada com `titleBarStyle: 'hidden'` e `titleBarOverlay: { color, symbolColor, height: 38 }`; o Windows desenha os controles sobre a faixa da direita e a interface reserva essa faixa por `env(titlebar-area-x)` e `env(titlebar-area-width)` (padding da barra, com a folga de 6 px do mockup). A barra é `app-region: drag`; ícone, "Mimic", "Administrador", nome do projeto e seletor são `no-drag`, e uma faixa vazia de pelo menos 48 px (`flex: 1 0 48px`) fica entre o nome e o seletor. A cor sai de uma função só, `corDaBarraDeTitulo(cor)` em `src/compartilhado/barra-de-titulo.ts`: fundo = `resolverCor('--titulo-fundo', pc)` (o derivado de 13 %), símbolo = `--esmaecido` (o `.wc` do mockup; 4,5:1 nas 8 cores e no neutro). O principal aplica com `aplicarCorDaBarraDeTitulo(janela, cor)` (`src/principal/janela/barra-de-titulo.ts`), na criação (neutro) e a cada mudança do ativo ou da cor dele; a interface põe o mesmo hexadecimal em `--barra-titulo` no elemento da barra pelo CSSOM (`style.setProperty`, que a política de conteúdo não barra), com `--titulo-fundo` como reserva antes do primeiro quadro. O nome do projeto encolhe com reticências até 8 caracteres: a identidade da barra tem `min-width: 0` (item flex com texto `nowrap`), a âncora do `Tooltip` com nome de mais de 8 caracteres tem o piso `min-width: 9ch` e o nome encolhe com ela; nome de até 8 nunca é cortado. Só quando cortado o nome entra na tabulação e abre o `Tooltip` com o nome completo (`Tooltip` ganhou `ativa`). A janela não mostra barra de menus nem pelo Alt (`autoHideMenuBar: false` e `setMenuBarVisibility(false)`): o menu de desenvolvimento do artefato de teste vale só pelos atalhos, sem deslocar a barra própria.
Alternativas descartadas: `frame: false` com controles desenhados pela interface → perde o menu de encaixe do Windows 11 e o comportamento nativo de maximizar e restaurar; os 9 valores de `--barra-titulo` escritos em tokens.css → segunda fonte do mesmo valor; `color-mix` na barra e hexadecimal só nos controles → arredondamentos diferentes entre interface e controles.
Consequências: em tela cheia o Electron esconde a sobreposição e a barra ocupa a largura toda (as variáveis caem no valor reserva). A tarefa 8 chama `aplicarCorDaBarraDeTitulo` ao publicar `projetos.mudou` quando o ativo ou a cor muda. A emulação de largura por CDP do rastreador não muda `env(titlebar-area-*)`, que segue a janela real; os testes de largura redimensionam a janela de verdade.
Custo de reverter: baixo.
Status: vigente

## D-124 — Entrada real do sistema: `SendInput` com conferência de primeiro plano e de janela sob o ponto
Data: 2026-11-12
Decidido por: Claude
Contexto: plano 03, tarefa 10 (auditoria B1; regra do 00-indice.md). Arrastar a janela, o duplo clique na barra e os controles do sistema não passam pelo DOM: o Playwright não os alcança. Entrada real numa máquina em uso clica onde a pessoa está trabalhando.
Decisão: `testes/apoio/entrada-do-sistema.ts` converte o ponto da página (px CSS) para pixel físico de tela no principal (canto da área de conteúdo + ponto × zoom, `screen.dipToScreenPoint`) e chama `entrada-do-sistema.ps1` num `pwsh -NoProfile` por ação, que declara o processo ciente de DPI por monitor e usa `SendInput` com coordenadas absolutas no desktop virtual. Antes de cada entrada o script confere `GetForegroundWindow` e `WindowFromPoint` (subindo até a raiz por `GetAncestor`) contra o HWND do Mimic (`getNativeWindowHandle`); diferente, sai com código 3 sem enviar nada e o apoio lança `EntradaRecusada`. Num arrasto já começado, perder o primeiro plano solta o botão onde está (para nada ficar apertado) e lança. `trazerParaFrente` só mostra e foca a janela pelo Electron e espera o Windows confirmar, sem enviar entrada. Se o processo não ficar ciente de DPI por monitor v2 (conferido com `GetThreadDpiAwarenessContext`), o script sai com código 2 sem enviar nada. O mouse-up do arrasto (no fim, ou ao perder o primeiro plano no meio) não é conferido, de propósito: só vem depois de um aperto conferido sobre a faixa de arrasto do Mimic, com o Windows no laço modal de mover a janela e a captura do mouse no Mimic; um botão solto sozinho não forma clique em outra janela e deixar o botão preso seria pior. Os testes ficam em `testes/entrada-real/` (projeto `entrada-real` do Playwright, um trabalhador), rodados só no `verificar:entrega`, depois da prova de carga. Trava estrutural: o projeto só existe no `playwright.config.ts` com `MIMIC_ENTRADA_REAL=1`, que só a etapa do `verificar:entrega` define; sem ela, `npx playwright test` não enxerga o grupo e `--project=entrada-real` não acha o projeto. Por redundância, cada arquivo do grupo falha no `beforeAll` sem a variável e `entradaDoSistema` também a exige. O `Add-Type` compila em memória, dentro do `pwsh`, o C# das chamadas à user32 de uma ferramenta de teste: não é módulo nativo do produto nem pede node-gyp ou Build Tools, então não toca a D-044 (conferido sob o Smart App Control).
Alternativas descartadas: `SetForegroundWindow` com tecla Alt simulada para forçar o primeiro plano → é entrada enviada antes da conferência; `robotjs`/`nut.js` → dependência nativa nova para três funções da user32; um `pwsh` vivo durante o teste → mais rápido, mas um processo a mais para sobrar se o teste cair.
Consequências: rodar o grupo à mão exige `MIMIC_ENTRADA_REAL=1` e a máquina ociosa. Com a máquina em uso, os testes falham (recusa da conferência), não clicam fora do Mimic.
Custo de reverter: baixo.
Status: vigente

## D-125 — Canais de projetos: árvore mínima, Explorer e um seletor por vez
Data: 2026-11-12
Decidido por: Claude
Contexto: plano 03, tarefa 8 (I-1, I20, M-6, M-8, R-07.4, D-105, D-113). O plano fixa os canais, mas não diz quando um "não encontrado" da árvore é a pasta do projeto que sumiu, o que "Mostrar no Explorer" faz com projeto indisponível, nem o que acontece se abrir e localizar pedirem o seletor ao mesmo tempo. D-123 e D-124 ficam com a tarefa 10.
Decisão: (1) `arvore.listar` valida o caminho relativo só pelo texto antes de tudo (`..\x` é `ENTRADA_INVALIDA` sem perguntar a raiz nem tocar o disco); a raiz vem de `servico.raizDe` (projeto aberto e disponível, senão `NAO_ENCONTRADO`); a leitura vai por `comPrazo` de 2 s. `TEMPO_ESGOTADO` em qualquer pasta marca o projeto indisponível; `NAO_ENCONTRADO` marca só quando o relativo é a própria raiz (subpasta que sumiu não derruba o projeto). Ordem: pastas antes, depois `Intl.Collator('pt-BR', { numeric: true })`; até 2.000 itens, `total` conta todos. (2) `projetos.mostrarNoExplorer`: projeto indisponível ou ainda verificando dá o aviso "A pasta <caminho> não está disponível: <motivo>" com o motivo que o projeto mostra (sem motivo, "unidade indisponível") e responde `null`; raiz de rede dá o mesmo aviso com "unidade indisponível", sem chamar o Explorer e sem mudar o estado; `TEMPO_ESGOTADO` ou `NAO_ENCONTRADO` do Explorer marcam o projeto indisponível e voltam como erro. (3) Um seletor de pasta por vez no principal, para `projetos.abrir` e `projetos.localizarPasta` juntos: com um aberto, o outro pedido responde `null` sem abrir nada, e a pasta escolhida vai só para quem abriu o seletor (o `Sistema` dividiria a mesma promessa e a mesma pasta iria para os dois). `localizarPasta` de projeto que não está aberto responde `NAO_ENCONTRADO` sem abrir o seletor. (4) `projetos.abrir` recusado ou sem leitura responde `null` e o aviso vai pela lista (M-8). (5) A visão publicada leva só os campos conhecidos da interface de cada projeto: o que o esquema tolerante do disco preservou a mais não atravessa o canal (o esquema de saída é estrito e o evento não é reescrito pelo esquema). (6) M-3: o `Supervisor` continua abrindo o terminal na pasta de dados até a fatia 05, como o plano manda; `pastaDoProjeto` e `pastasDeProjeto` não foram ligados ao serviço aqui.
Alternativas descartadas: marcar indisponível em qualquer "não encontrado" → uma subpasta apagada por fora derrubaria o projeto inteiro; deixar o Explorer receber caminho de rede e só traduzir o erro → R-07.4 pede conferência antes de abrir; seletor dividido entre abrir e localizar → a mesma pasta viraria projeto novo e nova pasta de outro projeto.
Consequências: a tarefa 12 mostra `TEMPO_ESGOTADO` da árvore como o projeto indisponível (o evento chega junto) e o `NAO_ENCONTRADO` de subpasta como erro da própria árvore; o texto "e mais <n> itens" (D-113) fica com ela.
Custo de reverter: baixo — tudo em `src/principal/canais/projetos.ts`.
Nota: no item (2), o projeto ainda verificando passa a esperar a verificação e decidir pelo estado final (D-138 (4)).
Status: vigente

## D-126 — Lista de avisos no principal e detecção de administrador
Data: 2026-11-12
Decidido por: Claude
Contexto: plano 03, tarefa 8 (I-6, I14, RG-5, D-120). A lista de avisos e a detecção de administrador ficam no principal; o plano não diz quantos avisos cabem, o que dispensar um aviso que já saiu faz, quando a detecção roda, nem como o teste da cópia de uso diário enxerga o resultado sem ponte de teste.
Decisão: (1) `ListaDeAvisos` dá ids `aviso-<n>` (um contador por processo), guarda no máximo 100 ativos (passou disso, o mais antigo sai), tira o de nível "aviso" em `DURACAO_DO_AVISO_MS` (8 s, agora em `src/compartilhado/projetos/visao.ts`, usado pelos dois lados) e mantém o erro até `avisos.dispensar`. Dispensar um id que não está na lista responde `null` (o aviso pode ter saído pelo prazo ou por outra chamada). (2) A detecção de administrador roda uma vez na partida, em paralelo com o resto (o token de um processo não muda enquanto ele vive), e `app.estado` espera por ela: `whoami.exe /groups` pelo caminho de `%SystemRoot%\System32`, sem shell, com 2 s; o SID `S-1-16-12288` tem de aparecer inteiro; falha ou prazo é `false`. `MIMIC_TESTE_ADMINISTRADOR=1` só é lido dentro de `if (__MIMIC_TESTE__)`, então o nome some do build de uso diário (conferido no build desempacotado). (3) Para o teste da cópia de uso diário (sem ponte de teste) o principal grava no log, na partida, `app.administrador` com "sim" ou "nao" e `projetos.partida` com as contagens "disponiveis=<n> indisponiveis=<m>" depois da verificação dos abertos — nunca nome nem caminho. (4) `somenteMemoria` do serviço é a leitura de `projetos.json` dar "versão mais nova" ou "ilegível"; a chave da pasta de dados para a recusa de R-01.4 é a canônica da pasta de dados (se a resolução falhar, o caminho em minúsculas).
Alternativas descartadas: detectar a cada `app.estado` → um `whoami.exe` por recarga da interface; lista sem teto → uma fonte com defeito encheria a memória e a tela; `avisos.dispensar` com `NAO_ENCONTRADO` para id que saiu → a interface trataria como falha o que é só corrida com o prazo.
Consequências: a tarefa 15 só acrescenta fontes à lista; a tarefa 10 lê `administrador` da loja para mostrar "Administrador".
Custo de reverter: baixo.
Status: vigente

## D-127 — Barra de projetos: ativação, atalhos por posição ocupada e teclado
Data: 2026-11-12
Decidido por: Claude
Contexto: plano 03, tarefa 11 (F-01, R-01.5, R-01.11, R-06.7, R-06.8; auditoria I11 e M8). O plano fixa o que a barra mostra e os atalhos, mas não diz se ativar é otimista, o que Ctrl+N faz numa posição sem projeto, como o teclado anda entre os ícones nem como o estado do ícone chega ao leitor de tela.
Decisão: (1) Clique, Enter, Espaço e Ctrl+N chamam `loja.ativar(projetoId)`, que só pede `projetos.ativar` (porta `ativarProjeto` na `FonteDaLoja`); a tela troca o ativo quando chega `projetos.mudou`, sem otimismo (o principal decide, D-118). Projeto que a tela não conhece não vai ao principal; erro ou canal que rejeita não muda nada. (2) Ctrl+1 a Ctrl+9 são registrados por `registrarAtalhosDosProjetos` (contexto global, `Digit1` a `Digit9`, D-121) só para as posições ocupadas e refeitos quando o número de projetos muda; a ação lê a barra na hora da tecla. Posição sem projeto não é atalho: a tecla segue para quem tem o foco. Alt, AltGr, Shift e Meta nunca disparam (o registro já recusa). (3) Teclado: a lista é `ul` dentro do `nav` "Projetos"; um só ícone na tabulação (o último focado que ainda está na barra; senão o ativo; senão o primeiro); setas para cima e para a esquerda voltam, para baixo e para a direita avançam, dando a volta; Home e End vão às pontas; Tab sai para "Abrir projeto". O ícone ativado ou focado rola para a vista (`scrollIntoView` com `block: 'nearest'` e `scroll-padding` do tamanho da folga, para o anel não ser cortado). (4) Nome acessível "<nome> (<caminho>)", `aria-current="true"` no ativo, `aria-keyshortcuts` até o nono; o estado vai em texto na descrição (a dica, ligada por `aria-describedby`): "pasta indisponível" e "verificando"; `aria-busy` no verificando junto com o anel, depois de 200 ms (R-06.10). A exclamação e o traço são `aria-hidden`. (5) O indisponível, mesmo ativo, fica com o fundo de inativo e a sigla `--texto` (linha de contraste da tokens.md) e ganha o anel do ativo.
Alternativas descartadas: ativação otimista → a tela trocaria antes de o principal recusar ou de a pasta ser verificada, e voltaria; registrar sempre os nove atalhos → Ctrl+7 com três projetos seria engolido sem efeito; todos os ícones na tabulação → nove paradas de Tab até "Abrir projeto"; estado só no nome acessível → o plano manda o nome "<nome> (<caminho>)" e o estado muda sem trocar o rótulo.
Consequências: a tarefa 12 devolve o foco ao trocar de projeto (R-06.9) usando o `data-foco="projeto:<id>"` dos ícones; a fatia 05 acrescenta o triângulo de terminal em execução (R-01.9) dentro do mesmo botão.
Custo de reverter: baixo — `src/interface/projetos/`.
Status: vigente

## D-128 — Dica de posição fixa para âncora dentro de área que rola; pasta lenta de teste para o "verificando"
Data: 2026-11-12
Decidido por: Claude (item 3: opção escolhida pelo controlador da fatia na rodada de correção 1 da tarefa 11)
Contexto: plano 03, tarefa 11. A lista da barra de projetos rola (`overflow-y: auto`), o que corta tudo que sai dela, inclusive a dica posicionada à direita do ícone. E o estado "projeto-verificando" de `estados-esperados.json` dura no máximo 2 s (R-01.10), enquanto o rastreador remonta e aciona cada elemento do estado várias vezes.
Decisão: (1) `Tooltip` ganhou `fixa` (posição fixa na janela, só com `lado="direita"`), `detalhes` (linhas abaixo do texto, no tom esmaecido, quebrando em qualquer ponto) e `descricao` (texto próprio para o leitor de tela, no lugar da dica). Com `fixa`, a posição sai da caixa da âncora ao abrir e a cada rolagem ou redimensionamento enquanto aberta, centrada na âncora, mas limitada às bordas de cima e de baixo da janela (8 px de folga). Ela vai em `--tooltip-x` e `--tooltip-y` pelo CSSOM (`style.setProperty`, como a D-123), nunca por atributo de estilo. O ícone de projeto descreve só o estado e o atalho; nome e caminho já são o nome acessível. (2) As montagens `barra-3-projetos`, `barra-9-projetos`, `projeto-indisponivel` e `projeto-verificando` ficam em `testes/apoio/montagens/barra-de-projetos.ts`. O indisponível é montado apagando a pasta do projeto aberto e pedindo a raiz pela árvore ("não encontrado" na raiz marca indisponível, D-125). (3) Pasta lenta de teste: `MIMIC_TESTE_PASTAS_LENTAS`, em JSON `{ "<caminho>": <ms> }` (de 1 ms a 10 min; o resto é ignorado), interpretada por `src/sonda/pastas-lentas.ts` (puro, com unitário). A sonda espera `<ms>` antes de verificar aquela pasta e o principal (`Sonda.verificar`) dá a ela o prazo de `<ms>` + o normal. O caminho é comparado exatamente, como em `MIMIC_TESTE_PASTAS_MUDAS`. Guarda do I14: as duas leituras da variável ficam dentro de `if (__MIMIC_TESTE__)` (`pastasLentas()` na sonda, `prazoDe()` no principal), e o build de uso diário perde o ramo e o nome; `CA-G.12.test.ts` e `flags-de-teste.test.ts` procuram o nome no artefato de uso diário (ausente) e no de teste (presente). `abrirMimic` passa a variável em toda abertura, com uma pasta `lenta` por processo de teste (`testes/apoio/pasta-lenta.ts`, 20 s). A montagem abre a pasta pelo caminho com barra no fim: a comparação exata não casa, a abertura responde na hora e o projeto é gravado sem a barra. Depois a montagem dispara "Tentar de novo" sem esperar a resposta e o projeto fica "verificando" por 20 s. Remontado no mesmo Mimic, ela reaproveita o projeto.
Alternativas descartadas: portal da dica para o `body` → o leitor de tela perderia a dica como descendente da âncora e o `hidden` controlado pela âncora; lista sem `overflow` → R-01.13 pede que ela role; montagem do verificando que só espera o estado aparecer → o rastreador acusaria um estado diferente a cada remontagem; tirar o estado de `estados-esperados.json` → o "verificando" ficaria sem montagem nem captura; canal de teste para segurar a verificação → mais contrato e inventário para uma coisa que a variável de ambiente já resolve; demora de 60 s → uma abertura seguinte no mesmo Mimic esperaria até 60 s pela verificação em andamento (D-118).
Consequências: no mesmo Mimic, abrir outro projeto logo depois da montagem do verificando espera até 20 s. O rastreador da tarefa 16 tem de abrir o Mimic por `abrirMimic` (que já passa a variável) ou repassar `ambienteDaPastaLenta()`.
Custo de reverter: baixo.
Status: vigente

## D-129 — Visões: para onde vai o foco ao trocar e o que Ctrl+' faz sem terminal
Data: 2026-11-12
Decidido por: Claude
Contexto: plano 03, tarefa 12. R-06.13 diz que a visão escondida nunca tem foco e que trocar de visão leva o foco ao que apareceu, e CA-06.13 pede que o texto digitado logo depois chegue ao elemento visível. A spec não diz o que acontece quando a troca vem das setas do próprio seletor (R-06.15: o seletor é um grupo de três opções com setas), nem para que lado vai o foco ao entrar em Dividir, quando os dois lados aparecem. O plano pede ainda que Ctrl+Shift+J duas vezes a partir de Editor volte a Editor com o foco nele.
Decisão: (1) Clique, Enter ou Espaço numa opção do seletor e os atalhos (Ctrl+', Ctrl+Shift+J) trocam a visão e levam o foco à visão que apareceu, no último elemento em que ele esteve naquele lado; as setas, Home e End no seletor trocam a visão e deixam o foco no seletor, para continuar navegando no grupo. (2) Ao entrar em Dividir, o foco fica no lado em que já estava (os dois continuam na tela); com o foco fora da área principal, vai ao último lado lembrado do projeto e, sem ele, ao lado da visão de antes. Desligar Dividir volta à visão do lado com foco (o último lembrado, sem foco na área; o editor, sem nenhum). (3) Ctrl+' sem terminal só troca para a visão Terminal, que mostra "Novo terminal (Ctrl+Shift+')": criar o terminal pelo atalho é da fatia 05 (D-104). (4) `mimicTeste.mostrarTerminal(id)` põe a visão em Terminal só quando ela está em Editor; em Dividir o terminal já está na tela.
Alternativas descartadas: setas que também levam o foco à visão → a segunda seta já sairia do seletor; entrar em Dividir pelo lado que apareceu → Ctrl+Shift+J duas vezes a partir de Editor terminaria em Terminal; Ctrl+' criando um terminal agora → depende do terminal por projeto, que é da fatia 05.
Consequências: a fatia 05 troca o item (3) pelo pedido de terminal novo de R-05.1; a fatia 06 passa a lembrar cursor e rolagem do editor, e o foco volta a ele pelo mesmo caminho (`data-foco`).
Custo de reverter: baixo — `src/interface/foco/regioes.ts` e `src/interface/visoes/SeletorDeVisao.tsx`.
Status: vigente

## D-130 — Divisória de Dividir: valor em px na tela, fração na gravação, duplo clique grava o padrão
Data: 2026-11-12
Decidido por: Claude
Contexto: plano 03, tarefa 12 (CA-D.2, M-5, D-108). A tarefa 5 grava a divisória como fração de 0,05 a 0,95, ou `null` (o meio, ainda não arrastada); CA-D.2 mede passos de 16 px e limites de 320 px de cada lado.
Decisão: (1) A largura do editor é `fração × largura da área`, arredondada e limitada a [320, largura − 1 − 320] na tela (a linha da divisória tem 1 px: 320 + 1 + 320 = 641, o mínimo de Dividir); a fração gravada não é corrigida ao reabrir com outra largura. (2) Teclado (setas de 16 px, Home e End) grava a cada tecla; o arrasto muda só a tela e grava ao soltar; a fração gravada é a da posição limitada, presa a [0,05; 0,95] (numa área acima de 6.400 px, Home e End param na fração 0,05 ou 0,95, antes dos 320 px). (3) Duplo clique grava `null`: "restaurar" de R-06.5 é voltar ao padrão, que é o meio. (4) A divisória é um `separator` vertical focável; `aria-valuenow` é a largura do editor em px, com mínimo e máximo dos limites. O nome para o leitor de tela, "Divisória entre editor e terminal", é provisório (a spec não dá), em `textos.ts`.
Alternativas descartadas: gravar px → perderia a proporção ao mudar a largura da janela (CA-D.3); limitar a fração na gravação aos 320 px → a fração dependeria da largura do momento; duplo clique gravando 0,5 → dois valores para o mesmo estado.
Consequências: o painel de contexto (fatia 11) muda a largura da área e a divisória acompanha pela mesma regra.
Custo de reverter: baixo — `src/interface/visoes/layout.ts` e `Divisoria.tsx`.
Status: vigente

## D-131 — Memória de foco por projeto e regiões de F6
Data: 2026-11-12
Decidido por: Claude
Contexto: plano 03, tarefa 12 (R-06.9, R-06.13, R-06.15). A loja da tarefa 9 guarda, por projeto, a região e o elemento do último foco (`focoPorProjeto`). Trocar de visão precisa do último elemento de cada lado, Dividir sem espaço precisa do lado com foco, e clicar no ícone de outro projeto põe o foco na barra de projetos ainda com o projeto antigo ativo.
Decisão: (1) A loja guarda também `memoriaDeFoco` por projeto: o último `data-foco` de cada região e o último lado da área principal (editor ou terminal) que teve o foco. (2) Foco na barra de projetos entra na memória da região, mas não substitui a região lembrada do projeto: trocar de projeto pela barra e voltar devolve o foco à árvore, ao editor ou ao terminal em que ele estava (R-06.9). (3) F6 e Shift+F6 percorrem, na ordem da janela (barra de título, barra de projetos, árvore, editor, terminal, barra de status), só as regiões que têm onde pôr o foco agora: a visão escondida (`hidden` e `inert`) e a árvore escondida ficam de fora, e a barra de status fica de fora enquanto não tem nada focável. Cada região entra pelo elemento lembrado, senão pelo marcado `data-foco-inicial` (na barra de título, a opção escolhida do seletor), senão pelo primeiro focável. (4) O foco pedido por uma troca (visão, árvore mostrada, projeto) é cumprido depois do desenho seguinte, com até dois quadros de animação de espera (o xterm abre no efeito que mostra o terminal); depois disso, desiste. (5) Com o foco no terminal, o xterm devolve ao Mimic as teclas da lista de R-05.14 que já têm atalho (F6, Shift+F6, Ctrl+Shift+E, B e J, Ctrl+' e Ctrl+1 a 9); com Alt ou AltGr, nenhuma. (6) Os atalhos de região e de visão só ficam registrados com um projeto ativo; sem projeto, F6 não faz nada.
Alternativas descartadas: memória só por região, sem lado → Dividir sem espaço não saberia qual lado mostrar; gravar a memória de foco em `projetos.json` → R-06.9 fala da sessão, e D-049 deixa a fonte da verdade no principal só para o que é dado; F6 por todas as regiões, inclusive vazias → o foco iria para um lugar sem elemento.
Consequências: as fatias 05 e 06 marcam com `data-foco` as abas e o editor para o foco voltar ao elemento certo; o painel de contexto (fatia 11) entra na ordem do F6 entre a área principal e a barra de status.
Custo de reverter: baixo — `src/interface/estado/loja.ts`, `src/interface/foco/`.
Status: vigente

## D-132 — Árvore mínima: estados, comporta de teste e projeto verificando
Data: 2026-11-12
Decidido por: Claude
Contexto: plano 03, tarefa 12 (I20, D-113, D-125). A árvore mínima tem os estados carregando, vazia, acesso negado, acima de 2.000 itens e tempo esgotado, mas a spec não dá texto para outro erro de leitura (unidade indisponível, caminho longo, subpasta que sumiu), e o `tree` do ARIA exige `treeitem` dentro.
Decisão: (1) Sem itens (vazia ou erro) não há `tree`: o estado é um texto focável sob o nome do projeto ("Pasta vazia", "Acesso negado"), destino de F6 e de Ctrl+Shift+E. (2) Outro erro de leitura mostra o modelo da D-113, "Não foi possível ler <caminho>: <motivo>", com o caminho de exibição do projeto; tempo esgotado deixa o projeto indisponível pelo principal (D-105) e a árvore sai junto com ele. (3) Carregando, o `tree` fica `aria-busy` e focável, e o indicador aparece depois de 200 ms; se o foco estava na árvore quando a leitura termina, ele passa ao item lembrado do projeto (ou ao primeiro) ou ao texto do estado, em vez de cair no `<body>`. (4) Projeto verificando já mostra a árvore carregando; indisponível, não mostra árvore. (5) No artefato de teste, a ponte ganha `segurarArvore` e `liberarArvore`, que seguram na interface as respostas de `arvore.listar` (o estado "carregando" sem atrasar o principal); no build de uso diário a comporta some com `__MIMIC_TESTE__`. (6) A última linha acima de 2.000 é "e mais <n> itens" (D-113) também com n = 1; a forma no singular continua com o Eduardo.
Alternativas descartadas: `tree` vazio com o texto dentro → viola a regra de filhos obrigatórios do ARIA (o rastreador roda o axe); atrasar `arvore.listar` no principal → o prazo de 2 s (D-105) marcaria o projeto indisponível.
Consequências: a fatia 03 substitui a árvore mínima e reaproveita os textos e a memória de foco (`item:<nome>`).
Custo de reverter: baixo — `src/interface/arvore/`.
Nota: o item (6) foi decidido pela D-138 (5): "e mais 1 item" no singular e número com ponto de milhar.

## D-133 — Avisos dos dados do Mimic: nível, agrupamento e fontes
Data: 2026-11-12
Decidido por: Claude
Contexto: plano 03, tarefa 15 (CA-G.9, D-104, D-115, D-120, D-126). O plano lista as fontes (reiniciado, versão mais nova, ilegível, descartados, falha de gravação) e os textos, mas não diz o nível de cada aviso, o que fazer quando vários arquivos dão o mesmo aviso, o que `janela.json` reiniciado avisa, de onde sai o `<motivo>` do ilegível nem como saber que a gravação voltou a dar certo.
Decisão: (1) Todo aviso de dados é de nível "erro" (fica até "Fechar"): nasce na partida, antes de a interface existir, e o prazo de 8 s do principal (D-126) poderia vencer antes de uma primeira carga lenta; e todos falam de dado perdido, travado ou não gravado. (2) Um aviso por texto e por partida, na ordem `projetos`, `configuracoes`, `janela`: "versão mais nova" uma vez para os três arquivos; "ilegível" uma vez por motivo; `DADOS_DESCARTADOS` uma vez só, no fim, pela presença de descartados em qualquer arquivo (nunca pelo índice, D-115) ou pelo serviço de projetos na partida (pasta de dados do Mimic, conflito revelado pela chave), conferido quando `servico.iniciar()` termina. (3) `janela.json` reiniciado conta como descartado (a posição e o tamanho voltaram ao padrão); `recuperado` não avisa por si, mas os descartados da cópia avisam. (4) O `Armazem` devolve `motivo` (código do contrato, por `codigoDeErroDeDisco`) com `ilegivel`; sem motivo ou com `CONFLITO_DISCO`, o texto usa "erro inesperado (detalhe no log)". (5) Falha de gravação: um aviso por arquivo até a próxima gravação boa dele (o `Armazem` ganhou `aoGravar`, chamado a cada renomeação bem-sucedida do arquivo principal); o mesmo texto já ativo por outro arquivo não repete. A cópia `.corrompido` (lista reiniciada) e a cópia `.v<N>` (migração) que não podem ser gravadas bloqueiam o armazém e também avisam a falha de gravação, que fica ativa (bloqueado nunca grava de novo); o texto ideal para esse caso é pergunta ao Eduardo (rodada de correção 1). O código do ilegível vai ao log em `dados.aviso`, e `aoFalharDeDisco` é instalado antes da leitura. (6) A `ListaDeAvisos` passa a ser criada antes da leitura dos dados, em `src/principal/index.ts`; o mapeamento fica puro em `src/principal/dados/avisos-dos-dados.ts`. (7) A montagem `aviso-dados` entrega o aviso de versão mais nova à loja por `simularAvisoNovo` (o montador recebe um Mimic já aberto, sem como trocar os dados da partida); o aviso real, dado pelo principal, é conferido em `dados-somente-memoria.spec.ts` e em `CA-G.9-dados.spec.ts`.
Alternativas descartadas: "aviso" de 8 s para descartados → pode sumir da lista do principal antes da primeira carga e o usuário nunca saber que perdeu dados; um aviso por arquivo → três textos iguais na pilha para um só fato; avisar a falha de gravação a cada tentativa → a pilha enche (até o teto de 100) com o disco cheio; texto próprio para `janela.json` reiniciado → texto de interface que a spec e a D-104 não dão.
Consequências: os textos ficam os da D-104 e de `textos.ts`; nenhum caminho de campo nem valor entra no aviso. A interface não distingue o aviso de dados dos outros erros (mesma pilha, mesmo "Fechar").
Custo de reverter: baixo — o nível e o agrupamento estão em `avisos-dos-dados.ts`.
Nota: emendada pela D-138 (5): `janela.json` reiniciado sozinho não avisa mais (item 3); a cópia `.corrompido` que não pode ser gravada não avisa mais a falha de gravação: a leitura sai como reiniciada com o código da cópia como motivo e o aviso é "Não foi possível ler os dados do Mimic: <motivo>. Nada será gravado até reabrir" (item 5), para qualquer dos três arquivos.

## D-134 — Menu e diálogo desenhados: `<dialog>` modal, ações do projeto por porta própria e aviso do Explorer que falha
Data: 2026-11-12
Decidido por: Claude
Contexto: plano 03, tarefa 13 (R-07.2, R-07.3, R-07.4, R-06.6, R-06.9; auditoria I13 e I21). O plano fixa os itens do menu, o diálogo e a regra do nome, mas não diz como o menu e o diálogo ficam fora da lista que rola da barra, como o diálogo prende o foco e segura os atalhos da janela, por onde a interface chama renomear, mudar a cor, fechar, remover e o Explorer, para onde vai o foco quando o ícone de origem sai da barra, nem que mensagem aparece quando o Explorer falha com o projeto fora do ativo.
Decisão: (1) `Menu` e `Dialogo` (`src/interface/comum/`) ficam no `body` por portal. O menu tem posição fixa ao lado da âncora (`--menu-x`, `--menu-y` pelo CSSOM, como a D-128), abre com o foco no primeiro item, anda por setas (dando a volta), Home e End, escolhe por Enter, Espaço ou clique, fecha por Esc e Tab devolvendo o foco à âncora, e por clique fora, foco que sai ou redimensionamento sem mexer no foco; acompanha a âncora quando a lista rola. Abre por botão direito, tecla de menu ou Shift+F10 no ícone, sempre ao lado do ícone (como no mockup), e não ativa o projeto. O ícone ganha `aria-haspopup="menu"` e `aria-expanded`; com o menu aberto, a dica do ícone não abre. (2) O diálogo é um `<dialog>` aberto por `showModal()` (o resto da janela fica inerte), com `role="dialog"`, `aria-modal="true"` e o título como nome; Tab e Shift+Tab presos entre os focáveis; Esc, o `cancel` e o `close` do navegador viram o mesmo pedido de fechar; nenhuma tecla do diálogo chega aos atalhos da janela (é modal; o `<dialog>` tem `tabIndex=-1`, então clique em área não focável põe o foco nele e não no corpo); ao sair, o foco volta à origem perguntada na hora (o ícone, se ainda está na barra). (3) As ações vão por uma porta própria (`AcoesDoProjeto` em `src/interface/projetos/acoes-do-projeto.ts`, ligada ao `window.mimic`), sem otimismo e sem passar pela loja, como `loja.ativar` (D-127): o resultado chega pela `projetos.mudou`. A loja não ganhou métodos para não disputar `loja.ts` com a tarefa 12, que a muda em paralelo. (4) "Fechar projeto" e "Remover da lista" pelo menu: quando o ícone sai, o foco vai ao ícone do ativo que o principal escolheu (D-104) ou, sem nenhum, a "Abrir projeto" do pé da barra; nunca ao corpo da página. O mesmo vale ao fechar as configurações de um projeto que saiu da barra por outro caminho. (5) `projetos.mostrarNoExplorer` que falha no `Sistema` (pasta que virou arquivo, sumiu, sem acesso, tempo esgotado, recusa do Windows) põe na lista de avisos o erro "A pasta <caminho> não está disponível: <motivo>" (R-07.4), além de marcar indisponível nos casos da D-125: a área do projeto indisponível só aparece no ativo, e o Explorer pode ser pedido de um projeto que não é o ativo. (6) O campo do nome: o que entra a cada digitação ou colagem passa por `limparNome` e, acima de 40 grafemas, só o trecho novo é cortado (`ajustarEntrada`, pelo começo e fim em comum com o valor anterior), com o cursor logo depois do que entrou; durante composição de IME o ajuste espera o fim dela. O nome vale ao sair do campo (Tab, clique, "Fechar") ou com Enter; Esc fecha sem gravar o que estava em edição. Vazio ou só espaços mostra `NOME_OBRIGATORIO` numa região viva ligada ao campo por `aria-describedby`, com `aria-invalid`, e o foco volta ao campo; o erro some assim que o texto volta a valer. "longo" de `validarNome` não tem texto (o campo nunca passa de 40). O caminho da pasta é texto, não campo. O cursor começa no fim do nome. (7) As cores são um `radiogroup` de 8 `radio` com o nome da `PALETA` como nome acessível e na dica, a marca "✓" e o anel na escolhida; as setas andam e escolhem (a cor vale na hora); a cor de outro projeto aberto mostra o ponto de "em uso" de tokens.md e continua permitida. (8) Véu e sombra do diálogo e do menu: `--fundo` com 60 % de opacidade por `color-mix`, sem token novo (o mockup usa preto translúcido; 60 % ou 40 % é pergunta ao Eduardo). (9) Avisos que chegam com o diálogo aberto ficam sob o véu, inertes, até ele fechar (aceito).
Alternativas descartadas: menu dentro da lista da barra → cortado pelo `overflow` da lista (o mesmo problema da D-128); `div` com `role="dialog"` e armadilha de foco só por teclado → o resto da janela continuaria clicável e lido pelo leitor de tela; métodos novos na loja → conflito com a tarefa 12 em `loja.ts` sem ganho de estado (nada é otimista); recusar a digitação inteira quando passa de 40 → a colagem longa não entraria nada, contra a D-109; menu na posição do ponteiro no botão direito → duas posições para o mesmo menu, e o mockup só mostra a do ícone.
Consequências: a tarefa 14 reaproveita `REMOVER_DA_LISTA` e as ações da porta na área do indisponível, e confere o foco depois de fechar o último projeto. A fatia 07 pode usar `Menu` e `Dialogo` nas configurações do Mimic. Se a tarefa 12 levar a loja a cuidar dessas ações, a porta some sem mudar os componentes além da origem das ações.
Custo de reverter: baixo — `src/interface/comum/` e `src/interface/projetos/`.
Status: vigente

## D-135 — Foco: a barra vence a região lembrada ao fechar pelo menu; abrir foca a árvore; foco que perde o elemento
Data: 2026-11-13
Decidido por: Claude
Contexto: plano 03, tarefa 14 (R-06.9, R-06.13, D-104, D-131, D-134 (4); pendência do relatório da tarefa 13). Depois de "Fechar projeto" pelo menu, a barra põe o foco no ícone do novo ativo (D-134 (4)), e logo depois a área principal pedia o foco na região lembrada desse projeto (D-131), tirando-o da barra. A spec dá as duas regras ("trocar de projeto volta à região e ao elemento"; "diálogos e menus devolvem o foco à origem") sem dizer qual vence. Também não diz para onde vai o foco quando o elemento com ele sai da tela sem troca de projeto (a área do indisponível que some com "Tentar de novo" ou "Localizar pasta"; a árvore que some com o projeto que fica indisponível), e "abrir projeto foca a árvore" ainda não estava feito.
Decisão: (1) Fechar ou remover pelo menu (ou fechar as configurações de um projeto que saiu da barra): o foco que a barra pôs no ícone do novo ativo vence a volta à região lembrada dele. A barra registra o projeto em que pôs o foco; a área principal consome a marca no mesmo desenho e, com ela, não pede foco. A marca vale uma vez e por até 1 s (`criarReservaDaBarra`, `src/interface/foco/precedencia.ts`). Motivo: a ação nasceu no menu, cuja origem é a barra; quem fecha vários projetos seguidos pelo teclado continua nela. (2) Fora disso, trocar de projeto continua voltando à região e ao elemento lembrados (D-131), com o destino escondido indo à visão na tela. (3) "Abrir projeto" (botão ou Ctrl+O) põe o foco na árvore do projeto aberto ou ativado, no item lembrado; com a árvore escondida, na visão que está na tela. Vale também quando a pasta era de um projeto já aberto, e vence o item 2, porque a resposta de `projetos.abrir` chega depois da `projetos.mudou`. Para isso `loja.abrirProjeto` passou a resolver com o id do projeto (ou `null`) e o pedido de foco ganhou alternativas (`senao`). (4) Quando o elemento com o foco sai da árvore ou da área principal e o foco cai no corpo, sem outro pedido de foco esperando: com o projeto indisponível, vai a "Tentar de novo" na área do indisponível; senão, à árvore (ou à visão na tela). Clique em área vazia não conta (o elemento continua na página). (5) Remover da lista pela área do indisponível segue o item 2 e, sem região lembrada, o item 4 (a árvore do novo ativo). (6) Sem projeto nenhum, a tela inicial põe o foco no "Abrir projeto" dela (D-104).
Alternativas descartadas: região lembrada sempre vence → depois de fechar pelo menu o foco saltaria para a árvore de outro projeto, longe de onde a pessoa estava; desligar a volta à região quando o foco está na barra → clicar no ícone de outro projeto também deixa o foco na barra, e aí R-06.9 deixaria de valer (D-131 (2)); deixar o foco cair no corpo quando o elemento sai → o leitor de tela perde o lugar e F6 recomeça do topo.
Consequências: o e2e "Fechar projeto … foco vai ao ícone do ativo" da tarefa 13 passa a valer também com região lembrada (`fechar-projeto.spec.ts`). Na fatia 06 o editor entra na lista do item 4 pelo mesmo caminho (`data-foco`).
Custo de reverter: baixo — `src/interface/foco/precedencia.ts`, `AreaPrincipal.tsx` e `BarraDeProjetos.tsx`.
Status: vigente

## D-136 — Mostrar no Explorer que falha no projeto ativo: aviso e área do indisponível juntos
Data: 2026-11-13
Decidido por: Claude
Contexto: plano 03, tarefa 14 (achado M-3 da revisão da tarefa 13). Quando "Mostrar no Explorer" falha no projeto ativo e o deixa indisponível (pasta que virou arquivo, sumiu ou não respondeu), a mesma frase "A pasta <caminho> não está disponível: <motivo>" aparece duas vezes: no aviso de erro (D-134 (5)) e no título da área do indisponível.
Decisão: os dois ficam. O aviso é o evento (a ação pedida falhou, e é anunciado pelo `role="alert"`); a área é o estado do projeto, que fica enquanto ele estiver indisponível e não é anunciada sozinha. Nada muda no principal.
Alternativas descartadas: suprimir o aviso no ativo → quem usa leitor de tela não ouviria nada: o menu devolve o foco ao ícone e a área muda em silêncio; tornar a área uma região viva → anunciaria também na partida e a cada troca para o projeto indisponível.
Consequências: o erro duplicado na tela é aceito; quem fecha o aviso continua com a área.
Pergunta ao Eduardo (registrada, não decidida): aviso e área, ou só a área. Se o Eduardo preferir uma mensagem só, a supressão cabe em `src/principal/canais/projetos.ts` (aviso só quando o projeto não é o ativo) e o CA-07.4 passa a conferir a área em vez do aviso.
Custo de reverter: baixo.
Status: vigente

## D-137 — Partida: o ativo gravado indisponível não aparece enquanto a escolha do primeiro disponível espera
Data: 2026-11-13
Decidido por: Claude (correção de fundo pedida pelo controlador da fatia na rodada de correção 1 da tarefa 14)
Contexto: plano 03, tarefa 14 (R-01.7, CA-01.5, CA-G.4; D-118 (1)). Na partida, a pasta apagada do ativo gravado responde na hora (ENOENT) e o serviço publicava esse ativo como indisponível enquanto a escolha do primeiro disponível ainda esperava a verificação dos outros. A interface desenhava a área do indisponível, marcava `pronto` (o indisponível marca no primeiro desenho) e, logo depois, trocava para o primeiro disponível: a área piscava e a medição da partida parava cedo.
Decisão: enquanto a escolha da partida está pendente, o usuário não trocou de projeto e há outro aberto que ainda pode ser escolhido (verificando ou disponível), `visao()` publica o ativo gravado que deu indisponível como "verificando", sem motivo. Quando a escolha termina (outro vira o ativo, ou nenhum está disponível e o gravado continua), a visão sai com o estado real; o fim da partida emite de novo se a escolha terminou ali. O estado interno (`raizDe`, árvore, Explorer) não muda. No artefato de teste, a marca `pronto` leva o ativo e o estado da tela (`detalhe` "<id> <estado>"), e a medição da partida exige que seja o primeiro disponível.
Alternativas descartadas: publicar sem ativo até decidir → a tela inicial apareceria e marcaria `pronto` no lugar errado; segurar todas as emissões da partida → o "verificando" dos outros e a árvore do disponível deixariam de aparecer na hora (R-01.10); só conferir no teste → a área continuaria piscando.
Consequências: com o ativo gravado indisponível e outro ainda verificando (até 2 s, ou mais numa pasta lenta), o ícone dele mostra "verificando" um pouco mais do que o real. Pergunta ao Eduardo (registrada, não decidida): na partida com o ativo gravado indisponível, ir direto ao primeiro disponível sem mostrar a área, como agora, é o comportamento desejado.
Custo de reverter: baixo — `ServicoDeProjetos.visao()` e `iniciar()`.
Status: vigente

## D-138 — Respostas do Eduardo às perguntas acumuladas da fatia 02
Data: 2026-11-13
Decidido por: Eduardo (aceitou as recomendações, em duas rodadas)
Contexto: durante a execução do plano 03 as tarefas levantaram pontos de regra, texto e visual que a spec não decide; ficaram registrados no ledger (perguntas 9 a 40) e foram perguntados de uma vez.
Decisão:
(1) Vigia: aceitar o risco residual da D-116 (cerca de 1% por queda do processo de terminais ou do principal); o consultante separado de cerca de 45 MB não é feito.
(2) Pasta que contém a pasta de dados do Mimic (pasta de usuário, `%APPDATA%`) pode ser aberta como projeto; só a pasta de dados e o que está dentro dela são recusados.
(3) Abrir a pasta de um projeto aberto mas indisponível (reconhecida pela última chave) funciona como "Localizar" automático: grava o caminho novo e o projeto volta a ficar disponível, com nome e cor.
(4) "Mostrar no Explorer" num projeto ainda em verificação espera a verificação (até 2 s) e então abre ou mostra o motivo real.
(5) Textos: "e mais 1 item" no singular e número com ponto de milhar ("e mais 18.000 itens"); erro ao ler a árvore: "Não foi possível ler <caminho>: <motivo>"; erro ao carregar a interface: "Não foi possível carregar o estado do Mimic: <motivo>"; lista de projetos corrompida sem conseguir guardar cópia: "Não foi possível ler os dados do Mimic: <motivo>. Nada será gravado até reabrir" (no lugar de "lista reiniciada" mais falha de gravação); "Localizar pasta" na pasta de outro projeto aberto: motivo "já é a pasta do projeto <nome>"; `janela.json` reiniciado sozinho não gera aviso.
(6) Barra de título e barra de projetos ficam como implementadas: "Administrador" em pílula com borda depois de "Mimic"; faixa de arrasto entre o nome do projeto e o seletor; lista de projetos rola sem barra visível; indisponível com traço diagonal e exclamação juntos, e fundo de inativo mais anel quando ativo; "verificando" com anel tracejado girando; dica com nome em cima, caminho e estado embaixo esmaecidos e atalho à direita; anel de foco por fora do anel do ativo.
(7) Menu e configurações do projeto ficam como implementados: menu ao lado do ícone também no botão direito; diálogo centralizado com véu de 60 %; cursor no fim do nome ao abrir; nome de cada cor na dica e para o leitor de tela; borda `--erro` no campo inválido (linha a acrescentar em `tokens.md`); depois de "Fechar projeto" pelo menu o foco fica no ícone do novo ativo (confirma a D-135).
(8) Projeto indisponível e partida: a tela do indisponível segue a spec (frase inteira e barra de status mantida), não o mockup; falha do Explorer no ativo mostra aviso e área (confirma a D-136); partida com o ativo gravado indisponível vai direto ao primeiro disponível (confirma a D-137).
Ficam para quando ele vir rodando, sem bloquear: frases das dicas do editor, nome da divisória para o leitor de tela, texto do ponto "em uso" das cores, e o que fazer se a barra de título não couber a 800 px e 150 %.
Alternativas descartadas: as opções não recomendadas de cada pergunta (processo consultante; recusar pasta que contém os dados; só ativar o indisponível; desabilitar o Explorer enquanto verifica; tela do indisponível como no mockup).
Consequências: os itens (3), (4) e (5) mudam código e entram numa tarefa de ajuste antes do fechamento da fatia; os demais confirmam o que já está implementado.
Custo de reverter: baixo.
Nota (rodada de correção 1): a espera do "Mostrar no Explorer" (4) é limitada por verificação, não no total: com "Tentar de novo" em sequência, ou com o ativo gravado segurado como "verificando" pela escolha da partida (D-137), que espera também as verificações dos outros, ela pode passar de 2 s. O texto de ilegível com motivo (5) vale para os três arquivos de dados (projetos, configurações e janela) sempre que a cópia `.corrompido` não pode ser gravada e o armazém fica bloqueado.

## D-139 — A interface não leva zod: o esquema do estado de interface fica no principal
Data: 2026-11-13
Decidido por: Claude
Contexto: correção da bateria do plano 03 (e2e em 65d1feb). Toda carga da página registrava a violação `script-src eval` da política de conteúdo (D-051), e cerca de 25 e2e caíam em `violacoesDePolitica()`. Causa: `src/interface/visoes/layout.ts` importava `DIVISORIA_MINIMA`/`DIVISORIA_MAXIMA` de `src/compartilhado/projetos/interface-do-projeto.ts`, que também definia `EsquemaInterfaceDoProjeto` com zod no nível do módulo. Os esquemas são avaliados na carga (não somem no tree-shaking), e ao construir um `looseObject` o zod 4 consulta `allowsEval`, que roda `new Function("")` dentro de um `try`: a exceção é engolida, mas o Chromium registra a violação. Cadeia: `main.tsx → App.tsx → casca/Casca.tsx → visoes/AreaPrincipal.tsx → visoes/layout.ts → compartilhado/projetos/interface-do-projeto.ts → zod`.
Decisão: `compartilhado/projetos/interface-do-projeto.ts` fica só com tipo, limites e padrões, sem zod; `EsquemaInterfaceDoProjeto` passa para `src/principal/dados/esquemas.ts`, seu único usuário. A validação em tempo de execução continua no principal e no preload; a interface importa do contrato só tipos e constantes puras. Guarda: `testes/meta/interface-sem-eval.test.ts` percorre o grafo de imports que ficam no bundle a partir de `src/interface/main.tsx` (sem `import type` nem imports só de tipos) e reprova zod ou `eval`/`new Function` em qualquer módulo alcançado, mostrando a cadeia; com build presente, confere também o bundle da interface.
Alternativas descartadas: afrouxar a política com `unsafe-eval` → proibido por D-051; `z.config({ jitless: true })` no topo da entrada da interface → resolve a sonda, mas mantém ~126 kB de zod que a interface não usa e depende da ordem de avaliação dos imports (o primeiro esquema construído antes da configuração já sonda); um arquivo próprio do esquema em `compartilhado/` → ninguém além do principal o usa.
Consequências: o bundle da interface caiu de 1.387 kB para 1.261 kB. Se um dia a interface precisar validar com zod, a entrada precisa ligar `jitless` antes de qualquer esquema e o guarda muda junto.
Custo de reverter: baixo — mover o esquema de volta, mas a violação volta junto.
Status: vigente

## D-140 — Anel de foco no foco movido pelo teclado e gravação que segura a saída até o fim
Data: 2026-11-13
Decidido por: Claude
Contexto: correção da bateria do plano 03 (grupo A, foco e visões). (1) Depois de um clique, Ctrl+Shift+E levava o foco à árvore sem anel: o Chromium só dá `:focus-visible` ao foco posto por código quando a última tecla não tinha Ctrl, Alt ou Meta, e atalho de região sempre tem (R-06.3, R-06.16, CA-06.3). (2) Visão, árvore por visão e divisória mudadas antes de fechar não voltavam ao reabrir (CA-D.3), e o projeto aberto pela tela inicial não voltava como ativo: o `before-quit` dos dados marcava "gravado" ao começar a gravação; o supervisor de terminais, sem terminal, terminava antes e pedia a saída de novo, que passava e encerrava o processo no meio da escrita (sobrava `projetos.json.tmp`).
Decisão: (1) `src/interface/foco/modalidade.ts` acompanha, na captura da janela, se a última entrada foi teclado ou ponteiro; quem move o foco de região (`focarRegiao`, e a árvore quando a leitura termina com o foco dentro) chama `focus({ focusVisible: true })` quando foi o teclado e `focus()` sem opção depois do ponteiro (a regra do navegador). (2) `src/principal/dados/descarregar-ao-sair.ts` separa "gravando" de "gravado": todo `before-quit` que chega durante a gravação continua impedido, e a saída só é pedida de novo quando a gravação termina (com falha também, já avisada pelo armazém).
Alternativas descartadas: (1) anel por classe própria em vez de `:focus-visible` → duplica a regra de estilo de todos os componentes; forçar `focusVisible: true` sempre → mostraria o anel depois de clique do mouse no seletor de visão. (2) ordem dos ouvintes de `before-quit` → frágil, depende de quem registra primeiro.
Consequências: os testes de ponta a ponta que fecham e reabrem o Mimic passam a ver no disco o que estava na memória. Os apoios `abrirComDados` e `abrirComInterface` esperam a marca `pronto` antes de devolver a janela (antes dela não há casca com o ativo para receber tecla).
Custo de reverter: baixo — dois módulos pequenos.
Nota (2026-11-13), saída: (a) a espera tem limite de 5 s; estourado, o Mimic sai assim mesmo e o log registra `dados.saida_sem_gravar` (uma escrita presa, como a pasta de dados num compartilhamento de rede caído, não segura o processo sem janela e com a trava de instância única); (b) terminada a gravação, se algum armazém ainda tem pendente (alteração chegada durante ela, como os limites da janela no `close`, que só armaria o relógio de 500 ms), grava mais uma vez dentro do mesmo limite. A saída continua pedida uma vez só.

## D-141 — Barra, árvore e campo do nome conferidos de ponta a ponta
Data: 2026-11-13
Decidido por: Claude
Contexto: correção da bateria do plano 03 (e2e do grupo B: barra de projetos, menu, árvore mínima e formulário). Cinco testes caíam; três por defeito do produto, dois por asserção mais estreita que a cláusula.
Decisão: (1) A lista da barra de projetos que muda de tamanho (janela mais baixa) rola até o ativo de novo (`ResizeObserver` em `BarraDeProjetos`), como a tarefa 14 pede ("em 800 × 500 a barra rola até o nono"); só na mudança de tamanho, a rolagem feita pela pessoa fica. (2) `arvore.listar` tira `.git` (pasta ou arquivo, sem diferenciar maiúsculas) como manda R-02.1, e `total` conta só o que a árvore mostraria. (3) `limparNome` remove todo `Bidi_Control` (ALM, LRM e RLM além dos encaixes e isolamentos que já saíam), como a D-109 diz ("marcas de direção"). (4) O campo de uma linha do Chromium troca a quebra de linha por espaço antes do `input`, e aí já não se separa a quebra (controle, sai) de um espaço digitado (fica). O campo do nome ouve o `beforeinput` nativo: quando o que entra (digitado, colado, arrastado ou do IME) tem quebra, a inserção é refeita já limpa por `document.execCommand('insertText')`, que mantém o desfazer e passa pelo `input` e por `ajustarEntrada` como sempre. (5) A dica e o menu do ícone ficam a 8 px da borda direita do ícone e cobrem 1,5 px da borda da barra; o mockup faz o mesmo (`.menu` em `left: 50px` numa barra de 54). Os e2e passam a provar "ao lado do ícone e não cortado pela lista" pelo ícone e por `toBeInViewport({ ratio: 1 })` (IntersectionObserver, que desconta o recorte da lista), e não por "começa depois da barra".
Alternativas descartadas: empurrar a dica e o menu para depois da borda da barra → foge do mockup; tratar "\n → espaço" em `ajustarEntrada` → o valor do `input` já chega com o espaço e não há como distinguir de um espaço digitado.
Consequências: `execCommand` é obsoleto no padrão, mas é o único caminho do Chromium que insere num campo mantendo o desfazer; se sumir, o campo volta a deixar um espaço no lugar da quebra.
Custo de reverter: baixo.
Status: vigente

## D-142 — C2 sem os testes: desenvolver agora, testar depois
Data: 2026-11-13
Decidido por: Eduardo ("corta os testes e segue, depois criamos os testes")
Contexto: o fechamento da fatia 02 (checkpoint C2) custaria de 40% a 50% de uma janela de sessão no caso típico, a maior parte em escrever, rodar e corrigir testes e em auditoria. O Eduardo usa a mesma conta para trabalhar e pediu para reduzir o custo. Foram apresentadas três opções (completo, enxuto e sem testes) e ele escolheu sem testes.
Decisão: no C2 ficam dispensados: testes novos para as correções, a verificação completa (`npm run verificar` e `verificar:entrega`), a tarefa 16 do plano 03 (rastreador de telas nos três tamanhos, comparação com o mockup, teste do teste, conferência do manifesto) e a asserção do teto de memória na prova de carga. O C2 entrega as correções pendentes e uma auditoria por leitura. Os testes dispensados viram dívida registrada em `CHECKPOINTS.md` (seção "Dívida de testes") e são feitos depois, num checkpoint próprio. Cada checkpoint passa a ter uma situação explícita: "Desenvolvido e validado" ou "Desenvolvido, falta testar".
Alternativas descartadas: C2 completo → custo alto de sessão; C2 enxuto (verificação completa mantida, auditoria com dois agentes) → recomendado pela sessão, não escolhido.
Consequências: a fatia 02 não é dada como fechada nem validada; o lançamento continua como pré-lançamento `alpha` e o changelog diz que não houve verificação completa. Defeitos que só aparecem com tudo junto ficam sem detecção até a dívida ser paga. O gancho de pré-commit (lint, tipos e testes unitários existentes) continua rodando, porque é do repositório e custa pouco.
Custo de reverter: baixo — basta executar o checkpoint de testes.
Status: vigente

## D-143 — C4 sem os testes, e push só de checkpoint validado
Data: 2026-11-13
Contexto: com o C2 em "Desenvolvido, falta testar", a sessão ofereceu subir a branch para `savant-digital-devs/mimic`. O Eduardo recusou ("vamos subir cada C quando tivermos validade") e pediu para seguir para o próximo checkpoint. Perguntado se o C4 (fatia 03, árvore de arquivos completa e ícones) teria testes junto, escolheu sem testes, igual ao C2.
Decisão: (a) só vai para o repositório da Savant o checkpoint que estiver "Desenvolvido e validado"; enquanto houver dívida de testes, os commits ficam só na máquina. (b) No C4 ficam dispensados os testes novos por tarefa, a verificação completa, a verificação de entrega e o rastreador de telas. Cada tarefa é implementada e revisada por leitura, e a fatia tem auditoria de entrega por leitura. O plano traz a seção "Testes" de cada tarefa, que vira dívida em `CHECKPOINTS.md`.
Alternativas descartadas: C4 com testes completos → custo de 80% a 130% de uma janela e janelas do Mimic abrindo na máquina em uso; validar o C2 antes → oferecido, não escolhido.
Consequências: o repositório da Savant fica parado em `c47deff` até a dívida do C2 ser paga; uma perda da máquina antes disso perde o C2 e o C4. A dívida de testes cresce com o C4. O gancho de pré-commit continua rodando.
Custo de reverter: baixo — executar o checkpoint de testes e dar o push.
Status: vigente

## D-144 — Observação de disco no principal, por pastas sujas
Data: 2026-11-14
Decidido por: sessão, no plano `planos/04-arvore-e-icones.md` (fatia 03), auditado por produto-arquiteto
Decisão: `@parcel/watcher` no processo principal, uma assinatura recursiva por projeto **disponível** em disco local ou removível, ignorando `.git` em qualquer nível. Cada evento vira "a pasta-mãe deste caminho mudou"; o principal junta as pastas numa janela de 150 ms contada do primeiro evento (no máximo 300 ms com eventos chegando sem parar, D-052) e emite `arvore.mudou` com até 256 pastas; acima disso, "todas". A interface relista só as que estão abertas nela. Assinar começa depois de `servico.iniciar()` e da primeira carga da interface (`did-finish-load`), para não disputar a partida (RG-3), e acompanha `servico.aoMudar` (sobe ao ficar disponível, cai ao fechar ou ficar indisponível).
Emenda: Emenda da auditoria e da execução: emenda a D-052 (assinatura recursiva por projeto em vez de uma por pasta aberta). Toda vez que a assinatura passa a ativa, o principal emite "todas". O filtro de escondidos age sobre o caminho do evento. Evento da própria raiz vira a raiz como pasta suja.
Alternativas descartadas: processo utilitário só para o observador → isola a rede, mas custa um V8 a mais (cerca de 40 MB) e a rede já sai do observador pela D-145; `fs.watch` recursivo → é a reserva da D-052, sem sinal explícito de estouro; varredura periódica em disco local → não cumpre 2 s sem gastar CPU o tempo todo; principal guardar a lista de pastas abertas de cada interface → mais um canal e mais estado para economizar só o filtro que a interface já faz.
Status: vigente

## D-145 — Pasta em rede: consulta em vez de observador
Data: 2026-11-14
Decidido por: sessão, no plano `planos/04-arvore-e-icones.md` (fatia 03), auditado por produto-arquiteto
Decisão: Projeto cuja raiz é de rede (chave UNC, ou letra que `tipoDeUnidade` dá como `rede`) não recebe assinatura nativa; a observação fica no estado `consulta` e a interface relista as pastas abertas desse projeto a cada 5 s, uma por vez, no máximo 32 por rodada (as mais rasas primeiro), cada leitura com o prazo de 2 s do principal. Sem faixa: o aviso "Pasta em rede ou removível: a atualização automática pode falhar" já sai ao abrir.
Alternativas descartadas: o `@parcel/watcher` também em rede → a assinatura numa unidade caída prende uma linha do threadpool (D-105, D-106) e o `ReadDirectoryChangesW` em SMB falha em silêncio; nenhuma atualização em rede → R-02.4 não distingue rede.
Status: vigente

## D-146 — Listagem inteira numa resposta compacta; virtualização na interface
Data: 2026-11-14
Decidido por: sessão, no plano `planos/04-arvore-e-icones.md` (fatia 03), auditado por produto-arquiteto
Decisão: `arvore.listarPasta` devolve a pasta toda, já filtrada e ordenada, como listas paralelas (`nomes`, `tipos`, `links`) até 100.000 itens; acima disso os 100.000 primeiros e `total`, e a interface mostra "e mais <n> itens" (o texto da D-113 e da D-138 (5)). A interface desenha só as linhas visíveis, com altura fixa de 24 px. Substitui o teto de 2.000 da D-113 (2), como ela previa.
Emenda: Emenda da auditoria: o teto é de 50.000 itens (não 100.000). A justificativa correta é o custo de ordenar e validar a resposta no processo principal; o preload não valida nada. A ordenação usa uma chave calculada uma vez por nome.
Alternativas descartadas: paginação com cache e versão no principal → estado por pasta no principal e corridas entre páginas de versões diferentes; um objeto por item → a validação de 20.000 objetos no preload roda na mesma linha de execução da página e arrisca a tarefa de 100 ms de CA-02.4.
Status: vigente

## D-147 — Links resolvidos com teto
Data: 2026-11-14
Decidido por: sessão, no plano `planos/04-arvore-e-icones.md` (fatia 03), auditado por produto-arquiteto
Decisão: Na listagem, até 256 links (link simbólico ou junção) são resolvidos: alvo dentro do projeto vira pasta ou arquivo com a marca de link; alvo fora vira `fora` (pasta mostra "Fora do projeto" ao abrir); alvo inexistente vira `quebrado`. Do 257º em diante o link vai como `nao-conferido`, desenhado como pasta com marca de link, e é conferido quando aberto (se for arquivo, a linha vira arquivo). O observador não segue links (D-050).
Emenda: Emenda da auditoria e da revisão: os links são resolvidos em lote de até 16, cada um com prazo de 300 ms, dentro de um orçamento que cabe no prazo de 2 s da listagem; estourou, vira `nao-conferido`. O alvo é lido com `readlink` antes: alvo em rede (UNC) ou de dispositivo vira `fora` sem tocar a rede. Link `fora` sai sempre como pasta.
Alternativas descartadas: resolver todos → um `node_modules` do pnpm tem milhares de junções, estoura o prazo de 2 s e marcaria o projeto indisponível; não resolver nenhum → R-02.10 pede a distinção dentro e fora.
Status: vigente

## D-148 — Prazo estourado em subpasta não derruba o projeto sozinho
Data: 2026-11-14
Decidido por: sessão, no plano `planos/04-arvore-e-icones.md` (fatia 03), auditado por produto-arquiteto
Decisão: Emenda a D-125 (1) e fecha o achado "Subpasta que estoura o prazo de 2 s marca o projeto inteiro como indisponível" da dívida do C2. `TEMPO_ESGOTADO` numa subpasta mostra o erro só nela ("Não foi possível ler <caminho>: tempo esgotado") e pede à sonda (D-106, processo descartável) a conferência da raiz; só a raiz indisponível marca o projeto. Na raiz, continua como hoje.
Alternativas descartadas: manter a D-125 → uma subpasta lenta (junção para disco externo dormindo) derruba o projeto; não reconferir a raiz → com a rede caída, cada pasta mostraria o próprio erro e o projeto continuaria "disponível".
Status: vigente

## D-149 — Estado da árvore só na sessão, num armazém próprio da árvore
Data: 2026-11-14
Decidido por: sessão, no plano `planos/04-arvore-e-icones.md` (fatia 03), auditado por produto-arquiteto
Decisão: Pastas abertas, listagens, seleção, item com foco e rolagem ficam por projeto em `src/interface/arvore/estado-da-arvore.ts` (fora de `loja.ts`), lidos por `useSyncExternalStore`; somem quando o projeto fecha. Fechar uma pasta descarta as listagens de baixo, mas lembra as subpastas abertas, que voltam abertas ao reabrir.
Alternativas descartadas: gravar em `projetos.json` → a spec só pede a troca de projeto (R-02.5, CA-C.4) e mudaria o formato dos dados com migração (D-049); dentro da loja → cada abertura de pasta trocaria o retrato inteiro da loja e redesenharia a casca, e `loja.ts` é disputado por outras fatias.
Status: vigente

## D-150 — Ícones copiados, com origem registrada e verificação própria no build
Data: 2026-11-14
Decidido por: sessão, no plano `planos/04-arvore-e-icones.md` (fatia 03), auditado por produto-arquiteto
Decisão: Os SVGs das duas famílias ficam em `src/interface/icones/svg/symbols/` e `.../material/`, copiados à mão uma vez de uma versão fixa (Symbols: `miguelsolorio/vscode-symbols`; Material: `material-extensions/vscode-material-icon-theme`, também publicado no npm como `material-icon-theme`), com `ORIGEM.json` (endereço, versão ou commit, licença SPDX, SHA-256 de cada arquivo) e o texto da licença ao lado. `scripts/verificar-icones.mjs`, chamado no começo do `build`, reprova: licença fora da lista do `licencas.mjs` (a mesma lista, num módulo comum), arquivo diferente do hash registrado ou sem registro, e qualquer elemento ou atributo fora de uma lista de permissão (sem `script`, `foreignObject`, `image`, `use`/`href` externo, `on*`, `style` com `url(` que não seja `#id`, DOCTYPE, entidade, instrução de processamento). Exibidos por `<img>` com o endereço do arquivo servido por `app://` (`assetsInlineLimit: 0`, D-122). Nada é baixado em tempo de execução nem no build.
Emenda: Na execução: Symbols 0.0.26 e material-icon-theme 5.40.0, as duas MIT, baixadas uma vez com autorização do Eduardo em 2026-11-14. A verificação roda dentro do build por importação direta, sem depender de guarda de execução.
Alternativas descartadas: `material-icon-theme` como dependência npm → só cobre uma família e traz milhares de arquivos ao `node_modules`; SVG desenhado à mão → a spec e a D-026 pedem as duas famílias; SVG embutido no DOM → contra R-02.8 e a D-051; endereço `data:` → contra a D-122; analisador de XML como dependência nova → a lista de permissão sobre um leitor de marcação pequeno basta para arquivos de ícone.
Status: vigente

## D-151 — Nesta fatia, clicar ou dar Enter num arquivo só seleciona
Data: 2026-11-14
Decidido por: sessão, no plano `planos/04-arvore-e-icones.md` (fatia 03), auditado por produto-arquiteto
Decisão: Abrir aba (R-02.3) é da fatia 06. Enter e clique numa pasta abrem e fecham; num arquivo, selecionam a linha (efeito visível, D-104).
Alternativas descartadas: aviso "em breve" → texto sem spec; não mostrar arquivos → contra R-02.1.
Status: substituída pela D-180 (fatia 06: o arquivo abre a aba)

## D-152 — Copiar caminho e mostrar no Explorer pelo principal
Data: 2026-11-14
Decidido por: sessão, no plano `planos/04-arvore-e-icones.md` (fatia 03), auditado por produto-arquiteto
Decisão: A interface manda `projetoId` + `pastaId` + relativo; o principal monta o caminho a partir do caminho de exibição do projeto, escreve com `clipboard.writeText` e, para o Explorer, confere o item por `lstat` (local, dentro do projeto, com o prazo de 2 s) e chama `shell.showItemInFolder`, que abre a pasta-mãe com o item marcado sem executar nada. Falha vai para a lista de avisos com "Não foi possível ler <caminho>: <motivo>" (modelo da D-113).
Alternativas descartadas: `navigator.clipboard` na interface → a permissão é negada (D-051) e a interface precisaria do caminho absoluto; abrir a própria pasta no Explorer → não marca o arquivo e não serve para arquivo.
Status: vigente

## D-153 — Falha da observação: faixa na árvore com "Atualizar"
Data: 2026-11-14
Decidido por: sessão, no plano `planos/04-arvore-e-icones.md` (fatia 03), auditado por produto-arquiteto
Decisão: Erro do observador → relista tudo uma vez e reassina; três erros em 60 s, ou assinatura que não sobe em 2 s, deixam a observação `falhou`. Enquanto falhou, a árvore daquele projeto mostra no topo a faixa "A árvore pode estar desatualizada" com o botão "Atualizar" (fundo `--faixa-aviso`), que reassina e relista tudo. A faixa não entra na pilha de avisos.
Alternativas descartadas: aviso na pilha global → a pilha só tem "Fechar" e o problema continua depois de fechado; relistar sem reassinar → a árvore ficaria certa uma vez e parada de novo.
Status: vigente

## D-154 — Nome reservado do temporário de gravação, definido agora
Data: 2026-11-14
Decidido por: sessão, no plano `planos/04-arvore-e-icones.md` (fatia 03), auditado por produto-arquiteto
Decisão: O padrão do temporário da D-048 é `.~mimic-<16 dígitos hexadecimais>.tmp`, definido em `src/compartilhado/arvore/escondidos.ts` junto com `.git`; a árvore e o observador o escondem desde já e a fatia 06 grava com ele.
Alternativas descartadas: definir só na fatia 06 → a árvore teria de mudar de novo e um temporário de outra ferramenta com nome parecido poderia sumir sem decisão.
Status: vigente

## D-155 — Marcador visível para caractere invisível (R-02.12)
Data: 2026-11-14
Decidido por: sessão, no plano `planos/04-arvore-e-icones.md` (fatia 03), auditado por produto-arquiteto
Decisão: Controle C0 e DEL aparecem pelo símbolo de controle do Unicode (U+2400 a U+2421, ␛ para ESC); os demais (C1, `Bidi_Control` como U+202E, U+2028, U+2029, U+FEFF, U+200B a U+200D) como `⟨U+202E⟩`; os dois em `--fraco`, com nome acessível "caractere U+202E". O resto do nome continua texto.
Emenda: Emenda da revisão: é marcado todo `Default_Ignorable_Code_Point`, com exceção do que faz parte de um emoji (ZWJ entre pictogramas, seletor de variação depois de emoji, tags de bandeira).
Alternativas descartadas: tirar os caracteres → o nome mostrado não seria o do disco (a D-109 vale para nome de projeto, não de arquivo); mostrar cru → a inversão de direção faz `gpj.exe` parecer outro nome.
Status: vigente

## D-156 — Largura ajustável da árvore fica para a fatia 10
Data: 2026-11-14
Decidido por: sessão, no plano `planos/04-arvore-e-icones.md` (fatia 03), auditado por produto-arquiteto
Decisão: R-02.13 (160 a 480 px) não tem critério nesta fatia e exige gravar a largura (CA-D.3, fatia 10). Até lá a árvore segue os 214 px que encolhem até 160 (R-06.5).
Alternativas descartadas: fazer agora → mexe em `layout.ts`, `AreaPrincipal.tsx` e no formato de `projetos.json` sem critério que feche aqui.
Status: vigente

## D-157 — Respostas às perguntas de regra, texto e visual da fatia 03, pela recomendação
Data: 2026-11-14
Decidido por: sessão, pela recomendação de cada pergunta; o Eduardo não estava disponível e pediu para ser avisado no fim. Pendente de confirmação dele.
Decisão: (1) "Copiar caminho relativo" usa `\`. (2) "Atualizar" é o último item do menu de cada arquivo e pasta. (3) Pasta só com o ícone de aberta e fechada, sem a seta. (4) Teto de 50.000 itens por pasta, com a linha "e mais <n> itens". (5) Pastas abertas não voltam depois de fechar e reabrir o Mimic nesta fatia.
Custo de reverter: baixo — cada item é um texto, um estilo ou uma constante.
Status: vigente; respondida pelo Eduardo em 2026-11-21 (D-249)

## D-158 — Desenvolver tudo até a v1 e rodar só os testes mínimos no fim
Data: 2026-11-14
Decidido por: Eduardo ("vamos desenvolver tudo, e depois apenas no final, vamos rodar os testes mínimos, chega de perder tempo e tokens"), depois de a dívida de testes do C2 e do C4 levar mais tempo que o desenvolvimento deles.
Decisão: do C5 em diante os checkpoints são só desenvolvidos; não se escrevem testes novos nem se roda bateria entre eles. Os testes mínimos rodam uma vez, no fim de tudo. O rastreador de telas roda uma vez só, no fim (decisão dele no mesmo dia). O rastreador do C2 e do C4 ficou interrompido: o código está sem commit em `.claude/worktrees/agent-a1c7a55c23301b79f` e o primeiro estado rodado ("arvore-pasta-aberta") falhou sem a causa investigada.
Interpretação da sessão, a confirmar: lint, tipos e os testes unitários que já existem continuam rodando no commit (o hook de pre-commit não é pulado); "testes mínimos" quer dizer uma bateria no fim, com o conteúdo a combinar quando chegar a hora.
Custo de reverter: alto — defeito que só aparece rodando (como os quatro que a bateria do C4 achou) fica escondido até o fim e se acumula entre fatias; a dívida de testes cresce com cada checkpoint.
Substitui: o ritmo de teste por tarefa da skill construir-produto, para este projeto. Mantém a D-143 (a): só sobe para a Savant o que estiver validado.
Status: vigente

## D-159 — Leitura de git da barra de status: comandos, ambiente e o que vira "git indisponível"
Data: 2026-11-14
Decidido por: sessão, no desenvolvimento do C5 (fatia 04, F-10), sobre a D-051 e a D-052
Decisão: (1) Cada leitura roda de três a quatro vezes o `git.exe`, só `rev-parse`, `symbolic-ref` e `for-each-ref` (lista fechada conferida no executor), sempre com `--no-pager --no-optional-locks -c core.fsmonitor=false -c core.hooksPath=NUL -c core.pager=`: `rev-parse --path-format=absolute --git-dir --git-common-dir` (exige git 2.31 ou mais novo; as duas pastas vêm absolutas e pelo caminho real), `symbolic-ref -q HEAD` (sem `--short`, que fica ambíguo com tag de mesmo nome), `rev-parse -q --verify HEAD`, `for-each-ref` com `%(upstream)` e `%(upstream:track,nobracket)` da branch atual, e `rev-parse --short=7 HEAD` no HEAD destacado. (2) Ambiente por lista de permissão (pastas do Windows e do usuário, onde fica o `safe.directory`, e `GIT_CONFIG_GLOBAL`, `GIT_CONFIG_SYSTEM`, `GIT_CONFIG_NOSYSTEM`, para os repositórios de teste), PATH só com a pasta do próprio `git.exe` e as do Windows, mais `GIT_OPTIONAL_LOCKS=0`, `GIT_TERMINAL_PROMPT=0` e `LC_ALL=C` (o leitor reconhece as mensagens em inglês). (3) O `git.exe` só vale em entrada do PATH com letra de unidade e fora de projeto aberto. (4) No tempo limite de 3 s o processo e os filhos são mortos por `taskkill /T /F` em caminho absoluto (o `git.exe` do PATH é um lançador). (5) "git indisponível" tem motivo de lista fechada, sem texto do git nem caminho: não respondeu em 3 s; dono duvidoso (`safe.directory`); corrompido (o git diz "não é repositório" mas há `.git` na pasta do projeto, ou um comando de leitura falha de modo inesperado); erro inesperado. (6) Rebase e merge em andamento saem da existência de `rebase-merge`, `rebase-apply` e `MERGE_HEAD`, lida em `src/principal/arquivos/`; o nome mostrado no rebase vem de `head-name`.
Alternativas descartadas: `git -C` com outra pasta de trabalho → o desenho pede a pasta do projeto, e o git troca de pasta do mesmo jeito; repassar o PATH do usuário → pode ter entrada relativa ou dentro de projeto.
Custo de reverter: baixo.
Status: vigente

## D-160 — Gerente de git: uma leitura por projeto, estado nulo no evento e consulta de 5 s
Data: 2026-11-14
Decidido por: sessão, no desenvolvimento do C5 (fatia 04, F-10)
Decisão: (1) A leitura é serializada por projeto aberto, não por repositório: o repositório só é conhecido depois de ler, e a leitura não toma trava; dois projetos no mesmo repositório leem em paralelo. (2) `git.mudou` leva `estado: null` quando o projeto deixa de ser lido (indisponível, em verificação ou fechado): a barra some em vez de mostrar branch velha. (3) A assinatura da pasta do git ignora `objects` e `logs`, e eventos de `index` e `index.lock` não pedem releitura (mudam a cada `git status` de quem trabalha no terminal). (4) A consulta de 5 s do projeto ativo vale sempre que não há assinatura viva: pasta do git em rede, falha ao assinar, três erros do observador, e também pasta sem repositório ou com o git indisponível — assim um `git init` ou a instalação do git aparecem sem reabrir o projeto. (5) A interface pede `git.estado` uma vez para cada projeto que entra na barra e depois vive do evento.
Custo de reverter: baixo.
Status: vigente

## D-161 — Textos e formato da branch na barra de status
Data: 2026-11-14
Decidido por: sessão, no desenvolvimento do C5; os textos fora da spec são provisórios, a confirmar pelo Eduardo (como na D-130)
Decisão: (1) Com qualquer das duas contagens acima de zero, as duas aparecem (`main ↑2 ↓0`, como no mockup); em dia, só o nome. (2) Explicações da dica fora do modelo de R-10.4: "em dia com o remoto, segundo o último fetch"; "sem upstream configurado ou sem remoto"; "a branch do remoto não existe mais, segundo o último fetch"; "nenhuma branch selecionada"; "a branch ainda não tem commits"; "a pasta do projeto não é um repositório git"; "o git não foi encontrado no PATH do sistema"; e os motivos do indisponível: "o git não respondeu em 3 segundos", "a pasta do repositório pertence a outro usuário (safe.directory)", "o repositório não pôde ser lido", "erro inesperado (detalhe no log)". (3) O leitor de tela ouve "Git: <nome>, <explicação>", sem as setas, no nome do item e na região `aria-live="polite"`. (4) O caminho da pasta, que a fatia 02 pôs na barra de status, continua lá, depois da branch, até o editor ocupar a barra (testes e2e existentes dependem dele).
Custo de reverter: baixo — cada item é um texto.
Status: vigente; respondida pelo Eduardo em 2026-11-21 (D-249)

## D-162 — Item da branch recebe foco: a barra de status entra no ciclo do F6
Data: 2026-11-14
Decidido por: sessão, no desenvolvimento do C5
Decisão: o item da branch é um alvo de foco (`tabindex="0"`, `data-foco="branch"`), sem ação e sem aparência de clicável, para a dica abrir com o teclado (R-10.4). Com isso a barra de status, que não tinha nada focável, passa a ser uma parada do F6 e do Shift+F6 quando há projeto ativo e o git já foi lido (R-06.15). A dica ganhou o lado "acima", alinhada à esquerda da âncora e com quebra de linha, para não sair da janela no pé dela.
Alternativas descartadas: dica só com o mouse → descumpre R-10.4 ("ao passar o mouse ou focar").
Custo de reverter: baixo.
Status: vigente

## D-163 — Copiar e colar do terminal passam pelo principal
Data: 2026-11-14
Decidido por: sessão, no desenvolvimento do C6 (fatia 05, F-05), sobre a D-051 e a D-152
Decisão: a interface não usa `navigator.clipboard` (toda permissão é negada, D-051). Dois canais novos: `areaDeTransferencia.ler` e `areaDeTransferencia.escrever`, sobre o `Sistema`, com teto de 1.000.000 de caracteres (acima disso, recusa, sem o conteúdo no log). Ctrl+V, Ctrl+Shift+V e o botão direito leem pelo canal; a colagem nativa que ainda chegar ao xterm (Shift+Insert) é interceptada e passa pelas mesmas regras. No artefato de teste a área de transferência é a memória do Sistema de teste: o que foi copiado é o que a colagem lê, e a do Windows não é tocada.
Alternativas descartadas: liberar a permissão de área de transferência só para a janela → abre exceção na regra "toda permissão negada"; pedir ao principal que execute o comando de colar na janela → a regra de limpeza e a confirmação ficariam atrás de um evento do navegador, mais difícil de testar.
Consequências: uma interface comprometida poderia ler a área de transferência; ela já pode escrever nos terminais, então não ganha poder novo.
Custo de reverter: baixo.
Status: vigente

## D-164 — Links do terminal: tudo vai ao principal, que abre ou bloqueia com o aviso
Data: 2026-11-14
Decidido por: sessão, no desenvolvimento do C6 (fatia 05), sobre a D-051
Decisão: (1) Canal `links.abrir`: o principal lê o esquema; `http` e `https` vão ao ponto único (`Sistema.abrirLink`); qualquer outro esquema, e o `http` que o ponto único recusa (credencial no endereço, longo demais), vira o aviso "Link bloqueado: <esquema>" (nível aviso, some em 8 s), publicado pelo principal, e a resposta diz `aberto: false`. O aviso mostra só o esquema (letras, dígitos, `+`, `.`, `-`; sem esquema legível, "desconhecido"), nunca o endereço. (2) Link embutido por sequência de escape com outro esquema continua clicável, justamente para chegar ao principal e ser bloqueado com o aviso. (3) Endereço escrito na saída é achado por um provedor próprio (só `http` e `https`, juntando a linha que quebrou na largura), sem dependência nova. (4) O link só abre com Ctrl+clique (sem Alt). (5) A dica do link fica junto do ponteiro e mostra o destino real, sem caracteres invisíveis nem de direção, cortado em 300 caracteres, e "Ctrl+clique para abrir".
Alternativas descartadas: `@xterm/addon-web-links` → dependência nova; bloquear o esquema na interface → dois lugares decidindo o que abre.
Custo de reverter: baixo.
Status: vigente

## D-165 — Teclas do terminal: Shift+Enter manda LF; lista de captura num lugar só
Data: 2026-11-14
Decidido por: sessão, no desenvolvimento do C6 (fatia 05); a escolha do byte fica a confirmar pelo Eduardo no uso com o Claude Code (CA-05.11)
Decisão: (1) Shift+Enter envia `\n` (LF) ao programa, no lugar do `\r` do Enter: é "nova linha" ao pé da letra, e o Claude Code trata LF como quebra sem enviar. (2) A lista de R-05.14 fica em `teclas-do-mimic.ts` (`acaoDaTecla`): copiar e colar são executados pela sessão do terminal (que conhece a seleção); os demais atalhos sobem para o registro da janela. Ctrl+Shift+C sem seleção não faz nada e não vai ao programa. (3) Ctrl+Shift+W, Ctrl+PageUp e Ctrl+PageDown valem com o foco no terminal ou nas abas dele; Ctrl+Shift+' é global. (4) Ctrl+vírgula e Ctrl+Shift+K já são capturados no terminal, embora as ações sejam das fatias 07 e 11: até lá a tecla não faz nada, em vez de ir ao programa.
Alternativas descartadas: `ESC` + `\r` (o que Alt+Enter manda) → o PowerShell não o entende como quebra; deixar o xterm mandar `\r` → Shift+Enter enviaria a mensagem no Claude Code.
Pendência anotada: os atalhos de Ctrl+' usam `KeyboardEvent.code` `Quote` (desde a fatia 02); num teclado ABNT2 a tecla à esquerda do 1 é `Backquote`. Não foi alterado aqui; precisa da conferência do Eduardo no teclado dele (R-06.7).
Custo de reverter: baixo.
Status: vigente, a confirmar pelo Eduardo

## D-166 — Textos do terminal que a spec não fixa
Data: 2026-11-14
Decidido por: sessão, no desenvolvimento do C6; provisórios, a confirmar pelo Eduardo (como na D-130 e na D-161)
Decisão: nome da lista de abas "Terminais"; botão "+" com a dica "Novo terminal" e o atalho; "Fechar <nome>" (só na marca de fechar); marcas da aba, lidas junto do nome: "em execução", "encerrado", "iniciando"; botões do diálogo de R-05.10: "Encerrar" e "Cancelar"; código de saída na linha do encerrado: "Código de saída: N"; confirmação da colagem: título "Colar várias linhas no terminal?", explicação "O programa pode executar cada linha assim que ela chegar.", rótulo "Texto a colar", botões "Colar" e "Cancelar"; dica do link "Ctrl+clique para abrir"; avisos de falha "Não foi possível criar o terminal: <motivo>", "Não foi possível copiar: <motivo>", "Não foi possível colar: <motivo>", "Não foi possível abrir o link: <motivo>". O `<motivo>` da falha ao iniciar o shell sai da lista da spec: shell não encontrado → "arquivo não encontrado"; pasta do projeto indisponível → "unidade indisponível"; não iniciou em 30 s → "tempo esgotado"; o resto → "erro inesperado (detalhe no log)".
Custo de reverter: baixo — cada item é um texto.
Status: vigente; respondida pelo Eduardo em 2026-11-21 (D-249)

## D-167 — Abas de terminal são dado do principal; reiniciar troca o terminal no mesmo lugar
Data: 2026-11-14
Decidido por: sessão, no desenvolvimento do C6 (fatia 05), sobre a D-055
Decisão: (1) O supervisor é dono das abas: número de "pwsh N" (menor livre no projeto), ordem, fechamento e motivo da falha. `terminais.listar` é por projeto e `terminais.mudou` leva a lista inteira do projeto, na ordem; a interface guarda só a aba ativa e o título do programa. (2) `terminais.criar` recebe só o projeto e responde com a aba já em "iniciando"; o início do shell, ou a falha, chega pelo evento. (3) `terminais.fechar` tira a aba na hora e encerra o shell e a árvore em segundo plano. (4) "Reiniciar" e "Tentar de novo" (`terminais.reiniciar`) criam um terminal novo, com id novo, na mesma posição e com o mesmo número; a tela começa limpa (a saída do terminal anterior sai junto com ele). (5) Queda do processo de terminais: quem estava vivo vira "encerrado" com a linha da queda; quem ainda iniciava vira "falha ao iniciar". (6) Todo terminal criado pelos canais é observado para "em execução" (D-047), que alimenta a aba, o diálogo de fechar e o triângulo do ícone do projeto que não é o ativo (R-01.9). (7) O título do programa entra na aba limpo (sem controles nem caracteres de direção) e cortado em 32 caracteres. O título com que o console do Windows nasce, e ao qual volta quando o programa termina (o caminho do `pwsh.exe` ou do `powershell.exe`, com ou sem "Administrador: "), não conta como título do programa: a aba fica em "pwsh N". (8) Projeto que sai da barra perde as abas. (9) `teste.criarTerminal` passa a criar no projeto ativo (sem projeto, no provisório, na pasta de dados).
Alternativas descartadas: reaproveitar o id ao reiniciar → respostas atrasadas do shell antigo chegariam ao novo; a interface numerar as abas → duas janelas ou uma recarga divergiriam.
Limite conhecido: recarregar a interface devolve a saída só dos terminais vivos (o buffer de 2 MiB do processo de terminais, D-072); o encerrado volta com a linha e sem a saída. A recarga é de R-06.11, de outra fatia.
Custo de reverter: médio.
Status: vigente

## D-168 — Barra de abas do terminal: região própria e fechar fora da leitura de tela
Data: 2026-11-14
Decidido por: sessão, no desenvolvimento do C6 (fatia 05)
Decisão: (1) "abas do terminal" é uma região (`abas-do-terminal`), antes de "terminal" no F6, como na lista da spec; para a memória de foco as duas são o lado do terminal. Sem terminal, a região não existe e o foco do lado vai ao botão "Novo terminal (Ctrl+Shift+')". (2) Lista de abas com foco móvel: setas, Home e End escolhem a aba e ficam na barra; clique, Enter e Espaço levam o foco ao terminal; Delete fecha. (3) A marca de fechar fica fora da árvore de acessibilidade e da tabulação (uma lista de abas só tem abas); pelo teclado, fechar é Delete ou Ctrl+Shift+W. Ela não tem dica própria, porque a lista rola na horizontal e cortaria a dica. (4) O nome falado da aba é o nome completo mais as marcas em texto. (5) Fechar com o foco no lado do terminal leva o foco ao terminal que ficou ativo; sem nenhum, ao botão do estado vazio. (6) A dica ganhou o lado "abaixo-fim" (alinhada à direita da âncora), para o "+" no fim da barra.
Custo de reverter: baixo.
Status: vigente

## D-169 — Colagem: o que é removido e quando pede confirmação
Data: 2026-11-14
Decidido por: sessão, no desenvolvimento do C6 (fatia 05, R-05.6)
Decisão: (1) O texto colado perde os controles C0 (inclusive ESC, o que desarma um marcador de fim de colagem embutido), DEL e C1; ficam tabulação e quebra de linha, e `\r\n` e `\r` viram uma quebra. (2) Pede confirmação quando o texto limpo tem qualquer quebra de linha (inclusive uma só, no fim) e o programa não ligou a colagem delimitada; o diálogo mostra até 20.000 caracteres do texto, com foco inicial em "Cancelar". Com a colagem delimitada ligada, cola direto, e quem envolve o texto nos marcadores é o xterm. (3) Botão direito cola, ou copia e limpa a seleção se houver; com o programa capturando o mouse o clique é dele, salvo com Shift. (4) Terminal que não está vivo não recebe colagem nem digitação.
Custo de reverter: baixo.
Status: vigente

## D-170 — Terminal com a fonte embutida e rolagem de 10 mil linhas
Data: 2026-11-14
Decidido por: sessão, no desenvolvimento do C6 (fatia 05, R-05.13, R-06.6)
Decisão: o xterm passa a usar `--fonte-codigo` (JetBrains Mono embutida) em `--tamanho-codigo`, no lugar da Cascadia Mono da fundação, e só abre depois de a fonte carregar (ele mede a célula ao abrir), com teto de 3 s. Rolagem de 10.000 linhas. O cursor leva a cor do projeto dono do terminal e fica vazado sem o foco. A área de transferência por sequência de escape e a resposta à consulta de título continuam desligadas porque o xterm não as faz sem ser configurado para isso; a campainha e a saída bruta têm ponto de escuta na sessão (D-055), sem ninguém ouvindo ainda.
Consequências: a prova de carga da fundação (D-101) foi medida com 2.000 linhas de rolagem e outra fonte; o teto de memória precisa ser medido de novo na bateria do fim.
Custo de reverter: baixo.
Status: vigente

## D-171 — Fim de linha por linha: decidido na gravação, a partir do que está em disco
Data: 2026-11-14
Decidido por: sessão, no desenvolvimento do C7 parte A (fatia 06, R-03.6), sobre a D-048 e no lugar da prova descartável prevista no índice (D-158: sem prova à parte)
Decisão: (1) O editor trabalha com o texto de quebras normalizadas (`\n`); o principal manda o texto assim e, para a barra de status, o fim dominante e se o arquivo é misto. Nenhum estado por linha atravessa o IPC nem é mantido no CodeMirror. (2) Na gravação, o disco acabou de ser conferido contra a base da aba (hash igual), então o conteúdo dele é a base: ele é dividido em linhas com o fim de cada uma, as linhas do texto novo são alinhadas a elas e cada linha que já existia mantém o fim que tinha; linha nova usa o dominante; arquivo sem quebra usa LF. A quebra final e os espaços saem exatamente como estão no texto novo. (3) Arquivo de um fim só (o caso comum) não alinha nada: toda quebra é esse fim. No misto, linhas iguais no começo e no fim casam direto e o miolo é alinhado pela maior subsequência comum (Myers), até 1.000 linhas diferentes; dentro de um trecho trocado as linhas casam em ordem (a linha editada continua a mesma linha e mantém o fim). (4) `\r` sozinho também é quebra, como no CodeMirror; o contrato tem `LF`, `CRLF` e `CR`. Dominante é o mais frequente; no empate, o da primeira quebra. (5) As funções puras ficam em `src/principal/editor/fins-de-linha.ts` (`dividirEmLinhas`, `recompor`, `alinharLinhas`, `finsDoTextoNovo`).
Alternativas descartadas: guardar o fim de cada linha num campo de estado do CodeMirror, mapeado a cada transação e ao desfazer → mais superfície na interface e um vetor por linha indo e voltando no IPC, para o mesmo resultado nos arquivos de um fim só.
Limite conhecido: em arquivo misto com linhas idênticas vizinhas (linhas em branco, por exemplo), a linha inserida entre elas pode herdar o fim da vizinha igual; acima de 1.000 linhas diferentes no miolo de um arquivo misto, o miolo casa só em ordem. Nos dois casos nenhum conteúdo muda, só qual das quebras fica em linhas editadas ou ambíguas.
Custo de reverter: médio — trocar pelo estado por linha no editor muda o contrato de `editor.abrir` e `editor.salvar`.
Status: vigente

## D-172 — Abrir e gravar arquivo do editor: identidade, base do disco, limites e falhas
Data: 2026-11-14
Decidido por: sessão, no desenvolvimento do C7 parte A (fatia 06, R-03.1, R-03.5, R-03.6, R-03.10), sobre a D-048 e a D-050
Decisão: (1) A interface manda `projetoId` + `pastaId` + relativo. `editor.abrir` devolve o relativo do arquivo real (links seguidos, caixa do disco) e a `chave` (esse relativo sem diferença de caixa): a mesma chave é a mesma aba, e a aba passa a usar o relativo real. Nenhum caminho absoluto vai nem volta. (2) A base da aba é `{ tamanho, modificadoEm, hash }` (SHA-256 do conteúdo lido ou gravado); quem decide o conflito é o hash, então mudança só de data não é conflito. Disco diferente da base → `CONFLITO_DISCO`, sem gravar; arquivo que sumiu → `NAO_ENCONTRADO` (recriar é da fatia 07). (3) Abertura, na ordem da spec: acima de 50 MiB não lê nada (`grande-demais`); marca de UTF-16 ou UTF-32 → somente leitura, com o texto decodificado só para leitura; byte nulo nos primeiros 8.192 bytes → `nao-exibivel`; byte inválido em UTF-8 → somente leitura, com U+FFFD no lugar do que não decodifica; acima de 5 MiB → somente leitura; linha acima de 1 MiB, em bytes e sem contar a quebra → somente leitura. (4) Abrir tem prazo de 10 s (lê até 50 MiB; a leitura é em pedaços e para no estouro); gravar não tem prazo, porque uma escrita abandonada poderia terminar depois sem a aba saber. (5) `editor.salvar` aceita até 16 MiB de texto e recusa (`ENTRADA_INVALIDA`) gravar por cima de arquivo que em disco não é texto UTF-8 editável. (6) Gravação: temporário reservado (D-154) na pasta do arquivo real, criação exclusiva, descarga em disco, reconferência de tamanho e data e renomeação por cima; o temporário é apagado em toda saída sem substituição. Uma gravação por vez por arquivo, em fila no principal. (7) Bloqueio passageiro: tentativas em 0, 400 e 900 ms. É passageiro `EBUSY` em qualquer etapa e `EPERM`/`EACCES` só na renomeação; persistindo, se o arquivo abre para escrita (ou a abertura acusa uso) o motivo é "arquivo em uso por outro programa", senão "acesso negado". (8) Atributo "somente leitura" do Windows é conferido antes: `ACESSO_NEGADO`, sem tocar no atributo. (9) Os canais do editor não publicam aviso: a interface monta "Não foi possível abrir <arquivo>: <motivo>" e a faixa de falha ao salvar com o código que volta.
Limites conhecidos, a levar ao Eduardo: a substituição por renomeação não preserva os atributos "oculto" e "sistema" nem permissões explícitas do arquivo (o Node não oferece a troca que os preserva; exigiria módulo nativo), além do que a D-048 já declara (hardlink e fluxos alternativos); a limpeza de temporários órfãos ao abrir o projeto (D-048) não foi feita aqui e fica para a fatia 08, junto da recuperação; texto com meio par substituto solto é gravado com U+FFFD no lugar dele.
Custo de reverter: médio.
Status: vigente, com os limites a confirmar pelo Eduardo

## D-173 — A gravação do próprio Mimic é marcada pela versão conhecida de cada arquivo aberto
Data: 2026-11-14
Decidido por: sessão, no desenvolvimento do C7 parte A (fatia 06, CA-03.8), sobre a D-048 ("evento do observador cujo conteúdo bate com a base é ignorado")
Decisão: o serviço do editor, no principal, guarda por arquivo aberto (projeto + chave) a última versão que o Mimic leu ou gravou, e a atualiza antes de responder à gravação. O observador da fatia 07 pergunta duas coisas a ele antes de acusar alteração externa: `gravando` (há gravação do Mimic em andamento: espera) e `versaoConhecida` (disco igual a ela: ignora). Assim o evento da própria gravação nunca chega antes da base nova. `editor.abrir` só registra a versão se o arquivo ainda não estava aberto (o segundo abrir do mesmo arquivo só ativa a aba e não troca a base dela); `editor.fechar` tira o arquivo da lista; projeto que sai da barra tira todos os dele. O temporário de gravação já é escondido da árvore e do observador (D-154).
Alternativas descartadas: ignorar eventos por uma janela de tempo depois de gravar → esconderia uma alteração externa feita logo em seguida.
Pendência: depois de recarregar a interface (R-06.11) a lista fica com as versões das abas antigas; a fatia que fizer a recarga decide se zera a lista ou a reaproveita.
Custo de reverter: baixo.
Status: vigente

## D-174 — Tamanho da fonte nas configurações do Mimic, por `configuracoes.ler` e `configuracoes.guardar`
Data: 2026-11-14
Decidido por: sessão, no desenvolvimento do C7 parte A (fatia 06, R-03.4, D-068)
Decisão: o tamanho da fonte do editor e do terminal fica em `configuracoes.json` (`tamanhoFonte`), agora de 10 a 24 com padrão 13, como a spec (o esquema da fundação tinha 8 a 40 e padrão 14). Dois canais: `configuracoes.ler` e `configuracoes.guardar`, este com campos opcionais e respondendo as configurações em vigor; a fatia 07 acrescenta neles as demais configurações de R-08.5 e, se precisar, o evento de mudança. A interface aplica o tamanho (token `--tamanho-codigo` e o terminal) e grava a cada mudança; a falha de gravação usa o aviso de dados do Mimic que já existe.
Consequência: quem já tem `configuracoes.json` com o padrão antigo (14) continua em 14 até Ctrl+0; não há migração, porque só existe cópia de desenvolvimento.
Custo de reverter: baixo.
Status: vigente

## D-175 — Editor: um CodeMirror para a área e um `EditorState` por aba, guardado no armazém
Data: 2026-11-14
Decidido por: sessão, no desenvolvimento do C7 parte B (fatia 06, R-03.1, R-03.3, R-03.6, R-03.7)
Decisão: a área do editor tem um só `EditorView`; cada aba de texto tem o próprio `EditorState` (texto, cursor, histórico de desfazer e a busca da aba), guardado em `src/interface/editor/estado-do-editor.ts` junto com as abas de cada projeto, a aba ativa, a base do disco e a rolagem. Trocar de aba ou de projeto troca o estado do mesmo editor (`setState`) e devolve a rolagem guardada, então desfazer sobrevive à troca (CA-03.17). A aba está suja quando o documento é diferente do último lido ou gravado (`Text.eq`), o que faz desfazer até o texto salvo limpar a marca. Uma gravação por vez por aba: Ctrl+S durante uma gravação espera e grava de novo o texto daquele momento, com a base que a anterior deixou; o marcador só some se o documento enviado ainda é o atual (CA-03.10). `CONFLITO_DISCO` liga `conflito` na aba (faixa simples "Este arquivo mudou no disco", sem ações); as ações de R-03.8 são da fatia 07 e entram nesse campo.
Alternativas descartadas: um `EditorView` por aba → memória e DOM por aba, sem ganho; marcar suja a cada edição e limpar só ao salvar → desfazer até o salvo continuaria marcando.
Custo de reverter: médio.
Status: vigente

## D-176 — Estilos do CodeMirror dentro da política de conteúdo, sem afrouxá-la
Data: 2026-11-14
Decidido por: sessão, no desenvolvimento do C7 parte B (fatia 06; D-051, D-122)
Decisão: a política continua `style-src 'self' 'nonce-…'`. O CodeMirror monta as regras dele por folha de estilo construída (`adoptedStyleSheets`, CSSOM, que a política não barra); para o caminho de reserva, cada estado leva `EditorView.cspNonce` com o nonce da carga (`lerNonce`), além do nonce que `aplicarNonceNosEstilos` já dá a todo `<style>`. O tema e o realce só usam `var(--token)`; nenhuma extensão usada põe atributo `style` (as posições que a interface calcula vão pelo CSSOM, como no resto do projeto). O teste meta que procura `eval` e `new Function` no bundle passa com o CodeMirror.
Pendência: não foi conferido com a janela aberta (D-158); a bateria do fim precisa conferir que o console não registra violação de `style-src` ao abrir um arquivo.
Custo de reverter: baixo.
Status: vigente

## D-177 — Localizar: barra do Mimic, estado por aba e procura literal própria
Data: 2026-11-14
Decidido por: sessão, no desenvolvimento do C7 parte B (fatia 06, F-04)
Decisão: a barra é um componente do Mimic (`BarraDeLocalizar.tsx`); o estado da busca (aberta, consulta, diferenciar maiúsculas, ocorrência atual, total e posição) é um campo do `EditorState` de cada aba (`localizar.ts`), então a barra é por aba (R-04.1). A procura é própria, linha a linha, e não o cursor de busca de `@codemirror/search`: ele normaliza o texto antes de comparar (decompõe letra acentuada) e a spec pede busca literal em que acento diferencia (R-04.5). A contagem para em 1000 ("999+"). Digitar no campo escolhe a ocorrência seguinte ao cursor e a traz à vista sem mover a seleção (CA-04.2); Enter, F3 e os botões movem a seleção para a ocorrência; Esc fecha e deixa o cursor nela. A ocorrência atual usa `--selecao-texto` com contorno `--texto`; as demais, contorno `--borda-controle`.
Consequência: `@codemirror/search` ficou sem uso no bundle (segue instalado); o comando de ir para linha também é uma barra própria, no mesmo desenho.
Custo de reverter: baixo.
Status: vigente

## D-178 — Textos e escolhas pequenas do editor que a spec não fixa
Data: 2026-11-14
Decidido por: sessão, no desenvolvimento do C7 parte B (fatia 06); provisórios, a confirmar pelo Eduardo
Decisão: (1) nomes para leitor de tela: "Abas do editor", "Ações da aba", "Ações do editor", "Editor de <arquivo>", "Localizar", "Ir para a linha"; (2) marcas da aba no nome falado: "falha ao salvar" e "mudou no disco"; selo do ícone do projeto: "arquivo com falha ao salvar ou alterado no disco"; anúncio de salvo: "<arquivo> salvo"; (3) diálogo de fechar aba suja: "Salvar as alterações em <arquivo> antes de fechar?", com o foco inicial em "Salvar"; (4) menu do editor: "Recortar", "Copiar", "Colar", "Selecionar tudo"; (5) barra de status: "Espaços: N" e "Tabulação"; linguagens "TypeScript", "TypeScript JSX", "JavaScript", "JavaScript JSX", "JSON", "HTML", "CSS", "Markdown", "SQL", "YAML", "Python", "Shell", "PowerShell"; arquivo só com `\r` mostra "CR"; aba de codificação não suportada não mostra item de codificação (a faixa já diz); (6) aba de nome repetido: a pasta do arquivo como sufixo em tom esmaecido, o caminho inteiro da pasta se os nomes das pastas também empatam, e "." para a pasta do projeto; (7) a dica da aba mostra o caminho relativo ao projeto (a interface não tem o absoluto, D-050) e o atalho Ctrl+W; (8) tabulação desenhada com 4 colunas em arquivo indentado por tabulação; `.scss` é realçado como CSS; (9) dicas dos botões de localizar: Enter, Shift+Enter, Esc e Alt+C; a alternância mostra "Aa"; (10) Ctrl+= vale também com Shift e no teclado numérico.
Custo de reverter: baixo.
Status: vigente; respondida pelo Eduardo em 2026-11-21 (D-249)

## D-179 — Atalhos do editor no registro da janela e teclas do CodeMirror que ficam de fora
Data: 2026-11-14
Decidido por: sessão, no desenvolvimento do C7 parte B (fatia 06, R-06.7, R-06.8, R-05.14, D-121)
Decisão: Ctrl+S, Ctrl+W, Ctrl+Tab, Ctrl+Shift+Tab, Ctrl+F, Ctrl+G, Ctrl+=, Ctrl+- e Ctrl+0 são registrados como globais (`AreaDoEditor`), com guarda: não agem com o foco no lado do terminal, e os que mexem na tela (fechar, trocar de aba, localizar, ir para linha) só com o editor visível. No xterm essas teclas já são consumidas pelo programa antes do registro (R-05.14). F3 e Shift+F3 valem na região do editor. Do teclado padrão do CodeMirror saem Ctrl+Shift+K (é o painel de contexto, R-06.8) e Ctrl+Alt+\ (AltGr chega como Ctrl+Alt); o resto fica (Ctrl+/, Ctrl+Z, Ctrl+Y, Alt+setas). Tab sem seleção insere a indentação do arquivo no cursor e com seleção recua as linhas (CA-03.16). A seleção de texto é a nativa do navegador (sem a camada de seleção do CodeMirror), para a linha do cursor opaca (`--linha-atual`) não a esconder. Recortar, copiar e colar do menu de contexto usam a área de transferência do principal, como o terminal (D-163).
Custo de reverter: baixo.
Status: vigente

## D-180 — Abrir pela árvore, revelar a aba ativa, aviso com ação e barra de status por níveis
Data: 2026-11-14
Decidido por: sessão, no desenvolvimento do C7 parte B (fatia 06, R-02.3, R-02.6, R-03.5, R-03.7, R-03.13)
Decisão: (1) substitui a D-151: clique simples e Enter num arquivo abrem a aba (ou ativam a que existe), mudam a visão Terminal para Editor e levam o foco ao editor (`editor/abrir-arquivo.ts`, o caminho único para as próximas fatias); (2) ativar uma aba revela o arquivo na árvore (abre as pastas-mãe, seleciona e rola, sem mover o foco) só na troca de aba dentro do projeto: ao trocar de projeto a árvore volta como estava (R-02.5), e com a árvore escondida o pedido se perde; (3) a loja aceita uma ação num aviso criado na interface (`avisarErro(texto, acao)`), usada por "Arquivo grande demais para abrir" com "Mostrar no Explorer"; (4) a barra de status mede os itens e tira os da direita um a um, na ordem da spec (`data-nivel` de 0 a 5); só no nível 5 a branch encolhe, até 12 caracteres; o caminho da pasta saiu da barra; (5) o ícone do projeto mostra a exclamação quando uma aba dele está com falha ao salvar ou em conflito; (6) a região "abas do editor" entra no F6 antes de "editor" e só existe com aba aberta.
Pendências desta fatia: a direita da barra de status na visão Terminal (terminal ativo e estado), o nome do arquivo ativo na barra de título e no título da janela (R-06.4, R-06.12) e as marcas do seletor de visão (R-06.14) não foram feitos aqui.
Custo de reverter: baixo.
Status: vigente

## D-181 — Alteração externa: vigia dos arquivos abertos sobre a observação da árvore, sem conteúdo no evento
Data: 2026-11-15
Decidido por: sessão, no desenvolvimento do C8 (fatia 07, R-03.8, R-03.9), sobre a D-052, a D-056, a D-057 e a D-173
Decisão: (1) o principal não abre assinatura nova: o gerente da observação da árvore passa a publicar também os caminhos dos eventos de cada projeto (`aoEventosDeDisco`), e o vigia (`src/principal/editor/vigia-dos-abertos.ts`) confere só os arquivos que têm aba e foram tocados (o próprio arquivo ou uma pasta acima dele). Projeto sem observação ativa (rede, observação que falhou) é conferido por consulta a cada 1,5 s. (2) A conferência junta os eventos por 100 ms, espera a gravação do Mimic terminar (`gravando`), compara tamanho e data com a versão conhecida (igual: nem lê) e só então o hash; mudança só de data não gera nada. (3) A exclusão só é avisada depois de uma segunda conferência, 300 ms mais tarde. (4) O evento `editor.mudouNoDisco` leva só projeto, chave do arquivo e o estado (`alterado`, `apagado`, `presente`), nunca conteúdo; a mesma alteração não é avisada duas vezes. (5) Para recarregar, a interface chama `editor.recarregar`, que reaplica as regras de R-03.5 e troca a versão conhecida pelo que leu.
Limites: arquivo aberto dentro de `.git` não é observado (a assinatura da árvore ignora a pasta); aba de arquivo binário não é acompanhada (não está na lista de abertos); conteúdo trocado com o mesmo tamanho e a mesma data de modificação passa pelo atalho e só é percebido na gravação (que confere o hash).
Custo de reverter: baixo.
Status: vigente

## D-182 — Recarga no histórico de desfazer e a marca "desfez uma alteração externa"
Data: 2026-11-15
Decidido por: sessão, no desenvolvimento do C8 (fatia 07, R-03.8, CA-03.5, CA-03.6, CA-08.4)
Decisão: (1) recarregar troca o texto inteiro numa transação isolada do histórico (`montarRecarga`), com o cursor na mesma linha e coluna ou no fim; na aba que está na tela a primeira linha visível é devolvida depois da troca, e na aba fora da tela fica guardado o número dela. (2) A aba guarda o texto de antes da última recarga: quando o texto volta a ser esse (Ctrl+Z) e difere do disco, a aba fica "desfez uma alteração externa" (suja, sem salvamento automático, com a faixa), até Ctrl+S ou até refazer. Vale para a recarga automática e para "Recarregar do disco". (3) Se a pessoa digita enquanto a recarga automática lê o disco, nada é trocado e a aba entra em conflito. (4) Ctrl+S em conflito abre o diálogo da spec ("Sobrescrever" e "Cancelar", foco inicial em "Cancelar") em qualquer momento do conflito, não só depois de "Manter minha versão" (CA-03.6). (5) Recarga que muda a aba entre editável e somente leitura refaz o estado do editor e perde o histórico de desfazer dessa aba; arquivo que na recarga virou binário ou passou de 50 MiB vira aba sem editor.
Custo de reverter: baixo.
Status: vigente

## D-183 — Arquivo apagado: recriar pelo modo `recriar` de `editor.salvar`, com uma quebra de linha só
Data: 2026-11-15
Decidido por: sessão, no desenvolvimento do C8 (fatia 07, R-03.9, D-057)
Decisão: `editor.salvar` ganha `modo` (`conferir`, `sobrescrever`, `recriar`). Só `recriar` cria arquivo: resolve cada pasta-mãe que existe e confere que está dentro do projeto antes de criar as que faltam, e cria o arquivo de forma exclusiva (se ele voltou nesse meio-tempo, confere a base como uma gravação comum, sem sobrescrever). O arquivo recriado usa a marca de UTF-8 e a quebra de linha dominante que a aba tinha: arquivo de quebras mistas volta com uma quebra só, porque o disco não tem mais a de cada linha. O botão "Salvar para recriar" da faixa recria sem perguntar (o rótulo já diz); Ctrl+S pergunta "Este arquivo foi apagado no disco. Recriar?". `sobrescrever` grava sem conferir a base e mantém o fim de cada linha do que está em disco.
Custo de reverter: baixo.
Status: vigente

## D-184 — Salvamento automático: 1,5 s, gatilhos na interface e o que fica para a fatia 08
Data: 2026-11-15
Decidido por: sessão, no desenvolvimento do C8 (fatia 07, F-08, D-020, D-058)
Decisão: (1) o atraso é de 1,5 s depois da última edição, com relógio injetável (`src/interface/editor/salvamento-automatico.ts`). (2) Gatilhos imediatos: o corpo do editor perde o foco para outro elemento da janela, a aba deixa de ser a ativa, o projeto deixa de ser o ativo (todas as sujas dele), a janela perde o foco (todas as sujas de todos os projetos) e fechar aba ou projeto (grava antes, em silêncio). (3) Depois de uma falha, só nova edição, Ctrl+S ou "Tentar de novo" tentam de novo; os gatilhos imediatos não insistem. (4) Enquanto as configurações não foram lidas, o salvamento automático fica desligado; ligar grava na hora o que pode. (5) "Fechar projeto" com aba que continua suja (automático desligado, falha, conflito, apagada) não fecha e mostra um aviso de erro; nada é descartado em silêncio. (6) O formato do `configuracoes.json` passa a 2: a migração liga o salvamento automático (o `false` do formato 1 era o padrão antigo, sem tela para escolher) e troca `icones` (booleano) pelo mapa de tipo para família.
Pendências para a fatia 08 (F-14): o aviso único de fechamento com a lista de arquivos e "Salvar tudo e fechar"; esperar a gravação terminar ao fechar o Mimic (hoje o pedido sai no fechamento da janela, sem garantia); "Remover da lista" de projeto indisponível com aba suja ainda descarta o texto.
Custo de reverter: baixo.
Status: vigente

## D-185 — Configurações do Mimic: aba especial por projeto, painel sem projeto e "Sobre"
Data: 2026-11-15
Decidido por: sessão, no desenvolvimento do C8 (fatia 07, R-07.1, R-08.5)
Decisão: (1) Ctrl+vírgula e o botão do pé da barra abrem a aba "Configurações" nas abas do editor do projeto ativo (uma por projeto, sem arquivo, com a engrenagem; a visão Terminal muda para Editor). Sem projeto ativo, o mesmo painel ocupa o lugar da tela inicial, com "Fechar". (2) O tamanho da fonte é um campo numérico de 10 a 24 que vale ao digitar um valor válido. (3) "Sobre" mostra a versão (`app.versao`), o botão "Abrir pasta de logs" (canal novo `app.abrirPastaDeLogs`: o principal abre a pasta no Explorer e a interface não recebe o caminho) e as licenças dos ícones Symbols e Material e das fontes Sora e JetBrains Mono, lidas dos arquivos de licença do repositório. (4) A falha ao gravar as configurações usa o aviso de dados do Mimic que o principal já publica.
Pendências: a lista das licenças das dependências de npm que entram no artefato não é gerada (precisa de um passo de build); com o projeto ativo indisponível a aba abre mas a área do editor está escondida; a seção "ClickUp" é da fatia 11.
Custo de reverter: baixo.
Status: vigente, com as pendências a confirmar pelo Eduardo

## D-186 — Textos da fatia 07 que a spec não fixa
Data: 2026-11-15
Decidido por: sessão, no desenvolvimento do C8 (fatia 07); provisórios, a confirmar pelo Eduardo
Decisão: (1) botão que confirma o recriar: "Recriar"; (2) marca falada da aba apagada: "apagado no disco"; (3) aviso de "Fechar projeto" recusado: "<projeto> tem N arquivos não salvos. Salve ou feche as abas antes de fechar o projeto"; (4) avisos das ações em massa: "Todos os tipos passaram a usar os ícones Symbols" e "... Material", com "Desfazer"; (5) "Nenhum tipo encontrado" no filtro; "<família> não tem ícone para este tipo" na opção desabilitada; (6) "Versão <n>", "Licenças de terceiros", "Não foi possível abrir a pasta de logs: <motivo>" e os nomes das quatro licenças; (7) nomes das linhas de ícones: "React (.jsx)", "React (.tsx)", "TypeScript", "JavaScript", "JSON", "HTML", "CSS", "Markdown", "SQL", "YAML", "Python", "Shell", "PowerShell", "npm (package.json)", "Vite", "tsconfig", "Git", "Ambiente (.env)", "Docker", "Leia-me (README)", "Imagem", "Genérico", "Pasta fechada" e "Pasta aberta"; (8) a dica do botão do pé mostra "Ctrl+,".
Custo de reverter: baixo.
Status: vigente; respondida pelo Eduardo em 2026-11-21 (D-249)

## D-187 — Ícones por tipo: o mapa gravado, a família em uso e as ações em massa
Data: 2026-11-15
Decidido por: sessão, no desenvolvimento do C8 (fatia 07, F-09, D-062)
Decisão: `configuracoes.json` guarda em `icones` só os tipos em Material (o que difere do padrão); chave ou valor desconhecido é ignorado na leitura e some na gravação seguinte. `configuracoes.guardar` troca o mapa inteiro e recusa chave ou valor fora das listas. A família em uso de um tipo é a escolhida se ela tem o ícone, senão a outra (`leia-me` só existe em Material e `tsconfig` só em Symbols): a opção sem ícone fica desabilitada e as ações em massa não gravam nada para esses tipos. As ações em massa valem para todos os tipos, não só os filtrados; "Desfazer" devolve o mapa de antes da ação e o aviso sai ao ser usado ou no prazo comum dos avisos. Cada ícone da árvore e das abas assina as configurações, então a troca vale na hora em todos os projetos. A opção de família usa os estados do botão de alternar de `tokens.md` (sem linha nova na tabela de estados).
Custo de reverter: baixo.
Status: vigente

## D-188 — Cópias de recuperação: um arquivo por aba suja na pasta de dados, pedidas pela interface a cada 5 s
Data: 2026-11-15
Decidido por: sessão, no desenvolvimento do C9 (fatia 08, F-13, D-059)
Decisão: (1) a cópia fica em `<dados>\recuperacao\<32 hex>.json` (hash do projeto e da identidade do arquivo: nada do caminho no nome), com projeto, pasta, relativo, chave, base do disco e o texto; gravação por temporário e renomeação, uma operação por cópia de cada vez (`src/principal/dados/copias-de-recuperacao.ts`). O texto nunca vai ao log. (2) Quem dispara é a interface (`editor/copias-de-recuperacao.ts`), num relógio de 5 s injetável: só abas de arquivo, de texto e sujas, e só as que mudaram desde a última cópia; a cópia some quando a aba é salva, fechada ou descartada e quando o projeto sai da barra. Configurações, terminais e campos de busca nunca entram. (3) Limites: texto acima de 16 MiB (o teto de `editor.salvar`) não é copiado; no máximo 500 cópias. (4) Não há marca de "encerramento anormal": o fechamento normal apaga as cópias (CA-13.3), então cópia no disco na partida é texto que não foi salvo. A interface pergunta `recuperacao.listar` uma vez por carga (também depois de recarregar, R-06.11) e o que volta fica "pendente": o fechamento normal não apaga cópia pendente, só a decisão da pessoa. (5) "Recuperar" abre o arquivo e troca o texto pelo da cópia num passo de desfazer; a aba fica "recuperada" (não salva e fora do salvamento automático até Ctrl+S, com a faixa da D-193) e em conflito se o hash do disco não é o da base da cópia. Arquivo que não abre mais como texto editável: a aba nasce só da cópia, "apagada no disco" se sumiu (ou se o projeto está indisponível) e em conflito nos demais casos. (6) Falha ao guardar: aviso "Não foi possível guardar a cópia de recuperação: <motivo>", uma vez por sequência de falhas. (7) O diálogo de recuperação não fecha com Esc: fica até o último arquivo ser decidido.
Limites conhecidos: cópia de projeto que não está na barra não é oferecida e fica no disco até o projeto voltar; até 5 s de digitação podem se perder (R-06.11); a aba recuperada só da cópia não é vigiada pelo principal.
Custo de reverter: baixo.
Status: vigente

## D-189 — Temporário de gravação órfão é apagado quando a pasta dele é listada
Data: 2026-11-15
Decidido por: sessão, no desenvolvimento do C9 (fatia 08), sobre a D-048 ("órfãos são limpos ao abrir o projeto") e a D-172
Decisão: o temporário `.~mimic-<16hex>.tmp` pode ter sobrado em qualquer pasta do projeto, e varrer o projeto inteiro ao abrir custaria caro num projeto grande. A limpeza acontece em `listarNoProjeto`, sobre a lista que a árvore já leu (a raiz ao abrir o projeto, as outras pastas ao serem abertas), em segundo plano: só arquivo comum, com o nome reservado exato e parado há mais de 60 s (`src/principal/arquivos/temporarios-orfaos.ts`).
Alternativas descartadas: varredura completa ao abrir → custo proporcional ao projeto para um caso raro; registrar cada temporário num diário → mais uma gravação por salvamento.
Limite conhecido: órfão em pasta que a árvore nunca abre fica lá (a árvore e o observador já não o mostram).
Custo de reverter: baixo.
Status: vigente

## D-190 — Fechar a janela passa pela interface: o principal segura o `close` e espera a resposta
Data: 2026-11-15
Decidido por: sessão, no desenvolvimento do C9 (fatia 08, F-14, D-058), fechando as pendências da D-184
Decisão: (1) o principal segura o `close` da janela e manda `fechamento.pedido`; a interface responde `recebido` na hora e depois `confirmar` ou `cancelar` (`src/principal/janela/fechamento.ts`, sem Electron, com janela e relógio injetáveis). (2) Na interface, o coordenador (`fechamento/coordenador.ts`) segue R-14.4: com o salvamento automático ligado grava em silêncio o que ele pode, espera as gravações em andamento até 5 s, coleta abas não salvas e terminais em execução e, sem pendência, confirma direto (CA-14.3). Com pendência, o diálogo único; "Salvar tudo e fechar" grava as comuns, pergunta uma a uma pelas em conflito ou apagadas e, sobrando qualquer aba não salva, não fecha e mostra a lista com o motivo. (3) "Fechar projeto" e "Remover da lista" usam o mesmo coordenador e o mesmo diálogo, restritos ao projeto; o aviso de erro da D-184 (5) saiu. (4) Interface que não pode responder (não carregou, caiu) ou que não diz "recebido" em 3 s não segura o Mimic: a janela fecha e as cópias de recuperação ficam. (5) Confirmado, o principal apaga as cópias (até 2 s) e fecha a janela; os terminais e os dados seguem pelos ouvintes de `before-quit` que já existiam (3 s e 5 s). (6) Recarregar a interface cancela o pedido em aberto e zera a lista de arquivos abertos do principal (pendência da D-173). (7) `beforeunload` deixou de gravar.
Alternativas descartadas: diálogo nativo do sistema no principal → o principal não conhece as abas, e a spec pede diálogo desenhado; a interface fechar a janela por conta própria → janela travada ficaria sem como fechar.
Limite conhecido: na saída, terminais e dados do Mimic rodam em paralelo, não em sequência como R-14.4 descreve (salvar continua vindo antes dos dois).
Custo de reverter: médio.
Status: vigente

## D-191 — Fim de sessão do Windows: cópias gravadas na hora, sem diálogo
Data: 2026-11-15
Decidido por: sessão, no desenvolvimento do C9 (fatia 08, R-13.3)
Decisão: em `query-session-end` e `session-end` o principal libera o fechamento sem pergunta, manda `fechamento.sessaoEncerrando` à interface (que grava já as cópias de recuperação e, com o salvamento automático ligado, as abas que ele grava) e descarrega os dados do Mimic. O desligamento não é adiado e as cópias não são apagadas: na abertura seguinte o diálogo de recuperação oferece o que não chegou a ser salvo.
Limite conhecido: o Windows dá poucos segundos e não há como testar isso sem encerrar a sessão; fica como roteiro manual.
Custo de reverter: baixo.
Status: vigente

## D-192 — Tela "Algo deu errado": só erro de desenho, e só o nome do erro no log
Data: 2026-11-15
Decidido por: sessão, no desenvolvimento do C9 (fatia 08, R-06.11, CA-C.15)
Decisão: um limite de erro do React em volta da janela mostra "Algo deu errado" com "Recarregar a interface" (recarrega a página) e "Abrir pasta de logs". O erro vai ao log pelo canal novo `app.erroNaInterface`, só com o nome da classe do erro (a mensagem pode ter texto de arquivo). Depois de recarregar, a recuperação da D-188 oferece o texto não salvo e os terminais voltam pelo que a fatia 05 já faz.
Limite conhecido: erro fora do desenho (promessa rejeitada, ouvinte de evento) não mostra a tela nem vai ao log.
Custo de reverter: baixo.
Status: vigente

## D-193 — Textos da fatia 08 que a spec não fixa
Data: 2026-11-15
Decidido por: sessão, no desenvolvimento do C9 (fatia 08); provisórios, a confirmar pelo Eduardo
Decisão: (1) títulos do diálogo de fechamento de projeto: "Fechar <projeto>?" e "Remover <projeto> da lista?" ("Fechar o Mimic?" é do mockup); (2) motivos na lista além dos do mockup ("não salvo", "mudou no disco, não salvo"): "apagado no disco, não salvo", "alteração externa desfeita, não salvo", "texto recuperado, não salvo", "gravação em andamento" e "não foi possível salvar: <motivo>"; (3) "Nem tudo foi salvo, e nada foi fechado" e "Salvando…"; (4) a forma curta ganhou a linha "<arquivo> — <motivo>" sob a pergunta; (5) faixa da aba recuperada: "Texto recuperado de antes de o Mimic fechar. Ctrl+S grava no arquivo"; (6) "Não foi possível recuperar <arquivo>: <motivo>" e "Não foi possível guardar a cópia de recuperação: <motivo>"; (7) apoio da tela de erro: "A interface encontrou um erro inesperado. Os terminais continuam abertos, e o texto não salvo é oferecido de volta depois de recarregar."; (8) no diálogo de recuperação cada linha mostra o caminho relativo ao projeto, sob o nome do projeto.
Custo de reverter: baixo.
Status: vigente; respondida pelo Eduardo em 2026-11-21 (D-249)

## D-194 — Abrir pelo nome: a lista de arquivos e a busca ficam no principal
Data: 2026-11-15
Decidido por: sessão, no desenvolvimento do C10 (fatia 09, F-12, R-12.2), sobre a D-050, a D-052, a D-070 e a D-181
Decisão: (1) o principal guarda, por projeto, a lista dos arquivos (`src/principal/indice/indice-de-arquivos.ts`) e faz a comparação; a interface só manda o texto digitado por `arquivos.buscar` e recebe os 50 melhores caminhos relativos, o total e as marcas `indexando` e `limitado`. Nenhuma lista inteira e nenhum caminho absoluto atravessam o IPC. (2) A lista é montada na primeira busca do projeto (Ctrl+P já faz uma, com o campo vazio), em largura, 8 pastas por vez, cada pasta com o prazo de 2 s da D-105 e a montagem inteira com 60 s; para em 50.000 arquivos, e por ser em largura ficam os mais próximos da raiz. (3) Ficam de fora `.git`, `node_modules` (em qualquer nível, sem diferenciar maiúsculas) e o temporário de gravação; link simbólico e junção não são seguidos nem listados, e cada pasta lida tem de resolver para dentro da raiz (`arquivos/pasta-para-indice.ts`). (4) Atualização: o índice ouve `aoEventosDeDisco` da observação da árvore (nenhuma assinatura nova), junta os eventos por 200 ms e relê só as pastas tocadas; pasta nova é percorrida, pasta que sumiu sai com tudo o que tinha. Acima de 256 pastas tocadas, com a lista no teto, ou quando a observação avisa que pode ter mudado qualquer coisa, a lista é remontada, no máximo uma vez a cada 5 s. O evento `arquivos.indiceMudou` avisa a interface, que busca de novo se o campo está aberto. (5) Projeto sem observação ativa (rede, observação que falhou): a lista com mais de 5 s é remontada por trás quando alguém busca. (6) Projeto que sai da barra, fica indisponível ou muda de pasta perde a lista. No log só contagens e duração.
Alternativas descartadas: mandar a lista inteira à interface e comparar lá → até 50.000 caminhos por projeto no IPC e na memória da página, para o mesmo resultado; montar a lista de todos os projetos na partida → disco ocupado ao abrir o Mimic por algo que talvez não seja usado.
Limites conhecidos: a primeira busca de um projeto espera a montagem (o campo abre na hora e mostra "Listando os arquivos do projeto…"); arquivo alcançado só por link não aparece; em projeto de rede um arquivo novo pode levar até 5 s mais a remontagem para aparecer.
Custo de reverter: médio — levar a comparação para a interface muda o canal.
Status: vigente

## D-195 — Abrir pelo nome: como o texto digitado casa com o caminho e em que ordem
Data: 2026-11-15
Decidido por: sessão, no desenvolvimento do C10 (fatia 09, R-12.1, CA-12.1); a spec pede "correspondência aproximada" sem fixar a conta
Decisão: (1) o texto casa quando as letras dele aparecem no caminho relativo na mesma ordem, sem diferenciar maiúsculas nem acentos; espaços digitados são ignorados e `/` vale como `\`. (2) A nota (`src/compartilhado/indice/casar.ts`) soma: letra seguida da anterior 1,0; primeira letra do nome ou de uma pasta 0,9; depois de ponto, hífen, sublinhado ou espaço 0,8; maiúscula depois de minúscula 0,7; cada letra pulada desconta 0,005 no começo e no fim e 0,01 no meio. (3) Quem casa o texto inteiro dentro do nome do arquivo vem antes de quem precisa das pastas; texto com barra compara com o caminho todo. (4) No empate, o caminho mais curto e depois a ordem alfabética. Com isso "pedserv" dá `pedido.service.ts`, `pedido.service.test.ts` e `PedidoServico.tsx`, nessa ordem, como no mockup.
Custo de reverter: baixo.
Status: vigente

## D-196 — Abrir pelo nome: o campo, o campo vazio e os textos que a spec não fixa
Data: 2026-11-15
Decidido por: sessão, no desenvolvimento do C10 (fatia 09, F-12); textos provisórios, a confirmar pelo Eduardo
Decisão: (1) o campo é um `<dialog>` modal sem véu (o `.pal2` do mockup), com o foco sempre na entrada e a lista como `listbox` (`aria-activedescendant`); setas dão a volta, PageUp e PageDown andam dez, Enter abre, Esc e o clique fora fecham, Tab não sai do campo, Ctrl+P de novo seleciona o texto. Ao fechar, o foco volta à origem; ao abrir um arquivo, vai ao editor (`abrir-arquivo.ts`). (2) Ctrl+P só abre com projeto ativo e disponível; se o projeto deixa de ser o ativo ou fica indisponível, o campo fecha. (3) Campo vazio: as abas de arquivo do projeto, da que esteve ativa por último para a mais antiga (o armazém do editor passou a guardar essa ordem); a aba de configurações não entra; sem aba aberta, a lista fica vazia, sem mensagem. (4) A pasta de cada arquivo aparece à direita com `/`, como no mockup. (5) Textos: "Abrir arquivo pelo nome" (nome e dica do campo), "N resultados" (contador, do mockup; conta todos os que casam, não só os 50 mostrados), "Arquivos encontrados" e "Arquivos abertos" (nomes da lista para leitor de tela), "Listando os arquivos do projeto…" (primeira montagem) e "pasta do projeto" (lido no lugar da pasta de arquivo que está na raiz).
Custo de reverter: baixo.
Status: vigente; respondida pelo Eduardo em 2026-11-21 (D-249)

## D-197 — Preview de Markdown: a árvore do `@lezer/markdown` vira elementos da interface
Data: 2026-11-15
Decidido por: sessão, no desenvolvimento do C10 (fatia 09, F-11, R-11.1 a R-11.3), sobre a D-051 e a D-066; é o "renderizador de Markdown" que a spec mandava registrar
Decisão: (1) o analisador é o `@lezer/markdown` com as extensões GFM (tabela, tarefa, riscado, endereço solto), que já vem com `@codemirror/lang-markdown`; nenhuma dependência nova no `package.json` (o import é de um pacote transitivo, na versão que o `package-lock.json` fixa). (2) `src/interface/previa/documento.ts` transforma a árvore numa lista fechada de blocos (título, parágrafo, citação, lista com tarefa, código, linha, tabela, literal) e de trechos (texto, ênfase, forte, riscado, código, quebra, link, imagem), e `Previa.tsx` desenha cada um como elemento React. Não há `innerHTML` nem HTML no caminho. (3) HTML em bloco, em linha, comentário e qualquer nó fora da lista aparecem como o texto que está no arquivo. (4) Colchetes sem definição (`[opcional]`) ficam como texto; entidades comuns e numéricas são trocadas pelo caractere; as demais ficam como estão. (5) Riscado (`~~x~~`) e código em linha entram como ênfases de R-11.1. (6) Bloco de código usa as gramáticas e as cinco cores do editor (`editor/gramaticas.ts`); o nome da linguagem só escolhe a gramática por uma tabela fechada e não vai a atributo nenhum; bloco acima de 100.000 caracteres fica sem realce. (7) O modo é um campo da aba no armazém do editor (`previa`), então vale ao trocar de aba e de projeto; o preview lê o mesmo `EditorState` do código (texto não salvo e recarga do disco) e se redesenha 200 ms depois da última mudança. (8) No preview a barra de status mostra só a linguagem, e Ctrl+F e Ctrl+G não fazem nada. (9) Aninhamento acima de 40 níveis vira texto.
Alternativas descartadas: biblioteca que gera HTML mais um limpador → é a superfície que a D-051 e a D-066 recusam; analisador próprio → mais código para o que o pacote já faz.
Limites conhecidos: o `@lezer/markdown` trata todo `[texto]` como link, e o preview desfaz isso pela lista de definições; entidade fora da lista curta aparece como `&nome;`; sem rolagem sincronizada entre código e preview.
Custo de reverter: médio.
Status: vigente

## D-198 — Preview: links pelo ponto único, imagens pelo esquema `mimic-projeto://`
Data: 2026-11-15
Decidido por: sessão, no desenvolvimento do C10 (fatia 09, R-11.4, R-11.5, CA-11.3), sobre a D-050, a D-051 e a D-066
Decisão: (1) link não é `<a href>`: é um elemento com papel de link, sem endereço, ativado por clique e Enter; o navegador não tem para onde navegar. `http` e `https` vão a `links.abrir`, o ponto único do principal; outro esquema (inclusive letra de unidade) também vai a ele, que publica "Link bloqueado: <esquema>". Caminho relativo abre em aba; a âncora (`#titulo`, no formato dos sites de código, com `-1`, `-2` nos repetidos) rola o preview; `arquivo.md#secao` abre o arquivo e ignora a seção. Caminho que começa por barra, tem dois-pontos ou caractere de controle, ou sobe além da pasta do projeto, e o que o principal responde como fora do projeto, mostram "Link bloqueado: fora das pastas do projeto". O destino do link apontado ou com foco aparece no pé do preview. (2) Imagem só vira `<img>` se o caminho é relativo, fica dentro do projeto e termina em `.png`, `.jpg`, `.jpeg`, `.gif`, `.webp` ou `.svg`; qualquer outra (internet, `data:`, `file:`, rede, absoluta, `..` para fora, outro tipo) mostra o texto alternativo e "Imagem não carregada" sem criar elemento de imagem, então nenhuma requisição sai. (3) A imagem aceita é pedida a `mimic-projeto://imagem/<projetoId>/<pastaId>/<relativo>`: esquema novo, de outra origem, registrado como padrão e seguro e sem mais nenhum privilégio (sem `fetch`, sem CORS). O principal (`janela/imagens-do-projeto.ts`) só responde GET, de projeto aberto e disponível, com o relativo validado e confinado como nos canais (link ou junção para fora é recusado), fora do que a árvore esconde, com o tipo decidido pela extensão e até 5 MiB; toda recusa é o mesmo 404 sem corpo. A resposta leva `nosniff`, `cache-control: no-store` e uma política própria (`default-src 'none'`, estilo em linha, `sandbox`). SVG é sempre imagem. (4) A política de conteúdo da interface ganhou só `mimic-projeto:` em `img-src`. (5) O filtro de requisições dos testes (`testes/apoio/abrir-mimic.ts`) passou a deixar esse esquema passar.
Alternativas descartadas: ler a imagem por um canal e montar um `blob:` ou `data:` → conteúdo de arquivo de até 5 MiB atravessando o IPC a cada desenho, e `blob:` teria de entrar na política; servir pelo `app://` → mesma origem da interface, o que a D-051 proíbe.
Limites conhecidos: a imagem que muda no disco só é pedida de novo quando o documento muda ou a aba volta ao preview; caminho começando por barra não é tratado como "a partir da pasta do projeto".
Custo de reverter: médio.
Status: vigente

## D-199 — Textos e escolhas pequenas do preview que a spec não fixa
Data: 2026-11-15
Decidido por: sessão, no desenvolvimento do C10 (fatia 09, F-11); provisórios, a confirmar pelo Eduardo
Decisão: (1) o botão à direita da barra de abas diz para onde leva: "Ver visualização" no código e "Ver código" na visualização (este é do mockup), com "Ctrl+Shift+M" ao lado; só aparece na aba de `.md` ou `.markdown` aberta como texto. (2) Nome da área para leitor de tela: "Visualização de <arquivo>". (3) Documento acima de 5 MiB (R-11.6): a aba abre somente leitura e não tem o botão; se o texto passar disso com a aba já na visualização, ela mostra "Documento grande demais para a visualização". (4) Caixa de tarefa: "☑" e "☐", lidas como "Tarefa feita" e "Tarefa pendente". (5) Depois de alternar, o foco vai para o que apareceu (o texto ou a visualização). (6) A rolagem do preview é lembrada por aba enquanto a aba existe. (7) No preview a barra de status também não mostra "Somente leitura" (R-11.2 pede só a linguagem).
Custo de reverter: baixo.
Status: vigente; respondida pelo Eduardo em 2026-11-21 (D-249)

## D-200 — Largura da árvore: por projeto, em px, no formato 3 de `projetos.json`
Data: 2026-11-15
Decidido por: sessão, no desenvolvimento do C11 (fatia 10, R-02.13, R-01.7, CA-D.3), fechando a D-156
Decisão: (1) a largura fica em `interface.larguraDaArvore` de cada projeto, em px inteiros de 160 a 480; `null` = ainda não ajustada (os 214 px do mockup). É por projeto, como a visão e a divisória de Dividir, e não por visão. (2) O formato de `projetos.json` sobe para 3, com a migração 2 → 3 (acrescenta o campo nulo; a cópia `projetos.v2.json` é guardada antes). Valor fora da faixa, quebrado ou de outro tipo volta a `null`. (3) O valor gravado é o pedido pela pessoa: a janela estreita continua encolhendo a árvore até 160 px e escondendo-a (R-06.5) sem mudar o que está gravado. (4) Grava por `projetos.guardarInterface`, sem eco (D-108).
Alternativas descartadas: uma largura só para a janela, em `janela.json` → CA-D.3 trata visão, árvore e divisória por projeto, e projetos com árvores de nomes longos e curtos pedem larguras diferentes; gravar fração da janela → a árvore mudaria de largura a cada redimensionamento.
Pendente: "painel de contexto aberto e largura" (R-01.7, CA-D.3) entra com o painel, na fatia 11; confiança e vínculos de task, nas fatias deles.
Custo de reverter: baixo.
Status: vigente

## D-201 — Divisória da árvore: mesmos gestos da divisória de Dividir, fora das regiões
Data: 2026-11-15
Decidido por: sessão, no desenvolvimento do C11 (R-02.13, R-06.5: "divisórias ajustáveis por arrasto e por teclado, com limites")
Decisão: (1) um `separator` vertical focável entre a árvore e a área principal (`src/interface/visoes/DivisoriaDaArvore.tsx`): arrasto, setas em passos de 16 px, Home nos 160 px, End no máximo de agora, duplo clique de volta ao padrão (grava `null`). (2) O máximo é 480 px ou o que sobra depois do mínimo da área principal (320 px em visão única, 641 em Dividir), o que for menor. (3) O arrasto muda só a tela; grava ao soltar e a cada tecla. (4) A linha é a borda da árvore: a divisória não tem largura própria, e a área de arrasto avança 3 px sobre a árvore e 5 px sobre a área principal. (5) Como a de Dividir, fica fora de toda região: recebe o foco pelo Tab, não pelo F6. Nome para o leitor de tela: "Divisória entre a árvore e a área principal" (provisório).
Custo de reverter: baixo.
Status: vigente, com o texto a confirmar pelo Eduardo

## D-202 — Barra de título: arquivo ou terminal ativo, título da janela e a ordem de corte
Data: 2026-11-15
Decidido por: sessão, no desenvolvimento do C11 (R-06.4, R-06.12, CA-06.10), fechando a pendência da D-180
Decisão: (1) ao lado do projeto, no desenho "projeto / item" do mockup, vai o arquivo ativo na visão Editor, o terminal ativo na visão Terminal e o do lado com foco em Dividir (o último lado lembrado; sem nenhum, o editor); a aba das configurações aparece como "Configurações"; projeto indisponível não mostra item. Caractere invisível do nome aparece pelo marcador (R-02.12). (2) Título da janela: "<item> — <projeto> — Mimic"; sem item, "<projeto> — Mimic"; sem projeto, "Mimic". (3) Corte em janela estreita: o item encolhe com reticências até 5 caracteres, depois o projeto até 8 (isso é do próprio layout); se ainda não couber, a barra mede e corta por níveis, como a barra de status: no nível 1 o seletor vira três ícones, no nível 2 o item some. O chip entra nessa ordem na fatia 11. (4) Os três ícones do seletor compacto são desenhados no código (linhas de texto, sinal de comando, área partida ao meio), na cor do texto do segmento; o nome de cada um continua na dica e no nome falado. (5) O título da janela passa a ser posto pela barra de título, não pela casca.
Custo de reverter: baixo.
Status: vigente

## D-203 — Marcas do seletor de visão, barra de status na visão Terminal e os textos que a spec não fixa
Data: 2026-11-15
Decidido por: sessão, no desenvolvimento do C11 (R-06.14, R-03.13, R-06.6, CA-06.12); textos provisórios, a confirmar pelo Eduardo
Decisão: (1) as marcas ficam sempre no segmento do lado delas, esteja ele escondido ou na tela (o mockup mostra o triângulo no "Terminal" com a visão Editor escolhida, e `tokens.md` descreve a marca invertida no segmento escolhido); "Dividir" não tem marca. "Editor": ponto com alguma aba suja, exclamação com alguma aba em conflito, apagada no disco ou com falha ao salvar. "Terminal": triângulo com algum terminal em execução, exclamação com algum encerrado (a aba fechada pela pessoa some, então o encerrado é sempre o que terminou sozinho ou pela queda) ou com falha ao iniciar. (2) Texto alternativo, no nome falado do segmento e na dica: "há arquivo não salvo", "há arquivo em conflito, apagado no disco ou com falha ao salvar", "há terminal em execução", "há terminal encerrado ou com falha ao iniciar". (3) Cada segmento ganhou a dica própria com o atalho: "Ctrl+'" em Editor e em Terminal, "Ctrl+Shift+J" em Dividir. (4) Barra de status na visão Terminal (e em Dividir com o foco no lado do terminal): o nome do terminal ativo e o estado, com as palavras do vocabulário da spec: "iniciando", "vivo", "em execução", "encerrando", "encerrado", "encerrado (código N)", "falha ao iniciar". Em janela estreita o estado sai antes do nome, depois de tudo o que é do editor; nenhum dos dois entra na lista do que nunca some. (5) A aba de terminal ganhou a dica com o nome completo e "Ctrl+Shift+W" (a aba corta o nome em 32 caracteres), pelo mesmo componente da dica das abas do editor.
Custo de reverter: baixo — cada item é um texto ou uma regra de estilo.
Status: vigente, com os textos a confirmar pelo Eduardo

## D-204 — Ctrl+' com o foco fora da área principal vai ao editor; "Recuperar" muda para a visão Editor
Data: 2026-11-15
Decidido por: sessão, no desenvolvimento do C11 (CA-D.1)
Decisão: (1) CA-D.1 pede que Ctrl+' com o foco na árvore vá ao editor. Em Terminal e em Dividir já era assim; na visão Editor o atalho trocava para Terminal. Agora, com o foco fora dos dois lados (árvore, barras), o atalho na visão Editor só leva o foco ao editor; com o foco no editor, continua trocando para Terminal. (2) "Recuperar" do diálogo de F-13 muda a visão do projeto da aba para Editor quando ela está em Terminal, como abrir um arquivo (R-06.13).
Alternativas descartadas: na visão Terminal com o foco na árvore, levar o foco ao terminal → o critério diz "vai ao editor" sem distinguir a visão.
Custo de reverter: baixo — `src/interface/foco/regioes.ts`.
Status: vigente

## D-205 — Janela: monitor principal na frente, tamanho limitado ao recentralizar e cabeçalho da árvore marcado
Data: 2026-11-15
Decidido por: sessão, no desenvolvimento do C11 (R-06.5, R-06.3, CA-06.2)
Decisão: (1) posição, tamanho do estado normal e "maximizada" já eram gravados em `janela.json` e conferidos contra os monitores (fatia 01). `posicaoVisivel` centraliza no primeiro monitor da lista, e `screen.getAllDisplays()` não promete que o principal venha primeiro: a lista passa a ser montada com `getPrimaryDisplay()` na frente. (2) Recentralizada, a janela abre no máximo do tamanho da área útil do principal (nunca abaixo de 800 por 500). (3) R-06.3, "cabeçalho marcado": com o foco na árvore, o rótulo dela passa de `--esmaecido` a `--texto`.
Pendente, a decidir pelo Eduardo: em Dividir, o lado com foco só se distingue pelo cursor (aceso no editor, cheio no terminal e vazado sem foco); não há marca no cabeçalho de cada lado, porque o mockup não desenha uma.
Custo de reverter: baixo.
Status: vigente

## D-206 — Cópia de uso diário: a exigência da verificação fica; versão em uso não é apagada pela metade
Data: 2026-11-15
Decidido por: sessão, no desenvolvimento do C11 (D-054, D-098, RG-7), só por leitura: nada foi instalado nem empacotado
Decisão: (1) `scripts/empacotar.mjs` e `scripts/instalar.mjs` cobrem o que a D-054, a D-098 e a RG-7 pedem: `electron.exe` original renomeado para `Mimic.exe`, pasta versionada em `%LOCALAPPDATA%\Programs\Mimic\versoes\<versão>-<commit>`, as 2 anteriores mantidas, atalho "Mimic" no Menu Iniciar com o ícone, `mimic.teste.json` nunca copiado. (2) Conserto: reinstalar a mesma versão, ou remover uma antiga, com o Mimic dela aberto apagava os arquivos soltos e parava no primeiro preso, deixando a instalação pela metade. Agora a pasta sai por renomeação (inteira ou nada): a mesma versão aberta é recusada com "feche o Mimic", e a antiga aberta fica na lista para sair depois. (3) Não foi mexido: `npm run instalar` só instala com `saida/verificado.json` do commit e do hash atuais, gravado por `npm run verificar` inteiro (D-054).
Conflito que volta ao Eduardo: pela D-158 a bateria só roda no fim, então hoje `npm run instalar` recusa. Para usar a cópia antes disso, ou a bateria roda (`npm run verificar`, cerca de 20 minutos, abre janelas do Mimic de teste e provavelmente acusa os testes que as fatias 04 a 10 deixaram desatualizados), ou ele autoriza uma instalação sem verificação (uma opção explícita no instalador, ainda não escrita).
Custo de reverter: baixo.
Status: vigente, com o conflito aberto

## D-207 — Painel de contexto: módulo único de rede, regra de lint e artefato de teste sem rede
Data: 2026-11-15
Decidido por: sessão, no desenvolvimento do C13 (fatia 11, F-16, R-16.8), sobre a D-086
Decisão: (1) a rede do Mimic é `src/principal/rede/clickup.ts`, pelo `https` do Node: host, porta e prefixo constantes, só GET, `agent: false` (sem reutilizar conexão), `rejectUnauthorized: true` explícito (vence `NODE_TLS_REJECT_UNAUTHORIZED` do ambiente), sem seguir redirecionamento (3xx é "resposta inesperada" e o endereço de destino nem é lido), 10 s por pedido, corte da conexão ao passar de 5 MiB, teto de 6 pedidos por atualização e um limitador único (um pedido por vez; depois de um 429 nenhum pedido sai antes do tempo de `Retry-After` ou de `X-RateLimit-Reset`, 60 s quando nenhum vem, no máximo 1 h). Quatro operações nomeadas: `usuario`, `workspaces`, `task` e `comentarios`. Cabeçalhos: `Authorization`, `Accept` e `User-Agent: Mimic/<versão>`; o `Host` é do Node. Ao ClickUp só vão o token e o identificador da task. No log, só o nome da operação, o código de estado e a duração. (2) A "regra automática de verificação" de R-16.8 é de lint (`eslint.config.js`): fora de `src/principal/rede/` nenhum arquivo do `src/` importa `http`, `https`, `http2`, `net`, `tls`, `dgram`, `undici`, `axios`, `node-fetch`, `got` ou `ws`, nem o `net` do Electron, nem usa `fetch`, `XMLHttpRequest`, `WebSocket` ou `EventSource`. O teste meta `fronteiras.test.ts` não ganhou caso novo (D-158). (3) No artefato de teste a borda de rede recusa todo pedido ("sem conexão") e o `gh` conta como não instalado: nenhum teste alcança o ClickUp nem roda o `gh` de verdade. Os substitutos de D-086 (servidor de teste do ClickUp, substituto do `gh`, intervalo de atualização reduzido) entram por essas duas bordas na bateria do fim; não foram escritos.
Limites conhecidos: `NODE_EXTRA_CA_CERTS` e o repositório de certificados do Windows continuam valendo para quem controla a máquina; proxy do sistema não é usado (com proxy obrigatório o painel mostra "Sem conexão com o ClickUp").
Custo de reverter: baixo.
Status: vigente

## D-208 — Token do ClickUp: arquivo de segredo, nome da conta junto e o que a interface vê
Data: 2026-11-15
Decidido por: sessão, no desenvolvimento do C13 (R-16.6), sobre a D-086
Decisão: (1) o token fica em `<dados>\segredos\clickup.bin`, cifrado pelo `safeStorage` do Electron (proteção de dados do Windows, chave da conta do Windows), gravado por temporário e renomeação, sem `.bak`; "Remover token" apaga o arquivo. Dentro do mesmo conteúdo cifrado vai o nome da conta, para "Conectado como <nome>" não custar um pedido a cada partida. Arquivo ilegível, adulterado ou de outra conta do Windows vale como não haver token, sem aviso. (2) Canais: `clickup.estado` (se há token, o nome da conta e se foi recusado), `clickup.guardarToken` (o único por onde o token passa, só neste sentido; responde um desfecho de lista fechada) e `clickup.removerToken`; evento `clickup.mudou`. (3) Formato conferido antes de qualquer pedido, na interface e de novo no principal: `pk_`, de 1 a 20 dígitos, `_` e de 16 a 128 letras e dígitos. (4) Depois de um 401 o cofre marca o token como recusado e não o entrega mais ao módulo de rede até ser trocado; a marca vive só em memória (reabrir o Mimic custa um pedido para redescobrir). (5) O diálogo só abre por gesto ("Informar token", "Trocar token"), guarda o token só no estado do próprio componente e some ao fechar. (6) Sem a proteção de dados disponível o token não é guardado ("A proteção de dados do Windows não está disponível; o token não foi guardado").
Custo de reverter: baixo.
Status: vigente

## D-209 — ClickUp e GitHub: campos supostos, sem conferência com os serviços reais
Data: 2026-11-15
Decidido por: sessão, no desenvolvimento do C13 (R-16.3, R-16.4, CA-D.19); nenhuma chamada real foi feita (pedido do dono)
Decisão: as respostas são lidas por leitores tolerantes (campo ausente, nulo, de outro tipo ou desconhecido não é erro), a partir da documentação conhecida. Supostos, a conferir com o token do Eduardo (lacuna declarada de F-16): (1) ClickUp v2 — `GET user` devolve `user.id` e `user.username`; `GET team` devolve `teams[].id` e `teams[].name`; `GET task/{id}?include_subtasks=true&include_markdown_description=true` devolve `id`, `name`, `markdown_description` (senão `text_content` ou `description`), `status.status` e `status.type` (`open`, `custom`, `done`, `closed`), `priority.priority` (`urgent`, `high`, `normal`, `low`), `assignees[].username`, `date_created`, `date_updated`, `date_closed`, `date_done`, `start_date`, `due_date` (milissegundos em texto), `list.name`, `locations[].name`, `team_id`, `checklists[].name` e `items[].name` e `resolved`, `subtasks[]` com `id`, `name` e `status`, `custom_fields[]` com `name`, `type`, `value` e `type_config.options`, `attachments[]` com `title` e `size`; `GET task/{id}/comment` devolve `comments[]` com `id`, `date`, `comment_text` e `user.username`, 25 por página, e a página seguinte por `start` e `start_id` do mais antigo; token pessoal no cabeçalho `Authorization` sem prefixo; 429 com `Retry-After` ou `X-RateLimit-Reset` (segundos); 401 com `ECODE` `OAUTH_023`, `OAUTH_026` ou `OAUTH_027` numa task quer dizer "sem acesso" e não "token recusado". (2) `gh` — `gh pr list --repo github.com/<dono>/<repo> --head=<branch> --state all --limit 30 --json number,createdAt,state,isDraft,headRefName`; `gh pr view <n> --repo … --json number,title,state,isDraft,baseRefName,headRefName,author,additions,deletions,changedFiles,files,latestReviews,reviewRequests,reviewDecision,statusCheckRollup,comments,reviews`; `gh api graphql --hostname github.com` com uma consulta fixa de `reviewThreads` (`isResolved`, `path`, `line`, `originalLine`, comentários com `author.login`, `body`, `createdAt`); código de saída 4 ou "gh auth login" na saída de erro quer dizer sem login.
Escolhas que saem disso: o estado da task vira uma das quatro marcas pelo `status.type` (a cor é ignorada); "sprint" é a lista da task (ou outro local dela) cujo nome começa por "Sprint", porque a task não diz qual lista é sprint; campo personalizado do tipo e-mail não aparece, e nome de usuário que é e-mail mostra só o que vem antes do arroba (R-16.8); identificador personalizado de task (`ABC-123`) fica fora da v1 (R-16.1 fixa letras minúsculas e dígitos).
Custo de reverter: baixo.
Status: vigente, a conferir com os serviços reais

## D-210 — PR pelo `gh`: remoto pelo git do Mimic, três execuções e o que fica de fora
Data: 2026-11-15
Decidido por: sessão, no desenvolvimento do C13 (R-16.1, R-16.4, R-16.7), sobre a D-086 e a D-159
Decisão: (1) o executor do git ganhou um quarto subcomando, `config`, só na forma `config --get remote.<nome>.url` (conferida no executor). O remoto é o do upstream da branch (`for-each-ref %(upstream:remotename)`) ou `origin`; `rev-parse --show-prefix` dá a pasta do projeto dentro do repositório, para os caminhos da PR. Do endereço saem só host, dono e repositório, por lista fechada; o endereço não é guardado nem vai ao log. Host diferente de `github.com` (inclusive apelido de SSH como `github-trabalho:dono/repo`) mostra "Repositório em host não permitido"; sem remoto, "Este repositório não está no GitHub". (2) `gh.exe` é achado como o `git.exe`: entrada do PATH com letra de unidade e fora de projeto aberto. Roda sem shell, com a pasta do Windows como pasta de trabalho, PATH só com a pasta dele e as do Windows, e só as variáveis de perfil do usuário; `GH_HOST=github.com`, sem pergunta e sem aviso de versão; `GH_TOKEN` e `GITHUB_TOKEN` do ambiente do Mimic não passam; 10 s e `taskkill /T /F`; 5 MiB de saída; um `gh` por vez. (3) Três operações: listar as PRs da branch (`--head=<branch>`, colado à opção), ver a PR e as conversas de revisão; a mais recente é a de `createdAt` maior. Falhando só as conversas, a PR aparece sem elas. (4) Branch fora da lista fechada (letras, dígitos, `.`, `_`, `/`, `+`, `@`, `-`, sem começar por hífen, sem `..`, até 200) não tem task nem PR e não chega ao `gh`. (5) Arquivo da PR só vira link se o caminho fica na pasta do projeto, passa em `validarRelativo` e existe pelo mesmo confinamento do editor; senão aparece sem link, com "não existe na pasta do projeto" ou "fica fora da pasta do projeto".
Limites conhecidos: PR aberta a partir de fork com branch de mesmo nome entra na escolha; `gh` autenticado só por variável de ambiente conta como sem login; com duas contas no `gh`, vale a ativa; a lista de arquivos é a que o `gh` devolve (até 100) e o painel avisa quando o total é maior; conversas de revisão além de 100 e comentários além de 20 por conversa não vêm.
Custo de reverter: baixo.
Status: vigente

## D-211 — Gerente de contexto: quando busca, o que guarda e o vínculo por branch
Data: 2026-11-15
Decidido por: sessão, no desenvolvimento do C13 (R-16.1, R-16.5, R-01.7)
Decisão: (1) o gerente ouve o gerente de git: a cada mudança de branch resolve a task sem rede (vínculo manual da branch, senão o modelo) e publica `contexto.mudou` com o contexto inteiro do projeto. Só os estados com nome de branch contam; em HEAD destacado, rebase e merge não há task nem PR. (2) A PR é procurada para o projeto ativo, na primeira vez e a cada troca de branch; projeto que não está ativo espera virar o ativo. A task é buscada quando o painel abre (`contexto.atualizar` sem forçar), no botão "Atualizar" e "Tentar de novo" (forçando), e a cada 2 minutos para o projeto ativo com o painel aberto e a janela visível e não minimizada; a volta perdida com a janela fora é feita uma vez ao voltar. (3) Uma atualização da task gasta até 6 pedidos: a task, os workspaces (uma vez por token) e de 4 a 5 páginas de comentários; ficam até 100 comentários em memória, mostrados em lotes de 30, e além disso o painel diz "Há comentários mais antigos. Abra a task no ClickUp para ver todos". (4) Conteúdo só em memória, por projeto e branch; some quando o projeto sai da barra; removido o token, o conteúdo das tasks sai da memória. Resposta de geração antiga (branch, task ou projeto trocado) é descartada. (5) Com 429 o estado leva o instante até quando esperar, a interface conta os segundos com os botões desabilitados e o gerente tenta de novo sozinho ao fim, se o painel ainda estiver em uso. (6) Formato 4 de `projetos.json`: `interface.painelAberto`, `interface.larguraDoPainel` (280 a 520, nulo = 318) e `task` (`modelo` e `vinculos` por branch, até 500); migração 3 → 4 com cópia `projetos.v3.json`. "Desvincular desta branch" grava a branch com vínculo nulo, e a task do modelo não volta sozinha. Vínculo de branch que não está mais em `refs/heads/` é limpo a cada troca de branch (quando a lista de branches cabe no teto de saída do git). (7) "Abrir no ClickUp" (`https://app.clickup.com/t/<id>`) e "Abrir no GitHub" (`https://github.com/<dono>/<repo>/pull/<n>`) são montados no principal e abertos pelo ponto único.
Limites conhecidos: a aba ativa do painel, as seções recolhidas e os lotes à mostra são lembrados por projeto só enquanto a janela está aberta; o intervalo de 2 minutos ainda não é reduzível por configuração de teste (CA-D.20).
Custo de reverter: médio (formato de dados).
Status: vigente

## D-212 — Painel na janela: região própria, sobreposição e ordem de corte da barra de título
Data: 2026-11-15
Decidido por: sessão, no desenvolvimento do C13 (R-06.5, R-06.12, R-16.2, R-16.10 a R-16.13, CA-06.11)
Decisão: (1) o painel é a região `painel-de-contexto`, entre o terminal e a barra de status no ciclo do F6; o foco entra pela aba ativa. Ctrl+Shift+K e o chip abrem e fecham; abrir guarda de onde o foco saiu e fechar o devolve, se o foco estava no painel ou no chip. (2) `distribuirComPainel` segue a tabela de 800 px de `tokens.md`: a árvore encolhe até 160, o painel até 280, a árvore se esconde, e por fim o painel fica por cima da área principal (posição absoluta no corpo da casca, com sombra). (3) A divisória do painel tem os gestos da divisória da árvore; como o painel fica à direita, a seta para a esquerda o alarga, Home vai ao máximo e End aos 280 px. (4) A barra de título passou a quatro níveis de corte: chip só com a task, chip só com o ponto, seletor em ícones, item escondido. (5) O Markdown da descrição usa o renderizador do preview no perfil externo: sem imagem (vira "Imagem: <nome> — abrir no ClickUp"), âncora e caminho relativo viram texto, link só `http` e `https` pelo ponto único. Comentários do ClickUp e do GitHub e a descrição da PR são mostrados como texto puro, sem Markdown; a descrição da PR não é mostrada (R-16.4 não a lista). (6) Cada conteúdo de terceiros fica numa caixa com o autor e a origem ("ClickUp" ou "GitHub") no cabeçalho; os botões do Mimic (vincular, trocar token) ficam fora dela.
Custo de reverter: baixo.
Status: vigente

## D-213 — Textos da fatia 11 que a spec não fixa
Data: 2026-11-15
Decidido por: sessão, no desenvolvimento do C13; provisórios, a confirmar pelo Eduardo
Decisão: (1) região e controles: "Painel de contexto", "Fechar painel", "Divisória entre a área principal e o painel de contexto", "Task e PR" (dica do chip e nome do grupo de abas), "Contexto: <texto>" (nome falado do chip), "carregando"; "atualizado agora" quando o tempo relativo é "agora". (2) Vínculo: "Vincular", "Endereço ou identificador da task", "Cole o endereço da task no ClickUp (app.clickup.com) ou o identificador dela", "Não foi possível vincular a task: <motivo>". (3) Token: "O token não tem o formato esperado (começa com pk_)", "O ClickUp recusou este token", "Não foi possível guardar o token", "A proteção de dados do Windows não está disponível; o token não foi guardado", "Limite de pedidos atingido. Tente de novo em N s", "Nenhum token informado", "Conectado" (sem nome de conta). (4) PR: "Sem conexão com o GitHub", "O GitHub CLI demorou demais para responder", "Resposta inesperada do GitHub CLI", "A PR desta branch ainda não foi procurada", "Nenhuma branch selecionada: não há PR a procurar", "não existe na pasta do projeto", "fica fora da pasta do projeto", "A lista de arquivos está incompleta. Abra a PR no GitHub para ver todos". (5) Seções e rótulos: "Descrição", "Listas de verificação", "Subtarefas", "Campos personalizados", "Anexos", "Comentários", "Verificações", "Arquivos", "Conversa", "Comentários de revisão", "Responsáveis", "Prioridade", "Criada", "Atualizada", "Início", "Prazo", "Fechada", "Branch", "Workspace", "Lista", "Sprint", "Autor", "Revisão", "Revisores", "Alterações", "ninguém", "Sem descrição", "Há comentários mais antigos. Abra a task no ClickUp para ver todos". (6) Valores: prioridades "Urgente", "Alta", "Normal", "Baixa"; marcas "aberto", "em andamento", "concluído", "fechado" (usadas quando o estado vem sem nome); PR "aberta", "rascunho", "mesclada", "fechada" — aberta com a marca de em andamento, rascunho com a de aberto, mesclada com a de concluído; revisão "aprovou", "pediu mudanças", "comentou", "pendente", "dispensada"; decisão "aprovada", "mudanças pedidas", "revisão pendente"; verificação "passou", "falhou", "em andamento", "pendente", "pulada", "neutra"; tamanhos em "B", "KB" e "MB".
Custo de reverter: baixo — cada item é um texto.
Status: vigente; respondida pelo Eduardo em 2026-11-21 (D-249)

## D-214 — Runtime dos servidores de linguagem: `node.exe` oficial pelo npm, pasta `linguagem/` com inventário e hash, processo sem shell
Data: 2026-11-15
Decidido por: sessão, no desenvolvimento do C14 parte A (fatia 13; R-15.4, R-15.5, R-15.7, R-15.8, D-085 itens 1, 5 e 6)
Decisão: (1) O `node.exe` embutido vem do pacote `node-win-x64` 24.22.1 (MIT, sem script de instalação), que traz os bytes do instalador oficial: o SHA-256 `d702daa8…40e5` é o de `win-x64/node.exe` em `nodejs.org/dist/v24.22.1/SHASUMS256.txt`, conferido em 2026-11-15, e `scripts/build-servidores.mjs` recusa outro. (2) O build monta `linguagem/` ao lado do principal (`node.exe`, cada servidor próprio do Mimic num arquivo só com as dependências dentro, e `inventario.json` com origem, versão, licença e hash de cada arquivo); no pacote ela fica fora do asar (`app.asar.unpacked/linguagem`), porque o `node.exe` não lê de dentro dele. Antes do primeiro início de cada sessão o principal confere o hash de cada arquivo (`arquivos/servidores-de-linguagem.ts`): falta é `indisponivel: ausente`, diferença é `indisponivel: integridade`, e nada roda. (3) Cada servidor é uma definição fechada em `principal/linguagem/inventario.ts` (id, linguagens, escopo compartilhado ou de projeto, se exige confiança, teto de memória, limite de documento por linguagem, linha de comando e respostas de configuração); a linha de comando só usa caminhos de `linguagem/`. (4) O processo sobe por caminho absoluto, `shell: false`, pasta de trabalho `linguagem/`, saída de erro descartada na origem e ambiente por lista do que passa (Windows e perfil do usuário; PATH só `System32` e `Windows`; nada de `NODE_*`, do Electron nem do npm). O servidor "web" roda com o modelo de permissões do Node (`--permission`, leitura só de `linguagem/`, sem escrita e sem processo filho) e `--max-old-space-size=256`. (5) Supervisão no principal (`linguagem/supervisor.ts`): início sob demanda no primeiro documento, `initialize` em 10 s, `processId` do principal, reinício depois de queda em 1, 5 e 15 s com a contagem zerando em 10 minutos, depois "erro"; memória da árvore medida a cada minuto pelo `powershell.exe` do Windows (sem shell, sem perfil), passou do teto reinicia uma vez com aviso e na segunda fica "parado por memória"; ociosidade de 10 minutos sem documento, projeto inativo há 30 minutos, projeto que fecha; encerramento por `shutdown` e `exit`, à força com `taskkill /T /F` em 3 s. O servidor sai sozinho quando a entrada padrão fecha. (6) Todo projeto é restrito nesta fatia (R-15.8): nenhum servidor exige confiança e nada da pasta é executado; a confiança chega na fatia 16.
Alternativas descartadas: baixar o `node.exe` no preparo com endereço e hash → o pacote do npm traz os mesmos bytes, já passa pela verificação de licenças e versões e não exige rede no build; Job Object para a árvore → o `taskkill /T` e a saída pela entrada padrão bastaram na prova (D-218).
Custo de reverter: médio.
Status: vigente

## D-215 — Intermediário e canal de linguagem: uma conexão por projeto, lista fechada por direção, limites e taxa
Data: 2026-11-15
Decidido por: sessão, no desenvolvimento do C14 parte A (R-15.12, R-15.14, R-15.15, D-085 item 2, D-091 item 1)
Decisão: (1) Três canais e dois eventos (`canais.md`): `linguagem.enviar` (uma mensagem do protocolo, JSON sem cabeçalho, até `LIMITE_DA_MENSAGEM`), `linguagem.estado`, `linguagem.reiniciar`; eventos `linguagem.mensagem` e `linguagem.estadoMudou`. (2) Para o cliente do editor o intermediário (`principal/linguagem/intermediario.ts`) é o servidor do projeto: responde ao `initialize` com a soma das capacidades, guarda o texto de cada documento aberto (sincronização incremental), reparte cada pedido entre os servidores da linguagem que declararam a capacidade, junta as respostas (sugestões somadas, com os padrões de cada lista levados para os itens; o resto, a primeira não nula) e publica os problemas de todos os servidores do documento juntos, guardados por servidor (um não apaga os do outro) e com a origem. (3) Da interface só entram os métodos da lista (`initialize`, `initialized`, `shutdown`, `exit`, `didOpen`, `didChange`, `didClose`, `$/cancelRequest`, `completion`, `hover`, `signatureHelp`); fora dela, `ENTRADA_INVALIDA`, e o pedido com id ainda recebe erro (o cliente não espera o prazo). Pedido de documento leva só endereço, posição conferida e contexto. (4) Taxa por projeto: rajada de 600 e 300 mensagens por segundo; estourou, a sessão acaba, os documentos saem dos servidores e o cliente reconecta. No máximo 32 pedidos em andamento, 500 documentos, 2.000 alterações por `didChange`, 1.000 problemas e 5.000 sugestões. Texto acima de 5 MiB é aceito sem inteligência (R-15.11). Pedido em andamento é cancelado quando o documento muda (R-15.7), com prazo de 5 s; sem resposta útil, vazio. (5) Dos servidores, só `publishDiagnostics` chega à interface; os pedidos deles são respondidos no principal: `workspace/configuration` pela lista fechada da definição (o Mimic nunca lê `.vscode`, R-15.8); registro de capacidade, progresso e atualizações respondem vazio; `workspace/applyEdit` e `window/showDocument` são recusados e registrados (R-15.12, R-15.14); o resto, "método inexistente". Nada do que um servidor manda vai para o log, e o conteúdo de documento também não. (6) Texto de servidor no perfil externo (R-15.10): Markdown sem HTML ativo (o sinal de menor vira entidade fora de código), sem imagem, link só `http` e `https`, tamanhos limitados (`texto-externo.ts`); a interface passa o HTML que o cliente gera por uma lista fechada de elementos (`interface/linguagem/html-seguro.ts`).
Custo de reverter: médio — o contrato é a peça de extensão das fatias 14 a 16.
Status: vigente

## D-216 — Endereço de documento no canal: `mimic-doc://<projeto>/<pasta>/<relativo>`
Data: 2026-11-15
Decidido por: sessão, no desenvolvimento do C14 parte A (R-15.14, R-15.15, D-050, D-091 item 1)
Decisão: a interface nomeia cada documento por `mimic-doc://` com o id do projeto, o id da pasta e o relativo, cada trecho codificado; nunca caminho absoluto. O principal confere o projeto da sessão (outro projeto é `FORA_DO_PROJETO`), o relativo pelo confinamento por texto (`validarRelativo`; `..` e trecho com barra são recusados) e a pasta pelo serviço de projetos, e só então monta o `file://` que os servidores entendem (`file:///c%3A/...`, como o VS Code). Na volta, endereço de servidor é entrada não confiável: só `file://` local com letra de unidade, sem `..` nem caminho de rede, e dentro da pasta do projeto do documento que originou o pedido (no processo compartilhado, R-15.15); o que cai fora vira `mimic-fora:`, sem o caminho. Toda conta é de texto, sem tocar o disco: quem for abrir ou gravar a partir de um endereço (fatia 14) ainda passa pelo confinamento por caminho real de `arquivos/`. A pasta virtual somente leitura das bibliotecas do Mimic (R-15.15) entra na fatia 14 com id próprio.
Custo de reverter: baixo.
Status: vigente

## D-217 — Esquemas embutidos de `package.json` e `tsconfig.json`, escritos à mão
Data: 2026-11-15
Decidido por: sessão, no desenvolvimento do C14 parte A (R-15.3, R-15.9, CA-15.6)
Decisão: os dois esquemas ficam em `src/servidores/web/esquemas.ts`, com os campos de uso comum e descrições em português; marcam valor inválido, não nome desconhecido (`additionalProperties` aberto). As opções do TypeScript aceitam qualquer caixa. `tsconfig*.json` e `jsconfig*.json` aceitam comentário e vírgula sobrando; os demais `.json`, não (`.jsonc` aceita). `$schema` remoto nunca é buscado: o serviço mostra o aviso "Unable to load schema from '<endereço>': o Mimic não acessa a rede; esquema remoto ignorado." na linha dele. HTML não tem conferência na biblioteca do VS Code: só sugestões e informação.
Alternativas descartadas: copiar os esquemas do catálogo público → licenças e tamanho a conferir e manutenção fora do Mimic; ficam para quando o Eduardo pedir mais esquemas.
Custo de reverter: baixo.
Status: vigente, a confirmar pelo Eduardo (o tamanho da lista de campos)

## D-218 — Prova sem janela da inteligência de linguagem: D-083 e D-085 se sustentam para CSS, HTML e JSON; tetos e limite do CSS
Data: 2026-11-15
Decidido por: sessão, na tarefa 6 do plano 02 enxuta (C14 parte A; D-094 item 9, D-099)
Contexto: roteiros descartáveis em Node, fora do repositório, sem janela e sem Electron: o supervisor, o intermediário e o servidor "web" reais no `node.exe` embutido, montados por `build-servidores.mjs`; depois o gerente e o cliente da interface (`@codemirror/lsp-client`) ligados ao mesmo intermediário por uma API de mentira no lugar do IPC, com abas fora da tela. Máquina: i5-1334U, 15,7 GB, Smart App Control ligado.
Medido: (1) Partida (iniciando até pronto): 0,38 a 0,48 s em 12 execuções, 0,65 s na primeira de todas; do primeiro `didOpen` ao primeiro problema, 0,54 a 1,24 s; limite de R-15.7: 10 s. (2) Ida e volta: problemas de CSS (`Unknown property: 'colr'`), de `package.json` (nome fora do padrão, `private` não lógico) e de `tsconfig.json` (`strict` não lógico, `target` fora da lista) com comentário aceito; `$schema` remoto com o aviso de rede; sugestões de CSS (888 itens, 22 a 38 ms) e de HTML (`div` entre 116, 4 a 9 ms); informação ao passar o mouse em 2 ms; edição incremental fazendo o problema sumir; endereço com `..` e de outro projeto recusados; método fora da lista recusado. Pelo cliente da interface: problemas nas duas abas fora da tela em 1,5 s, contagem de 0 erros e 1 e 2 avisos, edição fora da tela sincronizada e problema sumindo, aba de Markdown sem documento, aba fechada saindo da loja. (3) Um processo, zero conexões TCP e UDP. (4) Encerrado à força: de volta com os documentos reabertos e os problemas publicados em 1,6 a 2,5 s; encerramento normal em 11 a 52 ms, nenhum processo depois; o processo do roteiro morto à força: o servidor some em 0,24 s (CA-15.17). (5) Memória privada da árvore: 45 MiB com um arquivo de cada linguagem; pico de 148 MiB com CSS de 0,2 MiB, 295 a 299 MiB com CSS de 1 MiB, 384 MiB com CSS de 2 MiB, 127 MiB com HTML de 1 MiB, 136 MiB com JSON de 1 MiB e 273 MiB com JSON de 4,9 MiB (30 pedidos de sugestão e informação). CSS de 3 MiB e de 4,9 MiB derruba o processo (limite do V8) e, como todo documento é reaberto depois da queda, ele cai em laço até "erro" e leva junto CSS, HTML e JSON de todos os projetos. (6) Atraso do laço do principal (`monitorEventLoopDelay`, percentil 95 durante 20 sugestões): 12 a 16 ms no caso comum (resposta de ~200 KiB); 13,5 ms dentro de uma regra de um CSS de 1 MiB; 39 ms (máximo 63) com a sugestão de seletor desse CSS, que lista as 40 mil classes numa resposta de 811 KiB; o caminho do principal com uma resposta sintética de 2 MiB (ler, preparar e reescrever) custou 25 a 31 ms no percentil 95. Critério da tarefa 2 do plano 02: até 50 ms com 2 MiB.
Decisão: (1) D-083 e D-085 confirmadas para esta parte: CodeMirror 6 com `@codemirror/lsp-client`, o intermediário próprio e servidores no `node.exe` embutido sustentam sugestões, problemas e informação de CSS, HTML e JSON; a supervisão fica no principal (D-085 item 7 não é acionado). A qualidade do TypeScript (vários servidores por arquivo, renomear, correções) continua a provar nas fatias 13 e 14 (D-099). (2) Teto do servidor "web": 448 MiB (pico de 299 MiB × 1,5), no lugar dos 144 MiB que estavam no código sem registro. (3) CSS, SCSS e LESS acima de 1 MiB não vão ao servidor (`limitePorLinguagem`): o arquivo continua editável, sem inteligência de CSS; voltando a caber, entra de novo. HTML e JSON seguem o limite geral de 5 MiB. (4) O servidor tira das respostas de CSS o ícone "Baseline" (imagem `data:` de cerca de 1 KiB por propriedade, que o Mimic não mostraria): a resposta de 888 sugestões caiu de 929 para 642 KiB. A limpeza de imagem do principal deixou de ter teto no destino: uma imagem `data:` longa escapava inteira (a segunda barreira, na interface, a tirava).
Alternativas descartadas: subir o teto do V8 do servidor para aceitar CSS maior → mais memória por um caso raro; deixar o CSS grande derrubar o processo → um arquivo de um projeto apagaria a inteligência de todos.
Lacunas: as medições não incluem a passagem pelo IPC do Electron nem a interface desenhando (D-158: nada com janela); o projeto real do Eduardo não foi usado (não há TypeScript nesta parte); a execução sob o Smart App Control foi a do `node.exe` iniciado por Node comum, sem registro de bloqueio conferido no log de integridade de código.
Custo de reverter: baixo.
Status: vigente; respondida pelo Eduardo em 2026-11-21 (D-249)

## D-219 — Cliente no editor: espaço de trabalho próprio, uma conexão por projeto, problemas em toda aba aberta
Data: 2026-11-15
Decidido por: sessão, no desenvolvimento do C14 parte A (R-15.1, R-15.2, R-15.13, R-15.16 a R-15.18, D-175)
Decisão: (1) Um `LSPClient` por projeto com aba de inteligência (`interface/linguagem/cliente-do-projeto.ts`), sobre `linguagem.enviar` e o evento `linguagem.mensagem`; prazo de 7 s no cliente (o intermediário responde vazio antes, em 5). O cliente acaba quando o projeto fica sem aba com inteligência; resposta `NAO_ENCONTRADO` do canal faz reconectar no máximo uma vez a cada 5 s, reabrindo todos os documentos com o texto de agora. (2) O espaço de trabalho do pacote liga cada documento a um editor e o fecha quando o editor troca de estado; com um `EditorView` só e um `EditorState` por aba (D-175), isso fecharia no servidor toda aba fora da tela. O do Mimic abre o documento quando a aba de texto editável com servidor aparece no armazém e fecha quando ela some; o texto vem do armazém, que tem o estado de toda aba. Com a aba na tela e o editor acompanhando, a sincronização é incremental (mudanças do próprio editor); mudança fora da tela (recarga do disco) troca o texto inteiro. O texto vai ao intermediário 300 ms depois da última transação, e antes de cada pedido. (3) Os problemas são tratados pelo Mimic, não pela extensão do pacote (que só desenha na aba da tela): cada `publishDiagnostics` vira `setDiagnostics` no estado da aba, na tela ou fora dela (`EstadoDoEditor.transacionar`), com as posições levadas ao texto atual; problema de versão velha é descartado. A contagem por aba vai para a loja da linguagem. (4) Na aba: sugestões do servidor com a lista do CodeMirror (Enter e Tab aceitam só com a lista aberta, Esc fecha só ela, até 10 itens à vista), informação ao passar o mouse em 400 ms com tamanho máximo e rolagem, marcas de problema na margem e sublinhado por gravidade com forma própria, tudo por tokens (`aparencia.ts`). O HTML que o cliente gera do Markdown passa por `htmlSeguro`. (5) A fábrica de estado do armazém recebe a identidade do arquivo, e a extensão de inteligência entra no estado da aba na criação; aba somente leitura não tem (R-15.11).
Limites conhecidos: "Carregando sugestões…" e "Nenhuma sugestão" (R-15.17), Esc e rolagem fechando a informação e a ajuda de parâmetros com Alt+seta (R-15.18), Ctrl+K Ctrl+I e F8 (CA-15.21) não foram feitos; nenhum servidor desta parte oferece ajuda de parâmetros.
Custo de reverter: médio.
Status: vigente

## D-220 — Barra de status da inteligência e textos que a spec não fixa
Data: 2026-11-15
Decidido por: sessão, no desenvolvimento do C14 parte A (R-15.5, R-15.6, R-15.16); textos provisórios, a confirmar pelo Eduardo
Decisão: (1) À esquerda, depois de "N arquivos não salvos": "N erros, M avisos" (singular "1 erro", "1 aviso") das abas abertas com inteligência do projeto ativo, ou "—" quando algum servidor dessas abas não está pronto ou o estado ainda não chegou; nunca some no corte por largura; sem ação nesta parte (a lista "Problemas" chega com o TypeScript). (2) À direita, junto da linguagem e saindo com ela: o pior estado dos servidores do arquivo, só em iniciando, reiniciando, erro, parado por memória e indisponível (com o motivo), com marca de forma própria (anel, círculo cheio, triângulo); é um botão que abre a lista dos servidores do arquivo no menu comum, um item por servidor: "Reiniciar <servidor> (<estado>)". A mudança para erro é anunciada ("O servidor de <servidor> parou com erro"). O aviso de memória de R-15.5 usa o nome do servidor: "O servidor de CSS, HTML e JSON foi reiniciado por uso de memória". (3) Textos: estados "parado", "iniciando", "pronto", "reiniciando", "erro", "parado por memória", "indisponível"; motivos "arquivos do servidor não encontrados" e "arquivos do servidor alterados"; "Servidores de linguagem do arquivo"; nome falado do estado "Inteligência de <linguagem>: <estado>"; nome falado do "—": "Contagem de problemas indisponível: a inteligência não está pronta"; nome do servidor "CSS, HTML e JSON". "Modo restrito" não aparece na barra nesta parte: todo projeto é restrito e nada depende de confiança (a faixa e o estado entram na fatia 16).
Custo de reverter: baixo — cada item é um texto.
Status: vigente, a confirmar pelo Eduardo

## D-221 — Empacotamento da inteligência de linguagem
Data: 2026-11-15
Decidido por: sessão, no desenvolvimento do C14 parte A (D-098, D-085)
Decisão: `npm run build` monta `linguagem/` nos dois artefatos (`construirServidores`, depois do build de cada um); `npm run empacotar` põe a pasta inteira fora do asar (`unpackDir: 'linguagem'`), ao lado dos binários que já saíam. O principal requer `vscode-languageserver-textdocument` (sem dependências), que entra no pacote pela varredura de `require` já existente; o servidor "web" leva tudo dentro de `web.cjs` (cerca de 2,7 MB) e o `node.exe` tem 94 MB: a cópia de uso diário cresce cerca de 97 MB. Servidor novo escrito pelo Mimic entra em `SERVIDORES_PROPRIOS`; servidor de terceiros (TypeScript, YAML, Python, Tailwind) ganha, na fatia dele, a cópia da pasta do pacote para `linguagem/` com o hash de cada arquivo no inventário. Nenhuma instalação foi rodada.
As licenças dos pacotes que vão dentro de `web.cjs` são copiadas para `linguagem/licencas/` (MIT exige o aviso junto das cópias).
Pendência: faltam o texto da licença do Node.js (o pacote `node-win-x64` não traz o `LICENSE`) e o de `@vscode/l10n` (o pacote só declara MIT, sem arquivo); e a tela "Sobre" ainda não mostra nenhum deles (D-185).
Custo de reverter: baixo.
Status: vigente

## D-222 — TypeScript e JavaScript parados: falta o `typescript-language-server`
Data: 2026-11-15
Decidido por: sessão, no desenvolvimento do C14 parte B (fatia 13; D-083, D-085 item 5, plano 02)
Contexto: a D-083, a D-085 e o plano 02 fixam o TypeScript 6 pelo `typescript-language-server` 6.0.3 e o TypeScript 7 pelo servidor nativo. Em `node_modules` há só o `typescript` 6.0.3, como dependência de desenvolvimento (D-095); nem o `typescript-language-server` nem o TypeScript 7 estão lá. A regra da sessão é não instalar pacote.
Decisão: TypeScript, TSX, JavaScript e JSX ficam sem servidor nesta parte; nada foi instalado. `linguagemDoProtocolo` não ganhou as extensões, para nenhuma aba de TypeScript mostrar "iniciando" de um servidor que não existe. O resto da fatia 13 que não depende do servidor foi feito (D-223 a D-225).
Alternativas para o Eduardo: (a) instalar `typescript-language-server` 6.0.3 e passar `typescript` a dependência de produção, como as decisões pedem (o servidor cria o `tsserver` por `fork`, que no `node.exe` embutido roda o próprio `node.exe`; falta conferir no código dele como desligar os plugins do `tsconfig` e prender o `tsserver` ao embutido); (b) um servidor próprio do Mimic sobre a API de serviço de linguagem do `typescript` (sem `tsserver`, sem plugins: a API não os carrega), no molde do servidor "web", sem pacote novo, ao custo de escrever e manter a ponte do protocolo (sugestões com importação automática, informação, ajuda de parâmetros e problemas nesta fatia; definição, referências, renomear e correções na 14). A (b) muda a D-083 e volta a ele.
Custo de reverter: baixo (nada foi feito no caminho do servidor).
Status: resolvida pela D-226 (alternativa (a), autorizada pelo Eduardo em 2026-11-15: "instalar o que a inteligência de linguagem precisar"); o TypeScript 7 ficou para a fatia 14 (D-229)

## D-223 — Modo restrito como estado do projeto, com o ponto de extensão da confiança
Data: 2026-11-15
Decidido por: sessão, no desenvolvimento do C14 parte B (R-15.6, R-15.8, R-03.13, D-085 item 4, D-214 item 6)
Decisão: (1) O supervisor recebe `confiavel(projetoId)` (fatia 16: faixa, diálogo e lista de pastas); sem ela todo projeto é restrito, e quem a passar responde sempre não para o Mimic iniciado como administrador. (2) Servidor com `exigeConfianca` em projeto restrito não chega a montar a linha de comando: fica "indisponível: modo restrito" (motivo novo `modo-restrito`), conferido antes e de novo depois da verificação dos arquivos. Servidor compartilhado que exigisse confiança nunca inicia. É a primeira barreira dos canários do TypeScript, do ESLint e do Tailwind; a segunda é a definição de cada um, que nunca aponta para nada da pasta. (3) `confiancaMudou(projetoId)`: revogada, os servidores que exigem confiança encerram à força na hora (CA-15.7, 2 s); concedida, voltam a "parado" e iniciam se há documento. (4) `linguagem.estado` e `linguagem.estadoMudou` levam `restrito` do supervisor. A barra de status mostra "Modo restrito" à esquerda, depois da contagem, sempre que o projeto ativo é restrito, sem ação até a fatia 16; o estado é pedido ao ativar o projeto, sem esperar aba com inteligência, e o pedido não inicia servidor.
Custo de reverter: baixo.
Status: vigente; o texto e a posição na barra a confirmar pelo Eduardo

## D-224 — Lista "Problemas" numa aba especial
Data: 2026-11-15
Decidido por: sessão, no desenvolvimento do C14 parte B (R-15.2, R-15.16, CA-15.2)
Decisão: (1) A lista é uma aba especial do editor (`tipo: 'problemas'`, sem arquivo, como a das configurações), uma por projeto, aberta pelo clique na contagem da barra (que vira botão); na visão Terminal a visão passa a Editor, como ao abrir arquivo. (2) Os itens vêm da loja da linguagem, a cada publicação do servidor: linha e coluna no texto da aba quando o problema chegou, gravidade, mensagem e origem; dicas (gravidade 4) não entram. Ordem: erros, avisos e informação, depois arquivo (o relativo, ordem natural) e linha. Fechar a aba de um arquivo tira os itens dele. (3) Clique ou Enter ativa a aba do arquivo, põe o cursor no ponto com a linha no meio e o foco no texto; setas, Home e End andam na lista. (4) Textos da spec: "Problemas", "Problemas dos arquivos abertos", "Nenhum problema nos arquivos abertos"; o nome falado dos itens e da contagem é provisório.
Custo de reverter: baixo.
Status: vigente; textos provisórios a confirmar pelo Eduardo

## D-225 — Teclas e avisos da inteligência que o `@codemirror/lsp-client` não traz
Data: 2026-11-15
Decidido por: sessão, no desenvolvimento do C14 parte B (R-06.8, R-15.17, R-15.18, CA-15.21, CA-D.11; fecha os limites da D-219)
Decisão: `interface/linguagem/teclas-da-inteligencia.ts`, no estado de toda aba com inteligência. (1) Ctrl+Espaço é desta camada: com o pior servidor da aba parado, iniciando, reiniciando ou sem estado ainda, mostra "Carregando sugestões…" junto do cursor; senão pede as sugestões e, se o pedido termina sem item, mostra "Nenhuma sugestão". O aviso some na próxima tecla ou movimento. (2) Esc em ordem: lista de sugestões, ajuda de parâmetros, informação (a do mouse, a de Ctrl+K Ctrl+I e o aviso); sem nada aberto, segue para a barra de localizar. O pacote não exporta como fechar a ajuda de parâmetros: ela fica num compartimento, que o Esc esvazia e reconstrói. (3) A informação fecha ao rolar (já fechava ao digitar). (4) Ctrl+K Ctrl+I abre a informação no cursor pelo `activateHover` do CodeMirror: a caixa do servidor e a do problema, as mesmas do mouse, até a próxima edição, movimento ou Esc. (5) F8 e Shift+F8: próximo e anterior problema do arquivo, dando a volta (`nextDiagnostic` do `@codemirror/lint`). (6) Ctrl+Shift+Espaço abre a ajuda de parâmetros; Alt+seta para cima e para baixo troca a assinatura só com ela aberta (sem ela, Alt+seta continua movendo a linha). Parâmetro atual em negrito e sublinhado.
Riscos: dependem de detalhes do pacote 6.3.0 (a classe `cm-lsp-signature-tooltip` é o sinal de ajuda aberta); com a caixa do servidor e a do problema no mesmo ponto, as duas podem se sobrepor (nada foi visto com a janela, D-158); nenhum servidor de hoje oferece ajuda de parâmetros, então ela não foi exercitada.
Custo de reverter: baixo.
Status: vigente

## D-226 — TypeScript e JavaScript pelo `typescript-language-server` 6.0.3 com o `typescript` 6.0.3 do Mimic, em modo restrito
Data: 2026-11-15
Decidido por: Eduardo autorizou instalar o que a inteligência precisar (2026-11-15, alternativa (a) da D-222); a forma, a sessão no C14 parte C (fatia 13; R-15.3, R-15.4, R-15.8, R-15.9, D-083, D-085)
Decisão: (1) Pacotes: `typescript-language-server` 6.0.3 (Apache-2.0, sem dependências, um arquivo `lib/cli.mjs`, sem script de instalação: só `prepare`, que o npm não roda em pacote do registro), publicado em 2026-11-02, 13 dias antes da instalação, abaixo das duas semanas da regra; mantido por ser a versão que a D-085 e o plano 02 fixam, como o vitest e o playwright na D-095 (a 6.0.2, de 2026-10-09, é a alternativa dentro da regra). O `typescript` 6.0.3 (Apache-2.0, de 2026-04-16) passa de desenvolvimento a produção, na mesma versão que o lint e os tipos usam. (2) O build copia para `linguagem/ts/`: `servidor/` (o `cli.mjs`, o `package.json` e a licença), `typescript/` (só o que o tsserver carrega: `tsserver.js`, `_tsserver.js`, `typescript.js`, `watchGuard.js`, as 108 declarações `lib*.d.ts`, o `package.json`, a licença e os avisos de terceiros; sem `tsc`, sem o instalador de tipos e sem traduções) e `restrito/` (o tsserver do Mimic, `src/servidores/ts/tsserver.cjs`, e um `package.json` com a versão do `typescript`): 120 arquivos, 14 MB. O inventário ganha `terceiros`, com o hash de cada arquivo pelo caminho relativo; o principal confere todos antes da sessão, e servidor cuja pasta falta fica "indisponível: arquivos do servidor não encontrados" (`terceiro` na definição). (3) Um processo por projeto (escopo `projeto`), no `node.exe` embutido. O servidor cria o tsserver com `fork` sem `execPath`, então o tsserver roda no mesmo `node.exe` (conferido na árvore de processos da prova), com o ambiente limpo que o supervisor montou mais o `NODE_PATH` que o servidor põe, apontando para `linguagem/ts`. Sem o modelo de permissões do Node: o tsserver lê a pasta do projeto e as de cima (tipos), roda o vigia de pastas como processo filho no Windows, e o `fork` recebe `execArgv` próprio, por onde as permissões não passariam. (4) Modo restrito, opção por opção (o que cada uma faz está na definição em `inventario.ts`): `tsserver.path` absoluto para o tsserver do Mimic (com ele válido, o servidor nunca procura o `typescript` da pasta); o tsserver do Mimic tira do TypeScript a função de carregar módulo antes de ele começar, e nenhuma extensão carrega, do `tsconfig`, global ou pedida pelo servidor; `plugins` vazio (sem `--globalPlugins` nem `--pluginProbeLocations`); sem `--allowLocalPluginLoads` (o servidor não tem como pedir); `disableAutomaticTypingAcquisition` (sem instalador de tipos e sem `npm`); sem `npmLocation`, sem registro e sem `TSS_DEBUG`; `workspace/configuration` vazio. (5) Um tsserver por projeto (`useSyntaxServer: never`) e o teto de 3 GiB do V8 no tsserver (`maxTsServerMemory`, o padrão do VS Code).
Alternativas descartadas: (b) da D-222, servidor próprio sobre a API do `typescript` → código a manter e muda a D-083; o tsserver original do `typescript` → a prova mostrou extensão do `tsconfig` carregada de um `node_modules` numa pasta acima do Mimic (a resolução de módulos sobe até a raiz do disco e nenhuma opção desliga isso); dois tsservers por projeto (o padrão do servidor) → cerca de 140 MiB a mais por projeto sem ganho medido.
Custo de reverter: médio.
Status: vigente; respondida pelo Eduardo em 2026-11-21 (D-249)

## D-227 — Importação automática: `completionItem/resolve` pela ficha do intermediário
Data: 2026-11-15
Decidido por: sessão, no C14 parte C (R-15.1, R-15.15, R-15.17)
Contexto: o servidor de TypeScript manda a sugestão de um símbolo de outro arquivo sem a importação; ela vem no `completionItem/resolve`. O `@codemirror/lsp-client` 6.3.0 não faz esse pedido e só aplica `additionalTextEdits` que já vêm na lista.
Decisão: (1) O intermediário troca o `data` de cada sugestão por uma ficha (`{ mimic: n }`) e guarda o original, com o servidor e o documento, até a próxima lista; servidor sem `resolveProvider` perde o `data` (a interface nunca vê o que o servidor guarda ali, que pode ter caminho absoluto). `completionItem/resolve` entra na lista de métodos da interface: vai só ao servidor da ficha, com o `data` guardado, e volta só com as edições conferidas campo a campo (até 100, texto de até 10 mil caracteres); ficha que não existe mais, documento fechado ou servidor fora de "pronto" respondem nulo. Não é cancelado quando o documento muda. A fachada declara `resolveProvider`. (2) Na interface, `importacao-automatica.ts` substitui `serverCompletion()`: usa a fonte do pacote e troca a aplicação das opções com ficha. O texto entra na hora; a importação entra quando o servidor responde, levada ao texto de agora pelas mudanças feitas desde a aceitação (um campo do estado da aba). Trecho que a pessoa já mexeu não é sobrescrito. O cliente do Mimic guarda a última lista recebida para ligar cada opção ao item.
Limites: trocar de aba antes da resposta deixa a sugestão sem a importação; as edições são calculadas no texto de antes da aceitação, que é o que o servidor conhece se a sincronização ainda não saiu (a importação fica acima do cursor, onde a digitação não mexe); a documentação da sugestão, que também vem no `resolve`, não é pedida.
Custo de reverter: baixo.
Status: vigente

## D-228 — Prova sem janela do servidor de TypeScript: números, teto e canários
Data: 2026-11-15
Decidido por: sessão, no C14 parte C (D-094 item 9, D-218)
Contexto: roteiros descartáveis em Node, apagados depois, sem janela e sem Electron: o supervisor, o intermediário, a verificação dos arquivos e o inventário reais, e a pasta `linguagem/` montada por `build-servidores.mjs`; para a importação, também o cliente da interface (`LSPClient` do Mimic e a fonte com importação) sobre um estado do CodeMirror sem `EditorView`. Projetos de teste gerados fora do repositório; o projeto grande é o próprio repositório do Mimic, só leitura. Máquina: i5-1334U, 15,7 GB.
Medido: (1) Partida (iniciando até pronto) de 0,5 a 1,4 s; primeiro problema (o erro de tipo) de 1,5 a 2,5 s depois do `didOpen` no projeto pequeno e de 7,6 a 8,6 s no repositório; primeira sugestão a frio de 2,2 a 2,7 s (pequeno) e de 8,3 a 9,9 s (repositório); o erro corrigido some em 0,4 s. (2) Sugestão de membros (`pedido.`, `sup.`) a quente: percentil 95 de 3 a 4 ms nos dois projetos; lista global no repositório (5.000 itens, o teto do intermediário, 489 KiB): 0,6 s no percentil 95 parado num ponto e 1,1 a 1,2 s andando por 30 pontos diferentes; atraso do laço do roteiro (o principal) de 16 a 19 ms no percentil 95, máximo de 30 ms. (3) Importação: `somarTotal` sugerido de `./pedido`, `resolve` em 27 a 38 ms com a edição `, somarTotal` na linha da importação; pelo cliente da interface, aceitar e digitar `(` antes da resposta deu `import { criarPedido, somarTotal } from './pedido';` e `somarTotal(`. Informação e ajuda de parâmetros (`criarPedido(id: number, cliente: string, total?: number): Pedido`, parâmetro 0) responderam. (4) Árvore: o servidor e o tsserver no `node.exe` de `linguagem/`, o tsserver pelo `restrito/lib/tsserver.js`; zero conexões TCP e UDP. (5) Encerramento normal em 14 a 20 ms, nada sobra; tsserver encerrado à força: o servidor sai junto, o supervisor reinicia e os problemas voltam em 2,4 a 2,5 s, sem tocar o servidor do outro projeto; servidor encerrado à força sem a árvore: o tsserver sai sozinho em 1 s; quatro quedas seguidas levam a "erro" e "Reiniciar" volta; o processo do principal morto à força: nada sobra em 1 s. Dois projetos têm processos separados; com tempos reduzidos, o projeto inativo e o ocioso encerram e o inativo volta ao reativar. Com o teto reduzido a 150 MiB, a primeira passagem reinicia com a marca e a segunda para ("parado por memória"): a medida pega o tsserver, que é filho do servidor. (6) Memória da árvore (pico, amostras a cada 0,5 s, 30 pedidos de sugestão e informação): 307 a 309 MiB no projeto pequeno e de 1.436 a 1.953 MiB no repositório, com um tsserver; com dois (o padrão do servidor), 448 a 451 MiB no pequeno. (7) Canários, com controle positivo: com a definição do inventário, nenhum dos três aparece (extensão do `tsconfig` em `node_modules` do projeto, extensão num `node_modules` acima da pasta `linguagem/`, e `node_modules/typescript` adulterado com `.vscode/settings.json` apontando para ele); o `tsconfig` também declara uma extensão com `..` no nome, que o próprio TypeScript recusa (só nome de pacote), sem canário próprio. Trocando só o tsserver pelo original do `typescript`, a extensão de cima carrega; sem `tsserver.path`, o servidor usa o `typescript` adulterado; com a extensão do projeto pedida pelo servidor (`plugins`), o tsserver do Mimic não a carrega e o original carrega.
Decisão: (1) D-083 e D-085 confirmadas para TypeScript e JavaScript nesta parte. (2) Teto do servidor de TypeScript: 2.930 MiB (pico de 1.953 MiB × 1,5), por processo de projeto. (3) Cinco projetos como os medidos (o repositório e quatro pequenos) ficam em cerca de 3,2 GB, dentro dos 4 GB do plano 02.
Lacunas: nada passou pelo IPC do Electron nem pela interface desenhando (D-158); o projeto real do Eduardo não foi usado; o log de integridade de código não foi conferido (CA-15.23); a lista global grande passa perto de 1 s.
Custo de reverter: baixo.
Status: vigente; respondida pelo Eduardo em 2026-11-21 (D-249)

## D-229 — TypeScript 7 nativo fica para a fatia 14
Data: 2026-11-15
Decidido por: sessão, no C14 parte C (R-15.9, D-083, D-085 item 5, plano 02)
Contexto: a R-15.9 manda embutir as versões 6 e 7 e usar a do mesmo número maior do projeto; o critério do TypeScript 7 (CA-15.26) fecha na fatia 14 pelo índice, e nenhum critério da fatia 13 o exige. O TypeScript 7 publicado é o próprio pacote `typescript` na 7.0.2 (2026-07-08, a `latest`, Apache-2.0), com o compilador nativo num pacote por plataforma (`@typescript/typescript-win32-x64`, cerca de 28 MB): embutir os dois exige um apelido no npm, um executável compilado que precisa da prova do Smart App Control (D-044, CA-15.23), o comando do servidor nativo descoberto e registrado (plano 02, tarefa 1) e a escolha da versão pelo projeto, que também é da fatia 14.
Decisão: nada do TypeScript 7 foi instalado; todo projeto usa o 6 embutido. Fica para a fatia 14, junto de CA-15.26.
Custo de reverter: baixo.
Status: vigente; na fatia 14 continua pendente (D-238)

## D-230 — Pasta virtual das bibliotecas e destino fora do projeto
Data: 2026-11-15
Decidido por: sessão, no C14 parte D (fatia 14; R-15.14, R-15.15, D-216)
Decisão: (1) Destino de navegação dentro da pasta `linguagem/` do Mimic, numa declaração (`.d.ts`, `.d.mts`, `.d.cts`), vira `mimic-lib://<relativo>`; o texto vem pelo método `mimic/biblioteca` do canal (lido em `arquivos/apoio-da-linguagem.ts`, confinado à pasta, até 5 MiB) e abre numa aba de texto somente leitura (motivo `biblioteca`, pasta `:biblioteca`) com a faixa "Arquivo de biblioteca: somente leitura", sem inteligência, sem gravar nem recarregar. (2) Outro arquivo local fora do projeto vira `mimic-fora:` seguido do caminho, só nas respostas de navegação, para a mensagem "A definição fica fora do projeto: <caminho>"; a interface nunca o usa como endereço. Nos demais pedidos continua `mimic-fora:` sem nada.
Custo de reverter: baixo.
Status: vigente; mostrar o caminho de fora na interface a confirmar pelo Eduardo

## D-231 — Navegação e referências
Data: 2026-11-15
Decidido por: sessão, no C14 parte D (R-15.2, R-15.19, CA-15.3, CA-15.16, CA-D.12, CA-D.13)
Decisão: (1) `definition`, `typeDefinition`, `implementation` (5 s) e `references` (30 s) entram na lista do intermediário; as respostas de vários servidores somam-se e chegam como locais limpos (`{ uri, range }`). (2) F12 e Ctrl+clique vão à definição, Ctrl+F12 à implementação; "Ir para o tipo" fica só no menu (a spec não dá tecla). Um destino abre o arquivo na linha pelo caminho normal de abrir; vários abrem a aba "Referências de <símbolo>" (uma por projeto, a busca nova a substitui), agrupada por arquivo com linha e trecho. (3) O trecho de cada referência vem do documento aberto no intermediário ou, sem aba, do disco (até 200 arquivos por busca). (4) Alt+Esquerda e Alt+Direita andam num histórico de até 50 pontos, só quando há histórico. (5) O prazo do cliente passa a 32 s, porque o `@codemirror/lsp-client` tem um só; o intermediário continua respondendo em 5 s os pedidos curtos.
Custo de reverter: baixo.
Status: vigente

## D-232 — Aplicador único em duas metades
Data: 2026-11-15
Decidido por: sessão, no C14 parte D (R-15.12, D-085 item 3, CA-15.4, CA-15.12, CA-15.13, CA-15.25)
Decisão: (1) Principal (`linguagem/aplicador.ts`): toda edição vinda de servidor como resposta (renomear, correções, organizar) é conferida antes de chegar à interface: só edição de texto em documento do projeto do pedido, faixas válidas, ordenadas e sem sobreposição, até 1.000 arquivos e 12 MiB de texto novo; criar, renomear e apagar arquivo e destino fora do projeto viram recusa, com o que mostrar. (2) Interface (`linguagem/aplicador-de-edicoes.ts`): com recusa, nada é aplicado e a mensagem lista as recusas; acima de 100 arquivos, a contagem; com mais de um arquivo, o diálogo (os de `node_modules` marcados, quantos sem aba, marcação acima de 20); depois abre os destinos sem aba em abas novas sem trocar a ativa, pelo caminho normal de abrir (confinado pelo caminho real), confere cada aba (editável, sem conflito, não apagada, sem falha) e, no renomear, que cada faixa ainda tem o nome antigo; qualquer falha fecha as abas abertas para isto e nada muda. Passou, cada aba recebe a parte dela numa transação (um passo de desfazer por aba, `editar` do armazém). (3) Com o salvamento automático ligado, cada aba é gravada na hora pelo caminho normal e a mensagem lista gravados e não gravados se algum falhar; desligado, ficam sujas. O fim de linha é o da gravação normal (por linha, D-171).
Limites: arquivo preso por outro programa ou com o atributo somente leitura só aparece na gravação (R-15.12 quer antes); a marca dos ignorados pelo git no diálogo não foi feita.
Custo de reverter: médio.
Status: vigente

## D-233 — Correções rápidas, organizar importações e formatar
Data: 2026-11-15
Decidido por: sessão, no C14 parte D (R-15.2, R-15.19, R-15.20, CA-15.5, CA-D.9, CA-D.14)
Decisão: (1) `codeAction` só com `only` da lista fechada (`quickfix`, `source.organizeImports`); os problemas do contexto são os que o próprio servidor publicou, guardados no intermediário (o código numérico fica número); só correções que trazem a edição chegam (refatoração por comando precisaria de `applyEdit`, que é recusado). Ctrl+ponto abre o menu das correções no cursor (a preferida primeiro; vazio, "Nenhuma correção disponível aqui"); a lâmpada aparece na margem da linha do cursor quando a linha tem problema. Organizar importações aplica a primeira correção desse tipo; tecla Shift+Alt+O (a spec não fixa). (2) Formatar (`formatting`, 5 s): projeto com Prettier (arquivo de configuração na raiz ou `prettier` no `package.json` da raiz) responde o erro -32901 e a mensagem da spec; sem formatador, "Não há formatador para <linguagem>"; a resposta descartada se o texto mudou; aplicada numa transação só (um Ctrl+Z).
Custo de reverter: baixo.
Status: vigente; respondida pelo Eduardo em 2026-11-21 (D-249)

## D-234 — Servidor "web" na fatia 14
Data: 2026-11-15
Decidido por: sessão, no C14 parte D (R-15.2, D-085 item 5)
Decisão: o servidor próprio passa a formatar CSS, SCSS, LESS, HTML e JSON e a responder definição, referências, renomear e correções no CSS, SCSS e LESS, dentro do próprio documento (as bibliotecas do VS Code não conhecem outros arquivos). Sem preparo de renomear: a interface usa a palavra do cursor.
Custo de reverter: baixo.
Status: vigente

## D-235 — Renomear no TypeScript troca o nome em todos os arquivos
Data: 2026-11-15
Decidido por: sessão, no C14 parte D (R-15.2, R-15.12, CA-15.4)
Contexto: com o padrão do servidor, renomear um símbolo importado criava apelido só no arquivo (`soma as somar`).
Decisão: `preferences` do servidor com `providePrefixAndSuffixTextForRename: false` (o nome muda em todos os arquivos, inclusive em propriedade abreviada) e `allowRenameOfImportPath: false` (seria renomear arquivo).
Custo de reverter: baixo.
Status: vigente; respondida pelo Eduardo em 2026-11-21 (D-249)

## D-236 — Textos da fatia 14 que a spec não fixa
Data: 2026-11-15
Decidido por: sessão, no C14 parte D; provisórios, a confirmar pelo Eduardo
Decisão: os da seção "C14 parte D" de `textos.ts`: motivos de item desabilitado ("Sem inteligência para este arquivo", "Aba somente leitura"), "Buscando referências…", "Renomeando…", "Nenhuma importação a organizar", "A inteligência não respondeu a tempo", "Não foi possível abrir o arquivo de biblioteca", "Aplicar "<correção>" em N arquivos?", "N arquivos sem aba serão abertos e alterados.", a mensagem acima de 100 arquivos, "Nada foi alterado. <arquivo>: <motivo>" e "Gravados: …. Não gravados: …".
Custo de reverter: baixo.
Status: vigente; respondida pelo Eduardo em 2026-11-21 (D-249)

## D-237 — Prova sem janela da fatia 14
Data: 2026-11-15
Decidido por: sessão, no C14 parte D (D-158, D-218, D-228)
Contexto: dois roteiros descartáveis em Node, apagados depois, sem Electron e sem janela: o supervisor, o intermediário e os servidores reais da pasta `linguagem/` do build; o segundo também com o armazém do editor e o aplicador da interface sobre estados do CodeMirror sem `EditorView`, e uma porta de editor que lê e grava com as funções de bytes e fins de linha do principal.
Medido: definição de símbolo importado em `b.ts` (2 a 14 ms); `Array` e `console` em `mimic-lib://ts/typescript/lib/…` (8 locais para `Array`), `lib.es5.d.ts` lida pelo `mimic/biblioteca` (218.972 caracteres), `..` e `.cjs` recusados; tipo e implementação; referências de `soma` em 3 arquivos com trecho, um sem aba lido do disco (5 a 14 ms); preparo de renomear (2 a 4 ms); renomear em 3 arquivos (3 a 5 ms); formatar (21 ms); "Add import from "./c"" como correção preferida (4 a 19 ms); organizar importações (7 ms); CSS formatar, renomear, definição e referências de variável (0 a 4 ms); Prettier no `package.json` recusa formatar; edições hostis (fora, rede, apagar, criar, sobreposição) recusadas com o motivo. Pelo aplicador: renomear em a.ts (aba), b.ts (CRLF, sem aba) e m.ts (misto, sem aba) sem trocar a aba ativa, desfazer numa aba só desfaz a dela, 3 gravações, CRLF e misto mantidos byte a byte; 6 arquivos com falha injetada no f3: os outros 5 gravados, f3 com o texto novo e "falha ao salvar"; aba em conflito recusa tudo sem mudar nenhum texto; arquivo sem aba alterado por fora entre o pedido e a aplicação recusa tudo e fecha as abas abertas para isso; formatar e organizar num CRLF dão só os bytes esperados, numa gravação. CA-15.15: o erro aparece em A 2,7 s depois de mudar B no disco e some em 0,1 a 2,8 s; CA-D.10: `tsconfig` sem DOM faz o erro de `console` aparecer em 2,7 s (o tsserver vigia os arquivos sozinho).
Lacunas: nada passou pelo IPC nem pela interface desenhando (D-158): campo de renomear, diálogo, menu de correções, lâmpada, Ctrl+clique e as abas novas não foram vistos; arquivo preso e somente leitura não exercitados; o servidor de teste hostil (CA-15.12, CA-D.17) ainda não existe.
Custo de reverter: baixo.
Status: vigente

## D-238 — TypeScript 7 continua pendente na fatia 14
Data: 2026-11-15
Decidido por: sessão, no C14 parte D (R-15.9, CA-15.26, D-229)
Decisão: não feito. Exige pacote novo (o `typescript` 7 por apelido no npm, ao lado do 6, e o binário nativo `@typescript/typescript-win32-x64`, com a prova do Smart App Control), e a regra desta tarefa é não instalar. CA-15.26 e a escolha da versão pelo projeto voltam ao Eduardo.
Custo de reverter: baixo.
Status: resolvida pela D-241 (o Eduardo autorizou baixar o que a inteligência precisar)

## D-239 — YAML pelo `yaml-language-server` 2.0.0 num processo próprio, sem rede nem esquema
Data: 2026-11-15
Decidido por: sessão, no C14 parte E (fatia 15; R-15.3, R-15.8, R-15.9, CA-15.6, D-085 item 5)
Decisão: (1) O Mimic monta o pacote num arquivo só (`src/servidores/yaml/index.ts` → `linguagem/yaml.cjs`, em `SERVIDORES_PROPRIOS`), repetindo o `server.js` dele com três trocas: todo pedido de esquema é recusado (remoto, de arquivo ou do editor), com o aviso na linha; o `request-light` (cliente HTTP do catálogo de esquemas e do armazém do Kubernetes) vira `sem-rede.ts` no build, por apelido; sem telemetria e sem traduções do disco (inglês). (2) Processo compartilhado próprio, sob o modelo de permissões do Node como o "web" (leitura só de `linguagem/`, sem escrita nem processo filho), e não dentro do "web" como dizia a D-085: o pacote registra os próprios tratadores na conexão, e uma queda de YAML não leva CSS, HTML e JSON junto. (3) Configuração por lista fechada: validar, informação, sugestões e formatar ligados; catálogo e armazém do Kubernetes desligados; nenhum esquema. Extensões `.yaml` e `.yml`. (4) Teto provisório de 448 MiB (o do "web") e `--max-old-space-size=256`, sem limite próprio de documento, até a medição no fim.
Alternativas descartadas: copiar a pasta do pacote como servidor de terceiros → dezenas de pacotes aninhados para listar e o cliente HTTP junto; usar só a biblioteca de serviço dentro do "web" → reescrever a ponte que o pacote já traz.
Custo de reverter: baixo.
Status: vigente; o teto e a falta de limite de documento a confirmar pela medição

## D-240 — Python pelo `basedpyright` 1.40.2 sem interpretador
Data: 2026-11-15
Decidido por: sessão, no C14 parte E (fatia 15; R-15.8, R-15.9, CA-15.6)
Decisão: (1) Servidor de terceiros `python` (`linguagem/python/servidor/`): `langserver.index.js`, `dist/pyright-langserver.js` e a biblioteca padrão do typeshed (753 arquivos); sem os tipos de terceiros do typeshed (`stubs/`, cerca de 4.600 arquivos, acima do teto de 1.000 por servidor conferido) e sem a linha de comando. (2) Um processo por projeto no `node.exe` embutido, com `--permission`: leitura de `linguagem/` e da pasta do projeto, `--allow-worker` (a análise usa linhas de execução), sem escrita e sem processo filho, então o `basedpyright` não consegue executar o `python` para achar os pacotes do ambiente; o PATH limpo também não tem `python`. (3) Configuração por lista fechada: sem `pythonPath` nem `venvPath`, só arquivos abertos, modo `standard` (o `recommended` do `basedpyright` marca muito mais), mensagens de registro só de erro. Extensões `.py` e `.pyi`. (4) Teto provisório de 1.536 MiB até a medição.
Limite: o `pyrightconfig.json` ou o `pyproject.toml` do projeto continuam valendo; com `venv` ou `extraPaths` apontando para dentro da pasta, os pacotes desse ambiente são lidos (nunca executados). Ignorar o arquivo do projeto perderia as regras dele; volta ao Eduardo.
Custo de reverter: baixo.
Status: vigente; respondida pelo Eduardo em 2026-11-21 (D-249)

## D-241 — TypeScript 7 pelo `tsc.exe` nativo, escolhido pela versão do projeto
Data: 2026-11-15
Decidido por: Eduardo autorizou baixar o que a inteligência precisar; a forma, a sessão no C14 parte E (R-15.9, CA-15.26, D-229, D-238)
Decisão: (1) Pacote `@typescript/typescript-win32-x64` 7.0.2 (Apache-2.0, publicado em 2026-07-08, sem script de instalação, só `os: win32` e `cpu: x64`), dependência de produção em versão exata. Sem o pacote `typescript` 7: o lançador dele em Node só acha e executa o `tsc.exe`, e no npm ele exigiria apelido ao lado do 6 e os 20 pacotes de plataforma no lock. (2) Servidor de terceiros `ts7` (`linguagem/ts7/typescript/`: `tsc.exe`, as 108 declarações `lib*.d.ts`, licença e avisos). (3) A definição `ts` continua uma só: o supervisor lê o número maior do TypeScript do projeto antes de montar o comando (`versaoMaiorDoTypeScript` em `arquivos/apoio-da-linguagem.ts`: a versão instalada em `node_modules\typescript\package.json`, ou a faixa do `package.json` da raiz; só leitura, pelo caminho real dentro do projeto). Versão 7 com a pasta `ts7` conferida usa `tsc.exe --lsp --stdio`; qualquer outra (inclusive 5 e anteriores, e sem TypeScript) usa o 6. A versão é lida a cada início do servidor, então "Reiniciar" pega a troca. (4) Modo restrito do 7: executável do Mimic com hash conferido, o 7 não carrega extensões em JavaScript, aquisição de tipos desligada por `disableAutomaticTypeAcquisition` nas seções `typescript`, `javascript` e `js/ts` (o 6 ignora a chave) e sem `npm` no PATH limpo. (5) Smart App Control, só lendo: `VerifiedAndReputablePolicyState` é 0 (desligado) nesta máquina; o `tsc.exe` tem assinatura Authenticode válida da Microsoft Corporation (emissor Microsoft Code Signing PCA 2024), SHA-256 `f9ecfbdc…b2c7`. O binário não foi iniciado; a prova com o controle ligado fica para o fim (CA-15.23).
Lacunas: a linha de comando `--lsp --stdio` vem da documentação do servidor nativo e das cadeias do binário, sem execução; o teto é o do 6 até medir o 7; o aviso "TypeScript 5 do projeto fora da faixa suportada: usando a versão 6" na barra (CA-15.26) não foi feito (exige campo novo no estado do servidor).
Custo de reverter: baixo.
Status: vigente; a linha de comando e o teto a confirmar no fim

## D-242 — PowerShell só com realce na fatia 15
Data: 2026-11-15
Decidido por: sessão, no C14 parte E (R-15.8, CA-15.6)
Decisão: nenhum servidor de PowerShell entra: R-15.8 manda só realce em modo restrito até a matriz de canários mostrar que pode mais, e todo projeto é restrito até a fatia 16. O PowerShellEditorServices roda no `pwsh` da máquina, que carrega perfis e módulos do usuário, e exige o pacote baixado no preparo com endereço e hash (D-085 item 5). Ficam para a fatia 16 ou depois: o download e o inventário dele, a definição com `exigeConfianca`, o motivo "indisponível: PowerShell 7 não encontrado" em `MOTIVOS_DE_INDISPONIVEL`, a telemetria e a verificação de atualização desligadas (R-15.9) e a linha na matriz de canários.
Custo de reverter: baixo.
Status: vigente

## D-243 — Confiança na pasta: guardada pela chave real nos dados do Mimic, faixa, diálogo e revogar
Data: 2026-11-15
Decidido por: sessão, no C14 parte F (fatia 16; R-15.8, R-07.3, R-01.11, RG-5, CA-15.7, CA-D.5, D-085, D-089 item 1, D-223)
Decisão: (1) A confiança fica em `projetos.json`, na pasta do projeto: `confianca { chave, desde }`, com a chave canônica (caminho real) da verificação no momento de "Confiar". Vale só se a pasta está disponível e a chave verificada agora é a mesma: subpasta, pasta-mãe, "Localizar" para outro lugar ou junção que passou a apontar para outra pasta começam restritas. Campo opcional com `.catch`: ausente ou inválido é "não confiável", sem subir o formato (continua 4). O projeto ganha `manterRestrito` (a faixa não volta). "Remover da lista" apaga os dois; "Fechar" guarda. (2) Canais novos `projetos.confiar`, `projetos.revogarConfianca` e `projetos.manterRestrito` (só o id), cada um depois de um gesto na interface; a visão ganha `confiavelDesde` e `manterRestrito`, opcionais. (3) No principal, `confiavel` do supervisor é a confiança gravada válida e `false` enquanto a detecção do administrador não termina e sempre que ela diz sim; a cada `projetos.mudou` (e quando a detecção termina) a mudança vai ao intermediário (`confiancaMudou`), que encerra à força os servidores que executam código da pasta, reabre os documentos nos que valem agora e emite `linguagem.estadoMudou`. (4) O estado da linguagem ganha `pedemConfianca` (ESLint pela configuração na raiz ou `eslintConfig`, Tailwind pela dependência, TypeScript 6 ou 7 instalado em `node_modules`, `.venv` ou `venv` com `Scripts\python.exe`), detectado só lendo, quando o projeto fica disponível e a cada ativação. (5) Interface: a faixa entre a barra de título e o corpo, só em projeto restrito, disponível, com algum item, sem "Manter restrito" e fora do administrador; o diálogo com o caminho e o texto da spec, foco em "Não confiar" e teclas dos primeiros 500 ms engolidas; na barra, "Modo restrito" vira botão com "Confiar nesta pasta" (desabilitado com o motivo para administrador ou pasta indisponível) e, confiável, "Pasta confiável" com "Revogar confiança"; nas configurações, o interruptor com o texto de R-15.8 e "Confiável desde <data>" (formato de R-16.12), que ao ligar abre o diálogo e ao desligar revoga.
Alternativas descartadas: lista separada de pastas confiáveis em outro arquivo → mais um arquivo e mais uma migração para o mesmo dado que já tem a chave real; confiança pelo caminho de exibição → seguiria uma junção trocada.
Limite: a detecção é assíncrona; documento aberto antes dela entra no Tailwind e no ESLint quando ela termina (`reavaliar`).
Custo de reverter: baixo.
Status: vigente; os textos que a spec não fixa (D-248) e o lugar da faixa a confirmar pelo Eduardo

## D-244 — O que a confiança libera no TypeScript e no Python
Data: 2026-11-15
Decidido por: sessão, no C14 parte F (R-15.8, R-15.9, D-091 item 3, D-226, D-240, D-241)
Decisão: a definição ganha `mudaComConfianca` (TypeScript e Python): conceder ou revogar encerra o servidor à força e ele volta com a linha de comando nova se há documento. Só em projeto confiável o supervisor lê `programasDoProjeto` (caminho real confinado, nada executado para saber). TypeScript: com o 6 instalado em `node_modules`, `tsserver.path` é o `node_modules\typescript\lib\tsserver.js` do projeto (o tsserver original, que carrega as extensões do `tsconfig`); com o 7, o `tsc.exe` de `node_modules\@typescript\typescript-win32-x64\lib\`; sem eles, ou 5 e anteriores, o do Mimic. A aquisição de tipos continua desligada (sem `npm`, sem rede própria). Python: com `.venv` ou `venv` na raiz, o processo ganha `--allow-child-process` e `python.pythonPath` aponta para o interpretador desse ambiente; nenhum outro é procurado. A definição recebe o contexto em `configuracao(secao, contexto)`.
Limite: a versão do projeto não aparece no estado do servidor (CA-D.15 pede); o `tsc.exe` do projeto não passa pela conferência de hash (é código da pasta confiável).
Custo de reverter: baixo.
Status: vigente

## D-245 — ESLint por servidor próprio mínimo que carrega o `eslint` do projeto
Data: 2026-11-15
Decidido por: sessão, no C14 parte F (R-15.3, R-15.8, CA-15.6, CA-15.14, D-085 item 5)
Decisão: `src/servidores/eslint/index.ts` → `linguagem/eslint.cjs` (em `SERVIDORES_PROPRIOS`; embute só `vscode-languageserver` e `vscode-languageserver-textdocument`, já em `EMBUTIDOS`). Resolve `eslint` a partir da raiz do projeto (`createRequire`), usa `loadESLint` quando existe (escolhe a configuração plana ou a antiga, como a linha de comando), `isPathIgnored` e `lintText` com o texto da aba, sem `fix` e sem cache; publica a regra como código e a origem `eslint`, 300 ms depois da última alteração. Definição `eslint`: um processo por projeto, `exigeConfianca`, `soCom: 'eslint'` (só existe no projeto com a configuração), sem `--permission` (as extensões leem e carregam módulos do projeto), `--max-old-space-size=1024`, teto provisório de 1.536 MiB. Nenhum pacote novo.
Custo de reverter: baixo.
Status: vigente; o teto a confirmar pela medição

## D-246 — Tailwind pelo `@tailwindcss/language-server` 0.16.0
Data: 2026-11-15
Decidido por: sessão, no C14 parte F (R-15.3, R-15.8, CA-15.6, CA-15.14)
Decisão: o pacote já estava nas dependências de produção (MIT, sem script de instalação). Servidor de terceiros `tailwind` (`linguagem/tailwind/servidor/`): `bin/tailwindcss-language-server` (um arquivo do esbuild, com as licenças embutidas em `ThirdPartyNotices.txt`), `bin/oxide-helper.js` (criado por `fork`) e só o vigia nativo do Windows x64 (`watcher-KA56QUOV.node`, o que o arquivo associa a `win32-x64`), mais `package.json` e `LICENSE`. Definição `tailwind`: HTML, CSS, SCSS, LESS, JavaScript e TypeScript (com JSX), um processo por projeto, `exigeConfianca`, `soCom: 'tailwind'` (dependência `tailwindcss` no `package.json` da raiz), sem `--permission` (carrega o Tailwind e a configuração do projeto, vigia a pasta e cria processo), configuração `tailwindCSS` por lista fechada (sem Emmet) e `editor` com tabulação 2. Teto provisório de 1 GiB.
Limite: o binário nativo e o `fork` nunca rodaram (CA-15.23 com Smart App Control); a configuração aceita pelo servidor não foi conferida contra o código dele.
Custo de reverter: baixo.
Status: vigente; o teto a confirmar pela medição

## D-247 — PowerShell continua só com realce na fatia 16
Data: 2026-11-15
Decidido por: sessão, no C14 parte F (R-15.8, CA-15.6, D-085 item 5, D-242)
Decisão: nada foi baixado. A D-085 diz "PowerShellEditorServices baixado no preparo, com endereço fixo e hash", mas nenhuma decisão fixa a versão, o endereço, a licença conferida nem onde o pacote fica (no repositório, em `node_modules`, na pasta de dados ou só no build); sem isso a regra do dono manda não baixar e registrar. Continua só realce em todo projeto, sem definição, sem o motivo "PowerShell 7 não encontrado" e sem linha na matriz. As cláusulas de PowerShell de CA-15.6 seguem abertas.
Custo de reverter: baixo.
Status: vigente; respondida pelo Eduardo em 2026-11-21 (D-249)

## D-248 — Textos da fatia 16 que a spec não fixa
Data: 2026-11-15
Decidido por: sessão, no C14 parte F
Decisão: título do diálogo "Confiar nesta pasta?", botão "Confiar"; na barra, "Pasta confiável" com "Revogar confiança" e o menu "Confiança na pasta"; os nomes dos itens da faixa "ESLint", "Tailwind", "TypeScript do projeto" e "ambiente do Python", juntos por vírgula e "e"; "Iniciado como administrador: todo projeto fica em modo restrito"; "A pasta precisa estar disponível". Todos em `textos.ts`.
Custo de reverter: baixo.
Status: vigente; respondida pelo Eduardo em 2026-11-21 (D-249)

## D-249 — Respostas do Eduardo às decisões pendentes das fatias 03 a 16
Data: 2026-11-21
Decidido por: Eduardo, uma decisão por vez, com as opções e o impacto explicados
Decisão:
(1) D-218: mantido o limite de 1 MiB para CSS, SCSS e LESS irem ao servidor e o teto de 448 MiB do servidor "web".
(2) D-228: teto do servidor de TypeScript sobe de 2.930 MiB para 4 GB (4.096 MiB) por processo de projeto. Conferir se o `maxTsServerMemory` (3 GiB do V8, D-226 item 5) também precisa subir para o teto novo valer.
(3) D-240: (a) confirmado o modelo da D-244: só em pasta confiável o Python usa a `.venv` ou `venv` da raiz e acha as bibliotecas instaladas; pasta não confiável continua sem executar nada. Já feito, sem trabalho novo. (b) modo `standard` confirmado. (c) os `stubs/` do typeshed continuam de fora.
(4) D-247: PowerShell fica só com realce na v1; o PowerShellEditorServices fica para depois da v1. As cláusulas de PowerShell de CA-15.6 saem da v1.
(5) D-226: a idade da versão do `typescript-language-server` 6.0.3 deixou de ser questão: em 2026-11-21 ela tem 19 dias, acima das duas semanas da regra.
(6) D-233: em pasta confiável, formatar usa o Prettier do projeto (trabalho novo); em pasta não confiável, segue a recusa com a mensagem da spec. Tecla de organizar importações: Shift+Alt+O, confirmada.
(7) D-235: confirmada (renomear troca em todos os arquivos, sem apelido).
(8) D-157: (1) "Copiar caminho relativo" passa a usar `/` (muda o que está); (2) "Atualizar" como último item, mantido; (3) só ícone de pasta aberta e fechada, sem seta, confirmado; (4) teto de 50.000 itens por pasta, confirmado; (5) as pastas abertas voltam depois de fechar e reabrir o Mimic (trabalho novo).
(9) D-161: as duas contagens aparecem quando uma passa de zero, confirmado; textos da dica aprovados; o caminho da pasta sai da barra de status (ajustar os testes e2e que dependem dele).
(10) D-166, D-178, D-186, D-193, D-196, D-199, D-213, D-236 e D-248: textos aprovados como estão. Confirmados também: foco inicial em "Salvar" no diálogo de fechar aba suja (D-178); Ctrl+P vazio lista as abas abertas da mais recente para a mais antiga (D-196); confirmação ao colar várias linhas no terminal, sempre (D-166).
(11) D-199 e R-11.6 / R-03.5: Markdown (`.md`, `.markdown`) abre editável e com visualização em qualquer tamanho, sem o somente leitura de 5 MiB, sem o "Documento grande demais para a visualização" e sem o teto de 50 MiB de abertura. O Eduardo foi avisado de que um documento muito grande pode congelar a interface (e os terminais na tela) ao desenhar a visualização e aceitou o risco. Os outros tipos de arquivo seguem a R-03.5. Muda a spec (R-03.5, R-11.6) e os critérios ligados (CA-03.14 para Markdown).
Custo de reverter: baixo, exceto os itens de trabalho novo (Prettier em pasta confiável, pastas abertas lembradas, Markdown sem limite), médio.
Status: vigente

## D-250 — Árvore no estilo do Explorer do VS Code
Data: 2026-11-23
Decidido por: Eduardo ("coloca isso aí", sobre a proposta de seta, guias de recuo, barra de rolagem fina e linhas mais densas)
Contexto: ele não gostava da árvore e citou o VS Code como referência.
Decisão: a pasta passa a ter a seta (`›`, gira ao abrir) antes do ícone, o que troca o item (8)(3) da D-249 ("sem seta"); o arquivo reserva o mesmo espaço para os nomes alinharem. Linhas de 22 px (era 24; `ALTURA_DA_LINHA` acompanha), recuo de 12 px por nível com guia vertical fina em cada nível, texto mais claro que `--esmaecido`, barra de rolagem fina sem setas que só aparece com o mouse sobre a lista.
Alternativas descartadas: tirar o ícone de pasta como no tema padrão do VS Code → o Mimic tem família de ícones configurável (F-09).
Custo de reverter: baixo (CSS e um elemento na `LinhaDaArvore`). Testes e2e que medem posição de linha ou contam elementos da linha podem precisar de ajuste na rodada de testes.
Status: vigente

## D-251 — Barra lateral como hub de módulos: só a interface, com dados de exemplo
Data: 2026-11-23
Decidido por: Eduardo ("não se preocupe com funcionalidade, só foca em fazer a parte do front")
Contexto: ele quer a barra de projetos com módulos (automações, agentes, code review, GCP com consultas ao banco e links efêmeros, AWS CloudWatch), pensando no Kaiser, e quer ver as mudanças ao vivo.
Decisão: nesta etapa só as telas, com dados de exemplo, visíveis só com `__MIMIC_DEV__` (nunca no build). Nenhuma integração, credencial ou chamada de rede. As funcionalidades não são chamadas de prontas; a spec delas passa pelas fases 1 a 3 quando ele pedir.
Custo de reverter: baixo (atrás da constante de dev).
Status: vigente

## D-252 — Barra de título no tom do painel
Data: 2026-11-23
Decidido por: Eduardo ("a barra superior tenta melhorar, ela tá desconexa com o resto da plataforma")
Decisão: `--titulo-fundo` passa de `--pc` a 13% sobre `--fundo` para `--pc` a 4% sobre `--painel` (mesmo tom da barra de projetos e da árvore, com um resto da cor do projeto). Vale na interface e nos controles da janela (`corDaBarraDeTitulo`); sem projeto, `#141417`. Os pares de contraste da barra só ganham (fundo mais escuro); testes unitários verdes (1122).
Custo de reverter: baixo (`DERIVADOS` em `src/compartilhado/estilo/tokens.ts` e a linha de `tokens.css`).
Status: vigente

## D-253 — Tela de integrações (protótipo de interface)
Data: 2026-11-23
Decidido por: Eduardo ("crie uma tela de integrações nativas, MCPs, pode sugerir o máximo de coisas pensando nas coisas do Kaiser"); a lista é sugestão da sessão
Decisão: módulo "Integrações" na barra; o painel lateral filtra (estado, categoria) e lista os servidores MCP; a área principal mostra a galeria por categoria com destaque "Recomendadas para o Kaiser", abas Todas / Nativas / Servidores MCP / Kaiser e busca. 55 itens de exemplo (`src/interface/modulos/integracoes.ts`), monogramas no lugar de logotipos. Mesmas regras da D-251: só em `npm run dev`, nenhum botão conecta nada. Também na mesma rodada: botões de módulo de 44 px com ícone de 24 px e textos dos painéis maiores.
Custo de reverter: baixo.
Status: vigente

## D-254 — Barra de título com o projeto no centro; seletor de visão e mais itens na barra de status
Data: 2026-11-23
Decidido por: Eduardo ("o nome e o ícone com pouco destaque, o nome da pasta podia estar centralizado, editor/terminal/dividir podia ficar na parte de baixo, quero mais coisas na parte de baixo")
Decisão: barra de título em três colunas (marca à esquerda com ícone de 24 px e nome em 14 px negrito; projeto e item ativo no centro, numa cápsula com o ponto na cor do projeto; chip de contexto à direita). O seletor de visão sai da barra de título e vai para o fim da barra de status (muda R-06.5, que o punha na barra de título). Barra de status de 32 px (era 26). Em `npm run dev`, itens de exemplo na barra de status: sincronia com o remoto, agentes, conta e limite do Kaiser, última automação, alarmes e notificações; cada um abre o módulo dele.
Consequências: os níveis de corte por largura da barra de título deixam de esconder o item ativo (o centro encolhe com reticências); testes e2e que procuram o seletor na barra de título, a faixa `data-parte="arrasto"` ou a altura de 26 px precisam de ajuste na rodada de testes. A barra de status ainda não mede o bloco do fim para tirar itens em janela estreita.
Custo de reverter: baixo a médio.
Status: vigente

## D-255 — Cor padrão do primeiro projeto: Índigo no lugar de Coral
Data: 2026-11-23
Decidido por: Eduardo ("essa cor laranja padrão não gostei"); a cor escolhida (#8f9bff, Índigo) é sugestão da sessão
Decisão: a primeira cor da paleta (c1) passa de Coral #e58f6a para Índigo #8f9bff. Projetos que já tinham c1 mudam junto. Os pares de contraste da paleta continuam passando (testes unitários verdes).
Custo de reverter: baixo (uma linha em `tokens.ts` e uma em `tokens.css`); o e2e CA-01.12 cita #e58f6a e precisa de ajuste.
Status: vigente

## D-256 — Estado "carregando o projeto" do servidor de TypeScript e sugestões retomadas quando ele fica pronto
Data: 2026-11-23
Decidido por: Claude
Contexto: num projeto NestJS real (pasta confiável, TypeScript 6.0.3 do projeto), o supervisor marcava o servidor "pronto" uns 50 ms depois de iniciar, mas o tsserver levava de 10 a 15 s carregando o projeto. Medido com a sonda e com o supervisor e o intermediário de verdade contra o projeto: o primeiro `textDocument/completion` fica 11 s na fila do tsserver; o intermediário responde vazio no prazo de 5 s (R-15.7) e, como o texto muda enquanto isso, o pedido é cancelado antes. O pacote de sugestões do CodeMirror, com o pedido voltando vazio no meio da digitação, fica "pendente" sem pedir de novo até a próxima tecla: nada aparece, e quando o projeto termina de carregar ninguém pede. A barra mostrava "pronto" (nada) o tempo todo. O `typescript-language-server` (e o `tsc.exe --lsp` do TypeScript 7) avisa o carregamento por `$/progress` (`begin` "Initializing JS/TS language features…" cerca de 1 s depois do primeiro documento, `end` quando termina), mas só para cliente que declara `window.workDoneProgress`, e o Mimic declarava `false`. Os problemas chegam sozinhos uns 100 ms depois do `end`, sem precisar digitar.
Decisão: (1) estado novo `carregando` em `ESTADOS_DO_SERVIDOR`, entre `parado` e `iniciando` na gravidade, com o nome "carregando o projeto" (a confirmar pelo Eduardo), marca de meio anel e visível na barra ao lado da linguagem; a contagem de problemas mostra "—" nele, como em todo estado fora de "pronto". (2) A definição ganha `avisaCarregamento` (só o TypeScript): o cliente declara `workDoneProgress` só a esse servidor; o supervisor guarda os tokens de `begin` sem `end` (até 32, token texto de até 200 caracteres ou número) e o `$/progress` nem chega ao intermediário. Título e mensagem do progresso são texto do servidor e não atravessam: para a interface vai só o estado. (3) Por dentro a instância continua `pronto` (os pedidos seguem e são respondidos quando a carga termina); só `paraAInterface` mostra `carregando`. (4) Do `pronto` até o primeiro sinal (progresso, problemas publicados ou resposta a um pedido), com documento aberto, também é `carregando`; sem sinal nenhum em 30 s, volta a `pronto` sozinho. Com documento à espera, o servidor sai de `iniciando` direto para `carregando`, sem um `pronto` de passagem. Um carregamento novo depois de pronto (outro `tsconfig`) volta a `carregando`. Processo que sai zera tudo. (5) Na interface, `RetomadaDeSugestoes` (em `teclas-da-inteligencia.ts`): quem editou ou apertou Ctrl+Espaço com o servidor fora de "pronto" fica esperando; mover o cursor sem editar desiste; quando o estado passa a "pronto", se o editor tem o foco, a lista não está aberta e o cursor está logo depois de um gatilho (os caracteres de gatilho do intermediário, sem o espaço) ou de um identificador sendo digitado, as sugestões são pedidas de novo (`startCompletion`). Ctrl+Espaço durante a carga mostra "Carregando sugestões…" (R-15.17) e a lista vem sozinha depois.
Alternativas descartadas: marcar "pronto" só depois do primeiro problema publicado → servidor que não publica nada ficaria preso, e os pedidos seriam recusados na interface durante a carga; responder vazio na hora a todo pedido feito durante a carga → a resposta que o tsserver daria logo depois do `end` se perderia, e a retomada já cobre o caso; repassar o título do progresso para a barra → texto livre do servidor na interface, contra a regra do intermediário; retomar as sugestões sempre que o servidor fica pronto → abriria a lista sozinha ao abrir um arquivo com o cursor depois de um nome.
Consequências: R-15.6 passa a ter o estado "carregando o projeto" além dos que lista; `docs/produto/canais.md` ganha o valor no enum dos dois canais de estado (editado à mão nas duas linhas: o gerador traria junto o canal `git.detalhes`, que é de outra frente em andamento). As ações da fatia 14 (F12, F2, correções) avisam "A inteligência de TypeScript não está pronta" durante a carga, em vez de esperar 5 s e voltar vazias. O estado vem do processo principal, que precisa ser reiniciado para valer; os servidores em `saida/build-teste/linguagem` não mudam.
Custo de reverter: baixo (o campo na definição, o estado no contrato e o plugin da interface).
Status: vigente

## D-257 — Ações da inteligência decididas pelos servidores de pé, não pelo pior de todos
Data: 2026-11-23
Decidido por: Claude
Contexto: conferindo o caminho de cada recurso (D-256): sugestões por Ctrl+Espaço, ir para definição, renomear, correções, organizar e formatar decidiam "pronto ou não" pelo pior estado entre todos os servidores da linguagem do arquivo (`piorEstado`). Num `.ts` de projeto com ESLint, o servidor do ESLint em modo restrito ("indisponível"), parado por memória ou em erro deixava as ações do TypeScript bloqueadas com "A inteligência de TypeScript não está pronta", com o TypeScript pronto e respondendo. O intermediário já só pede a quem está pronto e tem a capacidade.
Decisão: `estadoParaPedidos` no contrato: o pior estado entre os servidores de pé ou a caminho (tudo menos erro, parado por memória e indisponível); sem nenhum de pé, o pior de todos. Vale para as ações (`acoes-da-inteligencia.ts`), Ctrl+Espaço e a retomada das sugestões. A barra de status continua com o pior de todos (R-15.6 mostra o problema do ESLint) e a contagem com "—".
Alternativas descartadas: decidir pelo servidor que tem a capacidade de cada ação → a interface não conhece as capacidades de cada servidor (o intermediário junta tudo numa fachada só) e passaria a precisar; o melhor estado entre todos → com o TypeScript iniciando e o ESLint pronto, F12 iria só ao ESLint e voltaria "Nenhuma definição encontrada", que engana.
Custo de reverter: baixo (uma função e duas chamadas no gerente).
Status: vigente

## D-258 — Controle de código pela branch na barra de status
Data: 2026-11-23
Decidido por: Eduardo ("quando clico no nome da branch ou nas setinhas, quero poder baixar ou subir alterações, ou mudar de branch como no VS Code, quero poder ver os arquivos também"); a forma técnica é da sessão
Decisão: clicar na branch (ou Enter/Espaço) abre um painel com três abas: Sincronizar (Sincronizar, Puxar, Enviar, Buscar, commit de tudo com mensagem, "Commit e enviar", "Kaiser faz o commit"), Branches (busca, trocar, criar; branch do remoto vira local acompanhando) e Alterações (o `git status`, clique abre o arquivo). A leitura vem de um canal novo, `git.detalhes`, só com subcomandos de leitura: `for-each-ref`, `symbolic-ref` e `status` numa única forma aceita (`--porcelain=v1 -z --untracked-files=all`, conferida no executor; com `--no-optional-locks` não regrava o índice). Tudo o que escreve ou usa rede roda à vista num terminal novo do projeto, como se a pessoa tivesse digitado (`comando-no-terminal.ts`): o Mimic não ganha rede própria (RG-1), os ganchos do repositório e o login são os da pessoa. Texto que vai ao shell fica entre aspas simples do PowerShell, com as aspas tipográficas dobradas (o PowerShell as lê como aspa simples) e recusa de quebra de linha e caractere de controle.
Alternativas descartadas: rodar `pull`/`push` pelo executor do principal → rede e ganchos dentro do Mimic, contra a RG-1 e D-051; mostrar o progresso num painel próprio → duplicaria o terminal.
Limites: projeto em subpasta de repositório mostra caminhos relativos à raiz do repositório (abrir pode falhar); a barra de status ainda não tira itens do fim em janela estreita.
Custo de reverter: médio.
Status: vigente

## D-259 — O Kaiser em toda a IDE: "Perguntar ao Kaiser"
Data: 2026-11-23
Decidido por: Eduardo ("o Kaiser é real, é o agente master do Mimic, tá em todo lugar sugerindo coisas; ao clicar com o botão direito num arquivo, fazer uma pergunta tipo Ask Kaiser; ele deve ser sempre submisso e muito mais eficiente")
Decisão: "Perguntar ao Kaiser…" é o primeiro item do menu de arquivo e pasta da árvore; Ctrl+I pergunta sobre o arquivo ativo e a seleção; o botão "Kaiser" na barra de título pergunta sobre o projeto; "Corrigir" com o Kaiser em cada item da lista Problemas; "Kaiser faz o commit" no painel do git; "Perguntar ao Kaiser — Ctrl I" nas dicas do editor vazio. O diálogo traz sugestões conforme o alvo. A pergunta roda `claude --append-system-prompt <instrução do Kaiser> <pergunta>` num terminal do projeto, com o Kaiser carregado pelos ganchos dele e a conta da pessoa. A instrução fixa (`INSTRUCAO_DO_KAISER`): fazer exatamente o pedido sem discutir nem ampliar o escopo, ser direto, em português, citando arquivo:linha, avisar risco real em uma linha e seguir a decisão do usuário, mostrar antes o que vai editar. Isso atualiza a D-018 (Ask Kaiser, que estava fora da v1).
Alternativas descartadas: chamar a API da Anthropic do Mimic → rede própria (RG-1), credencial no Mimic e sem o Kaiser (que vive no Claude Code); `claude -p` sem terminal → a pessoa não vê nem conversa.
Não verificado: nenhuma pergunta real foi disparada na sessão (gastaria o limite da conta); o caminho até o terminal foi provado com o `git fetch` do painel do git.
Custo de reverter: baixo.
Status: vigente, em parte substituída pela D-294

## D-260 — Code review em tela cheia (protótipo de interface)
Data: 2026-11-23
Decidido por: Eduardo ("code review deveria ter uma aba separada e que ocupasse a tela inteira")
Decisão: o módulo Code review some com o painel lateral e ocupa a área toda: coluna recolhível de PRs (Aguardando você, Suas PRs, Revisadas recentemente) e a PR com abas Conversa, Arquivos (diff unificado ou lado a lado, comentário na linha, "visto"), Commits, Checks e Revisão do Kaiser (achados com gravidade, arquivo:linha e "Aplicar sugestão"). Dados de exemplo, só em `npm run dev` (D-251).
Custo de reverter: baixo.
Status: vigente

## D-261 — O servidor de ESLint roda na raiz do projeto
Data: 2026-11-23
Decidido por: Claude (correção de defeito achado no projeto Api)
Contexto: todo `.ts` mostrava "Parsing error: Cannot read file '…\saida\build-teste\linguagem\tsconfig.json'": o processo do servidor rodava na pasta `linguagem` do Mimic, e o `@typescript-eslint` resolve `parserOptions.project` pelo diretório do processo.
Decisão: no `initialize`, o servidor faz `process.chdir` para a raiz do projeto (um processo por projeto; só sobe em pasta confiável).
Alternativas descartadas: injetar `tsconfigRootDir` na configuração → mexeria na configuração do projeto.
Não coberto: teste automático (exige projeto de exemplo com `@typescript-eslint` instalado); fica para a rodada de testes.
Custo de reverter: baixo.
Status: vigente

## D-262 — O Kaiser na barra lateral, com a coroa como marca
Data: 2026-11-23
Decidido por: Claude (pedido do Eduardo: "um ícone na barra lateral que represente o Kaiser, pense em algo legal")
Contexto: o Kaiser é o agente principal do Mimic e não tinha lugar fixo na barra de módulos; a marca dele era só um "K".
Decisão: o Kaiser é o primeiro módulo da barra, separado dos outros por um traço. O ícone é uma coroa (Kaiser = imperador) com traço em degradê da cor do projeto para o magenta, joias nas pontas, uma faísca que brilha de tempos em tempos e um halo que respira devagar; o selo mostra quantas sugestões há. A coroa substitui o "K" no diálogo "Perguntar ao Kaiser" e no botão da barra de título. O painel do Kaiser tem o campo para perguntar (Ctrl I), "O Kaiser sugere" (cartões com ação que abrem o diálogo com a pergunta já escrita e editável), atalhos do projeto e sessões recentes. As sugestões e sessões são dados de exemplo (protótipo, só em `npm run dev`); perguntar é real.
Alternativas descartadas: robô ou cérebro (genéricos, confundem com o módulo Agentes); manter o "K" (pouca presença).
Não coberto: sugestões reais (precisam de fonte: problemas do LSP, git, PRs e alarmes); animações respeitam `prefers-reduced-motion`.
Custo de reverter: baixo.
Status: vigente

## D-263 — Fonte do terminal: correção do canvas e 1 px a mais
Data: 2026-11-24
Decidido por: Claude (defeito apontado pelo Eduardo: "a fonte do terminal está ilegível, muito pequena")
Contexto: o renderizador WebGL do xterm monta a fonte do atlas como `${itálico} ${peso} ${tamanho}px ${família}`; sem itálico o texto começa com espaço, e o Chromium do Electron recusa a atribuição de `ctx.font` com espaço na frente (conferido no console: `" 14px 'JetBrains Mono'"` fica em `10px serif`). As letras saíam em 10px sans-serif dentro da célula medida com a JetBrains Mono: miúdas e espaçadas.
Decisão: `corrigirFonteDoCanvas` (terminal/fonte-do-terminal.ts) envolve o setter de `font` do CanvasRenderingContext2D e tira os espaços das pontas, uma vez por página, antes do primeiro terminal. O terminal passa a usar o tamanho do editor + 1 px e altura de linha 1,2.
Alternativas descartadas: desligar o WebGL (perde desempenho em saída longa); esperar correção do xterm (sem prazo).
Não coberto: teste de ponta a ponta do desenho (conferido ao vivo, print antes e depois).
Custo de reverter: baixo.
Status: vigente

## D-264 — Conversa com o Kaiser no painel à direita, sem terminal
Data: 2026-11-24
Decidido por: Eduardo (pedido: "não precisa abrir em um terminal… uma interface à direita, como as janelas do VS Code, definindo o tamanho… uma conversa com balões"); detalhes técnicos por Claude
Contexto: "Perguntar ao Kaiser" abria o `claude` num terminal (D-259).
Decisão: o principal roda o `claude.exe` da pessoa em segundo plano (`-p --output-format stream-json --include-partial-messages`), sem shell, na raiz do projeto, com a pergunta pela entrada padrão e a instrução do Kaiser em `--append-system-prompt`; a conversa continua pela sessão do Claude Code (`--resume`). Canais `kaiser.enviar` e `kaiser.parar` e o evento `kaiser.evento` (texto em pedaços, ferramentas usadas com resumo relativo ao projeto, fim, erro). Só em pasta confiável. Permissão `acceptEdits`: o Kaiser edita arquivos sem perguntar; comandos de terminal só os que a pessoa já liberou no Claude Code dela. A interface mostra um painel à direita com largura ajustável (320 a 760 px, lembrada na máquina), balões, Markdown lido como dados (nunca HTML), passos ("Leu", "Editou", "Rodou"), Parar e Nova conversa. Botão direito → "Perguntar ao Kaiser…", Ctrl+I, a coroa da barra de título, "Corrigir" em Problemas e "Kaiser faz o commit" passam a usar o painel. O `claude.exe` é procurado como o shell do terminal (PATH sem pastas de projeto, pasta do npm e `%USERPROFILE%\.local\bin`).
Alternativas descartadas: API da Anthropic direto (exigiria chave e quebraria RG-1; o Claude Code usa a conta e o limite da pessoa); `bypassPermissions` (perigoso); manter o terminal.
Não coberto: conversa por projeto só na memória (fecha o Mimic, a conversa some da tela, a sessão continua no Claude Code); pedido de permissão interativo para comandos não liberados; teste de ponta a ponta com o `claude` de verdade (feito ao vivo: "Explique esta pasta" em `bin/`, resposta em 17,5 s).
Custo de reverter: médio.
Status: vigente (substitui a parte de D-259 que abria o terminal)

## D-265 — Inteligência de Dockerfile, Prisma, GraphQL e shell; Markdown e SQL de fora
Data: 2026-11-24
Decidido por: Eduardo (pedido: ampliar o IntelliSense para a stack dele, "NestJS, React, Prisma, Docker, GraphQL, Postgres"); a forma, Claude (R-15.3, R-15.8, R-15.9, D-085, D-226, D-239, D-240)
Contexto: o inventário tinha web, ts, yaml, python, eslint e tailwind. Para cada candidato foram conferidos: licença (a lista permitida de `scripts/licencas-permitidas.mjs`: MIT, Apache-2.0, BSD, ISC, 0BSD, CC0, BlueOak), manutenção, se roda em Node puro sem binário nativo, tamanho e `npm audit` (o gate de `verificar:entrega` reprova alto e crítico). Versões exatas, a estável mais recente com pelo menos duas semanas de publicada (corte de hoje: 2026-11-10), como na D-141 em diante.
Decisão:
(1) Entram quatro servidores, todos sem exigir confiança, cada um num arquivo só de `linguagem/` com o hash conferido, no `node.exe` embutido sob o modelo de permissões do Node (sem escrita, sem processo filho, sem rede), nenhum executando código da pasta do projeto:
- Dockerfile: `dockerfile-language-server-nodejs` 0.15.0 (MIT, publicado em 2025-10-15, 1,6 MB, JavaScript puro). Compartilhado entre projetos, lê só `linguagem/`. Arquivos `Dockerfile`, `Dockerfile.<ambiente>`, `<nome>.dockerfile` e `Containerfile`. Validador com as gravidades padrão da extensão do Docker. Pico medido sem janela: 43 MiB.
- Prisma: `@prisma/language-server` 31.13.0 (Apache-2.0, 2026-10-15, 1,1 MB mais 2,9 MB de `.wasm`). Um processo por projeto, lê `linguagem/` e a pasta do projeto (esquema em várias pastas). O pacote chama `loadConfigFromFile` do `@prisma/config`, que carrega o `prisma.config.ts` do projeto pelo `jiti` (executaria código da pasta): o build troca o `@prisma/config` por `src/servidores/prisma/sem-configuracao.ts`, que sempre responde "arquivo não encontrado", e embute o `.wasm` no arquivo gerado. `console.debug`, `console.info` e `console.warn` viram nada (o pacote os escreveria na saída padrão, que é o protocolo). Pico: 62 MiB.
- GraphQL: servidor próprio (`src/servidores/graphql`) sobre `graphql-language-service` 6.0.1 (MIT, 2026-11-02) e `graphql` 16.15.0 (MIT, 2026-11-04; a 16 e não a 17.1.0, a linha que NestJS e Apollo usam; a biblioteca aceita as duas). Diagnósticos (sintaxe sempre; consulta contra o esquema), sugestões, informação ao passar o mouse e símbolos do documento. O esquema é montado das definições de tipo dos `.graphql`, `.gql` e `.graphqls` da pasta (lidos uma vez ao iniciar: até 300 arquivos, 1 MiB cada, 16 MiB no total, sem `node_modules`, `.git`, `dist` e semelhantes) e dos documentos abertos, que vencem o disco; sem nenhuma definição de tipo, ou com tipo que ninguém define, só a sintaxe é conferida. O `schema.gql` que o NestJS gera no modo code-first entra sozinho. A leitura do disco fica num arquivo só (`leitura-do-projeto.ts`), liberado da regra de `fs` em `eslint.config.js`. Pico: 47 MiB.
- Shell: `bash-language-server` 5.8.1 (MIT, 2026-09-19, 2,3 MB). Um processo por projeto. O build embute os dois `.wasm` (o do analisador `tree-sitter-bash` e o do `web-tree-sitter`), troca o `zod` 3 pelo `zod/v3` do `zod` 4.6.7 que o Mimic já tem (o 3 tem aviso de segurança alto sem correção) e o `editorconfig` (que só serve ao shfmt e carregaria um `.wasm` do disco) por `sem-editorconfig.ts`. Sem processo filho, o ShellCheck, o shfmt e a consulta ao `man` não rodam; ficam sugestões de variáveis, funções e comandos, ir para a definição, referências, renomear e símbolos. `--liftoff-only` no `node`: o compilador completo do WebAssembly levava o processo de 65 MiB a 573 MiB só para abrir o analisador. Configuração fechada: sem ShellCheck, sem shfmt, sem explainshell (rede).
(2) Linguagens: `linguagemDoProtocolo` passa a reconhecer `Dockerfile` pelo nome (com sufixo ou extensão), `.prisma`, `.graphql`, `.gql` e `.graphqls`, `.md` e `.markdown` (ainda sem servidor, só o id) e `.sh` e `.bash` (id `shellscript` do protocolo). No editor, Dockerfile usa o modo de Dockerfile dos `legacy-modes` que já estão no projeto; Prisma e GraphQL ganham um analisador de fluxo pequeno cada (`gramaticas-de-esquema.ts`), porque nenhum pacote do projeto tem a gramática delas.
(3) Leitura da pasta do projeto: o endereço do protocolo traz a letra da unidade minúscula (`file:///c%3A/...`) e o modelo de permissões do Node diferencia `C:` de `c:`; sem liberar as duas grafias, a primeira leitura da pasta era negada (provado: `ERR_ACCESS_DENIED` no `readdir` do Prisma). Os três servidores de projeto recebem `--allow-fs-read` nas duas.
(4) Dependências: as cinco novas (versão exata) em `dependencies`; `overrides` no `package.json` para o `npm audit` continuar sem alto: o `effect` 3.22.5 e o `deepmerge-ts` 8.0.2 dentro do `@prisma/config` (que o build nunca embute, então nunca roda), e o `zod` do `bash-language-server` apontando para o do projeto (4.6.7), que o build usa pelo `zod/v3`. `vitest.config.ts` fixa `graphql` na forma CommonJS nos testes (a biblioteca de GraphQL carrega essa por dentro, e o `graphql` recusa esquema de outra cópia).
(5) Tetos de memória provisórios até a medição do fim: Dockerfile 448 MiB, Prisma 512 MiB, GraphQL 768 MiB (`--max-old-space-size=512`), shell 512 MiB.
Alternativas descartadas:
- `graphql-language-service-cli` e `graphql-language-service-server`: mantidos (MIT, publicados em 2026-11), mas carregam a configuração do projeto (`graphql.config.*` e `.graphqlrc`, por `cosmiconfig` e `jiti`, ou seja, código da pasta) e trazem Vue, Svelte, Astro, Babel e um TypeScript próprio (dezenas de pacotes, vários MB), sem ganho para o que o Mimic mostra. O servidor próprio sobre `graphql-language-service` cobre diagnóstico, sugestão, informação e símbolos.
- Markdown: o servidor do VS Code (`vscode-markdown-languageserver` 0.5.0, MIT, 2026-07-16, JavaScript puro) não roda sozinho: é um worker que pede ao cliente 13 requisições próprias do VS Code (`markdown/parse`, que devolve os tokens do `markdown-it`; `markdown/fs/readFile`, `stat` e `readDirectory`, vigias de arquivo, `findMarkdownFilesInWorkspace` e outras). O caminho viável é um servidor próprio sobre `vscode-markdown-languageservice` 0.5.0 mais o `markdown-it` (dependência nova, MIT), com a ponte de arquivos feita pelo próprio servidor; fica para depois, porque Markdown já abre editável com visualização (R-11) e o ganho é validação de links, símbolos e sugestões de títulos e caminhos.
- SQL: `sql-language-server` 1.7.1 descartado. Última publicação em 2024-11-14 (mais de dois anos), 7 MB, e dependências de produção com binário nativo (`sqlite3`) e clientes de banco e de nuvem (`pg`, `mysql2`, `@google-cloud/bigquery`, `node-ssh-forward`), além de `jest` e `log4js`: o servidor abre conexão com o banco da configuração e por SSH, o que quebra o modo restrito e a regra de rede (R-16.8, D-086). O realce de SQL (`@codemirror/lang-sql`) continua.
- Carregar o `@prisma/config` com a configuração do projeto só em pasta confiável: ganharia o campo `schema` do `prisma.config.ts`, mas exigiria `--allow-child-process` e executar código da pasta por um servidor de esquema; o Mimic acha os esquemas pelo arquivo aberto e pelos vizinhos.
- ShellCheck e shfmt como terceiros baixados: são executáveis fora do npm, sem decisão de onde guardar e com que hash (a mesma razão da D-247); o servidor deixa de fora problemas, formatar e documentação de comandos.
Não coberto:
- Teste de ponta a ponta na janela do Mimic: esta decisão foi provada com o build dos servidores numa pasta temporária, falando o protocolo por pipe, sob as mesmas permissões do inventário. A matriz de canários (fatia 16) não ganhou linhas dos quatro servidores novos.
- GraphQL: arquivo `.graphql` novo ou apagado na pasta só entra depois de "Reiniciar"; sem "ir para a definição", sem formatar e sem esquema vindo de introspecção por URL (rede) ou de `graphql.config.*`. Consultas dentro de `gql` em arquivos TypeScript não são lidas.
- Prisma: sem a opção `schema` do `prisma.config.ts`; o pacote avisa que `url` no `datasource` não é mais suportado por ser do Prisma 7 (correto para esquema do Prisma 7, ruído em projeto do Prisma 6 ou anterior).
- Shell: sem problemas (só o ShellCheck os dá), sem formatar, sem documentação de comandos externos. O ícone de arquivo de Dockerfile, Prisma e GraphQL não foi feito.
- O `@prisma/prisma-schema-wasm` não traz arquivo de licença no pacote; o texto Apache-2.0 vai com o `@prisma/language-server` em `linguagem/licencas/`.
- O Python (D-240) libera a leitura do projeto em uma grafia só da letra da unidade; se o `basedpyright` ler por `c:\`, vale a mesma negativa. Não foi mexido nem medido aqui.
- O build dos servidores avisa "uso de `eval` direto" no `web-tree-sitter` (carregamento dinâmico de módulos WebAssembly); roda só dentro do servidor de shell, sem permissão de escrita nem de processo.
Custo de reverter: baixo (tirar a definição do inventário, a entrada do build e as dependências).
Status: vigente; os tetos de memória a confirmar pela medição do fim

## D-266 — Módulos reorganizados: Kaiser, personas, skills, automações, contas e workspaces num modelo só
Data: 2026-11-24
Decidido por: Eduardo (ordem dos ícones, banco e AWS só se configurados, sino na barra de título, telas pedidas); o modelo por Claude
Contexto: agentes, automações, skills e personas estavam "juntos e separados ao mesmo tempo" (palavras do Eduardo).
Decisão (o modelo):
- Workspace = projeto aberto no Mimic. O Kaiser trabalha em modo Foco (um workspace: a raiz do projeto) ou Compartilhado (vários workspaces numa tarefa, como "code review às 8h" em todos os repositórios); a sessão mostra o modo e os workspaces.
- Kaiser = o agente master: conversa com a pessoa, orquestra e distribui. Persona = um agente do time (Ragnar, Lagertha, Rollo, Floki, Bjorn, Ivar...) com papel, modelo, conta, o que pode fazer (ferramentas) e o que tem de contexto (instruções, arquivos, skills, workspaces); vira um arquivo `.claude/agents/<nome>.md`, global ou do projeto. Skill = receita reutilizável (`SKILL.md`) que o Kaiser e as personas usam (ex.: testar-fluxo com Playwright, que sempre pergunta "local ou link efêmero?"). Automação = gatilho (horário, evento, manual) + escopo (workspaces) + passos atribuídos a personas + saída (aprovação, comentário, aviso). Conta = a conta de IA (Claude 1, Claude 2, Codex, Grok...) que cada persona usa; troca rápida e consumo na barra de título.
- Barra lateral, nesta ordem: Arquivos, Kaiser, Agentes e personas, Automações, Code review, Skills, Banco de dados e AWS CloudWatch (só depois de conectados em Integrações), Integrações. Banco virou ícone de banco de dados de verdade (conexão local ou externa e consultas na IDE), não mais "Google Cloud". O sino de notificações foi para a barra de título; a resposta a uma revisão sua toca um aviso e pergunta "ver respostas" ou "seguir no automático". Integrações ganhou Git, Bitbucket, Vercel, MySQL, MongoDB, Supabase, Jira, Linear, Teams e Playwright (Figma e ClickUp já estavam).
- Telas novas (protótipo com dados de exemplo, só em `npm run dev`): Agentes e personas, Automações, Skills, Consumo, Banco de dados, CloudWatch, seletor de contas e notificação de code review.
Alternativas descartadas: personas e skills num formato próprio do Mimic (os arquivos do Claude Code já são o padrão e funcionam fora do Mimic).
Não coberto: gravar personas e skills de verdade em `.claude/`, rodar automações (agendador no principal), conexões reais de banco e CloudWatch, troca real de conta (CLAUDE_CONFIG_DIR por conta) e consumo real (lido dos registros do Claude Code). Cada um vira fatia própria com spec.
Custo de reverter: baixo (protótipo).
Status: vigente; em parte substituída por D-295

## D-267 — Sessões do Kaiser guardadas no disco
Data: 2026-11-24
Decidido por: Eduardo ("se eu desligar o computador, tem que estar salvo e mostrar"); detalhes por Claude
Decisão: cada projeto tem quantas sessões quiser; a lista (no painel do Kaiser na barra lateral) mostra as abertas, deste projeto ou de todos os workspaces, com dar como finalizada, reabrir e apagar. As conversas ficam no armazenamento local do Mimic (disco, até 60 sessões) e o principal guarda em `kaiser-sessoes.json` (pasta de dados) qual sessão do Claude Code continua cada conversa, então a pergunta seguinte retoma o contexto mesmo depois de reiniciar. O que estava respondendo quando o Mimic fechou volta como "interrompido".
Alternativas descartadas: ler o histórico direto de `~/.claude/projects` (formato interno do Claude Code, muda sem aviso).
Custo de reverter: baixo.
Status: vigente

## D-268 — Ctrl apertado sublinha o nome que o Ctrl+clique abre
Data: 2026-11-24
Decidido por: Claude (pedido do Eduardo: "Ctrl+clique para ir até um arquivo, uma tipagem")
Contexto: o Ctrl+clique para a definição já existia (R-15.2) e foi conferido ao vivo (`ApiEndpoint` → `scheduling.service.ts:24`), mas nada mostrava que o nome era clicável.
Decisão: com Ctrl apertado, a palavra sob o mouse fica sublinhada na cor do projeto e o cursor vira mão, como no VS Code.
Custo de reverter: baixo.
Status: vigente

## D-269 — Erros de tipagem traduzidos, com "Explicar e corrigir com o Kaiser"
Data: 2026-11-24
Decidido por: Eduardo ("se der erro de tipagem quero que ele já traduza o erro"); a forma por Claude
Decisão: uma tabela local traduz na hora os erros mais comuns do TypeScript e do ESLint (cerca de 50 padrões), preservando nomes e tipos; o balão do erro mostra a tradução, o original menor e o botão "Explicar e corrigir com o Kaiser", que manda o erro com a linha para a conversa. A lista Problemas também mostra a tradução. Sem IA na tradução: instantâneo e sem gastar limite.
Alternativas descartadas: traduzir cada erro com o Kaiser (lento e caro; erros mudam a cada tecla).
Não coberto: erros fora da tabela ficam em inglês (o botão do Kaiser explica).
Custo de reverter: baixo.
Status: vigente

## D-270 — O Kaiser sugere melhorias no arquivo aberto (Ctrl+Shift+A)
Data: 2026-11-24
Decidido por: Eduardo ("se eu tiver codando quero sugestões para deixar meu código mais performático"); a forma por Claude
Decisão: Ctrl+Shift+A pede ao Kaiser uma análise do arquivo da aba (desempenho, tipagem, clareza, bugs, segurança), numa conversa própria que não entra na lista de sessões; ele responde só JSON e não edita nada. As sugestões aparecem nas linhas, como um "💡" no fim da linha com o tipo e o texto; clicar manda o Kaiser aplicar na conversa à direita, mostrando antes o que muda. Somem quando o texto muda (a análise envelheceu). Conferido ao vivo (duas sugestões em `.releaserc.json`).
Alternativas descartadas: análise automática a cada pausa na digitação (gastaria o limite da pessoa sem ela pedir; pode virar opção "ao salvar" depois, com o custo explícito).
Custo de reverter: baixo.
Status: vigente

## D-271 — Personas e skills são os arquivos do Claude Code, lidos e gravados pelo Mimic
Data: 2026-11-24
Decidido por: Eduardo (escolheu "Agentes + Skills reais" como primeira frente); a forma por Claude
Contexto: as telas de Agentes e Skills (D-266) eram protótipos com dados de exemplo.
Decisão: cada persona é `.claude/agents/<nome>.md` e cada skill é `.claude/skills/<nome>/SKILL.md`, na pasta do projeto ou na global (`~/.claude`). Canais `claude.listar`, `claude.gravar` e `claude.apagar`: a interface manda id do projeto, tipo, escopo e nome (letras minúsculas, números e hífen), nunca caminho; gravar e apagar no projeto exigem pasta confiável; `.claude` que aponta para fora do projeto é ignorada na leitura e recusada na escrita; gravação atômica. O que o Claude Code não tem (nome de exibição, papel, cor, conta, modelo e a escolha exata de ferramentas) vai na chave `mimic` do frontmatter, que ele ignora; campos desconhecidos e permissões que não são do Mimic voltam iguais ao gravar, e agente sem `tools` continua herdando tudo até alguém mexer nas ferramentas. Apagar uma skill tira o SKILL.md e só remove a pasta se ficar vazia. As mudanças numa persona ficam pendentes até "Salvar" (com "Descartar"); "Criar o time" grava Ragnar, Lagertha, Rollo, Floki, Bjorn e Ivar. A `testar-fluxo` vem com o Mimic e se instala no projeto ou global com um clique. No artefato de teste, a pasta global é uma pasta própria nos dados do Mimic.
Alternativas descartadas: guardar personas num banco do Mimic e gerar os arquivos à parte (duas fontes da verdade; o Claude Code não veria a edição feita à mão); arquivo lateral só com os dados do Mimic (some quando a pessoa copia o .md).
Não coberto: contagem real de uso das skills (aparece só quando existir); skills de plugins.
Custo de reverter: médio.
Status: vigente

## D-272 — Exceção à RG-1 para banco de dados e CloudWatch
Data: 2026-11-24
Decidido por: Eduardo (aceitou a recomendação)
Decisão: o Mimic pode abrir conexão de rede para banco de dados e AWS CloudWatch, só quando a pessoa conectar, só para o host que ela cadastrou, com a senha no cofre do sistema (safeStorage) e produção sempre só leitura. Vale para a fatia que tornar Banco e CloudWatch reais; até lá nada muda.
Custo de reverter: baixo (nenhum código depende ainda).
Status: vigente

## D-273 — Indexação: o nome é "indexando o projeto" e as ações esperam sozinhas
Data: 2026-11-24
Decidido por: Eduardo ("o nome disso não é indexação? eu não tenho que ficar esperando, melhore isso"); a forma técnica é da sessão
Contexto: com o TypeScript ainda carregando o projeto (D-256, 10 a 15 s depois do primeiro arquivo), Ctrl+clique, F12, renomear, referências, correções e formatar respondiam "A inteligência de TypeScript não está pronta" e a pessoa tinha de repetir o gesto depois.
Decisão: (1) o estado "carregando" passa a se chamar "indexando o projeto" na barra. (2) A ação pedida com o servidor a caminho (parado, iniciando, indexando, reiniciando) mostra "Indexando o projeto… segue sozinho assim que terminar (Esc cancela)" junto do cursor e roda sozinha quando o servidor fica pronto (`esperar-indexacao.ts`). Some sem barulho se a pessoa mudar de aba, editar ou mover o cursor; Esc ou outra ação cancela; servidor em erro ou indisponível avisa o motivo; desiste depois de 2 min com "A inteligência não respondeu a tempo". O menu de contexto deixa de desabilitar os itens durante a indexação.
Alternativas descartadas: mandar o pedido direto ao servidor durante a carga → o intermediário responde vazio em 5 s (R-15.7) e a pessoa veria "Nenhuma definição encontrada", que engana; indexar ao abrir o projeto, antes do primeiro arquivo → um tsserver a mais por projeto ativado (centenas de MB), a decidir pelo Eduardo.
Custo de reverter: baixo (um módulo e o `prontaPara` das ações).
Status: vigente

## D-274 — Pesquisa global na barra de arquivos (Ctrl+Shift+F)
Data: 2026-11-24
Decidido por: Eduardo (pedido: "cria um atalho pra fazer uma busca de arquivos e pastas, ou palavras, daí mostra uma pesquisa diferenciada, essa pesquisa é global na aba de arquivos, sempre que clicar, ele abre uma aba nova"); a forma técnica é da sessão
Decisão: (1) Ctrl+Shift+F, ou a lupa no topo da barra de arquivos, troca a árvore pelo painel de pesquisa do projeto ativo (a árvore continua montada por baixo, escondida e `inert`, com a rolagem e as pastas abertas); o campo recebe o foco. Esc com texto limpa o campo; Esc com o campo vazio, ou o botão "Voltar para os arquivos", devolve a árvore. O atalho é do Mimic também com o foco no terminal (entra na lista de `teclas-do-mimic.ts`) e o CodeMirror não usa essa tecla. (2) Os resultados vêm em três seções com contagem: Pastas e Arquivos (a mesma correspondência aproximada de Ctrl+P, até 50 de cada, sobre a lista do índice de arquivos que já existe: nenhuma varredura nova para nome) e No texto (as ocorrências do que foi digitado, agrupadas por arquivo, cada uma com o número da linha e o trecho com o achado destacado). "Aa" diferencia maiúsculas e "ab" exige palavra inteira; os dois valem só para o texto (o nome continua sem diferenciar maiúsculas nem acento). Pesquisa 250 ms depois da última tecla; o texto digitado é sempre literal (nunca expressão regular). (3) Clique ou Enter em um arquivo abre a aba dele no editor (o editor não tem aba de prévia: toda aba aberta é fixa; se o arquivo já tem aba, ela é ativada, porque o editor não duplica aba do mesmo arquivo) e a ocorrência abre já na linha e coluna (o mesmo "abrir no ponto" das referências); o painel continua aberto para o próximo resultado. Clique ou Enter em uma pasta abre as pastas-mãe e ela na árvore, seleciona e devolve a árvore. Setas, PageUp e PageDown escolhem sem tirar o foco do campo. (4) Canal `arquivos.pesquisar` (`projetoId`, `pastaId`, `consulta`, `maiusculas`, `palavraInteira`): o principal procura o texto nos arquivos da lista do índice (sem `node_modules`, `.git` nem link ou junção), lendo só pelo confinamento por caminho real de `arquivos/`; pula arquivo acima de 1 MiB e binário (byte nulo nos primeiros 8 KiB, o que inclui UTF-16). Tetos: 200 arquivos com ocorrência, 2.000 ocorrências ao todo, 100 por arquivo (o total do arquivo vem inteiro), trecho de até 200 caracteres e prazo de 10 s; passou de qualquer um, a resposta vale com o que achou e vem `limitado`, e a tela diz "Mostrando só as primeiras N ocorrências". Uma pesquisa nova do mesmo projeto cancela a que ainda corre. Lista de arquivos ainda sendo montada: responde `indexando` e a tela refaz sozinha quando `arquivos.indiceMudou` chega. Só caminhos relativos atravessam o IPC (D-050); nem o texto digitado nem conteúdo de arquivo vão ao log. (5) Escopo: o projeto ativo, na pasta que ele tem (a v1 tem uma pasta por projeto).
Alternativas descartadas: expressão regular (a pessoa não pediu; abriria a busca a expressão que trava o principal); varrer o disco de novo a cada pesquisa para achar os arquivos (o índice já os tem e já é mantido pelos eventos de disco); refazer a pesquisa a cada mudança de disco com o painel aberto (cada salvamento custaria até 10 s de leitura); abrir o painel como janela por cima de tudo, como Ctrl+P (o pedido é "na aba de arquivos"); aba de prévia que a próxima substitui (o pedido é uma aba nova a cada clique).
Não coberto: substituir texto; incluir e excluir pastas por padrão (glob); pesquisa em `node_modules`; arquivo em UTF-16; textos da interface ainda sem conferência da UX/UI.
Custo de reverter: baixo (um canal, um painel e uma tecla).
Status: vigente

## D-275 — O TypeScript indexa ao abrir o projeto, antes da primeira aba
Data: 2026-11-24
Decidido por: Eduardo ("sim, indexa ao abrir o projeto", aceitando o custo de memória apresentado); a forma técnica é da sessão
Contexto: mesmo com as ações esperando sozinhas (D-273), o primeiro Ctrl+clique depois de abrir o primeiro .ts ainda esperava os 10 a 15 s em que o tsserver carrega o projeto, porque o servidor só iniciava com a primeira aba.
Decisão: ao ativar um projeto disponível com tsconfig.json ou jsconfig.json na raiz, o principal escolhe um .ts/.tsx do projeto (arquivos/arquivo-de-aquecimento.ts: em largura a partir de src/, depois a raiz; main/index/app/server primeiro; sem node_modules, .git e saídas de build; até 40 pastas e 4 níveis; texto até 512 KiB) e o intermediário o abre por baixo só nos servidores que avisam carregamento (o TypeScript). A barra mostra "indexando o projeto" enquanto isso. Os problemas desse documento não vão à interface. A primeira aba de verdade que usa o mesmo servidor toma o lugar dele (o mesmo arquivo sai antes; outro sai depois, sem o servidor ficar sem documento no meio). Uma tentativa por projeto enquanto ele estiver na barra; fechar o projeto tira o documento. O servidor de projeto inativo continua suspendendo pela regra de R-15.4, e volta ao reativar o projeto.
Alternativas descartadas: subir o servidor sem abrir documento → o tsserver só carrega o projeto no primeiro arquivo aberto, nada se ganharia; usar a lista do índice de arquivos (Ctrl+P) → ela só é montada na primeira busca, e montá-la inteira para achar um arquivo custa mais que ler algumas pastas.
Custo: um tsserver por projeto ativo (centenas de MB em projeto grande), que já existiria na primeira aba .ts.
Custo de reverter: baixo (um módulo em arquivos/, o aquecer do intermediário e a ligação em index.ts).
Status: vigente

## D-276 — A pesquisa global abre sobre a janela inteira, como o Spotlight
Data: 2026-11-24
Decidido por: Eduardo ("essa pesquisa tem que parecer com a pesquisa do Claude e do Mac, aquela barra que abre em cima de tudo; pode aplicar um blur no resto da janela"); a forma técnica é da sessão
Contexto: na D-274 a pesquisa global trocava a árvore de arquivos pelo painel de pesquisa, dentro da barra lateral.
Decisão: a pesquisa vira um <dialog> modal no centro da janela, 760 px de largura, a 12vh do topo, até 72vh de altura, com o resto da janela desfocado e escurecido atrás (::backdrop com blur). Campo grande com lupa, Aa, ab e Esc na mesma linha; os grupos Pastas, Arquivos e No texto embaixo; rodapé com as teclas (setas, Enter, Esc). Escolher um arquivo ou ocorrência fecha a pesquisa e abre a aba (na linha); pasta fecha e mostra a pasta na árvore. Esc limpa o texto e, vazio, fecha; o clique fora fecha; o foco volta para onde estava. Ctrl+Shift+F abre com ou sem a árvore na tela e em qualquer módulo. A árvore não é mais escondida pela pesquisa. Depois do primeiro retorno do Eduardo ("faz ela maior, coloca ícones, deixa mais bonita e faz o bendito blur"): caixa de 880 px com campo de 76 px, lupa na cor do projeto, ícone em azulejo colorido por tipo (pasta, arquivo, texto), estado vazio com os três tipos, linha escolhida com a cor do projeto e a tecla Enter, rodapé com as teclas e o total; desfoque forte (22 px) com véu leve; só as 4 melhores pastas e os 6 melhores arquivos na tela, com o total na contagem.
Alternativas descartadas: manter na barra lateral → pedido explícito de barra flutuante; janela à parte do sistema → o Mimic não abre janela fora da dele.
Custo de reverter: baixo (o componente e o CSS da pesquisa; o canal e a lógica não mudam).
Status: vigente (substitui a parte de interface da D-274)

## D-277 — Contas de IA de verdade: conectar, gerenciar, plano e limites do Claude e do Codex
Data: 2026-11-25
Decidido por: Eduardo (pediu conectar e gerenciar as contas e ver o plano e os usos semanal e da sessão atual, do Claude e do Codex); a forma por Claude
Contexto: o seletor de contas e a tela de consumo (D-266) usavam dados de exemplo.
Decisão:
- Conta = uma pasta de login do próprio programa. A conta do sistema (`~/.claude`, com o perfil em `~/.claude.json`; `CODEX_HOME` ou `~/.codex`) aparece sozinha quando tem login e não pode ser removida pelo Mimic. "Conectar conta" cria `<dados do Mimic>\contas\<id>` e roda `claude auth login` (com CLAUDE_CONFIG_DIR) ou `codex login` (com CODEX_HOME), sem janela; o programa abre o navegador. O login aberto é encerrado em 10 min. Remover para o login, apaga a pasta própria e tira a conta.
- O registro (`contas.json` nos dados do Mimic) guarda id, provedor, apelido, se a pasta é própria e a conta em uso por provedor; nenhum token. O token é lido do arquivo do programa, só no principal, e só vai ao cabeçalho do pedido de uso.
- Plano e e-mail vêm do login guardado (Claude: `subscriptionType` e `rateLimitTier`, "Max 5x"; Codex: o `id_token`, e o `plan_type` da resposta). Os limites vêm do provedor, no mesmo endereço do `/usage` do Claude Code (`api.anthropic.com/api/oauth/usage`: `five_hour` = sessão atual, `seven_day` = semana, `seven_day_opus`/`seven_day_sonnet` = semana do modelo) e do `/status` do Codex (`chatgpt.com/backend-api/wham/usage`: janela primária = sessão, secundária = semana). Lidos no máximo a cada minuto; "Atualizar" força, no máximo a cada 5 s. 401/403 = "login venceu"; sem resposta mantém a última leitura com "lido há".
- Exceção à RG-1 (R-16.8): o módulo de rede ganha `rede/uso-das-contas.ts`, com os dois destinos fixos no código, só GET, certificado validado, sem redirecionamento, 10 s e 1 MiB. O Mimic nunca renova o token (isso trocaria o login do próprio programa); token vencido aparece como "login venceu".
- O Kaiser usa a conta do Claude marcada "em uso" (CLAUDE_CONFIG_DIR quando é uma conta própria). Clicar numa conta no seletor da barra de título marca ela.
- Canais `contas.listar`, `contas.conectar` e `contas.alterar` (ativar, entrar, renomear, remover). A interface manda id, provedor e apelido; nunca caminho, token ou comando. No artefato de teste nada sai para a rede e o login é de mentira.
- Grok e Gemini saíram (não há como ler o uso deles); o gráfico de tokens por dia, projeto e persona (era exemplo) saiu da tela até haver dado real.
Alternativas descartadas: renovar o token pelo Mimic (rotaciona o refresh token e desloga o programa); ler os limites só dos registros locais do Codex (ficam velhos e o Claude não grava); abrir o login num terminal do Mimic (o programa já abre o navegador sozinho).
Não coberto: o login e a leitura dos limites não foram rodados de ponta a ponta contra os provedores nesta sessão (o acesso ao token pela sessão foi barrado); o Codex não está instalado nesta máquina; a conversa do Kaiser retomada depois de trocar de conta pode não achar a sessão anterior (cada conta tem a sua pasta de sessões); os outros módulos (Agentes, Skills, Automações, Code review, Banco, CloudWatch e Integrações) continuam só em `npm run dev`.
- O seletor de contas na barra de título e a tela Contas e consumo valem também no executável (o resto da barra de módulos segue só em desenvolvimento); a tela ganhou "Fechar", já que no executável não há barra de módulos para sair dela.
Custo de reverter: médio.
Status: vigente

## D-278 — Atualização automática pelos lançamentos do GitHub, sem instalador
Data: 2026-11-25
Decidido por: Eduardo (baixar pelo `gh` já logado; perguntar antes de baixar; receber também os alpha); a forma por Claude
Contexto: cada versão nova era baixada e extraída à mão. O Smart App Control barra instalador sem assinatura (D-096, D-098), então o caminho comum (electron-updater com instalador NSIS) fica de fora.
Decisão:
- O build leva o commit (`__MIMIC_COMMIT__`). Na cópia de uso diário, o Mimic confere os lançamentos do repositório fixo `savant-digital-devs/mimic` pelo `gh` da pessoa, 15 s depois de abrir e a cada 4 h, com duas operações novas e fechadas no executor do `gh` (listar os lançamentos e baixar um zip `Mimic-<versão>-<commit>-windows-x64.zip` de uma etiqueta `v<semver>`). Nenhum token fica no Mimic; o repositório continua privado.
- Só oferece o lançamento mais novo, e só se este Mimic é um lançamento mais antigo da lista; um build que não saiu de lançamento (desenvolvimento, commit sem lançamento) nunca é trocado. Os alpha contam.
- A barra de status mostra "Versão X disponível"; só depois de "Baixar e instalar" o zip é baixado para os dados do Mimic, conferido contra o SHA-256 que o GitHub publica para o arquivo (diferente = nada é instalado), extraído com o tar do Windows numa pasta provisória e renomeado para `%LOCALAPPDATA%\Programs\Mimic\versoes\<versão>-<commit>` (o mesmo lugar do `npm run instalar`, D-054). O atalho "Mimic" do Menu Iniciar passa a apontar para ela; ficam a nova e as duas anteriores, nunca a que está aberta. "Reiniciar" fecha pelo caminho normal (pergunta texto não salvo) e abre a versão nova; sem reiniciar, ela vale na próxima abertura pelo atalho.
- A versão nova é o mesmo `electron.exe` original renomeado (D-098), então o Smart App Control a trata como a anterior. Os dados (`%APPDATA%\Mimic`) são os mesmos para todas as versões.
- Sem `gh`, sem login nele, ou com falha, a barra diz isso; nada trava. Desligada em `npm run dev` e no artefato de teste.
Alternativas descartadas: electron-updater com instalador NSIS ou Squirrel (instalador sem assinatura é barrado pelo Smart App Control); lançamentos públicos (exporia o Mimic); token do GitHub guardado no Mimic (o `gh` já guarda no cofre do Windows).
Não coberto: quem abre o zip antigo direto (fora do atalho) continua nele até reiniciar pela barra; a primeira versão com atualização automática tem de ser baixada à mão.
Custo de reverter: baixo (desligar a verificação).
Status: vigente

## D-279 — Barra de módulos também no executável, com os protótipos marcados como prévia
Data: 2026-11-25
Decidido por: Eduardo (escolheu "os reais + prévias marcadas"); a forma por Claude
Contexto: ele baixou o executável e não achou o que viu em `npm run dev`: a barra de módulos era só de dev desde a D-251.
Decisão: a barra de módulos, os painéis e as telas cheias aparecem também no executável. Kaiser (conversa e sessões), Agentes e personas, Skills e Consumo são reais. Automações, Code review, Banco de dados, AWS CloudWatch e Integrações seguem protótipo: levam o selo "Prévia · dados de exemplo" na tela e na dica do ícone, e as sugestões do painel do Kaiser também. Os números e o ponto de atividade nos ícones, o sino de notificações e os itens de exemplo da barra de status continuam só em `npm run dev`, porque seriam lidos como dado real.
Alternativas descartadas: só os módulos reais (ele não veria as prévias); o exe igual ao dev sem aviso (dado inventado parecendo real).
Custo de reverter: baixo (a marca `previa` em modulos.ts).
Status: vigente

## D-280 — Logos de verdade do Claude e do Codex nas contas
Data: 2026-11-25
Decidido por: Eduardo ("usa a logo de vdd do Claude e do codex"); a fonte por Claude
Decisão: as siglas "C" e "O" das contas viram os logos coloridos do Claude e do Codex, copiados uma vez do pacote `@lobehub/icons-static-svg@1.106.0` (MIT), com origem e hash em `src/interface/modulos/marcas/ORIGEM.md`. Nada é baixado no build nem ao rodar.
Alternativas descartadas: Simple Icons (não tem mais o logo da OpenAI); desenhar à mão (não seria o logo de verdade).
Custo de reverter: baixo.
Status: vigente

## D-281 — Contas do GitHub são as do `gh`, com uma conta por projeto
Data: 2026-11-25
Decidido por: Eduardo ("contas do GitHub (gh)" e "qual conta é pra cada projeto"); a forma por Claude
Contexto: o repositório do Mimic é privado; com a conta errada ativa no `gh`, a verificação de versão dava 404 e a barra mostrava "Atualização falhou" a cada verificação. E não havia onde ver ou trocar as contas do GitHub.
Decisão:
- Na tela Contas e consumo, a seção GitHub lista as contas logadas no `gh` (login, ativa, login vencido), troca a ativa (`gh auth switch`), conecta uma nova pelo navegador (`gh auth login --web`, com o código de uso único na tela) e tira uma conta (`gh auth logout`). O Mimic não guarda token.
- Cada projeto pode ter a sua conta (`github-dos-projetos.json`, só id e login). Ao ativar o projeto, o Mimic troca a conta ativa do `gh` por ela, antes da busca automática. Isso vale para o `gh` do computador todo e para o git quando ele usa o `gh` como credencial; o ajudante de credencial do `gh` só entrega a conta ativa, por isso a troca em vez de uma credencial por repositório.
- A atualização tenta a conta ativa e, sem acesso (404/403), as outras contas válidas do `gh`, pedindo ao `gh` o token da conta e passando só ao processo filho (sem guardar nem registrar); lembra a que funcionou enquanto o Mimic está aberto. Nenhuma conta com acesso vira "Atualizações: sem acesso", não "falhou".
- Falha passageira da verificação automática (rede, GitHub fora) fica calada e tenta de novo depois; só a verificação pedida pela pessoa mostra a falha. Download com prazo de 60 min (eram 15).
Alternativas descartadas: credencial por repositório pelo `gh` (o ajudante dele ignora o usuário pedido); guardar tokens no Mimic.
Custo de reverter: médio.
Status: vigente; em parte substituída por D-299 e D-302

## D-282 — Ícone do Mimic na barra de tarefas
Data: 2026-11-25
Decidido por: Claude (relato do Eduardo: aparecia o ícone do Electron)
Decisão: o Mimic copia o `mimic.ico` para `%LOCALAPPDATA%\Programs\Mimic\mimic.ico` e aponta a janela para ele (`setAppDetails`: id do aplicativo, ícone e comando para reabrir). Instalado pela atualização, o comando para reabrir é o atalho do Menu Iniciar, que sempre aponta para a versão mais nova; fixar o Mimic na barra continua valendo depois das atualizações. O Mimic.exe continua o do Electron sem alteração (D-098).
Custo de reverter: baixo.
Status: vigente

## D-283 — Busca automática (git fetch) a cada 5 min em pasta confiável
Data: 2026-11-25
Decidido por: Eduardo (aceitou a recomendação "fetch a cada 5 min"); a forma por Claude
Contexto: os ↑↓ da barra contavam só até o último fetch feito à mão (R-10.5: o Mimic não fazia fetch).
Decisão: exceção à R-10.5. O Mimic roda `git fetch` em cada projeto aberto, disponível e confiável a cada 5 min, e no projeto que vira o ativo (se a última busca dele tem mais de 1 min). Sem pergunta de credencial (nem terminal nem janela do Git Credential Manager), sem ganchos, sem manutenção automática, sem submódulos, um por vez, 60 s no máximo. Em modo restrito não roda, porque no fetch o git obedece a comandos do `.git/config` do repositório (`core.sshCommand`, `credential.helper`, `remote.*.uploadpack`); a dica da branch diz isso.
Custo de reverter: baixo.
Status: vigente

## D-284 — Pasta sem git dentro de outro repositório é "sem git"
Data: 2026-11-25
Decidido por: Eduardo (a regra: "se não tiver branch mostra nada"); a forma por Claude
Contexto: com dois projetos abertos, ao ativar o back a barra continuava mostrando a mesma branch do front. Reproduzido: a pasta do back não é repositório, mas uma pasta acima dela é (um `git init` antigo, por exemplo); o git sobe até ela e o Mimic mostrava a branch de lá, com o mesmo nome da do front.
Decisão: projeto em subpasta de um repositório só é desse repositório se a subpasta está no último commit dele (`git rev-parse --verify HEAD:./`), como a pasta de um monorepo. Se não está, o estado é "sem git", e a busca automática (D-283) não roda nele. Na raiz do repositório nada muda.
Alternativas descartadas: `GIT_CEILING_DIRECTORIES` na pasta do projeto (quebraria o projeto aberto numa pasta de monorepo); mostrar a branch de cima com um aviso (contraria a regra pedida).
Custo de reverter: baixo.
Status: vigente

## D-285 — Contas do GitHub na barra de título; logos sem moldura
Data: 2026-11-25
Decidido por: Claude (relato do Eduardo: não achava onde ver as contas do git; o ícone do Claude "não ficou legal")
Decisão: ao lado das contas de IA, um botão com a marca do GitHub e a conta ativa do `gh`. Abre a lista das contas (clique troca a ativa), a conta do projeto aberto e "Gerenciar contas…", que leva à seção GitHub de Contas e consumo (D-281). Sem `gh` instalado, o botão não aparece. Os logos do Claude e do Codex perdem o quadrado de fundo e aparecem só com a marca. A marca do GitHub vem do mesmo pacote MIT dos outros logos.
Custo de reverter: baixo.
Status: vigente, em parte substituída pela D-294; em parte substituída por D-299 e D-302

## D-286 — Uma pesquisa só: Ctrl+P e a barra do título abrem a do Spotlight
Data: 2026-11-26
Decidido por: Claude (relato do Eduardo: "cadê a barra de pesquisa?", com o print do Ctrl+P abrindo o "Abrir arquivo pelo nome", pequeno e sem desfoque)
Contexto: havia duas pesquisas. O Ctrl+P abria a antiga (F-12, campo pequeno no topo) e a do Spotlight (D-276) só abria por Ctrl+Shift+F ou pela lupa no topo da árvore, que some com outro módulo na tela. Para quem procurava a do Spotlight, ela parecia ter sumido.
Decisão: Ctrl+P, Ctrl+Shift+F, a lupa da árvore e o clique na pílula do centro da barra de título abrem a mesma pesquisa sobre a janela (pastas, arquivos e texto, com o resto desfocado). A pílula do centro ganha a lupa à esquerda e "Ctrl P" à direita e realça no hover. O "Abrir arquivo pelo nome" deixa de ter atalho.
Alternativas descartadas: manter as duas (a confusão continua); estilizar o Ctrl+P como Spotlight (duas buscas com a mesma cara e resultados diferentes).
Custo de reverter: baixo.
Status: vigente, em parte substituída pela D-294

## D-287 — A aba Agentes e personas abre no organograma das equipes
Data: 2026-11-26
Decidido por: Eduardo ("a aba mostra todos os principais agentes e sua equipe como um organograma; os maculados são a base e não devem aparecer"); a forma por Claude
Decisão: a aba abre na visão "Equipes": cada equipe com o líder no topo e os capitães abaixo, com nome, papel e modelo; o clique num cartão abre a persona na visão "Editar personas" (a lista e o editor de antes). A equipe vem da chave `mimic` do frontmatter (`equipe` e `nivel`: lider, capitao ou base), escrita pelo gerador do Kaiser e mantida quando a persona é salva pelo Mimic. Nível `base` (os Maculados) e persona sem equipe não aparecem no organograma (ficam no editor); os capitães ficam centralizados. Foto: `claude.listar` devolve, para cada agente, a imagem de `agents/avatares/<nome>.png|jpg|jpeg|webp` (até 400 KB) como `data:`, e o cartão a mostra no lugar da inicial; a foto não se grava pela tela.
Custo de reverter: baixo.
Status: vigente

## D-288 — Versão instalada e atualização manual nas Configurações
Data: 2026-11-27
Decidido por: Eduardo ("criar algo que mostre a versão e que me permita fazer uma atualização manual, porque do jeito que está agora não consigo"); a forma por Claude
Contexto: a atualização só aparecia na barra de status quando havia algo a dizer (D-278), e a seção "Sobre" mostrava a versão do pacote (0.1.0), não a do lançamento. Quem não via o aviso não tinha onde conferir a versão nem pedir a atualização.
Decisão: a seção "Sobre" das Configurações ganha a linha "Versão instalada": a versão do lançamento (ou a do pacote, marcada "build local, fora dos lançamentos"), a situação da atualização em uma frase (em dia, disponível com o tamanho, baixando, instalando, pronta, sem gh, sem login, sem acesso, falhou com o motivo) e os botões "Procurar atualização" e, quando cabe, "Baixar e instalar <versão>" ou "Reiniciar agora". Usa os mesmos canais da barra (atualizacao.estado e atualizacao.agir); "Procurar" é uma verificação pedida, então a falha aparece. A linha antiga "Versão 0.1.0" sai.
Alternativas descartadas: instalar de um zip escolhido pela pessoa (fura a conferência do SHA-256 com o GitHub, D-278).
Custo de reverter: baixo.
Status: vigente

## D-289 — O foco devolvido ao voltar para a janela não abre a dica
Data: 2026-11-27
Decidido por: Claude (correção: "toda vez que dou Alt+Tab ou abro novamente a tela do Mimic, ele fica mostrando esse tooltip infinitamente", Eduardo)
Decisão: entre o `blur` da janela e a tarefa seguinte ao `focus` dela, o `focus` de um controle não abre a dica do Tooltip. O foco pelo teclado e o mouse continuam abrindo.
Custo de reverter: baixo.
Status: vigente

## D-290 — As laterais da barra de título não encolhem abaixo do conteúdo
Data: 2026-11-27
Decidido por: Claude (correção: os chips da direita sobrepunham a pílula de pesquisa)
Decisão: a grade da barra de título passa a `minmax(auto, 1fr) minmax(0, 560px) minmax(auto, 1fr)`: os chips da direita (Kaiser, conta do Claude, GitHub, task/PR) nunca transbordam para o centro; quem cede espaço é a pílula do centro, com o nome do projeto cortado. A pílula ocupa a coluna inteira, até 560 px (sai o mínimo de 420 px).
Custo de reverter: baixo.
Status: vigente

## D-291 — A dica do seletor de visão abre para cima e a janela nunca rola
Data: 2026-11-27
Decidido por: Claude (correção: passar o mouse em Terminal e Dividir mostrava barras de rolagem na janela)
Decisão: no pé da janela, o seletor de visão abre a dica para cima (`acima-fim`); `html` e `body` ficam com `overflow: hidden`, para nenhuma dica que passe da borda criar rolagem na janela inteira.
Custo de reverter: baixo.
Status: vigente

## D-292 — Temas por projeto: Padrão, Trabalho, Free e Pessoal
Data: 2026-11-27
Decidido por: Eduardo ("quero temas diferentes para o Mimic, que alterem cores, fontes, e de acordo com foco: trabalho, free, pessoal; uma interface diferenciada para cada projeto"); os temas por Claude
Decisão: cada projeto escolhe um tema nas configurações dele (amostras clicáveis, vale na hora), gravado em `interface.tema` de `projetos.json` (campo opcional; ausente ou inválido vale Padrão, sem mudar o formato). O `<html>` recebe `data-tema` do projeto ativo e `temas.css` troca superfícies, texto, fontes e raios; a cor do projeto continua o destaque. Trabalho: frio e sóbrio, Segoe UI Variable e Cascadia Mono, cantos retos. Free: a identidade da pesquisa global, violeta profundo com luz da cor do projeto nas áreas grandes, Sora, cantos generosos. Pessoal: quente, Bahnschrift e Cascadia Code, luz suave. Só fontes embutidas e do Windows, com as embutidas de reserva. As áreas grandes passam a pintar `--ambiente` (liso no Padrão).
Alternativas descartadas: tema global único (o pedido é por projeto); fontes da rede (a política de conteúdo não permite e o Mimic não busca nada na rede).
Custo de reverter: baixo.
Status: vigente; em parte substituída por D-299

## D-293 — O preparar aceita os watchers pré-compilados do servidor do Tailwind
Data: 2026-11-27
Decidido por: Claude (o `npm run preparar` de um clone novo barrava `@tailwindcss/language-server/bin/watcher-*.node`)
Decisão: a conferência de binários aceita, além de `prebuilds/` e de pacotes por plataforma, uma lista fechada de pastas exatas de pacotes que publicam binários prontos: hoje só `@tailwindcss/language-server/bin/` (arquivos diretamente nela). Nada é compilado; um .node em qualquer outro lugar continua barrando.
Custo de reverter: baixo.
Status: vigente

## D-294 — Barra de título limpa: sem pesquisa e sem Kaiser; a conta do GitHub vai para a barra de status
Data: 2026-11-27
Decidido por: Eduardo ("a barra de pesquisa não precisa aparecer aí, já sabemos que é Ctrl+P"; "como já tem um botão pro Kaiser na barra da esquerda, não faz sentido ele estar aqui em cima"; "o usuário do git que estamos usando deixa na parte inferior, ao lado da branch e das changes"); a forma por Claude
Decisão: o centro da barra de título volta a ser só o projeto e o arquivo ou terminal ativo, sem fundo de pílula, sem lupa, sem "Ctrl P" e sem abrir a pesquisa no clique (a pesquisa continua no Ctrl+P, no Ctrl+Shift+F e na lupa da árvore, D-286). O botão "Kaiser" sai da barra de título; o Kaiser fica na barra lateral (D-262) e no Ctrl+I. O seletor das contas do GitHub (D-285) sai da barra de título e vira item da barra de status, logo depois da branch: a marca e a conta ativa, sem pílula; o clique abre a mesma lista, para cima. Ficam na barra de título: ícone, "Mimic", projeto, contas de IA, chip da task e PR e o sino.
Alternativas descartadas: manter a pílula sem a ação de pesquisa (parece clicável e não faz nada).
Custo de reverter: baixo.
Status: vigente; em parte substituída por D-295

## D-295 — Workspace é um grupo de projetos; o Mimic vira "Mimic Labs" na barra de título
Data: 2026-11-27
Decidido por: Eduardo (aceitou a recomendação; "não curto que o projeto seja identificado dessa forma"; "desce o ícone do Mimic pra essa parte da barra lateral"; "o seletor de projetos/workspaces deixa aqui no topo, antes do nome da pasta e da pesquisa"; "lá em cima ficaria Mimic Labs")
Decisão: workspace deixa de ser sinônimo de projeto aberto (substitui essa parte da D-266). Workspace = grupo de projetos com nome, cor, ícone, perfil do git e tema (D-292), por exemplo Hiperbanco e Savant Labs. Projeto = uma pasta ou repositório dentro dele, com árvore, terminais e inteligência próprios. A coluna da esquerda mostra no topo o ícone do Mimic e, abaixo, os workspaces com ícone e cor (sem iniciais). O topo do explorador ganha o seletor dos projetos do workspace ativo, antes do nome da pasta e da lupa. A barra de título mostra "Mimic Labs". Abrir uma pasta com vários repositórios (como `hiperbanco-mimic`) oferece criar o workspace com eles, perguntando perfil do git e tema; os dois se trocam depois nas configurações do workspace.
Pendente: detalhes na spec da fatia (migração dos projetos já abertos, o que é o perfil do git, ícones).
Status: vigente

## D-296 — Terminal marcado pelo workspace e pelo projeto, sem trava
Data: 2026-11-27
Decidido por: Eduardo ("só vai associar, um marcador pra quando tiver muitas guias abertas não confundir; não é uma trava real")
Decisão: cada terminal leva a marca (cor e nome) do workspace e do projeto onde foi aberto, nas abas, na barra de status e em qualquer lista de terminais, e abre na pasta do projeto. Nada impede o processo de sair da pasta.
Alternativas descartadas: isolamento do Windows (token restrito), avisar quando o comando sai da pasta.
Status: vigente

## D-297 — Notificações de verdade: o que avisa
Data: 2026-11-27
Decidido por: Eduardo
Decisão: o sino (hoje protótipo, D-266) passa a avisar: terminal que terminou ou falhou fora da tela; agente que aguarda a pessoa; PR e CI das branches abertas; versão nova do Mimic; code review nas duas pontas (review recebido numa PR sua, resposta a um review que você fez, pedido de review para você). O code review vira uma automação a cada 5 minutos, conduzida por um processo próprio (skills e agente). Antes do código, brainstorming com o Eduardo sobre esse processo.
Status: vigente, a desenhar

## D-298 — Detalhes do workspace: migração, perfil do git, ícone e árvore
Data: 2026-11-27
Decidido por: Eduardo (aceitou as recomendações; na árvore: "mostra um select que permite navegar entre eles")
Decisão: (1) os projetos já abertos entram num workspace "Geral", e a pessoa move cada um depois; nada se perde. (2) Perfil do git = conta do `gh` + nome e e-mail dos commits: o Mimic grava o autor no `git config` local de cada repositório do workspace e troca a conta ativa do `gh` ao entrar nele (estende a D-281 do projeto para o workspace). (3) Workspace identificado por um ícone de uma biblioteca embutida e uma das 8 cores, com o nome na dica; sem iniciais. (4) O topo do explorador tem um select com os projetos do workspace; a árvore mostra o projeto escolhido, com os terminais e a inteligência dele.
Status: vigente; em parte substituída por D-299 e D-302

## D-299 — Workspaces e notificações: perfil do git, conta por terminal, tema, varredura e avisos
Data: 2026-11-27
Decidido por: Eduardo ("sim pra tudo", aceitou as dez recomendações da rodada)
Decisão:
1. O perfil do git do workspace é um perfil do `~/.config/git-identidades/perfis.conf` (só leitura pelo Mimic; sem cadastro próprio). O Mimic mostra a identidade efetiva de cada repositório e se ela diverge do perfil.
2. O Mimic não troca mais a conta global do `gh` (substitui essa parte da D-281). Cada terminal do workspace nasce com o `GH_CONFIG_DIR` do perfil, e as chamadas do Mimic ao `gh` usam a conta do perfil do workspace do projeto.
3. Tema e cor passam a ser do workspace; a cor da janela é a do workspace. O projeto mantém uma cor própria só como marca (select e abas de terminal). O tema por projeto da D-292 vira o tema do workspace.
4. Ao abrir uma pasta com vários repositórios, entram os de `dev/` quando a pasta tem `dev/` e `analise/`; `analise/` e worktrees ficam de fora; com o `projetos.json` do Kaiser na raiz, o Mimic usa a lista dele.
5. O nome continua "Workspace".
6. Toast do Windows só para: agente aguardando, CI que falhou numa PR sua, pedido de review e resposta a um review seu. O resto só no sino.
7. Texto do toast genérico (tipo e projeto, sem título de PR nem conteúdo de comentário); o detalhe só dentro do Mimic.
8. O histórico do sino guarda em disco só identificadores (para não repetir aviso), nunca conteúdo.
9. A consulta ao GitHub continua com a janela minimizada (exceção à R-16.5), só para as contas dos perfis dos workspaces abertos.
10. "Comando falhou" usa a integração de shell do PowerShell injetada pelo Mimic; o aviso vale para comandos de mais de 30 s que terminam fora da tela.
Fora desta decisão: a automação de code review a cada 5 min (brainstorming à parte, D-297).
Status: vigente


## D-300 — Automação de code review: rodada 1 do brainstorming
Data: 2026-11-27
Decidido por: Eduardo
Decisão:
1. Interruptor "Code review automático" por workspace e por projeto, desligado por padrão; hoje ele só faz code review na Hiperbanco.
2. Nível de autonomia: o agente analisa e deixa rascunho pronto; nada sai para o GitHub nem muda o código sem o gesto dele (opção B). Ciente de que há uma automação rodando a cada 5 minutos.
3. Code review tem duas pontas: quando ele revisa e quando ele é revisado. Em ambas, o agente segue as regras e os padrões do repositório, que vêm da `.kaiser/` de cada projeto; sem elas não aponta nem responde corretamente.
4. A automação a cada 5 minutos verifica, nas PRs dele: se a PR foi revisada, se responderam a um review, se o re-review foi revisado e se a PR foi aprovada. Todas as PRs de autoria dele ficam ligadas à automação sem ação manual, e o módulo Code review já as traz.
Fato levantado: só `baas`, `geopay-back` e `Backoffice-Cliente` têm `.kaiser/` completa (nos clones de análise do Kaiser); `CCB-Core-Api` e `core-api-global` têm a pasta vazia; os outros não têm. A skill `review-pr` do Kaiser lê as regras só da `.kaiser/` do clone de análise, nunca da cópia da PR.
Pendente: rodadas seguintes do brainstorming (conta e teto de consumo, blindagem do agente, o que o agente prepara em cada ponta, origem da `.kaiser/`).
Status: vigente

## D-301 — Automação de code review e processo "Regras do repositório": rodadas 2 e 3
Data: 2026-11-27
Decidido por: Eduardo ("sim", aceitou as recomendações Q4, Q5 e Q7 a Q14; "criar a pasta .kaiser já é um outro processo")
Decisão:
- Q4: a automação usa uma conta de IA própria, escolhida nas configurações dela; pausa em 80% do limite semanal dessa conta; no máximo 6 análises por hora; avisa no sino quando pausa.
- Q5: o agente só lê (sem editar arquivos, sem `gh` que escreva, sem shell além de leitura); conteúdo do GitHub é dado não confiável; correção proposta sai como diff.
- Q7: "minhas PRs" = todas as PRs abertas de autoria da conta do perfil do workspace nos repositórios do owner do perfil, mesmo sem projeto aberto; aba "Minhas PRs" do módulo Code review, com o estado de cada uma (aguardando review, review recebido, respondida, re-review pedido, aprovada, CI).
- Q8: ponta "fui revisado": a cada evento novo, o agente classifica cada comentário (procede, não procede, dúvida) com o motivo e a regra da `.kaiser`, escreve o rascunho da resposta e, quando procede, propõe o diff; "Aplicar" leva o diff ao worktree da task e o commit passa pelo gate do Kaiser; "Publicar respostas" manda os textos aprovados; o push é dele.
- Q9: ponta "eu reviso": rascunho no padrão da `review-pr` (comentários por linha classificados em bloqueante, sugestão, nitpick, e veredito proposto); em resposta a comentário dele, diz se resolve e propõe réplica ou "resolver"; aba "Para revisar"; publicação com um clique.
- Q10: o agente é o próprio Kaiser: `review-pr` e `respond-review` ganham o modo "rascunho" (gera textos e diff, nunca publica, nunca mexe no ClickUp); o Mimic chama esse modo. Mexer no plugin Kaiser está autorizado para isso.
- Q11: a `.kaiser` passa a ter um formato só, o da skill `kaiser-padroes`; `review-pr` e `respond-review` passam a ler esse formato; as três `.kaiser` antigas (baas, geopay-back, Backoffice-Cliente) são convertidas.
- Q12: a `.kaiser` fica no clone de análise `hiperbanco-mimic\analise\<projeto>\`, que passa a ser o clone de análise oficial; as `.kaiser` de `Downloads\Kaiser\repo\` são copiadas como ponto de partida.
- Q13: a automação só usa `.kaiser` aprovada pelo Eduardo (`perguntas.md` respondido e auditoria por amostra feita); sem isso, "Regras aguardando sua revisão".
- Q14: ordem: primeiro o processo "Regras do repositório" (piloto `geopay-back`), depois a automação de review.
Processo "Regras do repositório" (desenho aceito): gatilho (interruptor ligado sem `.kaiser` completa, ou `.kaiser` com mais de 30 dias ou 100 commits); grava só no clone de análise, fora do git por `.git/info/exclude`; levantamento pelo Jerren com a `kaiser-padroes` (Maculados por módulo em repositório grande); auditoria por amostra pela sessão principal; aprovação do Eduardo; manutenção semanal com diff das regras; skill nova de orquestração `regras-do-repositorio`; nenhuma persona nova.
Status: vigente

## D-302 — Decisões dos gaps de F-17 e F-18
Data: 2026-11-27
Decidido por: Eduardo ("ok", aceitou G1 a G12)
Decisão:
- G1: os avisos do sino guardam em disco, em claro, só tipo, `dono/repo`, número da PR e workspace (sem título, pessoa ou conteúdo); avisos de terminal ficam só em memória.
- G2: perfil "Nenhum" usa a conta ativa da pasta padrão do `gh` e entra nas consultas.
- G3: cada perfil terá pasta própria do `gh` (o Eduardo faz um login por perfil); enquanto um perfil não tiver, o item da conta mostra "perfil sem pasta própria do gh".
- G4: avisos do GitHub para todas as PRs abertas de autoria dele nos owners dos perfis, abertas no Mimic ou não, e todo pedido de review; PR mesclada ou fechada avisa só no sino.
- G5: migração: "Geral" herda o tema do projeto ativo; perfil pré-escolhido quando todas as contas por projeto batem com o `ghuser` de um perfil; arquivos antigos guardados para a volta de versão; aviso único de boas-vindas aos workspaces.
- G6: gravar `user.name`/`user.email` só nos repositórios que divergem e cujo dono está nos `owner` do perfil, com "atual → novo"; dono de fora vem desmarcado; mover projeto oferece o mesmo diálogo; trocar para "Nenhum" oferece remover o que o Mimic gravou.
- G7: a credencial do `git push` (Git Credential Manager) fica como limitação declarada, dita na dica do item da conta.
- G8: "Agente aguardando" some quando o terminal fica visível com a janela em foco; janela sem foco ou minimizada conta como fora da tela.
- G9: o protocolo de status do Claude Code fica fora desta versão; prova curta com o Claude Code real no Mimic.
- G10: em workspace com tema Trabalho, o toast não traz o nome do projeto ("<tipo>" / "Mimic Labs").
- G11: workspace fechado é reconhecido pela pasta-raiz escolhida em "Abrir pasta…"; até 50 guardados.
- G12: fatia 18 dividida em 18a (Workspaces) e 18b (Notificações), mesma branch e release, verificação própria de cada uma.
Status: vigente; G3 substituída pela D-306

## D-303 — A busca automática usa a credencial do git, como o push
Data: 2026-11-27
Decidido por: Claude (reconferência da spec v2, achado I-1)
Decisão: a busca automática da D-283 é `git fetch` e usa a credencial do git (Git Credential Manager nesta máquina), como o push (D-302 G7); o `GH_CONFIG_DIR` do perfil não a afeta. A spec deixa de prometer que ela usa a conta do perfil.
Alternativas descartadas: forçar o ajudante de credencial do `gh` com a pasta do perfil só no fetch (`-c credential.helper=`): o fetch passaria a usar uma credencial diferente do push e do uso manual do git, e um perfil sem login no `gh` quebraria um fetch que hoje funciona.
Custo de reverter: baixo.
Status: vigente

## D-304 — Alcance de "resposta a um review meu" e aprovação da spec de F-17 e F-18
Data: 2026-11-27
Decidido por: Eduardo ("sim pra g13 e aprovo a spec")
Decisão: as consultas de F-18 incluem as PRs abertas de outras pessoas que a conta já revisou (`reviewed-by:@me`) nos `owner` do perfil; o teto passa a 4 pedidos por conta e ciclo. A spec de F-17 (Workspaces) e F-18 (Notificações), versão 3, está aprovada; seguem as provas curtas e os planos 18a e 18b.
Status: vigente


## D-305 — Resultado das provas curtas da fatia 18b (integração de shell e Claude Code)
Data: 2026-11-27
Decidido por: Claude (provas com critério escrito antes; roteiros em scratchpad da sessão)
Resultado:
- Integração de shell (R-18.1), node-pty do projeto, perfil real do Eduardo (oh-my-posh, PSReadLine 2.4.5), Smart App Control ligado: no pwsh 7.7 (pacote da Store; o caminho real é o de `WindowsApps\Microsoft.PowerShell_*`, o atalho de execução não abre no node-pty) e no Windows PowerShell 5.1, o script embutido por `-NoExit -Command` (sem `.ps1`) emitiu as marcas A, B, C e D com o nonce; códigos D corretos: `3` (nativo `exit 3`), `1` (cmdlet com falha), `0` (sucesso); uma marca forjada sem o nonce chegou sem ele (distinguível); o nonce não apareceu no texto. Ajuste para o plano: o texto do prompt sai depois da marca B quando a marca é escrita direto no console; A e B precisam ir dentro da string devolvida pelo `prompt` (não afeta os avisos, que usam C e D).
- Claude Code 2.1.332 num terminal com `TERM_PROGRAM=Mimic`, parado 80 s esperando a pessoa (diálogo de confiança da pasta): não emitiu BEL, OSC 9 nem OSC 777; emitiu OSC 0 (título), OSC 8 (links) e um OSC 7501 com o valor `?` aos 3 s, que é a pergunta ao terminal sobre o protocolo de status; sem resposta, não emitiu estado nenhum. Consequência: com a R-18.2 como está, o Mimic não detecta o Claude Code aguardando. Vai ao Eduardo.
- Isolamento das contas do `gh` (prova a): evidência parcial (duas pastas respondendo contas diferentes ao mesmo tempo); a parte "login numa pasta com a outra em uso" depende do login do Eduardo no perfil Hiperbanco (D-302 G3).
Status: vigente

## D-306 — Sem login novo: as contas do gh ficam como já estão
Data: 2026-11-27
Decidido por: Eduardo ("já mostrei as duas contas logadas, é só usar")
Decisão: substitui a G3 da D-302. Ninguém faz login de novo. O perfil Savant usa a pasta própria que já existe (`~/.config/gh-savant`); o perfil Hiperbanco, sem `ghdir`, usa a pasta padrão do `gh`, onde a conta ativa é `JorgeEduardoSilveiraDev`. Como o Mimic não troca mais a conta global (D-299), ela não muda sozinha; se mudar (troca feita por fora), o item da conta mostra o alerta "a conta ativa do gh não é a deste perfil".
Status: vigente

## D-307 — "Continuar": voltar com as abas de terminal e retomar o Claude
Data: 2026-11-27
Decidido por: Eduardo ("sim", aceitou C1 a C4; "deixa tudo em stand-by e foca na funcionalidade de salvar os terminais")
Contexto: substitui, para os terminais, a parte da D-007 que diz que abas e terminais não voltam.
Decisão:
- C1: ao abrir o Mimic, cada projeto volta com as mesmas abas de terminal (mesmo número, mesma ordem), na pasta do projeto.
- C2: aba que tinha uma sessão do Claude Code rodando volta retomando essa sessão sozinha (`claude --resume <id>`), a da própria aba.
- C3: outros programas não rodam de novo; a aba volta com "Algo estava rodando nesta aba quando o Mimic fechou".
- C4: o texto que estava na tela não volta; nada da saída do terminal vai ao disco.
Forma (Claude): a integração de shell provada na D-305 envolve o comando `claude` no terminal para passar `--session-id <uuid>` (ou ler o id de `--resume`) e avisa o Mimic do id por uma marca com o nonce; a lista de abas é gravada a cada mudança, para sobreviver a desligar o PC sem fechar o Mimic.
Status: vigente

## D-308 — "Continuar": a sessão do Claude vem do arquivo do próprio Claude Code, não de um invólucro
Data: 2026-11-27
Decidido por: Claude (gaps de F-19: o invólucro `claude` quebrava `claude -r`, `claude mcp add ... -- ...`, `--version`, a entrada pela barra e o alias ou função do perfil; e não via `/clear` nem `/resume` dentro do Claude)
Fato: o Claude Code 2.1.332 mantém `%USERPROFILE%\.claude\sessions\<pid>.json` por processo, com `pid`, `sessionId`, `cwd` e `status` (`busy` ou `idle`), entre outros campos (conferido nesta máquina, só os nomes dos campos e os valores de `status`).
Decisão: o Mimic acha o `claude.exe` entre os descendentes do shell de cada aba (já conhecidos por D-047) e lê o `sessionId` desse arquivo. A retomada vai nos argumentos do shell da aba (`-NoExit -Command` com o caminho absoluto do `claude` e `--resume <uuid>` revalidado), sem digitar na aba. O estado é congelado no início do encerramento (antes de encerrar os terminais) e a gravação funde por projeto.
Alternativas descartadas: função `claude` injetada no PowerShell com `--session-id` (quebra usos comuns e perde troca de sessão interna); escrever `claude --resume` na aba quando o prompt fica pronto (corrida com o que a pessoa digita; depende das marcas de prompt).
Uso futuro: o `status` do mesmo arquivo pode dar o "Agente aguardando" de F-18 sem a campainha (G14).
Custo de reverter: médio.
Status: vigente


## D-309 — "Continuar": retomada só no projeto ativo na partida; spec aprovada
Data: 2026-11-27
Decidido por: Eduardo ("sim"; "pode continuar o que deixamos em stand by"; "só quero uma release nova mais tarde ou amanhã, mas se adiante pra terminar o mais breve possível")
Decisão: na partida, retomam sozinhas só as sessões do Claude do projeto ativo; as dos outros projetos retomam quando o projeto é aberto pela primeira vez naquela partida. A spec F-19 versão 2 está aprovada. Ordem de trabalho: F-19 (plano e código), depois a fatia 18 (Workspaces, plano v2), a 19 (Notificações), o processo "Regras do repositório" e a automação de code review. Release quando houver o que entregar verificado, hoje mais tarde ou amanhã.
Status: vigente

## D-310 — Numeração das fatias novas e `npm run publicar`
Data: 2026-11-27
Decidido por: Claude
Decisão: no manifesto (`criterios.json`, `00-indice.md`, `estado.json`), F-17 (Workspaces) é a fatia 18, F-18 (Notificações) a 19 e F-19 (Continuar) a 20; "18a/18b" eram rótulos de conversa. A fatia 20 é feita primeiro (D-309). `npm run publicar` (plano da fatia 18, tarefa 18) monta o zip do lançamento só a partir de build verificado do commit atual, com a árvore limpa; o envio ao GitHub continua manual, pela conta da Savant.
Status: vigente

## D-311 — Leitura da sessão do Claude: campos e PIDs
Data: 2026-11-27
Decidido por: Claude (auditoria do plano 20)
Fato (conferido nas 5 sessões vivas desta máquina): `procStart` em `%USERPROFILE%\.claude\sessions\<pid>.json` é a hora de criação do processo em FILETIME UTC, igual à do Windows (`Process.StartTime.ToFileTimeUtc()`), como texto de dígitos.
Decisão (ajusta R-19.3): lê `pid`, `sessionId` e `procStart`; o arquivo só vale se `procStart` for igual à criação do PID (defesa contra PID reaproveitado). O arquivo é procurado para todo PID do console do shell (não só `claude.exe`), porque a instalação pelo npm roda o Claude por `node.exe` e o substituto de teste também; só o arquivo com `pid` e `procStart` conferidos vale. O arquivo é relido a cada verificação (troca de sessão sem troca de PID). A sessão só é limpa quando o PID dono sai do console; arquivo ausente ou ilegível não limpa. A pasta pessoal lida é `process.env.USERPROFILE`.
Status: vigente

## D-312 — Modo rápido para as fatias 18 a 20: testes no fim e só o que pode quebrar
Data: 2026-11-27
Decidido por: Eduardo ("faz tudo, commita e roda os testes no final, ao invés de rodar todos os testes a cada commit; tira testes desnecessários, foca apenas no que pode quebrar de verdade, e depois usando eu valido")
Dispensas, nomeadas por ele:
- O gancho de pré-commit (lint, tipos e unitários a cada commit) fica desligado neste clone durante as fatias 18 a 20 (`core.hooksPath` removido; foi configurado por esta sessão). Lint, tipos e os testes rodam no fim de cada fatia, antes da release, e o gancho volta a ser ligado.
- Testes só do que pode quebrar de verdade: perda de dados, segurança (injeção, conta errada, conteúdo em disco ou log), restauração e retomada, encerramento e migração. Saem dos planos os testes de cláusulas só de apresentação (texto exato, axe, anúncio ao leitor de tela, estilo das faixas), que ficam como verificação manual dele no uso. Os e2e ficam nos caminhos principais.
- A validação de uso é dele, além da minha verificação no fim de cada fatia (que continua: `npm run verificar` antes de cada release).
O que não muda: revisão independente de cada tarefa; spec e decisões; nenhum push ou release sem ele pedir.
Status: vigente

## D-313 — Cortes de escopo: Workspaces em duas releases, Notificações e code review só no simples
Data: 2026-11-27
Decidido por: Eduardo ("corta tudo isso e segue")
Decisão:
- Workspaces (fatia 18) em duas partes. Parte 1 (próxima release): tarefas 1 a 8 e 10 a 14 do plano 18a e o tema e a cor do workspace da tarefa 15, mais as regressões da tarefa 17 que a parte 1 quebra. Parte 2 (depois): gravação de nome e e-mail nos repositórios e identidade efetiva (tarefa 9 e o resto da 15), workspaces fechados guardados e reabertos pela raiz (partes das tarefas 6 e 14), marca de terminal (16), `npm run publicar` (18).
- Notificações (fatia 19) só no simples: o sino real com "Agente aguardando" lido do `status` de `%USERPROFILE%\.claude\sessions\<pid>.json` (D-308) e os avisos das PRs da conta do perfil (review recebido, resposta, aprovação, CI). Ficam para depois: toast do Windows e atalho com identificador, integração de shell (terminal concluído e com falha), "Não incomodar", silenciar.
- Automação de code review e processo "Regras do repositório": só depois das notificações simples.
- O plano das Notificações simples vai direto ao código, sem a auditoria dos agentes produto-*.
Status: vigente

## D-314 — "Continuar": o desligamento do Windows cancelado descongela `terminais.json`
Data: 2026-11-27
Decidido por: Claude (revisão final da fatia 20, I-2)
Decisão (ajusta R-19.4): o `query-session-end` continua congelando `terminais.json` e a leitura das sessões do Claude na hora (o Windows encerra o Claude logo depois). Se em 10 segundos não vier o `session-end` nem o `before-quit`, o Mimic descongela: a gravação do arquivo e a leitura das sessões voltam ao normal, o estado daquele instante é gravado na hora e o log registra `terminais.descongelado`. O próximo pedido (outro `query-session-end`, o `session-end`, o `before-quit` ou o "Reiniciar" da atualização) congela de novo. Depois do `session-end` ou do `before-quit`, o congelamento vale até o fim.
Alternativas descartadas: congelar para sempre no `query-session-end`, como R-19.4 dizia ao pé da letra; congelar só no `session-end` (o Windows já pode ter encerrado o Claude entre os dois eventos, e a sessão seria limpa).
Motivo: o `query-session-end` é só a pergunta do Windows. Com o desligamento cancelado (outro programa vetou, ou a pessoa clicou em "Cancelar"), o Mimic continuava aberto com o arquivo congelado pelo resto da execução: abas criadas, fechadas e sessões novas daí em diante se perdiam sem aviso, e a próxima abertura voltava ao estado do desligamento cancelado.
Custo de reverter: baixo (tirar o prazo de `sessao-do-windows.ts`).
Status: vigente

## D-315 — Workspaces, parte 1 (plano 18a): decisões tomadas na execução
Data: 2026-11-28
Decidido por: Claude (rulings do controlador durante as tarefas 7 a 15 e a onda final; registradas na auditoria de entrega `auditorias/2026-11-28-entrega-fatia-18a.md`)
Decisão (cada item muda comportamento ou texto):
1. Manifesto do Kaiser (ajusta R-17.8 e CA-17.2): entrada `dev` absoluta que, pelo texto, fica dentro da raiz vira o caminho relativo correspondente antes das checagens (caminho real dentro da raiz, repositório, R-01.4). Qualquer outro absoluto (outra unidade, `C:\`, `C:x`, `\x`, UNC) continua recusado e contado. Motivo: o `projetos.json` real do Kaiser grava `dev` como absoluto (`C:/…/raiz/dev/x`); pela R-17.8 ao pé da letra o manifesto real não ofereceria nada. A spec foi ajustada nos dois pontos.
2. Canal `perfis.listar` (no lugar da tarefa 9, cortada pela D-313): devolve só o nome e os `owner` de cada perfil válido (até 256 perfis e 200 owners por perfil), o caminho do `perfis.conf` e se ele existe (o texto de apoio do campo "Perfil do git"). Nunca e-mail, `ghdir` nem login. O principal relê o arquivo a cada pedido.
3. Textos: `AVISO_DO_MANIFESTO_INVALIDO` = "O projetos.json desta pasta não é um manifesto válido e foi ignorado; valeu a procura de repositórios"; falha ao ativar um workspace = "Não foi possível ativar o workspace: <motivo>".
4. Pré-seleção do perfil no "Novo workspace" (R-17.9): só o perfil cujo `owner` casa com o dono do `origin` de mais da metade dos repositórios marcados (os sem `origin` contam no total). Empate, pluralidade sem maioria ou nenhum que case: nenhum pré-selecionado.
5. Os diálogos de workspace ("Novo workspace", "Adicionar a") têm "Cancelar" no rodapé, com o mesmo efeito do Esc (fecha, ou pergunta se houve alteração).
6. "Abrir pasta…" (`abrirCaminho`) com a pasta de um projeto que está num workspace fechado, sem workspace ativo que o receba: o projeto vai para Geral.
7. "Novo workspace" com uma pasta única que já é projeto aberto em outro workspace ativa esse projeto (R-01.3) e não cria workspace; pasta ausente ou recusada não grava nada; a `pastaRaiz` do workspace criado é a pasta escolhida.
8. "Mover para…" nas configurações do workspace é uma caixa de escolha nativa (`select`), com "Mover para…" como rótulo e primeira opção, listando os outros workspaces.
9. Contraste do tema Free: `--alca` do Free passou a ser `#62646c` (herdava `#5f6169`, 2,99:1 sobre o fundo do Free; agora 3,13:1, mínimo 3:1 de CA-06.14), achado por CA-17.30.
10. `src/interface/estilo/temas.css` é arquivo de tokens (as cores dos 4 temas, iguais a `TEMAS` em `tokens.ts`, conferidas por `estilo/temas.test.ts`) e fica liberado no meta `cores-literais`.
11. "Abrir pasta…" numa pasta que é a raiz de um workspace aberto e também a própria pasta de um projeto gravado (aberto, ou fechado e lembrado; o caso do "Novo workspace" de pasta única, item 7) classifica como a pasta do projeto: o aberto é ativado (R-01.3, CA-01.3) e o fechado volta pelo "Adicionar a" com nome e cor lembrados (R-01.8, CA-01.10). Só a raiz que não é pasta de projeto nenhum ativa o workspace (CA-17.25, parte 1). Achado na verificação final (`009601c`).
Custo de reverter: baixo em cada item (uma normalização, um canal, constantes de texto, uma regra de contagem, um botão, um ramo de `abrirCaminho`, um controle, um token e uma checagem na classificação).
Status: vigente

## D-316 — Notificações simples (plano 19): decisões do plano
Data: 2026-11-28
Decidido por: Claude (plano `19-notificacoes.md`, sobre a D-313; sem auditoria dos agentes produto-*, D-313)
Decisão (cada item muda comportamento):
1. Agente aguardando (no lugar do BEL e do OSC de R-18.2): um terminal fora da tela cujo arquivo de sessão válido (o da fatia 20: `pid` e `procStart` conferidos) passa a `status: "waiting"`, ou passa de `busy` para `idle`, gera um aviso por terminal, só em memória. Some quando o terminal fica visível com a janela em foco, quando o `status` volta a `busy`, quando o terminal encerra ou fecha e quando o projeto fecha.
2. Uma consulta GraphQL por conta e ciclo, de texto fixo (nenhum valor de fora entra nela), com quatro buscas e no máximo 50 PRs (10 pedidos de review, 20 PRs abertas minhas, 10 PRs de outros que revisei, 10 PRs minhas fechadas). O teto de 4 pedidos por conta e ciclo vale para a agenda inteira (ciclo, retomada e rede de volta somados). O filtro pelos `owner` do perfil é feito no Mimic, sem diferenciar caixa; perfil sem `owner` (e "Nenhum") não filtra. Pedidos de review valem em qualquer repositório (R-18.3).
3. Nada que não precisa é pedido: a consulta não pede título, corpo nem nome; o login de quem revisou ou comentou só é comparado com o da conta e descartado. Os canários de CA-18.7 são provados pelo substituto, que manda título, corpo e nome na resposta.
4. Verificações não têm data na API: o evento de verificação (commit e estado final, `SUCCESS` ou `FAILURE`/`ERROR`) é deduplicado só pela chave; a marca d'água vale para os eventos com data.
5. Disco sem login: em `notificacoes.json` a conta é uma chave HMAC do login (`contaChave`); o grupo é calculado na hora (não gravado); a frase da linha de base e a branch da PR ficam só em memória.
6. Erros: 403 sem limite é "GitHub: sem acesso (<login>)" (a consulta única não diz o dono; o `errors` parcial do GraphQL, como o de SSO, só tira os nós afetados); conta sem login é "GitHub: sem login no perfil <perfil>" ou "GitHub: sem login na conta padrão", com "Entrar", que abre Contas e consumo; sem `gh` é "GitHub: gh não encontrado"; perfil inválido ou sumido (pasta vazia do Mimic) não é consultado.
7. Clique numa PR: entre os projetos abertos cujo `origin` é o `dono/repo` do aviso, primeiro os do workspace da conta do aviso, depois os de branch igual à da PR (se ainda está em memória), depois o primeiro na ordem; sem nenhum, o navegador pelo ponto único. "PR apagada" de CA-18.20 fica para depois (pediria um `gh` a cada clique).
8. Rótulo do aviso agrupado: o do tipo de maior prioridade entre as contagens, nesta ordem: pedido de review, mudanças pedidas, verificações com falha, resposta, aprovação, comentário, verificações passaram, mesclada, fechada.
Fato conferido (2026-11-28, só nomes de campo e valores de `status`): o arquivo `%USERPROFILE%\.claude\sessions\<pid>.json` do Claude Code 2.1.332 tem o campo `status` (`idle`, `busy` ou `waiting`, este com `waitingFor` em texto livre, que o Mimic nunca lê). O Mimic lê só `status` e só aceita esses três valores.
Prova do `gh` real (passo 0 da tarefa 1, só leitura): `gh api graphql --include` imprime na saída padrão a primeira linha `HTTP/2.0 200 OK`, os cabeçalhos (entre eles `Date`, `X-Ratelimit-Limit`, `X-Ratelimit-Remaining`, `X-Ratelimit-Reset`, `X-Ratelimit-Resource`, `X-Ratelimit-Used`), uma linha vazia e o corpo (chave de topo `data`), com saída 0. Num 404 (`gh api --include repos/<dono>/<repo inexistente>`) o `gh` também imprime a primeira linha `HTTP/2.0 404 Not Found`, os mesmos cabeçalhos e o corpo (chaves `message`, `documentation_url`, `status`) na saída padrão, escreve `gh: Not Found (HTTP 404)` na saída de erro e sai com 1. `Retry-After` não apareceu (só vem em 429 e em limite secundário); o cabeçalho de `Date` está presente nos dois casos. Sem cabeçalhos a classificação cairia para o código de saída e a saída de erro (já prevista na tarefa 3).
Alternativas descartadas: manter BEL e OSC como gatilho do aviso do agente (dependem do que o terminal emite e não distinguem espera de fim de turno); uma consulta por repositório (estoura o limite com muitos projetos); gravar o login ou o grupo em disco.
Motivo: o escopo cortado pela D-313 só tem o sino, os avisos de PR e o aviso de versão; o `status` do arquivo de sessão é a fonte direta do estado do agente, sem depender do terminal.
Custo de reverter: médio (o leitor de sessão, a consulta e o registro de avisos nascem em torno destas decisões; a spec é ajustada na tarefa 8).
Status: vigente

## D-317 — Notificações simples (plano 19): decisões tomadas na execução
Data: 2026-11-28
Decidido por: Claude (rulings do controlador durante as tarefas 2 a 7, ledger `.superpowers/sdd/19-notificacoes/progress.md`; registradas na auditoria de entrega `auditorias/2026-11-28-entrega-fatia-19.md`)
Decisão (cada item muda comportamento ou texto; a spec F-18 foi ajustada):
1. `status` que deixa de existir (`null`: o Claude saiu, a sessão foi limpa) também tira o aviso "Agente aguardando": o agente não espera mais ninguém (tarefa 2, `c29da53`). Um `waiting` que começou com o terminal na tela não vira aviso quando o terminal sai dela (a spec fala da passagem para `waiting` fora da tela).
2. Pedido de review: vale o último `requestedReviewer` que é a própria conta (`User` com o login igual ao da conta) ou um `Team` (sem pedir o nome do time); pedido a outra pessoa não conta. O login é comparado e descartado (tarefa 3, `a34c835`). Custo aceito: pedido a um time em que a pessoa não está vira aviso.
3. Conta usada por vários perfis (mesma pasta do `gh`): os `owner` são a união dos perfis; se algum desses perfis não tem `owner` (ou é "Nenhum"), a conta não filtra. Esconder um aviso é pior que mostrar um a mais (tarefa 4).
4. Qualquer aviso do armazém na leitura de `notificacoes.json` (`reiniciado`, `recuperado`, `versao-mais-nova`, `ilegivel`), como o segredo novo, vale como linha de base: marcas d'água e chaves zeradas, a lista do sino fica. Um `.bak` antigo não traz de volta uma marca velha sem as chaves da sessão (tarefa 5, `0144b60`).
5. Aviso cuja `contaChave` não é de nenhuma conta conhecida nesta sessão (a conta saiu dos workspaces abertos ou mudou de login): vai a "Outros repositórios", sem login, e o clique procura o projeto só pelo `origin` (tarefas 5 e 6, `9799927`). A lista de contas conhecidas é podada quando a conta sai.
6. Contagens do aviso agrupado: da maior contagem para a menor; no empate, a ordem da decisão 8 da D-316 ("3 comentários e 1 aprovação", "2 aprovações e 2 comentários"). O rótulo continua o do tipo de maior prioridade (D-316, decisão 8) (tarefa 7, `ed960cc`).
7. Textos de erro sem login conhecido da conta: "GitHub: sem acesso no perfil <perfil>" ou "GitHub: sem acesso na conta padrão" (nunca "sem acesso ()"); limite sem o fim conhecido: "GitHub: limite de pedidos", sem "volta às" (tarefa 7, `ed960cc`, `85aee92`).
8. O aviso de versão leva às Configurações com o foco na linha Atualização, também sem projeto ativo (tarefa 7, `ed960cc`). A região viva do sino anuncia cada aviso novo, também dois seguidos do mesmo tipo (`85aee92`).
9. `sem-substitutos` (meta) confere os ganchos de teste do sino pela chave do objeto (`avisarVersao:` e `consultarAvisosAgora:`) no build de uso diário (tarefa 6).
Alternativas descartadas: manter o aviso do agente até o terminal ficar visível mesmo com o Claude encerrado; contar pedido de review a qualquer pessoa; filtrar pela interseção dos `owner`; confiar na marca do `.bak`; esconder avisos de conta desconhecida; contagens na ordem fixa da decisão 8 (contradiz o exemplo da spec).
Motivo: cada item fecha um caso que a spec e o plano deixavam aberto, sempre para o lado de não repetir aviso e não esconder aviso.
Custo de reverter: baixo em cada item (uma condição, um filtro, uma regra de união, uma condição na carga, um grupo de reserva, uma ordenação, constantes de texto, um destino de foco, uma expressão do meta).
Status: vigente

## D-318 — Fatia 19 entregue sem a verificação completa
Data: 2026-11-28
Decidido por: Eduardo ("cancela todas as verificações e foca no desenvolvimento")
Decisão: a verificação completa da fatia 19 (tarefa 8 do plano 19) foi interrompida na primeira rodada, na etapa 12 de 15. Cada tarefa 1 a 7 teve os próprios testes verdes, revisão independente e correções revisadas; o gancho de pré-commit (lint, tipos e unitário) passou em todos os commits. Não foram feitos: a reexecução das etapas reprovadas (meta, integração, ponta a ponta e carga, com falhas ainda não classificadas), o `sem-substitutos` com o empacotado, a auditoria de entrega e o `ESTADO.md`. A fatia não é chamada de verificada; a verificação volta antes da próxima release.
Status: vigente
