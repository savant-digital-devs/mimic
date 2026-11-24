# Tokens visuais do Mimic

Registro de R-06.6, feito antes da primeira tela. Fonte dos valores: o mockup aprovado `mockups/telas-v1.html` (D-080), já com os reforços de contraste da D-087, e os ajustes desta página onde um valor não atingia o mínimo.

Onde os tokens vivem:

- `src/compartilhado/estilo/tokens.ts`: os valores, `PALETA`, `contraste(a, b)` e `misturar(cor, base, proporcao)`. É o que os testes calculam. Fica em `src/compartilhado` porque o processo principal também calcula cores (a da barra de título); `src/interface/estilo/tokens.ts` reexporta para a interface.
- `src/interface/estilo/tokens.css`: as mesmas variáveis para a interface. Um teste compara os dois arquivos, valor por valor.
- `src/compartilhado/estilo/pares-de-contraste.ts` (reexportado em `src/interface/estilo/`): a tabela única de pares (`PARES`) conferida por `CA-06.4.test.ts` e `CA-06.14.test.ts`, para cada uma das 8 cores e para o destaque neutro.

## Cor do projeto: uma variável só

Toda cor que depende do projeto sai de `--pc`. A interface não escreve hexadecimal de projeto em lugar nenhum: marca o elemento com a chave da paleta (`data-cor="c1"` a `"c8"`, D-071) e `tokens.css` define `--pc` ali. O projeto ativo marca o `<html>`; cada ícone da barra de projetos marca a si mesmo com a própria cor.

Os derivados são declarados em `:root` e também em `[data-cor]`: uma variável com `var()` é resolvida onde é declarada, e sem a repetição trocar `--pc` num elemento não mudaria os derivados dentro dele.

Sem projeto, `--pc` vale o neutro `#c2c4cb` (R-06.1: "sem projeto, o destaque é neutro").

| Chave | Nome | `--pc` |
|---|---|---|
| c1 | Coral | `#e58f6a` |
| c2 | Céu | `#6fb7d9` |
| c3 | Lilás | `#b9a3ee` |
| c4 | Menta | `#6fcfa5` |
| c5 | Âmbar | `#e2b55a` |
| c6 | Rosa | `#e58bb3` |
| c7 | Turquesa | `#5cc8c8` |
| c8 | Limão | `#b5cf6a` |
| (sem projeto) | Neutro | `#c2c4cb` |

Derivados, todos `color-mix(in srgb, var(--pc) P%, var(base))`:

| Token | P | Base | Uso | No mockup |
|---|---|---|---|---|
| `--titulo-fundo` | 4% | `--painel` | barra de título (D-252: mesma família do painel) | `.tb` |
| `--aba-ativa-fundo` | 8% | `--fundo` | aba ativa do editor e do terminal | `.tab.on` |
| `--arvore-selecao-fundo` | 18% | `--painel` | linha selecionada da árvore | `.nd.sel` |
| `--item-escolhido-fundo` | 20% | `--fundo` | item escolhido da paleta de comandos e das sugestões | `.it.on` |
| `--chip-borda` | 65% | `--linha` | borda do chip de contexto | `.chip` (D-087) |
| `--projeto-inativo-fundo` | 30% | `--projeto-inativo-base` | ícone de projeto inativo | `.pj.off` |

A barra de título pinta `--barra-titulo`, posta pela interface com o valor de `corDaBarraDeTitulo` (`src/compartilhado/barra-de-titulo.ts`), o mesmo hexadecimal que o principal passa aos controles da janela (`titleBarOverlay`); é o `--titulo-fundo` calculado em TS, sem `color-mix` (D-123). Os símbolos dos controles são `--esmaecido`.

Usos diretos de `--pc`: sublinhado da aba ativa, barra lateral da seleção da árvore, cursor do editor, fundo do botão primário, segmento escolhido do seletor, ponto do chip, links do preview, marca da opção escolhida, interruptor ligado, anel e fundo do ícone do projeto ativo. O código e o terminal não são tingidos (D-063), exceto o cursor.

## Cores fixas

