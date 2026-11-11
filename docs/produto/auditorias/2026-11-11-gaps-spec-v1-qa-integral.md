RELATORIO produto-qa — Fase 3 (caça de gaps na spec), Mimic v1 — testabilidade e bordas

VEREDITO: REPROVADO. A spec, como está, não permite montar a matriz critério -> teste de forma objetiva. Há 9 gaps bloqueantes e cerca de 40 importantes.

COBERTURA

Lido inteiro:
- C:\Users\hiper\Desktop\projetos\ide\docs\produto\spec.md (295 linhas, F-01 a F-11 e RG)
- C:\Users\hiper\Desktop\projetos\ide\docs\produto\decisoes.md (D-001 a D-043)
- C:\Users\hiper\Desktop\projetos\ide\docs\produto\visao.md
- C:\Users\hiper\.claude\skills\construir-produto\contrato-auditoria.md
- C:\Users\hiper\.claude\skills\construir-produto\verificacao-entrega.md

Inspecionado em parte: docs\produto\mockups\direcoes-visuais.html (só busca por cores). ESTADO.md não foi lido.

Não executado: não existe código nem suíte (a pasta só tem docs). Por isso a matriz abaixo tem critério -> tipo de teste -> o que falta, sem coluna de resultado.

Comandos que rodei:
- Node 24.22.1 no scratchpad: criar arquivo "a<script>.txt" falhou com ENOENT; "ok&lt;b.txt" foi criado.
- "where pwsh" devolveu só C:\Users\hiper\AppData\Local\Microsoft\WindowsApps\pwsh.exe (alias de execução da Store).
- C:\Users\hiper\Desktop\projetos\mimic não existe.

Afirmações sobre comportamento de Electron, node-pty, ConPTY, git e PowerShell 5.1 que não vêm de visao.md estão marcadas HIPOTESE: não foram executadas.

Nenhum gap abaixo contesta decisão com "Decidido por: Eduardo". Onde encosta em uma (D-020), está como risco.

LEGENDA DOS TIPOS DE TESTE
U = unitário. I = integração do processo principal, sem janela. E = ponta a ponta com Playwright para Electron. M = manual com registro (não automatizável nesta máquina).

======================================================================
PARTE 1 — MATRIZ CRITERIO -> TIPO DE TESTE -> O QUE FALTA
======================================================================

F-01
- CA-01.1: E. Falta ponto de substituição do diálogo nativo de pasta (GT-03).
- CA-01.2: E. Falta dizer o estado do salvamento automático (GT-02) e ter acesso ao buffer do terminal (GT-03).
- CA-01.3: E + U da normalização. Só cobre caixa; faltam barra final e outras formas do mesmo caminho (GT-10).
- CA-01.4: E com reinício. Exige pasta de dados isolada por teste (GT-03).
- CA-01.5: E com reinício. Falta critério para o efeito de "Remover da lista" e "Tentar de novo" (GT-11).
- CA-01.6: E. Depende de GT-02.
- CA-01.7: E. Não é objetivo: falta a definição de "comando em execução" e prazo para o indicador aparecer e sumir (GT-05).
- CA-01.8: E + I. Falta prazo e alcance (netos, processos destacados) (GT-06).

F-02
- CA-02.1: E + U da ordenação. Falta regra de ordenação para acentos, números e ponto inicial (GT-13).
- CA-02.2: E. Objetivo.
- CA-02.3: E. Falta de onde contam os 2 s; faltam renomear só a caixa e apagar pasta expandida (GT-08, GT-14).
- CA-02.4: E de desempenho. Faltam: "10 mil entradas" diretas ou recursivas, tempo para listar, como medir os 100 ms, máquina (GT-07).
- CA-02.5: não automatizável como escrito: npm install exige rede e "continua respondendo" não tem número (GT-07, GT-15).
- CA-02.6: E + U orientado a tabela. Testa 7 dos cerca de 20 tipos de R-02.7; falta precedência entre nome e extensão (GT-16).
- CA-02.7: E. Objetivo.

F-03
- CA-03.1: E. "Com realce" precisa de oráculo (classes de token). Só testa .ts de 12 linguagens (GT-17).
- CA-03.2: E. Corrida com o salvamento automático (GT-02).
- CA-03.3: I comparando bytes + E. Faltam as outras combinações e as bordas de fim de linha (GT-18).
- CA-03.4: E. GT-02; e não diz o que acontece ao fechar aba dentro do 1 s (GT-19).
- CA-03.5: E. Com o salvamento automático ligado o cenário é impossível (GT-02). Falta definir se o diálogo é nativo (GT-03) e a combinação com terminais (GT-20).
- CA-03.6: E. Falta de onde contam os 2 s; "quando possível" não é objetivo (GT-08, GT-21).
- CA-03.7: E. Faltam o texto da confirmação do Ctrl+S e o resultado de cada ação do aviso (GT-22).
- CA-03.8: E. Falta distinguir apagar de substituir por renomeação, e a interação com o salvamento automático (GT-23).
- CA-03.9: E de desempenho. Faltam início e fim da medição, máquina e número para "continua respondendo" (GT-07).
- CA-03.10: E + U do detector. Falta a regra de detecção de binário (GT-24).
- CA-03.11: E + U com injeção de falha. Falta a tabela de motivos em pt-BR (GT-25).
- CA-03.12: E. Objetivo, depois de GT-02.
- CA-03.13: E + U. Faltam UTF-16 e byte inválido isolado no meio do arquivo (GT-24).

F-04
- CA-04.1: E. Falta dizer de onde parte a contagem (cursor ou topo) (GT-26).
- CA-04.2: E. Objetivo.
- CA-04.3: E. Objetivo; falta regra para acento (GT-26).
- CA-04.4: E. Objetivo, com a ressalva de foco (GT-04).

F-05
- CA-05.1: E. Instável por depender do perfil real do usuário (GT-27).
- CA-05.2: E. Exige programa de teste determinístico e leitura do buffer (GT-03).
- CA-05.3: E, 60 s reais, suíte lenta. Faltam janela encoberta, bloqueio de tela e suspensão (GT-28).
- CA-05.4: não é objetivo ("íntegra", "embaralhado"). Precisa de programa de tela cheia determinístico e oráculo de buffer (GT-29).
- CA-05.5: E. Falta prazo; falta o caso npm -> cmd -> node (GT-06).
- CA-05.6: E. Idem; falta o caminho de queda da IDE (GT-06).
- CA-05.7: E. Objetivo. Falta shell morto por fora, com código de saída (GT-30).
- CA-05.8: E de carga. Não é objetivo: taxa de saída, duração, início e fim dos 200 ms, número para "fluido", máquina (GT-07, GT-31).
- CA-05.9: E. Usa a área de transferência do sistema: precisa rodar em série e restaurar (GT-32).
- CA-05.10: E. O resultado só fala de acentos, não de emoji; não diz se vale no Windows PowerShell (GT-33).

F-06
- CA-06.1: E por estilo computado. Falta a lista do que são "destaques" (GT-34).
- CA-06.2: E com reinício. Faltam mínimos, máximos e equivalente de teclado (GT-35).
- CA-06.3: E. Diálogo nativo (GT-03); "foco sempre visível" precisa de oráculo (GT-04).
- CA-06.4: U sobre os tokens + axe no E. As 8 cores não estão definidas; ícones de marca podem tornar o critério impossível (GT-34).
- CA-06.5: E. Faltam ordem do Ctrl+Tab, quais atalhos atravessam o terminal e o layout de teclado (GT-36).

