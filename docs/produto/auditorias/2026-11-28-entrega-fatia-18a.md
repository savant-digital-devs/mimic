# Entrega da fatia 18a (Workspaces, F-17, parte 1) — verificação de 2026-11-28

Branch `fatia/18-workspaces-e-notificacoes`, plano `planos/18a-workspaces.md` com o escopo cortado pela D-313 (parte 1). Código da fatia de `3ff1f1e` (base da tarefa 1) a `d958668` (onda final de correções), mais as correções desta verificação (`009601c`, `62fb241`, `bf58fdc`, `6257649`) e o commit desta auditoria. Modo rápido (D-312): a suíte completa e os ponta a ponta só rodam agora. Máquina do Eduardo com a cópia de uso diário FECHADA (desde 18:24), por isso as checagens de `%APPDATA%\Mimic` (CA-G.10) e da pasta pessoal real (CA-17.34) valem. A cópia instalada não foi aberta.

## O que foi entregue

F-17 parte 1: coluna de workspaces com o ícone do Mimic, a divisória, os módulos e o pé; seletor de projetos com indicadores e menu; barra de título "Mimic Labs"; "Abrir pasta…" com a classificação da pasta no principal ("Adicionar a", "Novo workspace" com a procura de repositórios e o manifesto do Kaiser, raiz de workspace aberto); diálogo "Novo workspace" (nome, ícone, cor, tema, perfil pré-selecionado pela maioria, marcar e desmarcar, Cancelar); configurações do workspace (nome, ícone, cor, tema, perfil, "Mover para…", "Adicionar pasta…", fechar projeto); fechar workspace com uma confirmação; workspace vazio e tela inicial; formato 5 de `projetos.json` com a migração dos formatos 1 a 4 para "Geral" e o aviso único; perfis do `perfis.conf` lidos e validados, a conta do `gh` de cada terminal, do painel de PR, das sessões do Kaiser e da atualização pela pasta do perfil (falha fechada); tema e cor do workspace na janela e nos controles nativos.

| Critério | Testes que passaram nesta verificação |
|---|---|
| CA-17.1 | `procura.test.ts`, `CA-17.1-dialogo.spec.ts` |
| CA-17.2 | `procura.test.ts`, `manifesto-do-kaiser.test.ts`, `procura-real.test.ts` |
| CA-17.3 | `procura.test.ts`, `procura-real.test.ts` (@tempo) |
| CA-17.6 | `CA-17.6.test.ts`, `ambiente.test.ts`, `CA-17.6-painel.test.ts` |
| CA-17.7 | `CA-17.6.test.ts`, `CA-17.6-painel.test.ts` |
| CA-17.8 | `CA-17.8-coluna.spec.ts`, `CA-17.8-atalhos.spec.ts`, `CA-17.8-janela-baixa.spec.ts`; `entrada-real/altgr.spec.ts` não rodou (só no `verificar:entrega`) |
| CA-17.9 | `CA-17.9-seletor.spec.ts`, `CA-17.9-atalho.spec.ts`, `CA-17.9-menu.spec.ts` |
| CA-17.10 | `CA-17.10.spec.ts` |
| CA-17.11 | `CA-17.11.spec.ts` |
| CA-17.12 | `CA-17.12-coluna.spec.ts` (a cláusula da aba é da tarefa 16, cortada) |
| CA-17.13 | `CA-17.13.test.ts`, `servico-criar-fechar.test.ts`, `conta-do-perfil.test.ts`, `CA-17.13-primeira-abertura.spec.ts` |
| CA-17.14 | `servico-criar-fechar.test.ts`, `CA-17.14.spec.ts` |
| CA-17.17 | `CA-17.17.spec.ts`, `coordenador.test.ts` (a cláusula "Abrir pasta… na mesma raiz devolve…" é da parte 2) |
| CA-17.18 | `CA-17.18-vazio.spec.ts`, `CA-17.18-tela-inicial.spec.ts` |
| CA-17.19 | `servico-criar-fechar.test.ts`, `CA-17.19-dialogo.spec.ts` |
| CA-17.20 | `perfis.test.ts` (o "sem o arquivo, só Nenhum e o texto de apoio" na tela ficou sem e2e: o `CA-17.20-sem-arquivo.spec.ts` era da tarefa 15 cortada) |
| CA-17.21 | `carga-de-projetos.test.ts` |
| CA-17.22 | `CA-17.22.spec.ts`, `CA-17.22-rodape.spec.ts`, `novo-workspace.test.ts` |
| CA-17.23 | `testes/desempenho/CA-17.23.spec.ts` (abaixo) |
| CA-17.24 | `gh-da-atualizacao.test.ts` |
| CA-17.25 | `CA-17.25.spec.ts`, `CA-17.25-sem-workspace.spec.ts`, `loja.test.ts` (a raiz de workspace aberto só ativa o workspace; "só os novos" é da parte 2) |
| CA-17.26 | `CA-17.26.spec.ts` |
| CA-17.27 | `CA-17.6.test.ts`, `ambiente.test.ts` |
| CA-17.29 | `CA-17.29-foco.spec.ts` (o limite de 50 guardados é da parte 2) |
| CA-17.30 | `src/compartilhado/barra-de-titulo.test.ts`, `src/principal/janela/barra-de-titulo.test.ts` |
| CA-17.31 | `servico-criar-fechar.test.ts` |
| CA-17.32 | `procura.test.ts`, `manifesto-do-kaiser.test.ts`, `CA-17.32-aviso.spec.ts` |
| CA-17.34 | `verificar-pasta-pessoal.test.ts` e a etapa "pasta pessoal real intacta" do `verificar` (15 itens, sem diferença) |