| Token | Valor | No mockup | Uso |
|---|---|---|---|
| `--fundo` | `#08080a` | `--bg` | fundo da janela, do editor e do terminal |
| `--campo` | `#060607` | `.inp` | fundo de campo de texto |
| `--painel` | `#0d0d10` | `--panel` | barra de projetos, árvore, barra de abas, painel de contexto, barra de status |
| `--dialogo` | `#111115` | `.dlg`, `.menu`, `.pal2` | diálogos, menus, sugestões, informação ao passar o mouse |
| `--elevado` | `#131317` | `--raise` | botão comum, código inline, pílula neutra |
| `--sobre` | `#15151a` | `--hover` | item sob o mouse |
| `--linha-atual` | `#15151a` | `--hover` (`.ln.cur`) | linha do cursor no editor |
| `--selecao-texto` | `#283041` | (novo) | seleção de texto no editor e no terminal |
| `--projeto-inativo-base` | `#141417` | `.pj.off` | base do ícone de projeto inativo |
| `--linha` | `#1c1c21` | `--line` | separação entre regiões (decorativa) |
| `--borda-dialogo` | `#2c2c34` | `.dlg` | contorno de diálogos e menus (a sombra e o véu separam; decorativa) |
| `--borda-controle` | `#6a6d78` | `--edge` (ajustado) | borda de campo, de botão, do seletor de visão |
| `--alca` | `#5f6169` | `.col+.col` (ajustado) | alça das divisórias |
| `--texto` | `#ededf0` | `--fg` | texto principal |
| `--esmaecido` | `#a1a3aa` | `--mute` | texto secundário; detalhe em item selecionado (R-06.16) |
| `--fraco` | `#8b8e97` | `--faint` (D-087) | número de linha, atalho em lista, fechar aba |
| `--sobre-cor` | `#0b0b0c` | `#0b0b0c` | texto e marcas sobre `--pc` |
| `--marca-texto` | `#111111` | `#111` | sinal dentro das marcas de alerta e de erro |
| `--foco` | `#f4f4f6` | `--focus` | anel de foco, parte clara (por fora) |
| `--foco-interno` | `#08080a` | `.focus` (D-087) | anel de foco, parte escura (por dentro) |
| `--ok` | `#7fd38a` | `--ok` | em execução, aprovado, adição |
| `--aviso` | `#efc35f` | `--warn` | alerta, conflito, aviso |
| `--erro` | `#f08a7a` | `--err` | erro, remoção |
| `--pilula-ok` | `#1b2a1d` | `.pill` | fundo da pílula aprovada |
| `--pilula-aviso` | `#2a2412` | `.pill.y` | fundo da pílula pendente |
| `--faixa-aviso` | `#1b160a` | `.band` | faixa de conflito no editor |
| `--faixa-revisao` | `#12161f` | `.bandr` | faixa de revisão |
| `--sintaxe-palavra` | `#8fb1ea` | `--k` | palavra-chave |
| `--sintaxe-texto` | `#c7cf9a` | `--s` | texto entre aspas |
| `--sintaxe-comentario` | `#858994` | `--cm` | comentário (itálico) |
| `--sintaxe-numero` | `#e3b98a` | `--n` | número |
| `--sintaxe-tipo` | `#7fd0c4` | `--t` | tipo |

### Editor

Na área do editor (fatia 06; o tema do CodeMirror em `src/interface/editor/extensoes.ts` e `editor.css`): fundo `--fundo`, texto `--texto` em `--fonte-codigo`, `--tamanho-codigo` e `--altura-linha-codigo`; números de linha `--fraco`; linha do cursor `--linha-atual`; cursor `--pc` (o único ponto tingido pelo projeto, D-063); seleção `--selecao-texto`. O realce usa só os cinco tokens `--sintaxe-*` (comentário em itálico); o que não é palavra-chave, texto, comentário, número ou tipo fica em `--texto`. Marcador de caractere invisível em `--fraco`, como na árvore. Localizar: a ocorrência atual tem fundo `--selecao-texto` e contorno `--texto`; as demais, contorno `--borda-controle` (3:1). A barra de localizar e a de ir para linha são `--dialogo` com borda `--borda-dialogo`, campo e botões da tabela de estados; a alternância ligada tem borda `--pc` e a marca "✓". Faixas da aba (somente leitura, falha ao salvar, arquivo que mudou no disco): `--faixa-aviso`, texto `--texto` e o triângulo `--aviso`; a tentativa de editar uma aba somente leitura destaca a faixa com contorno `--aviso`. Aba: ponto de não salvo `--texto` (o botão de fechar toma o lugar dele com o mouse na aba), exclamação `--aviso` na aba com falha ou em conflito, sufixo da pasta em `--esmaecido`. O tamanho da fonte (R-03.4) troca o valor de `--tamanho-codigo` no `<html>`, de 10 a 24 px.

Na fatia 07 (alteração externa, arquivo apagado e configurações do Mimic; `editor.css` e `src/interface/configuracoes/config-mimic.css`): as faixas novas da aba (conflito, "Você manteve a sua versão", alteração externa desfeita, arquivo apagado no disco) usam os mesmos tokens das outras (`--faixa-aviso`, `--texto`, triângulo `--aviso`), com os botões comuns à direita do texto. A aba de arquivo apagado mostra o nome riscado em `--esmaecido` e a exclamação `--aviso`, como a linha "aba" da tabela de estados. A aba das configurações leva a engrenagem no lugar do ícone de arquivo. No painel das configurações: cada linha tem a divisória `--linha` embaixo e o nome numa coluna de 160 px; o texto de apoio é `--esmaecido`; o interruptor segue a linha "interruptor" da tabela (34 por 18 px, botão de 14 px); a opção de família (Symbols ou Material) é um botão de alternar: texto `--esmaecido` e borda `--borda-controle` em repouso, fundo `--sobre` com o mouse, borda `--pc`, texto `--texto` de peso 500 e a marca "✓" `--pc` quando escolhida, texto `--fraco` e borda `--linha` quando a família não tem o ícone; o campo do tamanho da fonte e o filtro seguem "campo de texto"; o texto das licenças fica em `--fonte-codigo`, `--tamanho-pequeno`, sobre `--campo` com borda `--linha`.

