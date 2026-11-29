# Mimic — rascunho de spec: F-20 e F-21

Estado: RASCUNHO, 2026-11-28, para a aprovação do Eduardo. Quando aprovado, as duas seções entram em `docs/produto/spec.md` depois de "Alterações em regras vigentes (F-19)", e as alterações de cada uma substituem os textos das regras que elas mudam. Fontes: a auditoria de arquitetura de F-19 ("Continuar 2", 2026-11-28, cenários A a R), as pesquisas sobre as sessões do Claude Code e sobre a sessão entre máquinas (mesma data) e as palavras do Eduardo de 2026-11-28.

Numeração: F-20 é a fatia 21 e F-21 é a fatia 22 no manifesto (D-310). Os números das decisões (D-319 a D-323) são provisórios: a tarefa 1 de cada plano os registra em `decisoes.md` com o número livre seguinte.

Exigência que manda em todas as regras abaixo, nas palavras do Eduardo: "o mais importante é não perder o contexto das sessões do Claude". Onde uma regra pode errar para um lado ou para o outro, erra para o lado de guardar o ponteiro da sessão e de não escrever por cima de nada.

---

## F-20 — Continuar como no VS Code

Decisões: D-319 (Eduardo), D-320 (Claude), sobre D-307, D-308, D-309, D-311 e D-314. Fatia 21. Depende de F-19 (fatia 20), que continua valendo com as alterações do fim desta seção.

Palavras do Eduardo (2026-11-28): "é pra ser algo natural: quando abrimos um VS Code após fechar, ele abre exatamente os arquivos onde paramos; vai ser a mesma coisa, só que com abas de terminais, e rodando já claude --resume na sessão correta, pegando contexto".

### Decisões

- **D-319 — "Continuar como no VS Code"** (Decidido por: Eduardo, nas palavras acima; a interpretação abaixo é do controlador e vai a ele com a spec).
  - As abas do editor voltam: os mesmos arquivos, a aba ativa, o cursor e a rolagem.
  - As abas de terminal voltam com o texto que estava na tela, como no VS Code. **Reverte a C4 da D-307** ("o texto que estava na tela não volta; nada da saída do terminal vai ao disco"), que foi decisão dele.
  - O Claude retoma sozinho, na sessão certa e na pasta certa (a subpasta ou o worktree onde ele rodava), com a conta certa.
  - Programa que não é o Claude nunca roda de novo sozinho (a C3 da D-307 continua): a aba oferece o botão "Rodar de novo: <comando>".
  - As conversas do painel do Kaiser também continuam (D-267), com a mesma durabilidade dos outros dados.
- **D-320 — forma técnica do Continuar 2** (Decidido por: Claude; os itens marcados "vetável" vão ao Eduardo com a spec).
  - O texto da tela vai a disco só cifrado pela proteção de dados do Windows (`safeStorage`), até 256 KiB por aba, configurável; sem a proteção disponível, nada é gravado. A opção "Guardar o texto dos terminais" vem **ligada** por padrão, porque é o comportamento do VS Code (vetável).
  - A pasta da sessão é guardada relativa à raiz do projeto e confinada como em RG-2; a conta do Claude é guardada pelo identificador, nunca pelo caminho.
  - Com dois Claudes no console da aba, vale o mais externo (o de criação mais antiga), não o mais recente.
  - "Uma aba viva por sessão" no lugar de "uma retomada por partida"; a retomada que falha não esquece a sessão; fechar uma aba com sessão leva a sessão a "Sessões fechadas", de onde ela pode voltar.
  - O comando que estava rodando vem da integração de shell do PowerShell provada na D-305 (marcas 633 com nonce), guardado num arquivo cifrado à parte, nunca em `terminais.json`.
  - As conversas e os ponteiros do Kaiser passam ao `Armazem` (D-049), com a conta de origem.

### Vocabulário

- **Sessão do Claude da aba**: o `sessionId` do Claude que é dono da aba (R-20.11), com a pasta da sessão e a conta da sessão.
- **Pasta da sessão**: o `cwd` do arquivo de sessão do Claude, guardado como caminho relativo à raiz do projeto ("" é a raiz).
- **Conta da sessão**: a pasta de configuração do Claude efetiva no ambiente da aba, guardada como `"sistema"` (sem `CLAUDE_CONFIG_DIR`, a pasta `%USERPROFILE%\.claude`) ou como o id de uma conta do Mimic (D-277).
- **Sessão pendente**: sessão guardada numa aba que ainda não foi retomada nesta execução.
- **Sessões fechadas**: por projeto, as últimas 20 sessões cujas abas foram fechadas ou cujas sessões foram trocadas por outra, da mais recente para a mais antiga.
- **Texto guardado da aba**: o fim da saída do terminal, cifrado, repetido na aba quando ela volta.
- **Comando interrompido**: a última linha de comando que a integração de shell viu começar e não terminar numa aba.

### Regras

Retomada do Claude que nunca esquece:

