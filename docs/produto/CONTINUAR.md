# Continuar o Mimic em outra máquina

Escrito em 2026-11-12, quando o trabalho saiu do notebook de referência (i5-1334U, 15,7 GB) para uma máquina mais potente. Leia junto com `ESTADO.md` (onde o trabalho parou) e `decisoes.md` (por quê).

## O que está no repositório

- `fatia/01-fundacao` (branch padrão do repositório): código, spec, planos, decisões, auditorias e mockups. A `master` local não foi enviada (o gancho de proteção bloqueia push direto nela); ela é o commit `c55c2ab`, ancestral desta branch, e pode ser recriada com `git branch master c55c2ab`.
- `wip/t6-deteccao-wmi`: o trabalho parado da tarefa 6 (era o stash `t6-wip-wmi`). É o commit de stash original; não é para dar merge.
- `processo/continuidade`: branch sem código, com o que fica fora do git no dia a dia:
  - `.superpowers/`: área de trabalho do processo (ledger `progress.md`, resumos, relatórios e revisões de cada tarefa, pacotes de revisão, experimentos);
  - `ambiente-claude/`: cópia da skill `construir-produto`, da skill `grilling`, dos agentes `produto-*` e das duas memórias que valem para este projeto.

  - `ambiente-claude/conversa/`: a transcrição completa da sessão anterior do Claude Code, com as dos subagentes (ver o `LEIA.md` de lá). É uma fotografia de 2026-11-12; serve para consultar o que foi dito e decidido.

Não estão no repositório: `node_modules/` e `saida/`, que são gerados.

## Passo a passo na máquina nova

1. Clonar e entrar na branch de trabalho:

   ```
   git clone https://github.com/JorgeEduardoSilveiraDev/mimic.git
   cd mimic
   git checkout fatia/01-fundacao
   git config core.hooksPath .githooks
   ```

2. Trazer a área de processo para a pasta de trabalho (ela é ignorada pelo git, então não aparece como mudança):

   ```
   git restore --source=origin/processo/continuidade --worktree -- .superpowers
   ```

3. Instalar o ambiente do Claude Code, se a máquina ainda não tiver:

   ```
   git --work-tree=<pasta temporária> checkout origin/processo/continuidade -- ambiente-claude
   ```

   e copiar `ambiente-claude/skills/*` para `~/.claude/skills/`, `ambiente-claude/agents/*` para `~/.claude/agents/`. Instalar também o plugin `superpowers` (versão 7.0.0 foi a usada). As memórias em `ambiente-claude/memoria/` são para ler, não precisam ser instaladas.

4. Pré-requisitos: Windows 11 com Smart App Control ligado (os testes que dependem dele falham se estiver desligado; ele nunca é desligado), Node 24.22.1, PowerShell 7 (`pwsh`), Python 3 (só para `brief.py`).

5. Preparar e verificar:

   ```
   npm run preparar
   npm run verificar
   ```

   O `verificar` tem 13 etapas, levou cerca de 20 minutos no notebook e precisa de uns 4 GB de memória livre. **Rodar isto é a primeira coisa a fazer:** há uma dívida de verificação completa cobrindo a tarefa 8 (rodadas de correção 1 e 2, commit `9a660ee`) e a tarefa 10 (commit `85cd280`).

6. Abrir o Claude Code na pasta do projeto e pedir para continuar o Mimic pela skill `construir-produto`. A sessão nova deve ler, nesta ordem: este arquivo, `ESTADO.md`, `.superpowers/sdd/01-fundacao/progress.md` e o fim de `decisoes.md`.

## Onde o trabalho parou

- Fase 5, plano `planos/01-fundacao.md`, executado com `superpowers:subagent-driven-development`.
- Concluídas e revisadas: tarefas 1, 2, 3, 4, 5 e 9.
- Tarefa 8: revisada sem bloqueante nem importante, falta a verificação completa verde em `9a660ee` ou posterior para marcar como concluída no ledger.
- Tarefa 10 (commit `85cd280`, base `2674bee`): entregue pelo implementador, **revisão não feita** (o revisor foi interrompido antes de escrever o relatório). Próximo passo: gerar o pacote de revisão e despachar o revisor de novo. Pontos que a revisão precisa cobrir estão no ledger e em `task-10-report.md`; o principal é a cópia de teste sem `MIMIC_PASTA_DADOS` cair em `%APPDATA%\Mimic`, que fere CA-G.10 e deve falhar fechado.
- Tarefa 6: parada à espera de decisão do Eduardo (ver perguntas abertas no `ESTADO.md`). Para retomar o trabalho guardado: `git stash apply origin/wip/t6-deteccao-wmi` (ou aplicar `.superpowers/sdd/01-fundacao/task-6-wip-wmi.patch`).
- Tarefa 7: à espera da confirmação das duas chamadas de rede.
- Faltam depois: tarefas 11 a 16, revisão final da branch e auditoria de entrega.

Comandos do processo (rodar na raiz do projeto):

- resumo de uma tarefa: `python -I .superpowers/sdd/01-fundacao/brief.py N`
- pacote de revisão: script `review-package` da skill `subagent-driven-development` do plugin superpowers, com `docs/produto/planos/01-fundacao.md BASE HEAD`
- diff de rodada de correção: `git diff -U10 A HEAD > .superpowers/sdd/01-fundacao/review-tN-rodadaM.diff`

## O que muda por causa da máquina nova

- **Medições e tetos.** O plano fixa a máquina de referência das medições (o notebook) e diz que teto registrado só muda por decisão do Eduardo. Os números já registrados (D-098, D-100, D-101: tempos de troca de terminal, atraso de tecla, teto de 2349 MiB) foram medidos no notebook. Numa máquina mais rápida as provas tendem a passar com folga maior, e isso não prova nada sobre o notebook. Fica como pergunta aberta (7) no `ESTADO.md`: qual máquina é a de referência daqui em diante.
- **Testes de tempo instáveis.** `orcamento.test.ts` (limites de 20 ms), "sondagem real" em `erro-de-disco.test.ts` e os testes de supervisor e árvore com prazo de 3 s falhavam de vez em quando no notebook carregado. Na máquina nova devem passar; a correção (afrouxar o limite sem deixar de provar o que prova) continua devida, porque o Mimic vai ser usado no notebook também.
- **Caminhos.** `ESTADO.md` cita a pasta `C:\Users\hiper\Desktop\projetos\mimic`; na máquina nova vale a pasta do clone.

## Guardar a área de processo de volta

A branch `processo/continuidade` não se atualiza sozinha. Para gravar o estado atual de `.superpowers/` nela, peça à sessão do Claude ("atualiza a branch de continuidade") ou rode `bash scripts/guardar-processo.sh` e depois `git push origin processo/continuidade`.

## Regras da gravação

- Commits `tipo(escopo): descrição`, em pt-BR, sem coautoria. O pre-commit roda lint, tipos e testes unitários.
- Nenhum teste toca `%APPDATA%\Mimic`.
- Push, rede externa, gasto e ação destrutiva só com confirmação do Eduardo na hora.