Na fatia 08 (fechamento e recuperação; `src/interface/fechamento/fechamento.css` e `comum/dialogo.css`): o diálogo de fechamento e o de recuperação são o `.dlg` do mockup na largura dele (440 px, classe `dialogo--largo`; os diálogos de pergunta seguem em 360 px). O nome de cada projeto é `--texto` em peso `--peso-forte`; as linhas de arquivo e de terminal, e a linha de apoio da forma curta (arquivo e motivo), são `--esmaecido`; a linha de estado ("Salvando…", "Nem tudo foi salvo, e nada foi fechado") é `--aviso`. As ações usam o botão comum (nenhum primário: o foco inicial é "Cancelar"); ocupadas, ficam com `aria-disabled`. A faixa da aba recuperada usa os tokens das outras faixas. A tela "Algo deu errado" reusa o desenho da tela inicial (título em `--tamanho-destaque`, apoio `--esmaecido`), na janela inteira.

Na fatia 09 (abrir pelo nome e preview de Markdown; `src/interface/abrir-pelo-nome/abrir-pelo-nome.css` e `src/interface/previa/previa.css`), sem token novo. Abrir pelo nome é o `.pal2` do mockup: caixa `--dialogo` com borda `--borda-dialogo`, raio `--raio-grande`, 480 px de largura a 48 px do topo, sem véu; o campo segue a linha "campo de texto" da tabela de estados, com o contador ("3 resultados") em `--fraco` dentro dele, à direita; cada item segue a linha "item de sugestão": texto `--esmaecido`, sobre `--sobre`, pressionado `--elevado`, selecionado com fundo `--item-escolhido-fundo`, texto `--texto` e a marca de 2 px `--pc` à esquerda; a pasta do arquivo vai à direita em `--tamanho-pequeno`, `--fraco`, e `--esmaecido` no item selecionado (R-06.16); as mensagens ("Nenhum arquivo encontrado", "Lista limitada aos primeiros 50.000 arquivos") são `--esmaecido`. O botão do preview fica à direita da barra de abas e é o botão comum, com o atalho na marca `.atalho`. O preview é o `.md` do mockup: fundo `--fundo`, texto `--texto` em 13 px com altura de linha 1,65, margens de 20 e 34 px, largura do texto até 860 px; títulos em `--peso-forte` (19 px, `--tamanho-destaque`, 14 px e 13 px); link pela linha "link" da tabela (texto `--pc` sublinhado, sublinhado de 2 px sobre, `--texto` pressionado; bloqueado em `--esmaecido` sem sublinhado); código em linha com fundo `--elevado` e raio `--raio-pequeno`; bloco de código `--painel` com borda `--linha` e as cinco cores `--sintaxe-*` do editor; citação `--esmaecido` com barra `--borda-dialogo` à esquerda; tabela com bordas `--linha` e cabeçalho `--painel`; HTML embutido como texto em `--esmaecido`; imagem não carregada numa caixa tracejada `--borda-controle`, com o texto alternativo e "Imagem não carregada" em `--esmaecido`; o destino do link apontado aparece no pé, em `--dialogo` com borda `--borda-controle`, como as dicas. A área do preview recebe o foco com o anel por dentro, como o estado vazio do editor.

### Terminal

As 16 cores do terminal não estão no mockup; foram escolhidas a partir dos tons dele (vermelho, verde, amarelo, azul e ciano repetem `--erro`, `--ok`, `--aviso`, `--sintaxe-palavra` e `--sintaxe-tipo`). Todas têm 4,5:1 sobre `--fundo` (CA-06.4), inclusive o "preto", que por isso é um cinza médio. Fundo do terminal `--fundo`, texto `--texto`, cursor `--pc`, seleção `--selecao-texto`.

Na área de terminais (fatia 05): a fonte é `--fonte-codigo` em `--tamanho-codigo`; o cursor leva a cor do projeto dono do terminal e fica vazado sem o foco (R-06.3); a linha do terminal encerrado, no pé, é `--painel` com texto `--texto` e o código de saída em `--esmaecido`; a dica do link usa `--dialogo` com borda `--borda-controle`, como as demais dicas; o triângulo de em execução (aba e ícone de projeto) é `--ok`.