- R-20.1 Conferência do Claude Code real (lacuna declarada, abaixo): o código desta fatia só começa depois das provas P-20.1 a P-20.10, com o resultado registrado como "Fato" numa decisão. Resultado que contradiz uma regra desta seção volta ao Eduardo antes de seguir.
- R-20.2 Sinal de saúde: quando há no console de uma aba um processo cuja imagem é `claude.exe`, ou `node.exe` com o `claude` resolvido nos argumentos de partida conhecidos pelo vigia, e nenhum arquivo de sessão válido aparece em 10 segundos, o Mimic registra `terminais.sessao-nao-encontrada` (contagem) e mostra uma vez por execução, na linha "Continuar de onde parei" das configurações, "Esta versão do Claude Code não informa a sessão; as sessões não serão retomadas". O aviso some quando um arquivo válido aparece.
- R-20.3 A retomada que falha não esquece: se o Claude retomado não aparece no console em 15 segundos ou sai em menos de 10 segundos (sessão não achada, login expirado, Claude em atualização, Ctrl+C), a sessão continua guardada e a aba mostra a faixa "A sessão do Claude não foi retomada" com "Tentar de novo", "Escolher sessão do Claude" e "Esquecer a sessão" (pede "Esquecer a sessão do Claude desta aba? Ela vai para Sessões fechadas."). A sessão sai da aba só por "Esquecer a sessão", por fechar a aba ou por outra sessão que fica dona da aba (R-20.11); nos três casos vai para "Sessões fechadas". A máquina de estados de F-19 que limpava a sessão 3 segundos depois de uma retomada sem processo deixa de existir.
- R-20.4 Uma aba viva por sessão: a retomada automática acontece no máximo uma vez por sessão e por partida (evita laço); a retomada manual ("Retomar sessão do Claude", "Tentar de novo", "Sessões fechadas") vale sempre que nenhuma aba viva do Mimic tem aquela sessão como dona. Se uma aba viva já tem a sessão, o pedido ativa essa aba em vez de abrir outra. Duas abas vivas nunca têm a mesma sessão (o Claude Code avisa que duas retomadas da mesma sessão escrevem no mesmo arquivo e perdem mensagens).
- R-20.5 Faixa da sessão pendente: a faixa "Esta aba tinha uma sessão do Claude" não some quando algo roda na aba (o ajudante do prompt, `git status`); some só pela retomada, por "Dispensar" (a sessão continua guardada e o menu continua oferecendo) ou por "Esquecer a sessão". O menu da aba tem "Retomar sessão do Claude" enquanto houver sessão pendente e "Escolher sessão do Claude" sempre.
- R-20.6 Claude novo numa aba com sessão pendente: a sessão pendente não é apagada sem aviso; ela vai para "Sessões fechadas" e a aba mostra por 10 segundos o aviso flutuante "A sessão anterior desta aba foi para Sessões fechadas", com "Retomar a anterior".
- R-20.7 "Sessões fechadas": no menu do "+" das abas de terminal, "Retomar sessão fechada" lista as sessões fechadas do projeto (nome falado e texto: "Sessão do Claude de <data e hora>, aba <n>, <pasta da sessão ou "raiz">"), no máximo 20, a mais antiga sai primeiro. Escolher abre uma aba nova com a retomada (vale R-20.4 e a confiança de R-19.6). Fechar o projeto não esquece a lista; "Remover da lista" esquece.
- R-20.8 "Escolher sessão do Claude": abre o shell da aba de novo com `claude --resume` sem id (a lista do próprio Claude Code, da pasta), pelo mesmo comando montado de R-19.6, só em projeto com confiança. Aparece no menu da aba, na faixa "rodava" de aba sem sessão e na faixa de R-20.3. É a rede de segurança para a queda de energia nos primeiros segundos do Claude, antes de o arquivo de sessão ser lido.
- R-20.9 Descongelar não limpa: quando o desligamento do Windows é cancelado (D-314) e o dono de uma sessão saiu enquanto o arquivo estava congelado, a sessão não é limpa; a aba fica com a sessão pendente e a faixa de R-20.5.
- R-20.10 Pasta da sessão: o Mimic lê também o campo `cwd` do arquivo de sessão (até 1024 caracteres) e guarda a pasta relativa à raiz do projeto, depois de conferir pelo caminho real que ela fica dentro do projeto (mesma função de RG-2: recusa `..`, junção para fora, outra unidade, UNC e prefixo de dispositivo). `cwd` fora do projeto guarda `""` e registra `terminais.pasta-fora-do-projeto`. Na retomada, o shell da aba nasce na pasta da sessão, conferida de novo pelo caminho real no momento da partida; pasta que não existe mais ou que falha na conferência faz o shell nascer na raiz, com a faixa "A pasta <pasta> não existe mais; a sessão foi retomada a partir da raiz do projeto". Nada roda fora do projeto.
- R-20.11 Dono da aba: entre os processos do console da aba com arquivo de sessão válido (R-19.3), o dono é o de criação mais antiga (o Claude mais externo). Um `claude -p` filho, um hook ou um `!claude` dentro do Claude interativo nunca troca a sessão da aba. A troca para outro processo acontece só quando o dono sai do console; a troca de `sessionId` no mesmo processo (`/clear`, `/resume`) continua valendo no tique seguinte (R-19.3).
- R-20.12 Conta da sessão: o Mimic lê o arquivo de sessão na pasta de configuração efetiva do ambiente que ele montou para a aba (`CLAUDE_CONFIG_DIR` posta pelo Mimic, ou herdada do Mimic, ou `%USERPROFILE%\.claude`), guarda a conta como em "Vocabulário" e retoma com o mesmo `CLAUDE_CONFIG_DIR`. A conta que não existe mais no Mimic deixa a sessão guardada e mostra a faixa "Esta sessão era de uma conta do Claude que saiu do Mimic", com "Escolher sessão do Claude" e "Esquecer a sessão". `CLAUDE_CONFIG_DIR` definida só dentro do shell da pessoa (perfil, alias) fica como lacuna declarada.
- R-20.13 Prazo de limpeza do Claude Code: o Claude Code apaga sessões paradas há mais dias que `cleanupPeriodDays` (padrão 30). Para cada sessão guardada (pendente ou em "Sessões fechadas"), o Mimic confere só a data de modificação do arquivo da conversa (`<pasta da conta>\projects\<pasta codificada>\<uuid>.jsonl`, sem abrir) e o número `cleanupPeriodDays` de `<pasta da conta>\settings.json` (só esse campo; inteiro de 1 a 36500; ausente ou inválido vale 30). Faltando 5 dias ou menos, a faixa da aba e a linha de "Sessões fechadas" mostram "O Claude Code apaga esta sessão em <n> dias se ela não for usada". Arquivo que já não existe mostra "O Claude Code já apagou esta sessão" e a sessão sai da aba para "Sessões fechadas" marcada assim. O Mimic nunca escreve nas configurações do Claude Code.
- R-20.14 `terminais.json` formato 2 (migração do formato 1 com a cópia `.v1`, D-049): `{ versaoEsquema: 2, projetos: { [projetoId]: { abaAtiva: number | null, abas: [{ numero, sessaoClaude: { id: string, pasta: string, conta: string } | null, rodando: boolean }], naoVoltaram: [mesmo formato de aba], sessoesFechadas: [{ id, pasta, conta, fechadaEm: string (ISO UTC), numero }] } } }`. `id` com a expressão de uuid de R-19.1; `pasta` relativa, até 1024 caracteres, sem caractere de controle, revalidada na leitura e na partida; `conta` é `"sistema"` ou um id de conta do Mimic (`^[a-z0-9-]{1,64}$`); o resto como R-19.1. Nada da saída, da linha de comando ou do título vai a este arquivo; a pasta da sessão vai, só relativa.
- R-20.15 Abas acima de 20: as abas além da 20ª vão para `naoVoltaram`, com as sessões delas, e a faixa de R-19.7 ganha "Abrir as outras N", que abre as próximas (no máximo 20 de cada vez, sob a mesma regra de retomada). Elas só são esquecidas por "Dispensar" com a confirmação "Esquecer as N abas que não voltaram? As sessões do Claude delas vão para Sessões fechadas."
- R-20.16 Durabilidade de `terminais.json`: leitura que falha por erro passageiro (EBUSY, EPERM) na partida tenta de novo em segundo plano, 5 vezes em 30 segundos, sem atrasar a partida; enquanto isso a restauração espera e nada é gravado por cima. Esgotadas as tentativas, vale R-19.9 e as configurações mostram "As abas desta execução não serão guardadas: <motivo>". A cópia boa (`.bak`) de `terminais.json` é renovada a cada 5 minutos com o último conteúdo gravado com sucesso, além da leitura da partida.
- R-20.17 Desligar "Continuar de onde parei" pede "Esquecer as abas e as N sessões do Claude guardadas?" (foco em "Cancelar"); só a confirmação esvazia (R-19.8).

Abas do editor:

- R-20.18 O que fica guardado: `editores.json` (Armazem, D-049), formato 1: `{ versaoEsquema: 1, projetos: { [projetoId]: { abaAtiva: number | null, abas: [{ caminho: string, fixada: boolean, cursor: { linha: number, coluna: number }, primeiraLinha: number }] } } }`. `caminho` relativo à raiz, até 1024 caracteres, normalizado e revalidado pelo confinamento de D-050 na leitura e na abertura; até 50 abas por projeto (as excedentes não são gravadas); números inteiros de 0 a 10.000.000. Nada do conteúdo do arquivo vai a este arquivo. Vale o mesmo `projetoId` desconhecido de R-19.1.
- R-20.19 Quando grava: a interface manda a fotografia do projeto (`editores.estado`) 1 segundo depois de cada mudança (aba aberta, fechada, movida, ativada, fixada; cursor ou rolagem parados por 1 segundo), e na hora no `query-session-end`, no `before-quit` e no "Reiniciar" (como R-13.3); o principal valida e funde por projeto; o arquivo reflete a mudança em até 2,5 segundos. Congela junto com `terminais.json` (R-19.4).
- R-20.20 Partida: as abas de cada projeto aparecem na hora, na ordem, só com nome e ícone; só a aba ativa do projeto ativo lê o disco na partida (RG-3 continua valendo); as outras leem quando ganham foco. Arquivo que não existe mais sai da lista e o projeto mostra a faixa dispensável "N arquivos que estavam abertos não existem mais"; arquivo acima de 60 MiB não abre (CA-C.8); cursor e rolagem seguem a lógica de CA-C.7 (fora do fim, vai ao fim). Nenhuma aba restaurada fica suja.
- R-20.21 F-13 continua igual (cópia a cada 5 segundos, diálogo "Há texto não salvo"). "Recuperar" de um arquivo cuja aba voltou deixa essa aba suja, no mesmo lugar, em vez de abrir outra. Nada é gravado no arquivo sem Ctrl+S.
- R-20.22 A opção "Continuar de onde parei" vale também para as abas do editor; o apoio passa a "Ao abrir o Mimic, voltam as abas do editor e de terminal, e as sessões do Claude são retomadas. Desligar esquece as abas guardadas." Desligar esvazia também `editores.json`.

Texto da tela:

- R-20.23 O que fica guardado: o fim da saída de cada aba de terminal (o `BufferCircular` do processo de terminais), até o limite configurado (padrão 256 KiB por aba; 64 KiB, 256 KiB ou 1 MiB), em `rolagem\<projetoId>\<numero>.bin`, cifrado pela `Cifra` (`safeStorage`), por temporário, `fsync` e renomeação. Fica de fora: a aba cujo dono é um Claude (a retomada redesenha a conversa) e o trecho escrito na tela alternativa (vim, less, programas de tela cheia).
- R-20.24 Quando grava: a cada 60 segundos, só as abas cuja saída mudou, e no congelamento (R-19.4), com prazo de 1 segundo, depois de `terminais.json` e sem atrasá-lo; a queda de energia perde no máximo os últimos 60 segundos de saída. Fechar a aba apaga o arquivo dela; fechar o projeto, não; "Remover da lista" apaga.
- R-20.25 Repetição segura: o texto guardado passa por um filtro de lista permitida antes de ir à aba: texto imprimível, CR, LF, TAB, BS, SGR (`CSI … m`) e apagar linha (`CSI K`). Sai todo o resto: OSC (títulos, área de transferência, links, marcas 133 e 633), DCS, APC, consultas (DSR, DA), modos DECSET (mouse, colagem entre colchetes, tela alternativa) e movimento de cursor. A interface escreve o texto filtrado com as respostas do terminal desligadas (nenhuma tecla nem resposta vai ao shell durante a repetição), depois um reset de SGR e a linha esmaecida "── Saída de antes de fechar (<dd/mm>, <HH:MM>) ──"; só então liga o shell novo.
- R-20.26 Opção "Guardar o texto dos terminais" (R-08.5), ligada por padrão (D-320, vetável), com o apoio "Fica cifrado neste usuário do Windows. Senhas e tokens que apareceram na tela também ficam guardados." e o seletor do limite por aba. Desligar pede "Apagar o texto guardado de N abas?" e apaga a pasta `rolagem`. Com a proteção de dados do Windows indisponível, nada é gravado, a opção fica desabilitada com "Indisponível: a proteção de dados do Windows não respondeu" e nada vai a disco em claro. Arquivo que não decifra (senha do Windows trocada pelo administrador, outro usuário) é apagado sem aviso e a aba volta sem texto.

Programas que estavam rodando:

