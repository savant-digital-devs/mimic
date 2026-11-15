# Mapa do Mimic — checkpoints e custo de sessão

Escrito em 2026-11-13. Serve para o Eduardo decidir quanto do limite da conta gastar com o Mimic em cada dia, sem ficar sem contexto para o trabalho.

A situação de cada checkpoint (validado ou faltando testar) e a dívida de testes ficam em [`CHECKPOINTS.md`](CHECKPOINTS.md).

## Como ler as estimativas

- A unidade é a **janela de 5 horas** da conta (o limite que já estourou duas vezes neste projeto). "30%" quer dizer 30% de uma janela.
- Os números são estimativas feitas a partir do que este projeto consumiu de fato: a fatia 02 inteira (16 tarefas, com revisão e correção de cada uma) gastou perto de 3 janelas. Não há medidor exato; por isso cada item traz uma faixa.
- O custo vem quase todo dos agentes em paralelo (implementar, revisar, corrigir). Rodar testes e juntar branches custa pouco.

## Regra de parada segura

Todo checkpoint abaixo termina com: código commitado na branch, `ESTADO.md` atualizado e o registro do processo em `.superpowers/`. Parar em qualquer checkpoint não perde nada. Parar no meio de um checkpoint perde no máximo o trabalho dos agentes que estavam rodando (as cópias isoladas ficam em `.claude/worktrees/` e dão para retomar).

Para proteger contra perda da máquina, falta só o push para o GitHub e gravar a área de processo na branch `processo/continuidade`. Os dois precisam de confirmação do Eduardo na hora.

## Como gastar menos

- Pedir "só até o checkpoint X" no começo da sessão. A sessão para ali e avisa.
- Pedir "modo econômico": um agente por vez e modelo menor nos implementadores. Gasta cerca de 40% menos e demora cerca do dobro em tempo de relógio.
- Dias de trabalho pesado na conta: não abrir o Mimic, ou pedir só um checkpoint pequeno (os de 10% a 25%).

## Curto prazo — fechar a casca da janela (fatia 02)

**C1. Correções da bateria de testes (desenvolvido e validado por grupo).** Três agentes corrigem as 19 falhas de ponta a ponta e as de integração, artefato e desempenho; depois revisão e junção.
Estimativa: 25% a 40% de uma janela.

**C2. Bateria completa verde e fechamento da fatia 02.** Rodar tudo de novo, corrigir o resto, rastreador de telas nos três tamanhos, comparação com o mockup, auditoria de entrega pelos agentes `produto-*`.
Estimativa: 30% a 50% de uma janela. Depende de quantas falhas sobrarem depois do C1.
Resultado para o Eduardo: abrir o Mimic e ter barra de título, barra de projetos, abrir/fechar/configurar projeto, visões Editor/Terminal/Dividir, com evidência de que funciona.

**C3. Cópia de segurança.** Push da branch e da área de processo para o GitHub.
Estimativa: menos de 5%. Precisa do "pode dar push".

Total do curto prazo: 60% a 95% de uma janela, ou seja, cabe em uma janela, com risco de passar um pouco.

## Médio prazo — Mimic utilizável no dia a dia (parte 1 da v1)

Cada fatia tem o mesmo ciclo: plano, auditoria do plano, tarefas em paralelo com revisão, bateria de testes, auditoria de entrega.

- **C4. Fatia 03 — árvore de arquivos completa e ícones (desenvolvido e testado, falta o rastreador de telas).** 80% a 130% de uma janela com testes; os testes foram pagos depois (D-143).
- **C5. Fatia 04 — branch do git na barra de status (desenvolvido, falta testar).** 40% a 70%.
- **C6. Fatia 05 — terminal completo (abas, novo terminal, indicador de comando rodando) (desenvolvido, falta testar).** 100% a 160%.
- **C7. Fatia 06 — editor, abas, salvar e localizar (desenvolvido, falta testar).** É a maior. 150% a 230%.
- **C8. Fatia 07 — alteração externa, conflito, salvamento automático e configurações (desenvolvido, falta testar).** 100% a 150%.
- **C9. Fatia 08 — recuperação depois de queda e fechamento seguro (desenvolvido, falta testar).** 70% a 110%.
- **C10. Fatia 09 — abrir pelo nome e preview de Markdown (desenvolvido, falta testar).** 70% a 110%.
- **C11. Fatia 10 — janela completa, desempenho com 5 projetos e instalação da cópia de uso diário (desenvolvido, falta testar; não instalado).** 80% a 130%.
- **C12. Pendências da fundação** (provas de rede da tarefa 7, dados de teste restantes, fechamento da fatia 01, Smart App Control). 40% a 70%. Parte disso depende de respostas do Eduardo.

Total do médio prazo: 7 a 12 janelas. No fim dele o Eduardo usa o Mimic para trabalhar (sem inteligência de linguagem ainda).

## Longo prazo — resto da v1

- **C13. Parte 2 — painel de task (ClickUp) e PR (GitHub), fatia 11 (desenvolvido, falta testar).** 150% a 220% de uma janela.
- **C14. Parte 3 — inteligência de linguagem, fatias 12 a 16** (prova técnica, CSS/HTML/JSON, TypeScript/JavaScript, navegação e correções, YAML/Python/PowerShell, ESLint/Tailwind). 6 a 10 janelas.
- **C15. Fechamento da v1, fatia 17** (roteiros manuais, auditoria final). 100% a 150%.

Total do longo prazo: 9 a 14 janelas.

## Total até a v1

16 a 27 janelas de 5 horas. Com uma janela por dia dedicada ao Mimic, são de 3 a 5 semanas; com meia janela por dia, o dobro.

## Sugestão de ritmo para quem usa a conta para trabalhar

- Dia útil normal: no máximo um checkpoint de até 50%, de preferência no fim do expediente ou antes de dormir (a janela renova em 5 horas).
- Fim de semana ou dia livre: um checkpoint grande (C6, C7, C13).
- Sempre começar a sessão dizendo o limite, por exemplo: "continua o Mimic só até o C2".

## Onde está o estado

- Situação atual e perguntas abertas: `docs/produto/ESTADO.md`.
- Decisões (até D-213): `docs/produto/decisoes.md`.
- Registro do processo da fatia 02: `.superpowers/sdd/03-casca-e-projetos/progress.md` (fora do git; vai para a branch `processo/continuidade` com `scripts/guardar-processo.sh`).