| Token | Valor | Contraste sobre `--fundo` |
|---|---|---|
| `--terminal-ansi-preto` | `#787b84` | 4,73 |
| `--terminal-ansi-vermelho` | `#f08a7a` | 8,22 |
| `--terminal-ansi-verde` | `#7fd38a` | 11,04 |
| `--terminal-ansi-amarelo` | `#efc35f` | 12,05 |
| `--terminal-ansi-azul` | `#8fb1ea` | 9,19 |
| `--terminal-ansi-magenta` | `#d4a3e6` | 9,70 |
| `--terminal-ansi-ciano` | `#7fd0c4` | 11,17 |
| `--terminal-ansi-branco` | `#d4d6dc` | 13,77 |
| `--terminal-ansi-preto-brilhante` | `#9a9ca3` | 7,30 |
| `--terminal-ansi-vermelho-brilhante` | `#ffaa9c` | 10,94 |
| `--terminal-ansi-verde-brilhante` | `#a6e8ae` | 14,08 |
| `--terminal-ansi-amarelo-brilhante` | `#f7d88f` | 14,46 |
| `--terminal-ansi-azul-brilhante` | `#b3cbf3` | 12,15 |
| `--terminal-ansi-magenta-brilhante` | `#e6c3f2` | 12,82 |
| `--terminal-ansi-ciano-brilhante` | `#a6e5db` | 14,15 |
| `--terminal-ansi-branco-brilhante` | `#f4f4f6` | 18,22 |

### Janela

Na fatia 10 (barra de título, seletor de visão, barra de status e largura da árvore; `barra-de-titulo.css`, `visoes.css`, `casca.css`), sem token novo. Barra de título: ao lado do nome do projeto (`--texto`, peso 500) vão a barra "/" e o arquivo ou terminal ativo em `--esmaecido` (o `.crumb` do mockup); o item encolhe com reticências antes do projeto, e a barra corta por níveis (`data-nivel`: 1, seletor em três ícones; 2, item fora). Seletor de visão: as marcas de cada lado ficam depois do nome do segmento, com as formas e as cores das abas (ponto `--texto` de 7 px, triângulo `--ok`, exclamação `--aviso` com o sinal `--marca-texto`) e, no segmento escolhido, invertidas (`--sobre-cor`; a exclamação com o sinal `--pc`); no modo compacto cada segmento é um ícone de 14 px na cor do texto dele. O grupo não corta mais o conteúdo (a dica de cada segmento abre para fora), então os cantos arredondados são dos segmentos das pontas. Barra de status na visão Terminal: nome e estado do terminal como itens comuns (`--esmaecido`). Divisória da árvore: os estados da linha "divisória" da tabela; a linha é a borda `--linha` da árvore. Com o foco na árvore, o rótulo dela passa a `--texto` (R-06.3).

Na fatia 11 (chip e painel de contexto; `src/interface/contexto/contexto.css`), sem token novo. Chip: pílula com borda `--chip-borda`, ponto de 7 px `--pc` e texto `--texto`, à direita do seletor de visão; com o painel aberto, fundo `--aba-ativa-fundo` e o ponto vira anel `--pc` (o segundo sinal); sem task e sem PR ("Vincular task"), texto `--esmaecido`, borda `--borda-controle` e ponto vazado; carregando, o ponto vira o indicador girando `--pc`; com problema, a exclamação (círculo `--aviso`, sinal `--marca-texto`) depois do texto. Painel: `--painel` com a linha `--linha` à esquerda, `--largura-painel` (318 px) sem ajuste e de 280 a 520 px pela divisória dele, que tem o desenho e os estados da divisória da árvore; sem espaço, fica por cima da área principal, encostado à direita, com sombra de `--fundo` a 70 %. Primeira linha na altura `--altura-abas`: as abas seguem a linha "aba e marca de estado do painel" e, à direita, "Atualizar" (botão comum) e o fechar; segunda linha de 26 px em `--tamanho-pequeno`, `--esmaecido`, com "Abrir no ClickUp" ou "Abrir no GitHub" como link (`--pc`, sublinhado). Marcas de estado: pílula `--pilula-aviso` com texto `--aviso` e meio círculo (em andamento), `--pilula-ok` com `--ok` e círculo cheio (concluído), `--elevado` com `--esmaecido` e círculo vazado (aberto) ou traço e texto riscado (fechado); a cor vinda de fora nunca é usada. Títulos de seção em `--tamanho-rotulo`, caixa alta, `--esmaecido`, com a seta que deita quando recolhida. Conteúdo de terceiros: caixa `--fundo` com borda `--linha` e raio `--raio-medio`, cabeçalho em `--tamanho-pequeno` com o autor em `--texto` peso 600 e a origem numa etiqueta com borda `--linha`. Verificações: "✓" `--ok`, "✕" `--erro`, "●" e "○" `--aviso`, "–" `--esmaecido`. Prazo vencido: "vencida" em `--erro` peso 600. Faixa de falha de atualização: `--faixa-aviso` com a exclamação `--aviso`. Arquivo da PR que não existe aqui: `--esmaecido`, sem sublinhado. Campo de vincular e diálogo do token seguem a linha "campo de texto" e o estado "inválido".

### Inteligência de linguagem