F-07
- CA-07.1: E com reinício. Faltam bordas do nome (GT-37).
- CA-07.2: E. Objetivo.
- CA-07.3: E. "Só espaços" não está no critério (GT-37).
- CA-07.4: E com substituto de shell.openPath + um M (GT-03).

F-08
- CA-08.1: U com relógio falso + E. Falta tolerância (GT-08).
- CA-08.2: E. Objetivo.
- CA-08.3: E + I. Não cobre a corrida entre observador e gravação (GT-01).
- CA-08.4: E com reinício. Objetivo.
- CA-08.5: E + U. "Uma vez" não é objetivo (GT-38).

F-09
- CA-09.1 a CA-09.3: E por atributo de dado no ícone + U de completude do mapa. Objetivos (ver GT-39).

F-10
- CA-10.1: I com repositório de exemplo e remoto local. Falta o texto exato de "sem pendências" (GT-40).
- CA-10.2: E. GT-08.
- CA-10.3: I + E. Falta o texto exato (GT-40).
- CA-10.4: I + E. Objetivo.
- CA-10.5: E. Objetivo.

F-11
- CA-11.1: E por DOM. Não cobre link, imagem local, caixa de tarefa nem realce no bloco (GT-41).
- CA-11.2: E. GT-08.
- CA-11.3: E + I. Falta o método de prova e a lista de vetores (GT-42, GT-43).

Gerais
- CA-G.1: não é objetivo ("sessão completa"); falta método (GT-43).
- CA-G.2: I na camada de mensagens + E. Falta a lista de formas de caminho (GT-44).
- CA-G.3: metade não é executável no Windows (GT-45).
- CA-G.4: E de desempenho. Faltam início, fim, frio ou quente, número de repetições, máquina (GT-07).
- CA-G.5: E com dois processos. Falta dizer o que acontece com janela minimizada e com argumentos (GT-46).

======================================================================
PARTE 2 — GAPS
======================================================================

--- BLOQUEANTES ---

GT-01 — bloqueante — R-08.2, R-03.7, CA-08.3 (spec.md:79, 207, 215)
Por quê: a spec promete alteração externa visível "em até 2 segundos" e salvamento automático em 1 segundo. Outro programa grava em t=0; o observador ainda não avisou; o usuário digita em t=0,2 (a aba estava limpa na hora da alteração); o salvamento automático grava em t=1,2 por cima do trabalho do agente. R-08.2 só protege "enquanto a aba estava suja". Pela D-020, agentes editando os mesmos arquivos é o motivo do recurso.
Proposta de critério: "Toda gravação (manual ou automática) confere, no momento de gravar, se o arquivo no disco ainda é igual ao último conteúdo lido ou gravado pela IDE; se não for, não grava e mostra o aviso de R-03.7, mesmo que o observador ainda não tenha avisado."
Teste: I com o observador desligado por injeção. Altero o disco, peço a gravação, o disco fica com o conteúdo externo. Um E repete com o observador real.
Complementos a registrar: mudança só de data com conteúdo igual não gera aviso; a janela entre conferir e gravar fica declarada como limite conhecido.

GT-02 — bloqueante — CA-01.2, CA-01.6, CA-03.2, CA-03.4, CA-03.5, CA-03.7, CA-03.11, CA-03.12 contra R-08.1 (spec.md:206)
Por quê: o salvamento automático é ligado por padrão e grava ao trocar de aba, de projeto e ao perder o foco da janela. CA-01.2 pede "arquivo sujo em X" que sobrevive à troca de projeto, e CA-03.5 pede "abas sujas em dois projetos". No padrão, esses estados só existem se a gravação falhar. CA-03.2 ("marcador some ao Ctrl+S") vira corrida com o temporizador de 1 s.
Proposta: cada critério de F-01 e F-03 declara "com salvamento automático desligado" ou "ligado". Acrescentar critérios com ele ligado: trocar de projeto grava; fechar a IDE com aba dentro do 1 s grava antes de fechar ou pergunta (ver GT-19).

GT-03 — bloqueante — Arquitetura (spec.md:290) e verificacao-entrega.md:19
Por quê: vários critérios dependem de coisas que o Playwright não alcança: diálogo nativo de pasta (CA-01.1, CA-06.3), confirmações se forem nativas (CA-03.4, CA-03.5, CA-05.5), Explorer (CA-07.4), navegador padrão (R-05.6, R-11.3), conteúdo do terminal desenhado por GPU (CA-01.2, CA-05.2, CA-05.4, CA-05.9, CA-05.10). Sem isso decidido na fundação, cada fatia improvisa.
Proposta de requisito de testabilidade:
(a) Pasta de dados substituível por argumento ou variável. Nenhum teste toca a pasta real: o Eduardo vai usar o Mimic para desenvolver o Mimic, e a trava de instância única (RG-5) brigaria com a instância real.
(b) Confirmações e avisos desenhados na interface, não diálogos nativos.
(c) Um único módulo embrulha dialog.showOpenDialog, shell.openPath e shell.openExternal, substituível em teste.
(d) Ponte de teste, ativa só com variável de teste: texto do buffer de cada terminal, colunas e linhas, marcas de desempenho.
(e) Um teste que prova que a ponte não existe no build normal.

GT-04 — bloqueante para a estabilidade da suíte — R-08.1 "a janela perder o foco" (spec.md:206), CA-06.3, CA-04.4
Por quê: a suíte roda na máquina de uso. Perda de foco real acontece a qualquer momento e dispara gravação, tornando instável todo teste que depende de aba suja.
Proposta:
- Suíte roda com salvamento automático desligado por estado inicial, exceto os testes de F-08.
- A gravação por perda de foco passa por um ponto único, acionável pelo teste.
- Definir "perder o foco": abrir o diálogo de pasta e clicar no terminal contam? Proposta: só o evento de perda de foco da janela; foco em terminal interno não conta.
- Oráculo de foco visível: após cada passo, o elemento ativo não é o body e tem contorno ou sombra computados.

GT-05 — bloqueante — R-01.7, CA-01.7, R-05.7, R-05.9 (spec.md:18, 34, 137, 139)
Por quê: três comportamentos dependem de "comando em execução" e a spec não define como a IDE sabe. R-01.7 diz "terminal em execução" e CA-01.7 diz "comando em execução": um prompt parado conta? No Windows não há grupo de primeiro plano; as opções (shell com filhos vivos, marcação de prompt injetada) dão respostas diferentes para tarefas em segundo plano, Start-Process e pwsh aninhado. A escolha muda a arquitetura do processo de terminais.
Proposta: "em execução = o shell do terminal tem pelo menos um processo descendente vivo", conferido a cada 1 s; o indicador aparece e some em até 2 s.
Teste: E com um programa que dorme 5 s (indicador presente, depois ausente) e com prompt parado (ausente).

