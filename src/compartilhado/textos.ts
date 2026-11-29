// Textos de interface num lugar só (D-104): exatamente os da spec e das decisões. `<motivo>` vem só de `motivoDe`.

/** R-01.4 e F-01: motivos de pasta recusada. */
export const MOTIVO_RAIZ_DE_DISCO = 'é a raiz de um disco';
export const motivoDentroDoProjeto = (projeto: string): string => `está dentro do projeto ${projeto}`;
export const motivoContemOProjeto = (projeto: string): string => `contém o projeto ${projeto}`;
/** D-138 (5): "Localizar pasta" na mesma pasta de outro projeto aberto (aninhada continua `motivoDentroDoProjeto`). */
export const motivoJaEhAPastaDoProjeto = (projeto: string): string => `já é a pasta do projeto ${projeto}`;
export const MOTIVO_PASTA_DE_DADOS = 'é a pasta de dados do Mimic';

export const recusaDePasta = (caminho: string, motivo: string): string => `Não é possível abrir ${caminho} como projeto: ${motivo}`;
export const PASTA_EM_REDE = 'Pasta em rede ou removível: a atualização automática pode falhar';
/** F-01 e D-113: vale para acesso negado e para qualquer outro motivo de leitura. */
export const semLeitura = (caminho: string, motivo = 'acesso negado'): string => `Não foi possível ler ${caminho}: ${motivo}`;
export const pastaIndisponivel = (caminho: string, motivo: string): string => `A pasta ${caminho} não está disponível: ${motivo}`;

export const LISTA_REINICIADA = 'A lista de projetos não pôde ser lida e foi reiniciada';
export const CONFIGURACOES_REINICIADAS = 'As configurações não puderam ser lidas e voltaram ao padrão';
export const falhaAoGravarDados = (motivo: string): string => `Não foi possível gravar os dados do Mimic: ${motivo}`;

// D-104: os três avisos de CA-G.9.
export const DADOS_VERSAO_MAIS_NOVA = 'Os dados do Mimic foram gravados por uma versão mais nova e não serão alterados por esta';
export const dadosIlegiveis = (motivo: string): string => `Não foi possível ler os dados do Mimic: ${motivo}. Nada será gravado até reabrir`;
export const DADOS_DESCARTADOS = 'Alguns dados do Mimic eram inválidos e voltaram ao padrão';

export const NOME_OBRIGATORIO = 'Informe um nome para o projeto';
export const ABRA_UMA_PASTA = 'Abra uma pasta para começar';
export const PASTA_VAZIA = 'Pasta vazia';
export const ACESSO_NEGADO_NA_ARVORE = 'Acesso negado';
const NUMERO_PT_BR = new Intl.NumberFormat('pt-BR');
/** D-113 e D-138 (5): última linha da árvore acima de 50.000 itens por pasta (D-146 e a pergunta 4), sem ação; singular com 1 e ponto de milhar. */
export const maisItensNaArvore = (n: number): string => `e mais ${NUMERO_PT_BR.format(n)} ${n === 1 ? 'item' : 'itens'}`;

// Visões e área principal (plano 03, tarefa 12). Nomes das visões do seletor (R-06.4) e o texto de R-05.1.
export const VISAO_EDITOR = 'Editor';
export const VISAO_TERMINAL = 'Terminal';
export const VISAO_DIVIDIR = 'Dividir';
/** Nome do grupo do seletor para o leitor de tela (o `title` do seletor no mockup). */
export const SELETOR_DE_VISAO = 'Visão';
// Fatia 10 (janela completa): textos que a spec não fixa. Provisórios, decididos na sessão (D-203), a confirmar pelo Eduardo.
/** R-06.6: atalhos mostrados na dica de cada segmento do seletor (Ctrl+' alterna entre editor e terminal, R-06.8). */
export const ATALHO_ALTERNAR_EDITOR_E_TERMINAL = "Ctrl+'";
export const ATALHO_DIVIDIR = 'Ctrl+Shift+J';
/** R-06.14: texto alternativo das marcas do seletor de visão (ponto, exclamação e triângulo). */
export const MARCA_DE_NAO_SALVO_NO_SELETOR = 'há arquivo não salvo';
export const MARCA_DE_ALERTA_NO_EDITOR = 'há arquivo em conflito, apagado no disco ou com falha ao salvar';
export const MARCA_DE_EXECUCAO_NO_SELETOR = 'há terminal em execução';
export const MARCA_DE_ALERTA_NO_TERMINAL = 'há terminal encerrado ou com falha ao iniciar';
/** R-03.13: o estado do terminal ativo na direita da barra de status, com as palavras do vocabulário da spec. */
export const TERMINAL_INICIANDO = 'iniciando';
export const TERMINAL_VIVO = 'vivo';
export const TERMINAL_ENCERRANDO = 'encerrando';
export const TERMINAL_ENCERRADO = 'encerrado';
export const terminalEncerradoComCodigo = (codigo: number): string => `encerrado (código ${codigo})`;
export const TERMINAL_COM_FALHA_AO_INICIAR = 'falha ao iniciar';
/** R-05.1 e D-065: sem terminal, a visão Terminal mostra o botão com este texto. */
export const NOVO_TERMINAL_SEM_TERMINAL = "Novo terminal (Ctrl+Shift+')";
/** Nome da divisória de Dividir para o leitor de tela (texto provisório, decidido por Claude, D-130). */
export const DIVISORIA_DE_DIVIDIR = 'Divisória entre editor e terminal';
/** Nome da divisória da largura da árvore (R-02.13) para o leitor de tela (provisório, D-201). */
export const DIVISORIA_DA_ARVORE = 'Divisória entre a árvore e a área principal';
/**
 * R-03.12 e D-104: orientação do editor sem aba, só texto até a fatia 06. A spec dá os atalhos, não as frases: os nomes
 * das ações são os do mockup e da spec ("Abrir arquivo pelo nome", "Abrir projeto", "Novo terminal"), pendentes do Eduardo.
 * O atalho vai como no `kbd` do mockup e da tela inicial ("Ctrl O").
 */
export const DICAS_DO_EDITOR: ReadonlyArray<{ acao: string; atalho: string }> = [
  { acao: 'Perguntar ao Kaiser', atalho: 'Ctrl I' },
  { acao: 'Kaiser sugere melhorias no arquivo', atalho: 'Ctrl Shift A' },
  { acao: 'Abrir arquivo pelo nome', atalho: 'Ctrl P' },
  { acao: 'Abrir projeto', atalho: 'Ctrl O' },
  { acao: 'Novo terminal', atalho: "Ctrl Shift '" },
];

// Terminal (F-05; fatia 05). Os textos entre aspas na spec são exatamente os dela (R-05.1, R-05.7, R-05.9 a R-05.11 e
// "Erros"); os demais são provisórios, decididos na sessão (D-166), a confirmar pelo Eduardo. `<motivo>` só por `motivoDe`.
/** Nome da barra de abas de terminal para o leitor de tela (provisório). */
export const ABAS_DE_TERMINAIS = 'Terminais';
/** R-05.9: nome da aba sem título do programa, com o menor número livre. */
export const nomeDoTerminal = (numero: number): string => `pwsh ${numero}`;
/** R-05.1: o botão "+" da barra de abas; o atalho vai na dica. */
export const NOVO_TERMINAL = 'Novo terminal';
export const ATALHO_NOVO_TERMINAL = "Ctrl+Shift+'";
/** Nome acessível do botão de fechar de cada aba (provisório); a dica mostra o atalho. */
export const fecharTerminal = (nome: string): string => `Fechar ${nome}`;
export const ATALHO_FECHAR_TERMINAL = 'Ctrl+Shift+W';
/** R-01.9: texto alternativo do triângulo no ícone do projeto que não é o ativo. */
export const TERMINAL_EM_EXECUCAO = 'terminal em execução';
/** Texto alternativo das marcas da aba (provisórios): triângulo, exclamação e indicador de início. */
export const ABA_EM_EXECUCAO = 'em execução';
export const ABA_ENCERRADA = 'encerrado';
export const ABA_INICIANDO = 'iniciando';
/** R-05.10: pergunta do diálogo ao fechar um terminal em execução; os rótulos dos botões são provisórios. */
export const CONFIRMAR_ENCERRAR_TERMINAL = 'Há um programa em execução neste terminal. Encerrar?';
export const ENCERRAR = 'Encerrar';
export const CANCELAR = 'Cancelar';
/** R-17.8: o nome falado do "Cancelar" da procura, distinto do "Cancelar" do rodapé do diálogo (que fecha). */
export const CANCELAR_A_PROCURA = 'Cancelar a procura';
/** R-05.11: linha da aba do shell que terminou sozinho, o código de saída (formato provisório) e a ação. */
export const PROCESSO_ENCERRADO = 'Processo encerrado. Feche a aba ou abra um novo terminal';
export const codigoDeSaida = (codigo: number): string => `Código de saída: ${codigo}`;
export const REINICIAR = 'Reiniciar';
/** F-05, "Erros": queda do processo de terminais e shell que não inicia (a ação é `TENTAR_DE_NOVO`). */
export const TERMINAIS_ENCERRADOS_POR_FALHA = 'Os terminais foram encerrados por uma falha interna';
export const falhaAoIniciarShell = (motivo: string): string => `Não foi possível iniciar o PowerShell: ${motivo}`;
/** R-19.6 e R-19.7: as faixas da aba recriada na partida e a ação que retoma a sessão do Claude. */
export const FAIXA_SESSAO_DO_CLAUDE = 'Esta aba tinha uma sessão do Claude';
export const RETOMAR_SESSAO_DO_CLAUDE = 'Retomar sessão do Claude';
export const FAIXA_RODAVA = 'Algo estava rodando nesta aba quando o Mimic fechou';
export const DISPENSAR = 'Dispensar';
/** R-19.7: o nome falado da aba ganha estes complementos. */
export const ABA_RODAVA_AO_FECHAR = 'rodava ao fechar';
export const ABA_SESSAO_A_RETOMAR = 'sessão do Claude a retomar';
/** R-19.7: faixa da área de terminais do projeto quando a restauração cortou abas (o limite é 20). */
export const soAsPrimeirasAbasVoltaram = (naoVoltaram: number): string => `Só as 20 primeiras abas voltaram; ${naoVoltaram} não voltaram`;
/** R-19.8, R-08.5: o interruptor das configurações e o apoio. */
export const CONTINUAR_DE_ONDE_PAREI = 'Continuar de onde parei';
export const CONTINUAR_DE_ONDE_PAREI_APOIO = 'Ao abrir o Mimic, as abas de terminal voltam e as sessões do Claude são retomadas. Desligar esquece as abas guardadas.';
/** R-05.7: aviso do link de esquema que não é `http` nem `https`, e a linha da dica do link (provisória). */
export const linkBloqueado = (esquema: string): string => `Link bloqueado: ${esquema}`;
export const ABRIR_LINK_COM_CTRL_CLIQUE = 'Ctrl+clique para abrir';
/** R-05.6: confirmação da colagem de várias linhas num programa sem colagem delimitada (textos provisórios). */
export const COLAR_VARIAS_LINHAS = 'Colar várias linhas no terminal?';
export const COLAR_VARIAS_LINHAS_EXPLICACAO = 'O programa pode executar cada linha assim que ela chegar.';
export const TEXTO_A_COLAR = 'Texto a colar';
export const COLAR = 'Colar';
/** Falhas das ações do terminal que viram aviso (provisórias, no modelo "Não foi possível <ação>: <motivo>"). */
export const falhaAoCriarTerminal = (motivo: string): string => `Não foi possível criar o terminal: ${motivo}`;
export const falhaAoCopiarDoTerminal = (motivo: string): string => `Não foi possível copiar: ${motivo}`;
export const falhaAoColarNoTerminal = (motivo: string): string => `Não foi possível colar: ${motivo}`;
export const falhaAoAbrirLink = (motivo: string): string => `Não foi possível abrir o link: ${motivo}`;

