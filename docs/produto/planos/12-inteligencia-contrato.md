# Mimic — Inteligência de linguagem: contrato e base (C14 parte A)

Base da F-15 para as fatias 12 a 16: o runtime dos servidores, o intermediário no principal, o canal com a interface e o cliente no editor. Esta parte entrega CSS, SCSS, LESS, HTML e JSON. Decisões: D-214 a D-221 (a prova está na D-218).

## As peças

- `src/principal/arquivos/servidores-de-linguagem.ts`: acha a pasta `linguagem/` (fora do asar no pacote) e confere o hash de cada arquivo contra `inventario.json`.
- `src/principal/linguagem/inventario.ts`: a lista fechada de servidores (`DefinicaoDeServidor`).
- `src/principal/linguagem/processo.ts`, `enquadramento.ts`, `ambiente.ts`, `memoria.ts`: um processo de servidor (caminho absoluto, sem shell, ambiente limpo, entrada e saída padrão, `taskkill /T /F`), o enquadramento `Content-Length`, o ambiente por lista e a memória da árvore.
- `src/principal/linguagem/supervisor.ts`: estados de R-15.6, início sob demanda, reinício, teto de memória, ociosidade, projeto inativo, encerramento.
- `src/principal/linguagem/intermediario.ts`, `enderecos.ts`, `resposta.ts`, `texto-externo.ts`: o "servidor" que a interface vê; tradução `mimic-doc://` ↔ `file://`; limpeza das respostas.
- `src/principal/canais/linguagem.ts` e `src/compartilhado/canais-linguagem.ts`: os canais. `src/compartilhado/linguagem/contrato.ts`: tipos, limites, prazos e funções puras que a interface também usa.
- `src/servidores/web/`: o servidor próprio de CSS, HTML e JSON sobre as bibliotecas do VS Code, com os esquemas embutidos.
- `src/interface/linguagem/`: `gerente-de-linguagem.ts` (um por página), `cliente-do-projeto.ts` (o `LSPClient` e o espaço de trabalho de cada projeto), `estado-da-linguagem.ts` (a loja que a barra lê), `usar-inteligencia.ts` e `EstadoDaInteligencia.tsx` (barra de status), `aparencia.ts` (tema por tokens), `html-seguro.ts`.
- `scripts/build-servidores.mjs`: monta `linguagem/` em cada build; `scripts/empacotar.mjs` a deixa fora do asar.

## Contrato dos canais

Interface → principal: `linguagem.enviar { projetoId, mensagem }` (JSON-RPC em texto, sem cabeçalho), `linguagem.estado { projetoId }`, `linguagem.reiniciar { projetoId, servidor }`. Principal → interface: `linguagem.mensagem { projetoId, mensagem }` (respostas e `publishDiagnostics`) e `linguagem.estadoMudou` (estado dos servidores do projeto). Detalhes e casos da matriz em `canais.md`.

Regras que não mudam com as fatias:
- A interface só nomeia documento por `mimic-doc://<projeto>/<pasta>/<relativo>`; nunca caminho absoluto, PID ou linha de comando.
- Métodos da interface por lista fechada (`METODOS_DA_INTERFACE`, `PEDIDOS_DE_DOCUMENTO`); pedidos dos servidores respondidos no principal por lista fechada (`aoPedido` do intermediário); só `publishDiagnostics` dos avisos de servidor chega à interface.
- Endereço de servidor só vale dentro da pasta do projeto do documento de origem; fora vira `mimic-fora:`.
- Tamanho (`LIMITE_DA_MENSAGEM`, `LIMITE_DO_DOCUMENTO`, `limitePorLinguagem`), taxa (600 de rajada, 300/s) e prazos (`PRAZO_*` do contrato).
- Texto de servidor no perfil externo; o conteúdo dos documentos e o que os servidores dizem nunca vão para o log.

## Como registrar um servidor novo

