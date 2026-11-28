# Mimic v1 — índice dos planos

Versão 3 do índice (D-097): a pedido do Eduardo, a v1 é entregue em partes, das fatias mais simples para as maiores, com a inteligência de linguagem por último. Nada foi cortado do escopo.

Spec: `docs/produto/spec.md` (v3.4, aprovada em D-093). Execução: `superpowers:subagent-driven-development` com `superpowers:test-driven-development`.

O plano 01 está escrito em detalhe e em execução. Cada plano seguinte é detalhado quando a fatia anterior fechar. Este índice fixa a fatia em que cada critério de aceite **fecha**.

## Como um critério é dado como entregue

- `testes/criterios.json` (criado no plano 01) lista, por critério, as cláusulas; por cláusula, o arquivo e o título exato do teste, o tipo e a fatia que a fecha.
- Uma cláusula pode ser testada numa fatia anterior à que fecha o critério; o critério só conta como entregue quando todas as cláusulas estão verdes.
- `testes/meta/cobertura-criterios.test.ts` lê a spec, o manifesto e os relatórios dos testes e falha se: faltar um ID da spec; uma cláusula de fatia já fechada não tiver teste, ou o teste não tiver rodado, tiver sido pulado ou não tiver asserção; uma cláusula manual não tiver registro datado em `auditorias/` nem lacuna declarada. As fatias fechadas ficam em `planos/estado.json`.
- Teste pulado só com linha em `testes/pulados.json`, com motivo.

## Partes

- **Parte 1 — Mimic utilizável no dia a dia** (fatias 01 a 10): projetos, árvore, branch, terminal, editor com salvamento seguro, abrir pelo nome, preview de Markdown, janela completa. Ao fim dela o Eduardo passa a usar o Mimic, com a cópia de uso diário instalada.
- **Parte 2 — Painel de task e PR** (fatia 11).
- **Parte 3 — Inteligência de linguagem** (fatias 12 a 16): prova, TypeScript e JavaScript, navegação e correções, demais linguagens, confiança com ESLint e Tailwind.
- **Fechamento da v1** (fatia 17).
- **Depois da v1 — Workspaces, notificações e continuar** (fatias 18 a 20, D-310), na mesma release.

Cada parte termina com a auditoria de entrega do que existe e uma cópia de uso diário atualizada.

## Ordem das fatias e onde cada critério fecha

- 01 Fundação e provas técnicas (`01-fundacao.md`). Fecham: CA-G.5, CA-G.6, CA-G.7, CA-G.10, CA-G.11, CA-G.12, CA-06.4, CA-06.14, CA-C.16. Nascem aqui e fecham depois: CA-G.2, CA-G.9, CA-G.13, CA-G.1.
- 02 Casca da janela e projetos (`03-casca-e-projetos.md`, detalhado antes do fechamento da fatia 01 pela D-103; começa pelas tarefas 12, 14 parte A e 15 do plano 01, D-111): barra de título, seletor de visão, Dividir, regiões e foco, barra de projetos, abrir, trocar, fechar e configurar projeto. Fecham: CA-01.1, CA-01.3 a CA-01.6, CA-01.9, CA-01.10, CA-01.12, CA-07.1 a CA-07.5, CA-G.9, CA-06.8.
- 03 Árvore e ícones (F-02). Fecham: CA-02.1 a CA-02.4, CA-02.9, CA-02.10, CA-C.3, CA-C.4, CA-09.4.
- 04 Branch na barra de status (F-10). Fecham: CA-10.1 a CA-10.5, CA-C.14.
- 05 Terminal (F-05). Fecham: CA-05.1 a CA-05.5, CA-05.7, CA-05.9, CA-05.11 a CA-05.14, CA-05.16, CA-01.7, CA-C.10 a CA-C.13, CA-D.2.
- 06 Editor, abas, salvar e localizar (F-03 sem alteração externa, F-04), começando por duas provas curtas e descartáveis: fim de linha por linha (tarefa 3 de `02-prova-inteligencia.md`) e ligação do editor a um servidor de CSS e de HTML (D-099). Fecham: CA-03.1 a CA-03.4, CA-03.8 a CA-03.10, CA-03.12 a CA-03.20, CA-04.1 a CA-04.5, CA-C.1, CA-C.5, CA-C.8, CA-C.9, CA-02.5 a CA-02.8, CA-02.11, CA-02.12, CA-01.2, CA-01.11, CA-05.10, CA-05.15.
- 07 Alteração externa, conflito, salvamento automático e configurações do Mimic (R-03.8, R-03.9, F-08, F-09). Fecham: CA-03.5, CA-03.6, CA-03.7, CA-03.11, CA-08.1 a CA-08.8, CA-C.6, CA-C.7, CA-09.1 a CA-09.3.
- 08 Recuperação e fechamento (F-13, F-14). Fecham: CA-13.1 a CA-13.4, CA-14.1 a CA-14.5, CA-C.2, CA-C.15, CA-01.8, CA-05.6.
- 09 Abrir pelo nome e preview de Markdown (F-12, F-11). Fecham: CA-12.1 a CA-12.3, CA-11.1 a CA-11.5.
- 10 Janela completa e primeira entrega de uso diário: o que atravessa as fatias anteriores, desempenho com 5 projetos e a instalação da cópia de uso diário. Fecham: CA-06.1, CA-06.2, CA-06.3, CA-06.6, CA-06.9, CA-06.10, CA-06.12, CA-D.1, CA-D.3, CA-05.8, CA-G.4, CA-05.17.
- 11 Painel de contexto (F-16). Fecham: CA-16.1 a CA-16.20, CA-D.18 a CA-D.24, CA-06.11, CA-06.13, CA-D.4.
- 12 Prova da inteligência de linguagem (`02-prova-inteligencia.md`, sem a tarefa do fim de linha). Sem critérios da spec; decide a D-083 e a D-085. Resultado negativo volta ao Eduardo.
- 13 Inteligência: primeiro CSS, HTML e JSON (D-099); depois TypeScript e JavaScript, lista de problemas e modo restrito como padrão, com os canários do TypeScript. Fecham: CA-15.1, CA-15.2, CA-15.8, CA-15.9, CA-15.10, CA-15.19 a CA-15.22, CA-15.24, CA-D.7, CA-D.8, CA-D.11, CA-D.16.
- 14 Inteligência: navegação, renomear, correções e formatar. Fecham: CA-15.3, CA-15.4, CA-15.5, CA-15.12, CA-15.13, CA-15.15 a CA-15.18, CA-15.25, CA-15.26, CA-D.9, CA-D.10, CA-D.12, CA-D.13, CA-D.14, CA-D.17.
- 15 Inteligência: YAML, Python e PowerShell (cláusulas de CA-15.6 que não exigem confiança; fecha na 16).
- 16 Inteligência: confiança na pasta, ESLint e Tailwind. Fecham: CA-15.6, CA-15.7, CA-15.11, CA-15.14, CA-15.23, CA-D.5, CA-D.6, CA-D.15.
- 17 Fechamento da v1. Fecham: CA-G.1, CA-G.2, CA-G.3, CA-G.8, CA-G.13, CA-06.5, CA-06.7; roteiros manuais e de longa duração; auditoria final.
- 18 Workspaces (F-17, `18a-workspaces.md`; numeração da D-310). Fecham: CA-17.1 a CA-17.34.
- 19 Notificações (F-18; numeração da D-310). Fecham: CA-18.1 a CA-18.23. Plano `19-notificacoes.md`, simples pela D-313; adiados: CA-18.1, CA-18.2, CA-18.11, CA-18.13, CA-18.14, CA-18.21 e as partes de toast, BEL/OSC e silenciar.
- 20 Continuar (F-19, `20-continuar.md`; feita antes da 18 e da 19, D-309). Fecham: CA-19.1 a CA-19.13.