- R-20.27 Integração de shell (D-305): no PowerShell 7 e no 5.1, por comando embutido (sem `.ps1`), envolvendo o `prompt` existente depois do perfil; as marcas A e B vão dentro da string devolvida pelo `prompt` (ajuste da D-305); C, D e E (linha de comando) e P (`Cwd`) levam o nonce da aba, passado por variável que o script apaga; marca sem o nonce certo é ignorada. A linha de comando e a pasta vão só do processo de terminais ao principal, nunca à interface nem ao log. Sem as marcas (cmd, bash do Git, perfil que redefine o `prompt` depois), nada é capturado e vale a faixa "rodava" de R-19.7.
- R-20.28 Comando interrompido guardado: por aba, a última linha vista em E sem D, até 1 KiB, numa linha só e sem caractere de controle (senão não é guardada), com a pasta de P relativa e confinada (R-20.10); linha que começa por espaço não é guardada (convenção do `ignorespace`); a aba cujo dono é um Claude não guarda. Fica em `continuar-cifrado.bin` (cifrado pela `Cifra`, Armazem dentro da cifra), nunca em `terminais.json`; sem a proteção de dados, não é guardado.
- R-20.29 "Rodar de novo: <comando>": a faixa "Algo estava rodando nesta aba quando o Mimic fechou" ganha o botão "Rodar de novo: <comando>" (cortado em 40 caracteres com reticências; o comando inteiro na dica e no nome falado), habilitado só com o prompt pronto (marca A ou B vista no shell novo) e em projeto com confiança (RG-2, R-15.8); sem confiança, o botão fica desabilitado com "Confie na pasta para rodar comandos dela". O clique escreve a linha no terminal como colagem entre colchetes, seguida de Enter. Nunca roda sem o clique; a faixa e o botão somem quando a pessoa roda outra coisa ou dispensa.

Conversas do painel do Kaiser:

- R-20.30 Ponteiros: `kaiser-sessoes.json` passa ao `Armazem` (`versaoEsquema` 1, `.bak`, `fsync`, D-049), com migração do mapa plano atual: `{ versaoEsquema: 1, conversas: { [conversaId]: { sessao: uuid, conta: "sistema" | idDaConta } } }`, até 300 entradas. Arquivo ilegível recupera do `.bak`; nunca vira `{}` gravado por cima do que estava no disco.
- R-20.31 Conversas: saem do `localStorage` da interface para `kaiser-conversas.json` (Armazem), pelo principal, com canal validado; até 60 conversas e 512 KiB por conversa (passando disso, saem as mensagens mais antigas e a conversa mostra no topo "Mensagens antigas desta conversa ficam no histórico do Claude"). A migração do `localStorage` roda uma vez só e apaga o que migrou. Na partida voltam a conversa aberta e a rolagem do painel.
- R-20.32 Conversa interrompida: a conversa que estava respondendo quando o Mimic fechou continua "interrompido" (D-267) e ganha o botão "Continuar", que manda "continue" pela mesma sessão; nunca é automático (gastaria limite).
- R-20.33 Conta do Kaiser: a pergunta seguinte de uma conversa vai pela conta em que ela nasceu enquanto essa conta existir, mesmo que a conta ativa tenha mudado; conta que saiu mostra na conversa "Esta conversa era de uma conta do Claude que saiu do Mimic" e a pergunta seguinte começa uma sessão nova na conta ativa, com o aviso.

Privacidade e log:

- R-20.34 Em claro na pasta de dados ficam só: as listas de abas, os números, os caminhos relativos dos arquivos do editor, cursor e rolagem, a pasta relativa e a conta da sessão do Claude e os ids de sessão. Texto da tela e comando interrompido só cifrados. Conteúdo de arquivo só em F-13.
- R-20.35 Log (só códigos e contagens, nunca uuid, caminho, comando ou conteúdo): os de R-19.10, mais `terminais.sessao-nao-encontrada`, `terminais.retomada-falhou`, `terminais.pasta-fora-do-projeto`, `terminais.leitura-adiada` (tentativa), `editores.restaurados` (abas por projeto), `rolagem.gravada` (abas, bytes), `rolagem.descartada` (motivo: decifrar, sem-cifra), `kaiser.migrado`.

### Erros

- Proteção de dados indisponível → texto da tela e comando não são guardados; a opção mostra o motivo (R-20.26).
- Arquivo cifrado que não decifra → apagado; a aba volta sem texto; `rolagem.descartada`.
- Pasta da sessão inexistente ou fora do projeto → retomada na raiz com a faixa (R-20.10).
- Retomada que não sobe → faixa de R-20.3; a sessão fica.
- Conta da sessão que saiu → faixa de R-20.12; a sessão fica.
- Arquivo do editor apagado, movido ou acima de 60 MiB → sai da lista com a faixa (R-20.20).
- `editores.json`, `terminais.json`, `kaiser-sessoes.json` ou `kaiser-conversas.json` ilegível → D-049 (cópia boa, campo inválido ao padrão, aviso só se nada for recuperável).
- Disco cheio ao gravar o texto da tela → o texto daquela aba não é atualizado; aviso único "Não foi possível guardar o texto dos terminais: disco cheio"; as listas continuam gravando.

### Critérios de aceite

Apoio (o de CA-19.x, mais): o substituto do Claude grava também `cwd` (a pasta em que nasceu) e grava o arquivo de sessão na pasta de `CLAUDE_CONFIG_DIR` quando ela vem no ambiente; com `<USERPROFILE>\claude-exigir-pasta`, `--resume <id>` só aceita a sessão se nascer na pasta registrada para ela (senão escreve "No conversation found with session ID: <id>" e sai com 1), imitando o caso de perda da auditoria (A); com `claude-falhar`, sai com 1 logo ao subir; com `claude-sem-arquivo`, roda sem gravar o arquivo de sessão; `claude -p` grava arquivo de sessão próprio (o pior caso de P-20.6); `--resume` sem id registra a chamada e fica rodando. Proteção de dados: a `Cifra` real no artefato de teste e, com `MIMIC_TESTE_SEM_CIFRA=1`, uma `Cifra` indisponível. Relógio controlável do artefato de teste para os prazos de 10, 15, 60 s e 5 dias. `matar()` e pasta pessoal temporária como em F-19. O shell dos testes é o pwsh real sem perfil (CA-C.10), com a integração de shell injetada.

