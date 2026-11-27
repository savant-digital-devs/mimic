# Changelog

Todas as mudanças relevantes do Mimic são registradas aqui.

O formato segue o [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e as versões seguem o [Versionamento Semântico](https://semver.org/lang/pt-BR/).

## Como as versões funcionam

- **`1.0.0` é a v1 completa:** as 17 fatias do plano entregues, com os 218 critérios de aceite da [spec](docs/produto/spec.md) provados por teste e a auditoria final sem pendência.
- **Antes disso, cada marco é um pré-lançamento `0.x.0-alpha.N`.** O número do meio acompanha a fatia entregue: `0.1` é a fundação, `0.2` a casca da janela, e assim por diante.
- **`alpha`** quer dizer que o marco tem o código pronto e revisado, mas a v1 ainda não está completa. Cada entrada abaixo diz o que foi verificado e o que ficou pendente.
- O roteiro das próximas versões está em [`docs/produto/MAPA.md`](docs/produto/MAPA.md) e o que cada etapa entrega em [`docs/produto/CHECKPOINTS.md`](docs/produto/CHECKPOINTS.md).

## [Não lançado]

Fechamento da casca da janela (fatia 02) e árvore de arquivos completa com ícones (fatia 03), feitos sem a verificação completa por decisão registrada (D-142 e D-143). Situação das duas: desenvolvido, falta testar.

### Adicionado

- **Árvore de arquivos completa:** abre e fecha pastas em qualquer nível, com pastas antes dos arquivos e ordem natural dos nomes (`arquivo2` antes de `arquivo10`). Desenha só as linhas visíveis, para pastas de até 50.000 itens.
- **Atualização quando o disco muda:** o Mimic observa a pasta do projeto e relê só as pastas abertas que mudaram, mantendo rolagem, seleção e foco. Em pasta de rede, relê a cada 5 segundos.
- **Ícones por tipo de arquivo** em duas famílias (Symbols e Material, licença MIT), copiados no repositório com origem e hash registrados e conferidos no build. Nada é baixado ao rodar.
- **Menu de contexto da árvore:** copiar caminho, copiar caminho relativo, mostrar no Explorer e atualizar; pelo botão direito, pela tecla de menu ou por `Shift+F10`.
- **Teclado na árvore:** setas, Home, End, PageUp e PageDown, com o padrão de árvore para leitor de tela.
- **Links e junções:** marcados na árvore; alvo fora do projeto aparece como "Fora do projeto" e nunca é lido, e link para a rede não gera conexão ao listar.
- **Nomes com caractere invisível** ganham um marcador visível, para um nome não se passar por outro.
- **Faixa "A árvore pode estar desatualizada"** com o botão Atualizar quando a observação do disco falha.

### Alterado

- Uma subpasta que demora a responder mostra o erro só nela; o projeto só fica indisponível se a raiz também não responder.
- O canal `arvore.listar` e a árvore de primeiro nível foram substituídos pela árvore completa.

### Corrigido

- Indicador de comando em execução: um pedido de observação recusado pelo vigia era descartado em silêncio; agora o supervisor é avisado e tenta de novo uma vez, meio segundo depois.
- Ao sair, a gravação dos dados tem limite de 5 segundos, para o Mimic nunca ficar preso fechando, e uma alteração que chega durante a gravação é gravada antes da saída.
- Na árvore de arquivos, pasta e arquivo só se distinguiam pela ordem; a pasta ganhou uma marca.

### Verificação

- Lint, tipos e testes unitários passando.
- Auditoria de entrega por leitura do código (fatia 02: segurança e interface; fatia 03: revisão de cada onda e da tela): aprovadas com ressalvas, sem achado bloqueante.
- **Pendente:** os testes das duas fatias, a verificação completa e a verificação de entrega. Nada da fatia 03 foi executado no programa. A lista está em [`docs/produto/CHECKPOINTS.md`](docs/produto/CHECKPOINTS.md), na dívida de testes. O lançamento `0.2.0` sai quando ela for paga.

## [0.18.0-alpha.7] — 2026-11-27

Temas por projeto e correções da janela (D-289 a D-293).

### Adicionado

- **Temas por projeto:** Padrão, Trabalho, Free e Pessoal, escolhidos nas configurações de cada projeto, com cores, fontes e cantos próprios (D-292).

### Corrigido

- A dica de um botão não fica mais aberta ao voltar para o Mimic com Alt+Tab (D-289).
- Os botões da direita da barra de título não sobrepõem mais a pesquisa (D-290).
- Passar o mouse em Terminal ou Dividir não cria mais barras de rolagem na janela (D-291).
- `npm run preparar` num clone novo não barra mais os binários prontos do servidor do Tailwind (D-293).

## [0.18.0-alpha.6] — 2026-11-27

Pesquisa global, seletor do GitHub na barra de título, organograma das equipes e atualização manual nas Configurações (D-285 a D-288).

### Adicionado

- **Pesquisa global** em `Ctrl+P` e na pílula do centro da barra de título: uma barra só, por cima de tudo, com o fundo desfocado (D-286).
- **Seletor do GitHub na barra de título:** mostra a conta ativa do `gh` e leva à tela de contas (D-285).
- **Organograma das equipes** na aba Agentes e personas: cada equipe com o líder, os capitães e a foto de quem tem; a base (os Maculados) não aparece; cartão do Kaiser nas equipes que ele lidera (D-287).
- Foto da persona lida do arquivo do agente (até 400 KB), pelo canal `claude.listar`.
- **Versão instalada e atualização manual** nas Configurações (seção Sobre): a versão do lançamento, a situação da atualização e os botões "Procurar atualização", "Baixar e instalar" e "Reiniciar agora" (D-288).

### Alterado

- Logo do Claude e do Codex nas contas sem o fundo quadrado.

## [0.18.0-alpha.5] — 2026-11-25

### Corrigido

- **Branch "travada" ao trocar de projeto:** um projeto sem git dentro de uma pasta que é repositório mostrava a branch desse repositório de cima, em geral com o mesmo nome da do outro projeto. Agora ele aparece como "sem git" e não entra na busca automática; a pasta de um monorepo continua mostrando a branch (D-284).

## [0.18.0-alpha.4] — 2026-11-25

Contas do GitHub, busca automática e correções do executável (D-280 a D-283).

### Adicionado

- **Contas do GitHub** na tela Contas e consumo: as contas logadas no `gh`, qual está ativa, trocar, conectar uma nova pelo navegador (com o código na tela) e sair. Cada projeto pode ter a sua conta; ao abrir o projeto, o Mimic troca para ela.
- **Busca automática (`git fetch`) a cada 5 min** nos projetos confiáveis, para os ↑↓ da barra mostrarem o que há para subir e para baixar.
- **Logos de verdade** do Claude e do Codex nas contas.

### Corrigido

- "Atualização falhou" a cada verificação: com a conta ativa do `gh` sem acesso ao repositório do Mimic, a atualização agora tenta as outras contas do `gh`; falha passageira não aparece mais como erro.
- Ícone do Electron na barra de tarefas: agora aparece o do Mimic, também fixado.
- Download da atualização com prazo de 60 min (eram 15), para redes lentas.

## [0.18.0-alpha.3] — 2026-11-25

Barra de módulos no executável (D-279).

### Adicionado

- **Barra de módulos também no executável:** Kaiser, Agentes e personas, Skills, Automações, Code review, Integrações (e Banco de dados e AWS CloudWatch depois de conectados em Integrações). Kaiser, Agentes e personas, Skills e Consumo são reais; os outros ainda são protótipo e mostram o selo "Prévia · dados de exemplo".

### Verificação

- A 0.18.0-alpha.1 baixou, conferiu e instalou a 0.18.0-alpha.2 sozinha no executável real, e o "Reiniciar" abriu a versão nova.

## [0.18.0-alpha.2] — 2026-11-25

Primeira versão entregue pela atualização automática: o mesmo código da 0.18.0-alpha.1, publicado para provar a atualização de uma versão para a outra no executável real.

## [0.18.0-alpha.1] — 2026-11-25

Atualização automática (D-278).

### Adicionado

- **Atualização automática:** o Mimic confere os lançamentos pelo `gh` já logado ao abrir e a cada 4 h. Com versão nova, a barra de status mostra "Versão X disponível"; em "Baixar e instalar", baixa o zip, confere o SHA-256 publicado pelo GitHub, instala em `%LOCALAPPDATA%\Programs\Mimic` e aponta o atalho "Mimic" do Menu Iniciar para a versão nova. "Reiniciar" abre a versão nova.

### Verificação

- 1.582 testes unitários, tipos e lint limpos; testes de integração dos canais de atualização passando no artefato de teste.

## [0.17.0-alpha.2] — 2026-11-25

Contas de IA de verdade (D-277).

### Adicionado

- **Contas do Claude e do Codex:** a conta que o Claude Code e o Codex já usam no computador aparece sozinha; "Conectar conta" cria uma pasta só para a conta nova e abre o login do programa no navegador. Renomear, remover, entrar de novo e escolher a conta que o Kaiser usa.
- **Plano e limites:** o plano e o e-mail de cada conta, a sessão atual (5 h), o limite semanal e o semanal do modelo, com "reinicia em" e "lido há". Os mesmos números do `/usage` do Claude Code e do `/status` do Codex, lidos no máximo uma vez por minuto.
- **Seletor de contas na barra de título**, também no executável, com a conta em uso e o quanto da sessão já foi gasto.

### Corrigido

- Pesquisa global: o nome do arquivo casa sem pontuação ("oktxt" acha "ok.txt").

### Verificação

- 1.564 testes unitários, tipos e lint limpos; testes de integração dos canais de contas passando no artefato de teste.
- **Pendente:** login e leitura dos limites não foram rodados de ponta a ponta contra os provedores; o Codex não foi testado numa máquina com ele instalado.

## [0.17.0-alpha.1] — 2026-11-25

Interface e Kaiser.

### Adicionado

- **Kaiser** na barra lateral e em conversa à direita, com as sessões salvas no disco, análise do arquivo aberto (`Ctrl+Shift+A`) e erros traduzidos.
- **Pesquisa global** (`Ctrl+Shift+F`): pastas, arquivos e texto dentro dos arquivos, numa caixa sobre a janela com o fundo desfocado.
- **Inteligência de linguagem** que indexa ao abrir o projeto; ir para a definição, renomear e as correções esperam a indexação e rodam sozinhos.
- **Controle de código** pela branch na barra de status.

### Verificação

- **Pendente:** o teste de integração `linguagem.estado: sucesso` e os testes de matriz de `projetos.confiar`, `projetos.manterRestrito` e `projetos.revogarConfianca`.

## [0.2.0-alpha.1] — 2026-11-13

Casca da janela e projetos. É a primeira versão em que o Mimic tem a cara do desenho aprovado e em que dá para abrir e organizar projetos.

### Adicionado

- **Barra de título própria**, com os botões da janela e o encaixe do Windows 11, tingida pela cor do projeto ativo.
- **Barra de projetos:** um ícone por projeto com iniciais e cor, troca por clique ou `Ctrl+1` a `Ctrl+9`, dica com nome, caminho e atalho, rolagem quando há muitos.
- **Abrir projeto** pela tela inicial, pelo botão da barra ou por `Ctrl+O`, com recusa de raiz de disco, da pasta de dados do Mimic e de pasta dentro de outro projeto aberto.
- **Menu do projeto** (botão direito, tecla de menu ou `Shift+F10`) com configurações, mostrar no Explorer, fechar e remover da lista.
- **Configurações do projeto:** nome de 1 a 40 caracteres com validação ao digitar e escolha entre 8 cores.
- **Projeto indisponível:** quando a pasta some, o projeto fica na barra com o motivo e as ações tentar de novo, localizar pasta e remover da lista. Abrir a pasta no lugar novo reencontra o projeto sozinho.
- **Visões Editor, Terminal e Dividir**, com seletor na barra de título e divisória arrastável também pelo teclado.
- **Árvore de arquivos do primeiro nível**, com pastas antes, sem `.git` e com limite de 2.000 itens.
- **Tela inicial** para a primeira abertura.
- **Avisos** na interface: erros ficam até serem fechados e avisos saem em 8 segundos.
- **Regiões e foco:** `F6` percorre as regiões da janela e cada projeto lembra onde estava o foco.
- **Detecção de comando em execução** em cada terminal, com custo abaixo de 3% de um núcleo para 15 terminais.
- **Persistência:** projetos, ordem, cores, visão e divisória voltam ao reabrir. Formato 2 de `projetos.json`, com migração do formato anterior e cópia do arquivo original.
- **Avisos sobre os dados do Mimic:** versão mais nova, arquivo ilegível, valores inválidos descartados e falha de gravação.
- **Tokens visuais:** cores, fontes Sora e JetBrains Mono e regras de contraste tiradas do desenho aprovado.
- **Registro de eventos** em arquivo, sem conteúdo de arquivo, de terminal nem variáveis de ambiente.
- **Infraestrutura de teste:** manifesto que liga cada critério de aceite ao teste que o prova, rastreador de telas com checagem de acessibilidade em três tamanhos de janela e dados de teste gerados.

### Corrigido

- A interface carregava a biblioteca de validação e ela testava o uso de `eval`, gerando violação da política de conteúdo em toda abertura.
- O Mimic podia sair no meio da gravação dos dados e perder a visão e o projeto ativo.
- A cópia de segurança dos dados podia ser sobrescrita quando o arquivo principal estava corrompido e a cópia era de uma versão mais nova.
- O projeto ativo saía da vista na barra ao encolher a janela.
- Nome de projeto colado com quebra de linha ficava com espaço no lugar, e marcas de direção de texto não eram removidas.
- O anel de foco não aparecia depois de um atalho com `Ctrl`.
- O limite de tamanho das mensagens entre processos recusava objetos que cabiam.

### Verificação

- Mais de 1.200 testes unitários e de contrato passando.
- Testes de ponta a ponta, de integração, do artefato de uso diário e a prova de carga dos terminais passando, cada grupo conferido depois das correções.
- **Pendente:** a verificação completa em uma única execução com tudo junto e a auditoria de entrega. Por isso este marco é `alpha`.

## [0.1.0-alpha.1] — 2026-11-12

Fundação. Tudo o que não aparece na tela e de que o resto depende.

### Adicionado

- **Janela segura:** interface isolada do sistema, servida por protocolo próprio, com política de conteúdo estrita. Navegação, novas janelas e permissões são negadas.
- **Empacotamento** em dois artefatos, um de teste e um de uso diário, sem compilar nada na máquina.
- **Terminal de verdade** com xterm.js e node-pty, em processo separado, com controle de fluxo para saídas grandes.
- **Encerramento da árvore de processos:** fechar um terminal não deixa processo filho perdido, mesmo se o Mimic cair.
- **Prova de carga:** 15 terminais a 100 linhas por segundo, com troca de terminal abaixo de 200 ms e atraso de tecla abaixo de 50 ms.
- **Contrato entre processos:** canais tipados e validados, com inventário gerado do código.
- **Operações de arquivo confinadas** à pasta do projeto, com a mesma pasta reconhecida por qualquer caminho que leve a ela.
- **Dados do Mimic** versionados, com cópia de segurança, recuperação de arquivo corrompido e pasta separada por ambiente.
- **Instância única:** abrir o Mimic de novo traz a janela existente para a frente.

### Verificação

- Verificação completa passando, com uma exceção conhecida: a prova que exige o Smart App Control do Windows ligado, desligado na máquina de desenvolvimento.

[Não lançado]: https://github.com/savant-digital-devs/mimic/compare/v0.2.0-alpha.1...HEAD
[0.2.0-alpha.1]: https://github.com/savant-digital-devs/mimic/compare/v0.1.0-alpha.1...v0.2.0-alpha.1
[0.1.0-alpha.1]: https://github.com/savant-digital-devs/mimic/releases/tag/v0.1.0-alpha.1
