# Mimic v1 — índice dos planos

Spec: `docs/produto/spec.md` (v3.4, aprovada em D-093). Execução: `superpowers:subagent-driven-development` com `superpowers:test-driven-development` (regra da skill construir-produto). Cada fatia fecha com a verificação única verde e a auditoria de entrega.

Os planos 01 e 02 estão escritos em detalhe. Os planos 03 a 12 são escritos em detalhe quando a fatia anterior fechar, porque dependem do resultado das provas do 01 e do 02 (formato do executável, encerramento de processos, cliente de linguagem). Este índice já fixa, para cada critério de aceite da spec, a fatia que o entrega e o arquivo de teste que o prova.

Convenção de testes: unitário em `src/**/<nome>.test.ts`; integração em `testes/integracao/<area>/<nome>.test.ts`; ponta a ponta em `testes/e2e/<area>/<CA>.spec.ts`, um arquivo por critério, com o ID no nome (por exemplo `testes/e2e/projetos/CA-01.3.spec.ts`); longa duração em `testes/longos/`; roteiro manual em `testes/manuais/<CA>.md`. O teste `testes/meta/cobertura-criterios.test.ts` (plano 01) lê a spec e falha se houver critério sem arquivo.

## Ordem e conteúdo

- 01 Fundação e provas técnicas (`01-fundacao.md`). Esqueleto, verificação única, segurança da janela, contrato entre processos, caminhos, dados, log, processo de terminais com as provas de árvore de processos, carga e detecção de descendentes, empacotamento sob o Smart App Control, tokens, dados de teste, rastreador. Critérios: CA-G.2 (estrutura e canais iniciais), CA-G.5, CA-G.6, CA-G.7, CA-G.9, CA-G.10, CA-G.11, CA-G.12, CA-G.13, CA-06.4, CA-06.14, CA-C.16.
- 02 Prova da inteligência de linguagem (`02-prova-inteligencia.md`). Protótipo descartável com critério de aprovação escrito antes. Sem critérios da spec; decide se a D-083 e a D-085 se sustentam. Resultado negativo volta ao Eduardo.
- 03 Terminal (F-05). CA-05.1 a CA-05.17, CA-C.10 a CA-C.13, CA-D.2 (parte do terminal).
- 04 Projetos, árvore e ícones (F-01, F-02, F-07, F-09). CA-01.1 a CA-01.12, CA-02.1 a CA-02.12, CA-07.1 a CA-07.5, CA-09.1 a CA-09.4, CA-C.2 a CA-C.4.
- 05 Editor, salvamento e fechamento (F-03, F-04, F-08, F-13, F-14). CA-03.1 a CA-03.20, CA-04.1 a CA-04.5, CA-08.1 a CA-08.8, CA-13.1 a CA-13.4, CA-14.1 a CA-14.5, CA-C.1, CA-C.5 a CA-C.9, CA-C.15.
- 06 Janela, visões e teclado (F-06). CA-06.1 a CA-06.3, CA-06.5 a CA-06.13, CA-D.1 a CA-D.4.
- 07 Branch, abrir pelo nome e preview de Markdown (F-10, F-11, F-12). CA-10.1 a CA-10.5, CA-11.1 a CA-11.5, CA-12.1 a CA-12.3, CA-C.14.
- 08 Inteligência: TypeScript básico (sugestão, problemas, estado, queda). CA-15.1, CA-15.2, CA-15.8, CA-15.9, CA-15.10, CA-15.11, CA-15.19, CA-15.20, CA-15.21, CA-15.22, CA-15.23, CA-15.24, CA-D.7, CA-D.8, CA-D.11, CA-D.15, CA-D.16, CA-D.17.
- 09 Inteligência: navegação, renomear, correções e formatar. CA-15.3, CA-15.4, CA-15.5, CA-15.12, CA-15.13, CA-15.15, CA-15.16, CA-15.17, CA-15.18, CA-15.25, CA-15.26, CA-D.9, CA-D.10, CA-D.12, CA-D.13, CA-D.14.
- 10 Inteligência: demais linguagens, confiança, ESLint e Tailwind. CA-15.6, CA-15.7, CA-15.14, CA-D.5, CA-D.6.
- 11 Painel de contexto (F-16). CA-16.1 a CA-16.20, CA-D.18 a CA-D.24.
- 12 Entrega da v1: requisitos gerais restantes e uso diário. CA-G.1, CA-G.3, CA-G.4, CA-G.8, revisão de CA-G.2 com todos os canais, cópia de uso diário, roteiros manuais e de longa duração, auditoria final.

## Regras que valem para todos os planos

- Versões exatas, só binários pré-compilados, nada compilado na máquina (D-044).
- Nenhum teste toca `%APPDATA%\Mimic`; a suíte roda com pasta de dados temporária (D-049, CA-G.10).
- Commits locais por tarefa, mensagem `tipo(escopo): descrição` em pt-BR, sem linha de coautoria (o gancho do Kaiser recusa). Push só com confirmação do Eduardo (D-010).
- Texto de interface em pt-BR; mensagens de erro da lista fechada da spec.
- Os planos são conferidos contra os pontos de extensão da D-055.
- Resultado negativo em prova técnica para o trabalho e volta ao Eduardo, com as alternativas.