Na fatia 13, parte A (CSS, HTML e JSON; o tema em `src/interface/linguagem/aparencia.ts` e a barra em `inteligencia.css`), sem token novo. No editor, as regras de cor e as imagens embutidas do `@codemirror/lint` são trocadas por tokens e cada gravidade tem forma própria: erro com sublinhado ondulado `--erro` e círculo `--erro` de 8 px na margem; aviso com sublinhado tracejado `--aviso` e triângulo `--aviso`; informação e dica com sublinhado pontilhado `--esmaecido` e quadrado `--esmaecido`; trecho do problema em foco com fundo `--selecao-texto`. A mensagem do problema tem a borda esquerda de 3 px na cor da gravidade e a origem em `--esmaecido`. Caixas flutuantes (lista de sugestões, documentação da sugestão, informação ao passar o mouse, mensagem do problema): `--dialogo`, borda `--borda-dialogo`, raio `--raio`, `--fonte-interface` em `--tamanho-pequeno`; a informação e a documentação têm altura máxima de 320 px com rolagem; código dentro delas em `--fonte-codigo` sobre `--elevado`. Lista de sugestões: itens em `--fonte-codigo`, dez à vista; segue a linha "item de sugestão" da tabela de estados (ícone `--sintaxe-tipo`, detalhe `--fraco`, sobre `--sobre`, escolhido `--item-escolhido-fundo` com a marca de 2 px `--pc` à esquerda e detalhe `--esmaecido`); o trecho que casa com o digitado vai em `--peso-forte`, sem sublinhado. Barra de status: "N erros, M avisos" (ou "—") como item comum `--esmaecido`; o estado do servidor é um botão sem aparência de botão, `--esmaecido` (`--texto` com o mouse e em erro), com a marca de 8 px antes do texto: anel `--esmaecido` (iniciando, reiniciando), meio anel `--esmaecido` sem o arco de cima (carregando o projeto, D-256), círculo `--erro` (erro), triângulo `--aviso` (parado por memória, indisponível); o foco é o anel duplo comum.

Na fatia 13, parte B (C14), também sem token novo. A contagem "N erros, M avisos" passa a botão sem aparência de botão (abre a lista "Problemas"), `--esmaecido` e `--texto` com o mouse. "Modo restrito" à esquerda, depois da contagem, como item fixo (`--texto`, `--peso-medio`, igual a "Somente leitura"), sem ação até a fatia 16. Aba "Problemas" (`problemas.css`): título em `--tamanho-titulo` e `--peso-forte`; vazio em `--esmaecido`; uma linha por problema com a marca de 8 px da mesma forma da margem (círculo `--erro`, triângulo `--aviso`, quadrado `--esmaecido`), a mensagem em `--texto`, a origem e "arquivo:linha" em `--esmaecido` e `--tamanho-pequeno` (o lugar em `--fonte-codigo`); com o mouse e com o foco, `--item-escolhido-fundo` e a marca de 2 px `--pc` à esquerda. Na barra de abas, a aba "Problemas" leva o triângulo `--aviso` de 8 px no lugar do ícone de arquivo. No editor: o aviso curto junto do cursor ("Carregando sugestões…", "Nenhuma sugestão") na caixa flutuante comum, texto `--esmaecido`; a ajuda de parâmetros na caixa comum, em `--fonte-codigo`, até 520 por 320 px com rolagem, o parâmetro atual em `--peso-forte` e sublinhado, o "1/2" das assinaturas em `--esmaecido` e a documentação em `--fonte-interface`.

Na fatia 13, parte C (C14, TypeScript e JavaScript), sem token novo e sem estilo novo: os problemas, as sugestões, a informação e a ajuda de parâmetros do TypeScript usam as caixas, as marcas e a lista acima. A sugestão de outro arquivo mostra o módulo de onde vem no detalhe do item (`--fraco`; `--esmaecido` no escolhido), e a importação entra no texto sem nenhum aviso.

## Ajustes sobre o mockup

Contraste calculado pela fórmula da WCAG 2 (`contraste` em `tokens.ts`). "Antes" é o pior caso com o valor do mockup; "depois", o pior caso com o valor ajustado. Os tons da paleta não mudaram.

| Token | Mockup | Ajustado | Contraste antes | Contraste depois | Motivo |
|---|---|---|---|---|---|
| `--borda-controle` (campo e seletor) | `#5d606b` (`--edge`) | `#6a6d78` | 2,59 sobre a barra de título (Limão e neutro); 2,96 sobre `--elevado` | 3,14 sobre a barra de título; 3,59 sobre `--elevado` | borda do seletor e de controle com 3:1 (R-06.16, CA-06.14) |
| `--borda-controle` (botão) | `#4a4d57` (`.btn`) | `#6a6d78` | 2,20 sobre `--elevado` | 3,59 sobre `--elevado` | borda de controle com 3:1; o botão passa a usar a mesma borda dos campos |
| `--alca` | `#33353d` (`.col+.col`) | `#5f6169` | 1,59 sobre `--painel`; 1,64 sobre `--fundo` | 3,14 sobre `--painel`; 3,24 sobre `--fundo` | alça das divisórias com 3:1 (R-06.16, CA-06.14) |
| exclamação no segmento escolhido | `--aviso` sobre `--pc` (`.seg .ex`) | círculo `--sobre-cor`, sinal `--pc` | 1,04 (Limão) a 1,49 (Coral) | 7,93 (Coral) a 11,33 (Limão); sinal com o mesmo valor | indicador com 3:1 sobre o segmento escolhido; inverte como o triângulo do mockup (`.seg span.on .tri`) |
| `--titulo-fundo` sem projeto | `--panel` `#0d0d10` (`.tb.neutral`) | `--pc` neutro a 13% sobre `--fundo`: `#202023` | texto 16,61; esmaecido 7,70; borda do seletor 3,76; anel claro 17,67 | texto 13,91; esmaecido 6,45; borda do seletor 3,15; anel claro 14,79 | desvio, não reforço: sem projeto a barra usa o mesmo derivado de `--pc`, que vale o neutro `#c2c4cb`; fica um cinza levemente mais claro que o painel. Todos os pares continuam no mínimo |
| sigla do projeto indisponível | (não desenhado) | `--texto` sobre `--projeto-inativo-fundo`; traço `--esmaecido` | `--esmaecido` (primeira versão desta página): 3,57 (neutro) a 4,18 (Coral) | 7,69 (neutro) a 9,01 (Coral); traço 3,57 a 4,18 (3:1) | texto do projeto inativo com 4,5:1 (R-06.2, CA-06.4); o indisponível se marca pelo traço e pela dica, não pela cor do texto |

