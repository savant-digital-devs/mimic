# Canais, eventos e mensagens de porta

Gerado por `node scripts/gerar-inventario.mjs` a partir do que o principal registra. Não edite à mão: o teste de inventário
(`testes/meta/inventario-canais.test.ts`) falha se este arquivo divergir do código.

Todo canal responde com `Resultado<S>`: `{ ok: true, valor }` ou `{ ok: false, erro: { codigo, mensagem } }`. A mensagem de erro nunca
leva o valor recebido, caminho absoluto nem o texto da exceção; o detalhe vai para o log. A interface só chama os canais pela API
gerada (`window.mimic`), e só o quadro principal da janela, servida por `app://`, é aceito como remetente.

## Canais (interface → principal)

### `app.abrirPastaDeLogs`

- API: `window.mimic.app.abrirPastaDeLogs(entrada)`
- Entrada: `{}`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido
- Casos que não se aplicam:
  - projeto-inexistente: não recebe projeto
  - fora-do-projeto: não toca arquivos de projeto
  - recurso-inexistente: não recebe identificador de recurso

### `app.erroNaInterface`

- API: `window.mimic.app.erroNaInterface(entrada)`
- Entrada: `{ nome: texto (até 64 caracteres) }`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido
- Casos que não se aplicam:
  - projeto-inexistente: não recebe projeto
  - fora-do-projeto: não toca arquivos
  - recurso-inexistente: não recebe identificador de recurso

### `app.estado`

- API: `window.mimic.app.estado(entrada)`
- Entrada: `{}`
- Saída: `{ administrador: verdadeiro ou falso }` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido
- Casos que não se aplicam:
  - projeto-inexistente: não recebe projeto
  - fora-do-projeto: não toca arquivos do projeto
  - recurso-inexistente: não recebe identificador de recurso

### `app.versao`

- API: `window.mimic.app.versao(entrada)`
- Entrada: `{}`
- Saída: `{ versao: texto }` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido
- Casos que não se aplicam:
  - projeto-inexistente: não recebe projeto
  - fora-do-projeto: não toca arquivos
  - recurso-inexistente: não recebe identificador de recurso

### `areaDeTransferencia.escrever`

- API: `window.mimic.areaDeTransferencia.escrever(entrada)`
- Entrada: `{ texto: texto (1 a 1000000 caracteres) }`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 4194304 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido
- Casos que não se aplicam:
  - projeto-inexistente: não recebe projeto
  - fora-do-projeto: não toca arquivos
  - recurso-inexistente: não recebe identificador de recurso

### `areaDeTransferencia.ler`

- API: `window.mimic.areaDeTransferencia.ler(entrada)`
- Entrada: `{}`
- Saída: `{ texto: texto (até 1000000 caracteres) }` (dentro de `Resultado`)
- Limite da mensagem: 4194304 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido
- Casos que não se aplicam:
  - projeto-inexistente: não recebe projeto
  - fora-do-projeto: não toca arquivos
  - recurso-inexistente: não recebe identificador de recurso

### `arquivos.buscar`

- API: `window.mimic.arquivos.buscar(entrada)`
- Entrada: `{ projetoId: texto (1 a 128 caracteres), pastaId: texto (1 a 128 caracteres), consulta: texto (até 256 caracteres) }`
- Saída: `{ estado: "indexando" | "pronto", resultados: lista de texto (1 a 4096 caracteres) (até 50 itens), total: inteiro (a partir de 0), limitado: verdadeiro ou falso }` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, projeto-inexistente
- Casos que não se aplicam:
  - fora-do-projeto: não recebe caminho: o texto é só comparado com a lista de arquivos do projeto
  - recurso-inexistente: o único recurso é o projeto (caso projeto-inexistente)

### `arquivos.pesquisar`

- API: `window.mimic.arquivos.pesquisar(entrada)`
- Entrada: `{ projetoId: texto (1 a 128 caracteres), pastaId: texto (1 a 128 caracteres), consulta: texto (até 256 caracteres), maiusculas: verdadeiro ou falso, palavraInteira: verdadeiro ou falso }`
- Saída: `{ estado: "indexando" | "pronto", pastas: lista de texto (1 a 4096 caracteres) (até 50 itens), totalDePastas: inteiro (a partir de 0), arquivos: lista de texto (1 a 4096 caracteres) (até 50 itens), totalDeArquivos: inteiro (a partir de 0), texto: lista de { relativo: texto (1 a 4096 caracteres), total: inteiro (a partir de 0), ocorrencias: lista de { linha: inteiro (a partir de 1), coluna: inteiro (a partir de 0), trecho: texto (até 200 caracteres), inicio: inteiro (a partir de 0), fim: inteiro (a partir de 0) } (até 100 itens) } (até 200 itens), totalDeOcorrencias: inteiro (0 a 2000), limitado: verdadeiro ou falso }` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, projeto-inexistente
- Casos que não se aplicam:
  - fora-do-projeto: não recebe caminho: o texto só é comparado com a lista de arquivos do projeto, que não segue links nem junções
  - recurso-inexistente: o único recurso é o projeto (caso projeto-inexistente)

### `arvore.atualizar`

- API: `window.mimic.arvore.atualizar(entrada)`
- Entrada: `{ projetoId: texto (1 a 128 caracteres), pastaId: texto (1 a 128 caracteres) }`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, projeto-inexistente
- Casos que não se aplicam:
  - fora-do-projeto: não recebe caminho
  - recurso-inexistente: o único recurso é o projeto (caso projeto-inexistente)

### `arvore.copiarCaminho`

- API: `window.mimic.arvore.copiarCaminho(entrada)`
- Entrada: `{ projetoId: texto (1 a 128 caracteres), pastaId: texto (1 a 128 caracteres), relativo: texto (até 4096 caracteres), forma: "absoluto" | "relativo" }`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, projeto-inexistente, fora-do-projeto, recurso-inexistente

### `arvore.estadoDaObservacao`

- API: `window.mimic.arvore.estadoDaObservacao(entrada)`
- Entrada: `{ projetoId: texto (1 a 128 caracteres), pastaId: texto (1 a 128 caracteres) }`
- Saída: `{ estado: "iniciando" | "ativa" | "consulta" | "falhou" | "parada" }` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, projeto-inexistente
- Casos que não se aplicam:
  - fora-do-projeto: não recebe caminho
  - recurso-inexistente: o único recurso é o projeto (caso projeto-inexistente)

### `arvore.listarPasta`

- API: `window.mimic.arvore.listarPasta(entrada)`
- Entrada: `{ projetoId: texto (1 a 128 caracteres), pastaId: texto (1 a 128 caracteres), relativo: texto (até 4096 caracteres) }`
- Saída: `{ total: inteiro (a partir de 0), nomes: lista de texto (1 a 1024 caracteres) (até 50000 itens), tipos: lista de "arquivo" | "pasta" | "outro" (até 50000 itens), links: lista de "nao" | "dentro" | "fora" | "quebrado" | "nao-conferido" (até 50000 itens) }` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, projeto-inexistente, fora-do-projeto, recurso-inexistente

### `arvore.mostrarNoExplorer`

- API: `window.mimic.arvore.mostrarNoExplorer(entrada)`
- Entrada: `{ projetoId: texto (1 a 128 caracteres), pastaId: texto (1 a 128 caracteres), relativo: texto (até 4096 caracteres) }`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, projeto-inexistente, fora-do-projeto, recurso-inexistente

### `atualizacao.agir`

- API: `window.mimic.atualizacao.agir(entrada)`
- Entrada: `{ acao: "verificar" | "baixar" | "reiniciar" }`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido
- Casos que não se aplicam:
  - projeto-inexistente: a atualização é do Mimic, não de um projeto
  - fora-do-projeto: não recebe caminho
  - recurso-inexistente: não recebe id de recurso

### `atualizacao.estado`

- API: `window.mimic.atualizacao.estado(entrada)`
- Entrada: `{}`
- Saída: `{ fase: "desligada" | "verificando" | "em-dia" | "disponivel" | "baixando" | "instalando" | "pronta" | "sem-gh" | "sem-login" | "sem-acesso" | "falhou", atual: texto (até 60 caracteres) | nulo, nova: texto (até 60 caracteres) | nulo, tamanho: inteiro (a partir de 0) | nulo, mensagem: texto (até 300 caracteres) | nulo }` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido
- Casos que não se aplicam:
  - projeto-inexistente: a atualização é do Mimic, não de um projeto
  - fora-do-projeto: não recebe caminho
  - recurso-inexistente: não recebe id de recurso

### `avisos.dispensar`

- API: `window.mimic.avisos.dispensar(entrada)`
- Entrada: `{ id: texto (1 a 128 caracteres) }`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, recurso-inexistente
- Casos que não se aplicam:
  - projeto-inexistente: não recebe projeto
  - fora-do-projeto: não toca arquivos do projeto

### `avisos.listar`

- API: `window.mimic.avisos.listar(entrada)`
- Entrada: `{}`
- Saída: `lista de { id: texto (1 a 128 caracteres), nivel: "erro" | "aviso", texto: texto (até 65534 caracteres) } (até 1000 itens)` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido
- Casos que não se aplicam:
  - projeto-inexistente: não recebe projeto
  - fora-do-projeto: não toca arquivos do projeto
  - recurso-inexistente: não recebe identificador de recurso

### `claude.apagar`

- API: `window.mimic.claude.apagar(entrada)`
- Entrada: `{ projetoId: texto (1 a 128 caracteres) | nulo, tipo: "agente" | "skill", escopo: "global" | "projeto", nome: texto (1 a 64 caracteres) }`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, projeto-inexistente, recurso-inexistente
- Casos que não se aplicam:
  - fora-do-projeto: o nome não é caminho; .claude que aponta para fora é recusada (teste de unidade)