GT-06 — bloqueante — CA-01.8, CA-05.5, CA-05.6, R-05.9 (spec.md:35, 152, 153, 139)
Por quê:
- "Deixam de existir" e "porta está livre" não têm prazo.
- Não diz o alcance. O caso que deixa órfão no Windows é npm -> cmd -> node; visao.md:92 registra o node-pty #437 ("não conseguir matar o processo").
- Só o fechamento limpo é coberto. Se a IDE ou o processo de terminais cair, os servidores ficam vivos segurando portas.
Proposta de critério: "em até 3 s, nenhum descendente do shell existe, inclusive netos; vale também quando o processo principal é encerrado à força".
Teste: programa que grava em arquivo o próprio PID e o do neto e abre uma porta livre. Conferir por PID mais data de criação (evita falso positivo por reuso de PID) e por conseguir abrir a porta. Rodar pelos caminhos: fechar aba, fechar projeto, fechar IDE, taskkill /F no principal.
Limite a declarar: processos lançados destacados de propósito ficam fora.

GT-07 — bloqueante — CA-02.4, CA-02.5, CA-03.9, CA-05.8, CA-G.4, RG-3 (spec.md:60, 61, 99, 155, 277, 285)
Por quê: critérios de desempenho sem definição de medição. "Máquina do Eduardo" não tem CPU, RAM, disco nem modo de energia registrados. Detalhe por critério:
- CA-02.4: "mais de 10 mil entradas" não diz se são filhos diretos (um node_modules real tem cerca de mil diretos). Não há tempo para listar nem método para os 100 ms.
- CA-02.5: "continua respondendo" sem número.
- CA-03.9: 3 s de onde até onde.
- CA-05.8: "saída contínua" sem taxa, "fluido" sem número, sem duração.
- CA-G.4: "utilizável" indefinido; partida fria ou quente; tamanho dos 3 projetos.
Proposta:
1. Registrar a máquina de referência na spec e em cada evidência: modelo, CPU, RAM, disco, na tomada. Medir sobre o build de produção, não o modo de desenvolvimento.
2. Marcas de desempenho padronizadas, lidas pela ponte de teste.
3. Critérios reescritos:
 - CA-02.4: pasta com 20.000 filhos diretos; primeira tela em até 1 s; nenhuma tarefa longa acima de 100 ms durante abertura e rolagem; clique responde em até 100 ms no percentil 95.
 - CA-02.5: ver GT-15.
 - CA-03.9: do clique ao primeiro quadro com conteúdo em até 3 s; nenhuma tarefa longa acima de 200 ms.
 - CA-05.8: 15 terminais a 100 linhas por segundo cada, por 60 s; troca de projeto, da tecla ao primeiro quadro com árvore, abas e terminal do destino, em até 200 ms no percentil 95 de 20 trocas; tecla ao desenho no editor em até 50 ms no percentil 95; memória ao fim dentro de um teto definido.
 - CA-G.4: do início do processo à marca "pronto" (árvore do ativo desenhada e editor aceitando foco); 10 execuções quentes, percentil 90 abaixo de 3 s; partida fria registrada à parte.
4. Testes de desempenho rodam em série, sem repetição automática.

GT-08 — bloqueante por se repetir em 7 critérios — "até 2 segundos" e "1 segundo" (R-02.4, CA-02.3, CA-03.6, CA-10.2, R-10.4, CA-11.2, CA-08.1)
Por quê: não dizem de onde conta nem a tolerância. CA-08.1 ("paro por 1 segundo, então está no disco") falha ou passa conforme a carga da máquina.
Proposta:
- Os 2 s contam do retorno da operação de disco até o elemento na tela; o teste usa espera com sondagem e teto de 2000 ms, nunca sleep fixo.
- Salvamento automático: "gravado entre 1,0 e 2,0 s depois da última tecla".
- O limite inferior (não grava antes de 1 s; cada tecla reinicia a contagem) fica em U com relógio falso; o E só confere o teto.

GT-09 — bloqueante — R-03.4 (spec.md:76), sem critério de aceite
Por quê: é a regra que sustenta a D-012 ("perder texto não salvo é fracasso") e não tem critério. A técnica usual (temporário + renomear) traz efeitos que a spec não trata:
- O temporário na mesma pasta aparece na árvore e dispara observadores de servidores de desenvolvimento.
- Renomear por cima troca permissões e atributos, e substitui um link pelo arquivo.
- Falha quando outro programa mantém o arquivo aberto.
- O próprio salvamento volta pelo observador como "alteração externa".
Proposta de critérios:
(1) Com falha injetada em qualquer ponto da gravação, o arquivo fica byte a byte igual ao anterior ou ao novo, e não sobra temporário.
(2) Salvar 50 vezes seguidas nunca gera aviso de alteração externa, nem recarga, nem perde cursor ou histórico de desfazer.
(3) O temporário nunca aparece na árvore.
(4) Salvar preserva somente-leitura, oculto e o alvo de link.
(5) Duas gravações do mesmo arquivo são enfileiradas (Ctrl+S durante salvamento automático).
(6) Se o usuário digita com a gravação em andamento, a aba continua suja ao terminar.
Teste: I com sistema de arquivos falho injetado + E para (2), (3) e (6). Incluir no "teste do teste" (GT-47).

--- IMPORTANTES ---

GT-10 — importante — R-01.3, CA-01.3 (spec.md:14, 30)
Por quê: só trata caixa e barra final. Chegam à mesma pasta: nome curto 8.3, barras normais, segmentos "..", junção ou link, unidade mapeada ou subst, prefixo \\?\, caminho de rede. Também não diz se pode abrir subpasta ou pasta-mãe de projeto já aberto. Nesse caso o mesmo arquivo fica em duas abas de dois projetos (fere R-03.1) e cada gravação aparece para a outra como alteração externa.
Proposta: comparar pelo caminho real resolvido. Decidir projeto aninhado: recomendo permitir, com critério "o mesmo arquivo aberto em dois projetos se comporta como alteração externa, sem perda".
Teste: U orientado a tabela + E com junção.
Borda rara, fica como risco: pasta com diferenciação de caixa ligada, onde a.txt e A.txt coexistem.

GT-11 — importante — F-01, Erros (spec.md:22-25, 32)
Por quê: três erros sem critério ou com critério parcial.
- "Remover da lista" e "Tentar de novo" não têm critério de efeito.
- "Sem permissão de leitura" não tem critério.
- "Arquivo de estado corrompido" não tem critério, nem diz onde fica a cópia, nem se as configurações (salvamento automático, ícones, layout) também reiniciam. A mensagem só fala da lista de projetos.
Proposta: um critério por erro. Arquivos de estado de exemplo: 0 bytes, JSON truncado, JSON válido com esquema errado (projeto sem caminho, duplicado, cor fora da paleta, nome de 500 caracteres, caminho relativo), versão futura, arquivo somente leitura. Exigir gravação atômica do estado e campo de versão.
Teste: I + E.

