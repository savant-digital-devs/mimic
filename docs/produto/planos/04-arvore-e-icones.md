# Mimic — Árvore de arquivos completa e ícones (fatia 03, checkpoint C4) — Plano de implementação

Versão 1, escrita em 2026-11-14 sobre `fatia/01-fundacao` em `caa31c5`. Ainda não auditada.

> **Para quem executa:** SUB-SKILL OBRIGATÓRIA: `superpowers:subagent-driven-development`. Pela D-143, **esta fatia é desenvolvida sem escrever nem rodar testes novos**: cada tarefa é implementada e revisada por leitura, e a seção "Testes (dívida, D-143)" de cada tarefa é a lista do que o checkpoint de testes vai escrever depois. Os passos de implementação não dependem dessa seção. Os passos usam caixas (`- [ ]`).

**Objetivo:** trocar a árvore mínima da fatia 02 pela árvore completa de F-02: abrir e fechar pastas em qualquer nível, pasta com dezenas de milhares de itens sem travar (lista virtualizada), ícone por tipo de arquivo e de pasta aberta e fechada (famílias Symbols e Material, verificadas no build), ocultos e ignorados visíveis com `.git` e os temporários do Mimic escondidos, links marcados, menu de contexto (copiar caminho, copiar caminho relativo, mostrar no Explorer, atualizar), atualização automática quando o disco muda e o aviso com "Atualizar" quando a observação falha.

**Arquitetura:** o principal lista uma pasta inteira numa resposta compacta, já ordenada e filtrada (D-146), e observa cada projeto disponível com o `@parcel/watcher` (já instalado, pré-compilado, D-044, D-052), reduzindo os eventos a "estas pastas mudaram" (D-144). Pasta em rede não usa o observador nativo: a interface reconsulta as pastas abertas (D-145). A interface guarda, por projeto e só na sessão, quais pastas estão abertas, as listagens, a seleção e a rolagem (D-149), achata isso em linhas e desenha só as linhas visíveis. A interface continua sem caminho absoluto: pede tudo por `projetoId` + `pastaId` + caminho relativo, e copiar caminho e mostrar no Explorer são feitos pelo principal (D-152).

**Stack:** a do plano 01, sem dependência nova. `@parcel/watcher` 2.6.0 passa a ser usado de verdade (até aqui só o teste de fumaça dos nativos o carregava). Os SVGs dos ícones são arquivos copiados para o repositório, não pacote (D-150).

**Spec:** `docs/produto/spec.md` (v3.4): F-02 (R-02.1, R-02.2, R-02.4, R-02.5, R-02.7 a R-02.12, R-02.14), R-09.1 e o fallback de R-09.2, RG-1, RG-2, RG-4; CA-02.1 a CA-02.4, CA-02.9, CA-02.10, CA-C.3, CA-C.4, CA-09.4. Decisões: D-017, D-026, D-044, D-048, D-050, D-051, D-052, D-062, D-104, D-105, D-106, D-113, D-122, D-123, D-125, D-131, D-132, D-134, D-135, D-139, D-142, D-143 e as propostas D-144 a D-156 abaixo. Índice: `planos/00-indice.md` (fatia 03). Checkpoint: C4 de `CHECKPOINTS.md`.

**Fecha (com testes em dívida, D-143):** CA-02.1, CA-02.2, CA-02.3, CA-02.4, CA-02.9, CA-02.10, CA-C.3, CA-C.4, CA-09.4. O C4 sai como "Desenvolvido, falta testar"; nada vai para o repositório da Savant (D-143 (a)).

**Prepara para outras fatias (sem fechar):** R-02.3 e R-02.6 (abrir aba e destacar o arquivo da aba, fatia 06); CA-02.5 (rajada de 20.000 arquivos com digitação, fatia 06, depende do observador desta); CA-02.6 (ícone na aba, fatia 06, usa o `IconeDoArquivo` daqui); CA-02.7 e CA-02.8 (nomes hostis e junções, fatia 06, usam o marcador e os links daqui); F-09 (escolha de família por tipo, fatia 07, usa o catálogo daqui com o mapa vazio); R-02.13, largura ajustável (fatia 10, D-156); "Atualizar" e o observador servem às abas na fatia 07 (alteração externa).

---

## Emendas da auditoria do plano (2026-11-14) — valem sobre o texto das tarefas

A auditoria do plano (produto-arquiteto) reprovou a primeira versão por três achados importantes. As emendas abaixo corrigem os achados e prevalecem onde o texto de uma tarefa disser outra coisa.

1. **Tarefa 2 e D-147 — links não derrubam a listagem.** Os links são resolvidos em lote paralelo, no máximo 16 ao mesmo tempo. Cada link tem prazo próprio de 300 ms; estourou, vira `nao-conferido`. O conjunto tem orçamento de 1 s; o que sobrar vira `nao-conferido`. A resolução de links nunca faz a listagem devolver `TEMPO_ESGOTADO`. A tarefa 8 confere o `nao-conferido` quando a pessoa abre o item.
2. **Tarefa 2 e D-146 — custo no principal.** `LIMITE_DA_PASTA` é 50.000 (não 100.000). A ordenação calcula uma chave por nome uma vez (minúsculas sem acento e blocos numéricos) e usa o `Intl.Collator` só como desempate. O esquema de saída de `nomes` é `z.array(z.string())` com `max` e validação leve, sem `refine` por elemento. A justificativa correta da D-146: o preload não valida nada; o custo da resposta grande é a validação de saída e a ordenação no processo principal. Não existe teto de tamanho para a resposta em `registrar.ts` (o limite de bytes vale só para a entrada).
3. **Tarefa 3 e D-144 — sem janela de perda.** Toda vez que uma assinatura passa a `ativa` (primeira assinatura e reassinatura), o gerente emite `{ tipo: 'todas' }`, para a interface reler as pastas abertas. Acrescentar o caso à seção de testes em dívida da tarefa 3.
4. **D-144 emenda a D-052.** A D-052 previa assinaturas por pasta aberta; a D-144 usa uma assinatura recursiva por projeto, porque no Windows ela custa um handle só e não varre a árvore ao assinar. O comando permanente "Atualizar" da D-052 fica fora desta fatia, além do que as perguntas 2 e a D-153 trazem.
5. **Tarefa 3 — filtro no caminho do evento.** Aplicar `caminhoEscondido(relativoDoEvento)` antes de tirar a pasta-mãe, não sobre a pasta-mãe.
6. **Tarefa 10 — títulos.** A tarefa 10 define o `titulo` de cada teste em dívida a partir da cláusula da spec; as tarefas 1 a 9 não precisam trazê-lo.
7. **Escopo.** O aviso "Não foi possível abrir <arquivo>: fora das pastas do projeto" ao abrir arquivo-link para fora fica para a fatia 06. O observador não vê mudança dentro de um link (D-050): pasta-link aberta só atualiza por "Atualizar" ou ao ser reaberta.
8. **Tarefa 1 — licença e verificação.** O download dos SVGs foi autorizado pelo Eduardo em 2026-11-14. No passo 1, conferir se a licença de cada família está na lista permitida de `scripts/licencas.mjs`. Se a do Symbols não estiver, parar a tarefa e relatar (não trocar a lista por conta própria). A limpeza dos SVGs remove `xmlns:xlink`, `xml:space`, `data-name`, `enable-background` e o elemento `style` quando forem inócuos, convertendo o estilo em atributos; ícone que ainda assim for recusado entra em `recusados` e o tipo cai no genérico da própria família. `generico`, `pasta` e `pasta-aberta` têm de existir nas duas famílias; se algum for recusado, parar e relatar.

## Respostas às perguntas ao dono

O Eduardo não estava disponível e pediu para ser avisado no fim. A sessão seguiu com a recomendação de cada pergunta; ficam marcadas para ele confirmar ou trocar quando vir rodando.