### `claude.gravar`

- API: `window.mimic.claude.gravar(entrada)`
- Entrada: `{ projetoId: texto (1 a 128 caracteres) | nulo, tipo: "agente" | "skill", escopo: "global" | "projeto", nome: texto (1 a 64 caracteres), texto: texto (1 a 100000 caracteres) }`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, projeto-inexistente
- Casos que não se aplicam:
  - fora-do-projeto: o nome não é caminho; .claude que aponta para fora é recusada (teste de unidade)
  - recurso-inexistente: gravar cria o arquivo

### `claude.listar`

- API: `window.mimic.claude.listar(entrada)`
- Entrada: `{ projetoId: texto (1 a 128 caracteres) | nulo, tipo: "agente" | "skill" }`
- Saída: `{ itens: lista de { escopo: "global" | "projeto", nome: texto (1 a 64 caracteres), texto: texto (até 100000 caracteres), avatar?: texto (até 560000 caracteres) } }` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, projeto-inexistente
- Casos que não se aplicam:
  - fora-do-projeto: não recebe caminho; .claude do projeto que aponta para fora é ignorada (teste de unidade)
  - recurso-inexistente: pasta sem arquivos é lista vazia

### `clickup.estado`

- API: `window.mimic.clickup.estado(entrada)`
- Entrada: `{}`
- Saída: `{ temToken: verdadeiro ou falso, conta: texto (até 200 caracteres) | nulo, recusado: verdadeiro ou falso }` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido
- Casos que não se aplicam:
  - projeto-inexistente: não recebe projeto
  - fora-do-projeto: não toca arquivos
  - recurso-inexistente: não recebe identificador de recurso

### `clickup.guardarToken`

- API: `window.mimic.clickup.guardarToken(entrada)`
- Entrada: `{ token: texto (1 a 200 caracteres) }`
- Saída: `{ resultado: "guardado" | "formato" | "recusado" | "sem-conexao" | "limite" | "demorou" | "inesperada" | "sem-protecao" | "falha-ao-guardar", conta: texto (até 200 caracteres) | nulo, esperaS: inteiro (a partir de 0) | nulo }` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido
- Casos que não se aplicam:
  - projeto-inexistente: não recebe projeto
  - fora-do-projeto: não toca arquivos
  - recurso-inexistente: não recebe identificador de recurso

### `clickup.removerToken`

- API: `window.mimic.clickup.removerToken(entrada)`
- Entrada: `{}`
- Saída: `{ removido: verdadeiro ou falso }` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido
- Casos que não se aplicam:
  - projeto-inexistente: não recebe projeto
  - fora-do-projeto: não toca arquivos
  - recurso-inexistente: não recebe identificador de recurso

### `configuracoes.guardar`

- API: `window.mimic.configuracoes.guardar(entrada)`
- Entrada: `{ tamanhoDaFonte?: inteiro (10 a 24), salvamentoAutomatico?: verdadeiro ou falso, continuar?: verdadeiro ou falso, icones?: mapa de texto para "symbols" | "material" }`
- Saída: `{ tamanhoDaFonte: inteiro (10 a 24), salvamentoAutomatico: verdadeiro ou falso, continuar: verdadeiro ou falso, icones: mapa de texto para "symbols" | "material" }` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido
- Casos que não se aplicam:
  - projeto-inexistente: não recebe projeto
  - fora-do-projeto: não toca arquivos do projeto
  - recurso-inexistente: não recebe identificador de recurso

### `configuracoes.ler`

- API: `window.mimic.configuracoes.ler(entrada)`
- Entrada: `{}`
- Saída: `{ tamanhoDaFonte: inteiro (10 a 24), salvamentoAutomatico: verdadeiro ou falso, continuar: verdadeiro ou falso, icones: mapa de texto para "symbols" | "material" }` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido
- Casos que não se aplicam:
  - projeto-inexistente: não recebe projeto
  - fora-do-projeto: não toca arquivos do projeto
  - recurso-inexistente: não recebe identificador de recurso

### `contas.alterar`

- API: `window.mimic.contas.alterar(entrada)`
- Entrada: `{ id: texto (1 a 64 caracteres), acao: "ativar" } | { id: texto (1 a 64 caracteres), acao: "entrar" } | { id: texto (1 a 64 caracteres), acao: "remover" } | { id: texto (1 a 64 caracteres), acao: "renomear", apelido: texto (1 a 40 caracteres) }`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, recurso-inexistente
- Casos que não se aplicam:
  - projeto-inexistente: as contas são da pessoa, não de um projeto
  - fora-do-projeto: não recebe caminho: a pasta de cada conta é montada pelo principal

### `contas.conectar`

- API: `window.mimic.contas.conectar(entrada)`
- Entrada: `{ provedor: "claude" | "codex", apelido: texto (1 a 40 caracteres) }`
- Saída: `{ id: texto (1 a 64 caracteres) }` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido
- Casos que não se aplicam:
  - projeto-inexistente: as contas são da pessoa, não de um projeto
  - fora-do-projeto: não recebe caminho: a pasta de cada conta é montada pelo principal
  - recurso-inexistente: conectar cria a conta

### `contas.listar`

- API: `window.mimic.contas.listar(entrada)`
- Entrada: `{ forcar: verdadeiro ou falso }`
- Saída: `{ contas: lista de { id: texto (1 a 64 caracteres), provedor: "claude" | "codex", apelido: texto (até 40 caracteres), padrao: verdadeiro ou falso, ativa: verdadeiro ou falso, estado: "conectada" | "conectando" | "sem-login" | "expirada" | "sem-programa" | "sem-resposta", email: texto (até 320 caracteres) | nulo, plano: texto (até 40 caracteres) | nulo, sessao: { percentual: número (0 a 100), reiniciaEm: inteiro | nulo } | nulo, semana: { percentual: número (0 a 100), reiniciaEm: inteiro | nulo } | nulo, semanaDoModelo: { modelo: texto (até 40 caracteres), percentual: número (0 a 100), reiniciaEm: inteiro | nulo } | nulo, lidoEm: inteiro | nulo } }` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido
- Casos que não se aplicam:
  - projeto-inexistente: as contas são da pessoa, não de um projeto
  - fora-do-projeto: não recebe caminho: a pasta de cada conta é montada pelo principal
  - recurso-inexistente: sem contas é lista vazia

### `contexto.abrirFora`

- API: `window.mimic.contexto.abrirFora(entrada)`
- Entrada: `{ projetoId: texto (1 a 128 caracteres), destino: "clickup" | "github" }`
- Saída: `{ aberto: verdadeiro ou falso }` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, projeto-inexistente
- Casos que não se aplicam:
  - fora-do-projeto: não recebe caminho
  - recurso-inexistente: o único recurso é o projeto (caso projeto-inexistente)

### `contexto.atualizar`

- API: `window.mimic.contexto.atualizar(entrada)`
- Entrada: `{ projetoId: texto (1 a 128 caracteres), forcar: verdadeiro ou falso }`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, projeto-inexistente
- Casos que não se aplicam:
  - fora-do-projeto: não recebe caminho
  - recurso-inexistente: o único recurso é o projeto (caso projeto-inexistente)

### `contexto.definirModelo`

- API: `window.mimic.contexto.definirModelo(entrada)`
- Entrada: `{ projetoId: texto (1 a 128 caracteres), modelo: "tipo-identificador" | "nenhum" }`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, projeto-inexistente
- Casos que não se aplicam:
  - fora-do-projeto: não recebe caminho
  - recurso-inexistente: o único recurso é o projeto (caso projeto-inexistente)

### `contexto.desvincular`

- API: `window.mimic.contexto.desvincular(entrada)`
- Entrada: `{ projetoId: texto (1 a 128 caracteres) }`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, projeto-inexistente
- Casos que não se aplicam:
  - fora-do-projeto: não recebe caminho
  - recurso-inexistente: o único recurso é o projeto (caso projeto-inexistente)

### `contexto.estado`