- CA-20.1 (P-20.x): a decisão com o "Fato" das provas existe em `decisoes.md` antes do primeiro commit de código da fatia, com cada prova de R-20.1 respondida ou declarada como lacuna (conferência do meta sobre o índice do plano).
- CA-20.2 @terminal: com `claude-sem-arquivo`, um Claude no console por 10 s gera `terminais.sessao-nao-encontrada` no log, sem uuid, e o aviso nas configurações; um arquivo válido depois tira o aviso.
- CA-20.3 @terminal: sessão guardada; `claude-falhar`; ao abrir, a aba mostra "A sessão do Claude não foi retomada"; `matar()` e reabrir: `terminais.json` ainda tem a sessão e a faixa volta; "Tentar de novo" sem o sinal retoma com `--resume <aquele uuid>`.
- CA-20.4 @terminal: com a sessão retomada, derrubar o processo de terminais e "Tentar de novo" oferece "Retomar sessão do Claude"; retomar pelo menu com a sessão já viva noutra aba ativa essa aba e não chama o substituto de novo; em nenhum momento duas abas vivas têm a mesma sessão (conferido pela ponte de teste a cada mudança).
- CA-20.5 @terminal: projeto sem confiança, sessão pendente; um programa breve roda na aba (simulando o ajudante do prompt): a faixa e o item do menu continuam; rodar `claude` (sessão nova) na aba leva a anterior para "Sessões fechadas" e "Retomar a anterior" a retoma (depois de confiar).
- CA-20.6 @terminal: fechar uma aba com sessão; "Retomar sessão fechada" lista a sessão e retoma com `--resume <uuid>` numa aba nova; 21 sessões fechadas deixam 20, sem a mais antiga; reabrir o Mimic mantém a lista.
- CA-20.7 @terminal: "Escolher sessão do Claude" chama o substituto com `--resume` sem id, na pasta da aba; sem confiança não roda.
- CA-20.8: `query-session-end` simulado com o dono da sessão morto durante o congelamento e o desligamento cancelado (10 s no relógio de teste): a sessão continua guardada e a aba mostra a faixa de sessão pendente.
- CA-20.9 @terminal: com `claude-exigir-pasta`, `claude` rodado em `pacotes\api` do projeto; `matar()`; ao abrir, o shell da aba nasce em `pacotes\api` e o substituto aceita a retomada; com `pacotes\api` apagada antes de abrir, a retomada nasce na raiz com a faixa.
- CA-20.10: `terminais.json` com `pasta` igual a `..\..\Windows`, a uma junção para fora do projeto, a `\\servidor\x`, a `D:\x` e a `C:x`: nenhum shell nasce fora do projeto (conferido pela pasta de partida registrada pelo substituto), a retomada usa a raiz e o log tem `terminais.pasta-fora-do-projeto` sem o caminho.
- CA-20.11 @terminal: um Claude interativo na aba roda um `claude -p` filho que grava sessão própria: durante e depois do filho, a sessão guardada é a do pai; `matar()` com o filho vivo retoma a do pai.
- CA-20.12 @terminal: um terminal com `CLAUDE_CONFIG_DIR` de uma conta do Mimic: a sessão é capturada da pasta dessa conta, guardada com o id da conta e retomada com a mesma `CLAUDE_CONFIG_DIR` no ambiente do substituto; com a conta removida, a faixa de R-20.12 aparece e a sessão continua no arquivo.
- CA-20.13 @tempo: sessão guardada cujo `.jsonl` do substituto tem data de 26 dias com `cleanupPeriodDays` ausente: a faixa diz "em 4 dias"; com `cleanupPeriodDays: 60` não aparece; com o `.jsonl` ausente, a sessão vai para "Sessões fechadas" marcada "já apagou"; o `settings.json` não muda (hash conferido).
- CA-20.14: `terminais.json` formato 1 válido abre como formato 2 com as mesmas abas e sessões (pasta `""`, conta `"sistema"`), deixa a cópia `.v1`, e a cópia anterior do Mimic, ao achar o formato 2, carrega a `.v1` e não grava por cima (CA-C.16).
- CA-20.15: 25 abas guardadas: 20 voltam e "Abrir as outras 5" abre as 5 com as sessões; `matar()` antes de abrir as 5 e reabrir: elas continuam em `naoVoltaram`.
- CA-20.16: `terminais.json` preso por outro processo (EBUSY) por 1 s na partida: as abas voltam depois da nova tentativa e as mudanças seguintes são gravadas; preso por 40 s: nada é gravado por cima e as configurações mostram o aviso.
- CA-20.17: corromper `terminais.json` depois de 6 minutos de execução com abas novas (relógio de teste): a reabertura recupera do `.bak` renovado, com as abas criadas na execução.
- CA-20.18: desligar "Continuar de onde parei" e "Cancelar" mantém `terminais.json` e `editores.json`; confirmar os apaga (com `.bak` e cópias).
- CA-20.19: abas `a.ts` (cursor 40:5, linha visível 30), `b.md` fixada e `c.json` ativa no projeto A, `d.ts` em B; `matar()` 3 s depois; ao abrir: as mesmas abas na mesma ordem, `c.json` ativa, `a.ts` em 40:5 com a mesma primeira linha ao ganhar foco, `b.md` fixada; só `c.json` foi lida na partida (contador da ponte de teste).
- CA-20.20: `editores.json` com caminho `..\fora.txt`, junção para fora, UNC e nome reservado: nada é aberto e nenhum acesso a disco fora do projeto é feito (rastreador de acesso do apoio); `b.md` apagada com o Mimic fechado sai da lista com a faixa "1 arquivo…", sem aba vazia.
- CA-20.21 @tempo: RG-3 com 3 projetos e 30 abas de editor guardadas: do início à marca "pronto", 10 partidas quentes, percentil 90 abaixo de 3 s.
- CA-20.22: aba restaurada `a.ts` com texto sujo copiado por F-13; `matar()`; ao abrir, "Recuperar" deixa a própria aba `a.ts` suja, sem abrir outra, e o arquivo no disco não mudou.
- CA-20.23: `matar()` 1 s depois de abrir uma aba do editor: a reabertura tem a aba.
- CA-20.24 @terminal: uma aba imprime 300 linhas numeradas; `matar()` 61 s depois (relógio de teste); ao abrir, a aba mostra as linhas, a linha marcadora e um shell novo (PID diferente); o arquivo em `rolagem` não contém nenhuma linha em claro (busca do canário em bytes).
- CA-20.25 @terminal: o texto guardado contém DSR (`ESC[6n`), DA (`ESC[c`), OSC 52 com um canário, DECSET 1000 e 2004 e OSC 0: na repetição nenhuma entrada chega ao shell (registro do eco), a área de transferência não muda, o título da aba não muda e o mouse não é capturado.
- CA-20.26 @terminal: a aba dona de um Claude não grava arquivo em `rolagem`; uma aba que imprime 2 MiB grava no máximo o limite (256 KiB) cifrado; desligar a opção e confirmar apaga a pasta `rolagem`.
- CA-20.27: com `MIMIC_TESTE_SEM_CIFRA=1`, nenhum arquivo de `rolagem` nem `continuar-cifrado.bin` é criado e a opção mostra o motivo; um `.bin` cifrado por outra `Cifra` é apagado na partida e a aba volta sem texto.
- CA-20.28 @terminal: `node testes/programas/dorme.mjs` digitado na aba; `matar()`; ao abrir, a faixa tem "Rodar de novo: node testes/programas/dorme.mjs" e nada roda sozinho (registro do programa vazio por 5 s); o clique, com o prompt pronto e o projeto confiável, roda o programa; sem confiança, o botão está desabilitado e nada roda.
- CA-20.29: um programa que imprime uma marca 633 E com nonce errado não muda o comando guardado; a linha com quebra ou caractere de controle e a linha que começa por espaço não são guardadas; a aba de um Claude não guarda comando; num cmd não há botão.
- CA-20.30: canário `SEGREDO-CANARIO` digitado como comando, impresso na saída e na pasta: não aparece em claro em nenhum arquivo da pasta de dados nem no log (CA-G.8 reescrito), e aparece ao decifrar `rolagem` e `continuar-cifrado.bin` com a `Cifra` de teste.
- CA-20.31: `kaiser-sessoes.json` de 0 byte com `.bak` íntegro recupera os ponteiros; depois de um arquivo ilegível sem `.bak`, a primeira pergunta não apaga do disco a cópia preservada (`.corrompido-*`); o formato plano antigo migra para a versão 1 com conta `"sistema"`.
- CA-20.32: conversas no `localStorage` (formato atual) migram para `kaiser-conversas.json` uma vez, e o `localStorage` fica sem elas; `matar()` logo depois de uma resposta (300 ms) e reabrir: a conversa e a resposta estão lá; uma conversa de 600 KiB guarda no máximo 512 KiB com a frase do topo.
- CA-20.33: uma conversa nascida na conta X, com a conta ativa trocada para Y: a pergunta seguinte vai ao substituto com o `CLAUDE_CONFIG_DIR` de X e `--resume` da sessão; com X removida, vai em Y sem `--resume` e a conversa mostra o aviso.
- CA-20.34: conversa "interrompido" mostra "Continuar"; nada é enviado sem o clique; o clique manda "continue" com `--resume` da sessão.
- CA-20.35: com a opção "Continuar" ligada, CA-01.4 passa a conferir que voltam as abas do editor e de terminal (shell novo, PID diferente).

### Lacuna declarada

Os testes usam o substituto do Claude. Antes do código, o executor faz com o Claude Code real desta máquina, numa pasta descartável (`C:\Users\hiper\AppData\Local\Temp\mimic-provas\...`), sem pedir nada ao Eduardo e anotando só nomes de campo, ids comparados entre si (iguais ou diferentes, nunca impressos), datas e códigos de saída:

- P-20.1 O `sessions\<pid>.json` aparece logo na partida? Em quantos ms depois da criação do processo?
- P-20.2 `/clear`: o mesmo `<pid>.json` passa a ter outro `sessionId`? Em quanto tempo?
- P-20.3 `/compact` mantém o `sessionId`?
- P-20.4 `/resume <outra>` dentro da sessão troca o `sessionId` do arquivo?
- P-20.5 `claude -c` e `claude --resume <id>`: processo novo com o mesmo id ou com outro?
- P-20.6 `claude -p "oi"` grava `sessions\<pid>.json`? (decide o pior caso de R-20.11)
- P-20.7 `claude --resume <id>` rodado de outra pasta (fora do projeto e numa subpasta): retoma, diz "No conversation found" ou pergunta? (decide a importância de R-20.10)
- P-20.8 Com `CLAUDE_CONFIG_DIR` de uma conta já logada do Mimic (sem login novo, D-306): o arquivo de sessão vai para `<pasta>\sessions`? (decide R-20.12; sem conta própria logada, fica como lacuna)
- P-20.9 `claude --resume <caminho absoluto>.jsonl` funciona? O diálogo "Resume this conversation?" aparece numa retomada pelo `-Command` e bloqueia a aba?
- P-20.10 O arquivo de sessão é apagado na saída limpa (Ctrl+C duas vezes, `/exit`)? O primeiro `claude` depois de um encerramento forçado apaga os órfãos?

A conferência no Mimic instalado (desligar o PC de verdade, `session-end` real do Windows, roteiro que faltou na fatia 20) é feita pela sessão na verificação de entrega quando possível, ou declarada como lacuna. O uso diário pelo Eduardo é a validação final.

### Fora de escopo

Texto da tela no cmd e no bash do Git fora do que o `BufferCircular` guarda (vale igual) e comando interrompido neles (sem integração de shell); Claude rodando no WSL, por SSH ou noutro console (`start`), que nunca é capturado; Codex e outros agentes; reabrir o histórico de desfazer do editor; restaurar a seleção (só o cursor); "Terminal concluído" e "Terminal com falha" de F-18 (a integração de shell desta fatia é a base, mas os avisos continuam adiados pela D-313); ler ou mostrar o conteúdo de `~/.claude/projects` (D-267 continua: o Mimic só confere a data do arquivo, R-20.13); escrever nas configurações do Claude Code.

### Alterações em regras vigentes (F-20)