Enquanto a parte 3 não chega, o editor da parte 1 funciona com realce de sintaxe e sem inteligência de linguagem; a barra de status não mostra estado de servidor nem contagem de problemas, e os atalhos de F-15 não fazem nada.

## Onde nascem as peças de teste

- Plano 01 (o substituto do seletor de pasta, do Explorer e do abrir link, os geradores, o montador, o manifesto e o rastreador vêm das tarefas 12, 14 e 15, executadas no início do plano da fatia 02, D-103; a parte B da 14 antes da fatia 03, D-111): `abrirMimic` com filtro de rede e pasta de dados temporária; arnês de Electron; ponte de teste (só no artefato de teste); substituto do seletor de pasta, do Explorer e do abrir link; geradores de projetos, de dados do Mimic e de repositórios git; programas de terminal; montador de cenário; rastreador de telas; manifesto de critérios; monitor de rede por processo.
- Fatia 11: substitutos do ClickUp e do `gh`, com respostas reais gravadas e anonimizadas.
- Fatia 12: servidor de linguagem substituto (lento, mudo, que cai, hostil); projetos de teste com `node_modules` montados sem rede.

## Fechamento de cada fatia

1. `npm run verificar:entrega` verde, sem repetição automática em falha.
2. Rastreador sobre todos os estados registrados pela fatia, em 800, 1280 e 1920 de largura; capturas em 800 e 1280.
3. Matriz de formulários da fatia e lista dos itens da verificação que não se aplicam, com o motivo.
4. Teste do teste: quebrar de propósito cada fluxo crítico que a fatia toca e registrar o vermelho.
5. Auditoria de entrega pelos agentes, com evidência em `auditorias/AAAA-MM-DD-<fatia>-<n>.md`.
6. Conferência contra os pontos de extensão da D-055.

## Regras que valem para todos os planos

- Versões exatas, só binários pré-compilados, nada compilado na máquina (D-044). Smart App Control ligado.
- Nenhum teste toca a pasta de dados de uso diário (CA-G.10).
- Teste com entrada real do sistema (mouse e teclado por `SendInput`) fica no grupo `entrada-real` (projeto próprio do Playwright), fora da etapa ponta a ponta, rodado só no `verificar:entrega` com a máquina ociosa; antes de cada entrada o apoio confere que a janela do Mimic está em primeiro plano e sob o ponto, senão aborta sem clicar.
- Commits locais por tarefa, `tipo(escopo): descrição` em pt-BR, sem linha de coautoria. Push só com confirmação do Eduardo (D-010).
- Texto de interface em pt-BR; `<motivo>` só da lista fechada da spec.
- Resultado negativo em prova técnica para o trabalho e volta ao Eduardo, com as alternativas. Critério de prova e teto de memória não mudam depois de medidos sem decisão dele.