- API: `window.mimic.contexto.estado(entrada)`
- Entrada: `{ projetoId: texto (1 a 128 caracteres) }`
- Saída: `{ contexto: { projetoId: texto (1 a 128 caracteres), comGit: verdadeiro ou falso, branch: texto (até 200 caracteres) | nulo, nomeDaBranch: texto (até 1024 caracteres) | nulo, modelo: "tipo-identificador" | "nenhum", task: { id: texto | nulo, origem: "modelo" | "manual" | nulo, semToken: verdadeiro ou falso, carregando: verdadeiro ou falso, conteudo: { id: texto, titulo: texto (até 500 caracteres), estado: { nome: texto (até 200 caracteres), marca: "aberto" | "andamento" | "concluido" | "fechado" }, prioridade: "urgente" | "alta" | "normal" | "baixa" | nulo, responsaveis: lista de texto (até 200 caracteres) (até 200 itens), criadaEm: número, atualizadaEm: número, inicio: número, prazo: número, fechadaEm: número, vencida: verdadeiro ou falso, workspace: texto (até 200 caracteres) | nulo, lista: texto (até 200 caracteres) | nulo, sprint: texto (até 200 caracteres) | nulo, descricao: texto (até 100000 caracteres), listasDeVerificacao: lista de { nome: texto (até 200 caracteres), itens: lista de { nome: texto (até 500 caracteres), feito: verdadeiro ou falso } (até 200 itens) } (até 200 itens), subtarefas: lista de { id: texto, titulo: texto (até 500 caracteres), estado: { nome: texto (até 200 caracteres), marca: "aberto" | "andamento" | "concluido" | "fechado" } } (até 200 itens), campos: lista de { nome: texto (até 200 caracteres), valor: texto (até 500 caracteres), data: número } (até 200 itens), anexos: lista de { nome: texto (até 200 caracteres), tamanho: número } (até 200 itens), comentarios: lista de { autor: texto (até 200 caracteres), quando: número, texto: texto (até 10000 caracteres) } (até 100 itens), maisComentarios: verdadeiro ou falso } | nulo, atualizadoEm: número, erro: "sem-conexao" | "token-recusado" | "nao-encontrada" | "limite" | "demorou" | "inesperada" | nulo, esperarAte: número }, pr: { situacao: "ok" | "sem-branch" | "sem-remoto" | "host-nao-permitido" | "sem-gh" | "sem-login" | "sem-pr" | nulo, numero: inteiro | nulo, carregando: verdadeiro ou falso, conteudo: { numero: inteiro, titulo: texto (até 500 caracteres), estado: "aberta" | "rascunho" | "mesclada" | "fechada", base: texto (até 200 caracteres), cabeca: texto (até 200 caracteres), autor: texto (até 200 caracteres), decisao: "aprovada" | "mudancas-pedidas" | "revisao-pendente" | nulo, revisores: lista de { nome: texto (até 200 caracteres), estado: "aprovou" | "pediu-mudancas" | "comentou" | "pendente" | "dispensada" } (até 400 itens), verificacoes: lista de { nome: texto (até 200 caracteres), estado: "passou" | "falhou" | "andamento" | "pendente" | "pulada" | "neutra" } (até 200 itens), totalDeArquivos: inteiro (a partir de 0), adicoes: inteiro (a partir de 0), remocoes: inteiro (a partir de 0), arquivos: lista de { caminho: texto (até 500 caracteres), adicoes: inteiro (a partir de 0), remocoes: inteiro (a partir de 0), relativo: texto (até 500 caracteres) | nulo, motivo: "nao-existe" | "fora-do-projeto" | nulo } (até 300 itens), conversa: lista de { tipo: "comentario" | "revisao", autor: texto (até 200 caracteres), quando: número, texto: texto (até 10000 caracteres), estado: "aprovou" | "pediu-mudancas" | "comentou" | "pendente" | "dispensada" | nulo } (até 200 itens), comentariosDeRevisao: lista de { autor: texto (até 200 caracteres), quando: número, texto: texto (até 10000 caracteres), arquivo: texto (até 500 caracteres), linha: inteiro | nulo, resolvido: verdadeiro ou falso } (até 1000 itens) } | nulo, atualizadoEm: número, erro: "sem-conexao" | "demorou" | "inesperada" | nulo } } | nulo }` (dentro de `Resultado`)
- Limite da mensagem: 8388608 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, projeto-inexistente
- Casos que não se aplicam:
  - fora-do-projeto: não recebe caminho
  - recurso-inexistente: o único recurso é o projeto (caso projeto-inexistente)

### `contexto.vincular`

- API: `window.mimic.contexto.vincular(entrada)`
- Entrada: `{ projetoId: texto (1 a 128 caracteres), colado: texto (1 a 500 caracteres) }`
- Saída: `{ aceito: verdadeiro ou falso }` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, projeto-inexistente
- Casos que não se aplicam:
  - fora-do-projeto: não recebe caminho
  - recurso-inexistente: o único recurso é o projeto (caso projeto-inexistente)

### `editor.abrir`

- API: `window.mimic.editor.abrir(entrada)`
- Entrada: `{ projetoId: texto (1 a 128 caracteres), pastaId: texto (1 a 128 caracteres), relativo: texto (até 4096 caracteres) }`
- Saída: `{ tipo: "texto", relativo: texto (até 4096 caracteres), chave: texto (até 4096 caracteres), texto: texto (até 52428800 caracteres), codificacao: "utf-8" | "nao-suportada", bom: verdadeiro ou falso, fimDeLinha: "LF" | "CRLF" | "CR", misto: verdadeiro ou falso, somenteLeitura: "codificacao" | "grande" | "linha-longa" | nulo, versao: { tamanho: inteiro (a partir de 0), modificadoEm: número (a partir de 0), hash: texto } } | { tipo: "nao-exibivel", relativo: texto (até 4096 caracteres), chave: texto (até 4096 caracteres), motivo: "binario" } | { tipo: "grande-demais", relativo: texto (até 4096 caracteres), chave: texto (até 4096 caracteres) }` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, projeto-inexistente, fora-do-projeto, recurso-inexistente

### `editor.fechar`

- API: `window.mimic.editor.fechar(entrada)`
- Entrada: `{ projetoId: texto (1 a 128 caracteres), pastaId: texto (1 a 128 caracteres), relativo: texto (até 4096 caracteres) }`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, projeto-inexistente
- Casos que não se aplicam:
  - fora-do-projeto: não toca o disco: só tira o arquivo da lista de abertos
  - recurso-inexistente: soltar o que não está aberto responde nulo, como dispensar um aviso que já saiu

### `editor.recarregar`

- API: `window.mimic.editor.recarregar(entrada)`
- Entrada: `{ projetoId: texto (1 a 128 caracteres), pastaId: texto (1 a 128 caracteres), relativo: texto (até 4096 caracteres) }`
- Saída: `{ tipo: "texto", relativo: texto (até 4096 caracteres), chave: texto (até 4096 caracteres), texto: texto (até 52428800 caracteres), codificacao: "utf-8" | "nao-suportada", bom: verdadeiro ou falso, fimDeLinha: "LF" | "CRLF" | "CR", misto: verdadeiro ou falso, somenteLeitura: "codificacao" | "grande" | "linha-longa" | nulo, versao: { tamanho: inteiro (a partir de 0), modificadoEm: número (a partir de 0), hash: texto } } | { tipo: "nao-exibivel", relativo: texto (até 4096 caracteres), chave: texto (até 4096 caracteres), motivo: "binario" } | { tipo: "grande-demais", relativo: texto (até 4096 caracteres), chave: texto (até 4096 caracteres) }` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, projeto-inexistente, fora-do-projeto, recurso-inexistente

### `editor.salvar`

- API: `window.mimic.editor.salvar(entrada)`
- Entrada: `{ projetoId: texto (1 a 128 caracteres), pastaId: texto (1 a 128 caracteres), relativo: texto (até 4096 caracteres), texto: texto (até 16777216 caracteres), base: { tamanho: inteiro (a partir de 0), modificadoEm: número (a partir de 0), hash: texto }, modo?: "conferir" | "sobrescrever" | "recriar", atributos?: { bom: verdadeiro ou falso, fimDeLinha: "LF" | "CRLF" | "CR" } }`
- Saída: `{ versao: { tamanho: inteiro (a partir de 0), modificadoEm: número (a partir de 0), hash: texto }, bom: verdadeiro ou falso, fimDeLinha: "LF" | "CRLF" | "CR", misto: verdadeiro ou falso }` (dentro de `Resultado`)
- Limite da mensagem: 50397184 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, projeto-inexistente, fora-do-projeto, recurso-inexistente

### `fechamento.cancelar`

- API: `window.mimic.fechamento.cancelar(entrada)`
- Entrada: `{}`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido
- Casos que não se aplicam:
  - projeto-inexistente: não recebe projeto
  - fora-do-projeto: não toca arquivos
  - recurso-inexistente: não recebe identificador de recurso

### `fechamento.confirmar`

- API: `window.mimic.fechamento.confirmar(entrada)`
- Entrada: `{}`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido
- Casos que não se aplicam:
  - projeto-inexistente: não recebe projeto
  - fora-do-projeto: não toca arquivos
  - recurso-inexistente: não recebe identificador de recurso

### `fechamento.recebido`

- API: `window.mimic.fechamento.recebido(entrada)`
- Entrada: `{}`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido
- Casos que não se aplicam:
  - projeto-inexistente: não recebe projeto
  - fora-do-projeto: não toca arquivos
  - recurso-inexistente: não recebe identificador de recurso

### `git.detalhes`

- API: `window.mimic.git.detalhes(entrada)`
- Entrada: `{ projetoId: texto (1 a 128 caracteres) }`
- Saída: `{ detalhes: { atual: texto (1 a 1024 caracteres) | nulo, locais: lista de texto (1 a 1024 caracteres) (até 500 itens), remotas: lista de texto (1 a 1024 caracteres) (até 500 itens), alteracoes: lista de { caminho: texto (1 a 1024 caracteres), estado: "modificado" | "adicionado" | "apagado" | "renomeado" | "nao-rastreado" | "conflito", preparado: verdadeiro ou falso } (até 1000 itens), alem: inteiro (a partir de 0) } | nulo }` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, projeto-inexistente
- Casos que não se aplicam:
  - fora-do-projeto: não recebe caminho
  - recurso-inexistente: o único recurso é o projeto (caso projeto-inexistente)

### `git.estado`

- API: `window.mimic.git.estado(entrada)`
- Entrada: `{ projetoId: texto (1 a 128 caracteres) }`
- Saída: `{ estado: { tipo: "branch", nome: texto (1 a 1024 caracteres), aEnviar: inteiro (0 a 9999999), aPuxar: inteiro (0 a 9999999) } | { tipo: "so-local", nome: texto (1 a 1024 caracteres) } | { tipo: "remoto-apagado", nome: texto (1 a 1024 caracteres) } | { tipo: "head-destacado", hash: texto (7 a 64 caracteres) } | { tipo: "sem-commits", nome: texto (1 a 1024 caracteres) } | { tipo: "rebase", nome: texto (1 a 1024 caracteres) } | { tipo: "merge", nome: texto (1 a 1024 caracteres) } | { tipo: "sem-git" } | { tipo: "git-nao-encontrado" } | { tipo: "indisponivel", motivo: "tempo-esgotado" | "dono-duvidoso" | "corrompido" | "inesperado" } | nulo }` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, projeto-inexistente
- Casos que não se aplicam:
  - fora-do-projeto: não recebe caminho
  - recurso-inexistente: o único recurso é o projeto (caso projeto-inexistente)