Conferido nos relatórios desta verificação (`saida/relatorios/`): das 72 cláusulas de CA-17.x em `testes/criterios.json`, 71 passaram; a que falta é a `entrada-real` de CA-17.8.

## Prova de carga CA-17.23

`testes/desempenho/CA-17.23.spec.ts` (escrito pela tarefa 19 e commitado aqui): 6 workspaces com temas alternados, 25 projetos, 3 terminais em cada um de 5 projetos (15 terminais), 20 trocas pela coluna entre temas diferentes, medidas na página do clique até o `data-tema` de destino mais dois quadros; meta de CA-05.8 (p95 até 200 ms) e nenhum processo da árvore do Mimic sobrando ao fechar.

| Execução | p50 | p95 | máx. | processos | resultado |
|---|---|---|---|---|---|
| sozinha, depois de `npm run build`, máquina ociosa | 121,5 ms | 166,9 ms | 181,3 ms | 72 | passa |
| etapa de desempenho refeita sozinha (final) | 107,7 ms | 139,0 ms | 161,6 ms | 71 | passa |

As duas falhas anteriores no preparo (raiz do projeto ativo com TEMPO_ESGOTADO na partida com 25 pastas, `task-19-carga-report.md`) não se repetiram com a máquina livre: eram da carga da máquina, não um achado de R-17.21. Uma execução intermediária (p95 243,8 ms) não vale: rodou ao mesmo tempo que um build e e2e de diagnóstico desta verificação.

## O que rodou