// Casca (plano 03, tarefa 9): rótulos de ação e nomes das regiões para o leitor de tela.
/** F-17 (R-17.3): a marca da barra de título, à esquerda e sempre visível, no lugar do ícone e de "Mimic" (D-076). */
export const MARCA_DA_BARRA_DE_TITULO = 'Mimic Labs';
/**
 * F-17 (R-17.3): o título da janela, nos quatro casos: "<item> — <projeto> — Mimic Labs" (o item é o arquivo ou o terminal
 * ativo), "<projeto> — Mimic Labs" sem item, "<workspace> — Mimic Labs" com o workspace vazio e "Mimic Labs" sem workspace.
 */
export const tituloDaJanela = (workspace: string | null, projeto: string | null, item: string | null): string => {
  if (projeto !== null) return item === null ? `${projeto} — ${MARCA_DA_BARRA_DE_TITULO}` : `${item} — ${projeto} — ${MARCA_DA_BARRA_DE_TITULO}`;
  return workspace === null ? MARCA_DA_BARRA_DE_TITULO : `${workspace} — ${MARCA_DA_BARRA_DE_TITULO}`;
};
/** RG-5 e R-06.12: o Mimic iniciado como administrador mostra isto na barra de título. */
export const ADMINISTRADOR = 'Administrador';
export const FECHAR = 'Fechar';
export const REGIAO_BARRA_DE_TITULO = 'Barra de título';
export const REGIAO_ARVORE = 'Árvore de arquivos';
export const REGIAO_AREA_PRINCIPAL = 'Área principal';
export const REGIAO_BARRA_DE_STATUS = 'Barra de status';
export const REGIAO_TELA_INICIAL = 'Tela inicial';
export const REGIAO_AVISOS = 'Avisos';

// Barra de projetos (plano 03, tarefa 11).
/** Nome acessível do ícone de projeto: o nome e o caminho (R-01.5). */
export const rotuloDoProjeto = (nome: string, caminho: string): string => `${nome} (${caminho})`;
/** Texto alternativo da exclamação do projeto indisponível (plano 03, tarefa 11), na dica do ícone. */
export const PASTA_INDISPONIVEL_NA_BARRA = 'pasta indisponível';
/** Estado do projeto enquanto a pasta é conferida (spec, "Vocabulário e estados"; R-01.10). */
export const VERIFICANDO = 'verificando';
/** D-120: a interface não conseguiu ler o estado do principal ao carregar (texto confirmado pela D-138). */
export const cargaDaInterfaceFalhou = (motivo: string): string => `Não foi possível carregar o estado do Mimic: ${motivo}`;

// Menu e configurações do projeto (plano 03, tarefa 13): R-07.2 e R-07.3; rótulos "Pasta", "Nome de exibição *" e "Cor" do
// mockup aprovado (tela "Menu e configurações do projeto").
export const CONFIGURACOES_DO_PROJETO = 'Configurações do projeto';
export const MOSTRAR_NO_EXPLORER = 'Mostrar no Explorer';
export const FECHAR_PROJETO = 'Fechar projeto';
export const REMOVER_DA_LISTA = 'Remover da lista';
export const ROTULO_PASTA = 'Pasta';
/** O asterisco do mockup ("Nome de exibição *") fica à parte, escondido do leitor de tela, que ouve "obrigatório". */
export const ROTULO_NOME_DE_EXIBICAO = 'Nome de exibição';
export const MARCA_DE_OBRIGATORIO = '*';
export const ROTULO_COR = 'Cor';
/** R-07.3: contador de caracteres visíveis do nome (`6/40` no mockup). */
export const contadorDoNome = (visiveis: number, limite: number): string => `${visiveis}/${limite}`;

// Projeto indisponível na área principal (plano 03, tarefa 14): as três ações de R-01.11. A mensagem é `pastaIndisponivel`.
export const TENTAR_DE_NOVO = 'Tentar de novo';
export const LOCALIZAR_PASTA = 'Localizar pasta';

// Árvore de arquivos completa (plano 04, tarefa 4; fatia 03). `PASTA_VAZIA`, `ACESSO_NEGADO_NA_ARVORE`, `semLeitura`,
// `maisItensNaArvore`, `REGIAO_ARVORE` e `MOSTRAR_NO_EXPLORER` continuam acima. `<motivo>` só por `motivoDe`.
/** R-02.4 e D-153: faixa no topo da árvore quando a observação do disco falhou; o botão é `ATUALIZAR`. */
export const ARVORE_DESATUALIZADA = 'A árvore pode estar desatualizada';
/** R-02.4, R-02.11 e D-153: botão da faixa e último item do menu (pergunta 2: no menu do item e no do espaço vazio). */
export const ATUALIZAR = 'Atualizar';
/** R-02.11: itens do menu de contexto do item. */
export const COPIAR_CAMINHO = 'Copiar caminho';
export const COPIAR_CAMINHO_RELATIVO = 'Copiar caminho relativo';
/** R-02.10: o que a pasta-link que aponta para fora do projeto mostra ao ser aberta. */
export const FORA_DO_PROJETO_NA_ARVORE = 'Fora do projeto';
/** Nome acessível dos dois menus da árvore (provisórios, decididos por Claude, como na D-130). */
export const MENU_DO_ITEM = 'Ações do item';
export const MENU_DA_ARVORE = 'Ações da árvore';
/** R-02.10: a marca de link é visual; este texto vai para o leitor de tela. */
export const MARCA_DE_LINK = 'link';
/** R-02.12 e D-155: texto só para leitor de tela do marcador de caractere invisível; `codigo` já vem como `U+202E`. */
export const caractereInvisivel = (codigo: string): string => `caractere ${codigo}`;
/**
 * Falhas das ações do menu da árvore (plano 04, tarefa 11; provisórios, decididos por Claude, como na D-130): o principal
 * publica as duas primeiras quando recusa; a interface usa as três quando o canal rejeita. Sem caminho no texto.
 */
export const falhaAoCopiarCaminho = (motivo: string): string => `Não foi possível copiar o caminho: ${motivo}`;
export const falhaAoAtualizarArvore = (motivo: string): string => `Não foi possível atualizar a árvore: ${motivo}`;
export const falhaAoMostrarNoExplorer = (motivo: string): string => `Não foi possível mostrar no Explorer: ${motivo}`;

// Branch na barra de status (F-10; fatia 04). Os formatos curtos são os de R-10.2; a explicação da dica (R-10.4) segue o
// modelo da spec ("2 a enviar, 1 a puxar, segundo o último fetch") e, fora dele, é provisória, decidida por Claude (D-161).
export const GIT_SO_LOCAL = 'só local';
export const GIT_REMOTO_APAGADO = 'remoto apagado';
export const GIT_HEAD_DESTACADO = 'HEAD destacado';
export const GIT_SEM_COMMITS = 'sem commits';
export const GIT_REBASE_EM_ANDAMENTO = 'rebase em andamento';
export const GIT_MERGE_EM_ANDAMENTO = 'merge em andamento';
export const SEM_GIT = 'sem git';
export const GIT_NAO_ENCONTRADO = 'git não encontrado';
export const GIT_INDISPONIVEL = 'git indisponível';
/** R-10.2: `↑2 ↓1` ao lado do nome da branch. */
export const gitSetas = (aEnviar: number, aPuxar: number): string => `↑${aEnviar} ↓${aPuxar}`;
/** R-10.4: a explicação da dica quando há o que enviar ou puxar. */
export const gitAEnviarEAPuxar = (aEnviar: number, aPuxar: number): string => `${aEnviar} a enviar, ${aPuxar} a puxar, segundo o último fetch`;
export const GIT_EM_DIA = 'em dia com o remoto, segundo o último fetch';
export const GIT_SO_LOCAL_EXPLICACAO = 'sem upstream configurado ou sem remoto';
export const GIT_REMOTO_APAGADO_EXPLICACAO = 'a branch do remoto não existe mais, segundo o último fetch';
export const GIT_HEAD_DESTACADO_EXPLICACAO = 'nenhuma branch selecionada';
export const GIT_SEM_COMMITS_EXPLICACAO = 'a branch ainda não tem commits';
export const SEM_GIT_EXPLICACAO = 'a pasta do projeto não é um repositório git';
export const GIT_NAO_ENCONTRADO_EXPLICACAO = 'o git não foi encontrado no PATH do sistema';
/** R-10.2: o motivo de "git indisponível" na dica. Lista fechada: nenhum texto do git nem caminho chega à interface. */
export const GIT_MOTIVO_TEMPO_ESGOTADO = 'o git não respondeu em 3 segundos';
export const GIT_MOTIVO_DONO_DUVIDOSO = 'a pasta do repositório pertence a outro usuário (safe.directory)';
export const GIT_MOTIVO_CORROMPIDO = 'o repositório não pôde ser lido';
export const GIT_MOTIVO_INESPERADO = 'erro inesperado (detalhe no log)';
/** O que o leitor de tela ouve do item e do anúncio de mudança (R-10.3): o texto falado, sem as setas. */
export const rotuloDoGit = (texto: string): string => `Git: ${texto}`;