### `github.agir`

- API: `window.mimic.github.agir(entrada)`
- Entrada: `{ acao: "sair", perfil: texto (1 a 200 caracteres) | nulo, login: texto (1 a 39 caracteres) } | { acao: "conectar", perfil: texto (1 a 200 caracteres) | nulo } | { acao: "cancelar" }`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido
- Casos que não se aplicam:
  - projeto-inexistente: as contas do gh são da pessoa, não de um projeto
  - fora-do-projeto: não recebe caminho
  - recurso-inexistente: perfil que sumiu e conta que não existe aparecem no erro de github.contas

### `github.contas`

- API: `window.mimic.github.contas(entrada)`
- Entrada: `{ soPadrao?: true }`
- Saída: `{ gh: "ok" | "sem-gh", perfis: lista de { perfil: texto (1 a 200 caracteres) | nulo, contas: lista de { login: texto (1 a 39 caracteres), ativa: verdadeiro ou falso, valida: verdadeiro ou falso } (até 20 itens) } (até 64 itens), conectando: { perfil: texto (1 a 200 caracteres) | nulo, codigo: texto (até 20 caracteres), endereco: texto (até 100 caracteres) } | nulo, erro: texto (até 300 caracteres) | nulo }` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido
- Casos que não se aplicam:
  - projeto-inexistente: as contas do gh são da pessoa, não de um projeto
  - fora-do-projeto: não recebe caminho
  - recurso-inexistente: sem contas é lista vazia

### `kaiser.enviar`

- API: `window.mimic.kaiser.enviar(entrada)`
- Entrada: `{ projetoId: texto (1 a 128 caracteres), conversaId: texto (1 a 64 caracteres), texto: texto (1 a 8000 caracteres) }`
- Saída: `{ estado: "iniciado" | "claude-nao-encontrado" }` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, projeto-inexistente
- Casos que não se aplicam:
  - fora-do-projeto: não recebe caminho: o Kaiser roda na raiz do projeto
  - recurso-inexistente: a conversa nova é criada pela primeira pergunta

### `kaiser.parar`

- API: `window.mimic.kaiser.parar(entrada)`
- Entrada: `{ conversaId: texto (1 a 64 caracteres) }`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido
- Casos que não se aplicam:
  - projeto-inexistente: não recebe projeto
  - fora-do-projeto: não recebe caminho
  - recurso-inexistente: parar conversa sem resposta em andamento não faz nada

### `linguagem.enviar`

- API: `window.mimic.linguagem.enviar(entrada)`
- Entrada: `{ projetoId: texto (1 a 128 caracteres), mensagem: texto (2 a 10551296 caracteres) }`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 31719424 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, projeto-inexistente, fora-do-projeto
- Casos que não se aplicam:
  - recurso-inexistente: documento que não está aberto no intermediário, sugestão cuja ficha não existe mais (completionItem/resolve, D-227) ou biblioteca que não abre (mimic/biblioteca, D-230) responde nulo ao pedido, pelo evento

### `linguagem.estado`

- API: `window.mimic.linguagem.estado(entrada)`
- Entrada: `{ projetoId: texto (1 a 128 caracteres) }`
- Saída: `{ projetoId: texto (1 a 128 caracteres), servidores: lista de { id: texto (1 a 64 caracteres), nome: texto (1 a 120 caracteres), linguagens: lista de texto (1 a 64 caracteres) (até 32 itens), estado: "parado" | "iniciando" | "carregando" | "pronto" | "reiniciando" | "erro" | "parado-por-memoria" | "indisponivel", motivo: "ausente" | "integridade" | "modo-restrito" | nulo, reiniciadoPorMemoria: verdadeiro ou falso } (até 32 itens), restrito: verdadeiro ou falso, pedemConfianca?: lista de "eslint" | "tailwind" | "typescript" | "python" (até 4 itens) }` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, projeto-inexistente
- Casos que não se aplicam:
  - fora-do-projeto: não recebe caminho
  - recurso-inexistente: o único recurso é o projeto (caso projeto-inexistente)

### `linguagem.reiniciar`

- API: `window.mimic.linguagem.reiniciar(entrada)`
- Entrada: `{ projetoId: texto (1 a 128 caracteres), servidor: texto (1 a 64 caracteres) }`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, projeto-inexistente, recurso-inexistente
- Casos que não se aplicam:
  - fora-do-projeto: não recebe caminho

### `links.abrir`

- API: `window.mimic.links.abrir(entrada)`
- Entrada: `{ url: texto (1 a 8192 caracteres) }`
- Saída: `{ aberto: verdadeiro ou falso }` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido
- Casos que não se aplicam:
  - projeto-inexistente: não recebe projeto
  - fora-do-projeto: não toca arquivos
  - recurso-inexistente: não recebe identificador de recurso

### `notificacoes.abrir`

- API: `window.mimic.notificacoes.abrir(entrada)`
- Entrada: `{ avisoId: texto }`
- Saída: `{ tipo: "terminal", workspaceId: texto (1 a 128 caracteres), projetoId: texto (1 a 128 caracteres), terminalId: texto (1 a 128 caracteres) } | { tipo: "terminal-fechado" } | { tipo: "pr-no-projeto", workspaceId: texto (1 a 128 caracteres), projetoId: texto (1 a 128 caracteres) } | { tipo: "navegador", aberto: verdadeiro ou falso } | { tipo: "configuracoes" } | { tipo: "nao-encontrado" }` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, recurso-inexistente
- Casos que não se aplicam:
  - projeto-inexistente: os avisos são da pessoa, não de um projeto
  - fora-do-projeto: não recebe caminho

### `notificacoes.estado`

- API: `window.mimic.notificacoes.estado(entrada)`
- Entrada: `{}`
- Saída: `{ naoLidos: inteiro (a partir de 0), buscando: verdadeiro ou falso, erros: lista de { chave: texto, codigo: "sem-gh" | "sem-login" | "sem-acesso" | "limite", login: texto (1 a 39 caracteres) | nulo, perfil: texto (1 a 200 caracteres) | nulo, ate: inteiro (a partir de 0) | nulo } (até 64 itens), linhasDeBase: lista de { login: texto (1 a 39 caracteres), data: inteiro (a partir de 0) } (até 64 itens), grupos: lista de { id: texto (1 a 140 caracteres), tipo: "workspace" | "outros" | "mimic", rotulo: texto (1 a 300 caracteres), avisos: lista de { id: texto, tipo: "pedido-de-review" | "mudancas-pedidas" | "verificacao-falhou" | "resposta" | "aprovacao" | "comentario" | "verificacao-passou" | "mesclada" | "fechada" | "versao" | "agente", contagens: mapa de texto para inteiro (a partir de 1), projeto: texto (1 a 128 caracteres) | nulo, repositorio: texto (3 a 140 caracteres) | nulo, pr: inteiro (a partir de 1) | nulo, versao: texto (1 a 60 caracteres) | nulo, quando: inteiro (a partir de 0), lido: verdadeiro ou falso } (até 1000 itens) } (até 200 itens) }` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido
- Casos que não se aplicam:
  - projeto-inexistente: os avisos são da pessoa, não de um projeto
  - fora-do-projeto: não recebe caminho
  - recurso-inexistente: não recebe identificador de recurso

### `notificacoes.marcarLido`

- API: `window.mimic.notificacoes.marcarLido(entrada)`
- Entrada: `{ avisoId: texto }`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, recurso-inexistente
- Casos que não se aplicam:
  - projeto-inexistente: os avisos são da pessoa, não de um projeto
  - fora-do-projeto: não recebe caminho

### `notificacoes.marcarTodos`

- API: `window.mimic.notificacoes.marcarTodos(entrada)`
- Entrada: `{}`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido
- Casos que não se aplicam:
  - projeto-inexistente: os avisos são da pessoa, não de um projeto
  - fora-do-projeto: não recebe caminho
  - recurso-inexistente: não recebe identificador de recurso

### `notificacoes.terminalVisivel`

- API: `window.mimic.notificacoes.terminalVisivel(entrada)`
- Entrada: `{ terminalId: texto (1 a 128 caracteres) | nulo }`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, recurso-inexistente
- Casos que não se aplicam:
  - projeto-inexistente: os avisos são da pessoa, não de um projeto
  - fora-do-projeto: não recebe caminho

### `pastas.abrir`

- API: `window.mimic.pastas.abrir(entrada)`
- Entrada: `{}`
- Saída: `qualquer valor | nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido
- Casos que não se aplicam:
  - projeto-inexistente: não recebe projeto: a pasta vem do seletor aberto pelo principal
  - fora-do-projeto: não recebe caminho (D-050)
  - recurso-inexistente: não recebe identificador de recurso

### `pastas.cancelarProcura`

- API: `window.mimic.pastas.cancelarProcura(entrada)`
- Entrada: `{ escolhaId: texto (1 a 128 caracteres) }`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, recurso-inexistente
- Casos que não se aplicam:
  - projeto-inexistente: não recebe projeto
  - fora-do-projeto: não recebe caminho: só o id da escolha (D-050)

### `pastas.procurar`

- API: `window.mimic.pastas.procurar(entrada)`
- Entrada: `{ escolhaId: texto (1 a 128 caracteres) }`
- Saída: `{ resultadoId: texto (1 a 128 caracteres), nome: texto (até 2000 caracteres), itens: lista de { nome: texto (até 2000 caracteres), repositorio: texto (até 300 caracteres) | nulo, situacao: "livre" | "em-geral" | "em-outro", workspace?: { nome: texto (até 2000 caracteres), pastaRaiz: texto (até 32767 caracteres) | nulo } } (até 10000 itens), foraDeAnalise: inteiro (0 a 10000), pulados: inteiro (0 a 10000), parouNoTeto: verdadeiro ou falso } | nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, recurso-inexistente
- Casos que não se aplicam:
  - projeto-inexistente: não recebe projeto
  - fora-do-projeto: não recebe caminho: só o id da escolha (D-050)