| Execução | Etapas | Resultado |
|---|---|---|
| `npm run verificar` (1ª) | até o meta | parou no meta: `cerca-de-ipc` e `verificar-icones` estouraram o prazo de 5 s; sozinhos, 101/101 |
| Mesma lista de etapas, sem parar na falha (2ª; script temporário fora do repositório, igual ao `verificar.mjs` mas seguindo depois de uma etapa reprovada e sem gravar `verificado.json`) | todas | lint, tipos, licenças passam; unitário 1861/1861; meta 412/412; build e empacotar passam; integração 588/590; ponta a ponta 207/231; pasta pessoal real intacta. As etapas 11 a 13 foram contaminadas por diagnóstico em paralelo e não contam |
| Correções `009601c`, `62fb241` | | CA-01.3, CA-01.10 e CA-G.9 passam; `testes/e2e/workspaces` 27/27 |
| 3ª, limpa, sem nada em paralelo | 1 a 10 | lint, tipos, licenças passam; unitário 1862/1862; meta 411/412 (`verificar-icones`, prazo de 5 s); build e empacotar passam; integração 587/590; ponta a ponta 210/231. Parou por falta de memória na etapa de desempenho (encerrada pelo Claude Code) |
| Desempenho sozinho (uma vez) | 11 | 5/6: CA-01.5, CA-02.4 ×3 e CA-17.23 passam; `carga-terminais` falha (abaixo) |
| `carga-terminais.spec.ts` sozinho (uma vez) | | mesma falha |
| Artefato de uso diário sozinho | 12 | 68/69 (CA-G.11, ícone da janela) → correção `bf58fdc` → 69/69 |
| Testes pulados e cobertura dos critérios com os relatórios | 13, 14 | passam (cobertura 22/22) |
| Correção `6257649` (divisória da coluna) | | rastreador da fundação sem os achados de separador; `testes/e2e/workspaces` 27/27; unitário de `src/interface` 598/598 |

Nenhum `electron.exe` de teste sobrou depois das execuções (`tasklist`).

## Falhas causadas por esta fatia e corrigidas aqui

- `009601c` fix(principal): "Abrir pasta…" na pasta que é a raiz de um workspace e também a pasta de um projeto. O "Novo workspace" de pasta única grava a pasta como raiz (onda final, ruling da linha 111 do ledger); reabrir a pasta caía em `raiz-aberta` e só ativava o workspace. Com o projeto aberto, o ativo continuava outro (CA-01.3, R-01.3); com o projeto fechado, ele não voltava com nome e cor (CA-01.10, R-01.8). Agora a raiz que é a própria pasta de um projeto gravado classifica como a pasta do projeto; a raiz que não é pasta de projeto continua ativando o workspace (CA-17.25). Teste novo em `servico-criar-fechar.test.ts` (vermelho antes). D-315, item 11.
- `62fb241` fix(testes): CA-G.9 "arquivo truncado": a recuperação grava a cópia íntegra e a escolha do ativo da partida grava uns 250 ms depois; o teste lia antes da segunda gravação. Mesma igualdade exata, com `expect.poll`.
- `bf58fdc` fix(testes): CA-G.11: o ajudante `scripts/apoio/icone-da-janela.mjs` procurava a janela pelo título "Mimic"; a barra passou a "Mimic Labs" (R-17.3, `fdb4187`), que o teste do atalho já esperava.
- `6257649` fix(interface): a divisória da coluna de workspaces era um `div` com `role="separator"` explícito, sem nome nem foco; o rastreador a acusava como divisória arrastável sem efeito em 800, 1280 e 1920 px. Vira `<hr>` (separador estático).

## Falhas conhecidas, de fatias anteriores ou do ambiente (não corrigidas)

Na 3ª execução, as 21 falhas de ponta a ponta restantes:
- Árvore: `CA-02.3` ×2 (`scrollTop` 990,4 em vez de 990: fração pela escala da tela); `CA-02.9` ×2 e `menu-da-arvore` (CA-02.10): o item "Perguntar ao Kaiser…" no menu (D-266) e o clique num arquivo que leva o foco ao editor (fatia 06).
- Casca: `largura-800` ×8 (`clientWidth` 802 e 876 em vez de 800 e 875, escala da tela); `regioes` ×3 (anel de foco de 2 px lido como 1,6 px na escala desta tela).
- Fundação: `rastreador` — o botão "Arquivos" sem efeito (D-251/D-279). Os achados de separador eram desta fatia e foram corrigidos (`6257649`).
- Pesquisa: `pesquisa-global` "clique na barra do centro do título" (D-286; o centro do título saiu na D-294).
- Projetos: `abrir-pela-tela-inicial` e `CA-01.6` (caminho da pasta fora da barra de status desde a fatia 07); `menu-do-projeto` "Tab preso" (a ordem de Tab passa pelos rádios de "Task na branch", F-15/F-16).