GT-12 — importante — F-01 e F-05: pasta removida, renomeada ou unidade desconectada com a IDE aberta (sem regra)
Por quê: a spec só trata a pasta sumida ao reabrir (CA-01.5). Em execução, com abas e terminais abertos, nada é dito. O node-pty mantém a pasta de trabalho travada (visao.md:92, #647), então terminal aberto impede apagar ou renomear a raiz por fora. Sem terminal, a pasta some e ficam abas sujas apontando para o nada.
Proposta de regra: "pasta raiz desaparece -> projeto marcado indisponível em até 2 s, abas mantêm o texto (estado de R-03.8), salvar mostra erro, terminais seguem como estiverem, nada cai". Documentar a trava como comportamento conhecido.
Teste: E sem terminal (renomear a raiz) e com terminal (renomear falha por fora, IDE intacta).

GT-13 — importante — R-02.1, CA-02.1 (spec.md:44, 57)
Por quê:
- "Ordem alfabética sem diferenciar maiúsculas" não define acento, número (arquivo2 e arquivo10) nem nomes com ponto ou sublinhado inicial.
- ".git" some só na raiz ou em qualquer nível? E quando é arquivo (worktree, submódulo)?
- "Ocultos e ignorados aparecem" não está em critério.
- Junções e links na árvore (pnpm; ciclos) não têm regra.
Proposta: fixar a comparação (por exemplo pt-BR, numérica, sem diferenciar caixa) em U com lista de exemplo. Critério com arquivo de atributo oculto, arquivo ignorado e junção cíclica (a árvore não entra em laço, porque só lê ao abrir).

GT-14 — importante — R-02.4, R-02.5, R-02.6 e erro "Acesso negado" (spec.md:47-49, 54)
Por quê: R-02.5 (pastas abertas mantidas ao trocar de projeto), R-02.6 (destaque do arquivo ativo) e o erro "Acesso negado" não têm critério. R-02.6 não diz o que acontece com arquivo dentro de pasta fechada. Faltam bordas do observador: renomear só a caixa, apagar pasta expandida com filhas expandidas, troca de branch que mexe em milhares de arquivos, estouro do buffer de eventos.
Proposta: critérios para cada um. Critério de consistência final: "depois de qualquer rajada, em até 2 s de silêncio, a árvore das pastas abertas é igual à listagem do disco".

GT-15 — importante — CA-02.5 (spec.md:61)
Por quê: npm install real exige rede e registro externo. Não é reproduzível.
Proposta: trocar por programa de teste que cria e apaga 20.000 arquivos em node_modules por 30 s, rodado no terminal do projeto. Oráculo: nenhuma tarefa longa acima de 100 ms, tecla ao desenho em até 50 ms, e a consistência final de GT-14. Um npm install real fica como M registrado.
Decidir também se a IDE observa node_modules inteiro; projeto na raiz de uma unidade ou na pasta do usuário precisa de regra.

GT-16 — importante — R-02.7, CA-02.6 (spec.md:50, 63)
Por quê: a regra lista cerca de 20 tipos e o critério testa 7. Não há precedência: package.json contra JSON, README.md contra Markdown, vite.config.ts contra TypeScript. Não há regra para caixa nem para variantes (.env.local, Dockerfile.dev, App.test.tsx, .yml, .mjs, .ps1).
Proposta: a spec traz a tabela completa nome ou extensão -> tipo, com "nome conhecido vence extensão; comparação sem caixa". U percorre a tabela para as duas famílias; E confere por atributo de dado na árvore e na aba.
R-02.9 (licença conferida) não tem critério: propor verificação automática de arquivo de licenças de terceiros.

GT-17 — importante — R-03.2, CA-03.1 (spec.md:74, 91)
Por quê: 12 linguagens exigidas, uma testada; a tabela extensão -> linguagem não existe.
Proposta: tabela na spec; E parametrizado com um arquivo por linguagem, conferindo token de sintaxe e o nome na barra de status. R-03.12 (linha, coluna e linguagem) não tem critério e precisa definir a coluna com tabulação e emoji.

GT-18 — importante — R-03.3, CA-03.3 (spec.md:75, 93)
Por quê: só CRLF com BOM é testado. Sem regra para:
- fins de linha mistos;
- arquivo sem quebra final (a IDE não pode acrescentar);
- arquivo vazio;
- CR isolado.
"Arquivo novo em pasta sem padrão detectável usa LF" cita um algoritmo de detecção por pasta que não existe, e criar arquivo está fora de escopo.
Proposta: "salvar sem editar produz arquivo idêntico byte a byte" para a matriz {LF, CRLF} x {com BOM, sem BOM} x {com quebra final, sem}, mais vazio e misto. Para misto, decidir: preservar por linha, ou abrir com aviso e gravar no predominante. Recomendo preservar: agentes e git sofrem com diff de arquivo inteiro.
Teste: I por bytes.

GT-19 — importante — R-08.1 contra R-03.6 (spec.md:206, 78)
Por quê: com o salvamento automático ligado, fechar aba, projeto ou IDE dentro do 1 s não está entre os gatilhos de gravação imediata. Grava calado ou pergunta? Também indefinido: ligar o recurso com abas já sujas, desligar no meio da contagem, e se desfazer até o conteúdo salvo deixa a aba limpa.
Proposta: "fechar aba, projeto ou IDE grava as pendentes antes; só pergunta se a gravação falhar ou houver conflito". Um critério para cada caso.

GT-20 — importante — R-03.6, R-05.9, CA-03.5 (spec.md:78, 139, 95)
Por quê: fechar a IDE com abas sujas e comandos em execução: um diálogo ou dois, em que ordem? "Salvar" com falha num dos arquivos fecha ou cancela? Não há regra para desligamento ou logoff do Windows com aba suja, que perde texto. Os caminhos de fechar (X, Alt+F4, barra de tarefas) não estão listados.
Proposta: um diálogo único listando arquivos sujos e terminais ativos; falha ao salvar cancela o fechamento; no encerramento do Windows, tentar gravar e registrar em log. Critério por caminho de fechar.

GT-21 — importante — R-03.7, CA-03.6 (spec.md:79, 96)
Por quê: "mantendo a posição do cursor quando possível" não é objetivo. Não diz o que acontece com o histórico de desfazer após a recarga.
Proposta: "se linha e coluna ainda existem, o cursor fica nelas; senão, no fim da linha mais próxima; a recarga entra no histórico como uma edição".

GT-22 — importante — R-03.7, CA-03.7 (spec.md:79, 97)
Por quê: sem critério para o efeito de "Recarregar do disco" e de "Manter minha versão" (a próxima gravação sobrescreve? nova alteração externa avisa de novo?). O texto da confirmação do Ctrl+S não existe.
Proposta: três critérios, um por ação, com os textos na spec.

GT-23 — importante — R-03.8, CA-03.8 (spec.md:80, 98)
Por quê:
(a) Muitos programas gravam por "apaga e cria" ou por renomeação. A aba piscaria "apagado no disco" em vez de recarregar.
(b) Com o salvamento automático ligado, digitar numa aba "apagada" recria sozinho um arquivo que o agente ou o git removeu.
(c) Arquivo ou pasta renomeados por fora com aba aberta: sem regra.
Proposta: (a) só marcar como apagado se a ausência persistir por 300 ms; (b) "o salvamento automático não recria arquivo apagado; só Ctrl+S"; (c) tratar como apagado.
Teste: E com programa que substitui por renomeação.

GT-24 — importante — R-03.9, R-03.10, CA-03.10, CA-03.13 (spec.md:81, 82, 100, 103)
Por quê:
- "Binário" não tem regra (extensão ou conteúdo? quantos bytes examinados?).
- A ordem entre os testes de tamanho, binário e codificação não está definida (UTF-16 com BOM tem zeros: é binário ou "codificação não suportada"?).
- "5 MB" não diz se são 5.000.000 ou 5.242.880 bytes.
- Linha única muito longa (JSON minificado de 4 MB, abaixo do limite) não tem regra e é o caso que trava editor.
- Somente leitura não diz se localizar e copiar funcionam.
Proposta: fixar a ordem (tamanho -> binário por byte nulo nos primeiros 8 KB -> validade UTF-8 do arquivo inteiro). Bordas de tamanho: exatamente 5 MiB edita; 5 MiB + 1 byte é somente leitura. Critério: "arquivo de 4 MB em uma linha abre em até 3 s sem tarefa longa acima de 200 ms".
Arquivos de exemplo na Parte 4.

GT-25 — importante — F-03 Erros, CA-03.11 (spec.md:87-88, 101)
Por quê: "<motivo>" não tem tabela, então o teste não consegue conferir o texto. "Disco cheio" e "arquivo bloqueado" não têm critério. "Falha ao abrir" não tem critério.
Proposta: tabela código -> texto em pt-BR (acesso negado, arquivo em uso, disco cheio, pasta não existe, caminho longo demais). U com falha injetada para cada um; E com atributo somente leitura e com processo auxiliar segurando o arquivo.

GT-26 — importante — F-04 (spec.md:112-116, 119)
Por quê: R-04.1 (preencher com a seleção) e R-04.2 (Shift+Enter com volta) não têm critério. "1 de 3" depende de onde está o cursor. Faltam bordas: acento, texto vazio, 100 mil ocorrências, arquivo somente leitura grande, Ctrl+F na visualização de Markdown, contagem após recarga externa.
Proposta: "a ocorrência atual é a primeira a partir do cursor; o número é a posição absoluta no arquivo"; critérios para as duas regras; "acento diferencia"; teto de contagem (por exemplo "mais de 9.999").

GT-27 — importante — R-05.2, CA-05.1, D-043 (spec.md:132, 148; decisoes.md:429)
Por quê:
- R-05.2 inteira não tem critério: escolha do shell, perfil carregado, variáveis de ambiente.
- A D-043 exige KAISER_HOME e pwsh no PATH, sem teste.
- O teste do prompt depende do perfil real do usuário (lento, imprime coisas, pode mudar de pasta): instável.
- Nesta máquina o pwsh é só o alias da Store em WindowsApps (saída do "where pwsh"). HIPOTESE: iniciar esse alias pelo node-pty pode falhar ou resolver diferente.
- HIPOTESE: variáveis do próprio Electron vazam para o terminal se não forem filtradas.
Proposta de critérios:
(1) $env:KAISER_HOME no terminal é igual ao da sessão.
(2) Nenhuma variável ELECTRON_* nem NODE_OPTIONS da IDE aparece.
(3) $PSVersionTable confirma pwsh 7 quando instalado.
(4) U do resolvedor de shell com busca injetada: pwsh ausente -> Windows PowerShell.
(5) U confirma que não se passa -NoProfile por padrão.
Estabilização: a suíte usa uma configuração interna (não exposta na interface) de argumentos do shell com -NoProfile. Um único teste de fumaça usa o perfil real, rotulado como dependente da máquina. Conferir a pasta atual por comando com sentinela e caminho real; nunca casar o texto do prompt.
Decidir também: variáveis são capturadas ao abrir a IDE ou a cada terminal.

GT-28 — importante — R-05.3, CA-05.3 (spec.md:133, 150); suspender e retomar; dois monitores
Por quê: só minimizar é testado. Sem regra para janela totalmente encoberta, tela bloqueada, suspensão do Windows e perda do contexto gráfico do terminal (tela preta ao voltar). visao.md:25 cita exatamente sessões que morrem em segundo plano.
Proposta: critério automatizável para perda de contexto gráfico simulada pela ponte de teste ("o terminal volta a desenhar e o buffer está íntegro"). Roteiro M, registrado na evidência: suspender 2 min com comando rodando, bloquear tela, arrastar entre monitores com escalas diferentes, desligar o segundo monitor.

GT-29 — importante — R-05.4, CA-05.4 (spec.md:134, 151)
Por quê: "íntegra, sem texto embaralhado" não é verificável, e não dá para usar Claude Code ou vim na suíte (conta, rede, instalação). "Redimensionado para zero" não tem regra: terminal de projeto em segundo plano mede 0x0; arrastar a divisória até fechar o painel também. HIPOTESE: redimensionar com zero colunas gera exceção.
Proposta:
- Programa de tela cheia de teste (Node, tela alternativa) que desenha moldura e padrão conforme colunas e linhas e redesenha ao redimensionar.
- Oráculo: buffer igual ao esperado para o tamanho atual, e colunas e linhas iguais nos três lados (painel, processo, programa).
- Sequência: trocar de aba, trocar de projeto, redimensionar a janela com o projeto em segundo plano e voltar, minimizar e restaurar, divisória ao mínimo.
- Regra nova: "nunca enviar tamanho menor que 2 colunas por 1 linha; terminal oculto guarda o último tamanho e reajusta ao voltar".
- Um M com Claude Code real.

GT-30 — importante — F-05 Erros, R-05.8 (spec.md:143-145, 138)
Por quê: sem critério para "shell não inicia" + "Tentar de novo" nem para "falha em um terminal não derruba". A arquitetura põe todos os terminais num processo só: se ele cair, todos os terminais de todos os projetos morrem, e a spec não diz o que a interface mostra.
Sem regra para shell lento: estado "iniciando", teclas digitadas antes do prompt, fechar a aba durante a partida (visao.md:92, #1007), tempo limite.
Proposta: critérios para cada um. Teste do processo de terminais morto por taskkill: IDE viva, abas marcadas "encerrado" com a saída preservada, terminal novo funciona. Teste de criar e fechar 20 terminais em sequência rápida sem queda. Shell lento simulado com um Start-Sleep na configuração interna de argumentos.

GT-31 — importante — R-05.10, R-05.11, saída muito rápida (spec.md:140-141)
Por quê:
- R-05.10 (10 mil linhas) não tem critério.
- R-05.11 não diz se 5x3 é teto ou piso. O que acontece no sexto projeto ou no quarto terminal? Terminal encerrado conta?
- Não há regra de contrapressão para saída em rajada, nem de onde fica a saída de projeto em segundo plano.
Proposta:
(1) Após 20.000 linhas numeradas, o buffer tem as últimas 10.000 e a última linha é a esperada.
(2) Com 1 milhão de linhas em rajada, nenhuma tarefa longa acima de 100 ms, Ctrl+C interrompe em até 1 s, memória limitada.
(3) Decidir o comportamento acima de 5x3. Recomendo: sem bloqueio, declarado como não garantido.

GT-32 — importante — R-05.6, CA-05.9 (spec.md:136, 156)
Por quê: de R-05.6 só a cópia tem critério. Faltam colar por Ctrl+Shift+V e botão direito, seleção + Enter, Ctrl+C interrompendo, Ctrl+C com seleção (indefinido), links com Ctrl+clique. Sem regra para colar várias linhas, que executa comandos. A área de transferência é do sistema: o teste atropela a do usuário e não pode rodar em paralelo.
Proposta: um critério por item. Só http e https abrem; outros esquemas não, conferido pelo substituto de shell.openExternal. Seleção feita pela ponte de teste, mais um teste com arrasto real. Linha quebrada visualmente copia sem quebra inserida. Testes de área de transferência em série, lendo pelo processo principal e restaurando o valor.
Critério de segurança: sequências de escape que escrevem na área de transferência ou mudam o título são ignoradas ou tratadas como texto.

GT-33 — importante — CA-05.10 (spec.md:157)
Por quê: a premissa cita emoji e o resultado só cobra acentos. HIPOTESE: no Windows PowerShell 5.1 (o plano B de R-05.2) a saída de programas nativos não é UTF-8 por padrão e os acentos quebram.
Proposta: "o buffer contém exatamente os caracteres emitidos, inclusive emoji de largura dupla, e o cursor fica na coluna certa"; dizer se vale para os dois shells; se sim, a IDE configura a codificação ao iniciar.

GT-34 — importante — R-06.1, R-06.4, CA-06.1, CA-06.4 (spec.md:166, 169, 173, 176)
Por quê:
- As 8 cores não estão na spec. No mockup só achei três cores de projeto na direção C (direcoes-visuais.html:114: #e58f6a, #6fb7d9, #b9a3ee). HIPOTESE, li só por busca.
- "Destaques" e "superfícies tingidas" não são listados.
- CA-06.4 exige 4,5:1 para "ícones". Os ícones de tecnologia têm cor de marca fixa e ficam sobre a aba ativa tingida: 2 famílias x cerca de 20 ícones x 8 cores pode ser impossível.
Proposta: paleta com os 8 valores e os tokens derivados na spec; lista dos pares texto e fundo. U calcula o contraste de todos os pares x 8 cores. Declarar que ícone de tipo de arquivo fica isento ou sobre fundo neutro.
Faltam critérios para R-06.4 (pt-BR): proponho varredura de textos e conferência de que não existe menu padrão em inglês.

GT-35 — importante — R-06.2, R-06.3, CA-06.2 (spec.md:167, 168, 174)
Por quê: R-06.3 (posição da janela, monitor inexistente) não tem critério. Sem mínimos e máximos das divisórias, sem tamanho mínimo da janela, sem regra para estado maximizado, janela minimizada ao fechar, escala de tela diferente e tamanho gravado maior que a tela atual. Arrastar divisória é ação de mouse sem equivalente de teclado, o que fere R-06.4.
Proposta: função pura "calcular limites da janela a partir do gravado e da lista de monitores", testada em U com: monitor removido, coordenadas negativas, maximizado, minimizado ao fechar, parcialmente fora. Critério E: tamanho gravado maior que a janela é limitado. Definir tamanho mínimo (liga com GT-47). Atalho ou setas na divisória focada.

GT-36 — importante — R-06.5, CA-06.5 (spec.md:170, 177)
Por quê:
- Ctrl+Tab não diz a ordem nem o alvo com foco no terminal.
- Só três atalhos têm destino definido dentro do terminal. Se Ctrl+', Ctrl+Tab, Ctrl+1..9, Ctrl+O e Ctrl+, não forem da IDE mesmo no terminal, não há como sair dele pelo teclado.
- Fechar aba de terminal pelo teclado não existe (Ctrl+W vai para o programa), o que fere R-06.4.
- Ctrl+, está em R-08.5 e fora de R-06.5.
- Teclado: Ctrl+' depende do layout. Não foi informado o layout da máquina de referência; o Playwright envia código de tecla e pode passar onde o teclado real falha.
- HIPOTESE: o menu padrão do Electron traz Ctrl+R (recarrega a interface e perde texto não salvo), Ctrl+Shift+I, F11 e zoom.
Proposta: tabela atalho x contexto de foco (editor, árvore, terminal, barra de localizar, diálogo, configurações, visualização) na spec. Atalho para fechar terminal. Layout registrado + M no teclado real. Critério: "Ctrl+R, F5 e Ctrl+Shift+R não recarregam; soltar um arquivo sobre a janela não navega".
Teste do terminal: programa que ecoa os bytes recebidos (Ctrl+S = 0x13, Ctrl+W = 0x17, Ctrl+F = 0x06).

GT-37 — importante — R-07.3, CA-07.1, CA-07.3 (spec.md:188, 191, 194, 196)
Por quê: bordas sem regra.
- Nome de 1 caractere (iniciais?).
- 40 contra 41 caracteres (como se conta, o que acontece ao colar mais; a única mensagem definida é a de vazio).
- Espaços nas pontas.
- Pasta cujo nome começa com ponto ou é a raiz de uma unidade (R-01.4 pede "duas primeiras letras do nome da pasta").
- Acento e emoji nas iniciais.
- Nomes ou cores repetidos entre projetos.
- Nome com marcação HTML: é a entrada real de injeção da v1 (vai para tooltip e barra de título).
R-07.1, R-07.2 (tecla de menu) e o menu de projeto indisponível não têm critério. R-01.4 (cor atribuída, nono projeto, cor liberada ao fechar) também não.
Proposta: critérios de limite (1, 40, 41, só espaços, emoji). Critério: nome "<img src=x onerror=...>" aparece como texto. U da atribuição de cor.

GT-38 — importante — R-08.3, CA-08.5 (spec.md:208, 217)
Por quê: "vejo o erro uma vez" e "não repete em laço" não dizem por quanto tempo. Depois de digitar de novo, tenta de novo? Avisa de novo?
Proposta: "uma tentativa por pausa de digitação; a mensagem aparece na primeira falha e não se repete até uma gravação dar certo ou até Ctrl+S".
Teste: três rajadas de digitação = três tentativas no máximo e um aviso, contados por espião na camada de arquivos.
Faltam critérios para os gatilhos "trocar de projeto" e "perder foco" de R-08.1 e para R-08.5 (Ctrl+, abre; onde abre; como fecha; teclado).

GT-39 — importante — F-09 (spec.md:224-226)
Por quê: não diz se pastas e o ícone genérico seguem a família. Sem regra para mapeamento gravado com identificador que não existe mais. Sem garantia de que as duas famílias têm ícone para todo tipo de R-02.7.
Proposta: U de completude (todo tipo x 2 famílias resolve para arquivo existente). Critério: mapeamento inválido cai no padrão sem erro. Critério: a troca aparece em projeto em segundo plano ao voltar.

GT-40 — importante — F-10 (spec.md:240-244, 247-251)
Por quê:
- Sem critério: HEAD destacado (R-10.1), "a puxar" (R-10.2), "git não encontrado" (R-10.3), R-10.4 para commit feito por fora, R-10.5 (só lê).
- Os textos exatos ("sem pendências", "2 a enviar") não existem.
- A árvore esconde .git, mas a IDE precisa observá-la; em worktree, submódulo ou projeto em subpasta do repositório, a pasta do git fica fora do projeto, o que encosta em RG-2.
- HIPOTESE: git status atualiza o índice e cria index.lock, podendo causar erro nos comandos do agente rodando ao mesmo tempo.
- Estados sem regra: repositório sem commit, sem remoto, upstream apagado, rebase em andamento, "dubious ownership", nome de branch muito longo, git lento ou travado, pedido de credencial.
Proposta: critérios para cada regra, textos fixos e comportamento por estado. Critério de não interferência: a IDE roda o git sem travas opcionais e sem prompt, com tempo limite de 5 s; I confere que os comandos estão numa lista permitida e que o índice não muda.
Teste: I com repositórios gerados por script, remoto local sem rede, e configuração global do git isolada (a identidade, a assinatura e os hooks do usuário não podem vazar para os testes). Caminho do git injetável para "git não encontrado".

GT-41 — importante — R-11.1, R-11.2, CA-11.1 (spec.md:260-261, 265)
Por quê: o critério não cobre link, imagem local, caixa de tarefa, realce no bloco de código nem alteração não salva refletida. Sem regra para: caixa de tarefa clicável ou não, link relativo para outro .md, âncora, extensões aceitas (.markdown, .MD), alternância por teclado (R-06.4), estado da alternância ao trocar de aba, Ctrl+F na visualização, imagem com espaço, "#" ou "%" no nome.
Proposta: ampliar CA-11.1 por DOM (h1, li, table, pre com tokens, a, img carregada, input desabilitado) e acrescentar critérios para os itens acima.

GT-42 — importante — R-11.3, CA-11.3, RG-2 (spec.md:262, 267, 276)
Por quê: o critério testa <script> e imagem da internet. Faltam: atributo onerror, iframe, link javascript:, link file:, style, meta refresh, form, SVG com script, URI data:, imagem com "..", imagem por junção para fora, caminho absoluto e, principalmente, caminho de rede (\\servidor\pasta\x.png). HIPOTESE: caminho de rede dispara conexão que o interceptador de requisições do Chromium não enxerga e expõe credencial do Windows.
Proposta: Markdown malicioso com todos os vetores; oráculo triplo: nenhuma função sentinela executada, nenhuma requisição registrada, nenhuma chamada ao substituto de shell.openExternal. I que recusa caminho de rede na camada de arquivos. Só http e https abrem fora.

GT-43 — importante — RG-1, CA-G.1 (spec.md:275, 282)
Por quê: "sessão completa de uso" e "nenhuma conexão" não têm método. Interceptar requisições da interface não cobre o processo principal nem o que o Chromium faz sozinho. HIPOTESE: corretor ortográfico baixa dicionário e há atualizações de componentes. "Externa" não diz se loopback conta nem exclui os processos dos terminais, que usam rede legitimamente.
Proposta em três camadas:
(1) Em todo E, falha ao fim de cada teste se houve requisição fora do esquema do aplicativo.
(2) Verificação estática: módulos de rede e atualizador proibidos no processo principal e no de terminais.
(3) Uma execução com proxy apontando para um capturador local e resolução de nomes bloqueada; a suíte passa e o capturador fica vazio.
Critério: corretor ortográfico desligado.

GT-44 — importante — RG-2, CA-G.2 e "mensagens validadas" (spec.md:276, 283, 290)
Por quê: o critério cita "..\" e link simbólico. Criar link simbólico no Windows exige modo desenvolvedor ou administrador, então o teste pode nem conseguir montar o cenário. Faltam formas de caminho. Não há critério para:
- validação de cada mensagem entre camadas;
- o terminal (a interface pode pedir pasta de trabalho, executável ou argumentos arbitrários?);
- endurecimento do Electron (isolamento, navegação e janelas novas bloqueadas, permissões negadas).
Conflito com R-02.1: junção para fora aparece na árvore mas não pode abrir, e falta a mensagem.
Proposta: I orientado a tabela na camada de mensagens com: "..", absoluto fora, junção (não exige privilégio), nome 8.3, \\?\, caminho de rede, fluxo alternativo (arquivo.txt:x), nomes de dispositivo (CON, NUL), relativo à unidade (C:foo), caminho de projeto já fechado, caminho de projeto indisponível. Todos recusados com o mesmo erro.
Inventário de canais gerado do código (passo 1 da verificação); cada canal com carga inválida rejeita. "Novo terminal" só aceita identificador de projeto. Mensagem "fora das pastas do projeto" ao abrir junção externa.
Limite a declarar: hardlink para fora não é detectável.

GT-45 — importante — CA-G.3 (spec.md:284)
Por quê: metade do critério não é executável. No Windows, nome de arquivo não aceita "<" nem ">". Tentei criar "a<script>.txt" com Node 24 no scratchpad e falhou com ENOENT; "ok&lt;b.txt" foi criado.
Proposta: trocar o vetor de nome por nomes válidos e hostis (&lt;img src=x onerror=alert(1)&gt;.txt, nome com aspas simples, com {{ }}, com &amp;). Acrescentar os vetores reais da v1: nome de exibição do projeto (GT-37), nome de branch, mensagens de erro com caminho, título de terminal definido por sequência de escape.
Oráculo: nenhuma sentinela executada, e o texto literal presente no DOM.

GT-46 — importante — RG-4, RG-5, CA-G.5 (spec.md:278-279, 286)
Por quê:
- RG-4 não tem critério: local, tamanho e rotação do log; "sem conteúdo de arquivos do usuário"; queda da interface (o texto não salvo se perde? a janela recarrega?); erro não tratado no principal.
- CA-G.5 não diz se a janela minimizada é restaurada nem o que fazer com argumentos (mimic C:\pasta).
Proposta:
(1) Provocar erros com uma sentinela no conteúdo de um arquivo e na saída de um terminal; o log existe, registra o erro e não contém a sentinela.
(2) Derrubar a interface pela API do Electron e definir o esperado. Recomendo: mensagem + recarga, com as abas sujas recuperadas de cópia mantida no processo principal. Se isso estiver fora da v1, declarar a perda como limite conhecido. É risco direto à D-012.
(3) Segundo processo com a mesma pasta de dados sai em até 5 s; a janela existente é restaurada e focada; o total de janelas é 1.

GT-47 — importante — verificacao-entrega.md contra aplicativo desktop (verificacao-entrega.md:7-32)
Por quê: a verificação fala de rotas, banco, migrations, seed, perfis logados, larguras de 360 a 1920 px, erros HTTP, duas abas e fluxos críticos de "dinheiro, permissão, isolamento, estoque". A spec não diz como cada item se traduz. Sem isso, os passos 1, 2, 4, 5 e 6 ficam sem execução definida ou serão dispensados caso a caso, o que afrouxa a verificação.
Proposta: registrar em decisoes.md, com aprovação do Eduardo por tocar a verificação:
- rota = canal de mensagem entre camadas, mais telas e diálogos;
- banco = arquivo de estado + bytes dos arquivos do projeto (todo E confere os dois);
- seed = fundação de dados da Parte 4;
- perfil = único;
- larguras = tamanho mínimo da janela (a definir), 1280 e 1920, com a exceção de rolagem horizontal no editor e no terminal anotada;
- duas abas = segunda instância (RG-5) e mesmo arquivo em dois projetos (GT-10);
- fluxos críticos do passo 6 = não perder texto (GT-01, GT-09, R-03.6), não deixar processo órfão (GT-06), confinamento de caminho (GT-44), Markdown inerte (GT-42).
Qual artefato é testado: build de produção desempacotado, já que instalador está fora de escopo.

GT-48 — importante — nomes e caminhos (F-01, F-02, F-03, F-05, F-07, F-11; sem regra)
Por quê: nenhum critério usa nome com acento, espaço ou caractere especial, nem caminho acima de 260 caracteres. Pontos de quebra prováveis:
- Pasta de trabalho do terminal: "[" e "]" são curingas no PowerShell se a pasta for passada por comando; caminho longo. HIPOTESE.
- Endereço de imagem no Markdown: "#" e "%" precisam de codificação.
- Explorer e git com caminho longo.
- "é" composto e decomposto são nomes diferentes no disco.
Proposta: um projeto de exemplo "hostil" (Parte 4), e rodar sobre ele os critérios CA-01.1, CA-02.1, CA-03.2, CA-05.1, CA-07.4, CA-10.1 e CA-11.1. Regra para caminho longo: funciona ou mostra mensagem clara, sem queda.

--- MENORES ---

GT-49 — menor — decisoes.md:407 (D-041)
Por quê: a decisão diz que a pasta passa a ser C:\Users\hiper\Desktop\projetos\mimic. Ela não existe; os docs estão em C:\Users\hiper\Desktop\projetos\ide. Afeta o comando do README e caminhos absolutos de teste.
Proposta: renomear antes da fundação ou corrigir a D-041.

GT-50 — risco, não achado — D-020 (Decidido por: Eduardo)
O salvamento automático a 1 s grava estados intermediários quebrados e dispara servidores de desenvolvimento a cada pausa. É decisão dele; fica só registrado. A suíte deve ter um teste com um observador externo contando gravações: uma por pausa.

======================================================================
PARTE 3 — REGRAS SEM CRITERIO DE ACEITE
======================================================================

Total ou parcialmente sem critério, com o gap onde está a proposta:
- F-01: R-01.4 cor e iniciais (GT-37). Erros "sem permissão" e "estado corrompido" (GT-11).
- F-02: R-02.1 ocultos e ignorados (GT-13). R-02.5, R-02.6, erro "Acesso negado" (GT-14). R-02.9 licença (GT-16).
- F-03: R-03.4 (GT-09). R-03.5 contagem com mais de um arquivo. R-03.3 para LF e sem BOM (GT-18). R-03.7 efeito das ações (GT-22). R-03.11 refazer e Ctrl+W. R-03.12 (GT-17). Erros "falha ao abrir", disco cheio, arquivo bloqueado (GT-25).
- F-04: R-04.1 preenchimento pela seleção, R-04.2 Shift+Enter (GT-26).
- F-05: R-05.2 (GT-27). R-05.5 terminal acompanha o painel (GT-29). R-05.6 exceto cópia (GT-32). R-05.7 caminho sem confirmação e "Cancelar". R-05.9 texto da confirmação (GT-20). R-05.10, R-05.11 limites (GT-31). Erros "shell não inicia" e "falha isolada" (GT-30).
- F-06: R-06.2 layout, R-06.3 (GT-35). R-06.4 pt-BR (GT-34).
- F-07: R-07.1, R-07.2 tecla de menu, limite de 40 (GT-37).
- F-08: R-08.1 gatilhos "trocar de projeto" e "perder foco"; R-08.5 (GT-38).
- F-09: R-09.2 lista mostra o ícone atual (GT-39).
- F-10: R-10.1 HEAD destacado, R-10.2 "a puxar", R-10.3 "git não encontrado", R-10.5 (GT-40).
- F-11: R-11.1 itens fora do critério, R-11.2 não salvo (GT-41). R-11.3 links externos e imagem fora do projeto (GT-42).
- Gerais: RG-4 inteiro (GT-46). RG-1 "sem atualização automática" (GT-43). RG-2 "interface sem acesso direto" e "mensagens validadas" (GT-44).

======================================================================
PARTE 4 — O QUE E INSTAVEL DE TESTAR, COMO ESTABILIZAR, E DADOS DA FUNDACAO
======================================================================

Como estabilizar

- Terminal: nunca esperar por tempo fixo nem casar texto de prompt; esperar sentinela impressa por programa de teste. Ler pelo buffer via ponte de teste, não por captura de tela. Shell da suíte com -NoProfile (GT-27). Programas de teste em Node, sem rede.
- Foco: não depender do foco do sistema, salvo em testes rotulados. Salvamento automático desligado por padrão na suíte (GT-04).
- Tempo: limites inferiores em U com relógio falso; tetos em E com sondagem. Desempenho em série, sem repetição automática, na máquina registrada.
- Instabilidade: na verificação de entrega, rodar os grupos de terminal, observador e tempo com repetição (5 vezes cada) e zero repetição automática em falha. Falha em 1 de 5 é achado.
- Independência: cada teste recebe cópia nova do projeto de exemplo em pasta temporária, pasta de dados própria e porta própria. Comparar caminhos pelo caminho real. O encerramento global falha se sobrar processo pwsh ou node marcado com a variável da execução; isso também flagra órfãos fora dos testes dedicados.
- Área de transferência e Explorer: em série; Explorer e navegador sempre por substituto, com um M cada.
- Não automatizável nesta máquina: suspender e retomar, segundo monitor real, desligamento do Windows, teclado físico. Vai para o roteiro manual com registro na evidência; não pode sumir da matriz.

Dados que a fundação precisa criar (por script, nunca à mão)

1. Projeto "básico": pastas e arquivos com caixa mista, acentos e números para a ordenação; .git; arquivo oculto; arquivo ignorado; pasta vazia; um arquivo por linguagem de R-03.2; um arquivo por linha da tabela de ícones.

2. Projeto "arquivos em cada estado":
 - UTF-8 nas combinações LF ou CRLF, com ou sem BOM, com ou sem quebra final;
 - fins de linha mistos; CR isolado; vazio;
 - exatamente 5 MiB; 5 MiB + 1 byte; 6 MB;
 - 4 MB em linha única;
 - ISO-8859-1; UTF-16 LE com BOM; UTF-8 com um byte inválido depois de 1 MB;
 - PNG; binário sem extensão; texto com extensão .png; byte nulo depois dos primeiros 8 KB;
 - arquivo com atributo somente leitura;
 - arquivo preso por processo auxiliar;
 - pasta com leitura negada, com limpeza garantida das permissões ao fim.

3. Projeto "grande": pasta com 20.000 filhos diretos; gerador de rajada (cria e apaga 20.000 arquivos); árvore funda.

4. Projeto "hostil": nome de pasta com espaço, acento, "#", "%", "&", "[ ]", aspas simples e emoji; arquivos com esses nomes e com "&lt;img onerror&gt;"; caminho acima de 260 caracteres; junção para dentro, junção para fora e junção cíclica; pasta com nome iniciado por ponto.

5. Repositórios git (configuração global isolada, remoto local): sem git; sem commit; main publicada e em dia; branch só local; 2 a enviar; 1 a puxar após fetch; HEAD destacado; upstream apagado; rebase em andamento; worktree (.git como arquivo); projeto em subpasta do repositório.

6. Markdown: um arquivo com todos os elementos de R-11.1 e imagem local; um malicioso com todos os vetores do GT-42.

7. Programas de terminal:
 - imprime uma linha numerada por segundo;
 - rajada de N linhas;
 - tela cheia determinística que redesenha ao redimensionar;
 - servidor HTTP em porta livre que grava PID próprio e do neto, direto e via npm -> cmd -> node;
 - eco de bytes recebidos;
 - emissor de acentos, emoji, HTML e sequências de escape;
 - processo que dorme N segundos.

8. Arquivos de estado da IDE: vazio; 3 projetos; 5 projetos; 9 projetos (repetição de cor); um projeto com pasta inexistente; os corrompidos do GT-11; posição de janela em monitor inexistente; mapeamento de ícone inválido; salvamento automático desligado.

9. Montador de cenário: abas e terminais não persistem, então é preciso um roteiro que leve a IDE a cada estado para o rastreador e as capturas:
 - projeto: ativo, em segundo plano com comando, indisponível;
 - aba: limpa, suja, em conflito, apagada, somente leitura por tamanho, somente leitura por codificação, binária, com erro de gravação;
 - terminal: iniciando, parado, executando, encerrado, falha ao iniciar;
 - cada diálogo aberto.