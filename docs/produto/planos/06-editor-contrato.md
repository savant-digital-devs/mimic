# Fatia 06 — contrato do editor entre o principal e a interface

Parte A do checkpoint C7 (o lado do processo principal). Este documento é o que a parte B (CodeMirror, abas, barra de status e localizar) precisa para usar o que já existe. Decisões: D-171 (fim de linha), D-172 (abrir e gravar), D-173 (marca da própria gravação), D-174 (tamanho da fonte). O inventário gerado dos canais está em `docs/produto/canais.md`.

## Onde está cada coisa

- `src/compartilhado/editor/contrato.ts`: tipos e constantes, sem zod (a interface importa daqui): `ArquivoAberto`, `TextoAberto`, `ArquivoSalvo`, `VersaoDoDisco`, `AtributosDoTexto`, `FimDeLinha`, `MotivoDeSomenteLeitura`, `ConfiguracoesDoMimic`, os limites (`LIMITE_PARA_ABRIR_BYTES`, `LIMITE_PARA_EDITAR_BYTES`, `LIMITE_DA_LINHA_BYTES`, `LIMITE_DO_TEXTO_A_SALVAR`) e a fonte (`FONTE_MINIMA` 10, `FONTE_MAXIMA` 24, `FONTE_PADRAO` 13, `tamanhoDeFonteValido`).
- `src/compartilhado/canais-editor.ts`: os canais com esquema zod (só principal e preload importam, D-139).
- `src/compartilhado/textos.ts`, blocos "Editor e abas" e "Localizar no arquivo": os textos que a spec fixa.
- `src/compartilhado/erros.ts`: `motivoDe(codigo)` dá o `<motivo>` das mensagens. `CONFLITO_DISCO` nunca vira motivo (é estado de aba).
- Principal: `src/principal/canais/editor.ts` (canais), `src/principal/editor/servico-do-editor.ts` (abrir, gravar, fila, lista de abertos), `src/principal/editor/fins-de-linha.ts` e `decodificar.ts` (funções puras), `src/principal/arquivos/arquivo-de-texto.ts` (disco: leitura confinada e substituição atômica).

A interface chama `window.mimic.editor.abrir`, `.salvar`, `.fechar` e `window.mimic.configuracoes.ler`, `.guardar`. Toda resposta é `Resultado<T>`. Não há evento novo nesta parte.

## Regras gerais