Integração: `canais/matriz.test.ts` ×2 (listas fixas do teste: `linguagem.estado` sem os servidores novos; `window.mimic` sem os eventos de `clickup`, `contexto`, `kaiser` e `linguagem`; `pastas.progresso`, desta fatia, já está na lista); `arvore/observador-real.test.ts` @tempo (intervalo de 222 ms contra 300 ms; também na auditoria da fatia 20).

Meta: `verificar-icones` e `cerca-de-ipc` estouram o prazo de 5 s quando o meta roda junto (7 a 15 s); sozinhos passam (ambiente, como na fatia 20).

Desempenho, novo nesta lista: `carga-terminais.spec.ts` mede 19 trocas em vez de 20, nas duas execuções (os tempos passam: p95 49 a 54 ms). A primeira troca pede o terminal que já está visível depois de criar os 15 em paralelo, e a área de terminais só marca a troca quando o terminal muda. O teste e a área de terminais não foram tocados por esta fatia (o diff de `src/interface/terminal` é só `teclas-do-mimic.ts`); a etapa de desempenho não rodava desde antes da fatia 20 (D-312). Fica para quem retomar a prova de carga dos terminais: não foi afrouxado.

## O que não foi coberto e por quê

Cortado pela D-313 (parte 2):
- Tarefa 9: gravação de `user.name` e `user.email` nos repositórios, identidade efetiva e "Remover o que o Mimic gravou" (CA-17.4, CA-17.5, CA-17.16, CA-17.33 sem cláusula).
- Workspaces fechados guardados, limite de 50 e reabrir pela raiz devolvendo nome, ícone, cor, tema e perfil (partes das tarefas 6 e 14; cláusulas de CA-17.17 e CA-17.29; CA-17.25 "só os novos").
- A confirmação de R-17.11 ao trocar o perfil ("Gravar") e "Perfil <nome> não encontrado" (CA-17.15 e parte de CA-17.28).
- Identidade e conta na barra de status além do item já existente (resto da tarefa 15; CA-17.28).
- Tarefa 16 (marca "perfil anterior" na aba do terminal; CA-17.12 aba, CA-17.15).
- Tarefa 18 (`npm run publicar`).

Não rodou nesta verificação: `npm run verificar:entrega` (entrada real do sistema, incluindo `altgr.spec.ts` de CA-17.8; as 5 repetições dos grupos `terminal`, `observador`, `tempo`; os `@tempo` do Vitest 5 vezes); `saida/verificado.json` não foi gravado (a verificação não ficou toda verde). Os passos 5 (capturas em 360 e 1280 px), 6 (teste do teste) e 7 (auditoria independente pelos agentes produto-*) de `verificacao-entrega.md` não foram feitos: a tarefa proíbe subagentes e o modo rápido (D-312) deixa a validação de uso ao Eduardo.

## Decisões do controlador durante a execução (ledger `.superpowers/sdd/18a-workspaces/progress.md`)

