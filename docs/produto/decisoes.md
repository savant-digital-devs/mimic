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
Status: vigente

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