### `perfis.listar`

- API: `window.mimic.perfis.listar(entrada)`
- Entrada: `{}`
- Saída: `{ caminho: texto (até 32767 caracteres), existe: verdadeiro ou falso, perfis: lista de { nome: texto (1 a 200 caracteres), owners: lista de texto (até 200 caracteres) (até 200 itens) } (até 256 itens) }` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido
- Casos que não se aplicam:
  - projeto-inexistente: não recebe projeto
  - fora-do-projeto: não recebe caminho
  - recurso-inexistente: não recebe identificador de recurso

### `projetos.adicionarA`

- API: `window.mimic.projetos.adicionarA(entrada)`
- Entrada: `{ escolhaId: texto (1 a 128 caracteres), workspaceId: texto (1 a 128 caracteres) | nulo }`
- Saída: `{ projetoId: texto (1 a 128 caracteres) } | nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, recurso-inexistente
- Casos que não se aplicam:
  - projeto-inexistente: não recebe projeto
  - fora-do-projeto: não recebe caminho: só o id da escolha (D-050)

### `projetos.ativar`

- API: `window.mimic.projetos.ativar(entrada)`
- Entrada: `{ projetoId: texto (1 a 128 caracteres) }`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, projeto-inexistente
- Casos que não se aplicam:
  - fora-do-projeto: não recebe caminho
  - recurso-inexistente: o único recurso é o projeto (caso projeto-inexistente)

### `projetos.confiar`

- API: `window.mimic.projetos.confiar(entrada)`
- Entrada: `{ projetoId: texto (1 a 128 caracteres) }`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, projeto-inexistente
- Casos que não se aplicam:
  - fora-do-projeto: não recebe caminho
  - recurso-inexistente: o único recurso é o projeto (caso projeto-inexistente)

### `projetos.fechar`

- API: `window.mimic.projetos.fechar(entrada)`
- Entrada: `{ projetoId: texto (1 a 128 caracteres) }`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, projeto-inexistente
- Casos que não se aplicam:
  - fora-do-projeto: não recebe caminho
  - recurso-inexistente: o único recurso é o projeto (caso projeto-inexistente)

### `projetos.guardarInterface`

- API: `window.mimic.projetos.guardarInterface(entrada)`
- Entrada: `{ projetoId: texto (1 a 128 caracteres), visao?: "editor" | "terminal" | "dividir", arvore?: { editor?: verdadeiro ou falso, terminal?: verdadeiro ou falso, dividir?: verdadeiro ou falso }, divisoria?: número (0.05 a 0.95) | nulo, larguraDaArvore?: inteiro (160 a 480) | nulo, painelAberto?: verdadeiro ou falso, larguraDoPainel?: inteiro (280 a 520) | nulo, tema?: "padrao" | "trabalho" | "free" | "pessoal" }`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, projeto-inexistente
- Casos que não se aplicam:
  - fora-do-projeto: não recebe caminho
  - recurso-inexistente: o único recurso é o projeto (caso projeto-inexistente)

### `projetos.listar`

- API: `window.mimic.projetos.listar(entrada)`
- Entrada: `{}`
- Saída: `{ projetos: lista de { id: texto (1 a 128 caracteres), pastaId: texto (até 128 caracteres), nome: texto (até 2000 caracteres), cor: "c1" | "c2" | "c3" | "c4" | "c5" | "c6" | "c7" | "c8", caminho: texto (até 32767 caracteres), estado: "verificando" | "disponivel" | "indisponivel", motivo: texto (até 200 caracteres) | nulo, interface: { visao: "editor" | "terminal" | "dividir", arvore: { editor: verdadeiro ou falso, terminal: verdadeiro ou falso, dividir: verdadeiro ou falso }, divisoria: número (0.05 a 0.95) | nulo, larguraDaArvore: inteiro (160 a 480) | nulo, painelAberto: verdadeiro ou falso, larguraDoPainel: inteiro (280 a 520) | nulo, tema?: "padrao" | "trabalho" | "free" | "pessoal" }, confiavelDesde?: texto (até 40 caracteres) | nulo, manterRestrito?: verdadeiro ou falso, workspaceId: texto (1 a 128 caracteres) } (até 10000 itens), ativoId: texto (1 a 128 caracteres) | nulo, workspaces: lista de { id: texto (1 a 128 caracteres), nome: texto (até 2000 caracteres), icone: "react" | "react-ts" | "typescript" | "javascript" | "json" | "html" | "css" | "markdown" | "sql" | "yaml" | "python" | "shell" | "powershell" | "npm" | "vite" | "tsconfig" | "git" | "env" | "docker" | "leia-me" | "imagem" | "generico" | "pasta" | "pasta-aberta", cor: "c1" | "c2" | "c3" | "c4" | "c5" | "c6" | "c7" | "c8", tema: "padrao" | "trabalho" | "free" | "pessoal", perfil: texto (até 200 caracteres) | nulo, pastaRaiz: texto (até 32767 caracteres) | nulo, projetoIds: lista de texto (1 a 128 caracteres) (até 10000 itens), indicadores: { execucao: inteiro (0 a 10000), indisponivel: inteiro (0 a 10000), verificando: inteiro (0 a 10000), alerta: inteiro (0 a 10000) } } (até 10000 itens), workspaceAtivoId: texto (1 a 128 caracteres) | nulo }` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido
- Casos que não se aplicam:
  - projeto-inexistente: não recebe projeto
  - fora-do-projeto: não toca arquivos do projeto
  - recurso-inexistente: não recebe identificador de recurso

### `projetos.localizarPasta`

- API: `window.mimic.projetos.localizarPasta(entrada)`
- Entrada: `{ projetoId: texto (1 a 128 caracteres) }`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, projeto-inexistente
- Casos que não se aplicam:
  - fora-do-projeto: não recebe caminho
  - recurso-inexistente: o único recurso é o projeto (caso projeto-inexistente)

### `projetos.manterRestrito`

- API: `window.mimic.projetos.manterRestrito(entrada)`
- Entrada: `{ projetoId: texto (1 a 128 caracteres) }`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, projeto-inexistente
- Casos que não se aplicam:
  - fora-do-projeto: não recebe caminho
  - recurso-inexistente: o único recurso é o projeto (caso projeto-inexistente)

### `projetos.mostrarNoExplorer`

- API: `window.mimic.projetos.mostrarNoExplorer(entrada)`
- Entrada: `{ projetoId: texto (1 a 128 caracteres) }`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, projeto-inexistente
- Casos que não se aplicam:
  - fora-do-projeto: não recebe caminho
  - recurso-inexistente: o único recurso é o projeto (caso projeto-inexistente)

### `projetos.moverPara`

- API: `window.mimic.projetos.moverPara(entrada)`
- Entrada: `{ projetoId: texto (1 a 128 caracteres), workspaceId: texto (1 a 128 caracteres) }`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, projeto-inexistente, recurso-inexistente
- Casos que não se aplicam:
  - fora-do-projeto: não recebe caminho

### `projetos.mudarCor`

- API: `window.mimic.projetos.mudarCor(entrada)`
- Entrada: `{ projetoId: texto (1 a 128 caracteres), cor: "c1" | "c2" | "c3" | "c4" | "c5" | "c6" | "c7" | "c8" }`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, projeto-inexistente
- Casos que não se aplicam:
  - fora-do-projeto: não recebe caminho
  - recurso-inexistente: o único recurso é o projeto (caso projeto-inexistente)

### `projetos.removerDaLista`

- API: `window.mimic.projetos.removerDaLista(entrada)`
- Entrada: `{ projetoId: texto (1 a 128 caracteres) }`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, projeto-inexistente
- Casos que não se aplicam:
  - fora-do-projeto: não recebe caminho
  - recurso-inexistente: o único recurso é o projeto (caso projeto-inexistente)

### `projetos.renomear`

- API: `window.mimic.projetos.renomear(entrada)`
- Entrada: `{ projetoId: texto (1 a 128 caracteres), nome: texto (até 400 caracteres) }`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, projeto-inexistente
- Casos que não se aplicam:
  - fora-do-projeto: não recebe caminho
  - recurso-inexistente: o único recurso é o projeto (caso projeto-inexistente)

### `projetos.revogarConfianca`

- API: `window.mimic.projetos.revogarConfianca(entrada)`
- Entrada: `{ projetoId: texto (1 a 128 caracteres) }`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, projeto-inexistente
- Casos que não se aplicam:
  - fora-do-projeto: não recebe caminho
  - recurso-inexistente: o único recurso é o projeto (caso projeto-inexistente)

### `projetos.tentarDeNovo`

- API: `window.mimic.projetos.tentarDeNovo(entrada)`
- Entrada: `{ projetoId: texto (1 a 128 caracteres) }`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, projeto-inexistente
- Casos que não se aplicam:
  - fora-do-projeto: não recebe caminho
  - recurso-inexistente: o único recurso é o projeto (caso projeto-inexistente)

### `recuperacao.descartar`

- API: `window.mimic.recuperacao.descartar(entrada)`
- Entrada: `{ projetoId: texto (1 a 128 caracteres), chave: texto (até 4096 caracteres) }`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido
- Casos que não se aplicam:
  - projeto-inexistente: apagar a cópia de um projeto que já saiu da barra é o que se quer: responde nulo
  - fora-do-projeto: não toca arquivos do projeto: a cópia fica na pasta de dados do Mimic
  - recurso-inexistente: descartar o que não existe responde nulo, como dispensar um aviso que já saiu

### `recuperacao.guardar`

- API: `window.mimic.recuperacao.guardar(entrada)`
- Entrada: `{ projetoId: texto (1 a 128 caracteres), pastaId: texto (1 a 128 caracteres), relativo: texto (até 4096 caracteres), chave: texto (até 4096 caracteres), texto: texto (até 16777216 caracteres), base: { tamanho: inteiro (a partir de 0), modificadoEm: número (a partir de 0), hash: texto } }`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 50397184 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, projeto-inexistente
- Casos que não se aplicam:
  - fora-do-projeto: não toca arquivos do projeto: a cópia fica na pasta de dados do Mimic; o relativo só é conferido como texto
  - recurso-inexistente: cria a cópia que não existe

### `recuperacao.ler`

- API: `window.mimic.recuperacao.ler(entrada)`
- Entrada: `{ projetoId: texto (1 a 128 caracteres), chave: texto (até 4096 caracteres) }`
- Saída: `{ projetoId: texto (1 a 128 caracteres), pastaId: texto (1 a 128 caracteres), relativo: texto (até 4096 caracteres), chave: texto (até 4096 caracteres), texto: texto (até 16777216 caracteres), base: { tamanho: inteiro (a partir de 0), modificadoEm: número (a partir de 0), hash: texto } }` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, projeto-inexistente, recurso-inexistente
- Casos que não se aplicam:
  - fora-do-projeto: não toca arquivos do projeto: a cópia fica na pasta de dados do Mimic

### `recuperacao.listar`

- API: `window.mimic.recuperacao.listar(entrada)`
- Entrada: `{}`
- Saída: `{ copias: lista de { projetoId: texto (1 a 128 caracteres), pastaId: texto (1 a 128 caracteres), relativo: texto (até 4096 caracteres), chave: texto (até 4096 caracteres) } (até 500 itens) }` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido
- Casos que não se aplicam:
  - projeto-inexistente: não recebe projeto: lista as cópias de todos os que estão na barra
  - fora-do-projeto: não toca arquivos do projeto: a cópia fica na pasta de dados do Mimic
  - recurso-inexistente: lista, não busca uma cópia

### `terminais.ativar`

- API: `window.mimic.terminais.ativar(entrada)`
- Entrada: `{ terminalId: texto (1 a 128 caracteres) }`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, recurso-inexistente
- Casos que não se aplicam:
  - projeto-inexistente: recebe só o terminal; o projeto é o dele
  - fora-do-projeto: não toca arquivos da pasta do projeto

### `terminais.criar`

- API: `window.mimic.terminais.criar(entrada)`
- Entrada: `{ projetoId: texto (1 a 128 caracteres) }`
- Saída: `{ terminalId: texto (1 a 128 caracteres) }` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, projeto-inexistente
- Casos que não se aplicam:
  - fora-do-projeto: não recebe caminho: a pasta do terminal é a do projeto, resolvida no principal
  - recurso-inexistente: cria um terminal, não busca um existente

### `terminais.dispensarFaixa`

- API: `window.mimic.terminais.dispensarFaixa(entrada)`
- Entrada: `{ terminalId: texto (1 a 128 caracteres) }`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, recurso-inexistente
- Casos que não se aplicam:
  - projeto-inexistente: recebe só o terminal; o projeto é o dele
  - fora-do-projeto: não toca arquivos da pasta do projeto

### `terminais.fechar`

- API: `window.mimic.terminais.fechar(entrada)`
- Entrada: `{ terminalId: texto (1 a 128 caracteres) }`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, recurso-inexistente
- Casos que não se aplicam:
  - projeto-inexistente: recebe só o terminal; o projeto é o dele
  - fora-do-projeto: não recebe caminho: a pasta do terminal é a do projeto, resolvida no principal

### `terminais.listar`

- API: `window.mimic.terminais.listar(entrada)`
- Entrada: `{ projetoId: texto (1 a 128 caracteres) }`
- Saída: `lista de { id: texto (1 a 128 caracteres), numero: inteiro (1 a 100000), estado: "iniciando" | "vivo" | "encerrando" | "encerrado" | "falha-ao-iniciar", emExecucao: verdadeiro ou falso, codigoSaida: inteiro | nulo, porQueda: verdadeiro ou falso, motivo: texto (1 a 128 caracteres) | nulo, faixa: "sessao-a-retomar" | "rodava" | nulo, ativa: verdadeiro ou falso, naoVoltaram: inteiro (0 a 100000), perfilAnterior: verdadeiro ou falso } (até 64 itens)` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, projeto-inexistente
- Casos que não se aplicam:
  - fora-do-projeto: não recebe caminho: a pasta do terminal é a do projeto, resolvida no principal
  - recurso-inexistente: lista, não busca um terminal pelo identificador

### `terminais.pedirPorta`

- API: `window.mimic.terminais.pedirPorta(entrada)`
- Entrada: `{ terminalId: texto (1 a 128 caracteres), pedidoId: texto (1 a 128 caracteres) }`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, recurso-inexistente
- Casos que não se aplicam:
  - projeto-inexistente: recebe só o terminal; o projeto é o dele
  - fora-do-projeto: não toca arquivos

### `terminais.reiniciar`

- API: `window.mimic.terminais.reiniciar(entrada)`
- Entrada: `{ terminalId: texto (1 a 128 caracteres) }`
- Saída: `{ terminalId: texto (1 a 128 caracteres) }` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, recurso-inexistente
- Casos que não se aplicam:
  - projeto-inexistente: recebe só o terminal; o projeto é o dele
  - fora-do-projeto: não recebe caminho: a pasta do terminal é a do projeto, resolvida no principal

### `terminais.retomar`

- API: `window.mimic.terminais.retomar(entrada)`
- Entrada: `{ terminalId: texto (1 a 128 caracteres) }`
- Saída: `{ terminalId: texto (1 a 128 caracteres) }` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, recurso-inexistente
- Casos que não se aplicam:
  - projeto-inexistente: recebe só o terminal; o projeto é o dele
  - fora-do-projeto: não recebe caminho: a pasta do terminal é a do projeto, resolvida no principal

### `workspaces.ativar`

- API: `window.mimic.workspaces.ativar(entrada)`
- Entrada: `{ workspaceId: texto (1 a 128 caracteres) }`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, recurso-inexistente
- Casos que não se aplicam:
  - projeto-inexistente: não recebe projeto
  - fora-do-projeto: não recebe caminho

### `workspaces.configurar`

- API: `window.mimic.workspaces.configurar(entrada)`
- Entrada: `{ workspaceId: texto (1 a 128 caracteres), nome?: texto (até 400 caracteres), icone?: "react" | "react-ts" | "typescript" | "javascript" | "json" | "html" | "css" | "markdown" | "sql" | "yaml" | "python" | "shell" | "powershell" | "npm" | "vite" | "tsconfig" | "git" | "env" | "docker" | "leia-me" | "imagem" | "generico" | "pasta" | "pasta-aberta", cor?: "c1" | "c2" | "c3" | "c4" | "c5" | "c6" | "c7" | "c8", tema?: "padrao" | "trabalho" | "free" | "pessoal" }`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, recurso-inexistente
- Casos que não se aplicam:
  - projeto-inexistente: não recebe projeto
  - fora-do-projeto: não recebe caminho

### `workspaces.criar`

- API: `window.mimic.workspaces.criar(entrada)`
- Entrada: `{ nome: texto (até 400 caracteres), icone?: "react" | "react-ts" | "typescript" | "javascript" | "json" | "html" | "css" | "markdown" | "sql" | "yaml" | "python" | "shell" | "powershell" | "npm" | "vite" | "tsconfig" | "git" | "env" | "docker" | "leia-me" | "imagem" | "generico" | "pasta" | "pasta-aberta", cor?: "c1" | "c2" | "c3" | "c4" | "c5" | "c6" | "c7" | "c8", tema?: "padrao" | "trabalho" | "free" | "pessoal", perfil?: texto (até 200 caracteres) | nulo, itens?: { resultadoId: texto (1 a 128 caracteres), indices: lista de inteiro (0 a 10000) (até 10000 itens) } | { escolhaId: texto (1 a 128 caracteres) } }`
- Saída: `{ workspaceId: texto (1 a 128 caracteres), pulados: inteiro (0 a 10000) }` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, recurso-inexistente
- Casos que não se aplicam:
  - projeto-inexistente: não recebe projeto
  - fora-do-projeto: não recebe caminho: só o id do resultado e índices (D-050)

### `workspaces.definirPerfil`

- API: `window.mimic.workspaces.definirPerfil(entrada)`
- Entrada: `{ workspaceId: texto (1 a 128 caracteres), perfil: texto (até 200 caracteres) | nulo }`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, recurso-inexistente
- Casos que não se aplicam:
  - projeto-inexistente: não recebe projeto
  - fora-do-projeto: não recebe caminho

### `workspaces.fechar`

- API: `window.mimic.workspaces.fechar(entrada)`
- Entrada: `{ workspaceId: texto (1 a 128 caracteres) }`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, recurso-inexistente
- Casos que não se aplicam:
  - projeto-inexistente: não recebe projeto
  - fora-do-projeto: não recebe caminho

## Eventos (principal → interface)

### `arquivos.indiceMudou`

- Dados: `{ projetoId: texto (1 a 128 caracteres), pastaId: texto (até 128 caracteres), estado: "indexando" | "pronto" }`
- Entrega: `window.mimic.aoEvento.arquivos.indiceMudou(ouvinte)`

### `arvore.mudou`

- Dados: `{ projetoId: texto (1 a 128 caracteres), pastaId: texto (até 128 caracteres), mudanca: { tipo: "pastas", pastas: lista de texto (até 4096 caracteres) (até 256 itens) } | { tipo: "todas" } | { tipo: "observacao", estado: "iniciando" | "ativa" | "consulta" | "falhou" | "parada" } }`
- Entrega: `window.mimic.aoEvento.arvore.mudou(ouvinte)`

### `avisos.novo`

- Dados: `{ id: texto (1 a 128 caracteres), nivel: "erro" | "aviso", texto: texto (até 65534 caracteres) }`
- Entrega: `window.mimic.aoEvento.avisos.novo(ouvinte)`

### `clickup.mudou`

- Dados: `{ temToken: verdadeiro ou falso, conta: texto (até 200 caracteres) | nulo, recusado: verdadeiro ou falso }`
- Entrega: `window.mimic.aoEvento.clickup.mudou(ouvinte)`

### `contexto.mudou`

- Dados: `{ projetoId: texto (1 a 128 caracteres), contexto: { projetoId: texto (1 a 128 caracteres), comGit: verdadeiro ou falso, branch: texto (até 200 caracteres) | nulo, nomeDaBranch: texto (até 1024 caracteres) | nulo, modelo: "tipo-identificador" | "nenhum", task: { id: texto | nulo, origem: "modelo" | "manual" | nulo, semToken: verdadeiro ou falso, carregando: verdadeiro ou falso, conteudo: { id: texto, titulo: texto (até 500 caracteres), estado: { nome: texto (até 200 caracteres), marca: "aberto" | "andamento" | "concluido" | "fechado" }, prioridade: "urgente" | "alta" | "normal" | "baixa" | nulo, responsaveis: lista de texto (até 200 caracteres) (até 200 itens), criadaEm: número, atualizadaEm: número, inicio: número, prazo: número, fechadaEm: número, vencida: verdadeiro ou falso, workspace: texto (até 200 caracteres) | nulo, lista: texto (até 200 caracteres) | nulo, sprint: texto (até 200 caracteres) | nulo, descricao: texto (até 100000 caracteres), listasDeVerificacao: lista de { nome: texto (até 200 caracteres), itens: lista de { nome: texto (até 500 caracteres), feito: verdadeiro ou falso } (até 200 itens) } (até 200 itens), subtarefas: lista de { id: texto, titulo: texto (até 500 caracteres), estado: { nome: texto (até 200 caracteres), marca: "aberto" | "andamento" | "concluido" | "fechado" } } (até 200 itens), campos: lista de { nome: texto (até 200 caracteres), valor: texto (até 500 caracteres), data: número } (até 200 itens), anexos: lista de { nome: texto (até 200 caracteres), tamanho: número } (até 200 itens), comentarios: lista de { autor: texto (até 200 caracteres), quando: número, texto: texto (até 10000 caracteres) } (até 100 itens), maisComentarios: verdadeiro ou falso } | nulo, atualizadoEm: número, erro: "sem-conexao" | "token-recusado" | "nao-encontrada" | "limite" | "demorou" | "inesperada" | nulo, esperarAte: número }, pr: { situacao: "ok" | "sem-branch" | "sem-remoto" | "host-nao-permitido" | "sem-gh" | "sem-login" | "sem-pr" | nulo, numero: inteiro | nulo, carregando: verdadeiro ou falso, conteudo: { numero: inteiro, titulo: texto (até 500 caracteres), estado: "aberta" | "rascunho" | "mesclada" | "fechada", base: texto (até 200 caracteres), cabeca: texto (até 200 caracteres), autor: texto (até 200 caracteres), decisao: "aprovada" | "mudancas-pedidas" | "revisao-pendente" | nulo, revisores: lista de { nome: texto (até 200 caracteres), estado: "aprovou" | "pediu-mudancas" | "comentou" | "pendente" | "dispensada" } (até 400 itens), verificacoes: lista de { nome: texto (até 200 caracteres), estado: "passou" | "falhou" | "andamento" | "pendente" | "pulada" | "neutra" } (até 200 itens), totalDeArquivos: inteiro (a partir de 0), adicoes: inteiro (a partir de 0), remocoes: inteiro (a partir de 0), arquivos: lista de { caminho: texto (até 500 caracteres), adicoes: inteiro (a partir de 0), remocoes: inteiro (a partir de 0), relativo: texto (até 500 caracteres) | nulo, motivo: "nao-existe" | "fora-do-projeto" | nulo } (até 300 itens), conversa: lista de { tipo: "comentario" | "revisao", autor: texto (até 200 caracteres), quando: número, texto: texto (até 10000 caracteres), estado: "aprovou" | "pediu-mudancas" | "comentou" | "pendente" | "dispensada" | nulo } (até 200 itens), comentariosDeRevisao: lista de { autor: texto (até 200 caracteres), quando: número, texto: texto (até 10000 caracteres), arquivo: texto (até 500 caracteres), linha: inteiro | nulo, resolvido: verdadeiro ou falso } (até 1000 itens) } | nulo, atualizadoEm: número, erro: "sem-conexao" | "demorou" | "inesperada" | nulo } } | nulo }`
- Entrega: `window.mimic.aoEvento.contexto.mudou(ouvinte)`

### `editor.mudouNoDisco`

- Dados: `{ projetoId: texto (1 a 128 caracteres), pastaId: texto (até 128 caracteres), chave: texto (até 4096 caracteres), estado: "alterado" | "apagado" | "presente" }`
- Entrega: `window.mimic.aoEvento.editor.mudouNoDisco(ouvinte)`

### `fechamento.pedido`

- Dados: `{}`
- Entrega: `window.mimic.aoEvento.fechamento.pedido(ouvinte)`

### `fechamento.sessaoEncerrando`

- Dados: `{}`
- Entrega: `window.mimic.aoEvento.fechamento.sessaoEncerrando(ouvinte)`

### `git.mudou`

- Dados: `{ projetoId: texto (1 a 128 caracteres), estado: { tipo: "branch", nome: texto (1 a 1024 caracteres), aEnviar: inteiro (0 a 9999999), aPuxar: inteiro (0 a 9999999) } | { tipo: "so-local", nome: texto (1 a 1024 caracteres) } | { tipo: "remoto-apagado", nome: texto (1 a 1024 caracteres) } | { tipo: "head-destacado", hash: texto (7 a 64 caracteres) } | { tipo: "sem-commits", nome: texto (1 a 1024 caracteres) } | { tipo: "rebase", nome: texto (1 a 1024 caracteres) } | { tipo: "merge", nome: texto (1 a 1024 caracteres) } | { tipo: "sem-git" } | { tipo: "git-nao-encontrado" } | { tipo: "indisponivel", motivo: "tempo-esgotado" | "dono-duvidoso" | "corrompido" | "inesperado" } | nulo }`
- Entrega: `window.mimic.aoEvento.git.mudou(ouvinte)`

### `kaiser.evento`

- Dados: `{ conversaId: texto (1 a 64 caracteres), tipo: "inicio" } | { conversaId: texto (1 a 64 caracteres), tipo: "texto", texto: texto (1 a 16000 caracteres) } | { conversaId: texto (1 a 64 caracteres), tipo: "ferramenta", nome: texto (1 a 64 caracteres), resumo: texto (até 200 caracteres) } | { conversaId: texto (1 a 64 caracteres), tipo: "fim", duracaoMs: inteiro (a partir de 0) } | { conversaId: texto (1 a 64 caracteres), tipo: "erro", motivo: "claude-nao-encontrado" | "falhou" | "interrompido", detalhe: texto (até 200 caracteres) }`
- Entrega: `window.mimic.aoEvento.kaiser.evento(ouvinte)`

### `linguagem.estadoMudou`

- Dados: `{ projetoId: texto (1 a 128 caracteres), servidores: lista de { id: texto (1 a 64 caracteres), nome: texto (1 a 120 caracteres), linguagens: lista de texto (1 a 64 caracteres) (até 32 itens), estado: "parado" | "iniciando" | "carregando" | "pronto" | "reiniciando" | "erro" | "parado-por-memoria" | "indisponivel", motivo: "ausente" | "integridade" | "modo-restrito" | nulo, reiniciadoPorMemoria: verdadeiro ou falso } (até 32 itens), restrito: verdadeiro ou falso, pedemConfianca?: lista de "eslint" | "tailwind" | "typescript" | "python" (até 4 itens) }`
- Entrega: `window.mimic.aoEvento.linguagem.estadoMudou(ouvinte)`

### `linguagem.mensagem`

- Dados: `{ projetoId: texto (1 a 128 caracteres), mensagem: texto (2 a 10551296 caracteres) }`
- Entrega: `window.mimic.aoEvento.linguagem.mensagem(ouvinte)`

### `notificacoes.mudou`

- Dados: `{ naoLidos: inteiro (a partir de 0), buscando: verdadeiro ou falso, erros: lista de { chave: texto, codigo: "sem-gh" | "sem-login" | "sem-acesso" | "limite", login: texto (1 a 39 caracteres) | nulo, perfil: texto (1 a 200 caracteres) | nulo, ate: inteiro (a partir de 0) | nulo } (até 64 itens), linhasDeBase: lista de { login: texto (1 a 39 caracteres), data: inteiro (a partir de 0) } (até 64 itens), grupos: lista de { id: texto (1 a 140 caracteres), tipo: "workspace" | "outros" | "mimic", rotulo: texto (1 a 300 caracteres), avisos: lista de { id: texto, tipo: "pedido-de-review" | "mudancas-pedidas" | "verificacao-falhou" | "resposta" | "aprovacao" | "comentario" | "verificacao-passou" | "mesclada" | "fechada" | "versao" | "agente", contagens: mapa de texto para inteiro (a partir de 1), projeto: texto (1 a 128 caracteres) | nulo, repositorio: texto (3 a 140 caracteres) | nulo, pr: inteiro (a partir de 1) | nulo, versao: texto (1 a 60 caracteres) | nulo, quando: inteiro (a partir de 0), lido: verdadeiro ou falso } (até 1000 itens) } (até 200 itens) }`
- Entrega: `window.mimic.aoEvento.notificacoes.mudou(ouvinte)`

### `pastas.progresso`

- Dados: `{ escolhaId: texto (1 a 128 caracteres), pastas: inteiro (0 a 10000) }`
- Entrega: `window.mimic.aoEvento.pastas.progresso(ouvinte)`

### `projetos.mudou`

- Dados: `{ projetos: lista de { id: texto (1 a 128 caracteres), pastaId: texto (até 128 caracteres), nome: texto (até 2000 caracteres), cor: "c1" | "c2" | "c3" | "c4" | "c5" | "c6" | "c7" | "c8", caminho: texto (até 32767 caracteres), estado: "verificando" | "disponivel" | "indisponivel", motivo: texto (até 200 caracteres) | nulo, interface: { visao: "editor" | "terminal" | "dividir", arvore: { editor: verdadeiro ou falso, terminal: verdadeiro ou falso, dividir: verdadeiro ou falso }, divisoria: número (0.05 a 0.95) | nulo, larguraDaArvore: inteiro (160 a 480) | nulo, painelAberto: verdadeiro ou falso, larguraDoPainel: inteiro (280 a 520) | nulo, tema?: "padrao" | "trabalho" | "free" | "pessoal" }, confiavelDesde?: texto (até 40 caracteres) | nulo, manterRestrito?: verdadeiro ou falso, workspaceId: texto (1 a 128 caracteres) } (até 10000 itens), ativoId: texto (1 a 128 caracteres) | nulo, workspaces: lista de { id: texto (1 a 128 caracteres), nome: texto (até 2000 caracteres), icone: "react" | "react-ts" | "typescript" | "javascript" | "json" | "html" | "css" | "markdown" | "sql" | "yaml" | "python" | "shell" | "powershell" | "npm" | "vite" | "tsconfig" | "git" | "env" | "docker" | "leia-me" | "imagem" | "generico" | "pasta" | "pasta-aberta", cor: "c1" | "c2" | "c3" | "c4" | "c5" | "c6" | "c7" | "c8", tema: "padrao" | "trabalho" | "free" | "pessoal", perfil: texto (até 200 caracteres) | nulo, pastaRaiz: texto (até 32767 caracteres) | nulo, projetoIds: lista de texto (1 a 128 caracteres) (até 10000 itens), indicadores: { execucao: inteiro (0 a 10000), indisponivel: inteiro (0 a 10000), verificando: inteiro (0 a 10000), alerta: inteiro (0 a 10000) } } (até 10000 itens), workspaceAtivoId: texto (1 a 128 caracteres) | nulo }`
- Entrega: `window.mimic.aoEvento.projetos.mudou(ouvinte)`

### `terminais.mudou`

- Dados: `{ projetoId: texto (1 a 128 caracteres), terminais: lista de { id: texto (1 a 128 caracteres), numero: inteiro (1 a 100000), estado: "iniciando" | "vivo" | "encerrando" | "encerrado" | "falha-ao-iniciar", emExecucao: verdadeiro ou falso, codigoSaida: inteiro | nulo, porQueda: verdadeiro ou falso, motivo: texto (1 a 128 caracteres) | nulo, faixa: "sessao-a-retomar" | "rodava" | nulo, ativa: verdadeiro ou falso, naoVoltaram: inteiro (0 a 100000), perfilAnterior: verdadeiro ou falso } (até 64 itens) }`
- Entrega: `window.mimic.aoEvento.terminais.mudou(ouvinte)`

### `terminais.portaConcedida`

- Dados: `{ terminalId: texto (1 a 128 caracteres), pedidoId: texto (1 a 128 caracteres) }`
- Entrega: entregue à página por uma mensagem da janela com o marcador `mimic:porta-concedida` (o MessagePort vai em `ports`); não existe em `aoEvento`

## Mensagens das portas de terminal

Mensagens de `MessagePort` entre o principal, o processo de terminais e a interface. Todas são objetos estritos: campo desconhecido reprova a mensagem.

### `MensagemDoPrincipal`

- Sentido: principal → processo de terminais (porta do principal)
- `criar`: `{ terminalId: texto (1 a 128 caracteres), caminho: texto (1 a 1024 caracteres), args: lista de texto (até 4096 caracteres) (até 64 itens), pasta: texto (1 a 1024 caracteres), env: mapa de texto para texto, colunas: inteiro (1 a 1000), linhas: inteiro (1 a 1000) }`
- `encerrar`: `{ terminalId: texto (1 a 128 caracteres) }`
- `escrever`: `{ terminalId: texto (1 a 128 caracteres), dados: texto }`
- `conceder`: `{ terminalId: texto (1 a 128 caracteres), portaId: texto (1 a 128 caracteres) }`

### `RespostaAoPrincipal`

- Sentido: processo de terminais → principal (porta do principal)
- `pronto`: `{}`
- `iniciou`: `{ terminalId: texto (1 a 128 caracteres), pid: inteiro }`
- `falhou`: `{ terminalId: texto (1 a 128 caracteres), motivo: texto (até 512 caracteres) }`
- `saiu`: `{ terminalId: texto (1 a 128 caracteres), codigo: inteiro }`
- `recusada`: `{ motivo: texto (até 512 caracteres) }`

### `MensagemDaInterface`

- Sentido: interface → processo de terminais (porta da interface)
- `escrever`: `{ terminalId: texto (1 a 128 caracteres), dados: texto }`
- `redimensionar`: `{ terminalId: texto (1 a 128 caracteres), colunas: inteiro (1 a 1000), linhas: inteiro (1 a 1000) }`
- `anexar`: `{ terminalId: texto (1 a 128 caracteres) }`
- `consumido`: `{ terminalId: texto (1 a 128 caracteres), bytes: inteiro (1 a 16777216) }`

### `RespostaAInterface`

- Sentido: processo de terminais → interface (porta da interface)
- `dados`: `{ terminalId: texto (1 a 128 caracteres), dados: texto }`
- `saiu`: `{ terminalId: texto (1 a 128 caracteres), codigo: inteiro }`
- `recusada`: `{ motivo: texto (até 512 caracteres) }`

## Somente no artefato de teste

Estes canais não existem no artefato de uso diário: são eliminados em tempo de build.

### `teste.barradas`

- API: `window.mimic.teste.barradas(entrada)`
- Entrada: `{}`
- Saída: `{ total: inteiro (a partir de 0) }` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido
- Casos que não se aplicam:
  - projeto-inexistente: não recebe projeto
  - fora-do-projeto: não toca arquivos
  - recurso-inexistente: não recebe identificador de recurso

### `teste.criarTerminal`

- API: `window.mimic.teste.criarTerminal(entrada)`
- Entrada: `{ args: lista de texto (até 4096 caracteres) (até 64 itens) }`
- Saída: `{ id: texto (1 a 128 caracteres) }` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido
- Casos que não se aplicam:
  - projeto-inexistente: não recebe projeto: o terminal é do projeto ativo ou, sem ele, do provisório
  - fora-do-projeto: não recebe caminho: o terminal abre na pasta do projeto ativo ou, sem ele, na pasta de dados do Mimic
  - recurso-inexistente: cria um terminal, não busca um existente

### `teste.encerrarTerminal`

- API: `window.mimic.teste.encerrarTerminal(entrada)`
- Entrada: `{ terminalId: texto (1 a 128 caracteres) }`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, recurso-inexistente
- Casos que não se aplicam:
  - projeto-inexistente: recebe só o terminal; o projeto é o dele
  - fora-do-projeto: não toca arquivos

### `teste.lerRelativo`

- API: `window.mimic.teste.lerRelativo(entrada)`
- Entrada: `{ projetoId: texto (1 a 128 caracteres), pastaId: texto (1 a 128 caracteres), relativo: texto (até 4096 caracteres) }`
- Saída: `{ tamanho: inteiro (a partir de 0), texto: texto }` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido, projeto-inexistente, fora-do-projeto, recurso-inexistente

### `teste.sistemaChamadas`

- API: `window.mimic.teste.sistemaChamadas(entrada)`
- Entrada: `{}`
- Saída: `{ chamadas: lista de { acao: texto (até 64 caracteres), valor: texto (até 4096 caracteres) } (até 10000 itens) }` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido
- Casos que não se aplicam:
  - projeto-inexistente: não recebe projeto
  - fora-do-projeto: não toca arquivos
  - recurso-inexistente: não recebe identificador de recurso

### `teste.sistemaLiberarSeletor`

- API: `window.mimic.teste.sistemaLiberarSeletor(entrada)`
- Entrada: `{ caminho: texto (1 a 4096 caracteres) | nulo }`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido
- Casos que não se aplicam:
  - projeto-inexistente: não recebe projeto
  - fora-do-projeto: não toca arquivos
  - recurso-inexistente: não recebe identificador de recurso

### `teste.sistemaProximaPasta`

- API: `window.mimic.teste.sistemaProximaPasta(entrada)`
- Entrada: `{ caminho: texto (1 a 4096 caracteres) | nulo }`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido
- Casos que não se aplicam:
  - projeto-inexistente: não recebe projeto
  - fora-do-projeto: não toca arquivos
  - recurso-inexistente: não recebe identificador de recurso

### `teste.sistemaSegurarSeletor`

- API: `window.mimic.teste.sistemaSegurarSeletor(entrada)`
- Entrada: `{}`
- Saída: `nulo` (dentro de `Resultado`)
- Limite da mensagem: 1048576 bytes
- Casos testados na matriz: sucesso, entrada-invalida, campo-desconhecido
- Casos que não se aplicam:
  - projeto-inexistente: não recebe projeto
  - fora-do-projeto: não toca arquivos
  - recurso-inexistente: não recebe identificador de recurso