- D-313: executar só as tarefas 1–8, 10–14, da 15 só tema e cor, da 17 só as regressões da parte 1; puladas 9, resto da 15, 16, 18 e as partes de guardados e reabrir pela raiz de 6 e 14.
- D-312: modo rápido (gancho de pré-commit desligado, testes focados por tarefa, suíte completa no fim, revisores em sonnet).
- Tarefa 1 já parcialmente feita (D-294 em `8a33bc3`; manifesto e `USERPROFILE` temporário do plano 20); os cenários `5-workspaces`, `formato-4-com-tema` e `formato-5-hostil` passaram para a tarefa 4.
- `ServicoDePerfis` ligado no `index.ts` na tarefa 3 (a atualização precisa das pastas dos perfis).
- Campos de `workspacesGuardados` no esquema, sem comportamento.
- "Geral" sintético materializado na primeira gravação que o usa; projeto novo vai ao workspace ativo.
- Mover o projeto ativo leva a pessoa junto (o destino vira o workspace ativo).
- Tarefa 6 sem raiz guardada, sem guardar ao fechar, sem limite de 50; `criarWorkspace` consome a interface mínima de resultados da procura.
- Entrada absoluta do manifesto dentro da raiz vira relativa (D-315, item 1); texto `AVISO_DO_MANIFESTO_INVALIDO` aceito (D-315, item 3).
- Tarefa 8: "contaDoProjeto abre com workspace não achado" corrigido junto com o Important (mesmo fail-open).
- `pulados.json` não alterado: os e2e que dependiam da interface nova ficaram vermelhos até as tarefas 11–13 e 17.
- Nomes supostos pela tarefa 10 ("Adicionar", "Criar", "Novo workspace…", "Nome", `data-cor`, `data-estado`, `aria-selected`, "+") seguidos pelas tarefas 11–13.
- Correção da tarefa 10 feita pelo implementador da 11, em commit separado.
- "Novo workspace…" no menu do "+" na tarefa 13; dica de nome repetido com a pasta-raiz ou a pasta do primeiro projeto.
- Canal `perfis.listar` aceito (D-315, item 2).
- Pré-seleção do perfil só com mais da metade (D-315, item 4); "Cancelar" no rodapé (item 5); erro de `workspaces.criar` visível.
- CA-17.25 "raiz de workspace aberto → só os novos" para a parte 2 (hoje a raiz só ativa o workspace); `abrirCaminho` de projeto de workspace fechado vai para Geral (D-315, item 6).
- Tarefa 14 I-1 (perfil removido salvo pelo select velho) rebaixado a Minor: a conta cai em `gh` vazio (falha fechada) e a confirmação de R-17.11 foi cortada.
- Tarefa 17: R-10.5-escritas pulado (guarda a escrita de R-17.11, cortada); CA-G.1-workspaces mantido, com a cláusula na fatia 17.
- Minor 7 da revisão final ("Adicionar pasta…" com vários repositórios abre "Novo workspace") para a parte 2.
- "Novo workspace" de pasta única já aberta em outro workspace ativa o projeto e não cria nada; pasta ausente ou recusada não grava nada; `pastaRaiz` = pasta escolhida (D-315, item 7).
- Texto "Não foi possível ativar o workspace: <motivo>" aceito (D-315, item 3).
- N-1 a N-4 da re-revisão final parados para a parte 2 (N-4: o único chamador de `Kaiser.enviar` sempre passa a conta).

Decisões de comportamento e texto registradas em `decisoes.md`, D-315 (itens 1 a 11). A spec (R-17.8 e CA-17.2) foi ajustada para o item 1.

## Minors adiados (do ledger, para a parte 2 ou a revisão de uso)

Tarefa 2: pasta do usuário em junção/subst recusa todo `ghdir`; `realpath` a cada `pastaDaConta`. Tarefa 6: `removerDaLista` grava duas vezes; `escolhaId` sem expiração; aviso repete em `somenteMemoria`. Tarefa 7: os 15 de `task-7-review.md` e `task-7-rereview.md` (orçamento único de 3 s, `parouNoTeto`, concorrência do manifesto, teste do teto da fila, caixa e nomes curtos). Tarefa 8: `perfilAnterior` só pelo nome; teste de CA-17.7 depende do registro acumulado. Tarefa 10: nomes de teste "Mimic" antigos; "Abrir projeto" fora do meta. Tarefa 11: e2e de CA-17.8 não confere o `src` do ícone; duas asserções vazias; `focadoId` não limpa no blur; "Mais módulos" sem estado do módulo ativo. Tarefa 12: ESPAÇO depois de 700 ms de digitação; resultado de `moverPara`/`fechar` descartado em `SeletorDeProjetos.tsx`; "workspace" antigo em `agentes-dados.ts`. Tarefa 13: nome inválido não vazio silencioso; sem nova tentativa depois de cancelar a procura; e2e do retorno do foco ao "+". Tarefa 14: os da linha 90 do ledger. Tarefa 15: `temas.css` não vigiado para literais fora de `--var`/`color-mix`; `setTitleBarOverlay` sem deduplicação. Tarefa 17: foco reservado armado 2 s; monitor de conexões amostral. O título do teste de CA-G.11 ainda diz "Mimic" (o teste confere "Mimic Labs"); trocar o título pede mexer no manifesto junto.
