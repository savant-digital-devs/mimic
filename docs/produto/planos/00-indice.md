# Mimic v1 — índice dos planos

Versão 2 do índice, depois da auditoria dos planos (`auditorias/2026-11-11-planos-1.md`, D-094).

Spec: `docs/produto/spec.md` (v3.4, aprovada em D-093). Execução: `superpowers:subagent-driven-development` com `superpowers:test-driven-development` (regra da skill construir-produto).

Os planos 01 e 02 estão escritos em detalhe. Os planos 03 a 16 são detalhados quando a fatia anterior fechar, porque dependem do resultado das provas do 01 e do 02. Este índice fixa a fatia em que cada critério de aceite **fecha**.

## Como um critério é dado como entregue

- `testes/criterios.json` (criado no plano 01) lista, por critério, as cláusulas; por cláusula, o arquivo e o título exato do teste, o tipo (unitário, integração, ponta a ponta, artefato de uso diário, longo, manual) e a fatia que a fecha.
- Uma cláusula pode ser testada numa fatia anterior à que fecha o critério; o critério só conta como entregue quando todas as cláusulas estão verdes.
- `testes/meta/cobertura-criterios.test.ts` lê a spec, o manifesto e os relatórios do Vitest e do Playwright e falha se: faltar um ID da spec; uma cláusula de fatia já fechada não tiver teste, ou o teste não tiver rodado, tiver sido pulado ou não tiver asserção; uma cláusula manual não tiver registro datado em `auditorias/` nem lacuna declarada. As fatias fechadas ficam em `planos/estado.json`.
- Teste pulado só com linha em `testes/pulados.json`, com motivo.

## Ordem das fatias e onde cada critério fecha

- 01 Fundação e provas técnicas (`01-fundacao.md`). Fecham: CA-G.5, CA-G.6, CA-G.7, CA-G.10, CA-G.11, CA-G.12, CA-06.4, CA-06.14, CA-C.16. Nascem aqui e fecham depois: CA-G.2, CA-G.9, CA-G.13, CA-G.1 (filtro e monitor de rede).
- 02 Prova da inteligência de linguagem e do editor (`02-prova-inteligencia.md`). Sem critérios da spec; decide a D-083 e a D-085 e prova o fim de linha por linha. Resultado negativo volta ao Eduardo.
- 03 Casca da janela e projetos: barra de título, seletor de visão, Dividir, regiões e foco, barra de projetos, abrir, trocar, fechar e configurar projeto. Fecham: CA-01.1, CA-01.3 a CA-01.6, CA-01.9, CA-01.10, CA-01.12, CA-07.1 a CA-07.5, CA-G.9, CA-06.8.
- 04 Terminal (F-05). Fecham: CA-05.1 a CA-05.5, CA-05.7, CA-05.9, CA-05.11 a CA-05.14, CA-05.16, CA-01.7, CA-C.10 a CA-C.13, CA-D.2.
- 05 Árvore e ícones (F-02). Fecham: CA-02.1 a CA-02.4, CA-02.9, CA-02.10, CA-C.3, CA-C.4, CA-09.4.
- 06 Editor, abas, salvar e localizar (F-03 sem alteração externa, F-04). Fecham: CA-03.1 a CA-03.4, CA-03.8 a CA-03.10, CA-03.12 a CA-03.20, CA-04.1 a CA-04.5, CA-C.1, CA-C.5, CA-C.8, CA-C.9, CA-02.5 a CA-02.8, CA-02.11, CA-02.12, CA-01.2, CA-01.11, CA-05.10, CA-05.15.
- 07 Alteração externa, conflito, salvamento automático e configurações do Mimic (R-03.8, R-03.9, F-08, F-09). Fecham: CA-03.5, CA-03.6, CA-03.7, CA-03.11, CA-08.1 a CA-08.8, CA-C.6, CA-C.7, CA-09.1 a CA-09.3.
- 08 Recuperação e fechamento (F-13, F-14). Fecham: CA-13.1 a CA-13.4, CA-14.1 a CA-14.5, CA-C.2, CA-C.15, CA-01.8, CA-05.6.
- 09 Branch, abrir pelo nome e preview de Markdown (F-10, F-11, F-12). Fecham: CA-10.1 a CA-10.5, CA-11.1 a CA-11.5, CA-12.1 a CA-12.3, CA-C.14.
- 10 Inteligência: TypeScript básico, lista de problemas e modo restrito como padrão, com os canários dos vetores do TypeScript. Fecham: CA-15.1, CA-15.2, CA-15.8, CA-15.9, CA-15.10, CA-15.19 a CA-15.22, CA-15.24, CA-D.7, CA-D.8, CA-D.11, CA-D.16.
- 11 Inteligência: navegação, renomear, correções e formatar. Fecham: CA-15.3, CA-15.4, CA-15.5, CA-15.12, CA-15.13, CA-15.15 a CA-15.18, CA-15.25, CA-15.26, CA-D.9, CA-D.10, CA-D.12, CA-D.13, CA-D.14, CA-D.17.
- 12 Inteligência: JSON, CSS, HTML, YAML, Python e PowerShell (cláusulas de CA-15.6 que não exigem confiança; fecha na 13).
- 13 Inteligência: confiança na pasta, ESLint e Tailwind. Fecham: CA-15.6, CA-15.7, CA-15.11, CA-15.14, CA-15.23, CA-D.5, CA-D.6, CA-D.15.
- 14 Painel de contexto (F-16). Fecham: CA-16.1 a CA-16.18, CA-16.20, CA-D.18 a CA-D.24.
- 15 Janela completa e teclado (o que atravessa todas as fatias). Fecham: CA-06.1 a CA-06.3, CA-06.5 a CA-06.7, CA-06.9 a CA-06.13, CA-D.1, CA-D.3, CA-D.4, CA-05.8.
- 16 Entrega da v1. Fecham: CA-G.1, CA-G.2, CA-G.3, CA-G.4, CA-G.8, CA-G.13, CA-16.19, CA-05.17; roteiros manuais e de longa duração; auditoria final.

