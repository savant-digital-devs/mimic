# Entrega da fatia 20 (Continuar, F-19) — verificação de 2026-11-27

Branch `fatia/18-workspaces-e-notificacoes`, base da fatia `61e1bb9`, código até `ba5e803` mais o commit desta verificação. Modo rápido (D-312): os testes completos rodam só agora, no fim da fatia. Máquina do Eduardo, com a cópia de uso diário aberta (`%LOCALAPPDATA%\Programs\Mimic\versoes\0.18.0-alpha.6-26e28dc`), por isso a suíte não rodou como `npm run verificar` de uma vez: rodou por etapa e, no ponta a ponta, por pasta.

## O que mudou nesta verificação

- Testes novos: `testes/e2e/continuar/CA-19.7.spec.ts` (terminais.json adulterado: `"x; calc"`, número repetido, projeto desconhecido; `claude.cmd` canário na raiz do projeto confiável) e `testes/e2e/continuar/CA-19.8.spec.ts` (canários de saída, linha de comando e título fora de `terminais.json`, cópias e log; uuid fora do log). Os dois passaram na primeira execução: o comportamento já estava implementado pelas tarefas 3 e 4 (o descarte do projeto desconhecido vem de `abrirDadosDoMimic`).
- CA-01.4 reescrito (spec, "Alterações em regras vigentes (F-19)"): a segunda cláusula confere que a aba de terminal volta com um shell novo (PID diferente) e que o shell anterior não existe mais; `test.setTimeout(180_000)` explícito. Passou.
- Regressão desta fatia corrigida: `ObservacaoDosTerminais.observar` (tarefa 2, `fed6c48`) passou a ignorar terminal já observado, inclusive durante a espera de uma nova tentativa (`nao-conferido`), quando o vigia não o observa. Agora, com nova tentativa agendada, o observar explícito pede na hora e cancela a agendada. `observacao.test.ts` volta a passar (na base `61e1bb9` passava; no `ba5e803` falhava).
- `docs/produto/canais.md` regerado (`AbaDeTerminal.naoVoltaram`, da tarefa 5, faltava no documento).
- Apoio dos e2e: o seletor de visão é procurado na barra de status (D-254, D-294), não na barra de título (`testes/apoio/visoes.ts`, `projetos-na-interface.ts`, `montagens/visoes.ts`). Conserta `tela-cheia` e `porta-remontagem`; a interface não mudou.
- `testes/criterios.json`: CA-19.1 a CA-19.13 apontam os testes; CA-01.4 com a cláusula reescrita. Dois testes de `sessoes-das-abas.test.ts` ganharam o prefixo `CA-19.4:` no título (o manifesto exige o ID no título).

## Resultados

| Etapa | Resultado | Observação |
|---|---|---|
| lint | passa | |
| tipos | passa | |
| unitário | 1677/1678 na última execução; a falha é o prazo de 30 s de `log.test.ts` "acima de 5 MB rotaciona" (34 s com a máquina carregada; 18,5 s e passou na primeira execução) | antes da correção: 1 falha (`observacao.test.ts`); `src/principal/terminais/` 98/98 depois dela |
| meta | falhas pré-existentes (abaixo); `canais.md` e cobertura dos critérios passam | |
| build | passa | |
| integração, terminais | 27 testes: 23 passam, 4 falham (todas pré-existentes ou de ambiente) | primeira execução desta pasta na fatia |
| integração, demais pastas | arquivos 124/124, dados 2/2, projetos 12/12, scripts 5/5, sistema 6/6, apoio 3/3; arvore 7/8, canais 323/325, empacotamento 15/16 | falhas pré-existentes ou de ambiente |
| ponta a ponta, `continuar` | 9/9 passam (CA-19.1, 19.2, 19.3 ×3, 19.5, 19.6, 19.7, 19.8) | |
| ponta a ponta, demais pastas | projetos 67/76, fundacao 3/6 (5/6 depois do conserto do seletor), casca 20/33, janela 4/8, arvore 30/37, pesquisa 5/6, git 1/1, gerais 26/26, agentes 1/1 | nenhuma falha é de F-19 (abaixo) |
| empacotar | passa | `saida/diario` e `saida/teste`; a cópia instalada do Eduardo não foi tocada |
| artefato de uso diário | 64/64 | |

### Falhas e causas

