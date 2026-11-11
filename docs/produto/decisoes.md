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
Status: vigente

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