- A interface manda sempre `projetoId` + `pastaId` + `relativo` (os mesmos da árvore). Nunca caminho absoluto, e nenhuma resposta traz caminho absoluto (D-050).
- `editor.abrir` devolve `relativo` (o do arquivo real, com links e junções seguidos e a caixa do disco) e `chave` (identidade do arquivo no projeto). A aba guarda os dois: a `chave` deduplica (R-03.1, CA-02.8) e o `relativo` devolvido é o que vai em `editor.salvar`, `editor.fechar`, no ícone, no nome e em "Copiar caminho" (`arvore.copiarCaminho`). O relativo usa `\`.
- O principal não publica aviso pelos canais do editor. Quem mostra aviso e faixa é a interface, com os textos de `textos.ts`.
- O `texto` vai e volta com as quebras de linha como `\n`. O CodeMirror já trabalha assim (`state.doc.toString()` ou `sliceDoc()`), então não configure `lineSeparator`. O BOM não faz parte do texto.

## Abrir

Chamada: `editor.abrir({ projetoId, pastaId, relativo })`. Prazo de 10 s no principal.

Respostas com `ok: true` (campo `tipo`):

- `texto`: `{ relativo, chave, texto, codificacao, bom, fimDeLinha, misto, somenteLeitura, versao }`.
  - `somenteLeitura` nulo: aba editável.
  - `somenteLeitura` `codificacao`, `grande` ou `linha-longa`: aba somente leitura com a faixa `faixaDeSomenteLeitura(motivo)`; digitar não altera o texto e destaca a faixa; a barra de status mostra `SOMENTE_LEITURA`. Nunca chame `editor.salvar` para ela (o principal recusa).
  - `codificacao` é `utf-8` ou `nao-suportada` (o texto foi decodificado só para leitura e pode ter U+FFFD). Para a barra de status: `bom` escolhe entre `CODIFICACAO_UTF8` e `CODIFICACAO_UTF8_COM_BOM`; com `nao-suportada` não há texto de codificação fixado pela spec (em aberto, abaixo).
  - `fimDeLinha` (`LF`, `CRLF` ou `CR`) é o dominante; com `misto` verdadeiro a barra mostra `FIM_DE_LINHA_MISTO`.
  - `versao` é a base do disco da aba: guarde sem mexer e devolva em `editor.salvar`.
- `nao-exibivel`: `{ relativo, chave, motivo: 'binario' }`. A aba existe, sem editor, com `ARQUIVO_BINARIO` e a ação `MOSTRAR_NO_EXPLORER` (`arvore.mostrarNoExplorer`). Ctrl+F não faz nada nela (R-04.6).
- `grande-demais`: `{ relativo, chave }`. Não abre aba: aviso `ARQUIVO_GRANDE_DEMAIS` com a ação `MOSTRAR_NO_EXPLORER`.

Fluxo da interface: chama `editor.abrir`; se já existe aba do projeto com a mesma `chave`, só ativa essa aba e descarta a resposta (não chame `editor.fechar` nesse caso); senão cria a aba.

Respostas com `ok: false`: não cria aba (nem vazia) e mostra o aviso `falhaAoAbrirArquivo(nome, motivoDe(codigo))`. Códigos esperados: `FORA_DO_PROJETO` (link ou junção para fora, R-02.10: "fora das pastas do projeto"), `NAO_ENCONTRADO`, `ACESSO_NEGADO`, `EM_USO`, `CAMINHO_LONGO`, `UNIDADE_INDISPONIVEL`, `TEMPO_ESGOTADO`, `ENTRADA_INVALIDA` (relativo inválido ou pasta) e `INESPERADO`.

## Editar e salvar

Chamada: `editor.salvar({ projetoId, pastaId, relativo, texto, base })`, com `base` igual à `versao` que a aba guarda e `texto` com `\n`.

- `ok: true` → `{ versao, bom, fimDeLinha, misto }`. A aba troca a base pela `versao` nova e atualiza a barra de status. O marcador de não salvo só some se o texto que foi enviado ainda é o texto atual da aba (R-03.6, CA-03.10): guarde o texto (ou a geração do documento) enviado e compare na volta; se a pessoa digitou durante a gravação, a aba continua suja com a base nova.
- O principal preserva BOM e o fim de cada linha (D-171) e não mexe em quebra final nem em espaços. A interface não precisa saber o fim de cada linha.
- Uma gravação por vez por arquivo: o principal enfileira, mas a segunda chamada com a mesma `base` voltaria `CONFLITO_DISCO` (a primeira já trocou o disco). A interface deve esperar a resposta antes de pedir outra gravação da mesma aba, e mandar sempre a base mais recente.
- Limite: 16 MiB de texto (`LIMITE_DO_TEXTO_A_SALVAR`); acima disso volta `ENTRADA_INVALIDA`.

Falha (`ok: false`, qualquer código menos `CONFLITO_DISCO`): a aba fica em "falha ao salvar", suja, com o texto, e a faixa `falhaAoSalvarArquivo(nome, motivoDe(codigo))` com `TENTAR_DE_NOVO` (R-03.10). O principal já fez as 3 tentativas do bloqueio passageiro antes de responder (até cerca de 1 s). Motivos que os critérios pedem: arquivo com atributo somente leitura → `ACESSO_NEGADO` ("acesso negado", CA-03.12); arquivo preso por outro programa → `EM_USO` ("arquivo em uso por outro programa", CA-03.13). Arquivo apagado no disco volta `NAO_ENCONTRADO`: nesta fatia é uma falha comum ("arquivo não encontrado"); o estado "apagado" e o recriar são da fatia 07.

Conflito (`CONFLITO_DISCO`): o disco não é mais a base da aba e nada foi gravado (CA-03.7). A aba entra em conflito e continua suja com o texto. A faixa "Este arquivo mudou no disco" e as ações dela são da fatia 07; nesta fatia a aba só precisa guardar o estado e mostrar a marca de R-03.7 (aba em conflito ou com falha mostra a marca mesmo inativa, e o ícone do projeto ganha o selo de alerta).

## Fechar

`editor.fechar({ projetoId, pastaId, relativo })` quando a aba de texto fecha (com o `relativo` devolvido por `editor.abrir`). Responde `null`; soltar o que não está aberto não é erro. Projeto que sai da barra solta os arquivos dele sozinho, no principal. Serve para o principal saber quais arquivos têm aba (base da detecção de alteração externa da fatia 07).

O diálogo curto de fechar aba suja (R-14.6, CA-03.4) é da interface: `SALVAR`, `NAO_SALVAR`, `CANCELAR`.

## Tamanho da fonte

- `configuracoes.ler({})` → `{ tamanhoDaFonte }`, sempre de 10 a 24.
- `configuracoes.guardar({ tamanhoDaFonte })` → as configurações em vigor. Fora da faixa ou não inteiro é `ENTRADA_INVALIDA`: a interface limita antes (`tamanhoDeFonteValido`).
- A interface lê na carga, aplica ao token `--tamanho-codigo` (o editor usa o token; o terminal lê o token só ao abrir, em `sessao-terminal.ts`, então precisa receber o tamanho novo), e chama `guardar` a cada Ctrl+=, Ctrl+- e Ctrl+0. O principal grava com atraso e funde as alterações.

## Textos já criados (`textos.ts`)

`ARQUIVO_GRANDE_DEMAIS`, `ARQUIVO_BINARIO`, `CODIFICACAO_NAO_SUPORTADA`, `ARQUIVO_GRANDE`, `LINHA_MUITO_LONGA`, `faixaDeSomenteLeitura(motivo)`, `falhaAoAbrirArquivo(arquivo, motivo)`, `falhaAoSalvarArquivo(arquivo, motivo)`, `abaNaoSalva(arquivo)`, `arquivosNaoSalvos(n)`, `SALVAR`, `NAO_SALVAR`, `FECHAR_OUTRAS`, `FECHAR_TODAS`, `TEXTO_SIMPLES`, `linhaEColuna(linha, coluna)`, `FIM_DE_LINHA_MISTO`, `CODIFICACAO_UTF8`, `CODIFICACAO_UTF8_COM_BOM`, `SOMENTE_LEITURA`, `LOCALIZAR_ANTERIOR`, `LOCALIZAR_PROXIMA`, `NENHUM_RESULTADO`, `contadorDeOcorrencias(atual, total)`, `DIFERENCIAR_MAIUSCULAS`. Já existiam e servem aqui: `FECHAR`, `CANCELAR`, `TENTAR_DE_NOVO`, `MOSTRAR_NO_EXPLORER`, `COPIAR_CAMINHO`, `COPIAR_CAMINHO_RELATIVO`, `DICAS_DO_EDITOR` (R-03.12), `caractereInvisivel`.

Os textos que a spec não fixa (nome das regiões, dicas e atalhos dos botões de localizar, nomes das linguagens na barra de status, texto da indentação, motivo no diálogo de fechar) entram com a interface, como provisórios, numa decisão própria.

## Dependências instaladas

CodeMirror 6 em versão exata: `@codemirror/state`, `view`, `commands`, `language`, `search`, `autocomplete`, `lang-javascript`, `lang-json`, `lang-html`, `lang-css`, `lang-markdown`, `lang-sql`, `lang-yaml`, `lang-python`, `legacy-modes` (shell e PowerShell, com `StreamLanguage` de `@codemirror/language`) e `@lezer/highlight`. O CodeMirror injeta folhas de estilo em tempo de execução: `aplicarNonceNosEstilos` (`src/interface/seguranca/nonce-de-estilos.ts`) já dá o nonce a todo `<style>` criado pela página; se a política de conteúdo ainda barrar algo, há a faceta `EditorView.cspNonce` com `lerNonce()`. Isto não foi conferido rodando (D-158).

## O que ficou em aberto

- Fatia 07: faixa e ações do conflito, sobrescrever com a versão da aba, estado "apagado" e recriar (hoje `NAO_ENCONTRADO`), recarga por alteração externa. O principal já tem `versaoConhecida` e `gravando` no serviço do editor para o observador (D-173); `editor.salvar` vai ganhar campos opcionais para sobrescrever e recriar.
- Codificação na barra de status quando `codificacao` é `nao-suportada`: a spec só dá "UTF-8" e "UTF-8 com BOM".
- Fim de linha `CR` na barra de status: a spec só dá "LF", "CRLF" e "misto"; o contrato manda `CR` para arquivo só com `\r`.
- Atributos "oculto" e "sistema" e permissões explícitas não sobrevivem à substituição do arquivo (D-172); a decidir com o Eduardo.
- Temporários órfãos de um encerramento anormal não são limpos ao abrir o projeto (D-048); fica para a fatia 08.
- Recarregar a interface (R-06.11) deixa a lista de abertos do principal com as abas antigas (D-173).
- `configuracoes.json` antigo com o padrão 14 continua em 14 até Ctrl+0 (D-174).
- Abrir um arquivo de 50 MiB decodifica e calcula o hash no processo principal de uma vez (algumas centenas de ms); a medir na bateria do fim (CA-03.14, CA-03.15).