A spec descreve F-15 em seis fatias; aqui são quatro (10 a 13): a lista de problemas vai com o TypeScript básico, e Python e PowerShell vão com JSON, CSS, HTML e YAML (D-094).

## Onde nascem as peças de teste

- Plano 01: `abrirMimic` com filtro de rede e pasta de dados temporária; arnês de Electron para integração; ponte de teste (só no artefato de teste); substituto do seletor de pasta, do Explorer e do abrir link; geradores de projetos, de arquivos de dados do Mimic e de repositórios git; programas de terminal; montador de cenário; rastreador de telas; manifesto de critérios; monitor de rede por processo.
- Plano 02: servidor de linguagem substituto (lento, mudo, que cai, hostil); projetos de teste com `node_modules` montados sem rede.
- Fatia 14: substitutos do ClickUp e do `gh`, com respostas reais gravadas e anonimizadas.

## Fechamento de cada fatia

1. `npm run verificar:entrega` verde: a verificação única mais 5 repetições dos grupos de terminal, observador e tempo, sem repetição automática em falha.
2. Rastreador sobre todos os estados registrados pela fatia no montador de cenário, em 800, 1280 e 1920 de largura; capturas em 800 e 1280.
3. Matriz de formulários da fatia (cada diálogo com campo: vazio, inválido, envio duplo, Esc) e lista dos itens da verificação que não se aplicam, com o motivo.
4. Teste do teste: quebrar de propósito cada fluxo crítico que a fatia toca e registrar o vermelho.
5. Auditoria de entrega pelos agentes, cada um com pasta de dados e artefato próprios; evidência em `auditorias/AAAA-MM-DD-<fatia>-<n>.md`, com a matriz critério, teste e resultado gerada do manifesto.
6. Conferência contra os pontos de extensão da D-055.

## Regras que valem para todos os planos

- Versões exatas, só binários pré-compilados, nada compilado na máquina (D-044). Smart App Control ligado.
- Nenhum teste toca a pasta de dados de uso diário (CA-G.10).
- Commits locais por tarefa, `tipo(escopo): descrição` em pt-BR, sem linha de coautoria. Push só com confirmação do Eduardo (D-010).
- Texto de interface em pt-BR; `<motivo>` só da lista fechada da spec.
- Resultado negativo em prova técnica para o trabalho e volta ao Eduardo, com as alternativas. Critério de prova e teto de memória não mudam depois de medidos sem decisão dele.
