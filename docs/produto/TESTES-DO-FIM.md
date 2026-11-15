# Testes do fim (D-158)

Do C5 em diante os checkpoints são desenvolvidos sem testes novos. Este arquivo junta, por checkpoint, o que os testes mínimos do fim precisam cobrir e o que se sabe que pode ter quebrado nos testes existentes. Cada checkpoint novo acrescenta a sua seção.

## Pendências gerais

- Rastreador de telas das fatias 02 e 03 e comparação com o mockup: código sem commit em `.claude/worktrees/agent-a1c7a55c23301b79f`; o primeiro estado ("arvore-pasta-aberta") falhou sem a causa investigada. Roda uma vez só.
- Estados de `testes/estados-esperados.json` das fatias 03, 05 e 06 sem montagem registrada.
- `testes/criterios.json` sem entradas dos critérios das fatias 04 em diante.
- Teto de memória da D-101: medir de novo (rolagem do terminal passou a 10 mil linhas, fonte JetBrains Mono, CodeMirror no bundle).
- Casos novos de `testes/integracao/canais/matriz.test.ts` (git, terminais, área de transferência, links, editor, configurações) foram escritos e nunca rodados.

## C5 — Branch na barra de status (fatia 04)

- Unitários: `compartilhado/git/estado.ts` (os 10 tipos, textos e dica), esquema do estado, `resolverGit`, executor (argumentos fixos, lista fechada, ambiente, 3 s, teto de saída), leitor com executor substituto, `sinais-do-git.ts`, gerente (uma leitura por vez, 200 ms, resposta antiga descartada, consulta de 5 s, encerrar), opção `ignorar` do observador, armazém da interface.
- Com git real: os 11 repositórios de CA-10.1, dono duvidoso, corrompido, git que não responde (CA-C.14), PATH sem git.
- Ponta a ponta: CA-10.1 a CA-10.5, CA-C.14, nada antes da primeira leitura, dica com mouse e foco, `aria-live`, nome de branch com `<b>` como texto, saída do aplicativo sem assinatura sobrando.
- Pode ter quebrado: testes que contam as regiões do F6 (a barra de status virou parada).

## C6 — Terminal completo (fatia 05)

- Unitários: `compartilhado/terminais/aba.ts`, `compartilhado/links.ts`, `interface/terminal/colagem.ts`, `teclas-do-mimic.ts` (lista inteira de R-05.14), `links-na-saida.ts`, `estado-dos-terminais.ts`, `principal/terminais/aba.ts`, `pastas.ts`, `principal/canais/sistema.ts`, `ipc.ts`.
- Integração do supervisor: abrir com falha, fechar, reiniciar, numeração, queda.
- Ponta a ponta: CA-05.1 a CA-05.5, CA-05.7, CA-05.9, CA-05.11 a CA-05.14, CA-05.16, CA-01.7, CA-C.10 a CA-C.13, CA-D.2; criar pelos três caminhos, fechar pelos quatro com o diálogo, Ctrl+PageUp e PageDown, título na aba, link `file:` bloqueado, diálogo de colagem, queda do processo de terminais, F6 pelas abas, troca de projeto mantendo saída.
- Teste do teste: quebrar a limpeza da colagem, o bloqueio de esquema e a captura de teclas.
- Pode ter quebrado: `tela-cheia.spec.ts`, `carga-terminais.spec.ts`, `casca/regioes.spec.ts`, `casca/visoes.spec.ts` (Ctrl+'), `projetos/CA-01.4.spec.ts`, `apoio/arvore-na-interface.ts` (terminal abre na pasta do projeto), `apoio/cenario-terminais.ts`, artefato de uso diário (marcas e canais novos).
- A conferir pelo Eduardo: tecla do Ctrl+' (`Quote` contra a tecla à esquerda do 1), Shift+Enter em LF no Claude Code, textos da D-166.

## C7 — Editor, abas, salvar e localizar (fatia 06)

- Unitários do principal: `fins-de-linha.ts` (dividir, recompor, resumo, alinhar em arquivo misto), `decodificar.ts` (cada passo da ordem de R-03.5 e os limites exatos), serviço do editor (fila, prazo, lista de abertos).
- Gravação: CA-03.3, CA-03.7, CA-03.8, CA-03.9 (falha em cada ponto, sem temporário), CA-03.12, CA-03.13, CA-03.14, CA-03.15, CA-03.20, CA-02.7, CA-02.8, CA-02.12.
- Ponta a ponta da tela: console sem violação de `style-src` ao abrir arquivo (D-176); CA-03.1, CA-03.2, CA-03.4, CA-03.10, CA-03.16 a CA-03.19; CA-04.1 a CA-04.5, "e" não acha "é", "999+", F3, Alt+C; barra de status (coluna com tabulação e emoji, fim de linha, BOM, linguagem, "Somente leitura", ordem de saída ao estreitar, branch em 12 caracteres); abrir pela árvore, junção para dentro numa aba só, visão Terminal vira Editor; F6 pelas abas do editor; Ctrl+S, Ctrl+W e Ctrl+F chegando ao programa com o foco no terminal; AltGr; axe nas telas novas.
- Pode ter quebrado: quase todos os e2e da árvore que clicam em arquivo e esperam foco ou seleção nela (`CA-C.4`, `CA-02.3`, `primeiro-nivel`, `menu-da-arvore`, `acessibilidade`, `links`, `CA-02.9`, `CA-02.10`, `CA-C.3`, `gerais/CA-G.2-arvore`, `desempenho/CA-02.4`), os da barra de status (o caminho da pasta saiu) e `casca/largura-800`, `casca/regioes`, `casca/visoes`.
- Riscos conhecidos até as próximas fatias: fechar projeto com aba suja descarta o texto sem perguntar (R-14, fatia 08); em conflito de disco não há saída pela tela (fatia 07); salvar não preserva os atributos "oculto" e "sistema" nem permissões explícitas (decisão do Eduardo); limpeza de temporários órfãos não feita; `@codemirror/search` instalado e sem uso; bundle da interface foi de 1.315 kB para 2.541 kB.