1. "Copiar caminho relativo" usa `\`.
2. "Atualizar" entra como último item do menu de cada arquivo e pasta.
3. Pasta só com o ícone de aberta e fechada, sem a seta, como no mockup. A seta provisória da árvore mínima sai junto com ela na tarefa 11.
4. Teto de 50.000 itens por pasta (emenda 2), com a linha "e mais <n> itens".
5. Pastas abertas não voltam depois de fechar e reabrir o Mimic nesta fatia.

## Decisões propostas

Numeradas a partir de D-144, a registrar em `docs/produto/decisoes.md` na tarefa 11 (as que o Eduardo não mudar). Cada uma com a alternativa descartada e o motivo.

- **D-144 — Observação de disco no principal, por pastas sujas.** `@parcel/watcher` no processo principal, uma assinatura recursiva por projeto **disponível** em disco local ou removível, ignorando `.git` em qualquer nível. Cada evento vira "a pasta-mãe deste caminho mudou"; o principal junta as pastas numa janela de 150 ms contada do primeiro evento (no máximo 300 ms com eventos chegando sem parar, D-052) e emite `arvore.mudou` com até 256 pastas; acima disso, "todas". A interface relista só as que estão abertas nela. Assinar começa depois de `servico.iniciar()` e da primeira carga da interface (`did-finish-load`), para não disputar a partida (RG-3), e acompanha `servico.aoMudar` (sobe ao ficar disponível, cai ao fechar ou ficar indisponível). Descartadas: processo utilitário só para o observador → isola a rede, mas custa um V8 a mais (cerca de 40 MB) e a rede já sai do observador pela D-145; `fs.watch` recursivo → é a reserva da D-052, sem sinal explícito de estouro; varredura periódica em disco local → não cumpre 2 s sem gastar CPU o tempo todo; principal guardar a lista de pastas abertas de cada interface → mais um canal e mais estado para economizar só o filtro que a interface já faz.
- **D-145 — Pasta em rede: consulta em vez de observador.** Projeto cuja raiz é de rede (chave UNC, ou letra que `tipoDeUnidade` dá como `rede`) não recebe assinatura nativa; a observação fica no estado `consulta` e a interface relista as pastas abertas desse projeto a cada 5 s, uma por vez, no máximo 32 por rodada (as mais rasas primeiro), cada leitura com o prazo de 2 s do principal. Sem faixa: o aviso "Pasta em rede ou removível: a atualização automática pode falhar" já sai ao abrir. Descartadas: o `@parcel/watcher` também em rede → a assinatura numa unidade caída prende uma linha do threadpool (D-105, D-106) e o `ReadDirectoryChangesW` em SMB falha em silêncio; nenhuma atualização em rede → R-02.4 não distingue rede.
- **D-146 — Listagem inteira numa resposta compacta; virtualização na interface.** `arvore.listarPasta` devolve a pasta toda, já filtrada e ordenada, como listas paralelas (`nomes`, `tipos`, `links`) até 100.000 itens; acima disso os 100.000 primeiros e `total`, e a interface mostra "e mais <n> itens" (o texto da D-113 e da D-138 (5)). A interface desenha só as linhas visíveis, com altura fixa de 24 px. Substitui o teto de 2.000 da D-113 (2), como ela previa. Descartadas: paginação com cache e versão no principal → estado por pasta no principal e corridas entre páginas de versões diferentes; um objeto por item → a validação de 20.000 objetos no preload roda na mesma linha de execução da página e arrisca a tarefa de 100 ms de CA-02.4.
- **D-147 — Links resolvidos com teto.** Na listagem, até 256 links (link simbólico ou junção) são resolvidos: alvo dentro do projeto vira pasta ou arquivo com a marca de link; alvo fora vira `fora` (pasta mostra "Fora do projeto" ao abrir); alvo inexistente vira `quebrado`. Do 257º em diante o link vai como `nao-conferido`, desenhado como pasta com marca de link, e é conferido quando aberto (se for arquivo, a linha vira arquivo). O observador não segue links (D-050). Descartadas: resolver todos → um `node_modules` do pnpm tem milhares de junções, estoura o prazo de 2 s e marcaria o projeto indisponível; não resolver nenhum → R-02.10 pede a distinção dentro e fora.
- **D-148 — Prazo estourado em subpasta não derruba o projeto sozinho.** Emenda a D-125 (1) e fecha o achado "Subpasta que estoura o prazo de 2 s marca o projeto inteiro como indisponível" da dívida do C2. `TEMPO_ESGOTADO` numa subpasta mostra o erro só nela ("Não foi possível ler <caminho>: tempo esgotado") e pede à sonda (D-106, processo descartável) a conferência da raiz; só a raiz indisponível marca o projeto. Na raiz, continua como hoje. Descartadas: manter a D-125 → uma subpasta lenta (junção para disco externo dormindo) derruba o projeto; não reconferir a raiz → com a rede caída, cada pasta mostraria o próprio erro e o projeto continuaria "disponível".
- **D-149 — Estado da árvore só na sessão, num armazém próprio da árvore.** Pastas abertas, listagens, seleção, item com foco e rolagem ficam por projeto em `src/interface/arvore/estado-da-arvore.ts` (fora de `loja.ts`), lidos por `useSyncExternalStore`; somem quando o projeto fecha. Fechar uma pasta descarta as listagens de baixo, mas lembra as subpastas abertas, que voltam abertas ao reabrir. Descartadas: gravar em `projetos.json` → a spec só pede a troca de projeto (R-02.5, CA-C.4) e mudaria o formato dos dados com migração (D-049); dentro da loja → cada abertura de pasta trocaria o retrato inteiro da loja e redesenharia a casca, e `loja.ts` é disputado por outras fatias.
- **D-150 — Ícones copiados, com origem registrada e verificação própria no build.** Os SVGs das duas famílias ficam em `src/interface/icones/svg/symbols/` e `.../material/`, copiados à mão uma vez de uma versão fixa (Symbols: `miguelsolorio/vscode-symbols`; Material: `material-extensions/vscode-material-icon-theme`, também publicado no npm como `material-icon-theme`), com `ORIGEM.json` (endereço, versão ou commit, licença SPDX, SHA-256 de cada arquivo) e o texto da licença ao lado. `scripts/verificar-icones.mjs`, chamado no começo do `build`, reprova: licença fora da lista do `licencas.mjs` (a mesma lista, num módulo comum), arquivo diferente do hash registrado ou sem registro, e qualquer elemento ou atributo fora de uma lista de permissão (sem `script`, `foreignObject`, `image`, `use`/`href` externo, `on*`, `style` com `url(` que não seja `#id`, DOCTYPE, entidade, instrução de processamento). Exibidos por `<img>` com o endereço do arquivo servido por `app://` (`assetsInlineLimit: 0`, D-122). Nada é baixado em tempo de execução nem no build. Descartadas: `material-icon-theme` como dependência npm → só cobre uma família e traz milhares de arquivos ao `node_modules`; SVG desenhado à mão → a spec e a D-026 pedem as duas famílias; SVG embutido no DOM → contra R-02.8 e a D-051; endereço `data:` → contra a D-122; analisador de XML como dependência nova → a lista de permissão sobre um leitor de marcação pequeno basta para arquivos de ícone.
- **D-151 — Nesta fatia, clicar ou dar Enter num arquivo só seleciona.** Abrir aba (R-02.3) é da fatia 06. Enter e clique numa pasta abrem e fecham; num arquivo, selecionam a linha (efeito visível, D-104). Descartadas: aviso "em breve" → texto sem spec; não mostrar arquivos → contra R-02.1.
- **D-152 — Copiar caminho e mostrar no Explorer pelo principal.** A interface manda `projetoId` + `pastaId` + relativo; o principal monta o caminho a partir do caminho de exibição do projeto, escreve com `clipboard.writeText` e, para o Explorer, confere o item por `lstat` (local, dentro do projeto, com o prazo de 2 s) e chama `shell.showItemInFolder`, que abre a pasta-mãe com o item marcado sem executar nada. Falha vai para a lista de avisos com "Não foi possível ler <caminho>: <motivo>" (modelo da D-113). Descartadas: `navigator.clipboard` na interface → a permissão é negada (D-051) e a interface precisaria do caminho absoluto; abrir a própria pasta no Explorer → não marca o arquivo e não serve para arquivo.
- **D-153 — Falha da observação: faixa na árvore com "Atualizar".** Erro do observador → relista tudo uma vez e reassina; três erros em 60 s, ou assinatura que não sobe em 2 s, deixam a observação `falhou`. Enquanto falhou, a árvore daquele projeto mostra no topo a faixa "A árvore pode estar desatualizada" com o botão "Atualizar" (fundo `--faixa-aviso`), que reassina e relista tudo. A faixa não entra na pilha de avisos. Descartadas: aviso na pilha global → a pilha só tem "Fechar" e o problema continua depois de fechado; relistar sem reassinar → a árvore ficaria certa uma vez e parada de novo.
- **D-154 — Nome reservado do temporário de gravação, definido agora.** O padrão do temporário da D-048 é `.~mimic-<16 dígitos hexadecimais>.tmp`, definido em `src/compartilhado/arvore/escondidos.ts` junto com `.git`; a árvore e o observador o escondem desde já e a fatia 06 grava com ele. Descartada: definir só na fatia 06 → a árvore teria de mudar de novo e um temporário de outra ferramenta com nome parecido poderia sumir sem decisão.
- **D-155 — Marcador visível para caractere invisível (R-02.12).** Controle C0 e DEL aparecem pelo símbolo de controle do Unicode (U+2400 a U+2421, ␛ para ESC); os demais (C1, `Bidi_Control` como U+202E, U+2028, U+2029, U+FEFF, U+200B a U+200D) como `⟨U+202E⟩`; os dois em `--fraco`, com nome acessível "caractere U+202E". O resto do nome continua texto. Descartadas: tirar os caracteres → o nome mostrado não seria o do disco (a D-109 vale para nome de projeto, não de arquivo); mostrar cru → a inversão de direção faz `gpj.exe` parecer outro nome.
- **D-156 — Largura ajustável da árvore fica para a fatia 10.** R-02.13 (160 a 480 px) não tem critério nesta fatia e exige gravar a largura (CA-D.3, fatia 10). Até lá a árvore segue os 214 px que encolhem até 160 (R-06.5). Descartada: fazer agora → mexe em `layout.ts`, `AreaPrincipal.tsx` e no formato de `projetos.json` sem critério que feche aqui.

## Perguntas ao dono

Só o que é regra de negócio, texto ou visual. As tarefas seguem a recomendação enquanto não houver resposta; mudar depois custa pouco (cada pergunta diz onde).

1. **Barra do caminho relativo.** "Copiar caminho relativo" de `src\app\main.ts` copia com `\` (padrão do Windows, como o VS Code faz no Windows) ou com `/` (o que agentes e ferramentas de Node aceitam igual)? Recomendação: `\`, para ficar igual a "Copiar caminho". Muda numa linha da tarefa 5.
2. **"Atualizar" no menu de cada item.** A spec põe "Atualizar" só no menu do espaço vazio; quem usa só o teclado não alcança o espaço vazio (a tecla de menu abre o menu do item com foco). Acrescento "Atualizar" como último item, separado, no menu de arquivo e de pasta? Recomendação: sim. Muda na tarefa 9.
3. **Seta ao lado da pasta.** O mockup mostra só o ícone de pasta aberta ou fechada, sem seta; a árvore mínima de hoje tem a seta `▸`. Fico só com o ícone, como o mockup? Recomendação: só o ícone (o ícone já muda entre aberta e fechada, e o leitor de tela ouve "expandido" ou "recolhido"). Muda no CSS da tarefa 8.
4. **Pasta gigante.** Uma pasta com mais de 100.000 itens diretos mostra os 100.000 primeiros (na ordem da árvore) e a última linha "e mais <n> itens". Esse teto serve? Recomendação: sim; o critério pede 20.000 e o teto protege memória e o tempo de leitura. Muda numa constante da tarefa 2.
5. **Pastas abertas ao reabrir o Mimic.** A spec pede que as pastas abertas continuem ao trocar de projeto; ao fechar e abrir o Mimic, a árvore volta só com a raiz. Quer que elas voltem também depois de reabrir? Recomendação: não nesta fatia (exigiria gravar em `projetos.json`, D-149); se quiser, entra na fatia 10 junto com a largura.

---

## Dependências e ordem

- Antes desta fatia: o C2 ("Desenvolvido, falta testar", D-142) e a parte B da tarefa 14 do plano 01 (gerador `grande`, D-111), que só os testes em dívida usam; a implementação não depende dela.
- Consome da fatia 02: `servico.raizDe`, `servico.visao`, `servico.aoMudar`, `servico.marcarIndisponivel` e `Sonda.verificar` (`src/principal/projetos/`); `tipoDeUnidade` (D-110); `comPrazo` e `PRAZO_PADRAO_MS` (`src/principal/arquivos/prazo.ts`); `listarNoProjeto` e `confirmarDentro` (`operacoes.ts`); `validarRelativo` (`confinar.ts`); `estaDentro`, `caminhoExato`, `caminhoRealNativo` (`canonico.ts`); `registro.registrarCanal` e `registro.emissor` (`src/principal/canais/registrar.ts`); `ListaDeAvisos`; `Menu` e `Tooltip` (`src/interface/comum/`); `focarElemento`, a memória de foco por `data-foco` (D-131, D-135); `useDepoisDe`; `motivoDe`; a comporta de teste da árvore (`segurarArvore`, `liberarArvore`, D-132).
- Ordem: onda 1 (tarefas 1 a 4) → junção → onda 2 (5 a 7) → junção → onda 3 (8 a 10) → junção → tarefa 11 (fechamento, sozinha, sobre tudo junto). O fechamento não é onda paralela: é a conferência do todo.

## Restrições globais

- Valem as do plano 01 e do plano 03: a interface nunca envia caminho absoluto, só `projetoId` + `pastaId` + relativo (D-050); `fs` e `fs/promises` só em `src/principal/arquivos/`, `src/principal/dados/` e no log (regra de lint); log só pelo `registrar`, nunca com nome de arquivo, caminho nem conteúdo (códigos e contagens, sim).
- O `@parcel/watcher` é carregado só em `src/principal/arquivos/observador.ts`, por `createRequire` (como `src/principal/nativos/teste-de-fumaca.ts`), e continua na lista `NATIVOS` do empacotador. Nenhuma dependência nova; nada compilado na máquina (D-044).
- Toda E/S de pasta de projeto do principal passa por `comPrazo` de 2 s (D-105), inclusive a assinatura do observador e o `lstat` do Explorer.
- A interface não leva zod (D-139): os esquemas novos ficam em `src/compartilhado/canais-arvore.ts`, que só o principal e o preload importam; a interface importa de `src/compartilhado/arvore/` só tipos e funções puras. `testes/meta/interface-sem-eval.test.ts` continua valendo.
- Política de conteúdo sem `eval` e sem estilo em linha: posição de linha virtual, recuo e altura do espaço reservado vão por classe (`data-nivel` até 24 níveis; acima, o de 24) ou por `style.setProperty` no CSSOM (D-123, D-128), nunca por atributo `style` nem pela propriedade `style` do React.
- Textos de interface só em `src/compartilhado/textos.ts`, exatamente os da spec e das decisões; todos os desta fatia entram na tarefa 4 (dona do arquivo na onda 1); nas ondas 2 e 3 ninguém mexe nele. `<motivo>` só por `motivoDe`.
- Cores só por variável de `tokens.css` (D-122); `cores-literais.test.ts` continua valendo. Os SVGs de ícone são imagem, não CSS: ficam fora dessa regra pela lista de arquivos de ícone, conferida pela tarefa 1.
- Nome vindo do disco é sempre texto: nada de `dangerouslySetInnerHTML`, `innerHTML` nem atributo montado com nome (o `data-foco` leva o relativo como valor de atributo pelo React, que escapa).
- Menus e dicas desenhados (`Menu`, `Tooltip`), nunca nativos nem `title`.
- Commits por tarefa, `tipo(escopo): descrição` em pt-BR, sem coautoria, sem push (D-143 (a)). O gancho de pré-commit (lint, tipos, unitários existentes) continua rodando: teste **existente** que quebrar por mudança de contrato desta fatia é ajustado ao contrato novo no mesmo commit, sem acrescentar casos (não é teste novo); nunca `--no-verify`.
- Não abrir o Electron nem rodar a verificação completa durante a fatia (D-143); `npm run lint`, `npm run tipos` e `npm run gerar-inventario` podem rodar (o gancho já roda os dois primeiros).

## Desenho da observação de disco

Resumo do que as tarefas 3, 5 e 8 implementam, num lugar só.

- **Mecanismo e processo:** `@parcel/watcher` 2.6.0 (`ReadDirectoryChangesW` no Windows, linha nativa própria), no processo principal, uma assinatura recursiva por projeto disponível em disco local ou removível (D-144). Projetos em rede ficam em `consulta` (D-145).
- **Quando assina:** depois de `servico.iniciar()` e do `did-finish-load` da primeira janela; e a cada `servico.aoMudar`: projeto que passou a disponível assina; fechado, indisponível ou removido desassina. "Atualizar" e "Tentar de novo" bem-sucedido reassinam. A assinatura passa por `comPrazo` de 2 s; estourou ou falhou → `falhou` (D-153).
- **O que é ignorado:** `.git` em qualquer nível (pela opção `ignore` do observador e de novo no agrupador) e o temporário de gravação da D-154. Links não são seguidos (D-050).
- **Do evento à tela:** cada caminho do evento → relativo à raiz (fora da raiz é descartado) → pasta-mãe → conjunto de pastas sujas do projeto. O agrupador emite 150 ms depois do primeiro evento da janela, no máximo 300 ms depois com eventos contínuos (D-052). Até 256 pastas por emissão; mais que isso → `{ tipo: 'todas' }`. A interface relista só as pastas sujas que estão abertas nela, uma leitura por pasta por vez (evento chegado durante a leitura agenda uma única leitura a mais), e descarta resposta velha pela geração.
- **Prazo de 2 s (R-02.4):** evento nativo em milissegundos, mais a janela de até 300 ms, mais a leitura (até 2 s de prazo, tipicamente dezenas de milissegundos), mais um quadro. Renomear mudando só a caixa (CA-C.4) chega como remoção e criação na mesma pasta: uma pasta suja, uma relistagem.
- **Pasta com 2.000 ou mais itens:** o tráfego é por pasta, não por arquivo: uma rajada de 20.000 criações numa pasta é uma pasta suja por janela, e a relistagem dela (até 100.000 itens, D-146) acontece no máximo uma por vez, com a seguinte agendada. O principal não guarda listagem; a memória fica na interface, só das pastas abertas.
- **Estouro e erro:** erro do observador (inclusive estouro do buffer do Windows) → `{ tipo: 'todas' }` e reassinatura; três erros em 60 s → `falhou`, faixa com "Atualizar" (D-153). Raiz que some → a relistagem da raiz dá `NAO_ENCONTRADO` e o projeto fica indisponível (D-125), o que desassina.
- **Rede:** sem assinatura; estado `consulta`; a interface relista as pastas abertas a cada 5 s, no máximo 32 por rodada, uma por vez; `TEMPO_ESGOTADO` segue a D-148.
- **Estado publicado:** `arvore.estadoDaObservacao` (consulta) e o evento `arvore.mudou` com `{ tipo: 'observacao', estado }` (mudança). Estados: `iniciando`, `ativa`, `consulta`, `falhou`, `parada` (projeto não disponível).
- **Teste (só no artefato de teste):** `MIMIC_TESTE_OBSERVADOR=falha` troca o observador por um que falha ao assinar; `=mudo` por um que assina e nunca emite. Lido só dentro de `if (__MIMIC_TESTE__)`; o nome some do build de uso diário (D-128 (3)).

## Ondas

Cada tarefa roda num worktree próprio (D-114). Dentro de uma onda nenhum arquivo é tocado por duas tarefas; a lista "Arquivos" de cada tarefa é a prova. Arquivos compartilhados e seus donos: `src/compartilhado/textos.ts` → tarefa 4 (onda 1), ninguém nas ondas 2 e 3; `src/compartilhado/canais.ts`, `src/principal/canais/instalar.ts`, `src/principal/index.ts` e `docs/produto/canais.md` → tarefa 5 (onda 2); `src/compartilhado/canais-projetos.ts` e `src/principal/canais/projetos.ts` → tarefa 11; `src/interface/visoes/AreaPrincipal.tsx` → tarefa 8; `package.json` → tarefa 1; `testes/criterios.json`, `testes/estados-esperados.json` → tarefa 10; `docs/produto/CHECKPOINTS.md` → tarefa 10 (seção de dívida) e tarefa 11 (situação), em momentos diferentes. Exceção prevista: ajuste de teste existente forçado pela compilação (fake de `Sistema`, forma de `EntradaDeListagem`) pode cair no mesmo arquivo de teste em duas tarefas da onda 1; são ajustes de uma linha e o conflito é resolvido na junção.

- **Onda 1 (fundação, sem dependência entre si):** tarefa 1 (ícones), tarefa 2 (leitura de pasta no principal), tarefa 3 (observador no principal), tarefa 4 (apoio: Explorer por item, área de transferência, menu por ponto e textos).
- **Onda 2 (contrato e estado):** tarefa 5 (canais da árvore e ligação no principal), tarefa 6 (estado da árvore na interface), tarefa 7 (nome visível e teclado).
- **Onda 3 (tela):** tarefa 8 (árvore virtualizada no lugar da mínima), tarefa 9 (menu de contexto), tarefa 10 (registro da dívida de testes). Na junção da onda 3, o controlador monta o menu da tarefa 9 na árvore da tarefa 8 (uma propriedade, descrita na tarefa 9).
- **Fechamento:** tarefa 11, sozinha.

---

## Tarefas

### Onda 1

### Tarefa 1: Ícones das duas famílias, catálogo e verificação no build

**Objetivo:** ter os ícones de R-02.7 nas famílias Symbols e Material copiados no repositório com origem e licença registradas, a regra pura que dá o tipo de cada arquivo, o catálogo que dá o endereço do ícone (Symbols por padrão, a outra família quando faltar) e o componente que o desenha como imagem; e fazer o build falhar com SVG perigoso, licença fora da lista ou arquivo adulterado (CA-09.4, D-150).

**Arquivos:**
- Criar: `src/compartilhado/icones/tipos-de-arquivo.ts`; `src/interface/icones/catalogo.ts`, `src/interface/icones/IconeDoArquivo.tsx`, `src/interface/icones/icone-do-arquivo.css`; `src/interface/icones/svg/symbols/*.svg`, `src/interface/icones/svg/material/*.svg`, `src/interface/icones/ORIGEM.json`, `src/interface/icones/LICENCAS/symbols.txt`, `src/interface/icones/LICENCAS/material.txt`; `scripts/verificar-icones.mjs`, `scripts/licencas-permitidas.mjs`
- Modificar: `scripts/licencas.mjs` (importa a lista de `licencas-permitidas.mjs`), `scripts/build.mjs` (roda a verificação antes dos dois builds e copia `LICENCAS/` para `saida/build-<artefato>/recursos/licencas-de-icones/`), `package.json` (script `verificar-icones`), `testes/meta/cores-literais.test.ts` só se a varredura dele incluir `.svg` (excluir `src/interface/icones/svg/`, que é imagem)

**Contrato:**
- `src/compartilhado/icones/tipos-de-arquivo.ts` (puro, sem DOM e sem Node):
  - `TIPOS_DE_ARQUIVO` (lista fixa, na ordem de R-02.7): `react`, `react-ts`, `typescript`, `javascript`, `json`, `html`, `css`, `markdown`, `sql`, `yaml`, `python`, `shell`, `powershell`, `npm`, `vite`, `tsconfig`, `git`, `env`, `docker`, `leia-me`, `imagem`, `generico`; `type TipoDeArquivo`.
  - `type TipoDeIcone = TipoDeArquivo | 'pasta' | 'pasta-aberta'`; `TIPOS_DE_ICONE` (os 22 mais os dois de pasta).
  - `tipoDoArquivo(nome: string): TipoDeArquivo`: compara sem diferenciar maiúsculas (Windows). Precedência (R-02.7, nome conhecido antes de extensão): nomes exatos (`package.json` e `package-lock.json` → `npm`; `README.md` → `leia-me`; `Dockerfile` → `docker`; `.gitignore` e `.gitattributes` → `git`; `.env` → `env`); depois os padrões de nome (`vite.config.*` → `vite`; `tsconfig*.json` → `tsconfig`; `docker-compose.*` → `docker`; `.env.*` → `env`); depois a extensão, pela parte depois do último ponto (`.jsx` → `react`, `.tsx` → `react-ts`, `.ts`, `.mts` e `.cts` → `typescript`, `.js`, `.mjs` e `.cjs` → `javascript`, `.json` e `.jsonc` → `json`, `.html` e `.htm` → `html`, `.css` e `.scss` → `css`, `.md` e `.markdown` → `markdown`, `.sql` → `sql`, `.yml` e `.yaml` → `yaml`, `.py` → `python`, `.sh` e `.bash` → `shell`, `.ps1` e `.psm1` → `powershell`, `.png`, `.jpg`, `.jpeg`, `.gif`, `.webp` e `.svg` → `imagem`); o resto → `generico`. Nome que começa com ponto e não tem outro (`.bashrc`) não tem extensão: `generico`.
- `src/interface/icones/catalogo.ts`:
  - `type Familia = 'symbols' | 'material'`; `FAMILIA_PADRAO: Familia = 'symbols'` (R-09.1).
  - Os endereços vêm de `import.meta.glob('./svg/*/*.svg', { eager: true, import: 'default' })`: o Vite devolve o endereço do arquivo no pacote, servido por `app://` (`recursos.d.ts` já declara `*.svg`). Arquivo `svg/<familia>/<tipo>.svg`, com `<tipo>` de `TIPOS_DE_ICONE`.
  - `familiasDe(tipo: TipoDeIcone): readonly Familia[]` (as que têm o arquivo; a fatia 07 usa para desabilitar a opção, R-09.2).
  - `enderecoDoIcone(tipo: TipoDeIcone, escolha: Partial<Record<TipoDeIcone, Familia>> = {}): string`: a família escolhida (padrão Symbols); sem o arquivo nela, a outra (R-09.2). Nesta fatia ninguém passa `escolha` (F-09 é da fatia 07).
- `IconeDoArquivo({ nome, tipo, aberta }: { nome: string; tipo: 'arquivo' | 'pasta'; aberta?: boolean })`: `<img className="icone-do-arquivo" src={...} alt="" draggable={false} width={16} height={16} />`, decorativo (o nome do item é o texto da linha). Pasta usa `pasta` ou `pasta-aberta`; arquivo, `tipoDoArquivo(nome)`. `React.memo`.
- `scripts/verificar-icones.mjs [--pasta <dir>]` (padrão `src/interface/icones`), sem dependência nova; sai com código 1 e a lista dos problemas quando:
  - `ORIGEM.json` não existe, não tem `familias.<familia>.{ endereco, versao, licenca, arquivoDaLicenca }`, a licença não passa em `expressaoPermitida` de `licencas-permitidas.mjs` ou o arquivo da licença não existe;
  - um `.svg` da pasta não está em `ORIGEM.json` (`arquivos["<familia>/<tipo>.svg"] = { origem, sha256 }`), o SHA-256 diverge, ou o nome não é `<tipo>.svg` de `TIPOS_DE_ICONE` (a lista é lida de `tipos-de-arquivo.ts` por expressão regular sobre o texto, para o script não depender de compilar TypeScript);
  - `generico`, `pasta` ou `pasta-aberta` faltam em Symbols, ou algum tipo falta nas duas famílias;
  - o conteúdo tem DOCTYPE, `<!ENTITY`, instrução de processamento além da declaração XML, CDATA; elemento fora da lista `svg`, `g`, `path`, `circle`, `ellipse`, `rect`, `line`, `polyline`, `polygon`, `defs`, `linearGradient`, `radialGradient`, `stop`, `clipPath`, `mask`, `title`, `desc`; atributo fora da lista de geometria e apresentação (`d`, `x`, `y`, `x1` a `y2`, `cx`, `cy`, `r`, `rx`, `ry`, `width`, `height`, `viewBox`, `points`, `transform`, `fill`, `fill-rule`, `fill-opacity`, `clip-rule`, `clip-path`, `mask`, `stroke` e `stroke-*`, `opacity`, `offset`, `stop-color`, `stop-opacity`, `gradientUnits`, `gradientTransform`, `id`, `xmlns`, `version`); qualquer `on*`, `href` ou `xlink:href`, `style`, `class`, ou `url(` que não seja `url(#id)`.
  - O leitor é um varredor de marcação pequeno (abertura, fechamento e atributos entre aspas) que reprova o que não souber ler.

**Passos:**
- [ ] **Passo 1:** escolher a versão de cada família (a estável mais recente publicada há pelo menos duas semanas, regra da D-044) e copiar, de um clone feito fora da pasta do projeto, só os arquivos dos 25 tipos para `svg/<familia>/<tipo>.svg`, com a correspondência arquivo de origem → tipo em `ORIGEM.json` e o texto da licença em `LICENCAS/`. Onde a família não tem ícone próprio do tipo (por exemplo `leia-me`), não copiar nada: o catálogo usa a outra. React de `.jsx` azul-claro e de `.tsx` azul-escuro (D-017); se a família só tem um React, ele vai para `react` e `react-ts` fica com a outra família. Nenhum arquivo é editado à mão; SVG de origem que não passa na lista de permissão não entra, o tipo fica com a outra família e o caso vai para `ORIGEM.json` (campo `recusados`, com o motivo).
- [ ] **Passo 2:** `licencas-permitidas.mjs` com `PERMITIDAS` e `expressaoPermitida` tirados de `licencas.mjs`, que passa a importá-los (comportamento igual).
- [ ] **Passo 3:** `verificar-icones.mjs` com as regras do contrato; `build.mjs` o executa antes do primeiro build e para com erro se ele falhar, e copia `LICENCAS/` para o build. `package.json`: `"verificar-icones": "node scripts/verificar-icones.mjs"`.
- [ ] **Passo 4:** `tipos-de-arquivo.ts`, `catalogo.ts`, `IconeDoArquivo.tsx` e o CSS (`.icone-do-arquivo`: 16 × 16 px, `flex: none`, `display: block`; medida do `.ic` do mockup, D-122).
- [ ] **Passo 5:** revisão por leitura: nenhum SVG fora do `ORIGEM.json`; nada no catálogo monta endereço com texto vindo do disco (o nome só escolhe o tipo, de uma lista fechada); nenhum ícone sai como `data:`. `npm run lint` e `npm run tipos`. Commit `feat(icones): duas famílias copiadas, catálogo e verificação no build`.

**Critérios que cobre:** CA-09.4 (o build falha com SVG perigoso; ícone é arquivo local servido por `app://`, sem rede); CA-02.2 (ícones de pasta aberta e fechada). Prepara CA-02.6 e CA-09.1 a CA-09.3.

**Testes (dívida, D-143):**
- Unitário `tipos-de-arquivo.test.ts`: cada nome e extensão de R-02.7, um por tipo; `README.md` e `readme.MD` → `leia-me` (não `markdown`); `package.json` → `npm` (não `json`); `tsconfig.app.json` → `tsconfig`; `vite.config.mts` → `vite`; `.env.local` → `env`; `docker-compose.yml` → `docker`; `notas.xyz`, `.bashrc` e `Makefile` → `generico`; `App.JSX` → `react`.
- Unitário `catalogo.test.ts`: sem escolha, todo tipo dá endereço de Symbols, exceto os que só existem no Material; escolha `material` para um tipo que o Material não tem cai no Symbols; `familiasDe` bate com os arquivos.
- `testes/meta/verificar-icones.test.ts` (CA-09.4, primeira cláusula): numa cópia temporária dos ícones, cada injeção reprova com a mensagem certa: `<script>`, `onload=`, `<image href="https://...">`, `<use xlink:href="x.svg#a">`, `style="background:url(https://...)"`, `<foreignObject>`, DOCTYPE com entidade, hash alterado, SVG sem registro, licença `GPL-3.0`; a pasta original passa. E `npm run build` com o SVG de script injetado sai com código diferente de zero.
- E2e de rede (CA-09.4, segunda cláusula, com o filtro de CA-G.1): abrir uma pasta com um arquivo de cada tipo de R-02.7 e as pastas abertas dá zero requisição fora de `app://`; cada `<img>` da árvore tem `src` começando por `app://`.
- Artefato de uso diário: o build desempacotado contém `recursos/licencas-de-icones/` com as duas licenças.

### Tarefa 2: Leitura de pasta completa no principal

**Objetivo:** a leitura de pasta que a árvore completa precisa: links resolvidos com teto (D-147), `.git` e temporários do Mimic escondidos (R-02.1, D-154), a ordem da spec, o teto de 100.000 itens e a forma compacta da resposta (D-146), mais o contrato puro da árvore que as ondas seguintes consomem.

**Arquivos:**
- Criar: `src/compartilhado/arvore/contrato.ts`, `src/compartilhado/arvore/escondidos.ts`, `src/principal/arvore/listagem.ts`
- Modificar: `src/principal/arquivos/operacoes.ts` (só `listarNoProjeto` e `EntradaDeListagem`; ler e gravar não mudam)

**Contrato:**
- `src/compartilhado/arvore/contrato.ts` (só tipos e constantes, sem zod):
  - `type TipoDeItem = 'arquivo' | 'pasta' | 'outro'`; `type LinkDoItem = 'nao' | 'dentro' | 'fora' | 'quebrado' | 'nao-conferido'`.
  - `interface ListagemDaPasta { total: number; nomes: string[]; tipos: TipoDeItem[]; links: LinkDoItem[] }`: as três listas do mesmo tamanho, na ordem da árvore; `total` conta tudo o que seria mostrado (D-141 (2)).
  - `LIMITE_DA_PASTA = 100_000`; `LIMITE_DE_LINKS_RESOLVIDOS = 256`.
  - `type EstadoDaObservacao = 'iniciando' | 'ativa' | 'consulta' | 'falhou' | 'parada'`.
  - `type MudancaNaArvore = { tipo: 'pastas'; pastas: string[] } | { tipo: 'todas' } | { tipo: 'observacao'; estado: EstadoDaObservacao }`; `interface MudancaDoProjeto { projetoId: string; pastaId: string; mudanca: MudancaNaArvore }`; `LIMITE_DE_PASTAS_POR_MUDANCA = 256`.
  - `INTERVALO_DA_CONSULTA_MS = 5_000`; `LIMITE_DE_PASTAS_POR_CONSULTA = 32` (D-145).
  - `type FormaDoCaminho = 'absoluto' | 'relativo'`.
  - Relativo sempre com `\`, sem barra no começo nem no fim; a raiz é `''`.
- `src/compartilhado/arvore/escondidos.ts` (puro): `PADRAO_DO_TEMPORARIO = /^\.~mimic-[0-9a-f]{16}\.tmp$/i` (D-154); `nomeDoTemporario(aleatorio: string): string` (para a fatia 06); `escondidoNaArvore(nome: string): boolean` (`.git` sem diferenciar maiúsculas, pasta ou arquivo, ou o padrão do temporário); `caminhoEscondido(relativo: string): boolean` (algum componente escondido; o observador usa).
- `EntradaDeListagem` ganha `link: LinkDoItem`; os chamadores atuais ignoram o campo, e `ordenarECortar` de `canais/projetos.ts` continua compilando até a tarefa 11 o remover.
- `listarNoProjeto(raizReal, relativo, opcoes)`: a mesma confirmação de hoje antes e depois do `readdir`. Para cada entrada com `isSymbolicLink()`, até `LIMITE_DE_LINKS_RESOLVIDOS` por chamada, dentro do mesmo prazo do canal: `caminhoRealNativo` do link; sem alvo → `link: 'quebrado'`, `tipo: 'outro'`; com alvo, `estaDentro(chaveRaiz, caminhoExato(alvo))` → `'dentro'`, senão `'fora'`; o tipo vem do `stat` do alvo (só metadado; o `realpath` já toca o alvo para saber se está fora; o conteúdo de fora nunca é listado). Do 257º link em diante: `link: 'nao-conferido'`, `tipo: 'pasta'`. Entrada que não é link: `link: 'nao'`, tipo como hoje.
- `src/principal/arvore/listagem.ts` (puro, sem `fs`): `montarListagem(entradas: readonly EntradaDeListagem[], limite = LIMITE_DA_PASTA): ListagemDaPasta`: tira o que `escondidoNaArvore` esconde; pastas antes (inclui link de pasta, `fora` de pasta e `nao-conferido`), depois arquivos e outros; dentro de cada grupo, `Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' })` e, no empate, o colador padrão e por fim a comparação por unidade de código (ordem estável numa pasta com distinção de caixa); corta no limite; `total` antes do corte.

**Passos:**
- [ ] **Passo 1:** `contrato.ts` e `escondidos.ts`.
- [ ] **Passo 2:** `listarNoProjeto` com os links, sem mudar a confirmação de confinamento.
- [ ] **Passo 3:** `montarListagem`.
- [ ] **Passo 4:** revisão por leitura: nenhum caminho absoluto em `ListagemDaPasta`; a resolução de links conta dentro do prazo de 2 s; o teto vale por chamada. Ajustar `src/principal/canais/projetos.test.ts` só se a forma nova de `EntradaDeListagem` quebrar a compilação dele. `npm run lint` e `npm run tipos`. Commit `feat(arvore): leitura completa com links, escondidos e ordem natural`.

**Critérios que cobre:** CA-02.1 (ordem, pastas antes, `.git` fora como pasta e como arquivo), CA-C.3 (ordem natural, oculto e ignorado aparecem, `.git` de subpasta some), CA-02.4 (resposta única e compacta). Prepara CA-02.8 (fatia 06).

**Testes (dívida, D-143):**
- Unitário `escondidos.test.ts`: `.git` e `.GIT` escondidos; `.github`, `.gitignore` e `git` visíveis; `.~mimic-0123456789abcdef.tmp` escondido; `.~mimic-123.tmp` e `x.tmp` visíveis; `caminhoEscondido('a\\.git\\HEAD')` verdadeiro.
- Unitário `listagem.test.ts`: `arquivo2` antes de `arquivo10`; `Ábaco`, `abelha`, `éter`, `Zebra` nessa ordem; pasta `zz` antes do arquivo `aa`; link de pasta no grupo das pastas; 100.001 entradas → 100.000 nomes e `total` 100.001; as três listas do mesmo tamanho; `.git` fora do `total`.
- Integração `testes/integracao/arquivos/listar-links.test.ts` (pasta temporária): junção para dentro → `pasta`/`dentro`; junção para fora → `pasta`/`fora`, e listar a própria junção devolve `FORA_DO_PROJETO`; link simbólico de arquivo dentro → `arquivo`/`dentro` (pulado, com linha em `pulados.json`, se a máquina não deixar criar link simbólico); alvo apagado → `outro`/`quebrado`; 300 junções → 256 conferidas e 44 `nao-conferido`; `.git` como arquivo (worktree) não aparece.
- Integração `@tempo` (CA-02.4, parte do principal): pasta de 20.000 arquivos lida e montada em até 300 ms no percentil 95 de 5 execuções.

### Tarefa 3: Observador de disco no principal

**Objetivo:** o observador atrás de interface própria (D-052), com o substituto de teste, o agrupador de pastas sujas e o gerente que assina e desassina por projeto e guarda o estado da observação (D-144, D-145, D-153). Sem canal: a tarefa 5 liga ao contrato.

**Arquivos:**
- Criar: `src/principal/arquivos/observador.ts`, `src/principal/arvore/agrupador.ts`, `src/principal/arvore/caminho-do-evento.ts`, `src/principal/arvore/gerente-de-observacao.ts`

**Contrato:**
- `src/principal/arquivos/observador.ts`:
  - `interface EventoDeDisco { caminho: string; tipo: 'criado' | 'alterado' | 'removido' }`; `interface Assinatura { cancelar(): Promise<void> }`.
  - `interface Observador { assinar(raiz: string, aoEventos: (eventos: readonly EventoDeDisco[]) => void, aoErro: (erro: unknown) => void): Promise<Resultado<Assinatura>> }`.
  - `criarObservador(): Observador`: `@parcel/watcher` por `createRequire`; `subscribe(raiz, callback, { ignore: ['.git', '**/.git', '**/.git/**'] })` dentro de `comPrazo` de 2 s; assinatura que chega depois do prazo é cancelada na hora, e o resultado é `TEMPO_ESGOTADO`. Erro no callback vai para `aoErro`; erro de `cancelar` é engolido e registrado.
  - `observadorDoArtefato(): Observador`: `criarObservador()` ou, só dentro de `if (__MIMIC_TESTE__)`, o substituto pedido por `MIMIC_TESTE_OBSERVADOR`: `falha` (assinar devolve `INESPERADO`) ou `mudo` (assina e nunca emite). Valor desconhecido é ignorado.
- `src/principal/arvore/caminho-do-evento.ts` (puro, `node:path` sem `fs`): `pastaMaeRelativa(raiz: string, caminho: string): string | null`: prefixo comparado sem caixa e com separador exigido (como `estaDentro`); fora da raiz → `null`; a própria raiz → `null` (a mudança nela chega pelos filhos); senão o relativo da pasta-mãe, com `\` (`''` para a raiz).
- `src/principal/arvore/agrupador.ts` (puro, relógio injetável): `criarAgrupador({ janelaMs = 150, maximoMs = 300, limite = LIMITE_DE_PASTAS_POR_MUDANCA, emitir(m: MudancaNaArvore): void, relogio })` → `{ acrescentar(pastas: Iterable<string>): void; todas(): void; descartar(): void }`. A primeira pasta abre a janela; cada nova adia a emissão para `janelaMs` depois dela, sem passar de `maximoMs` desde a abertura; acima do limite, `todas`; `descartar` cancela o relógio.
- `src/principal/arvore/gerente-de-observacao.ts`:
  - `criarGerenteDeObservacao(deps: { servico: Pick<ServicoDeProjetos, 'visao' | 'aoMudar' | 'raizDe'>; observador: Observador; tipoDeUnidade: (chave: string) => Promise<TipoDeUnidade>; filtro?: (relativo: string) => boolean; relogio?: Relogio }): GerenteDeObservacao`.
  - `interface GerenteDeObservacao { iniciar(): void; estado(projetoId: string): EstadoDaObservacao; atualizar(projetoId: string): Promise<void>; aoMudar(ouvinte: (m: MudancaDoProjeto) => void): () => void; encerrar(): Promise<void> }`.
  - Regras: `iniciar` lê a visão e passa a ouvir `servico.aoMudar`. Projeto `disponivel` com raiz: raiz que começa por `\\` → `consulta`; senão, `tipoDeUnidade` `rede` → `consulta`; senão assina (`iniciando`, depois `ativa` ou `falhou`). Projeto que sai da visão ou deixa de estar disponível: cancela e fica `parada` (sai do mapa quando fecha). Cada mudança de estado emite `{ tipo: 'observacao', estado }`. Eventos: `pastaMaeRelativa` de cada caminho, depois `filtro` (a tarefa 5 passa `(r) => !caminhoEscondido(r)`), depois o agrupador do projeto. `aoErro`: `todas()` e reassina; o terceiro erro em 60 s → `falhou`, sem reassinar. `atualizar`: cancela o que houver, zera os erros, reassina (ou fica em `consulta`) e emite `todas`. `encerrar` cancela tudo (no `before-quit`).
  - Log: `arvore.observacao` com `{ estado, erros }` quando chega a `falhou`; nunca caminho nem nome.

**Passos:**
- [ ] **Passo 1:** `observador.ts`, com o carregamento por `createRequire` e o substituto; conferir que `@parcel/watcher` continua em `NATIVOS` de `scripts/empacotar.mjs` e externo no build do principal (como o node-pty), sem mudar esses arquivos.
- [ ] **Passo 2:** `caminho-do-evento.ts` e `agrupador.ts`.
- [ ] **Passo 3:** `gerente-de-observacao.ts`.
- [ ] **Passo 4:** revisão por leitura com foco em: nenhuma assinatura sobra depois de fechar o projeto ou de `encerrar`; assinatura tardia é cancelada; nenhuma espera de disco fora de `comPrazo`; projeto em `consulta` nunca chama `subscribe`. `npm run lint` e `npm run tipos`. Commit `feat(arvore): observador de disco por projeto, com agrupador e estado`.

**Critérios que cobre:** CA-02.3, CA-C.4 (renomear só a caixa), CA-02.10 (substituto que falha e estado `falhou`). Prepara CA-02.5 (fatia 06).

**Testes (dívida, D-143):**
- Unitário `caminho-do-evento.test.ts`: raiz `C:\p` e evento `C:\P\src\a.ts` → `src`; `C:\p\a.ts` → `''`; `C:\p-outro\a.ts` → `null`; `C:\p` → `null`.
- Unitário `agrupador.test.ts` (relógio falso): eventos a 0, 100 e 200 ms emitem uma vez aos 300 ms; um evento só emite aos 150 ms; 257 pastas → `todas`; pasta repetida sai uma vez; `descartar` impede a emissão.
- Unitário `gerente-de-observacao.test.ts` (observador, serviço e unidade falsos): disponível local → `iniciando` e `ativa`; UNC e `rede` → `consulta`, sem `assinar`; projeto que fica indisponível → `cancelar` chamado e `parada`; três erros em 60 s → `falhou`; dois erros e o terceiro aos 61 s → continua `ativa`; `atualizar` em `falhou` reassina e emite `todas`; assinatura que volta depois de 2 s é cancelada; `.git\index` alterado não emite (com o filtro da tarefa 5).
- Integração `@tempo` `testes/integracao/arvore/observador-real.test.ts` (pasta temporária, `@parcel/watcher` real): criar, apagar, renomear e renomear só a caixa de um arquivo numa subpasta → a pasta certa chega em até 1 s do fim da operação; criar 20.000 arquivos numa pasta → no máximo uma emissão a cada 300 ms, sem `todas`; depois de `encerrar` o processo de teste sai sem linha pendurada.
- Artefato de uso diário: o nome `MIMIC_TESTE_OBSERVADOR` não aparece no asar (como em `flags-de-teste.test.ts`).

### Tarefa 4: Peças de apoio — Explorer por item, área de transferência, menu por ponto e textos da fatia

**Objetivo:** o que as tarefas 5, 8 e 9 consomem e que mora em arquivos compartilhados: o `Sistema` passa a marcar um item no Explorer e a escrever na área de transferência (D-152); a conferência de item local; o `Menu` abre num ponto (espaço vazio da árvore); e todos os textos de interface da fatia entram em `textos.ts` (dona única do arquivo nesta fatia).

**Arquivos:**
- Criar: `src/principal/arquivos/conferir-item-local.ts`
- Modificar: `src/principal/sistema/sistema.ts`, `src/principal/sistema/sistema-de-teste.ts`, `src/interface/comum/Menu.tsx`, `src/interface/comum/menu.css`, `src/compartilhado/textos.ts`; fakes de `Sistema` em testes existentes, só se a compilação quebrar

**Contrato:**
- `conferirItemLocal(raizReal: string, relativo: string): Promise<Resultado<string>>`: raiz UNC ou `\\?\` recusada sem tocar o disco (`UNIDADE_INDISPONIVEL`); `validarRelativo`; `lstat` do item (não segue link) e `caminhoRealNativo` da pasta-mãe com `estaDentro` da raiz, tudo dentro de `comPrazo` de 2 s; devolve o caminho do item (o do próprio link, se for link) ou o código (`NAO_ENCONTRADO`, `ACESSO_NEGADO`, `FORA_DO_PROJETO`, `TEMPO_ESGOTADO`, `CAMINHO_LONGO`).
- `Sistema` ganha:
  - `selecionarNoExplorer(caminho: string): Promise<Resultado<void>>`: `shell.showItemInFolder(caminho)`, injetável em `criarSistema` como o `abrirNoShell`; caminho de rede recusado sem chamar o shell. Não monta linha de comando nem executa o item.
  - `copiarTexto(texto: string): Resultado<void>`: `clipboard.writeText`, injetável; vazio ou acima de 32.767 caracteres → `ENTRADA_INVALIDA`.
  - O substituto de teste registra `{ acao: 'selecionarNoExplorer' | 'copiarTexto', valor }` em `chamadas()` (a ponte de teste já expõe `chamadas`).
- `Menu` ganha `ponto?: { x: number; y: number }`: com ele, a posição fixa sai do ponto (limitada às bordas da janela com 8 px de folga, como a D-128), não da caixa da âncora; foco inicial, teclado, fechar e devolver o foco à `ancora` não mudam. Sem `ponto`, como hoje.
- `textos.ts` acrescenta:
  - `ARVORE_DESATUALIZADA = 'A árvore pode estar desatualizada'` e `ATUALIZAR = 'Atualizar'` (R-02.4, R-02.11);
  - `COPIAR_CAMINHO = 'Copiar caminho'`, `COPIAR_CAMINHO_RELATIVO = 'Copiar caminho relativo'` (R-02.11; `MOSTRAR_NO_EXPLORER` já existe);
  - `FORA_DO_PROJETO_NA_ARVORE = 'Fora do projeto'` (R-02.10);
  - `MENU_DO_ITEM = 'Ações do item'` e `MENU_DA_ARVORE = 'Ações da árvore'` (nome acessível dos dois menus; provisórios, decididos por Claude, como na D-130);
  - `MARCA_DE_LINK = 'link'` (a marca é visual; o texto vai para o leitor de tela);
  - `caractereInvisivel(codigo: string)`, que devolve "caractere " seguido do código (D-155; por exemplo "caractere U+202E").
  - Continuam: `PASTA_VAZIA`, `ACESSO_NEGADO_NA_ARVORE`, `semLeitura`, `maisItensNaArvore`, `REGIAO_ARVORE`.

**Passos:**
- [ ] **Passo 1:** `conferir-item-local.ts`.
- [ ] **Passo 2:** `Sistema.selecionarNoExplorer` e `copiarTexto`, com o substituto; ajustar os fakes de `Sistema` que deixarem de compilar.
- [ ] **Passo 3:** `Menu` com `ponto` (posição pelo CSSOM, `--menu-x` e `--menu-y`, como hoje).
- [ ] **Passo 4:** textos.
- [ ] **Passo 5:** revisão por leitura: `showItemInFolder` só recebe caminho conferido; a área de transferência só é escrita pelo principal; o menu da barra de projetos continua igual. `npm run lint` e `npm run tipos`. Commit `feat(sistema): item no Explorer, área de transferência, menu por ponto e textos da árvore`.

**Critérios que cobre:** CA-02.9 (escrita na área de transferência), CA-02.10 (texto do aviso e do botão), R-02.11 (Explorer por item, menu do espaço vazio).

**Testes (dívida, D-143):**
- Unitário `sistema.test.ts` (casos novos): `selecionarNoExplorer` com caminho UNC não chama o shell; `copiarTexto('')` e texto de 32.768 → `ENTRADA_INVALIDA`; `copiarTexto('a')` chama o escritor com `a`.
- Integração `testes/integracao/arquivos/conferir-item-local.test.ts`: arquivo → ok; pasta → ok; junção para fora como item → ok com o caminho do link; item dentro de junção para fora → `FORA_DO_PROJETO`; inexistente → `NAO_ENCONTRADO`; raiz `\\servidor\x` → recusada sem disco (espião).
- Unitário de interface `menu.test.ts` (casos novos): com `ponto` perto da borda direita, o menu fica dentro da janela com 8 px; Esc devolve o foco à âncora.
- `textos.test.ts` (caso novo): `caractereInvisivel('U+202E')` é "caractere U+202E".

**Junção da onda 1:** merge das quatro, `npm run lint` e `npm run tipos` sobre o todo. Nada de interface muda ainda na tela (o menu por ponto e os ícones existem sem uso).

### Onda 2

### Tarefa 5: Canais da árvore e ligação no principal

**Objetivo:** pôr no contrato os canais e o evento da árvore completa, com os manipuladores no principal sobre as peças da onda 1, e ligar o gerente de observação na partida e na saída. O canal antigo `arvore.listar` continua até a tarefa 11 (a árvore mínima ainda o usa).

**Arquivos:**
- Criar: `src/compartilhado/canais-arvore.ts`, `src/principal/canais/arvore.ts`
- Modificar: `src/compartilhado/canais.ts` (acrescenta `CANAIS_DA_ARVORE` e `EVENTOS_DA_ARVORE`), `src/principal/canais/instalar.ts`, `src/principal/index.ts`, `docs/produto/canais.md` (regerado por `npm run gerar-inventario`)

**Contrato** (`canais-arvore.ts`, esquemas estritos, `satisfies` os tipos de `compartilhado/arvore/contrato.ts`; `casos` e `naoSeAplica` como em `canais-projetos.ts`):
- `arvore.listarPasta { projetoId, pastaId, relativo: string (até 4.096) }` → `ListagemDaPasta`: `nomes` com cada nome de 1 a 1.024 caracteres, as três listas até `LIMITE_DA_PASTA` e de tamanhos iguais (`refine`), `total` inteiro ≥ 0. Casos: os seis.
- `arvore.atualizar { projetoId, pastaId }` → `null` (reassina e emite `todas`, D-153). Casos: sucesso, entrada inválida, campo desconhecido, projeto inexistente; `fora-do-projeto` e `recurso-inexistente` não se aplicam (não recebe caminho; o recurso é o projeto).
- `arvore.estadoDaObservacao { projetoId, pastaId }` → `{ estado: EstadoDaObservacao }`. Casos como `arvore.atualizar`.
- `arvore.copiarCaminho { projetoId, pastaId, relativo, forma: 'absoluto' | 'relativo' }` → `null`. Casos: os seis (`recurso-inexistente` aqui é relativo vazio, recusado: a raiz não tem menu de item).
- `arvore.mostrarNoExplorer { projetoId, pastaId, relativo }` → `null`. Casos: os seis.
- Evento `arvore.mudou` (`MudancaDoProjeto`): `pastas` até `LIMITE_DE_PASTAS_POR_MUDANCA`, cada uma até 4.096.
- `instalarIpcDaArvore(registro, deps: { servico: Pick<ServicoDeProjetos, 'raizDe' | 'visao' | 'marcarIndisponivel'>; gerente: GerenteDeObservacao; sistema: Pick<Sistema, 'selecionarNoExplorer' | 'copiarTexto'>; avisos: Pick<ListaDeAvisos, 'acrescentar'>; sonda: Pick<Sonda, 'verificar'>; listar?; prazoMs? })`.

**Passos:**
- [ ] **Passo 1:** `canais-arvore.ts` e a entrada em `canais.ts` (o preload gera `window.mimic.arvore.*` sozinho a partir da lista).
- [ ] **Passo 2:** `src/principal/canais/arvore.ts`, com as regras:
  - `listarPasta`: `validarRelativo` antes de tudo (D-125 (1)); `servico.raizDe` nulo → `NAO_ENCONTRADO`; `comPrazo(listar(raiz, relativo))`, com `listar` padrão `listarNoProjeto`; sucesso → `montarListagem`. `TEMPO_ESGOTADO` ou `NAO_ENCONTRADO` na raiz → `marcarIndisponivel` (como hoje). `TEMPO_ESGOTADO` em subpasta → devolve o erro e, sem esperar, pede `sonda.verificar(raiz)`; se a sonda der indisponível, `marcarIndisponivel(projetoId, código da sonda)` (D-148). Uma conferência por projeto por vez (a seguinte pega carona na que está correndo).
  - `atualizar`: projeto fora da visão → `NAO_ENCONTRADO`; `await gerente.atualizar(projetoId)`.
  - `estadoDaObservacao`: projeto fora da visão → `NAO_ENCONTRADO`; `gerente.estado(projetoId)`.
  - `copiarCaminho`: `validarRelativo`; relativo vazio → `ENTRADA_INVALIDA`; projeto fora da visão ou sem raiz → `NAO_ENCONTRADO`; o texto é `path.win32.join(projeto.caminho, relativo)` (o caminho de exibição, o mesmo da dica e do diálogo) ou o próprio relativo com `\` (pergunta 1); `sistema.copiarTexto`. Não toca o disco.
  - `mostrarNoExplorer`: raiz nula → `NAO_ENCONTRADO`; raiz de rede → aviso `pastaIndisponivel(projeto.caminho, motivoDe('UNIDADE_INDISPONIVEL'))` e `null` (D-125 (2)); `conferirItemLocal(raiz, relativo)` com falha → aviso de erro `semLeitura(<caminho de exibição do item>, motivoDe(código))` e devolve o erro (`TEMPO_ESGOTADO` segue a D-148: na raiz marca o projeto, em item de subpasta pede a sonda); sucesso → `sistema.selecionarNoExplorer`.
  - `gerente.aoMudar` → `registro.emissor(arvoreMudou).paraTodos`.
- [ ] **Passo 3:** `index.ts`: `observadorDoArtefato()`; `criarGerenteDeObservacao({ servico, observador, tipoDeUnidade, filtro: (r) => !caminhoEscondido(r) })` (o mesmo `tipoDeUnidade` do serviço, com o cache da D-110); `gerente.iniciar()` depois de `servico.iniciar()` resolver e do `did-finish-load` da primeira janela; `gerente.encerrar()` no `before-quit`, dentro do limite de saída que já existe (D-140, nota (a)); `instalarIpcDaArvore` em `instalar.ts` com a `Sonda` e a `ListaDeAvisos` de hoje.
- [ ] **Passo 4:** `npm run gerar-inventario` (atualiza `docs/produto/canais.md`). Revisão por leitura: nenhum canal devolve caminho absoluto (copiar e Explorer respondem `null`); todo relativo passa por `validarRelativo` antes de `raizDe`; a conferência da sonda nunca roda duas vezes ao mesmo tempo para o mesmo projeto; o gerente é encerrado na saída. `npm run lint`, `npm run tipos`. Commit `feat(canais): árvore completa, observação, copiar caminho e Explorer por item`.

**Critérios que cobre:** CA-02.3 (evento até a interface), CA-02.4 (resposta única), CA-02.9 (copiar caminho relativo), CA-02.10 (estado e "Atualizar" no principal), CA-C.4 (troca de caixa pelo evento; acesso negado volta como `ACESSO_NEGADO` por pasta).

**Testes (dívida, D-143):**
- `testes/integracao/canais/matriz.test.ts` (casos novos): os casos declarados de cada canal, com os títulos exatos; `arvore.listarPasta` com `..\\x` → `ENTRADA_INVALIDA` sem tocar o disco; com projeto fechado → `NAO_ENCONTRADO`; com uma junção para fora como relativo → `FORA_DO_PROJETO`; resposta com listas de tamanhos diferentes é recusada pelo esquema; `arvore.copiarCaminho` com relativo vazio → `ENTRADA_INVALIDA`. `inventario-canais.test.ts` passa com o inventário regerado.
- Unitário `src/principal/canais/arvore.test.ts` (serviço, gerente, sistema, sonda e listagem falsos): `TEMPO_ESGOTADO` em subpasta não marca indisponível quando a sonda devolve disponível, e marca quando devolve indisponível; na raiz marca direto; duas subpastas estourando juntas pedem uma conferência só; `copiarCaminho` absoluto de `src\a.ts` num projeto `C:\p` → `C:\p\src\a.ts`; relativo → `src\a.ts`; `mostrarNoExplorer` de projeto em rede → aviso e nenhuma chamada ao sistema.
- E2e `CA-02.9.spec.ts`: "Copiar caminho relativo" num arquivo de subpasta → o substituto do sistema registra `copiarTexto` com o relativo; "Copiar caminho" → o absoluto de exibição.
- E2e `CA-G.2` (cláusulas da fatia 03): pedidos forjados a `arvore.listarPasta`, `arvore.copiarCaminho` e `arvore.mostrarNoExplorer` com `..`, UNC, `\\?\`, nome reservado, fluxo alternativo e junção para fora são recusados sem rede.
- Artefato: depois de fechar o Mimic com projetos abertos, nenhuma linha do observador segura o processo (o processo sai dentro do limite de 5 s).

### Tarefa 6: Estado da árvore na interface

**Objetivo:** o armazém da árvore por projeto, só na sessão (D-149): pastas abertas, leituras, seleção, rolagem e estado da observação; a reação ao `arvore.mudou`; a consulta periódica em pasta de rede (D-145); e o achatamento em linhas que a tela desenha. Puro sobre uma porta, sem `window.mimic` (a ligação é da tarefa 8).

**Arquivos:**
- Criar: `src/interface/arvore/porta-da-arvore.ts`, `src/interface/arvore/estado-da-arvore.ts`, `src/interface/arvore/linhas.ts`

**Contrato:**
- `porta-da-arvore.ts`: `interface PortaDaArvore { listarPasta(e: { projetoId: string; pastaId: string; relativo: string }): Promise<Resultado<ListagemDaPasta>>; atualizar(e: { projetoId: string; pastaId: string }): Promise<Resultado<null>>; estadoDaObservacao(e: { projetoId: string; pastaId: string }): Promise<Resultado<{ estado: EstadoDaObservacao }>>; aoMudar(ouvinte: (m: MudancaDoProjeto) => void): () => void }` (a mesma forma dos canais da tarefa 5).
- `estado-da-arvore.ts`:
  - `type LeituraDaPasta = { tipo: 'lendo'; desde: number; anterior: ListagemDaPasta | null } | { tipo: 'lida'; listagem: ListagemDaPasta } | { tipo: 'erro'; codigo: CodigoErro }`.
  - `interface ArvoreDoProjeto { abertas: ReadonlySet<string>; leituras: ReadonlyMap<string, LeituraDaPasta>; selecionado: string | null; rolagem: number; observacao: EstadoDaObservacao }` (a raiz `''` está sempre em `abertas`).
  - `criarEstadoDaArvore(porta: PortaDaArvore, relogio?: { agora(): number; aCada(ms, f): () => void }): EstadoDaArvore`, com `retrato(projetoId): ArvoreDoProjeto`, `assinar(ouvinte): () => void` (para `useSyncExternalStore`; o retrato de um projeto só troca de identidade quando ele muda), `entrar(projeto: { id: string; pastaId: string })`, `sair()`, `alternar(projetoId, relativo)`, `abrir`, `fechar`, `selecionar(projetoId, relativo)`, `guardarRolagem(projetoId, px)`, `atualizar(projetoId)`, `esquecer(projetoId)`.
  - Regras: `entrar` marca o projeto como o ativo, lê a raiz e relista todas as pastas abertas dele (o conteúdo pode ter mudado enquanto ele estava fora; R-02.5 e CA-C.4) e pede `estadoDaObservacao`. Abrir uma pasta só lê quando ela é aberta (R-02.2) e toda vez que é aberta (o "Acesso negado" é reavaliado ao fechar e abrir, R-02.9). Uma leitura por pasta por vez: pedido durante uma leitura marca "de novo" e gera uma leitura a mais no fim; cada leitura leva geração e resposta velha é descartada. Durante a releitura, `anterior` continua na tela (sem piscar). Fechar descarta as leituras da pasta e das de baixo e mantém em `abertas` as subpastas abertas, que voltam abertas ao reabrir. `arvore.mudou`: só o projeto ativo relista; `pastas` → as que estão em `abertas`; `todas` → todas as abertas; `observacao` → guarda o estado (qualquer projeto). Pasta aberta que some da listagem da mãe: se há um nome igual sem caixa (renomeação só de caixa, CA-C.4), o caminho dela e o das de baixo são trocados em `abertas` e `selecionado`; senão saem. Leitura de subpasta com `NAO_ENCONTRADO` tira a pasta de `abertas` e relista a mãe. Com `observacao === 'consulta'` e o projeto ativo, a cada `INTERVALO_DA_CONSULTA_MS` relista até `LIMITE_DE_PASTAS_POR_CONSULTA` abertas, as mais rasas primeiro, uma por vez (D-145); `sair` e `esquecer` param o relógio. `atualizar` chama `porta.atualizar` e, com sucesso, relista todas (o `todas` do principal chega depois e cai na regra de "de novo").
- `linhas.ts`:
  - `interface Linha { chave: string; nome: string; nivel: number; tipo: TipoDeItem; link: LinkDoItem; expansivel: boolean; aberta: boolean; lendo: boolean; indicePai: number; posicao: number; irmaos: number; papel: 'item' | 'estado' | 'mais'; estado?: 'vazia' | 'negada' | 'fora' | 'erro'; codigo?: CodigoErro; resto?: number }`. `chave` é o relativo do item (`src\app`), único na árvore; linha de estado e de "mais" tem a chave da pasta com sufixo que não pode ser nome (`\u0000estado`, `\u0000mais`).
  - `achatar(arvore: ArvoreDoProjeto): Linha[]`: percorre a raiz e as abertas lidas, em ordem; pasta aberta com leitura `lendo` sem `anterior` → linha só da pasta, `lendo: true` (o indicador aparece na linha depois de 200 ms, na tarefa 8); `lida` vazia → linha `estado: 'vazia'`; erro `ACESSO_NEGADO` → `negada`; `FORA_DO_PROJETO` → `fora`; outro erro → `erro` com o código; `total` acima de `nomes.length` → linha `mais` com `resto`. `expansivel`: pasta, ou link `dentro`/`fora`/`nao-conferido` de pasta. A raiz não vira linha (o nome do projeto é o rótulo, como na árvore mínima); estado da raiz (vazia, negada, erro) é tratado pela tarefa 8 como hoje (D-132 (1)).
  - `achatar` é O(linhas visíveis na árvore aberta) e é chamado só quando o retrato muda, nunca na rolagem.

**Passos:**
- [ ] **Passo 1:** `porta-da-arvore.ts` e `linhas.ts`.
- [ ] **Passo 2:** `estado-da-arvore.ts` com as regras.
- [ ] **Passo 3:** revisão por leitura com foco em: leitura velha nunca sobrescreve nova; nenhuma leitura de projeto que não é o ativo, fora `entrar`; o relógio da consulta para ao sair do projeto e ao fechá-lo; fechar uma pasta com 100.000 itens libera a listagem. `npm run lint`, `npm run tipos`. Commit `feat(arvore): estado da árvore por projeto, mudanças do disco e linhas`.

**Critérios que cobre:** CA-02.2 (abrir e fechar), CA-02.3 (relista só o que mudou), CA-C.4 (pastas abertas ao trocar e voltar, renomear só a caixa, acesso negado reavaliado), CA-02.10 (atualizar corrige), R-02.2 (leitura só ao abrir).

**Testes (dívida, D-143):**
- Unitário `estado-da-arvore.test.ts` (porta falsa, relógio falso): abrir `src` lê `src` uma vez; fechar e abrir lê de novo; resposta da primeira leitura chegando depois da segunda é descartada; dois `arvore.mudou` para `src` durante uma leitura geram uma leitura a mais, não duas; `todas` relista só as abertas; mudança de projeto que não é o ativo não lê; `entrar` de volta relista as abertas e mantém `abertas`, `selecionado` e `rolagem` (CA-C.4, primeira cláusula); `Src` no lugar de `src` na listagem da raiz mantém a pasta aberta com o nome novo (CA-C.4, terceira cláusula); `NAO_ENCONTRADO` numa subpasta a tira de `abertas`; em `consulta`, 40 pastas abertas → 32 lidas por rodada, as mais rasas; `esquecer` para o relógio.
- Unitário `linhas.test.ts`: raiz com `a/` aberta e `b.ts` → linhas `a`, filhos de `a`, `b.ts` com níveis, `posicao` e `irmaos` certos; pasta aberta vazia → linha `vazia`; negada → `negada`; 100.001 itens → 100.000 linhas e uma `mais` com `resto` 1; pasta lendo sem anterior → só a linha dela com `lendo`.

### Tarefa 7: Nome visível, teclado da árvore e pedido de menu

**Objetivo:** as peças puras da linha que não dependem do armazém: o nome com o marcador visível de caractere invisível (R-02.12, D-155), a navegação por teclado de R-02.14 e o tipo do pedido de menu que a árvore (tarefa 8) e o menu (tarefa 9) compartilham.

**Arquivos:**
- Criar: `src/interface/arvore/nome-visivel.ts`, `src/interface/arvore/NomeDoItem.tsx`, `src/interface/arvore/nome-do-item.css`, `src/interface/arvore/teclado-da-arvore.ts`, `src/interface/arvore/pedido-de-menu.ts`

**Contrato:**
- `nome-visivel.ts`: `type ParteDoNome = { tipo: 'texto'; texto: string } | { tipo: 'marcador'; simbolo: string; codigo: string }`; `partesDoNome(nome: string): ParteDoNome[]`: C0 (U+0000 a U+001F) e DEL (U+007F) → símbolo de controle (U+2400 + código; DEL → U+2421); C1 (U+0080 a U+009F), todo `Bidi_Control`, U+200B a U+200D, U+2028, U+2029 e U+FEFF → símbolo `⟨U+XXXX⟩`; `codigo` sempre `U+XXXX` em maiúsculas; texto vizinho junto numa parte só.
- `NomeDoItem({ nome })`: cada parte de texto como texto; cada marcador como `<span className="nome-do-item__marcador" aria-hidden="true">{simbolo}</span>` seguido de um texto só para leitor de tela com `caractereInvisivel(codigo)`; a caixa do nome com `overflow: hidden`, `text-overflow: ellipsis`, `white-space: nowrap`, e `unicode-bidi: isolate` (o nome não vira a direção da linha). `nome-do-item.css`: marcador em `--fraco`; o texto só para leitor de tela usa a classe que já existir em `estilos.css` ou uma local com o mesmo recorte.
- `teclado-da-arvore.ts`:
  - `interface LinhaNavegavel { nivel: number; expansivel: boolean; aberta: boolean; indicePai: number }` (a `Linha` da tarefa 6 a satisfaz pela forma).
  - `type AcaoDoTeclado = { tipo: 'focar'; indice: number } | { tipo: 'abrir'; indice: number } | { tipo: 'fechar'; indice: number } | { tipo: 'ativar'; indice: number } | { tipo: 'menu'; indice: number }`.
  - `acaoDaTecla(tecla: { key: string; ctrl: boolean; alt: boolean; meta: boolean; shift: boolean }, linhas: readonly LinhaNavegavel[], atual: number, porPagina: number): AcaoDoTeclado | null`: com Ctrl, Alt ou Meta → `null` (a tecla segue para os atalhos da janela, D-121); `ArrowDown`/`ArrowUp` → vizinha; `ArrowRight` → pasta fechada abre, pasta aberta foca o primeiro filho, arquivo nada; `ArrowLeft` → pasta aberta fecha, senão foca o pai (nível 1 sem pai: nada); `Home`/`End` → pontas; `PageDown`/`PageUp` → `porPagina` linhas; `Enter` → pasta `abrir` ou `fechar` conforme o estado, arquivo `ativar` (D-151); `ContextMenu` ou Shift+`F10` → `menu`. O resto → `null`.
- `pedido-de-menu.ts`: `type PedidoDeMenu = { alvo: { tipo: 'item'; relativo: string; tipoDoItem: TipoDeItem; nome: string } | { tipo: 'vazio' }; ancora: HTMLElement; ponto?: { x: number; y: number } }`.

**Passos:**
- [ ] **Passo 1:** `nome-visivel.ts`, `NomeDoItem.tsx` e o CSS.
- [ ] **Passo 2:** `teclado-da-arvore.ts` e `pedido-de-menu.ts`.
- [ ] **Passo 3:** revisão por leitura: nenhum nome vira HTML; o marcador não muda o texto copiado (copiar caminho usa o relativo, não o desenho). `npm run lint`, `npm run tipos`. Commit `feat(arvore): nome com marcador visível, teclado e pedido de menu`.

**Critérios que cobre:** R-02.12 e R-02.14 (sem critério que feche aqui; CA-02.7 fecha na fatia 06 com este marcador). Dá a parte de teclado de CA-02.2 (abrir e fechar pela seta e por Enter).

**Testes (dívida, D-143):**
- Unitário `nome-visivel.test.ts`: `a\u202Eb` → texto `a`, marcador `⟨U+202E⟩` com código `U+202E`, texto `b`; `\u001B` → `␛`; `\u007F` → `␡`; `\u200Bx` → marcador e `x`; `<b>x</b>` → uma parte de texto igual; emoji composto inalterado.
- Unitário `teclado-da-arvore.test.ts`: cada tecla de R-02.14 nas linhas de exemplo (pasta fechada, pasta aberta com filhos, arquivo de nível 2); Ctrl+`ArrowDown` → `null`; AltGr (Ctrl+Alt) → `null`; `End` numa lista de 20.000 → 19.999; Shift+`F10` → `menu`.
- Componente (e2e na árvore, tarefa 8): o nome do projeto hostil com U+202E mostra o marcador e o leitor de tela lê "caractere U+202E" (prepara CA-02.7).

**Junção da onda 2:** merge das três, `npm run lint`, `npm run tipos` e `npm run gerar-inventario` de novo sobre o todo (deve sair igual ao da tarefa 5).

### Onda 3

### Tarefa 8: Árvore virtualizada no lugar da árvore mínima

**Objetivo:** a árvore completa na tela: lista virtualizada com `tree` acessível, ícones, recuo, indicador de leitura, estados por pasta, marca de link, dica com o nome inteiro quando cortado, faixa da observação com "Atualizar", rolagem e foco que não se movem com as mudanças do disco, a memória por projeto (D-149) e o pedido de menu. Substitui `ArvoreMinima`.

**Arquivos:**
- Criar: `src/interface/arvore/ArvoreDeArquivos.tsx`, `src/interface/arvore/LinhaDaArvore.tsx`, `src/interface/arvore/FaixaDaObservacao.tsx`, `src/interface/arvore/virtualizacao.ts`
- Modificar: `src/interface/arvore/fonte-da-arvore.ts` (passa a ligar a `PortaDaArvore` ao `window.mimic` e a criar o armazém único; a comporta de teste continua com o mesmo nome e efeito, agora sobre `listarPasta`), `src/interface/arvore/arvore.css` (reescrito), `src/interface/visoes/AreaPrincipal.tsx` (troca o componente e esquece o projeto fechado)
- Remover: `src/interface/arvore/ArvoreMinima.tsx`

**Contrato:**
- `fonte-da-arvore.ts`: `portaDoPrincipal(api: ApiMimic): PortaDaArvore` (com a comporta em `listarPasta`, só sob `__MIMIC_TESTE__`); `estadoDaArvore(): EstadoDaArvore` (uma instância por página, criada na primeira chamada); `comportaDaArvore` como hoje (a ponte de teste não muda).
- `virtualizacao.ts` (puro): `ALTURA_DA_LINHA = 24` (px: `--tamanho-interface` 12,5 × 1,5 mais 3 px em cima e embaixo, arredondado; o CSS fixa a mesma altura); `janela(rolagem: number, altura: number, total: number, folga = 10): { inicio: number; fim: number; antes: number; depois: number }`.
- `ArvoreDeArquivos({ projeto, lembrado, aoTerminarLeitura, menu })`, com `menu?: (pedido: PedidoDeMenu, fechar: () => void) => ReactNode` (montado na junção, tarefa 9). Mesmas propriedades de `ArvoreMinima` mais `menu`.
- `LinhaDaArvore`: `<li role="treeitem">` com `aria-level` (nível + 1), `aria-setsize`, `aria-posinset`, `aria-expanded` (só pasta), `aria-selected`, `aria-busy` (lendo há mais de 200 ms), `data-foco="item:<relativo>"` (D-131; o `item:<nome>` antigo do primeiro nível continua valendo, porque o relativo do primeiro nível é o nome), `data-nivel` (até 24); conteúdo: `IconeDoArquivo` (ou o indicador girando no lugar do ícone da pasta, linha da árvore de `tokens.md`), `NomeDoItem` e, para link, a marca `↗` em `--fraco` com `MARCA_DE_LINK` para o leitor de tela (desenho provisório, decidido por Claude). Linha de estado: `treeitem` com `aria-disabled="true"`, texto `--fraco` em itálico (linha "desabilitada" de `tokens.md`): `PASTA_VAZIA`, `ACESSO_NEGADO_NA_ARVORE`, `FORA_DO_PROJETO_NA_ARVORE`, `semLeitura(<caminho de exibição da pasta>, motivoDe(código))`, ou `maisItensNaArvore(resto)`.
- `FaixaDaObservacao({ projeto })`: só com `observacao === 'falhou'`; `role="status"`, texto `ARVORE_DESATUALIZADA` e botão `ATUALIZAR` que chama `estado.atualizar(projetoId)`; fundo `--faixa-aviso`, texto `--texto`, a exclamação de alerta (R-06.2).

**Passos:**
- [ ] **Passo 1:** `virtualizacao.ts` e a ligação em `fonte-da-arvore.ts`.
- [ ] **Passo 2:** `LinhaDaArvore` e `FaixaDaObservacao`.
- [ ] **Passo 3:** `ArvoreDeArquivos`:
  - lê o retrato do projeto por `useSyncExternalStore`; `entrar` ao montar e ao trocar de projeto, `sair` ao desmontar; `achatar` por `useMemo` sobre o retrato;
  - a lista é o `ul role="tree"` com rolagem própria; só as linhas de `janela(...)` são desenhadas, mais a linha com foco se estiver fora; o espaço de cima e de baixo vai por `padding` do `ul` pelo CSSOM (`--arvore-antes`, `--arvore-depois`), sem elementos vazios dentro do `tree`; rolagem guardada no armazém a cada quadro em que muda;
  - estados da raiz como hoje (D-132 (1) a (4)): carregando com o indicador depois de 200 ms, "Pasta vazia", "Acesso negado", erro de leitura com `semLeitura`, e o `pronto` (`aoTerminarLeitura`) quando a primeira leitura da raiz termina;
  - clique: seleciona e foca a linha; em pasta, também abre ou fecha. Duplo clique não faz nada a mais. Teclado por `acaoDaTecla` (tarefa 7), com `porPagina` = linhas visíveis; `ativar` em arquivo só seleciona (D-151);
  - botão direito numa linha → `PedidoDeMenu` de item com a linha como âncora; no espaço vazio da lista → de `vazio` com o ponto do clique e a lista como âncora; tecla de menu e Shift+F10 → de item na linha com foco (ponto ausente). O menu aberto é o que `menu(pedido, fechar)` devolve;
  - **rolagem e foco que não se movem (R-02.4):** antes de aplicar um retrato novo guarda a chave da primeira linha visível e o deslocamento dela; depois do desenho (`useLayoutEffect`) devolve a rolagem para a mesma chave no mesmo deslocamento, se ela ainda existe. O foco só muda se a linha com foco sumiu e o foco estava na árvore: vai à linha que ficou no mesmo índice, senão à anterior, senão ao rótulo do estado (D-135 (4));
  - dica do nome inteiro (R-02.9): um `Tooltip` só, com `fixa` e `lado="direita"`, ligado à linha sob o ponteiro ou com foco quando o nome está cortado (`scrollWidth > clientWidth`), com o nome como texto;
  - a `FaixaDaObservacao` acima da lista.
- [ ] **Passo 4:** `arvore.css` com a linha do mockup e de `tokens.md` (`.nd`: 24 px de altura, `gap` de 7 px, `padding` de 8 px mais 14 px por nível pelo `data-nivel`, ícone de 16 px; estados de repouso, sobre, foco, pressionado, selecionado e desabilitado como hoje); sem a seta `▸` (pergunta 3). `AreaPrincipal.tsx`: troca `ArvoreMinima` por `ArvoreDeArquivos` e, a cada visão publicada, chama `esquecer` para os projetos que saíram da barra. Apagar `ArvoreMinima.tsx`.
- [ ] **Passo 5:** revisão por leitura com foco em: nenhuma tarefa da interface percorre as 20.000 linhas a cada rolagem (só `janela`); a linha com foco nunca é desmontada; o `tree` não tem filho que não seja `treeitem`; nenhum estilo em linha; o foco não sai da árvore quando o disco muda e ela tem o foco, e não entra nela quando não tinha. `npm run lint`, `npm run tipos`. Commit `feat(arvore): árvore completa virtualizada no lugar da mínima`.

**Critérios que cobre:** CA-02.1 e CA-C.3 (na tela), CA-02.2 (inteiro), CA-02.3 (sem mover rolagem nem foco), CA-02.4 (virtualização), CA-02.10 (aviso com "Atualizar"), CA-C.4 (pastas abertas depois de trocar e voltar; "Acesso negado" na pasta; troca de caixa na tela).

**Testes (dívida, D-143):**
- Unitário `virtualizacao.test.ts`: rolagem 0, altura 240, total 20.000 → linhas 0 a 19 (com folga); rolagem no fim → últimas linhas; total 0 → janela vazia.
- E2e `CA-02.1.spec.ts`: projeto com `Beta`, `alfa`, `Ápice` (pastas) e `zeta.ts`, `Árvore.md`, `.git` (pasta) → raiz `alfa`, `Ápice`, `Beta`, `Árvore.md`, `zeta.ts`, sem `.git`; num worktree, o arquivo `.git` não aparece.
- E2e `CA-C.3.spec.ts`: `arquivo2` antes de `arquivo10`; `.oculto` (atributo oculto) e um arquivo do `.gitignore` aparecem; `sub\.git` não aparece.
- E2e `CA-02.2.spec.ts`: clicar numa pasta fechada mostra os filhos e o `img` dela troca para `pasta-aberta`; clicar de novo esconde e volta para `pasta`; o mesmo por Enter e pelas setas.
- E2e `CA-02.3.spec.ts` (`@tempo`): com `sub` aberta, a árvore rolada e o foco numa linha, criar, apagar e renomear um arquivo em `sub` por `cmd /c` (pelo apoio do terminal de teste): cada mudança aparece em até 2 s; `scrollTop` e o elemento com foco são os mesmos antes e depois.
- Desempenho `CA-02.4.spec.ts` (`@tempo`, gerador `grande` com 20.000 filhos diretos): primeira tela em até 1 s depois do clique na pasta; nenhuma tarefa longa acima de 100 ms (PerformanceObserver `longtask`) durante a abertura e a rolagem até o fim; 100 cliques em linhas com o percentil 95 da resposta (seleção desenhada) até 100 ms.
- E2e `CA-02.10.spec.ts` (com `MIMIC_TESTE_OBSERVADOR=falha`): a faixa "A árvore pode estar desatualizada" aparece com "Atualizar"; criar um arquivo por fora não aparece; "Atualizar" faz o arquivo aparecer (a relistagem de todas as pastas abertas corrige a árvore mesmo com o observador ainda falhando, e a faixa continua enquanto ele falhar).
- E2e `CA-C.4.spec.ts`: abrir `a` e `a\b`, trocar de projeto e voltar → as duas continuam abertas e a rolagem é a mesma; pasta com leitura negada (ACL de teste, restaurada no `finally`) mostra "Acesso negado" dentro dela, e depois de restaurar a ACL, fechar e abrir mostra o conteúdo; renomear `Arquivo.txt` para `arquivo.txt` por fora aparece em até 2 s (`@tempo`).
- Rastreador: estados novos da fatia (tarefa 10) em 800, 1280 e 1920 sem achado; `tree` sem violação do axe com 20.000 itens.
- Leitor de tela (roteiro manual registrado): "src, expandido, nível 1, 1 de 5"; linha de estado lida como desabilitada.

### Tarefa 9: Menu de contexto da árvore

**Objetivo:** o menu de R-02.11 sobre o `Menu` da interface (D-134): no item, "Copiar caminho", "Copiar caminho relativo", "Mostrar no Explorer" (e "Atualizar", se o Eduardo aceitar a pergunta 2); no espaço vazio, "Atualizar". As ações vão ao principal por uma porta própria, sem otimismo (como a D-134 (3)).

**Arquivos:**
- Criar: `src/interface/arvore/MenuDaArvore.tsx`, `src/interface/arvore/acoes-da-arvore.ts`, `src/interface/arvore/menu-da-arvore.css` (só se o menu precisar de algo além de `menu.css`)

**Contrato:**
- `acoes-da-arvore.ts`: `interface AcoesDaArvore { copiarCaminho(e: { projetoId; pastaId; relativo; forma: FormaDoCaminho }): Promise<Resultado<null>>; mostrarNoExplorer(e: { projetoId; pastaId; relativo }): Promise<Resultado<null>>; atualizar(e: { projetoId; pastaId }): Promise<Resultado<null>> }`; `acoesDoPrincipal(api: ApiMimic): AcoesDaArvore` (as funções fixas de `window.mimic.arvore`).
- `MenuDaArvore({ projeto, pedido, aoFechar, acoes = acoesDoPrincipal(window.mimic) }: { projeto: ProjetoNaBarra; pedido: PedidoDeMenu; aoFechar: () => void; acoes?: AcoesDaArvore })`: `Menu` com `rotulo` `MENU_DO_ITEM` ou `MENU_DA_ARVORE`, `ancora` do pedido e `ponto` quando houver; itens `COPIAR_CAMINHO`, `COPIAR_CAMINHO_RELATIVO`, `MOSTRAR_NO_EXPLORER` (e `ATUALIZAR` por último, pela pergunta 2) no item; só `ATUALIZAR` no vazio. Escolher chama a ação e fecha; o foco volta à âncora (comportamento do `Menu`). Erro da ação: o aviso vem do principal pela lista de avisos (tarefa 5); canal que rejeita (falha de IPC) não deixa a tela em estado nenhum novo e é registrado no console de desenvolvimento só no artefato de teste.
- Montagem (na junção da onda 3, pelo controlador): em `AreaPrincipal.tsx`, `<ArvoreDeArquivos ... menu={(pedido, fechar) => <MenuDaArvore projeto={ativo} pedido={pedido} aoFechar={fechar} />} />`.

**Passos:**
- [ ] **Passo 1:** `acoes-da-arvore.ts`.
- [ ] **Passo 2:** `MenuDaArvore.tsx`.
- [ ] **Passo 3:** revisão por leitura: nenhuma ação manda caminho absoluto; o menu não abre ação nenhuma sozinho; o menu do espaço vazio só tem "Atualizar". `npm run lint`, `npm run tipos`. Commit `feat(arvore): menu de contexto com copiar caminho, Explorer e atualizar`.

**Critérios que cobre:** CA-02.9 (inteiro, com a tarefa 5), CA-02.10 ("Atualizar" também no menu da árvore, R-02.4), R-02.11.

**Testes (dívida, D-143):**
- Unitário `menu-da-arvore.test.ts` (ações falsas): pedido de item mostra os três itens na ordem de R-02.11; pedido vazio mostra só "Atualizar"; "Copiar caminho relativo" chama `copiarCaminho` com `forma: 'relativo'` e o relativo do item.
- E2e `CA-02.9.spec.ts` (o mesmo da tarefa 5, pela interface): botão direito num arquivo de `src`, "Copiar caminho relativo" → o substituto registra o relativo; pela tecla de menu e por Shift+F10, o mesmo.
- E2e `menu-da-arvore.spec.ts`: botão direito no espaço vazio abre o menu no ponto, com "Atualizar"; Esc fecha e devolve o foco; "Mostrar no Explorer" num arquivo → o substituto registra `selecionarNoExplorer` com o caminho do arquivo; num arquivo apagado depois de listado → aviso "Não foi possível ler <caminho>: arquivo não encontrado".

### Tarefa 10: Registro da dívida de testes da fatia 03

**Objetivo:** deixar a dívida da D-143 escrita onde o checkpoint de testes vai procurá-la: as cláusulas no manifesto, os estados novos da fatia e a lista em `CHECKPOINTS.md`. Só documentos e manifestos; nenhum teste é escrito nem rodado.

**Arquivos:**
- Modificar: `testes/criterios.json`, `testes/estados-esperados.json`, `docs/produto/CHECKPOINTS.md` (seção "Dívida de testes")

**Contrato:**
- `criterios.json`: para CA-02.1, CA-02.2, CA-02.3, CA-02.4, CA-02.9, CA-02.10, CA-C.3, CA-C.4 e CA-09.4, cada cláusula com `fatia: 3`, o `tipo`, o `arquivo` e o `titulo` exatos que as seções "Testes (dívida, D-143)" das tarefas 1 a 9 definem, e `parcial: "D-143: teste em dívida"`. `fechaNaFatia` continua 3 (índice). A fatia 3 não entra em `planos/estado.json`.
- `estados-esperados.json`, com fatia 3: `arvore-pasta-aberta`, `arvore-pasta-lendo`, `arvore-pasta-vazia`, `arvore-acesso-negado`, `arvore-fora-do-projeto`, `arvore-mais-itens`, `arvore-desatualizada`, `arvore-menu-item`, `arvore-menu-vazio`, `arvore-nome-cortado`. As montagens (`testes/apoio/montagens/arvore.ts`) ficam na dívida.
- `CHECKPOINTS.md`: subseção "Dívida do C4 (D-143)" com a lista das seções de teste das tarefas 1 a 9 (um item por arquivo de teste, com o critério), mais: verificação completa e de entrega sobre o C4; rastreador dos estados novos; teste do teste da fatia (a lista do passo 4 da tarefa 11); conferir executando o que a auditoria por leitura não pôde ver (ícones nas três larguras e em 150 %, rolagem da pasta de 20.000, faixa da observação, o Explorer marcando o item).

**Passos:**
- [ ] **Passo 1:** `criterios.json` e `estados-esperados.json` (JSON válido; a cobertura não reprova porque a fatia 3 não está fechada; se `montador.test.ts` ou outro teste unitário existente reprovar por estado sem montagem de fatia não fechada, é defeito do teste existente: registrar na dívida, não contornar).
- [ ] **Passo 2:** `CHECKPOINTS.md`.
- [ ] **Passo 3:** revisão por leitura: cada título do manifesto bate com o da seção de testes da tarefa; nenhum critério da fatia ficou sem cláusula. Commit `docs(fatia-03): dívida de testes no manifesto e nos checkpoints`.

**Critérios que cobre:** nenhum diretamente; mantém a regra do índice ("um critério só conta como entregue quando todas as cláusulas estão verdes") verdadeira para a fatia.

**Testes (dívida, D-143):** nenhum próprio; o checkpoint de testes começa por esta lista.

**Junção da onda 3:** merge das três; montar o `MenuDaArvore` na `ArvoreDeArquivos` (contrato da tarefa 9); `npm run lint` e `npm run tipos` sobre o todo.

### Tarefa 11: Fechamento da fatia 03 (sozinha, sobre tudo junto)

**Objetivo:** tirar o que a árvore mínima deixou, auditar a fatia por leitura e atualizar os documentos, deixando o C4 em "Desenvolvido, falta testar" (D-143).

**Arquivos:**
- Modificar: `src/compartilhado/canais-projetos.ts` (tira `arvore.listar`), `src/principal/canais/projetos.ts` (tira o manipulador, `ordenarECortar` e a dependência `listar`), `src/compartilhado/projetos/visao.ts` (tira `LIMITE_DA_ARVORE_MINIMA`), testes existentes que usavam `arvore.listar` ou `ordenarECortar` (ajuste ao contrato novo, sem casos novos), `docs/produto/canais.md` (regerado), `docs/produto/decisoes.md`, `docs/produto/tokens.md`, `docs/produto/ESTADO.md`, `docs/produto/CHECKPOINTS.md` (situação), `docs/produto/MAPA.md` (checkpoint atual), `CHANGELOG.md`
- Criar: `docs/produto/auditorias/<data>-fatia-03-leitura.md`

**Passos:**
- [ ] **Passo 1:** remover o canal antigo e o que só ele usava; `npm run gerar-inventario`; conferir por busca que nada mais referencia `arvore.listar`, `ArvoreMinima`, `listarPrimeiroNivel` nem `LIMITE_DA_ARVORE_MINIMA` (o e2e `arvore-minima.spec.ts` passa para a dívida: reescrever sobre a árvore completa). `npm run lint`, `npm run tipos`. Commit `refactor(arvore): tira a árvore mínima e o canal antigo`.
- [ ] **Passo 2:** auditoria de entrega por leitura, em paralelo, com `produto-arquiteto` (fronteiras, desenho da observação, D-144 a D-156), `produto-seguranca` (D-050, D-051, RG-2: canais novos, `showItemInFolder`, área de transferência, links, SVGs e a verificação do build) e `produto-front` em modo leitura (estados de `tokens.md`, ARIA do `tree` virtualizado, foco, teclado, textos), cada um com o diff da fatia; evidência em `auditorias/<data>-fatia-03-leitura.md` com os achados, o que cada um não pôde ver sem executar, e as correções. Achado bloqueante ou importante é corrigido antes de seguir (um commit por correção).
- [ ] **Passo 3:** conferir os pontos de extensão da D-055 que a fatia toca (endereçamento por projeto e pasta nos canais novos; o observador por pasta de projeto servindo às abas na fatia 07; o catálogo de ícones com a escolha por tipo da fatia 07) e anotar na evidência.
- [ ] **Passo 4:** escrever na evidência o teste do teste que o checkpoint de testes vai fazer (cada quebra deve dar vermelho): `montarListagem` sem tirar `.git`; colador sem `numeric`; agrupador sem teto (`todas` nunca); gerente que não desassina ao fechar; observação `falhou` sem faixa; relistagem que zera a rolagem; `validarRelativo` fora de `arvore.copiarCaminho`; `verificar-icones` aceitando `<script>`; catálogo sem o fallback de família; `TEMPO_ESGOTADO` de subpasta marcando o projeto sem a sonda.
- [ ] **Passo 5:** documentos: D-144 a D-156 em `decisoes.md` (com as respostas do Eduardo às perguntas, ou registradas como pendentes); a emenda da D-125 (1) pela D-148 e da D-113 (2) pela D-146 como notas nelas; em `tokens.md`, a linha da árvore com ícone de 16 px, recuo de 14 px por nível, altura de 24 px, marca de link, marcador de caractere invisível, linha de estado e a faixa da árvore (o teste `tokens-md.test.ts` existente deve continuar passando); `ESTADO.md`; `CHECKPOINTS.md` com o C4 "Desenvolvido, falta testar" e a lista para o Eduardo do C4; `MAPA.md` com o próximo checkpoint; `CHANGELOG.md` com a entrada `alpha` dizendo que não houve verificação completa (D-142). Commit `docs(fatia-03): auditoria por leitura e fechamento do C4 sem testes`.
- [ ] **Passo 6:** nada de push (D-143 (a)).

**Critérios que cobre:** todos os da fatia, como "desenvolvidos, falta testar".

**Testes (dívida, D-143):** a verificação completa (`npm run verificar`), a de entrega (`verificar:entrega`, com os `@tempo` e o grupo `entrada-real`), o rastreador sobre `estadosDaFatia(3)` em 800 × 500, 1280 × 800 e 1920 × 1080 com capturas em 800 e 1280, a comparação com a tela "Editor com o painel de contexto" do mockup (árvore com ícones e recuo), o teste do teste do passo 4 e o manifesto sem cláusula pendente com `MIMIC_FATIA_FECHANDO=3`.

---

## Foco de revisão

1. Pasta de rede ou unidade que cai com pastas abertas na árvore: o principal e a interface continuam respondendo; nenhuma assinatura nativa em rede; subpasta lenta não derruba o projeto sem a sonda (D-145, D-148). Tarefas 3, 5 e 6.
2. Rajada no disco (`npm install`, `git checkout` grande) com pastas abertas: uma emissão por janela, no máximo uma leitura por pasta por vez, sem tarefa longa na interface; a árvore fica certa no fim. Tarefas 3, 6 e 8.
3. Pasta de 20.000 itens: nenhum percurso das linhas na rolagem, linha com foco nunca desmontada, `tree` acessível com `aria-setsize` e `aria-posinset`. Tarefas 2, 6 e 8.
4. Links e junções: para fora nunca listado nem observado; ciclo não trava (só se abre por clique, um nível por vez); `pnpm` com milhares de junções dentro do prazo. Tarefas 2 e 8.
5. Nome hostil (HTML, inversão de direção, emoji, `#`, `%`, `&`, colchetes, aspas): só texto, com marcador visível; copiar caminho copia o nome real. Tarefas 5, 7 e 9.
6. SVG de ícone: nada além de geometria passa pela verificação; nenhum endereço externo; licenças no build. Tarefa 1.