Valores novos, que o mockup não tinha: o destaque neutro (`#c2c4cb`), `--selecao-texto` (`#283041`; texto 11,31, sublinhado de erro 5,42, de aviso 7,95, cursor no pior caso 5,33), as 16 cores do terminal e a separação entre `--sobre` e `--linha-atual` (mesmo valor, usos diferentes). Tamanho do código: o mockup usa 12 px; vale 13 px, o padrão da D-071.

## Tipografia

Fontes embutidas em `src/interface/fontes/`, com a licença ao lado (SIL Open Font License 1.1). Nada é buscado na rede: a política de conteúdo só aceita `font-src 'self'`.

| Família | Arquivos | Origem | Licença |
|---|---|---|---|
| Sora (variável, 100 a 800) | `sora-latin.woff2`, `sora-latin-ext.woff2` | `@fontsource-variable/sora` 5.3.0 (só os arquivos; o pacote não é dependência) | `LICENCA-Sora-OFL.txt` |
| JetBrains Mono (variável, 100 a 800, normal e itálico) | `jetbrains-mono-latin*.woff2` | `@fontsource-variable/jetbrains-mono` 5.3.0 (idem) | `LICENCA-JetBrainsMono-OFL.txt` |

Os arquivos estão no repositório, não no `package.json`: a OFL não está na lista de `scripts/licencas.mjs`, que confere dependências npm, e a licença está conferida aqui. Subconjuntos latino e latino estendido (cobrem o português); o que faltar cai em `Segoe UI` e `Consolas`.

| Token | Valor | Uso |
|---|---|---|
| `--fonte-interface` | `'Sora', system-ui, 'Segoe UI', sans-serif` | interface |
| `--fonte-codigo` | `'JetBrains Mono', ui-monospace, Consolas, monospace` | editor, terminal, atalhos, código inline |
| `--tamanho-interface` | 12.5px | texto da janela |
| `--tamanho-pequeno` | 11.5px | barra de status, rótulos de campo, detalhe |
| `--tamanho-rotulo` | 10.5px | rótulos em caixa alta (árvore, painel) |
| `--tamanho-titulo` | 13.5px | títulos do painel e de diálogo |
| `--tamanho-destaque` | 16px | título de estado vazio |
| `--tamanho-codigo` | 13px | editor e terminal (D-071) |
| `--altura-linha-interface` | 1.5 | interface |
| `--altura-linha-codigo` | 1.62 | editor |
| `--peso-normal`, `--peso-medio`, `--peso-forte` | 400, 500, 600 | texto, item selecionado, títulos e botão primário |

## Espaços e medidas

| Token | Valor |
|---|---|
| `--espaco-1` a `--espaco-8` | 2, 4, 6, 8, 10, 12, 16 e 20 px |
| `--raio-pequeno`, `--raio`, `--raio-medio`, `--raio-grande`, `--raio-dialogo` | 4, 6, 8, 10 e 12 px |
| `--altura-titulo` | 38px |
| `--altura-abas` | 34px |
| `--altura-status` | 26px |
| `--icone-projeto` | 36px |
| `--largura-barra-projetos` | 54px |
| `--largura-arvore` | 214px sem ajuste; a pessoa ajusta de 160 a 480 px pela divisória da árvore (R-02.13), e a janela estreita a encolhe até 160 px (R-06.5) |
| `--largura-painel` | 318px (mínimo 280 px, R-06.5) |

## Estados por componente

Todo estado selecionado tem um segundo sinal além da cor (R-06.2). O anel de foco é sempre o duplo: 2 px de `--foco-interno` colado ao elemento e 2 px de `--foco` por fora (R-06.16). "Carregando" aparece só depois de 200 ms (R-06.10); com movimento reduzido, o indicador não gira e vira texto ou marca parada. Sobre a cor do projeto, texto e marcas usam `--sobre-cor`.