1. Arquivos: servidor escrito pelo Mimic entra em `SERVIDORES_PROPRIOS` de `build-servidores.mjs` (e os pacotes que ele embute em `EMBUTIDOS`, para as licenças). Servidor de terceiros: o build copia a pasta do pacote para `linguagem/<id>/` e põe no inventário o hash de cada arquivo que o processo carrega; `verificarArquivosDaLinguagem` passa a conferir a lista dele.
2. Definição em `inventario.ts`: `id`, `nome` (aparece na lista de servidores), `origem` (dos problemas sem `source`), `linguagens` (ids do protocolo), `escopo` (`compartilhado` se não depende do projeto; `projeto` recebe `raizDoProjeto`), `exigeConfianca` (fatia 16: não inicia em projeto restrito), `gatilhosDeSugestao`, `tetoDeMemoriaBytes` (pico medido × 1,5, registrado em decisão), `limitePorLinguagem` se o servidor não aguenta documento grande, `comando` (só caminhos de `linguagem/`; argumentos fixos), `opcoesDeInicio` e `configuracao(secao)` (lista fechada; `null` no resto).
3. Linguagem do arquivo: a extensão entra em `linguagemDoProtocolo` (`contrato.ts`); o id deve bater com o de `linguagens`.
4. Recurso novo do cliente (definição, referências, renomear, formatar, correções): o método entra em `PEDIDOS_DE_DOCUMENTO` com a capacidade, o prazo (5 s; 30 s para renomear e referências) e a fusão; a capacidade entra em `capacidadesDaFachada` e em `CAPACIDADES_DO_CLIENTE`; a extensão do `@codemirror/lsp-client` entra em `extensoesDoCliente` do gerente. Edição em vários arquivos nunca vai direto ao editor: passa pelo aplicador único (R-15.12, fatia 14), que ainda não existe; até lá `updateFile` e `displayFile` do espaço de trabalho não fazem nada.
5. Motivo novo de "indisponível" (PowerShell 7 não encontrado, modo restrito): entra em `MOTIVOS_DE_INDISPONIVEL` e o texto em `NOMES_DOS_MOTIVOS_DE_INDISPONIVEL`.
6. Matriz de canários (CA-15.7): todo servidor do inventário precisa de linha na matriz (fatia 16).

## O que o cliente já faz

- Uma conexão por projeto com aba de inteligência; reconexão quando o principal perde a sessão.
- Documento aberto do surgimento ao fechamento da aba, na tela ou não (D-175); sincronização incremental na aba da tela, texto inteiro fora dela; aba somente leitura sem inteligência.
- Problemas em toda aba aberta, com sublinhado e marca de margem por gravidade, e a contagem "N erros, M avisos" (ou "—") do projeto ativo na barra.
- Sugestões (Enter e Tab aceitam com a lista aberta; até 10 à vista), informação ao passar o mouse em 400 ms, HTML do Markdown filtrado.
- Estado do pior servidor do arquivo ao lado da linguagem, com a lista e "Reiniciar"; anúncio de erro; aviso de reinício por memória.

## O que falta da F-15, por fatia

- 13 (resto): TypeScript e JavaScript (`typescript-language-server` com o TypeScript 6 embutido; TypeScript 7 nativo), servidor de projeto (escopo `projeto`, ociosidade e inatividade de verdade), lista "Problemas" numa aba e clique na contagem (R-15.2, R-15.16), modo restrito como estado do projeto e os canários do TypeScript, "Carregando sugestões…" e "Nenhuma sugestão" (R-15.17), Esc e rolagem fechando a informação, ajuda de parâmetros com Alt+seta (R-15.18), Ctrl+K Ctrl+I e F8 (CA-15.21), servidor de teste substituto (lento, mudo, que cai, hostil) para a bateria.
- 14: definição, tipo, implementação, referências (aba "Referências de <símbolo>"), renomear com o aplicador único e o diálogo, correções rápidas (lâmpada, Ctrl+ponto), formatar com a regra do Prettier, pasta virtual das bibliotecas do Mimic, voltar e avançar, menu de contexto (R-15.12, R-15.14, R-15.19 a R-15.21), arquivos sem aba vistos pelo servidor e configuração conhecida que muda (R-15.13).
- 15: YAML (`yaml-language-server`, compartilhado com o "web"), Python (`basedpyright` sem interpretador do projeto) e PowerShell (PowerShellEditorServices pelo `pwsh` da máquina; "indisponível: PowerShell 7 não encontrado").
- 16: confiança na pasta (faixa, diálogo, guarda, revogar), ESLint (servidor próprio mínimo), Tailwind, TypeScript do projeto, matriz de canários completa, Smart App Control com todos os binários (CA-15.23).

## Riscos

- Nada foi visto com a janela aberta (D-158): o tema da lista de sugestões e das caixas, as marcas da margem desenhadas por CSS, a posição do menu de servidores na barra de status e a política de conteúdo com as folhas do `@codemirror/lint`.
- As medições da D-218 não incluem o IPC do Electron. Uma sugestão de seletor num CSS de 1 MiB custa 39 ms de laço no principal (percentil 95), perto do critério de 50 ms.
- O espaço de trabalho próprio depende de detalhes do `@codemirror/lsp-client` 6.3.0 (o plugin é recriado a cada `setState`; `syncedDoc` e `unsyncedChanges`); atualizar o pacote exige reconferir `cliente-do-projeto.ts`.
- CSS acima de 1 MiB fica sem inteligência (D-218), o que a spec não diz.
- O servidor "web" é um processo para todos os projetos: uma queda leva CSS, HTML e JSON de todos juntos.