- R-01.7 e CA-01.4: "abas do editor não voltam; as de terminal seguem F-19" passa a "as abas do editor seguem F-20 e as de terminal seguem F-19 e F-20"; CA-01.4 confere as duas (CA-20.35).
- F-13, "Fora de escopo": "recuperação de terminais" passa a "recuperação do texto digitado no terminal e não enviado".
- D-307 C4: revertida pela D-319. O texto da tela volta, cifrado, desligável (R-20.23 a R-20.26).
- R-19.1: a pasta da sessão (relativa e confinada) e a conta da sessão passam a ir a `terminais.json`, no formato 2 (R-20.14); a linha de comando vai só cifrada a `continuar-cifrado.bin` (R-20.28); saída e título continuam fora de `terminais.json`. "Nada … vai ao arquivo nem ao log" passa a "nada vai em claro a arquivo nem ao log".
- R-19.3: "fica o de início mais recente" passa a "fica o mais externo, de criação mais antiga" (R-20.11); a pasta lida é a da conta da aba (R-20.12); "a sessão é limpa depois de 3 segundos" passa a "a sessão vai para Sessões fechadas" quando o dono sai (R-20.3, R-20.7), salvo durante o congelamento e no descongelamento (R-20.9).
- CA-19.4: "limpa a sessão em até 3 s e a reabertura não retoma" passa a "tira a sessão da aba em até 3 s, ela aparece em Sessões fechadas e a reabertura não retoma".
- R-19.6: "cada uuid é retomado no máximo uma vez por partida" passa a "a retomada automática, uma vez por partida; a manual, sempre que nenhuma aba viva tem a sessão" (R-20.4); "o Mimic não tenta de novo" passa a "a sessão fica guardada com a faixa de R-20.3"; o shell nasce na pasta da sessão (R-20.10) com a conta da sessão (R-20.12).
- R-19.7: a faixa da sessão pendente não some quando algo roda (R-20.5); a faixa "rodava" ganha "Rodar de novo" (R-20.29); as abas acima de 20 não são esquecidas (R-20.15).
- R-19.8: desligar pede confirmação (R-20.17) e vale também para `editores.json` (R-20.22); R-08.5 ganha "Guardar o texto dos terminais" (R-20.26).
- R-19.10: ganha os códigos de R-20.35.
- CA-G.8: "o marcador não aparece em nenhum arquivo da pasta de dados, exceto na cópia de recuperação de F-13" passa a "… não aparece em claro em nenhum arquivo da pasta de dados, exceto na cópia de recuperação de F-13" (CA-20.30).
- D-047: a integração de shell entra para o comando interrompido (R-20.27), sem mudar a regra de "em execução".
- D-049: `editores.json`, `kaiser-sessoes.json` e `kaiser-conversas.json` entram no Armazem; "nenhum campo guarda segredo" ganha a exceção dos arquivos cifrados pela `Cifra` (`rolagem`, `continuar-cifrado.bin`), que ficam fora do Armazem em claro e nunca causam execução sem o clique de R-20.29.
- D-267: "as conversas ficam no armazenamento local do Mimic" passa a "no Armazem, pelo principal" (R-20.31); a sessão guarda a conta (R-20.30).
- RG-2: exceções nomeadas novas, só de leitura: o campo `cwd` do arquivo de sessão (R-20.10), o arquivo de sessão na pasta da conta do Mimic (R-20.12), a data de modificação de `<pasta da conta>\projects\<pasta codificada>\<uuid>.jsonl` e o campo `cleanupPeriodDays` de `<pasta da conta>\settings.json` (R-20.13).
- RG-4: a linha de comando capturada e a pasta da marca P nunca vão ao log nem à interface fora do botão de R-20.29.

---

## F-21 — Sessão em outro computador

Decisões: D-321 (Eduardo), D-322 (Claude, vetável pelo Eduardo), D-323 (Claude). Fatia 22. Depende de F-20 (pasta e conta da sessão, R-20.10 e R-20.12), de F-17 (conta do perfil e executor único do `gh`, R-17.12) e de F-19.

Palavras do Eduardo (2026-11-28): "sobre continuar o trabalho em outro computador, vamos criar um repo privado na conta de cada usuário que ativar essa funcionalidade, salvar tudo da sessão lá, os contextos tudo, e conseguir continuar em outro computador, continuando a sessão e verificando se há divergências entre um projeto e outro".

### Decisões

- **D-321 — Sessão em outro computador por repositório privado** (Decidido por: Eduardo, nas palavras acima).
  - A funcionalidade é ligada por quem quiser; ligada, o Mimic cria um repositório privado na conta do GitHub da pessoa e guarda lá tudo o que o Claude Code precisa para continuar cada sessão: a conversa inteira, as pastas da sessão (subagentes, resultados de ferramentas) e o histórico de arquivos dos pontos de volta (`file-history`).
  - Noutro computador com o Mimic, a pessoa continua a mesma sessão, na mesma pasta do projeto.
  - Antes de continuar, o Mimic mostra se o projeto está diferente entre os dois computadores (branch, commit, commits a enviar ou a receber, arquivos alterados).
- **D-322 — Cifra por frase-senha** (Decidido por: Claude; o Eduardo pode vetar). A conversa do Claude Code tem saídas de comando e conteúdo de arquivos, que podem ter segredos; um repositório privado protege do público, mas não de quem tem acesso à conta ou ao GitHub. Por isso tudo vai cifrado antes de sair do computador: uma frase-senha digitada uma vez por computador, derivada por scrypt e usada em AES-256-GCM (`node:crypto`, sem dependência nova); a chave derivada fica no computador guardada pela proteção de dados do Windows (`safeStorage`). Sem a frase, o conteúdo não pode ser lido por ninguém, nem pelo Mimic: perder a frase em todos os computadores perde o que está no repositório. Alternativa se o Eduardo vetar: guardar em claro no repositório privado, com a confirmação "O conteúdo das conversas, com o que apareceu nos terminais, vai em claro para <login>/mimic-sessoes".
- **D-323 — forma técnica** (Decidido por: Claude).
  - Um repositório por conta do GitHub dos perfis (a conta do workspace, R-17.12), chamado `mimic-sessoes`, criado só com a confirmação da pessoa. Assim o trabalho de cada conta fica na própria conta.
  - Um computador é dono de uma sessão por vez, por uma concessão gravada no repositório; "Continuar aqui" toma a concessão.
  - Nada é escrito por cima: quando os dois computadores mudaram a mesma sessão, as duas versões ficam guardadas.
  - O envio é por acréscimo (só os bytes novos da conversa) e pelo executor único do `gh` e do git, com a conta do perfil.

### Vocabulário