// Editor e abas (F-03; fatia 06). Só os textos que a spec fixa entre aspas; os provisórios da tela (nomes de regiões, dicas,
// rótulos que a spec não dá) entram com a interface. `<motivo>` só por `motivoDe`; `<arquivo>` é o nome do arquivo.
/** R-03.5: aviso do arquivo acima de 50 MiB (não abre aba); a ação é `MOSTRAR_NO_EXPLORER`. */
export const ARQUIVO_GRANDE_DEMAIS = 'Arquivo grande demais para abrir';
/** R-03.5: o que a aba não exibível mostra no lugar do texto; a ação é `MOSTRAR_NO_EXPLORER`. */
export const ARQUIVO_BINARIO = 'Arquivo binário: não é possível exibir';
/** R-03.5: faixas da aba somente leitura, uma por motivo (`MotivoDeSomenteLeitura`). */
export const CODIFICACAO_NAO_SUPORTADA = 'Codificação não suportada: aberto somente para leitura';
export const ARQUIVO_GRANDE = 'Arquivo grande: aberto somente para leitura';
export const LINHA_MUITO_LONGA = 'Arquivo com linha muito longa: aberto somente para leitura';
/** R-15.14: a aba de uma biblioteca do Mimic. */
export const ARQUIVO_DE_BIBLIOTECA = 'Arquivo de biblioteca: somente leitura';
export const faixaDeSomenteLeitura = (motivo: 'codificacao' | 'grande' | 'linha-longa' | 'biblioteca'): string =>
  motivo === 'codificacao' ? CODIFICACAO_NAO_SUPORTADA : motivo === 'grande' ? ARQUIVO_GRANDE : motivo === 'biblioteca' ? ARQUIVO_DE_BIBLIOTECA : LINHA_MUITO_LONGA;
/** F-03, "Erros", e R-02.10: falha ao abrir vira aviso, sem aba vazia. */
export const falhaAoAbrirArquivo = (arquivo: string, motivo: string): string => `Não foi possível abrir ${arquivo}: ${motivo}`;
/** R-03.10: faixa da aba em "falha ao salvar"; a ação é `TENTAR_DE_NOVO`. */
export const falhaAoSalvarArquivo = (arquivo: string, motivo: string): string => `Não foi possível salvar ${arquivo}: ${motivo}`;
/** R-03.7: rótulo acessível da aba suja e o contador da barra de status (oculto em zero). */
export const abaNaoSalva = (arquivo: string): string => `${arquivo}, não salvo`;
export const arquivosNaoSalvos = (n: number): string => (n === 1 ? '1 arquivo não salvo' : `${NUMERO_PT_BR.format(n)} arquivos não salvos`);
/** R-14.6 e CA-03.4: ações da forma curta do diálogo de fechar aba suja (a terceira é `CANCELAR`). */
export const SALVAR = 'Salvar';
export const NAO_SALVAR = 'Não salvar';
/** R-03.11: menu da aba (os de copiar caminho são `COPIAR_CAMINHO` e `COPIAR_CAMINHO_RELATIVO`; "Fechar" é `FECHAR`). */
export const FECHAR_OUTRAS = 'Fechar outras';
export const FECHAR_TODAS = 'Fechar todas';
/** R-03.2: linguagem do arquivo sem realce. */
export const TEXTO_SIMPLES = 'Texto simples';
/** R-03.13: itens da direita da barra de status. */
export const linhaEColuna = (linha: number, coluna: number): string => `Lin ${linha}, Col ${coluna}`;
export const FIM_DE_LINHA_MISTO = 'misto';
export const CODIFICACAO_UTF8 = 'UTF-8';
export const CODIFICACAO_UTF8_COM_BOM = 'UTF-8 com BOM';
export const SOMENTE_LEITURA = 'Somente leitura';

// Localizar no arquivo (F-04; fatia 06). Botões de R-04.2 ("Fechar" é `FECHAR`), contador de R-04.3 e alternância de R-04.4.
export const LOCALIZAR_ANTERIOR = 'Anterior';
export const LOCALIZAR_PROXIMA = 'Próxima';
export const NENHUM_RESULTADO = 'Nenhum resultado';
/** R-04.3: "n de total"; acima de 999 ocorrências mostra "999+". Consulta vazia não tem contador (não chame). */
export const contadorDeOcorrencias = (atual: number, total: number): string => (total > 999 ? '999+' : `${atual} de ${total}`);
export const DIFERENCIAR_MAIUSCULAS = 'Diferenciar maiúsculas';

// Editor, abas e localizar: textos que a spec não fixa (fatia 06, parte B). Provisórios, decididos na sessão (D-178), a
// confirmar pelo Eduardo.
/** Nome da barra de abas e dos menus para o leitor de tela. */
export const ABAS_DO_EDITOR = 'Abas do editor';
export const MENU_DA_ABA = 'Ações da aba';
export const MENU_DO_EDITOR = 'Ações do editor';
/** Atalho de fechar a aba, mostrado na dica dela. */
export const ATALHO_FECHAR_ABA = 'Ctrl+W';
/** Texto alternativo das marcas da aba além de "não salvo" (R-03.7): falha ao salvar e conflito com o disco. */
export const ABA_COM_FALHA = 'falha ao salvar';
export const ABA_EM_CONFLITO = 'mudou no disco';
/** R-03.7: texto alternativo do selo de alerta no ícone do projeto com aba em falha ou em conflito, e o anúncio de "salvo" (R-06.6). */
export const ABA_EM_ALERTA_NO_PROJETO = 'arquivo com falha ao salvar ou alterado no disco';
export const arquivoSalvo = (arquivo: string): string => `${arquivo} salvo`;
/** Sufixo da aba de nome repetido cujo arquivo está na própria pasta do projeto (R-03.11). */
export const PASTA_DO_PROJETO_NA_ABA = '.';
/** R-14.6: pergunta da forma curta do diálogo de fechar aba suja (a spec fixa só os três botões). */
export const salvarAntesDeFechar = (arquivo: string): string => `Salvar as alterações em ${arquivo} antes de fechar?`;
/** R-03.8: faixa da aba em conflito (o texto da pessoa não está no disco e o disco mudou); as ações estão no bloco da fatia 07. */
export const ARQUIVO_MUDOU_NO_DISCO = 'Este arquivo mudou no disco';
/** R-03.3: menu de contexto do editor ("Colar" é `COLAR`). */
export const RECORTAR = 'Recortar';
export const COPIAR = 'Copiar';
export const SELECIONAR_TUDO = 'Selecionar tudo';
export const falhaAoCopiarDoEditor = (motivo: string): string => `Não foi possível copiar: ${motivo}`;
export const falhaAoColarNoEditor = (motivo: string): string => `Não foi possível colar: ${motivo}`;
/** R-03.3: ir para linha (Ctrl+G); a dica do campo diz a faixa aceita. */
export const IR_PARA_A_LINHA = 'Ir para a linha';
export const linhaDeUmAte = (ultima: number): string => `de 1 a ${NUMERO_PT_BR.format(ultima)}`;
/** R-03.13: indentação e nomes das linguagens na barra de status. */
export const INDENTACAO_TABULACAO = 'Tabulação';
export const indentacaoEmEspacos = (n: number): string => `Espaços: ${n}`;
export const NOMES_DAS_LINGUAGENS = {
  typescript: 'TypeScript',
  tsx: 'TypeScript JSX',
  javascript: 'JavaScript',
  jsx: 'JavaScript JSX',
  json: 'JSON',
  html: 'HTML',
  css: 'CSS',
  markdown: 'Markdown',
  sql: 'SQL',
  yaml: 'YAML',
  python: 'Python',
  shell: 'Shell',
  powershell: 'PowerShell',
  dockerfile: 'Dockerfile',
  prisma: 'Prisma',
  graphql: 'GraphQL',
  texto: TEXTO_SIMPLES,
} as const;
/** Nome do editor de texto de uma aba para o leitor de tela. */
export const editorDe = (arquivo: string): string => `Editor de ${arquivo}`;
/** F-04: nome do campo e da barra, e os atalhos mostrados nas dicas dos botões (R-04.2, R-04.4). */
export const LOCALIZAR = 'Localizar';
export const ATALHO_LOCALIZAR_PROXIMA = 'Enter';
export const ATALHO_LOCALIZAR_ANTERIOR = 'Shift+Enter';
export const ATALHO_FECHAR_LOCALIZAR = 'Esc';
export const ATALHO_DIFERENCIAR_MAIUSCULAS = 'Alt+C';
/** O que o botão de alternância mostra (o nome dele é `DIFERENCIAR_MAIUSCULAS`). */
export const MARCA_DE_MAIUSCULAS = 'Aa';

// Alteração externa, conflito e arquivo apagado (R-03.8, R-03.9; fatia 07). Os textos entre aspas na spec são exatamente os dela.
/** R-03.8: faixa da aba cuja recarga do disco foi desfeita (suja e sem salvamento automático até Ctrl+S). */
export const DESFEZ_ALTERACAO_EXTERNA = 'Você desfez uma alteração feita fora do Mimic';
/** R-03.8: ações da faixa do conflito, e a faixa de quem escolheu manter. */
export const RECARREGAR_DO_DISCO = 'Recarregar do disco';
export const MANTER_MINHA_VERSAO = 'Manter minha versão';
export const MANTEVE_A_SUA_VERSAO = 'Você manteve a sua versão. Ctrl+S sobrescreve o arquivo do disco';
/** R-03.8: diálogo de Ctrl+S na aba em conflito (o outro botão é `CANCELAR`). */
export const SOBRESCREVER_COM_A_SUA_VERSAO = 'O arquivo mudou no disco. Sobrescrever com a sua versão?';
export const SOBRESCREVER = 'Sobrescrever';
/** R-03.9: faixa da aba cujo arquivo foi apagado no disco, as ações dela e a pergunta de Ctrl+S. */
export const ARQUIVO_APAGADO_NO_DISCO = 'Este arquivo foi apagado no disco';
export const SALVAR_PARA_RECRIAR = 'Salvar para recriar';
export const FECHAR_ABA = 'Fechar aba';
export const RECRIAR_ARQUIVO_APAGADO = 'Este arquivo foi apagado no disco. Recriar?';

// Configurações do Mimic (R-07.1, R-08.5, F-09; fatia 07). Da spec e do mockup aprovado: "Configurações", "Salvamento
// automático" e o apoio, "Tamanho da fonte", "Ícones por tipo de arquivo", "Filtrar tipos", "Symbols", "Material", as duas
// ações em massa, "Desfazer", "Sobre" e "Abrir pasta de logs".
export const CONFIGURACOES = 'Configurações';
export const ATALHO_CONFIGURACOES = 'Ctrl+,';
export const SALVAMENTO_AUTOMATICO = 'Salvamento automático';
export const SALVAMENTO_AUTOMATICO_APOIO = 'Grava logo depois de você parar de digitar e ao trocar de aba, de projeto ou de janela';
export const TAMANHO_DA_FONTE = 'Tamanho da fonte';
export const ICONES_POR_TIPO = 'Ícones por tipo de arquivo';
export const FILTRAR_TIPOS = 'Filtrar tipos';
export const FAMILIA_SYMBOLS = 'Symbols';
export const FAMILIA_MATERIAL = 'Material';
export const SYMBOLS_PARA_TODOS = 'Symbols para todos';
export const MATERIAL_PARA_TODOS = 'Material para todos';
export const DESFAZER = 'Desfazer';
export const SOBRE = 'Sobre';
export const ABRIR_PASTA_DE_LOGS = 'Abrir pasta de logs';

