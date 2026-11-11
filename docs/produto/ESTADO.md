# Estado do produto — Mimic
Fase atual: 2/3 — o Eduardo não aprovou a spec v2.2: em 2026-11-11 trouxe mudanças (D-073 a D-078) que alteram layout, visual e escopo; a spec volta a ser ajustada depois da rodada 8
Fatia em andamento: nenhuma
Pasta do projeto: `C:\Users\hiper\Desktop\projetos\mimic`
Feito: `visao.md`; decisões D-001 a D-091 (D-044 a D-055 técnicas dos gaps; D-056 a D-070 do Eduardo na rodada 7; D-071 paleta e preferências do editor); `spec.md` versão 3.3 (F-01 a F-16, requisitos gerais, critérios complementares), não aprovada; relatórios de gaps em `auditorias/`; prova técnica do Smart App Control aprovada em modo de desenvolvimento; mockups: direções visuais (https://claude.ai/artifact/Bn8UjJNW7bDyvQGPRDYgPL, arquivo `mockups/direcoes-visuais.html`, republicar passando a URL) e telas da v1 com as 8 cores e o ícone (https://claude.ai/artifact/1tWZJVvzRq6wzjnFGu86B7, arquivo `mockups/telas-v1.html`)
Conferência de cobertura concluída em 2026-11-11: nenhum gap bloqueante ou importante sem tratamento; parciais e contradições corrigidos nas versões 2.1 e 2.2 e na D-072; consolidação no fim de `auditorias/2026-11-11-gaps-spec-v1.md`
Mudanças pedidas por ele em 2026-11-11: ícone refeito a partir da imagem do Mimic Tear (D-073); área principal com editor OU terminal, dividindo só por escolha (D-074); tema mais escuro e tela mais preenchida (D-075); "Mimic" sempre na barra de título (D-076); máximo de IntelliSense (D-077); painel de contexto à direita com task do ClickUp e PR (D-078, integração decidida na D-079)
Em 2026-11-11 ele aprovou o mockup da segunda versão (D-080), decidiu que IntelliSense e painel de contexto entram na v1 (D-081) e delegou a forma técnica do IntelliSense à sessão (D-082)
Pesquisa de IntelliSense concluída e resumida na `visao.md`; editor mantido em CodeMirror 6 com cliente LSP e servidores embutidos (D-083); painel de contexto detalhado (D-084); spec na versão 3
Caça de gaps da versão 3 concluída (quatro vereditos "reprovado"), tratada na spec v3.1 e nas D-085 a D-088; resumo e tratamento em `auditorias/2026-11-11-gaps-spec-v3.md`
Rodada 9 respondida ("sim pra tudo", D-089); modelo da branch resolvido por fato (D-090); spec na versão 3.2, sem propostas pendentes
Em andamento: reconferência da v3.2 por produto-arquiteto e produto-qa; mockup `mockups/telas-v1.html` ganhando as telas de F-15, estados do painel, diálogo do token e bordas reforçadas
Próximo passo: tratar o que a reconferência apontar; pedir a aprovação da spec; fase 4 (planos: 1 fundação, 2 prova da inteligência de linguagem, depois as fatias)
Perguntas abertas ao Eduardo: (1) aprovação nominal da "Verificação adaptada a aplicativo desktop": ele já respondeu "sim para tudo" várias vezes sem citar o item, e a skill exige a citação; (2) aprovação da spec v3.2
Pendentes de rodadas anteriores (entregas seguintes, não travam a v1): rodada 6 Q1 a Q10 (aba de git, credenciais, ClickUp, modos, Ask Kaiser, troca de conta manual, uso dos limites, histórico único); quantas contas de Claude e de ChatGPT
Última auditoria: `auditorias/2026-11-11-gaps-spec-v1.md` — sete vereditos "reprovado" sobre o rascunho; conferência da versão 2 concluída e tratada