- **Repositório de sessões**: `<login>/mimic-sessoes`, privado, na conta do perfil; o Mimic mantém uma cópia dele na pasta de dados (`sessoes-remotas\<contaChave>\`), nunca dentro de um projeto.
- **Frase**: a frase-senha da D-322. **Chave**: o que a frase gera; é a chave que fica no computador.
- **Pacote da sessão**: o que vai ao repositório por sessão (R-21.6), cifrado.
- **Concessão**: o registro, no repositório, de qual computador é dono da sessão, desde quando e em que versão.
- **Computador**: uma instalação do Mimic, com um id aleatório (`maquinaId`) criado na primeira ativação e o nome do Windows (`os.hostname()`), que só vai ao repositório cifrado.
- **Versão da sessão**: um contador que sobe a cada envio do dono; com o resumo do que foi enviado, define a base comum entre dois computadores.
- **Divergência**: diferença entre o estado do projeto registrado no último envio e o estado do projeto neste computador.

### Regras

Ativação e repositório:

- R-21.1 Ativar: em Configurações, a seção "Sessão em outro computador" lista as contas dos perfis dos workspaces abertos (uma linha por conta, como R-18.3, com o login e os perfis que a usam), cada uma com "Ativar", desligada por padrão. Só os projetos de workspaces cujo perfil usa uma conta ativada participam. Conta sem login, perfil inválido ou sem `gh` mostram o motivo de F-18 e não ativam.
- R-21.2 Repositório: "Ativar" consulta `<login>/mimic-sessoes`. Não existe → diálogo "Criar o repositório privado <login>/mimic-sessoes? Nele ficam, cifradas, as conversas do Claude dos projetos desta conta." com "Criar" e "Cancelar" (foco em "Cancelar"); nada é criado sem "Criar". Existe, é privado e tem o cabeçalho do Mimic (R-21.4) → usa. Existe e não é do Mimic, ou não é privado → recusa: "Já existe <login>/mimic-sessoes e ele não é um repositório de sessões do Mimic" ou "<login>/mimic-sessoes não é privado; o Mimic não envia sessões para ele". A visibilidade é conferida de novo antes de cada envio (no máximo uma consulta a cada 10 minutos por conta); repositório que virou público, arquivado, apagado ou sem permissão de escrita para tudo e mostra o motivo na seção.
- R-21.3 Frase: no primeiro computador, "Criar a frase" (duas vezes, ao menos 12 caracteres; o texto de apoio diz "Sem esta frase ninguém lê as sessões, nem o Mimic. Se ela se perder em todos os computadores, as sessões guardadas no repositório se perdem; as deste computador continuam aqui."); nos outros, "Digite a frase deste repositório", conferida pelo verificador do cabeçalho, com "A frase não confere" no erro e sem limite de tentativas locais (a chave nunca sai do computador). A chave derivada é guardada pela `Cifra`; a frase não é guardada em lugar nenhum. Sem a proteção de dados do Windows, a funcionalidade não ativa: "Indisponível: a proteção de dados do Windows não respondeu". Chave que não decifra mais (senha do Windows trocada pelo administrador) → a conta volta a pedir a frase.
- R-21.4 Cifra: chave = scrypt(frase, sal de 16 bytes aleatórios, N = 2^17, r = 8, p = 1, 32 bytes) (os parâmetros são conferidos na P-21.8 para levar entre 0,3 e 2 segundos nesta máquina; mudar exige decisão). Cada arquivo do repositório é AES-256-GCM com nonce aleatório de 12 bytes e, como dado autenticado, o caminho do arquivo no repositório e a versão do formato. O cabeçalho `mimic-sessoes.json` (em claro) tem só: o formato, o algoritmo, os parâmetros, o sal e o verificador (um texto fixo cifrado). Nomes de arquivo e de pasta no repositório são HMAC-SHA-256 (com uma subchave da chave) do id da sessão, nunca o id, o projeto ou o caminho. Arquivo que falha na autenticação é ignorado com `sessoes.arquivo-invalido` e nunca escrito em disco fora do repositório.
- R-21.5 Executor: todo `gh` e todo git desta funcionalidade passam pelo executor único (R-17.12), com operações nomeadas novas, só com valores validados: `repo-de-sessoes` (consulta), `criar-repo-de-sessoes`, `clonar-sessoes`, `buscar-sessoes`, `enviar-sessoes`. O git roda pelo caminho absoluto resolvido, na pasta da cópia do Mimic, com `--end-of-options` onde couber, o endereço montado pelo Mimic (`https://github.com/<login>/mimic-sessoes.git`), a credencial só do `gh` da conta do perfil (`-c credential.helper=` seguido de `-c credential.helper=!"<gh absoluto>" auth git-credential`, com `GH_CONFIG_DIR` da conta), sem ganchos (`-c core.hooksPath=` para uma pasta vazia do Mimic), sem LFS, só `https`, e autor fixo "Mimic <mimic@invalid>". O Mimic nunca chama `gh auth switch` nem `gh auth token`, e o Git Credential Manager não é usado para este repositório (P-21.6). A fila interativa ("Continuar aqui", "Ativar") passa à frente da de fundo (envios).

O que vai e o que nunca vai:

- R-21.6 Pacote da sessão (lista permitida; nada fora dela vai): da pasta da conta da sessão (R-20.12), `projects\<pasta codificada>\<uuid>.jsonl`, a pasta `projects\<pasta codificada>\<uuid>\` (subagentes, resultados de ferramentas, tarefas de MCP) e `file-history\<uuid>\`; e, do Mimic, o registro da sessão: o `origin` do projeto em forma canônica (`dono/repo`), o nome do projeto, a pasta da sessão relativa (R-20.10), o nome da sessão quando o Claude o guarda no arquivo de sessão (`name`), a branch, o commit (HEAD), quantos commits à frente e atrás do upstream, até 200 caminhos relativos de arquivos alterados (status do git), o computador, a hora do envio e a versão. Também vão, por projeto, as listas de abas do editor e de terminal (R-20.14 e R-20.18, sem texto da tela e sem comando). Os arquivos copiados são bytes opacos: o Mimic não interpreta nem reescreve o conteúdo da conversa (D-267), salvo o que a P-21.2 mostrar necessário e o Eduardo aprovar.
- R-21.7 Nunca vão, conferido pela lista permitida e por um teste com canários: `.credentials.json`, `.claude.json`, `settings.json` e `settings.local.json`, a pasta `sessions` e os `*.key`, `history.jsonl`, `todos`, `tasks`, `plugins`, `jobs`, `memory` (fora de escopo), o texto guardado dos terminais e o comando interrompido (F-20), os tokens e segredos do Mimic (ClickUp, contas), as configurações do Mimic e qualquer arquivo de projeto.
- R-21.8 Limites: cada arquivo cifrado até 95 MiB (o GitHub recusa 100 MiB); conversa maior vai em partes. Pacote da sessão até 256 MiB; acima disso, a sessão não é enviada e a seção e a aba mostram "Esta sessão passou de 256 MiB e não vai ao outro computador". `file-history` acima de 64 MiB fica de fora com o aviso "Os pontos de volta de arquivos desta sessão não vão ao outro computador". Repositório acima de 800 MiB (tamanho da API) mostra "O repositório de sessões passou de 800 MiB" e continua; acima de 1,5 GiB para de enviar sessões novas (as que já estão lá continuam sendo atualizadas).
- R-21.9 Envio por acréscimo: a conversa (`.jsonl`) é enviada como partes cifradas novas com os bytes acrescentados desde o último envio, depois de conferir o resumo (SHA-256) do começo já enviado; se o começo mudou (o arquivo foi reescrito), o pacote é enviado inteiro de novo e as partes antigas saem da árvore. Só vai até o último fim de linha (uma linha incompleta, escrita no meio, espera o próximo envio). As pastas vão por arquivo, só os novos ou mudados.

Concessão e envio:

- R-21.10 Concessão: `concessoes\<hmac da sessão>.bin` (cifrado) com o computador, desde quando e a versão. Só o dono envia o pacote. Sessão que este computador vê pela primeira vez e que não está no repositório é tomada no primeiro envio. Tomar ou passar a concessão é um commit e um push; push recusado por não ser avanço rápido é seguido de busca e nova avaliação, nunca de push forçado.
- R-21.11 Quando envia, para cada sessão de que este computador é dono, numa conta ativada: 2 minutos depois da última mudança da conversa (data e tamanho do `.jsonl`), no máximo uma vez a cada 5 minutos; quando o Claude dono da sessão sai; ao fechar o Mimic, com prazo de 10 segundos que não segura o fechamento além disso; na partida, as que ficaram pendentes. No `session-end` do Windows nada espera a rede: a sessão fica pendente para a próxima partida. Sem rede, calado, pendente para o próximo ciclo. A aba mostra o estado na dica ("Guardada no repositório às HH:MM", "Envio pendente"), sem faixa.
- R-21.12 Retomada automática com concessão (muda R-19.6 só nas contas ativadas): antes de retomar sozinha uma sessão na partida, o Mimic busca o repositório (prazo de 3 segundos). Concessão de outro computador, com versão mais nova → não retoma; a aba mostra "Esta sessão continuou no <computador> em <data>" com "Continuar aqui" (R-21.13) e "Abrir a versão deste computador" (R-21.17). Sem rede ou sem resposta no prazo → retoma a versão local, marca "não conferida" e confere quando a rede volta; se outro computador tiver mudado, vale R-21.17.
- R-21.13 Concessão perdida com o Claude rodando: quando a busca (a cada 5 minutos, ao focar a janela e antes de cada envio) mostra que outro computador tomou a sessão, o Mimic não encerra o Claude; a aba mostra "Esta sessão foi assumida pelo <computador> em <data>. O que for feito aqui fica numa cópia separada.", com "Continuar aqui" (toma de volta depois de buscar a versão do outro) e "Dispensar". O que este computador acrescentar depois disso é tratado como conflito (R-21.17).

Continuar noutro computador:

- R-21.14 "Continuar sessão de outro computador…": no menu do "+" das abas de terminal de um projeto de conta ativada, lista as sessões do repositório cujo `origin` é o do projeto (sem diferenciar caixa; `https` e `ssh` equivalentes), com o nome ou "Sessão do Claude", o computador, a hora do último envio, a pasta da sessão e "neste computador desde <data>" quando a concessão é daqui. Ao ativar um projeto com sessão de outro computador mais nova que a local, o seletor de projetos mostra o indicador "sessão em outro computador" (R-17.17), sem faixa nem diálogo. Projeto de outro computador sem projeto aberto aqui aparece na seção das configurações com "Abra o projeto <dono/repo> neste computador para continuar".
- R-21.15 Divergência, mostrada antes de continuar: o Mimic lê do registro da sessão e do repositório local (pelo git do projeto, só leitura) a branch, o commit, à frente e atrás do upstream e os arquivos alterados, e mostra o diálogo "Continuar a sessão neste computador", com uma linha por item que difere: "Branch: <lá> → <aqui>", "Commit: <lá, 7 caracteres> → <aqui>" com "o commit de lá não existe aqui" quando `git cat-file` não o acha, "Lá havia N commits não enviados" (à frente lá, maior que zero), "Lá havia N arquivos alterados: <até 5 nomes> e mais M", "Aqui há N arquivos alterados". Sem diferença, a linha "O projeto está igual nos dois computadores". O apoio diz "A conversa continua de onde parou; os arquivos do projeto não vêm junto: eles vêm pelo git." e, com `file-history` no pacote, "Voltar arquivos (rewind) neste computador pode desfazer o que veio pelo git." Ações: "Continuar aqui" (foco inicial só quando não há divergência; com divergência, o foco vai a "Cancelar"), "Abrir um terminal no projeto" (aba nova comum, para a pessoa acertar o git) e "Cancelar". O Mimic nunca roda `pull`, `checkout`, `stash`, `reset` nem outra escrita no repositório do projeto.
- R-21.16 "Continuar aqui": (1) busca o repositório; (2) confere a divergência (R-21.15); (3) toma a concessão (R-21.10); se o push for recusado porque outro computador tomou no meio, volta ao diálogo com a informação nova; (4) decifra o pacote e monta os arquivos na pasta da conta da aba deste computador (R-20.12): a pasta do projeto é a raiz deste computador mais a pasta relativa da sessão (sem a pasta relativa, a raiz, com a linha "A pasta <pasta> não existe aqui; a sessão continua a partir da raiz"), e a conversa vai para `projects\<pasta codificada deste computador>\<uuid>.jsonl` (codificação do Claude Code, conferida pela P-21.1; caminho que passaria do limite de 200 caracteres do nome usa a forma que a P-21.1 mostrar), a pasta da sessão ao lado e `file-history\<uuid>\`; (5) abre uma aba com a retomada (R-19.6 com a pasta e a conta, R-20.4), pela forma que a P-21.3 e a P-21.4 aprovarem (`--resume <uuid>` ou `--resume <caminho absoluto>.jsonl`). Só escreve na pasta do Claude Code nesse passo, só com o clique, só nos caminhos da lista de R-21.6 e por temporário e renomeação.
- R-21.17 Nunca escrever por cima: se já existe neste computador um `.jsonl` daquela sessão (noutra pasta de projeto ou na mesma) com conteúdo que não é um começo do pacote que chegou (este computador acrescentou algo que não foi enviado), é conflito: nada é apagado; a versão deste computador é guardada cifrada em `sessoes-substituidas\` (pasta de dados, pela `Cifra`) e enviada ao repositório em `conflitos\<hmac>\<computador>-<data>.bin`; a versão do dono da concessão é a que segue com o id; a aba mostra "Esta sessão também mudou neste computador. A versão daqui ficou guardada." com "Abrir a versão deste computador", que a retoma como sessão separada (`--fork-session`, P-21.5) numa aba nova. Uma cópia local antiga do mesmo id noutra pasta de projeto (que faria o Claude Code responder "não encontrado", D-323) é movida para `sessoes-substituidas\` antes de a nova entrar, também cifrada. Versão local que é exatamente um começo da que chegou é só substituída, depois de copiada para `sessoes-substituidas\` por 30 dias.
- R-21.18 Sessão que o Claude Code já apagou aqui (R-20.13) e que está no repositório aparece em "Retomar sessão fechada" e em "Continuar sessão de outro computador…" com "Trazer do repositório", que segue R-21.16 sem a parte da divergência quando o computador da concessão é este.
- R-21.19 Desativar uma conta: para os envios e as buscas dela, apaga a chave e a cópia local do repositório (`sessoes-remotas\<contaChave>`), com a confirmação "Parar de guardar as sessões de <login> no repositório? O repositório continua na sua conta do GitHub; apagar é pelo GitHub." As sessões locais não mudam. O Mimic nunca apaga o repositório.
- R-21.20 Remover uma sessão do repositório: na lista de R-21.14, "Remover do repositório" com a confirmação "Remover a sessão <nome> do repositório? Ela continua neste computador, se estiver aqui."; sai da árvore (o histórico do git do repositório continua com o cifrado).

Privacidade e log:

- R-21.21 Fora do cifrado, o repositório mostra só: o cabeçalho de R-21.4, nomes HMAC, tamanhos, quantidade de arquivos, datas e o autor fixo dos commits. Login, nome do computador, nome do projeto, `origin`, caminhos, branch e conteúdo nunca vão em claro.
- R-21.22 Log (só códigos e contagens; nunca uuid, login, computador, caminho, `origin` nem conteúdo): `sessoes.ativada`, `sessoes.repositorio` (código: criado, usado, recusado-publico, recusado-alheio, sem-permissao), `sessoes.envio` (código, bytes), `sessoes.busca` (código), `sessoes.concessao` (tomada, perdida, recusada), `sessoes.conflito`, `sessoes.continuada`, `sessoes.arquivo-invalido`, `sessoes.limite` (qual).

### Erros

- Sem `gh`, conta sem login, perfil inválido → os motivos de F-18, na seção; nada é enviado.
- Repositório público, alheio, arquivado ou sem permissão → R-21.2; nada é enviado.
- Frase errada → "A frase não confere".
- Chave que não decifra → a conta volta a pedir a frase.
- Arquivo do repositório que falha na autenticação → ignorado, `sessoes.arquivo-invalido`; a sessão aparece como "Não foi possível ler esta sessão do repositório".
- Push recusado (outro computador enviou antes) → busca, reavalia, tenta de novo uma vez; se continuar, pendente.
- Sem rede → pendente; a dica da aba mostra "Envio pendente".
- Projeto não aberto neste computador → "Abra o projeto <dono/repo> neste computador para continuar".
- Disco cheio ao montar a sessão → nada é escrito na pasta do Claude Code (os temporários são apagados); "Não foi possível trazer a sessão: disco cheio".
- Limites de R-21.8 → as frases de lá.

### Critérios de aceite

Apoio: dois Mimics de teste no mesmo PC fazem o papel de dois computadores, cada um com a própria pasta de dados, a própria pasta pessoal temporária e um projeto clonado de um mesmo repositório de teste em caminhos diferentes, com nomes de usuário diferentes no caminho (`...\maquina-a\Users\ana\projetos\loja` e `...\maquina-b\Users\bia\trabalho\loja`). O repositório de sessões é um repositório git local vazio (`--bare`) que o artefato de teste usa no lugar de `github.com` (`MIMIC_TESTE_REMOTO_DE_SESSOES`), e o substituto do `gh` responde às operações novas (`repo view` com `visibility`, `repo create --private`, `auth git-credential`) e registra as chamadas. O substituto do Claude imita a busca do Claude Code: `--resume <uuid>` procura `<config>\projects\<pasta codificada do cwd>\<uuid>.jsonl`, depois em todas as outras pastas de projeto, e responde "No conversation found" se não achar ou se achar mais de uma; `--resume <caminho>.jsonl` usa o arquivo; `--fork-session` grava id novo; cada mensagem acrescenta uma linha ao `.jsonl`. A `Cifra` real e `MIMIC_TESTE_SEM_CIFRA=1` como em F-20. Relógio controlável. Nenhum teste toca `github.com`.

- CA-21.1 (P-21.x): a decisão com o "Fato" das provas P-21.1 a P-21.8 existe em `decisoes.md` antes do primeiro commit de código da fatia (conferência do meta).
- CA-21.2: "Ativar" numa conta sem o repositório mostra o diálogo; "Cancelar" não chama `repo create`; "Criar" chama `repo create <login>/mimic-sessoes --private` uma vez, pela pasta da conta do perfil; com o repositório existente público, ou existente sem o cabeçalho, a ativação é recusada com a frase e nada é enviado.
- CA-21.3: o repositório passa a público com a conta ativada (substituto): o próximo envio não acontece e a seção mostra o motivo.
- CA-21.4: frase de 11 caracteres é recusada; no segundo Mimic, a frase errada mostra "A frase não confere" e a certa ativa; reabrir o segundo Mimic não pede a frase; com `MIMIC_TESTE_SEM_CIFRA=1`, a funcionalidade não ativa.
- CA-21.5: com uma frase conhecida, cada arquivo do repositório decifra com scrypt e AES-256-GCM pelos parâmetros do cabeçalho; trocar 1 byte de um arquivo faz o Mimic ignorá-lo com `sessoes.arquivo-invalido` sem escrever nada na pasta do Claude; nenhum nome de arquivo do repositório contém o uuid, o login, o nome do projeto ou do computador.
- CA-21.6: canários em `.credentials.json`, `.claude.json`, `settings.json`, `sessions\<pid>.json`, um `.key`, `history.jsonl`, `memory\`, `todos\`, no texto da tela, no comando interrompido e no token do ClickUp de teste: nenhum aparece no repositório, nem decifrado; os canários da conversa, da pasta da sessão e de `file-history` aparecem só depois de decifrar.
- CA-21.7: conversa de 120 MiB vai em partes de até 95 MiB; pacote de 300 MiB não é enviado e mostra a frase; `file-history` de 70 MiB fica de fora com o aviso e a conversa vai.
- CA-21.8 @tempo: 10 mensagens em 2 minutos geram um envio 2 minutos depois da última; com mensagens contínuas por 20 minutos, no máximo 4 envios; o segundo envio tem só os bytes novos (tamanho da parte nova conferido); uma linha incompleta no fim do `.jsonl` não vai até ficar completa.
- CA-21.9: sem rede (remoto inalcançável), a sessão fica pendente, a dica mostra "Envio pendente", e com a rede de volta o envio sai no próximo ciclo; `matar()` com envio pendente: a partida seguinte envia.
- CA-21.10: o executor registra todo git e `gh` da funcionalidade com a pasta da conta do perfil, sem `auth switch`, sem `auth token`, com o auxiliar de credencial do `gh` e sem outro auxiliar; um gancho `pre-push` posto na cópia do repositório de sessões não roda.
- CA-21.11: máquina A com uma sessão do Claude em `pacotes\api`, enviada; máquina B, com o projeto noutro caminho de usuário, "Continuar sessão de outro computador…" lista a sessão; "Continuar aqui" monta a conversa em `projects\<pasta codificada do caminho de B>\`, abre a aba em `<raiz de B>\pacotes\api` e o substituto retoma o mesmo uuid com o histórico de A (as linhas de A estão no `.jsonl` de B); `file-history\<uuid>` também está lá.
- CA-21.12: depois de B continuar, a concessão é de B; A, aberto, mostra na aba "Esta sessão foi assumida pelo <B>…" em até 5 minutos (relógio de teste) e o Claude de A continua rodando; A reaberto não retoma sozinho e mostra "Esta sessão continuou no <B>…".
- CA-21.13: A e B tomam a mesma sessão quase juntos: um dos pushes é recusado, o perdedor busca, vê a concessão do outro e volta ao diálogo; nunca há push forçado (registro do executor).
- CA-21.14: A acrescenta mensagens sem enviar (sem rede) enquanto B toma e envia; quando A volta à rede: a versão de A não é perdida (está em `conflitos\` no repositório e em `sessoes-substituidas\` de A), a aba de A mostra o aviso de conflito e "Abrir a versão deste computador" retoma com `--fork-session` numa aba nova, com as mensagens de A.
- CA-21.15: B tinha uma cópia antiga do mesmo uuid noutra pasta de projeto: depois de "Continuar aqui" há uma só cópia em `projects` e a antiga está em `sessoes-substituidas\` cifrada; o substituto retoma (não responde "não encontrado").
- CA-21.16: divergência: A na branch `x` com 2 commits à frente e 3 arquivos alterados; B na `main` com 1 arquivo alterado e sem o commit de A: o diálogo mostra as cinco linhas, o foco está em "Cancelar"; "Abrir um terminal no projeto" abre uma aba comum; nenhum comando de escrita do git roda no projeto (registro do git de teste); com os dois iguais, a linha "O projeto está igual nos dois computadores" e o foco em "Continuar aqui".
- CA-21.17: na partida de A com a concessão de B mais nova, sem rede: A retoma a versão local e marca "não conferida"; com a rede de volta e B com versão nova, vale CA-21.14.
- CA-21.18: sessão que o Claude Code apagou em A (`.jsonl` removido) e que está no repositório: "Trazer do repositório" a monta e retoma.
- CA-21.19: desativar a conta e confirmar apaga a chave e `sessoes-remotas\<contaChave>` e não chama nada de apagar no `gh`; as sessões locais continuam e F-20 continua retomando.
- CA-21.20: "Remover do repositório" tira a sessão da árvore e a sessão local continua.
- CA-21.21: o log das duas máquinas durante CA-21.11 a CA-21.14 não contém uuid, login, nome do computador, caminho, `origin` nem canário.
- CA-21.22: CA-G.1 continua zero com a funcionalidade ligada: os processos do Mimic só falam com o remoto de teste pelo git e o `gh` substitutos, nunca direto.

### Lacuna declarada

Os testes usam substitutos e um remoto local. Antes do código, o executor faz as provas com o Claude Code real e o `gh` real desta máquina, com uma sessão descartável criada para isso ("diga oi e crie o arquivo a.txt"), numa pasta descartável, sem pedir nada ao Eduardo, anotando só o que dá para comparar sem imprimir conteúdo nem ids (igual ou diferente, retomou ou não, códigos de saída, nomes de pasta):

- P-21.1 Mover a sessão entre duas pastas com "usuários" diferentes no caminho (`...\maquina-a\Users\ana\proj` → `...\maquina-b\Users\bia\proj`, mesma conta): copiar o `.jsonl` para a pasta codificada do destino e rodar `claude --resume <uuid>` no destino. Retoma? A codificação da pasta é a da documentação (todo caractere não alfanumérico vira `-`)? Caixa da letra da unidade importa? O que acontece com caminho acima de 200 caracteres?
- P-21.2 Os caminhos absolutos dentro do `.jsonl` (`cwd` por linha, caminhos de ferramentas) atrapalham a retomada no destino? O Claude passa a trabalhar na pasta do destino ou tenta a da origem? (Se for preciso reescrever caminhos dentro do arquivo, isso volta ao Eduardo: muda D-267 e o "bytes opacos" de R-21.6.)
- P-21.3 `claude --resume <caminho absoluto>.jsonl` a partir de outra pasta: retoma, e o arquivo fica onde está ou é copiado para a pasta do projeto?
- P-21.4 Duas cópias do mesmo uuid em duas pastas de projeto: confirma o "não encontrado" da documentação?
- P-21.5 `--resume <uuid> --fork-session` cria um id novo e deixa o original intacto?
- P-21.6 `git` com `-c credential.helper= -c credential.helper=!"<gh>" auth git-credential` e `GH_CONFIG_DIR` de cada uma das duas contas já logadas (D-306): o push e a busca usam a conta certa e o Git Credential Manager não é chamado? (um repositório descartável privado criado e apagado pela própria prova, só se o Eduardo autorizar criar repositório de prova; senão, só `git ls-remote` num repositório privado existente da conta)
- P-21.7 `file-history\<uuid>` copiado junto: `/rewind` no destino acha os pontos de volta?
- P-21.8 Tempo do scrypt com os parâmetros de R-21.4 nesta máquina (alvo de 0,3 a 2 s) e memória de pico.

A conferência entre dois computadores de verdade (o PC do Eduardo e outro) e com o `github.com` real fica para o uso dele; até lá a funcionalidade não é chamada de pronta.

### Fora de escopo

Mandar os arquivos do projeto (o código vai pelo git, que a pessoa controla); `git pull`, `checkout` ou qualquer escrita do Mimic no repositório do projeto; continuar no Claude da nuvem (`--teleport`, Remote Control); memória automática do Claude por projeto (`projects\<pasta>\memory\`) e o `CLAUDE.md` global; conversas do painel do Kaiser; texto da tela e comando interrompido (F-20) entre computadores; trocar a frase (pede cifrar tudo de novo); compactar o histórico do repositório; worktrees fora da pasta do projeto; Claude com `CLAUDE_CONFIG_DIR` posta só no shell da pessoa; usar o mesmo repositório para duas contas do GitHub.

### Alterações em regras vigentes (F-21)

- RG-1 e CA-G.1: exceção nomeada nova, só nas contas ativadas: o `gh` e o git do executor único para `github.com` e `api.github.com`, com as operações de R-21.5 (consultar, criar, clonar, buscar e enviar o repositório de sessões). Nenhum processo do Mimic faz essa rede direto.
- RG-2: exceções nomeadas novas: (a) leitura dos arquivos da lista de R-21.6 na pasta da conta da sessão, para enviar; (b) escrita, só no "Continuar aqui", em "Trazer do repositório" e em "Abrir a versão deste computador", desses mesmos caminhos na pasta da conta da aba (R-21.16, R-21.17), por temporário e renomeação, e a mudança das cópias antigas para `sessoes-substituidas\`; (c) leitura, pelo git, de branch, commit, upstream e status do repositório do projeto (já permitida por F-10), sem nenhuma escrita.
- R-10.5 e as alterações de F-17/F-18: a escrita do git fora dos projetos, na cópia do repositório de sessões dentro da pasta de dados, entra como exceção; no repositório do projeto continua só a de R-17.11.
- D-049 ("sem portabilidade entre máquinas"): exceção para o pacote da sessão de R-21.6, cifrado; os arquivos do Mimic continuam sem portabilidade.
- D-267 ("ler o histórico de `~/.claude/projects` descartado"): a cópia de F-21 trata os arquivos como bytes opacos, sem interpretar; a decisão continua valendo para mostrar ou interpretar o histórico.
- R-19.6 e R-20.4: nas contas ativadas, a retomada automática consulta a concessão antes (R-21.12).
- R-17.12: o executor ganha as operações de R-21.5; vale a regra de nunca chamar `auth switch` nem `auth token`; o push deste repositório, ao contrário do push dos projetos (D-302 G7), usa a credencial do `gh` da conta do perfil, não o Git Credential Manager.
- R-17.17: o seletor de projetos ganha o indicador "sessão em outro computador" (R-21.14).
- RG-4: login, nome do computador, `origin` e caminhos de F-21 nunca vão ao log (R-21.22).
- "Riscos aceitos": o repositório de sessões guarda, cifradas, conversas com o que apareceu nos terminais; com a frase e a conta do GitHub, quem tiver as duas lê tudo; o histórico do git do repositório guarda as versões cifradas antigas, inclusive das sessões removidas.

---

## Perguntas ao Eduardo (só as que mudam regra)

1. D-322: cifrar com a frase-senha (proposta) ou guardar em claro no repositório privado? Com a frase, perder a frase em todos os computadores perde as sessões do repositório.
2. D-320: "Guardar o texto dos terminais" ligado por padrão, como no VS Code (proposta), ou desligado até a pessoa ligar?
3. D-323: um repositório `mimic-sessoes` por conta do GitHub dos perfis (o trabalho da Hiperbanco fica na conta da Hiperbanco, o da Savant na da Savant; proposta), ou um só repositório numa conta escolhida?
4. Condicional, só se a P-21.2 mostrar que é preciso: aceitar que o Mimic reescreva os caminhos dentro da conversa ao trazê-la para outro computador (mexe no formato interno do Claude Code), ou limitar F-21 a computadores com o projeto no mesmo caminho?
5. Memória automática do Claude por projeto (`memory\`) fica fora (proposta: os dois computadores teriam memórias diferentes e não há como juntar), ou entra?