// Fatia 07: textos que a spec não fixa. Provisórios, decididos na sessão (D-186), a confirmar pelo Eduardo.
/** Botão que confirma o diálogo de recriar (a spec só dá a pergunta). */
export const RECRIAR = 'Recriar';
/** Texto alternativo da marca da aba cujo arquivo foi apagado no disco (R-03.7, R-03.9). */
export const ABA_APAGADA = 'apagado no disco';
/** R-09.3: o aviso que segue cada ação em massa (a ação dele é `DESFAZER`). */
export const TODOS_OS_TIPOS_EM_SYMBOLS = 'Todos os tipos passaram a usar os ícones Symbols';
export const TODOS_OS_TIPOS_EM_MATERIAL = 'Todos os tipos passaram a usar os ícones Material';
/** R-09.2: o filtro não achou nenhum tipo. */
export const NENHUM_TIPO_ENCONTRADO = 'Nenhum tipo encontrado';
/** Dica da opção desabilitada: a família não tem ícone para o tipo. */
export const semIconeNaFamilia = (familia: string): string => `${familia} não tem ícone para este tipo`;
/** "Sobre": a versão, o título das licenças e a falha de abrir a pasta de logs. */
export const versaoDoMimic = (versao: string): string => `Versão ${versao}`;
export const LICENCAS_DE_TERCEIROS = 'Licenças de terceiros';
export const falhaAoAbrirPastaDeLogs = (motivo: string): string => `Não foi possível abrir a pasta de logs: ${motivo}`;
/** Nomes das licenças mostradas em "Sobre". */
export const LICENCA_DOS_ICONES_SYMBOLS = 'Ícones Symbols';
export const LICENCA_DOS_ICONES_MATERIAL = 'Ícones Material';
export const LICENCA_DA_FONTE_SORA = 'Fonte Sora';
export const LICENCA_DA_FONTE_JETBRAINS_MONO = 'Fonte JetBrains Mono';
/** R-09.2: o nome de cada linha da lista de ícones por tipo (os tipos de R-02.7 mais pasta fechada, pasta aberta e genérico). */
export const NOMES_DOS_TIPOS_DE_ICONE = {
  react: 'React (.jsx)',
  'react-ts': 'React (.tsx)',
  typescript: 'TypeScript',
  javascript: 'JavaScript',
  json: 'JSON',
  html: 'HTML',
  css: 'CSS',
  markdown: 'Markdown',
  sql: 'SQL',
  yaml: 'YAML',
  python: 'Python',
  shell: 'Shell',
  powershell: 'PowerShell',
  npm: 'npm (package.json)',
  vite: 'Vite',
  tsconfig: 'tsconfig',
  git: 'Git',
  env: 'Ambiente (.env)',
  docker: 'Docker',
  'leia-me': 'Leia-me (README)',
  imagem: 'Imagem',
  generico: 'Genérico',
  pasta: 'Pasta fechada',
  'pasta-aberta': 'Pasta aberta',
} as const;

// Fechamento (F-14; fatia 08). Da spec (R-14.2) e do mockup aprovado: o título "Fechar o Mimic?", as ações e o formato das
// linhas ("<arquivo> — <motivo>" e "Terminal “<nome>” — programa em execução").
export const FECHAR_O_MIMIC = 'Fechar o Mimic?';
export const SALVAR_TUDO_E_FECHAR = 'Salvar tudo e fechar';
export const FECHAR_SEM_SALVAR = 'Fechar sem salvar';
export const ENCERRAR_E_FECHAR = 'Encerrar e fechar';
export const arquivoPendente = (arquivo: string, motivo: string): string => `${arquivo} — ${motivo}`;
export const terminalPendente = (nome: string): string => `Terminal “${nome}” — programa em execução`;
/** O motivo de a aba estar na lista (R-14.2, R-14.6). "mudou no disco, não salvo" é o do mockup; os outros seguem o modelo dele. */
export const PENDENCIA_NAO_SALVO = 'não salvo';
export const PENDENCIA_MUDOU_NO_DISCO = 'mudou no disco, não salvo';
export const PENDENCIA_APAGADO_NO_DISCO = 'apagado no disco, não salvo';

// Recuperação de texto não salvo (F-13; fatia 08). Da spec (R-13.2): o título, "Recuperar", "Descartar" e a confirmação.
export const haTextoNaoSalvo = (n: number): string => (n === 1 ? 'Há texto não salvo de 1 arquivo' : `Há texto não salvo de ${NUMERO_PT_BR.format(n)} arquivos`);
export const RECUPERAR = 'Recuperar';
export const DESCARTAR = 'Descartar';
export const descartarTextoNaoSalvo = (arquivo: string): string => `Descartar o texto não salvo de ${arquivo}?`;

// Erro inesperado da interface (R-06.11): o título e a primeira ação são da spec; a segunda é `ABRIR_PASTA_DE_LOGS`.
export const ALGO_DEU_ERRADO = 'Algo deu errado';
export const RECARREGAR_A_INTERFACE = 'Recarregar a interface';

// Fatia 08: textos que a spec não fixa. Provisórios, decididos na sessão (D-193), a confirmar pelo Eduardo.
/** Título do diálogo de fechamento de um projeto e de "Remover da lista" (a spec só fixa as ações). */
export const fecharOProjeto = (projeto: string): string => `Fechar ${projeto}?`;
export const removerOProjetoDaLista = (projeto: string): string => `Remover ${projeto} da lista?`;
/** Motivos da pendência que o mockup não mostra. */
export const PENDENCIA_DESFEZ_EXTERNA = 'alteração externa desfeita, não salvo';
export const PENDENCIA_RECUPERADO = 'texto recuperado, não salvo';
export const PENDENCIA_GRAVANDO = 'gravação em andamento';
export const pendenciaComFalha = (motivo: string): string => `não foi possível salvar: ${motivo}`;
/** R-14.3: o que o diálogo diz quando "Salvar tudo e fechar" não conseguiu gravar tudo (a lista abaixo mostra qual e por quê). */
export const NEM_TUDO_FOI_SALVO = 'Nem tudo foi salvo, e nada foi fechado';
/** Enquanto "Salvar tudo e fechar" grava. */
export const SALVANDO = 'Salvando…';
/** Faixa da aba recuperada (R-13.2: nada vai ao arquivo sem Ctrl+S), e a marca dela na lista de pendências. */
export const TEXTO_RECUPERADO = 'Texto recuperado de antes de o Mimic fechar. Ctrl+S grava no arquivo';
export const falhaAoRecuperar = (arquivo: string, motivo: string): string => `Não foi possível recuperar ${arquivo}: ${motivo}`;
export const falhaAoGuardarCopia = (motivo: string): string => `Não foi possível guardar a cópia de recuperação: ${motivo}`;
/** Apoio da tela "Algo deu errado" (R-06.11 dá só o título e as ações). */
export const ALGO_DEU_ERRADO_APOIO = 'A interface encontrou um erro inesperado. Os terminais continuam abertos, e o texto não salvo é oferecido de volta depois de recarregar.';

// Abrir arquivo pelo nome (F-12; fatia 09). Da spec (R-12.2, R-12.3): a lista limitada e "Nenhum arquivo encontrado".
export const LISTA_LIMITADA = 'Lista limitada aos primeiros 50.000 arquivos';
export const NENHUM_ARQUIVO_ENCONTRADO = 'Nenhum arquivo encontrado';
/** O nome do campo (o título do mockup e a dica de R-03.12). */
export const ABRIR_ARQUIVO_PELO_NOME = 'Abrir arquivo pelo nome';
/** O contador à direita do campo, como no mockup ("3 resultados"). */
export const resultadosDaBusca = (n: number): string => (n === 1 ? '1 resultado' : `${NUMERO_PT_BR.format(n)} resultados`);
// Provisórios, decididos na sessão (D-196), a confirmar pelo Eduardo.
export const ARQUIVOS_ENCONTRADOS = 'Arquivos encontrados';
export const ARQUIVOS_ABERTOS = 'Arquivos abertos';
/** Enquanto a lista do projeto é montada pela primeira vez (R-12.2). */
export const LISTANDO_ARQUIVOS = 'Listando os arquivos do projeto…';
/** A pasta de um arquivo que está direto na pasta do projeto, para o leitor de tela. */
export const NA_PASTA_DO_PROJETO = 'pasta do projeto';

export const PESQUISAR_NOS_ARQUIVOS = 'Pesquisar nos arquivos';
export const CAMPO_DA_PESQUISA = 'Pastas, arquivos e texto';
/** D-276: a pesquisa global sobre a janela (Spotlight). */
export const FECHAR_PESQUISA = 'Fechar a pesquisa';
export const RODAPE_DA_PESQUISA: ReadonlyArray<readonly [string, string]> = [
  ['↑↓', 'navegar'],
  ['Enter', 'abrir'],
  ['Esc', 'fechar'],
];
export const VOLTAR_PARA_OS_ARQUIVOS = 'Voltar para os arquivos';
export const PALAVRA_INTEIRA = 'Palavra inteira';
export const RESULTADOS_DA_PESQUISA = 'Resultados da pesquisa';
export const SECAO_PASTAS = 'Pastas';
export const SECAO_NO_TEXTO = 'No texto';
export const DICA_DA_PESQUISA = 'Digite para procurar pastas, arquivos e palavras dentro dos arquivos do projeto.';
export const TECLAS_DA_PESQUISA = 'Setas escolhem, Enter abre em uma aba, Esc volta para os arquivos.';
export const PESQUISANDO = 'Pesquisando…';
export const PESQUISA_SEM_RESULTADO = 'Nenhum resultado para esta pesquisa.';
export const PESQUISA_COM_FALHA = 'Não foi possível pesquisar agora. Tente de novo.';
export const limiteDaPesquisa = (ocorrencias: number): string => `Mostrando só as primeiras ${NUMERO_PT_BR.format(ocorrencias)} ocorrências. Refine a pesquisa para ver o resto.`;
export const ocorrenciasNoTexto = (ocorrencias: number, arquivos: number): string =>
  `${ocorrencias === 1 ? '1 ocorrência' : `${NUMERO_PT_BR.format(ocorrencias)} ocorrências`} em ${arquivos === 1 ? '1 arquivo' : `${NUMERO_PT_BR.format(arquivos)} arquivos`}`;