Nenhuma falha restante vem da fatia 20: o diff da fatia em `src/interface` só toca `terminal/` e `configuracoes/` (`git diff 61e1bb9 HEAD --stat -- src/interface`), e as que foram conferidas na base `61e1bb9` (worktree de teste) falham lá também.

Meta (pré-existentes, conferidas na base `61e1bb9`):
- `cores-literais`: cores literais em `temas.css` e `configuracoes-do-projeto.css`, dos temas por projeto (`4fd6e3f`, D-289 a D-293).
- `inventario-canais`, matriz de casos de `projetos.confiar`, `projetos.manterRestrito` e `projetos.revogarConfianca`: casos declarados sem teste em `matriz.test.ts` (canais de `a6eac54`).
- `verificar-icones` (CA-09.4) e, na última execução, `cerca-de-ipc`: estouram o prazo de 5 s com a máquina carregada (7,2 s e 12,3 s; 6,6 s); a fatia não toca ícones nem a cerca. Ambiente: a máquina tinha outros processos do Eduardo rodando (jest, vite) além da cópia diária.

Integração:
- `terminais/arvore.test.ts` "vigia" (2 testes) e `terminais/supervisor.test.ts` "se o vigia morrer…": o `Start-Process node` do shell não devolve o PID (`FILHO=` ausente na saída); falham igual na base `61e1bb9`. Pré-existentes.
- `terminais/descendentes.test.ts` "15 shells por 60 s… abaixo de 3%": 6,8% na suíte, com o `WmiPrvSE.exe` somando 3,5 s; sozinho, no `HEAD`, passa (0,9%), e o vigia gasta o mesmo que na base (578 ms em 60 s). Ambiente (WMI da máquina com a cópia diária aberta).
- `arvore/observador-real.test.ts` (@tempo, intervalo de 174 ms contra 300 ms), `canais/matriz.test.ts` (`linguagem.estado` com servidores novos; `window.mimic` com os grupos `clickup`, `contexto`, `kaiser`, `linguagem` fora da lista do teste) e `empacotamento/executavel-original.test.ts` (prazo de 240 s estourado): fora da fatia 20 (servidores de linguagem, módulos e Kaiser de fatias anteriores; tempo de máquina).

Ponta a ponta (causas, todas de fatias anteriores):
- D-294 (`8a33bc3`, anterior à base): seletor de visão fora da barra de título (`janela/barra-de-titulo` "app-region"), pesquisa pelo clique no centro do título (`pesquisa-global` D-286), identidade da barra de título (`CA-06.10`, `CA-D.4`).
- Caminho da pasta fora da barra de status (D-249): `abrir-pela-tela-inicial`, `CA-01.6` (depois do conserto do seletor, falha na conferência do caminho).
- Temas por projeto (`4fd6e3f`): rádios a mais no diálogo de configurações (`menu-do-projeto`, `configuracoes-formulario` "sair do campo com Tab").
- Janela: `clientWidth`/`innerHeight` 2 px acima do pedido e ícones com 36,0000019 px (`largura-800` ×8, `barra-de-projetos`, `CA-01.12`), anel de foco e F6 (`regioes` ×4), barra de módulos (`tela-inicial` com mais de um botão na navegação; `rastreador` acusa o botão "Arquivos" sem efeito, D-251/D-279), árvore no estilo do VS Code (D-250: `CA-02.2`, `CA-02.3` ×2, `CA-02.9` ×2, `menu-da-arvore`, `primeiro-nivel`).
- Checagem global de `%APPDATA%\Mimic` (CA-G.10) acusou mudança em `projetos`, `fundacao`, `casca` e `arvore` (e nas pastas de integração): é a cópia de uso diário aberta gravando o próprio log e cache. Ambiente, como previsto no ledger; não é um teste tocando a pasta real.

## O que não rodou e por quê

- `npm run verificar` de uma vez: a cópia diária estava aberta (CA-G.10 reprova a suíte) e o ledger pede execução por partes.
- Licenças, prova de carga (`--project=desempenho`), as 5 repetições dos grupos e dos `@tempo`, entrada real e o registro da verificação: não rodaram nesta verificação (D-312: o essencial agora; a repetição e a carga ficam para a próxima rodada com a máquina livre).
- Roteiros manuais de F-19 (desligar o PC de verdade, `session-end` real do Windows): não executados; cobertos pelo `session-end` simulado de CA-19.3.

## Sobras de processos

Nenhum `electron.exe` de teste sobrou antes nem depois das execuções (`tasklist`). Nenhum processo foi encerrado fora dos que os próprios testes abriram.