| Componente | Repouso | Sobre | Foco | Pressionado | Selecionado | Desabilitado | Carregando |
|---|---|---|---|---|---|---|---|
| ícone de projeto | inativo: fundo `--projeto-inativo-fundo`, sigla `--texto`; marcas de execução e de alerta no canto | contorno 1 px `--borda-controle` e dica com nome e Ctrl+n | anel duplo em volta do ícone | ícone desce 1 px | ativo: fundo `--pc`, sigla `--sobre-cor`, anel de 2 px `--pc` afastado 2 px (segundo sinal: o anel) | indisponível: sigla `--texto` (4,5:1, R-06.2), traço diagonal `--esmaecido` sobre o ícone (3:1) e dica "indisponível" | anel tracejado `--esmaecido` em volta, girando |
| linha da árvore | texto `--esmaecido`, fundo transparente | fundo `--sobre`, texto `--texto` | anel duplo por dentro da linha | fundo `--elevado` | fundo `--arvore-selecao-fundo`, texto `--texto` peso 500, barra lateral de 2 px `--pc`; detalhe em `--esmaecido` | texto `--fraco` em itálico (arquivo ignorado ou inacessível), sem fundo de sobre | ícone da pasta troca por indicador girando `--esmaecido` |
| aba | texto `--esmaecido`, fundo `--painel`, fechar `--fraco`, ponto de não salvo `--texto`; aba de terminal: triângulo `--ok` antes do nome quando em execução | fundo `--sobre`, fechar `--texto` | anel duplo por dentro da aba | fundo `--elevado` | ativa: fundo `--aba-ativa-fundo`, texto `--texto` peso 500, sublinhado 2 px `--pc` | não há aba desabilitada: aba de arquivo apagado mostra o nome riscado em `--esmaecido` e a exclamação; aba de terminal encerrado ou que não iniciou mostra a exclamação (círculo `--aviso`, sinal `--marca-texto`) antes do nome | indicador girando no lugar do ícone do arquivo; na aba de terminal que está iniciando, antes do nome |
| botão | comum: fundo `--elevado`, borda `--borda-controle`, texto `--texto`; primário: fundo e borda `--pc`, texto `--sobre-cor` peso 600 | comum: fundo `--sobre`; primário: borda `--foco` de 1 px | anel duplo | comum: fundo `--painel`; primário: deslocamento de 1 px para baixo | botão de alternar ligado: borda `--pc` e marca "✓" `--pc` | texto `--fraco`, borda `--linha`, cursor padrão, sem sobre | texto mantido, indicador girando à esquerda, bloqueado (R-06.10) |
| item de menu | texto `--texto`, atalho `--fraco` à direita, fundo `--dialogo` | fundo `--sobre` | fundo `--sobre` e anel duplo por dentro | fundo `--elevado` | item marcado: "✓" `--pc` à esquerda | texto `--fraco`, sem fundo de sobre, lido como indisponível | indicador girando no lugar do atalho |
| opção de cor | quadrado de 26 px com a cor da paleta, nome na dica | contorno 1 px `--foco` | anel duplo em volta do quadrado | quadrado desce 1 px | "✓" `--sobre-cor` dentro do quadrado e anel de 2 px `--foco` | não há opção desabilitada: cor em uso por outro projeto mostra um ponto `--sobre-cor` no canto | não se aplica: a troca é imediata; o quadrado não muda |
| interruptor | trilho `--elevado` com borda `--borda-controle`, botão `--esmaecido` à esquerda | borda `--foco` | anel duplo em volta do trilho | botão alarga 2 px | ligado: trilho `--pc`, botão `--sobre-cor` à direita | trilho `--painel`, borda `--linha`, botão `--fraco` | trilho mantido, botão vira indicador girando |
| divisória | linha `--linha` de 1 px, alça `--alca` de 3 px no meio da área de arrasto | alça `--esmaecido`, cursor de redimensionar | alça `--foco` e anel duplo em volta da área de arrasto | alça `--foco` durante o arrasto | não há seleção: durante o arrasto por teclado, a alça fica `--foco` | no limite: setas além do limite não movem e a alça não muda | não se aplica: o arrasto é síncrono |
| segmento do seletor de visão | texto `--esmaecido` sobre `--fundo`, borda do grupo `--borda-controle` | fundo `--sobre`, texto `--texto` | anel duplo em volta do segmento | fundo `--elevado` | fundo `--pc`, texto `--sobre-cor` peso 600; marcas invertidas (`--sobre-cor`) | sem projeto e em projeto indisponível o seletor não aparece (R-06.12) | Dividir sem caber: segmento segue marcado e o lado escondido mostra a marca dele |
| chip | borda `--chip-borda`, ponto `--pc`, texto `--texto`, sobre `--titulo-fundo` | fundo `--sobre` | anel duplo em volta do chip | fundo `--elevado` | painel aberto: fundo `--aba-ativa-fundo` e ponto vira anel `--pc` | sem sessão ligada: texto `--esmaecido`, borda `--borda-controle`, ponto vazado | ponto vira indicador girando `--pc` |
| aba e marca de estado do painel | aba: texto `--esmaecido`; marca: pílula (`--pilula-ok`, `--pilula-aviso`, `--elevado`) com texto na cor do estado | aba: texto `--texto` e fundo `--sobre` | anel duplo por dentro da aba | aba: fundo `--elevado` | aba ativa: texto `--texto` peso 500, sublinhado 2 px `--pc` | aba sem conteúdo (sem PR): texto `--fraco` e dica com o motivo | pílula "carregando" `--elevado` com texto `--esmaecido` e barras de esqueleto `--elevado` |
| campo de texto | fundo `--campo`, borda `--borda-controle`, texto `--texto`, dica `--fraco` | borda `--esmaecido` | anel duplo e borda `--foco` | não se aplica: o clique só posiciona o cursor; aparência do foco | texto selecionado com fundo `--selecao-texto` | fundo `--painel`, borda `--linha`, texto `--fraco` | indicador girando à direita, dentro do campo |
| link | texto `--pc`, sublinhado | sublinhado mais grosso (2 px) | anel duplo em volta do texto | texto `--texto` com sublinhado `--pc` | não há link selecionado: visitado não muda (preview local) | texto `--esmaecido` sem sublinhado e dica com o motivo (por exemplo, link externo bloqueado) | não se aplica: abre fora ou rola até a âncora |
| item de sugestão | ícone do tipo `--sintaxe-tipo`, texto `--texto` em `--fonte-codigo`, detalhe `--fraco` | fundo `--sobre` | o foco fica no editor: o item ativo é o escolhido (`aria-activedescendant`) | fundo `--elevado` e aceite | fundo `--item-escolhido-fundo`, texto `--texto`, detalhe `--esmaecido` (R-06.16) e marca de 2 px `--pc` à esquerda | item obsoleto: texto riscado `--esmaecido` | linha "Carregando sugestões…" em `--esmaecido` |
| item de problema | marca de erro (círculo `--erro`) ou de aviso (triângulo `--aviso`), texto `--texto`, local `--esmaecido` | fundo `--sobre` | anel duplo por dentro da linha | fundo `--elevado` | fundo `--item-escolhido-fundo`, local `--esmaecido`, marca de 2 px `--pc` à esquerda | problema resolvido e ainda listado: texto `--fraco` riscado | linha "Analisando…" em `--esmaecido` com indicador girando |
| lâmpada | ícone `--aviso` na margem da linha | fundo `--sobre` atrás do ícone e dica com Ctrl+ponto | anel duplo em volta do ícone | fundo `--elevado` | menu de correções aberto: fundo `--elevado` atrás do ícone | sem correção disponível: a lâmpada não aparece | ícone `--esmaecido` enquanto as correções carregam |