export const secaoDaPesquisa = (titulo: string, total: number): string => `${titulo}, ${resultadosDaBusca(total)}`;
export const ocorrenciaDaPesquisa = (linha: number, trecho: string, arquivo: string): string => `Linha ${linha}: ${trecho}, em ${arquivo}`;

// Preview de Markdown (F-11; fatia 09). Da spec (R-11.5): "Imagem não carregada"; do mockup: "Ver código" e o atalho.
export const IMAGEM_NAO_CARREGADA = 'Imagem não carregada';
export const VER_CODIGO = 'Ver código';
export const ATALHO_DA_VISUALIZACAO = 'Ctrl+Shift+M';
// Provisórios, decididos na sessão (D-199), a confirmar pelo Eduardo.
export const VER_VISUALIZACAO = 'Ver visualização';
export const visualizacaoDe = (arquivo: string): string => `Visualização de ${arquivo}`;
/** R-11.6: documento acima de 5 MiB não tem visualização. */
export const SEM_VISUALIZACAO = 'Documento grande demais para a visualização';
/** Caixa de tarefa, só leitura (R-11.1): o que o leitor de tela diz no lugar do quadrado. */
export const TAREFA_FEITA = 'Tarefa feita';
export const TAREFA_PENDENTE = 'Tarefa pendente';
/** O que o leitor de tela diz ao lado do texto alternativo da imagem que não entrou; o visível é `IMAGEM_NAO_CARREGADA`. */
export const imagemNaoCarregada = (alternativo: string): string => (alternativo === '' ? IMAGEM_NAO_CARREGADA : `${alternativo} (${IMAGEM_NAO_CARREGADA})`);

// Painel de contexto: task do ClickUp e PR do GitHub (F-16; fatia 11).
// Da spec — chip e abas (R-16.2, R-16.12):
export const VINCULAR_TASK = 'Vincular task';
export const ABA_TASK = 'Task';
export const ABA_PR = 'PR';
export const abaDaPr = (numero: number): string => `PR #${numero}`;
export const ATALHO_DO_PAINEL = 'Ctrl+Shift+K';
export const ABRIR_NO_CLICKUP = 'Abrir no ClickUp';
export const ABRIR_NO_GITHUB = 'Abrir no GitHub';
export const TROCAR_TASK = 'Trocar task';
export const DESVINCULAR_DESTA_BRANCH = 'Desvincular desta branch';
export const MOSTRAR_MAIS = 'Mostrar mais';
export const atualizadoHa = (tempo: string): string => (tempo === TEMPO_AGORA ? 'atualizado agora' : `atualizado ${tempo}`);
// Da spec — tempos relativos e prazo (R-16.12):
export const TEMPO_AGORA = 'agora';
export const TEMPO_ONTEM = 'ontem';
export const tempoHaMinutos = (n: number): string => `há ${n} min`;
export const tempoHaHoras = (n: number): string => `há ${n} h`;
export const PRAZO_VENCIDO = 'vencida';
// Da spec — estados de cada aba (R-16.7, R-16.9):
export const nenhumaTaskNaBranch = (branch: string): string => `Nenhuma task ligada à branch ${branch}`;
export const nenhumaPrNaBranch = (branch: string): string => `Nenhuma PR para a branch ${branch}`;
export const REPOSITORIO_FORA_DO_GITHUB = 'Este repositório não está no GitHub';
export const PROJETO_SEM_GIT = 'Este projeto não é um repositório git';
export const INFORME_O_TOKEN = 'Informe seu token do ClickUp para ver a task';
export const SEM_CONEXAO_COM_O_CLICKUP = 'Sem conexão com o ClickUp';
export const TOKEN_RECUSADO = 'O token do ClickUp foi recusado';
export const taskNaoEncontrada = (id: string): string => `Task ${id} não encontrada ou sem acesso`;
export const limiteDePedidos = (segundos: number): string => `Limite de pedidos atingido. Nova tentativa em ${segundos} s`;
export const CLICKUP_DEMOROU = 'O ClickUp demorou demais para responder';
export const RESPOSTA_INESPERADA_DO_CLICKUP = 'Resposta inesperada do ClickUp';
export const falhaAoAtualizarPainel = (motivo: string, tempo: string): string => `Não foi possível atualizar: ${motivo}. Mostrando dados de ${tempo}`;
export const HOST_NAO_PERMITIDO = 'Repositório em host não permitido';
export const INSTALE_O_GH = 'Instale o GitHub CLI para ver a PR';
/** O comando vai à parte, em fonte de código: "Autentique o GitHub CLI (`gh auth login`) para ver a PR". */
export const AUTENTIQUE_O_GH_ANTES = 'Autentique o GitHub CLI (';
export const COMANDO_DE_LOGIN_DO_GH = 'gh auth login';
export const AUTENTIQUE_O_GH_DEPOIS = ') para ver a PR';
// Da spec — imagem e resumo da PR (R-16.12):
export const imagemNoClickUp = (nome: string): string => `Imagem: ${nome} — abrir no ClickUp`;
export const resumoDeAlteracoes = (arquivos: number, adicoes: number, remocoes: number): string =>
  `${NUMERO_PT_BR.format(arquivos)} ${arquivos === 1 ? 'arquivo' : 'arquivos'} · +${NUMERO_PT_BR.format(adicoes)} −${NUMERO_PT_BR.format(remocoes)}`;
export const resolvidos = (n: number): string => (n === 1 ? '1 resolvido' : `${NUMERO_PT_BR.format(n)} resolvidos`);
// Da spec — token (R-16.6) e do mockup (tela "Painel sem conexão e pedido do token"):
export const TOKEN_DO_CLICKUP = 'Token do ClickUp';
export const TOKEN_PESSOAL_DO_CLICKUP = 'Token pessoal do ClickUp';
export const TOKEN_APOIO = 'No ClickUp: Configurações, Apps, API Token. Começa com pk_. Fica guardado cifrado neste computador.';
export const SECAO_CLICKUP = 'ClickUp';
export const INFORMAR_TOKEN = 'Informar token';
export const conectadoComo = (nome: string): string => `Conectado como ${nome}`;
export const TROCAR_TOKEN = 'Trocar token';
export const REMOVER_TOKEN = 'Remover token';
export const CONFIRMAR_REMOVER_TOKEN = 'Remover o token do ClickUp? A aba Task de todos os projetos deixa de carregar até você informar outro. Os vínculos por branch são mantidos';
// Da spec — "Task na branch" nas configurações do projeto (R-07.3):
export const TASK_NA_BRANCH = 'Task na branch';
export const MODELO_TIPO_IDENTIFICADOR = 'tipo/identificador';
export const MODELO_NENHUM = 'nenhum';
export const naBranchAtual = (identificador: string): string => `Na branch atual: ${identificador}`;
export const NENHUMA_TASK_NA_BRANCH_ATUAL = 'Nenhuma task encontrada na branch atual';
// Provisórios, decididos na sessão (D-213), a confirmar pelo Eduardo.
export const REGIAO_PAINEL_DE_CONTEXTO = 'Painel de contexto';
export const FECHAR_PAINEL = 'Fechar painel';
export const DIVISORIA_DO_PAINEL = 'Divisória entre a área principal e o painel de contexto';
export const TASK_E_PR = 'Task e PR';
export const chipFalado = (texto: string, problema: string | null): string => (problema === null ? `Contexto: ${texto}` : `Contexto: ${texto}, ${problema}`);
export const CARREGANDO = 'carregando';
export const VINCULAR = 'Vincular';
export const CAMPO_DE_VINCULAR = 'Endereço ou identificador da task';
export const VINCULO_INVALIDO = 'Cole o endereço da task no ClickUp (app.clickup.com) ou o identificador dela';
export const falhaAoVincular = (motivo: string): string => `Não foi possível vincular a task: ${motivo}`;
export const TOKEN_FORMATO_INVALIDO = 'O token não tem o formato esperado (começa com pk_)';
export const TOKEN_SEM_PROTECAO = 'A proteção de dados do Windows não está disponível; o token não foi guardado';
export const TOKEN_NAO_GUARDADO = 'Não foi possível guardar o token';
export const TOKEN_RECUSADO_AGORA = 'O ClickUp recusou este token';
export const limiteDePedidosDoToken = (segundos: number): string => `Limite de pedidos atingido. Tente de novo em ${segundos} s`;
export const CONECTADO_SEM_NOME = 'Conectado';
export const CLICKUP_SEM_TOKEN = 'Nenhum token informado';
export const SEM_CONEXAO_COM_O_GITHUB = 'Sem conexão com o GitHub';
export const GH_DEMOROU = 'O GitHub CLI demorou demais para responder';
export const RESPOSTA_INESPERADA_DO_GH = 'Resposta inesperada do GitHub CLI';
export const PR_AINDA_NAO_PROCURADA = 'A PR desta branch ainda não foi procurada';
export const PR_SEM_BRANCH = 'Nenhuma branch selecionada: não há PR a procurar';
export const ARQUIVO_NAO_EXISTE_AQUI = 'não existe na pasta do projeto';
export const ARQUIVO_FORA_DO_PROJETO = 'fica fora da pasta do projeto';
export const origemDoConteudo = (autor: string, origem: string): string => `${autor} · ${origem}`;
export const ORIGEM_CLICKUP = 'ClickUp';
export const ORIGEM_GITHUB = 'GitHub';
export const SEM_DESCRICAO = 'Sem descrição';
export const IMAGEM_SEM_NOME = 'sem nome';
export const MAIS_COMENTARIOS_NO_CLICKUP = 'Há comentários mais antigos. Abra a task no ClickUp para ver todos';
export const ARQUIVOS_ALEM_DO_LIMITE = 'A lista de arquivos está incompleta. Abra a PR no GitHub para ver todos';
export const SECAO_DESCRICAO = 'Descrição';
export const SECAO_LISTAS = 'Listas de verificação';
export const SECAO_SUBTAREFAS = 'Subtarefas';
export const SECAO_CAMPOS = 'Campos personalizados';
export const SECAO_ANEXOS = 'Anexos';
export const SECAO_COMENTARIOS = 'Comentários';
export const SECAO_VERIFICACOES = 'Verificações';
export const SECAO_ARQUIVOS = 'Arquivos';
export const SECAO_CONVERSA = 'Conversa';
export const SECAO_COMENTARIOS_DE_REVISAO = 'Comentários de revisão';
export const secaoComContagem = (nome: string, n: number): string => `${nome} · ${NUMERO_PT_BR.format(n)}`;
export const ROTULO_RESPONSAVEIS = 'Responsáveis';
export const ROTULO_PRIORIDADE = 'Prioridade';
export const ROTULO_CRIADA = 'Criada';
export const ROTULO_ATUALIZADA = 'Atualizada';
export const ROTULO_INICIO = 'Início';
export const ROTULO_PRAZO = 'Prazo';
export const ROTULO_FECHADA = 'Fechada';
export const ROTULO_BRANCH = 'Branch';
/** R-16.12 alterada por F-17: o workspace do ClickUp, para não confundir com os workspaces do Mimic. */
export const ROTULO_WORKSPACE = 'Workspace do ClickUp';
export const ROTULO_LISTA = 'Lista';
export const ROTULO_SPRINT = 'Sprint';
export const ROTULO_AUTOR = 'Autor';
export const ROTULO_REVISAO = 'Revisão';
export const ROTULO_REVISORES = 'Revisores';
export const ROTULO_ALTERACOES = 'Alterações';
export const NINGUEM = 'ninguém';
export const NOMES_DAS_PRIORIDADES = { urgente: 'Urgente', alta: 'Alta', normal: 'Normal', baixa: 'Baixa' } as const;
export const NOMES_DAS_MARCAS = { aberto: 'aberto', andamento: 'em andamento', concluido: 'concluído', fechado: 'fechado' } as const;
export const NOMES_DOS_ESTADOS_DA_PR = { aberta: 'aberta', rascunho: 'rascunho', mesclada: 'mesclada', fechada: 'fechada' } as const;
export const NOMES_DAS_REVISOES = { aprovou: 'aprovou', 'pediu-mudancas': 'pediu mudanças', comentou: 'comentou', pendente: 'pendente', dispensada: 'dispensada' } as const;
export const NOMES_DAS_DECISOES = { aprovada: 'aprovada', 'mudancas-pedidas': 'mudanças pedidas', 'revisao-pendente': 'revisão pendente' } as const;
export const NOMES_DAS_VERIFICACOES = { passou: 'passou', falhou: 'falhou', andamento: 'em andamento', pendente: 'pendente', pulada: 'pulada', neutra: 'neutra' } as const;
export const tamanhoDoAnexo = (bytes: number): string => {
  if (bytes < 1_024) return `${NUMERO_PT_BR.format(bytes)} B`;
  const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
  if (bytes < 1_048_576) return `${decimal.format(bytes / 1_024)} KB`;
  return `${decimal.format(bytes / 1_048_576)} MB`;
};
export const arquivoELinha = (arquivo: string, linha: number | null): string => (linha === null ? arquivo : `${arquivo}:${linha}`);
export const ITEM_FEITO = 'feito';
export const ITEM_PENDENTE = 'pendente';

