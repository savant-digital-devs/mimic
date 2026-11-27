# Barra lateral como hub de módulos: mapa da fase 1

> Origem: relatório do agente de produto (fase 1 da construir-produto) de 2026-11-23, na sessão do hub de módulos. Ficou só na conversa e foi trazido para o repositório em 2026-11-26, sem edição do conteúdo. Decisões que vieram depois (D-251 em diante, em `decisoes.md`) podem ter mudado o que está aqui.

Pesquisa de 2026-11-23, só leitura. Nada foi alterado no repositório. **FATO** vem com fonte: URL, `arquivo:linha` ou saída de comando. **HIPÓTESE** é inferência minha, ainda não conferida.

## 0. Pontos de partida no repositório

- FATO: a barra tem 54 px e mostra só os projetos, com "Abrir projeto" e "Configurações" fixos no pé (`spec.md:43`, `spec.md:261`, `tokens.css`: `--largura-barra-projetos: 54px`, `--icone-projeto: 36px`).
- FATO: **D-251** está no `decisoes.md` ainda não commitado (`decisoes.md:2277-2283`). Ela autoriza "só as telas, com dados de exemplo, visíveis só com `__MIMIC_DEV__`". O protótipo já existe em `src/interface/modulos/` (ainda não commitado), ligado em `BarraDeProjetos.tsx` e `AreaPrincipal.tsx`. Ele tem seis módulos: Arquivos, Agentes, Automações, Code review, Google Cloud e AWS (`modulos.ts:17-24`). O painel do módulo ocupa o lugar da árvore (`AreaPrincipal.tsx`, diff).
- FATO: a D-055 já previa "painel lateral como lista de vistas com uma registrada e área principal aceitando tipos de aba além de arquivo". Ela também fixa regras permanentes: "rede futura só pelo processo principal, por lista de destinos por integração" e segredos no cofre do Windows (`decisoes.md:547`).
- FATO: a **RG-1** proíbe hoje qualquer rede além do ClickUp e do `gh`. Os processos do Mimic "não fazem conexão de saída nem escutam porta, inclusive local" (`spec.md:525`). Todo módulo de nuvem, a leitura do painel do Kaiser em `localhost:7799` e os hooks HTTP do Claude Code esbarram nessa regra.
- FATO: a spec da v1 deixa fora "Agentes integrados, Ask Kaiser, Kaiser na interface, escrita no ClickUp e no GitHub, aba de git, modos Profissional e Pessoal, … tarefas agendadas" (`spec.md:636`). A D-043 põe o Kaiser na interface "na entrega seguinte à v1". A D-019 diz que a entrega 2 é a aba de git.
- FATO: as pendências da "rodada 6" estão só como lista de temas em `ESTADO.md:17`: "Q1 a Q10 (aba de git, credenciais, ClickUp, modos, Ask Kaiser, troca de conta manual, uso dos limites, histórico único)". O texto das perguntas não está em nenhum arquivo nem branch. Procurei com `git grep` em todas as refs e só existe essa linha.
- FATO (saída de comando nesta máquina): `which gcloud aws` não encontra nem o gcloud nem o AWS CLI, e não existe `C:\Program Files\Amazon`. A pasta do Kaiser não está em `C:\Users\hiper\Downloads\Kaiser` nem em `C:\Users\Eduardo-DEV\Downloads\Kaiser`. `KAISER_HOME` está vazio no shell, e nenhum registro de plugin do Claude Code cita "kaiser". O `gh` está instalado. Consequência: nesta máquina, nenhum dos módulos de nuvem nem o do Kaiser teria dados reais hoje.

## 1. Como as IDEs organizam a barra lateral