## Estados de validação

Estados que só alguns componentes têm, fora das sete colunas da tabela acima (D-138 (7)).

| Componente | Estado | Aparência |
|---|---|---|
| campo de texto | inválido | borda `--erro` (no foco, o anel duplo continua por fora); segundo sinal: a mensagem em texto `--erro` abaixo do campo, ligada por `aria-describedby`, e `aria-invalid` (R-06.2) |

## Layout em 800 px

Janela de 800 px (o mínimo, R-06.5), escala de 100%. Larguras: barra de projetos 54, árvore 214 (mínimo 160), painel de contexto 318 (mínimo 280); área principal com no mínimo 320 em visão única e 641 em Dividir. Cada largura inclui a borda da região. Quando não cabe, cede nesta ordem: a árvore encolhe até 160; o painel encolhe até 280; a árvore se esconde (e o painel volta à largura que couber, até 318); o painel passa a sobrepor a área principal, na largura dele; por último, Dividir mostra só o lado com foco. "Árvore pedida" e "Painel pedido" são o que o usuário ligou; as outras colunas, o que aparece. Editor e Terminal têm o mesmo resultado.

| Visão | Árvore pedida | Painel pedido | Árvore | Painel | Área principal | Lados de Dividir |
|---|---|---|---|---|---|---|
| Editor | visível | aberto | escondida | 318 px | 428 px | — |
| Editor | visível | fechado | 214 px | fechado | 532 px | — |
| Editor | escondida | aberto | escondida | 318 px | 428 px | — |
| Editor | escondida | fechado | escondida | fechado | 746 px | — |
| Terminal | visível | aberto | escondida | 318 px | 428 px | — |
| Terminal | visível | fechado | 214 px | fechado | 532 px | — |
| Terminal | escondida | aberto | escondida | 318 px | 428 px | — |
| Terminal | escondida | fechado | escondida | fechado | 746 px | — |
| Dividir | visível | aberto | escondida | sobreposto, 318 px | 746 px | os dois |
| Dividir | visível | fechado | escondida | fechado | 746 px | os dois |
| Dividir | escondida | aberto | escondida | sobreposto, 318 px | 746 px | os dois |
| Dividir | escondida | fechado | escondida | fechado | 746 px | os dois |