// Inteligência de linguagem (F-15; C14 parte A, fatia 13: CSS, HTML e JSON). Da spec: a contagem "N erros, M avisos" e o "—"
// (R-15.2, R-15.6), os nomes dos estados (R-15.6) e o aviso de memória (R-15.5); "Reiniciar" é `REINICIAR`. O resto é
// provisório, decidido na sessão (D-220), a confirmar pelo Eduardo.
export const contagemDeProblemas = (erros: number, avisos: number): string =>
  `${erros === 1 ? '1 erro' : `${NUMERO_PT_BR.format(erros)} erros`}, ${avisos === 1 ? '1 aviso' : `${NUMERO_PT_BR.format(avisos)} avisos`}`;
/** R-15.6: a contagem com servidor do arquivo fora de "pronto". */
export const CONTAGEM_INDISPONIVEL = '—';
/** Nome falado da contagem que mostra "—" (a confirmar pelo Eduardo). */
export const CONTAGEM_INDISPONIVEL_FALADA = 'Contagem de problemas indisponível: a inteligência não está pronta';
/** R-15.6: os estados de um servidor; "pronto" e "parado" não aparecem na barra, só na lista (a confirmar pelo Eduardo). */
export const NOMES_DOS_ESTADOS_DO_SERVIDOR = {
  parado: 'parado',
  iniciando: 'iniciando',
  // D-256/D-273: o servidor já atende, mas ainda indexa o projeto (nome pedido pelo Eduardo).
  carregando: 'indexando o projeto',
  pronto: 'pronto',
  reiniciando: 'reiniciando',
  erro: 'erro',
  'parado-por-memoria': 'parado por memória',
  indisponivel: 'indisponível',
} as const;
/** R-15.6: o motivo de "indisponível" (lista fechada; a confirmar pelo Eduardo). */
export const NOMES_DOS_MOTIVOS_DE_INDISPONIVEL = {
  ausente: 'arquivos do servidor não encontrados',
  integridade: 'arquivos do servidor alterados',
  'modo-restrito': 'modo restrito',
} as const;
export const estadoComMotivo = (estado: string, motivo: string | null): string => (motivo === null ? estado : `${estado}: ${motivo}`);
/** R-15.5. */
export const servidorReiniciadoPorMemoria = (linguagem: string): string => `O servidor de ${linguagem} foi reiniciado por uso de memória`;
/** R-15.6: a lista de servidores do arquivo, aberta pelo estado na barra de status (a confirmar pelo Eduardo). */
export const SERVIDORES_DO_ARQUIVO = 'Servidores de linguagem do arquivo';
export const reiniciarServidor = (servidor: string, estado: string): string => `${REINICIAR} ${servidor} (${estado})`;
/** Nome falado do estado na barra de status e o anúncio da mudança para erro (R-15.6; a confirmar pelo Eduardo). */
export const estadoDaInteligencia = (linguagem: string, estado: string): string => `Inteligência de ${linguagem}: ${estado}`;
export const servidorEmErro = (servidor: string): string => `O servidor de ${servidor} parou com erro`;

// C14 parte B (fatia 13). Da spec: a aba "Problemas", o título, o vazio (R-15.2, R-15.16), "Carregando sugestões..." e "Nenhuma
// sugestão" (R-15.17), "modo restrito" (R-15.6, CA-15.7). O resto é provisório (D-224), a confirmar pelo Eduardo.
export const PROBLEMAS = 'Problemas';
export const PROBLEMAS_DOS_ARQUIVOS_ABERTOS = 'Problemas dos arquivos abertos';
export const NENHUM_PROBLEMA_NOS_ARQUIVOS_ABERTOS = 'Nenhum problema nos arquivos abertos';
/** Nome falado de um item da lista (a confirmar pelo Eduardo). */
export const problemaFalado = (gravidade: string, arquivo: string, linha: number, mensagem: string, origem: string | null): string =>
  `${gravidade} em ${arquivo}, linha ${NUMERO_PT_BR.format(linha)}: ${mensagem}${origem === null ? '' : ` (${origem})`}`;
/** As gravidades na lista (a confirmar pelo Eduardo). */
export const NOMES_DAS_GRAVIDADES = { erro: 'Erro', aviso: 'Aviso', informacao: 'Informação' } as const;
/** Nome falado da contagem clicável: abre a lista (a confirmar pelo Eduardo). */
export const abrirListaDeProblemas = (contagem: string): string => `${contagem}. Abrir a lista Problemas`;
/** R-15.17: o servidor da linguagem ainda inicia (a spec escreve com três pontos; aqui com reticências, como os demais). */
export const CARREGANDO_SUGESTOES = 'Carregando sugestões…';
export const NENHUMA_SUGESTAO = 'Nenhuma sugestão';
/** R-15.6 e CA-15.7: o estado do projeto, à parte, que nunca some (R-03.13). */
export const MODO_RESTRITO = 'Modo restrito';

// C14 parte F (fatia 16), a confiança na pasta. Da spec (R-15.8, R-07.3): a faixa, "Confiar nesta pasta", "Manter restrito",
// o texto do diálogo, "Não confiar" e "Confiável desde <data>". O resto é provisório (D-248), a confirmar pelo Eduardo.
export const CONFIAR_NESTA_PASTA = 'Confiar nesta pasta';
export const MANTER_RESTRITO = 'Manter restrito';
export const NAO_CONFIAR = 'Não confiar';
/** O botão que confirma no diálogo (a confirmar pelo Eduardo). */
export const CONFIAR = 'Confiar';
/** Título do diálogo de confirmar (a confirmar pelo Eduardo). */
export const CONFIAR_NESTA_PASTA_PERGUNTA = 'Confiar nesta pasta?';
export const AVISO_DA_CONFIANCA =
  'Se confiar, o Mimic executa código desta pasta automaticamente ao abrir arquivos, com as suas permissões: esse código pode ler e alterar qualquer arquivo seu e usar a rede';
/** Os itens da faixa, pelo que a pasta tem (R-15.8; a forma de cada nome a confirmar pelo Eduardo). */
export const NOMES_DOS_ITENS_DE_CONFIANCA = { eslint: 'ESLint', tailwind: 'Tailwind', typescript: 'TypeScript do projeto', python: 'ambiente do Python' } as const;
/** "A", "A e B", "A, B e C". */
const emLista = (itens: readonly string[]): string => (itens.length <= 1 ? (itens[0] ?? '') : `${itens.slice(0, -1).join(', ')} e ${itens[itens.length - 1]}`);
/** R-15.8: a faixa não bloqueante do modo restrito. */
export const faixaDoModoRestrito = (itens: readonly string[]): string => `Modo restrito: ${emLista(itens)} desta pasta estão desligados porque executam código do projeto`;
/** R-07.3: a data da confiança, no formato do Mimic ("14/11/2026 15:30"). */
export const confiavelDesde = (data: string): string => `Confiável desde ${data}`;
/** O estado do projeto na barra quando a pasta é confiável, com a ação de revogar (a confirmar pelo Eduardo). */
export const PASTA_CONFIAVEL = 'Pasta confiável';
export const REVOGAR_CONFIANCA = 'Revogar confiança';
/** Nome acessível dos menus da barra (a confirmar pelo Eduardo). */
export const CONFIANCA_NA_PASTA = 'Confiança na pasta';
/** RG-5 e R-15.8: iniciado como administrador, nada é confiável (a confirmar pelo Eduardo). */
export const RESTRITO_COMO_ADMINISTRADOR = 'Iniciado como administrador: todo projeto fica em modo restrito';
/** Projeto indisponível não recebe confiança (a confirmar pelo Eduardo). */
export const CONFIANCA_SO_COM_A_PASTA_DISPONIVEL = 'A pasta precisa estar disponível';