### VS Code
- FATO: a Activity Bar fica "on the far left" e troca entre views. Ela mostra indicadores de contexto, como a contagem de alterações do Git. Pelo botão direito dá para mostrar ou esconder views, e a ordem muda arrastando. A Primary Side Bar alterna com Ctrl+B e pode ir para a direita. A Secondary Side Bar fica do lado oposto e por padrão guarda o Chat. O Panel fica embaixo, pode ir para os lados e guarda terminal, saída e problemas. (https://code.visualstudio.com/docs/getstarted/userinterface)
- FATO: extensões contribuem "View Containers" para `activitybar` e `panel`. Cada view tem um `when` que controla quando aparece (https://code.visualstudio.com/api/references/contribution-points). Pelo guia de UX, não se deve duplicar ícone nem "Use an Activity Bar item to open a Webview Panel" (https://code.visualstudio.com/api/ux-guidelines/activity-bar).
- FATO: o selo da view (`ViewBadge`) tem `tooltip` e valor numérico (`vscode.d.ts`, `export interface ViewBadge`, https://raw.githubusercontent.com/microsoft/vscode/main/src/vscode-dts/vscode.d.ts).
- FATO: no VS Code a Activity Bar não tem "projetos". É um projeto por janela.

### JetBrains
- FATO: as tool windows ficam nas barras laterais e inferior. Algumas aparecem só quando o projeto tem certa estrutura (Maven, Spring) ou depois de uma ação (Run, Debug). O ícone esconde ou move a janela pelo botão direito e muda de lugar arrastando. Os atalhos vão de Alt+1 a Alt+0 (Project, Bookmarks, Find, Run, Debug, Problems, Structure, Services, Version Control, Commit). Shift+Esc esconde a janela ativa e F12 volta para a última. (https://www.jetbrains.com/help/idea/tool-windows.html)
- FATO: o DataGrip tem a opção "Read-only" por fonte de dados. A própria JetBrains avisa que, se o driver não suportar, a escrita ainda pode passar pelo console (https://www.jetbrains.com/help/datagrip/2026.3/data-sources-and-drivers-dialog.html, via busca).

### Cursor, Zed e Orca
- FATO, fonte secundária: o Cursor 3 (2026-04-02) trouxe uma "Agents Window" opcional. Uma barra lateral lista os agentes locais e de nuvem. No fórum há reclamações de layout fixo e de mudança constante da interface: "PLEASE STOP mucking about with the UI", "Agent sidebar moved to the left after latest update" (https://infoq.com/news/2026/04/cursor-3-agent-first-interface/, https://forum.cursor.com/t/agent-sidebar-moved-to-the-left-after-latest-update/169390).
- FATO: o Zed tem três docks (esquerda, direita e baixo). O botão direito no ícone do painel muda o dock, e os botões podem ser escondidos (`"git_panel": {"button": false}`). O layout "agentic", com Threads à esquerda, é opcional para quem já usava o Zed (https://zed.dev/blog/new-panel-system, https://zed.dev/docs/visual-customization.html, https://zed.dev/blog/parallel-agents).
- FATO: a barra lateral do Orca agrupa os worktrees por projeto, com filtro e paleta de salto. As automações aparecem só pela CLI na documentação que achei (https://onorca.dev/docs/model/worktrees).
- Não verificado: Windsurf.

### Projetos e módulos na mesma barra
Nenhuma das IDEs citadas mistura "projetos abertos" e "módulos" numa barra só. VS Code e JetBrains usam uma janela por projeto. Orca e Cursor listam projetos ou agentes dentro do painel. O padrão do Mimic hoje é o de Slack e Discord: um trilho de "espaços" à esquerda e o conteúdo ao lado. (HIPÓTESE de leitura de mercado.)

Opções para o Mimic:

| Opção | Como fica | Prós | Contras |
|---|---|---|---|
| A (o protótipo) | Um trilho com projetos em cima (rolam), módulos fixos abaixo e pé fixo | Um lugar só, sem perder largura | Altura (ver abaixo) |
| B | Módulos como abas no topo do painel lateral, como a header da tool window ou o painel de contexto | Não custa nada no trilho | Fica um nível mais fundo e com menos sinal de selo |
| C | Dois trilhos, projetos (54) e módulos (cerca de 40) | Separação clara | Tira largura da área principal, que tem mínimo de 320 e 641 px (R-06.5) |
| D | Projetos num seletor e o trilho só com módulos, estilo VS Code | Padrão conhecido | Perde Ctrl+1 a 9 visual e os indicadores por projeto (R-01.9, D-033) |

FATO, calculado dos tokens e do CSS: na janela mínima de 800×500 (R-06.5), o corpo tem 500 − 38 − 26 = 436 px. O bloco de módulos do protótipo ocupa cerca de 267 px: 6 × 40 de botão, mais as folgas de 2 px entre botões, 8 + 8 de preenchimento e a borda (`modulos.css:4-22`). O pé ocupa cerca de 96 px, considerando botões de 36 px (este tamanho é HIPÓTESE). Sobram cerca de 55 px para a lista de projetos, ou seja, **um projeto visível**. A CA-01.12 ainda passa, porque a barra rola, mas o uso fica ruim. Isso pede uma regra de altura.

### Selos, estado, atalhos, reordenar e esconder
- FATO, pelas fontes acima: as IDEs usam contagem para "pendências" (Git), ponto ou barra de progresso para "rodando", e esconder ou reordenar pelo botão direito ou arrastando.
- Restrições que já valem no Mimic: R-06.2 exige forma própria e segundo sinal além da cor. Os atalhos Ctrl+1 a 9 já são dos projetos (R-06.8), Ctrl+Shift+E foca a árvore, e com o foco no terminal o Mimic só captura atalhos de navegação (D-060). F-01 deixa "reordenar à mão" fora de escopo (`spec.md:67`).

## 2. Módulos: o que existe, jornadas, estados, erros e regras

### 2.1 Agentes
- FATO: as decisões já tomadas são estas. Sessão de agente é o programa oficial num terminal (D-031). Claude Code e Codex têm botão, e os outros entram por comando cadastrado (D-032). O estado da sessão (trabalhando, esperando você, terminou) aparece no ícone do projeto e "numa lista de sessões", com notificação (D-033). O worktree é opcional (D-034). O coordenador é o Kaiser (D-037).
- FATO: o Claude Code tem os hooks `SessionStart`, `Notification`, `PermissionRequest`, `Stop`, `StopFailure`, `SubagentStart`/`SubagentStop`, `SessionEnd` e `CwdChanged`, entre outros. Eles recebem JSON com `session_id`, `transcript_path` e `cwd`. Existem hooks de comando, que leem stdin, e hooks HTTP, que fazem POST (https://code.claude.com/docs/en/hooks).
- HIPÓTESE: hook HTTP exige o Mimic escutando uma porta, o que fere a RG-1. Um hook de comando que grava num arquivo ou num pipe do Mimic não fere.
- Jornada: Nova sessão → escolher agente, conta (D-036), pasta ou worktree → terminal abre → estado "trabalhando" → "aguarda você" (PermissionRequest ou Notification) → selo, mais notificação do Windows → clicar leva ao terminal → "terminou" ou "falhou" → histórico.
- Estados: iniciando, trabalhando, aguardando você, ocioso, terminou, falhou (StopFailure), encerrado.
- Erros: programa do agente não instalado; conta sem login; limite de uso atingido (o `cswap` do Kaiser, `visao.md:143`); sessão de projeto fechado; hook não instalado (o estado fica "desconhecido").
- Regra pendente: o protótipo mostra "Kaiser · revisor — Pede aprovação para rodar migração". Aprovar pelo painel, sem ir ao terminal, é escrita no agente e precisa de regra.

### 2.2 Automações
- FATO: a D-039 define "pedido a um agente em horário marcado ou em intervalo, por projeto, executado só com a IDE aberta", com regra em aberto para o horário perdido. O protótipo vai além e inclui gatilhos por evento ("Testes ao fazer push", "Lint da branch" ao trocar de branch) e "Backup do banco de homolog" (`PainelDoModulo.tsx:101-108`). Isso é escopo novo: gatilho por evento e ação sem agente.
- FATO: o Orca tem automações pela CLI (fonte acima). O Claude Code tem a skill embutida `/loop` (https://code.claude.com/docs/en/slash-commands).
- Ciclo de vida: criar, editar, pausar, retomar, rodar agora, excluir, histórico de execuções, exportar.
- Casos especiais: horário perdido com a IDE fechada (rodar ao abrir, pular ou perguntar); duas execuções sobrepostas; projeto indisponível; agente no limite de uso; automação que escreve (git push, banco) e precisa de confirmação; execução que custa (consulta paga ou limite do Claude).

### 2.3 Code review
- FATO: a extensão de PRs do GitHub para VS Code lista e navega PRs, revisa com comentário no editor, faz checkout e cria branch a partir de issue (https://marketplace.visualstudio.com/items?itemName=GitHub.vscode-pull-request-github).
- FATO: o CodeRabbit revisa alterações locais ("Uncommitted changes" ou "All changes"). Extensão, CLI e PR têm cada um seu limite de revisões por hora, e o número exato não foi obtido (https://docs.coderabbit.ai/ide/review.md).
- FATO: o Claude Code traz `/code-review` (alias `/review`) e `/security-review` (https://code.claude.com/docs/en/slash-commands). O Kaiser tem o revisor Floki, memória de "reviews" e a aba "Reviews" no painel Tervore (`visao.md:138-140`).
- Sobreposição: F-16 já mostra a PR da branch, só leitura, sem aprovar, comentar nem mesclar (`spec.md:519`). A D-035 prevê revisar o diff do agente com comentário devolvido a ele.
- Jornada: abrir o módulo → "Aguardando você" (`gh` busca PRs com review pedido) → abrir a PR (no painel de contexto ou numa aba de diff) → "Revisar com o Kaiser" (sessão de agente com a skill de review) → achados → aprovar ou comentar no GitHub (escrita, fora da v1).
- Erros: `gh` sem login ou ausente (R-16.7 já define os textos); PR de repositório não aberto como projeto; limite de uso do agente; revisão longa interrompida.

### 2.4 GCP: consultas no banco
- FATO: o Cloud SQL Studio roda DDL, DML e DQL no console. Ele autentica por IAM ou por usuário do banco e exige `roles/cloudsql.studioUser` e permissões no banco. Resposta acima de 10 MB é truncada, pedido com mais de 5 minutos é cancelado e não dá para aumentar o `STATEMENT_TIMEOUT`. São no máximo 10 `executeSql` simultâneos por instância. Se um comando falha, todos são abortados, e cada execução abre uma sessão nova. **Não é só leitura.** (https://docs.cloud.google.com/sql/docs/postgres/manage-data-using-studio)
- FATO: existe uma API REST `instances.executeSql` (Cloud SQL Data API) no host `sqladmin.googleapis.com`. Ela pede que a instância tenha o acesso pela Data API ligado. Usuário com senha exige a senha guardada no Secret Manager da região (https://docs.cloud.google.com/sql/docs/postgres/admin-api/rest/v1/instances/executeSql, via busca).
- FATO: na autenticação IAM do banco, o token OAuth "only valid for one hour". O Auth Proxy e os conectores renovam o token sozinhos (https://docs.cloud.google.com/sql/docs/postgres/iam-authentication).
- FATO: o Kaiser já depende do `gcloud` e tem skill de banco (`visao.md:141-142`).
- Caminhos técnicos (HIPÓTESE de desenho):
  - (a) Data API pela REST, sem porta local, mas exige que a empresa ligue a Data API;
  - (b) Cloud SQL Auth Proxy num processo, que abre porta local e fere a RG-1;
  - (c) reusar o script do Kaiser;
  - (d) o agente consulta e o Mimic só mostra o resultado.
- Jornada: escolher o ambiente (homolog ou produção, com marca forte) → instância → escrever ou abrir uma consulta salva → conferir a consulta (só leitura?) → rodar → resultado em tabela numa aba → copiar ou exportar (com aviso LGPD) → cancelar se demorar.
- Erros: sem gcloud (FATO nesta máquina); ADC expirado; sem permissão `executeSql`; instância parada; tempo esgotado; resultado truncado; consulta de escrita barrada.

### 2.5 GCP: links efêmeros
Lista de interpretações na seção 3. O protótipo assume duas delas: arquivo em `gs://` com prazo e preview de Cloud Run com prazo (`PainelDoModulo.tsx:154-157`). Pela documentação lida, o Cloud Run não dá prazo à tag.

### 2.6 AWS CloudWatch
- FATO: o AWS Toolkit for VS Code navega grupos e streams de log, busca por padrão de filtro com intervalo de tempo e abre o resultado no editor, com "Save Log to File". Ele também acompanha ao vivo (Live Tail), que para por CodeLens ou ao fechar o editor, e avisa que o Live Tail "incur costs by session usage time, per minute". (https://docs.aws.amazon.com/toolkit-for-vscode/latest/userguide/cloud-watch-search.html, https://docs.aws.amazon.com/toolkit-for-vscode/latest/userguide/cloudwatch-livetail.html)
- FATO: o Logs Insights tem o comando `estimate`, que devolve o volume estimado "without running the query" e "incurs no CloudWatch Logs Insights query charges". A própria AWS adverte: no console, "cancel all your queries before you close … Otherwise, queries continue to run until completion". (https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/CWL_QuerySyntax-Estimate.html, https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/CWL_QuerySyntax.html)
- FATO, cotas: StartQuery 10/s; GetQueryResults 10/s; FilterLogEvents 10/s na maior parte das regiões (sa-east-1 não aparece com valor próprio); GetLogEvents 25/s; Live Tail com 15 sessões simultâneas por conta e 10 grupos por sessão (https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/cloudwatch_limits_cwl.html).
- Jornada: perfil e região → grupos de log (filtro por prefixo) → (a) buscar por padrão e intervalo; (b) consulta Insights com estimativa antes e confirmação acima do teto; (c) acompanhar ao vivo com parada automática → abrir o evento → copiar ou salvar. Os alarmes em ALARM aparecem como selo.
- Erros: sessão SSO expirada (exige `aws sso login`, que abre o navegador); perfil inexistente; throttling; consulta cancelada; resultado parcial.

### 2.7 Outros módulos que o domínio sugere
| Módulo | Situação | Recomendação |
|---|---|---|
| Git | Já decidido como entrega 2 (D-019) | É o módulo mais natural para a barra (Activity Bar do VS Code, Alt+9 e Alt+0 no JetBrains) |
| ClickUp | F-16 já cobre a task da branch | Uma lista "minhas tasks" seria um módulo; escrita é rodada 6 |
| Deploys (Cloud Build, Cloud Run, GitHub Actions) | Não pedido | Futuro; só leitura do estado |
| GCP Logging | Não pedido, mas é o par do CloudWatch no GCP | FATO: `entries.list` tem cota de 60 por minuto por projeto e "Cannot be increased" (https://docs.cloud.google.com/logging/quotas) |
| Segredos (Secret Manager) | Não pedido | Não recomendo: exibir segredo na interface fere a D-055 ("segredos … nunca na interface") |
| Navegador de desenvolvimento | D-038 | Pode virar módulo depois |
| Uso dos limites das contas | D-028 | Status bar ou módulo Agentes |

## 3. "Links efêmeros" no GCP: interpretações para o grill

1. **Signed URL do Cloud Storage.** FATO: "limited permission and time"; no V4 o prazo máximo é de 7 dias (604800 s). "Anyone who knows the URL can access the resource". Não há revogação individual: o link só morre no prazo ou com a rotação da chave. O URL é assinado por conta com permissão, em geral uma conta de serviço (https://docs.cloud.google.com/storage/docs/access-control/signed-urls). HIPÓTESE: assinar sem chave exige impersonar uma conta de serviço (`gcloud storage sign-url --impersonate-service-account`, a conferir). Para o produto: um link de arquivo com CPF circula sem controle até expirar. O "Revogar" do protótipo não existe para esse tipo.
2. **Tag de revisão do Cloud Run (preview).** FATO: o URL é `https://TAG---serviço-hash.a.run.app`; cria-se com `gcloud run deploy … --no-traffic --tag`, remove-se com `--remove-tags`. A página não traz prazo nem limite de tags. O mínimo de instâncias no nível do serviço não vale para revisões com tag, e o mínimo no nível da revisão vale (custo) (https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration). A "expiração" teria de ser o Mimic removendo a tag. Se o link é público ou exige login depende do IAM e do ingress do serviço (não consta na página).
3. **Proxy local para serviço Cloud Run privado.** FATO: `gcloud run services proxy` abre localhost (padrão 8080) com o token de identidade da conta ativa e aceita `--tag` (https://docs.cloud.google.com/sdk/gcloud/reference/run/services/proxy). O link vale enquanto o processo roda. Se o Mimic hospedar esse processo, fere a RG-1. Num terminal, não fere.
4. **Túnel IAP.** FATO: `gcloud compute start-iap-tunnel` abre uma porta local cifrada até uma VM sem IP público e exige `roles/iap.tunnelResourceAccessor` (https://docs.cloud.google.com/iap/docs/using-tcp-forwarding). Serve para chegar ao banco por bastion (HIPÓTESE).
5. **Conexão efêmera ao Cloud SQL** pelo Auth Proxy com IAM automático, com token de 1 h (fonte em 2.4).
6. **Canal de preview do Firebase Hosting.** FATO: URL `PROJECT--CANAL-hash.web.app`, "sharable, temporary", pública, usando recursos reais do projeto (https://firebase.google.com/docs/hosting/test-preview-deploy). O prazo padrão não foi obtido.
7. **Token de acesso curto** (`gcloud auth print-access-token` ou ID token) para chamar uma API interna. HIPÓTESE: duração de 1 h, como no item 5.
8. **Link para o console** (Logs Explorer, SQL Studio) já com a consulta preenchida. Não é efêmero, mas pode ser o que ele chama de "link".
9. **Função do próprio sistema da empresa** que gera link com validade (comprovante, extrato, convite). HIPÓTESE: só ele sabe.
10. **Pre-signed URL do S3**, se o mesmo conceito valer também do lado AWS.

## 4. Autenticação e segurança

### Como cada integração autentica
- FATO, GCP: o ADC procura, nesta ordem, `GOOGLE_APPLICATION_CREDENTIALS`, depois o arquivo do `gcloud auth application-default login` (no Windows, `%APPDATA%\gcloud\application_default_credentials.json`), depois o servidor de metadados. Impersonar conta de serviço é possível com `--impersonate-service-account`. As chaves de conta de serviço "create a security risk and are not recommended" (https://docs.cloud.google.com/docs/authentication/application-default-credentials).
- FATO, AWS: o caminho recomendado é o IAM Identity Center. `aws sso login` abre o navegador (PKCE) e o token fica em `~/.aws/sso/cache`. As credenciais da função renovam sozinhas enquanto a sessão SSO vale; quando ela expira, "you must explicitly renew them". Os perfis ficam em `~/.aws/config` com `sso_session`, `sso_account_id` e `sso_role_name` (https://docs.aws.amazon.com/cli/latest/userguide/cli-configure-sso.html). O AWS Toolkit detecta sozinho as credenciais do CLI e desaconselha usuário IAM com chave longa "when … working with real data" (https://docs.aws.amazon.com/toolkit-for-vscode/latest/userguide/setup-credentials.html).
- FATO, GitHub: o Mimic já usa o `gh` sem guardar credencial (R-16.7).
- Recomendação (HIPÓTESE de desenho): seguir o modelo do `gh` (R-16.7). O Mimic chama `gcloud` e `aws` por caminho absoluto, sem shell, com lista fechada de subcomandos, projeto ou perfil explícitos e saída validada, e nunca vê nem guarda o token. Assim cumpre a D-055 sem cofre novo. O custo é latência por chamada (HIPÓTESE: o `gcloud` no Windows demora na partida; medir) e a dependência dos CLIs, que hoje não existem nesta máquina.

### Riscos
- **Credencial legível por agentes**: o ADC e o cache do SSO ficam em arquivo do usuário, e todo agente no terminal os lê. É o mesmo risco já aceito para o token do ClickUp (`spec.md:626`), agora com acesso à nuvem da empresa.
- **Consulta destrutiva em produção**: o SQL Studio aceita DML e DDL (FATO acima). A trava do DataGrip pode falhar conforme o driver (FATO acima). A única garantia real é um usuário de banco só com SELECT, ou uma réplica de leitura. "Transação somente leitura" e filtro de SQL no Mimic são defesas extras, que a própria sessão pode contornar (HIPÓTESE técnica sobre PostgreSQL, não reconferida aqui).
- **Erro humano de ambiente**: rodar em produção achando que é homologação. Precisa de marca de ambiente constante, que não seja só a cor (R-06.2), e de confirmação digitada para produção.
- **Conteúdo de terceiros**: resultado de consulta e evento de log são conteúdo não confiável, no perfil "externo" de R-15.10, como em R-16.8. Uma linha de log com sequência de escape ou HTML não pode executar nada.
- **Dado real enviado a agente**: o protótipo mistura "Agentes" e "banco". Enviar resultado de consulta ao Claude transfere dado pessoal a um terceiro fora do país (HIPÓTESE jurídica; ver LGPD abaixo). A R-16.8 já proíbe enviar conteúdo do painel ao agente "por iniciativa do Mimic". O mesmo deve valer aqui.

### LGPD e sigilo bancário
- FATO, Lei 13.709/2018: art. 6º, III (necessidade: "limitação do tratamento ao mínimo necessário"); art. 6º, VII (segurança); art. 46 (medidas de segurança técnicas e administrativas); art. 48 (comunicar incidente à ANPD e ao titular); art. 12 (dado anonimizado não é dado pessoal, salvo reversão) (https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm).
- FATO, fonte secundária: a Resolução CMN 4.893/2021 rege a segurança cibernética e a nuvem das instituições financeiras. Foi alterada pela CMN 5.274/2025, que inclui "mecanismos de rastreabilidade" (https://okai.com.br/documento/2021-02-26/resolucao-cmn-n-4-893, https://www.legisweb.com.br/legislacao/?id=488277). Ela obriga a instituição, não o Eduardo diretamente.
- HIPÓTESE: a LC 105/2001 (sigilo bancário) se aplica a dados de clientes da Hiperbanco. O texto não foi reaberto nesta pesquisa.
- Consequências propostas:
  - nada do resultado vai para disco, log ou recuperação de F-13 sem ação explícita;
  - exportar avisa sobre dados pessoais;
  - mascarar colunas sensíveis (CPF, e-mail, telefone) por padrão, com "mostrar" por clique;
  - nada é copiado para a área de transferência sem gesto;
  - a captura de tela pelo agente (D-038) não alcança a aba de resultados.
- Questão fiscal: nenhuma. É uso pessoal, sem venda nem nota.

### Somente leitura ou escrita
Recomendação: a primeira entrega de cada módulo é só leitura, como foi feito no F-16. A escrita (gerar link, mexer em tag do Cloud Run, aprovar PR, rodar automação que escreve) entra depois, com confirmação no padrão dos hooks do Kaiser ("confirmação de escrita em ClickUp e GitHub", `visao.md:137`).

## 5. Custo

| Item | Preço ou regra | Fonte |
|---|---|---|
| CloudWatch Logs Insights | US$ 0,005 por GB varrido em us-east-1 (outras regiões, "similar") | FATO, fonte secundária: blog de lançamento e guias. A página oficial de preços não mostrou o valor na parte lida (https://aws.amazon.com/cloudwatch/pricing/). sa-east-1 não conferido. HIPÓTESE, fonte secundária: o volume varrido conta descomprimido (https://dev.classmethod.jp/articles/cloudwatch-logs-insights-scan-volume-cost) |
| `estimate` | Sem custo | FATO (acima) |
| Live Tail | 1.800 min grátis por mês, depois US$ 0,01 por minuto | FATO (https://aws.amazon.com/cloudwatch/pricing/) |
| Camada gratuita de logs | 5 GB por mês, somando ingestão, arquivamento e varredura do Insights | FATO (mesma página) |
| BigQuery sob demanda | 1 TiB por mês grátis por conta, depois US$ 6,25 por TiB | FATO (https://cloud.google.com/bigquery/pricing, via busca) |
| BigQuery, controles | Com teto de bytes, a consulta acima do teto "fails without incurring a charge". `LIMIT` não reduz o lido em tabela sem cluster. Preview de tabela é "at no charge" | FATO (https://docs.cloud.google.com/bigquery/docs/best-practices-costs) |
| Cloud SQL Data API, signed URL (saída de dados), GetLogEvents/FilterLogEvents | Não conferido | — |
| Cloud Run com tag | Mínimo de instâncias na revisão cobra | FATO (acima) |
| Limite das contas Claude | Revisão do Kaiser e automações com agente consomem o limite semanal, que já é restrição declarada dele (`ESTADO.md:3`: "por causa do limite semanal da conta") | FATO |

Regras propostas: estimar antes de toda consulta paga e mostrar o valor; confirmar acima de um teto; Live Tail com parada automática; cancelar a consulta (StopQuery) ao fechar aba, projeto ou Mimic; nenhuma atualização automática de consulta paga; contador de uso do mês no módulo.

## 6. Funcionalidades por prioridade (proposta)

**Essencial**, na primeira entrega da barra de módulos:
- trilho com grupos de projetos e de módulos, com regra de altura e de estouro;
- módulo aberto lembrado por projeto;
- esconder módulo;
- selo de "precisa de você" com texto acessível;
- Agentes: lista de sessões (D-033) com estado e salto para o terminal;
- Code review: PRs aguardando você, pelo `gh`, só leitura;
- tela de "não configurado" para cada módulo (CLI ausente, sem login), com a instrução.

**Importante**:
- CloudWatch: grupos, busca por padrão, Insights com estimativa, Live Tail com parada, alarmes;
- GCP banco: só leitura, em homolog ou réplica, consultas salvas, resultado em aba e mascaramento;
- Automações por horário (D-039);
- equipe e memória do Kaiser lidas dos arquivos.

**Futuro**:
- links efêmeros, depois de definido o sentido;
- escrita (aprovar ou comentar PR, gerar link, remover tag);
- gatilhos por evento;
- banco de produção;
- GCP Logging, deploys, uso dos limites;
- reordenar módulos;
- ClickUp como lista.

## 7. Regras de negócio e casos excepcionais a especificar

- **Cancelar**: consulta longa (SQL com 5 min de teto no Studio; Insights continua rodando se não for cancelado); Live Tail; sessão de agente; automação em curso.
- **Desfazer ou estornar**: link assinado não é revogável (só pelo prazo); a tag do Cloud Run pode ser removida; escrita no banco não tem desfazer.
- **Erro humano**: ambiente errado; consulta sem WHERE; perfil AWS de outra conta; projeto Mimic ligado ao projeto GCP errado.
- **Dado faltante**: CLI ausente; sem login; sessão SSO vencida; ADC vencido; Kaiser não encontrado (FATO nesta máquina); sem rede (RG-3 e CA-16.19 exigem abrir dentro do tempo); cota ou throttling; resultado truncado (10 MB).
- **Ciclo de vida**:
  - consultas salvas (criar, editar, renomear, duplicar, excluir, exportar; onde vivem: na pasta do projeto, versionadas, ou nos dados do Mimic?);
  - automações (criar, editar, pausar, excluir, histórico, horário perdido);
  - sessões de agente (abrir, encerrar, retomar, arquivar);
  - links (gerar, copiar, listar, expirar, remover).
- **Estado inicial (onboarding)**: cada módulo sem configuração mostra o que falta e um único passo: "Instale o Google Cloud CLI", "Rode `aws sso login --profile X` num terminal", "Defina o projeto GCP deste projeto".
- **Interação com a v1**: F6 e regiões (o painel do módulo hoje fica dentro de `<aside aria-label="árvore">`); Ctrl+Shift+B esconde "a árvore", e falta dizer se esconde o módulo; o painel de contexto (F-16) é a "Secondary Side Bar" e não deve duplicar Code review.

## 8. Observações sobre o protótipo D-251 (não é auditoria, só o que pesa nas perguntas)

1. O módulo ativo é global para a janela e não é gravado (`modulos.ts:27-44`). Ao trocar de projeto, o módulo continua aberto.
2. O número do selo está com `aria-hidden="true"` e o botão só diz o rótulo (`BarraDeModulos.tsx:20-29`). O leitor de tela não ouve "3 PRs aguardando", o que contraria a ideia de R-06.2 e R-06.6. O ponto "ativo" também é só visual.
3. O painel do módulo herda a região e o rótulo "árvore" (`AreaPrincipal.tsx`, diff). F6 e os anúncios vão dizer "árvore" com outro conteúdo.
4. A conta de altura em 800×500 deixa cerca de um projeto visível (seção 1).
5. Os exemplos assumem escopos ainda não decididos: "Backup do banco de homolog" é automação com escrita; "Revogar" não aparece, mas "expira em" sugere controle de prazo; "preview · pr-482 · Cloud Run · expira em 3 min" assume prazo em tag, que o Cloud Run não tem pela documentação.
6. Os dados de exemplo usam nomes como "hb-homolog", "pg-core", "maria" e "joao". O repositório tem remoto no GitHub. Vale confirmar que são fictícios.

## 9. Perguntas para o Eduardo, com recomendação

**A. Barra e navegação**
1. Projetos e módulos no mesmo trilho de 54 px? **Recomendo** sim (opção A): projetos em cima rolando, módulos abaixo, pé fixo. Abaixo de uma altura (por exemplo 640 px) os módulos se recolhem num botão "Módulos" com menu.
2. O módulo aberto é da janela ou de cada projeto? **Recomendo** por projeto, como a visão (R-06.5). O contexto de nuvem (projeto GCP, perfil e região AWS) tem um padrão por projeto Mimic.
3. O conteúdo do módulo fica no lugar da árvore e os detalhes (consulta, resultado, log, diff) abrem como aba na área principal? **Recomendo** sim (D-055). O painel lateral só lista e resume.
4. Esconder e reordenar módulos? **Recomendo** esconder já (botão direito e configurações) e reordenar depois. Hoje nem os projetos se reordenam (F-01).
5. Atalhos dos módulos? **Recomendo** um atalho para alternar entre Arquivos e o último módulo, mais a lista de módulos no menu. Evitar Alt+número por causa dos terminais (D-060) e não tocar Ctrl+1 a 9.
6. O que acende o selo? **Recomendo** só o que precisa de você: agente aguardando, PR com revisão pedida, alarme em ALARM. "Rodando" é ponto, sem número. Sempre com texto acessível.
7. Code review e o painel de contexto (F-16): o módulo lista as PRs de todos os repositórios e o detalhe continua no painel? **Recomendo** sim.

**B. Escopo**
8. Quais módulos entram na primeira entrega? **Recomendo** Agentes e Code review, porque usam o que já existe (`gh`, terminais). Nuvem vem depois.
9. Automações: só "pedido a agente com horário" (D-039) ou também gatilho por evento e ação sem agente (push, troca de branch, backup)? **Recomendo** D-039 primeiro.
10. Quem faz a revisão: o Kaiser (Floki), o `/code-review` do Claude, o CodeRabbit? Pode escrever no GitHub? **Recomendo** o Kaiser, com resultado local e sem escrita na primeira entrega.
11. Banco: qual motor, quais instâncias, homolog só ou produção também? **Recomendo** homolog ou réplica, com usuário só de leitura dado pela empresa; produção fica para depois.
12. "Links efêmeros" (lista da seção 3): qual destes ele usa hoje, e com que frequência? **Recomendo** começar pelo que ele já faz à mão com `gcloud`.
13. AWS: logs, Insights, Live Tail, alarmes, quais contas e regiões? **Recomendo** alarmes e busca primeiro, com Insights sempre estimado antes.
14. Outros módulos: git (entrega 2), ClickUp como lista, deploys, GCP Logging? **Recomendo** git como módulo quando a entrega 2 vier. Segredos não.

**C. Autenticação, segurança e dados**
15. Delegar a `gcloud` e `aws` como já se faz com o `gh`, sem o Mimic guardar credencial? **Recomendo** sim.
16. Abrir exceções na RG-1 por destino (APIs do Google e da AWS, ou só os CLIs) e, se for o caso, para `localhost:7799` do painel Kaiser? **Recomendo** só os CLIs como processos permitidos, com destino conferido como em CA-16.10, e ler o Kaiser pelos arquivos, sem porta.
17. Dados reais na tela: mascarar CPF e afins por padrão, nada em disco, nunca mandar resultado ao agente? **Recomendo** sim para os três.
18. A política da empresa permite consultar dados de clientes por uma ferramenta pessoal não homologada, e mandar trechos a um agente de IA? Só ele sabe. **Recomendo** confirmar antes de especificar o módulo de banco.
19. Modos Profissional e Pessoal (D-003): os módulos de nuvem aparecem só no Profissional? **Recomendo** sim.

**D. Custo**
20. Teto por consulta e por mês, e quem paga (a conta da empresa)? **Recomendo** estimar sempre, confirmar acima de 1 GB (Insights) ou 10 GB (BigQuery), parar o Live Tail em 10 minutos e mostrar um contador do mês.
21. Revisões e automações com agente gastam o limite semanal do Claude: pode? **Recomendo** mostrar o custo de limite antes de agendar.

**E. Kaiser**
22. O Mimic reimplementa as integrações ou chama os scripts e a memória do Kaiser (que já devolvem JSON e já usam o `gcloud`)? **Recomendo** reusar o Kaiser onde ele já faz, e fazer nativo só o que ele não tem.
23. Onde está o Kaiser nesta máquina? (Não encontrado: ver seção 0.)
24. Os hooks de estado do Mimic entram no `settings.json` global do Claude Code (onde já convivem os do Orca) ou num arquivo separado? **Recomendo** não tocar o global sem confirmação dele.

**F. Ordem**
25. Onde a barra de módulos entra na sequência: depois da rodada de testes da v1, antes ou depois da aba de git (D-019) e do Kaiser na interface (D-043)? **Recomendo** depois dos testes da v1, junto com o Kaiser na interface, porque Agentes é o centro do produto (D-002). O protótipo D-251 continua só em desenvolvimento até lá.

## 10. Não verificado
Windsurf; o preço oficial do Logs Insights em sa-east-1; o custo da Cloud SQL Data API e da saída de dados por signed URL; o prazo padrão do preview do Firebase; o comando `gcloud storage sign-url` com impersonação; o tempo de partida do `gcloud` e do `aws` no Windows; o texto da LC 105/2001; os limites do CodeRabbit; o conteúdo das perguntas da rodada 6.

## Arquivos relevantes
- `C:\Users\Eduardo-DEV\Desktop\projetos\mimic\docs\produto\spec.md` (linhas 28-69, 225, 258-277, 474-525, 626, 636)
- `C:\Users\Eduardo-DEV\Desktop\projetos\mimic\docs\produto\decisoes.md` (D-002 a D-004, D-018, D-019, D-028 a D-040, D-043, D-055, D-251)
- `C:\Users\Eduardo-DEV\Desktop\projetos\mimic\docs\produto\visao.md` (linhas 131-150)
- `C:\Users\Eduardo-DEV\Desktop\projetos\mimic\docs\produto\ESTADO.md` (linha 17)
- `C:\Users\Eduardo-DEV\Desktop\projetos\mimic\src\interface\projetos\BarraDeProjetos.tsx`
- `C:\Users\Eduardo-DEV\Desktop\projetos\mimic\src\interface\projetos\barra.ts`
- `C:\Users\Eduardo-DEV\Desktop\projetos\mimic\src\interface\casca\Casca.tsx`
- `C:\Users\Eduardo-DEV\Desktop\projetos\mimic\src\interface\estilo\tokens.css`
- `C:\Users\Eduardo-DEV\Desktop\projetos\mimic\src\interface\modulos\` (`modulos.ts`, `BarraDeModulos.tsx`, `PainelDoModulo.tsx`, `modulos.css`)
- `C:\Users\Eduardo-DEV\Desktop\projetos\mimic\src\interface\visoes\AreaPrincipal.tsx`

O contrato estava em `C:\Users\Eduardo-DEV\.claude\skills\construir-produto\contrato-auditoria.md`, não no caminho `hiper` indicado. Segui o contrato lido.