// C14 parte D (fatia 14). Da spec: os itens do menu de contexto (R-15.21), as mensagens de R-15.14, R-15.19 e R-15.20, o
// diálogo de R-15.12 ("Renomear X para Y em N arquivos?", "Entendi que são N arquivos"). O resto é provisório (D-236), a
// confirmar pelo Eduardo.
export const IR_PARA_DEFINICAO = 'Ir para definição';
export const IR_PARA_O_TIPO = 'Ir para o tipo';
export const IR_PARA_A_IMPLEMENTACAO = 'Ir para a implementação';
export const LOCALIZAR_REFERENCIAS = 'Localizar referências';
export const RENOMEAR_SIMBOLO = 'Renomear símbolo';
export const CORRECOES_RAPIDAS = 'Correções rápidas';
export const ORGANIZAR_IMPORTACOES = 'Organizar importações';
export const FORMATAR_DOCUMENTO = 'Formatar documento';
/** Por que um item do menu de contexto está desabilitado (R-15.21). */
export const SEM_INTELIGENCIA_NO_ARQUIVO = 'Sem inteligência para este arquivo';
export const ABA_SOMENTE_LEITURA = 'Aba somente leitura';
export const inteligenciaNaoPronta = (linguagem: string): string => `A inteligência de ${linguagem} não está pronta`;
/** D-273: a ação pedida durante a indexação espera e segue sozinha. */
export const INDEXANDO_O_PROJETO = 'Indexando o projeto… segue sozinho assim que terminar (Esc cancela)';
export const NENHUMA_DEFINICAO = 'Nenhuma definição encontrada';
export const NENHUMA_REFERENCIA = 'Nenhuma referência encontrada';
export const definicaoForaDoProjeto = (caminho: string): string => `A definição fica fora do projeto: ${caminho}`;
export const DEFINICAO_FORA_DO_PROJETO = 'A definição fica fora do projeto';
export const FALHA_AO_ABRIR_BIBLIOTECA = 'Não foi possível abrir o arquivo de biblioteca';
export const referenciasDe = (simbolo: string): string => `Referências de ${simbolo}`;
export const BUSCANDO_REFERENCIAS = 'Buscando referências…';
export const referenciaFalada = (arquivo: string, linha: number, trecho: string): string => `${arquivo}, linha ${NUMERO_PT_BR.format(linha)}: ${trecho}`;
export const ELEMENTO_NAO_RENOMEAVEL = 'Este elemento não pode ser renomeado';
export const NOVO_NOME = 'Novo nome';
export const RENOMEANDO = 'Renomeando…';
export const RENOMEAR = 'Renomear';
export const renomearEmArquivos = (de: string, para: string, n: number): string => `Renomear ${de} para ${para} em ${NUMERO_PT_BR.format(n)} arquivos?`;
export const aplicarEmArquivos = (correcao: string, n: number): string => `Aplicar "${correcao}" em ${NUMERO_PT_BR.format(n)} arquivos?`;
export const APLICAR = 'Aplicar';
export const entendiQueSaoArquivos =(n: number): string => `Entendi que são ${NUMERO_PT_BR.format(n)} arquivos`;
export const arquivosSemAbaSeraoAlterados = (n: number): string =>
  n === 1 ? '1 arquivo sem aba será aberto e alterado.' : `${NUMERO_PT_BR.format(n)} arquivos sem aba serão abertos e alterados.`;
export const MARCA_NODE_MODULES = 'node_modules';
export const renomearGrandeDemais = (n: number): string => `Este renomear alteraria ${NUMERO_PT_BR.format(n)} arquivos: o Mimic não aplica acima de 100. Faça pelo agente ou pelo terminal.`;
export const NENHUMA_CORRECAO = 'Nenhuma correção disponível aqui';
export const NENHUMA_IMPORTACAO_A_ORGANIZAR = 'Nenhuma importação a organizar';
export const USA_PRETTIER = 'Este projeto usa Prettier: formate pelo terminal';
export const semFormatador = (linguagem: string): string => `Não há formatador para ${linguagem}`;
export const INTELIGENCIA_NAO_RESPONDEU = 'A inteligência não respondeu a tempo';
/** R-15.12: por que nada foi alterado (o arquivo e o motivo), e o que o servidor pediu que foi recusado. */
export const MOTIVOS_DO_APLICADOR = {
  'fora-do-projeto': 'fora do projeto',
  'operacao-de-arquivo': 'criar, renomear ou apagar arquivo',
  formato: 'edição inválida',
  conflito: 'em conflito com o disco',
  apagada: 'apagado no disco',
  falha: 'com falha ao salvar',
  'somente-leitura': 'somente leitura',
  'nao-abriu': 'não abriu',
  mudou: 'mudou desde o pedido',
} as const;
export const nadaAlterado = (itens: readonly string[]): string => `Nada foi alterado. ${itens.join('; ')}`;
export const arquivoComMotivo = (arquivo: string, motivo: string): string => (arquivo === '' ? motivo : `${arquivo}: ${motivo}`);
export const resultadoDaGravacao = (gravados: readonly string[], falhas: readonly string[]): string =>
  `Gravados: ${gravados.length === 0 ? 'nenhum' : gravados.join(', ')}. Não gravados: ${falhas.join(', ')}.`;
export const LAMPADA_DE_CORRECOES = 'Correções rápidas desta linha';
/** F-17 (R-17.19, R-17.20): o workspace que a migração para o formato 5 cria com os projetos abertos. */
export const NOME_DO_WORKSPACE_GERAL = 'Geral';
/** F-17 (R-17.19): o aviso único da primeira abertura depois da migração para o formato 5. */
export const AVISO_DA_MIGRACAO_PARA_WORKSPACES = 'Agora o Mimic agrupa projetos em workspaces. Seus projetos estão em Geral; use Abrir pasta… para montar um workspace ou Mover para… em cada projeto';
/** F-17 (R-17.20, D-109): nome de um workspace sem nome visível e sem pasta-raiz de onde tirar um. */
export const NOME_PADRAO_DO_WORKSPACE = 'Workspace';
/** F-17 (R-17.1): a coluna da esquerda (`nav`) e a barra de módulos dentro dela (`toolbar`, D-266). */
export const REGIAO_WORKSPACES = 'Workspaces';
export const REGIAO_MODULOS = 'Módulos';
/** F-17 (R-17.2): o botão que recolhe, num menu, os módulos que não cabem na coluna em janela baixa. */
export const MAIS_MODULOS = 'Mais módulos';
/** F-17 (R-17.1, R-17.6): a ação de abrir uma pasta (o "+" do pé, a tela inicial e o workspace vazio), com Ctrl+O. */
export const ABRIR_PASTA = 'Abrir pasta…';
/** F-17 (R-17.1): o "+" do pé da coluna (nome falado, e o do menu dele, com "Novo workspace…" e "Abrir pasta…"). */
export const ADICIONAR_WORKSPACE_OU_PASTA = 'Adicionar';
/** F-17 (R-17.1): a quantidade de projetos na dica e no nome falado do botão do workspace. */
export const quantidadeDeProjetos = (n: number): string => (n === 1 ? '1 projeto' : `${NUMERO_PT_BR.format(n)} projetos`);
/**
 * F-17 (R-17.1, R-17.17): a linha da dica e o começo do nome falado do botão do workspace: "<nome> · N projetos · Ctrl+N"; com
 * nome repetido entre os workspaces abertos, a pasta-raiz entra depois do nome ("<nome> · <pastaRaiz> · …"). Sem atalho do 10º em diante.
 */
export const dicaDoWorkspace = (nome: string, projetos: number, atalho: string | null, pastaRaiz: string | null = null): string =>
  [nome, pastaRaiz, quantidadeDeProjetos(projetos), atalho].filter((parte): parte is string => parte !== null).join(' · ');
/** F-17 (R-17.17): os indicadores do botão do workspace, com a contagem dos projetos (que não são o ativo) com cada condição. */
const projetosCom = (n: number, condicao: string): string => `${quantidadeDeProjetos(n)} ${condicao}`;
export const indicadorDeExecucao = (n: number): string => projetosCom(n, `com ${TERMINAL_EM_EXECUCAO}`);
export const indicadorDeVerificando = (n: number): string => projetosCom(n, VERIFICANDO);
export const indicadorDeIndisponivel = (n: number): string => projetosCom(n, `com ${PASTA_INDISPONIVEL_NA_BARRA}`);
export const indicadorDeAlerta = (n: number): string => projetosCom(n, `com ${ABA_EM_ALERTA_NO_PROJETO}`);
/**
 * F-17 (R-17.4): o seletor de projetos do topo do explorador (combobox "Projeto") e a lista dele; o "⋯" ao lado ("Ações do
 * projeto <nome>"); o nome falado de cada opção ("geopay-back, terminal em execução"); o campo de filtro acima de 8 projetos.
 */
export const ROTULO_DO_SELETOR_DE_PROJETOS = 'Projeto';
export const LISTA_DE_PROJETOS = 'Projetos';
export const FILTRAR_PROJETOS = 'Filtrar projetos';
export const acoesDoProjeto = (nome: string): string => `Ações do projeto ${nome}`;
export const rotuloDaOpcaoDeProjeto = (nome: string, estados: readonly string[]): string => [nome, ...estados].join(', ');
/** F-17 (R-17.10, R-07.2 alterada): o submenu do menu do projeto com os outros workspaces. */
export const MOVER_PARA = 'Mover para…';
/** D-266 alterada por F-17: o escopo das sessões do Kaiser e das personas ("workspace" deixou de ser "projeto aberto"). */
export const TODOS_OS_PROJETOS = 'Todos os projetos';
export const SO_ESTE_PROJETO = 'Só este projeto';
/** F-17 (R-17.14): o perfil do workspace sumiu do `perfis.conf` ou ficou inválido. */
export const perfilNaoEncontrado = (nome: string): string => `Perfil ${nome} não encontrado`;
/** F-17 (R-17.14): o aviso dos perfis que não puderam ser lidos (aqui, a lista do diálogo que não veio do principal). */
export const perfisNaoLidos = (motivo: string): string => `Os perfis do git não puderam ser lidos: ${motivo}`;
/** D-281, D-285, F-17: as contas do GitHub (Contas e consumo, barra de status e as mensagens do serviço das contas). */
export const TEXTOS_DO_GITHUB = {
  titulo: 'GitHub',
  semGh: 'O Mimic usa as contas do GitHub CLI (gh). Instale o gh para ver e conectar contas do GitHub aqui.',
  nota: 'As contas logadas no gh, pela pasta do gh de cada perfil do git. Cada workspace usa a conta da pasta do perfil dele, sem trocar a conta dos outros.',
  pastaPadrao: 'Pasta padrão do gh',
  perfil: (nome: string): string => `Perfil ${nome}`,
  semContas: 'Nenhuma conta do GitHub nesta pasta ainda.',
  ativa: 'ativa',
  entreDeNovo: 'entre de novo',
  sairDestaConta: 'Sair desta conta',
  manter: 'Manter',
  sair: 'Sair',
  abrindoLogin: 'Abrindo o login do GitHub…',
  colarCodigo: (endereco: string): readonly [string, string] => [`No navegador, em ${endereco}, cole o código `, ' e autorize. A conta aparece aqui sozinha.'],
  cancelar: 'Cancelar',
  conectar: '+ Conectar conta do GitHub',
  semConta: 'GitHub: nenhuma conta conectada',
  contaEmUso: (login: string): string => `Conta do GitHub em uso: ${login}`,
  conectarGithub: 'Conectar GitHub',
  contasDoGithub: 'Contas do GitHub',
  loginVencido: 'Login vencido: entre de novo em Gerenciar contas',
  emUso: 'Em uso',
  gerenciar: 'Gerenciar contas…',
  ghNaoInstalado: 'O GitHub CLI (gh) não está instalado.',
  ghNaoRespondeu: 'O gh não respondeu.',
  loginNaoTerminou: 'O login no GitHub não terminou. Tente de novo.',
} as const;
/** F-17 (R-17.8): a procura de repositórios em andamento, no diálogo "Novo workspace". */
export const procurandoRepositorios = (n: number): string => `Procurando repositórios… ${n === 1 ? '1 pasta' : `${NUMERO_PT_BR.format(n)} pastas`}`;
/** F-17 (R-17.8): a procura passou do teto (2.000 pastas ou 3 segundos) e mostra o que achou. */
export const procuraParouEm = (n: number): string => `A procura parou em ${n === 1 ? '1 pasta' : `${NUMERO_PT_BR.format(n)} pastas`}`;
/** F-17 (R-17.8, CA-17.32): o `projetos.json` da pasta (manifesto do Kaiser) é inválido e foi ignorado; vale a procura. */
export const AVISO_DO_MANIFESTO_INVALIDO = 'O projetos.json desta pasta não é um manifesto válido e foi ignorado; valeu a procura de repositórios';
/** F-17 (R-17.1, R-17.9): "+" → "Novo workspace…" e o título do diálogo. */
export const NOVO_WORKSPACE_NO_MENU = 'Novo workspace…';
export const NOVO_WORKSPACE = 'Novo workspace';
/** F-17 (R-17.9): os campos do diálogo "Novo workspace". */
export const ROTULO_NOME_DO_WORKSPACE = 'Nome';
export const ROTULO_ICONE = 'Ícone';
export const ROTULO_TEMA = 'Tema';
export const ROTULO_PERFIL_DO_GIT = 'Perfil do git';
export const PERFIL_NENHUM = 'Nenhum';
export const apoioDoPerfil = (caminho: string): string => `Nome e e-mail dos commits e conta do gh, lidos de ${caminho}`;
export const nenhumPerfilEm = (caminho: string): string => `Nenhum perfil encontrado em ${caminho}`;
export const NOME_DO_WORKSPACE_OBRIGATORIO = 'Informe um nome para o workspace';
/** R-17.9: "Criar" que o principal recusou, no diálogo (modelo "Não foi possível <ação>: <motivo>"). */
export const falhaAoCriarWorkspace = (motivo: string): string => `Não foi possível criar o workspace: ${motivo}`;
/** F-17 (R-17.9): a lista dos repositórios achados pela procura. */
export const REPOSITORIOS = 'Repositórios';
export const MARCAR_TODOS = 'Marcar todos';
export const DESMARCAR_TODOS = 'Desmarcar todos';
export const MOVER_DE_GERAL = 'Mover de Geral';
/** "Já está no workspace <nome>"; com nome repetido entre os abertos, a pasta-raiz depois dele (como na dica da coluna). */
export const jaEstaNoWorkspace = (nome: string, pastaRaiz: string | null = null): string => `Já está no workspace ${pastaRaiz === null ? nome : `${nome} · ${pastaRaiz}`}`;
/** F-17 (R-17.8): os repositórios de `analise/` que ficaram de fora, e as pastas puladas (manifesto ou recusa de R-01.4). */
export const foraDeAnalise = (n: number): string => (n === 1 ? '1 repositório de analise/ ficou de fora' : `${NUMERO_PT_BR.format(n)} repositórios de analise/ ficaram de fora`);
export const pastasPuladas = (n: number): string => (n === 1 ? '1 pasta pulada' : `${NUMERO_PT_BR.format(n)} pastas puladas`);
export const CRIAR = 'Criar';
/** F-17 (R-17.9): Esc com algo alterado no diálogo "Novo workspace". */
export const DESCARTAR_O_NOVO_WORKSPACE = 'Descartar o novo workspace?';
/** F-17 (R-17.7): a pergunta "Adicionar a" da pasta que vira projeto, com os workspaces abertos e "Novo workspace…". */
export const ADICIONAR_A = 'Adicionar a';
export const ADICIONAR = 'Adicionar';
export const falhaAoAdicionarProjeto = (motivo: string): string => `Não foi possível adicionar o projeto: ${motivo}`;
/** F-17 (R-17.6): a área principal do workspace sem projetos abertos. */
export const workspaceSemProjetos = (nome: string): string => `${nome} sem projetos`;
/** F-17 (R-17.10, R-17.15): o menu do botão do workspace e as configurações dele. */
export const CONFIGURACOES_DO_WORKSPACE = 'Configurações do workspace';
export const FECHAR_WORKSPACE = 'Fechar workspace';
export const ADICIONAR_PASTA = 'Adicionar pasta…';
export const PROJETOS_DO_WORKSPACE = 'Projetos';
export const NENHUM_PROJETO_NO_WORKSPACE = 'Nenhum projeto aberto neste workspace';
export const falhaAoConfigurarWorkspace = (motivo: string): string => `Não foi possível mudar o workspace: ${motivo}`;
export const falhaAoFecharWorkspace = (motivo: string): string => `Não foi possível fechar o workspace: ${motivo}`;
export const falhaAoMoverProjeto = (motivo: string): string => `Não foi possível mover o projeto: ${motivo}`;
/** F-17 (R-17.5): ativar o workspace (clique, Ctrl+N) que o principal recusou, por exemplo a gravação que falhou (CA-17.31). */
export const falhaAoAtivarWorkspace = (motivo: string): string => `Não foi possível ativar o workspace: ${motivo}`;
export const falhaAoFecharProjeto = 'Não foi possível fechar o projeto';
/**
 * F-17 (R-17.15): a confirmação única de fechar o workspace, com as pendências de F-14 de todos os projetos dele. Sem projeto
 * aberto (workspace vazio), só o nome.
 */
export const fecharOWorkspace = (nome: string, projetos: number): string =>
  projetos === 0 ? `Fechar o workspace ${nome}?` : projetos === 1 ? `Fechar o workspace ${nome} e o projeto dele?` : `Fechar o workspace ${nome} e os ${NUMERO_PT_BR.format(projetos)} projetos dele?`;

// F-18 (D-316): os rótulos dos grupos do sino que o principal monta. Os outros textos do sino são da tarefa 7.
export const GRUPO_DO_MIMIC = 'Mimic';
export const GRUPO_OUTROS_REPOSITORIOS = 'Outros repositórios';
export const grupoOutrosRepositorios = (login: string): string => `${GRUPO_OUTROS_REPOSITORIOS} (${login})`;

// F-18 (D-316, tarefa 7): o sino na barra de título.
export const NOTIFICACOES = 'Notificações';
/** A linha da atualização nas Configurações, para onde o aviso de versão nova leva o foco. */
export const ATUALIZACAO = 'Atualização';
export const rotuloDoSino = (n: number): string => `${NOTIFICACOES}, ${n} não lidas`;
/** O selo do sino: até 99, o número; acima, "99+". */
export const seloDoSino = (n: number): string => (n > 99 ? '99+' : String(n));
export const NENHUMA_NOTIFICACAO = 'Nenhuma notificação';
export const BUSCANDO_AVISOS = 'Buscando avisos do GitHub…';
export const MARCAR_COMO_LIDO = 'Marcar como lido';
export const MARCAR_TODOS_COMO_LIDOS = 'Marcar todos como lidos';
export const TERMINAL_FECHADO = 'Terminal fechado';
export const OUTROS_REPOSITORIOS = (login: string): string => grupoOutrosRepositorios(login);
export const GRUPO_MIMIC = GRUPO_DO_MIMIC;
export const linhaDeBase = (data: string, login: string): string => `Avisos anteriores a ${data} de ${login} foram marcados como vistos`;
export const GITHUB_SEM_GH = 'GitHub: gh não encontrado';
export const githubSemLogin = (perfil: string | null): string => (perfil === null ? 'GitHub: sem login na conta padrão' : `GitHub: sem login no perfil ${perfil}`);
export const ENTRAR = 'Entrar';
export const githubSemAcesso = (login: string): string => `GitHub: sem acesso (${login})`;
/** Sem acesso e sem login conhecido da conta: o perfil, ou a conta padrão (como os de sem login). */
export const githubSemAcessoSemLogin = (perfil: string | null): string => (perfil === null ? 'GitHub: sem acesso na conta padrão' : `GitHub: sem acesso no perfil ${perfil}`);
export const GITHUB_LIMITE = 'GitHub: limite de pedidos';
export const githubLimite = (hora: string): string => `${GITHUB_LIMITE}; volta às ${hora}`;
export const novaNotificacao = (rotulo: string): string => `Nova notificação: ${rotulo}`;
export const prNumero = (n: number): string => `PR #${n}`;
/** O rótulo de cada tipo de aviso (o de GitHub agrupado leva o do tipo de maior prioridade, D-316 decisão 8). */
export const ROTULOS_DOS_AVISOS = {
  'pedido-de-review': 'Pedido de review',
  'mudancas-pedidas': 'Mudanças pedidas',
  'verificacao-falhou': 'Verificações com falha',
  resposta: 'Resposta ao seu review',
  aprovacao: 'PR aprovada',
  comentario: 'Review com comentário',
  'verificacao-passou': 'Verificações passaram',
  mesclada: 'PR mesclada',
  fechada: 'PR fechada',
  versao: 'Versão nova do Mimic',
  agente: 'Agente aguardando',
} as const;
/** As contagens do aviso agrupado (singular e plural), só para os tipos que as mostram. */
export const CONTAGENS_DOS_AVISOS = {
  'pedido-de-review': ['pedido de review', 'pedidos de review'],
  'mudancas-pedidas': ['pedido de mudanças', 'pedidos de mudanças'],
  resposta: ['resposta', 'respostas'],
  aprovacao: ['aprovação', 'aprovações'],
  comentario: ['comentário', 'comentários'],
} as const;
