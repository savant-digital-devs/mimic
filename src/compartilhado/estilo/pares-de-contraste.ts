/**
 * Tabela única de pares de contraste (CA-06.4 e CA-06.14). `frente` e `fundo` são referências que `resolverCor` entende:
 * `#rrggbb`, `--pc` ou um token de tokens.ts. Com `porCorDeProjeto`, o par é conferido para cada uma das 8 cores da paleta e
 * para o destaque neutro. `origem` começa pelo critério que confere a linha; as superfícies tingidas trazem "R-06.1: <nome>".
 * Mínimos: texto 4,5:1; ícones, indicadores, bordas, alças e anel de foco 3:1 (R-06.2, R-06.16).
 */

export interface Par {
  nome: string;
  frente: string;
  fundo: string;
  minimo: 3 | 4.5;
  porCorDeProjeto: boolean;
  origem: string;
}

const tingido = (nome: string, frente: string, fundo: string, minimo: 3 | 4.5, origem: string): Par => ({ nome, frente, fundo, minimo, porCorDeProjeto: true, origem });
const fixo = (nome: string, frente: string, fundo: string, minimo: 3 | 4.5, origem: string): Par => ({ nome, frente, fundo, minimo, porCorDeProjeto: false, origem });

const ca4 = (detalhe: string): string => `CA-06.4 · ${detalhe}`;
const ca14 = (detalhe: string): string => `CA-06.14 · ${detalhe}`;

const SINTAXE = ['--sintaxe-palavra', '--sintaxe-texto', '--sintaxe-comentario', '--sintaxe-numero', '--sintaxe-tipo'];
const TERMINAL = ['preto', 'vermelho', 'verde', 'amarelo', 'azul', 'magenta', 'ciano', 'branco'].flatMap((cor) => [
  `--terminal-ansi-${cor}`,
  `--terminal-ansi-${cor}-brilhante`,
]);

export const PARES: Par[] = [
  // Superfícies tingidas pela cor do projeto (R-06.1).
  tingido('barra de título: texto', '--texto', '--titulo-fundo', 4.5, ca4('R-06.1: barra de título')),
  tingido('barra de título: projeto e arquivo (esmaecido)', '--esmaecido', '--titulo-fundo', 4.5, ca4('R-06.1: barra de título')),
  tingido('barra de título: controles de janela (ícone)', '--esmaecido', '--titulo-fundo', 3, ca4('R-06.1: barra de título')),
  tingido('aba ativa do editor: texto', '--texto', '--aba-ativa-fundo', 4.5, ca4('R-06.1: aba ativa do editor')),
  tingido('aba ativa do editor: sublinhado', '--pc', '--painel', 3, ca4('R-06.1: aba ativa do editor')),
  tingido('aba ativa do editor: fechar', '--fraco', '--aba-ativa-fundo', 3, ca4('R-06.1: aba ativa do editor')),
  tingido('aba ativa do terminal: texto', '--texto', '--aba-ativa-fundo', 4.5, ca4('R-06.1: aba ativa do terminal')),
  tingido('aba ativa do terminal: sublinhado', '--pc', '--painel', 3, ca4('R-06.1: aba ativa do terminal')),
  tingido('seleção da árvore: texto', '--texto', '--arvore-selecao-fundo', 4.5, ca4('R-06.1: seleção da árvore')),
  tingido('seleção da árvore: detalhe (esmaecido, R-06.16)', '--esmaecido', '--arvore-selecao-fundo', 4.5, ca4('R-06.1: seleção da árvore')),
  tingido('seleção da árvore: barra lateral', '--pc', '--arvore-selecao-fundo', 3, ca4('R-06.1: seleção da árvore')),
  tingido('cursor do editor sobre o fundo', '--pc', '--fundo', 3, ca4('R-06.1: cursor do editor')),
  tingido('cursor do editor sobre a linha atual', '--pc', '--linha-atual', 3, ca4('R-06.1: cursor do editor')),
  tingido('cursor do editor sobre a seleção de texto', '--pc', '--selecao-texto', 3, ca4('R-06.1: cursor do editor')),
  tingido('botão primário: texto', '--sobre-cor', '--pc', 4.5, ca4('R-06.1: botão primário')),
  tingido('botão primário: contorno sobre o fundo', '--pc', '--fundo', 3, ca4('R-06.1: botão primário')),
  tingido('botão primário: contorno sobre o painel', '--pc', '--painel', 3, ca4('R-06.1: botão primário')),
  tingido('botão primário: contorno sobre o diálogo', '--pc', '--dialogo', 3, ca4('R-06.1: botão primário')),
  tingido('segmento escolhido: texto', '--sobre-cor', '--pc', 4.5, ca4('R-06.1: segmento escolhido do seletor')),
  tingido('segmento escolhido: contorno sobre o seletor', '--pc', '--fundo', 3, ca4('R-06.1: segmento escolhido do seletor')),
  tingido('chip de contexto: texto', '--texto', '--titulo-fundo', 4.5, ca4('R-06.1: chip de contexto')),
  tingido('chip de contexto: ponto', '--pc', '--titulo-fundo', 3, ca4('R-06.1: chip de contexto')),
  tingido('link do preview', '--pc', '--fundo', 4.5, ca4('R-06.1: link do preview')),
  tingido('opção escolhida (configurações): marca', '--pc', '--fundo', 3, ca4('opção de cor e interruptor')),
  tingido('interruptor ligado sobre o fundo', '--pc', '--fundo', 3, ca4('opção de cor e interruptor')),
  tingido('item escolhido de lista: texto', '--texto', '--item-escolhido-fundo', 4.5, ca4('item escolhido (paleta de comandos, sugestões)')),
  tingido('item escolhido de lista: detalhe (esmaecido, R-06.16)', '--esmaecido', '--item-escolhido-fundo', 4.5, ca4('item escolhido (paleta de comandos, sugestões)')),

  // Indicadores (R-06.2): forma própria, 3:1 sobre onde aparecem.
  fixo('não salvo: ponto na barra de abas', '--texto', '--painel', 3, ca4('indicador: não salvo')),
  tingido('não salvo: ponto na aba ativa', '--texto', '--aba-ativa-fundo', 3, ca4('indicador: não salvo')),
  fixo('não salvo: ponto no seletor', '--texto', '--fundo', 3, ca4('indicador: não salvo')),
  tingido('não salvo: ponto no segmento escolhido', '--sobre-cor', '--pc', 3, ca4('indicador: não salvo')),
  fixo('em execução: triângulo na barra de abas', '--ok', '--painel', 3, ca4('indicador: em execução')),
  fixo('em execução: triângulo no seletor', '--ok', '--fundo', 3, ca4('indicador: em execução')),
  tingido('em execução: triângulo no segmento escolhido', '--sobre-cor', '--pc', 3, ca4('indicador: em execução')),
  fixo('alerta: exclamação na barra de projetos', '--aviso', '--painel', 3, ca4('indicador: alerta')),
  fixo('alerta: exclamação no seletor', '--aviso', '--fundo', 3, ca4('indicador: alerta')),
  // No segmento escolhido a exclamação se inverte, como o triângulo: círculo escuro com o sinal na cor do projeto.
  tingido('alerta: exclamação no segmento escolhido', '--sobre-cor', '--pc', 3, ca4('indicador: alerta')),
  tingido('alerta: sinal dentro da exclamação no segmento escolhido', '--pc', '--sobre-cor', 4.5, ca4('indicador: alerta')),
  fixo('alerta: sinal dentro da exclamação', '--marca-texto', '--aviso', 4.5, ca4('indicador: alerta')),
  fixo('erro: marca no item de problema', '--erro', '--fundo', 3, ca4('indicador: alerta')),
  fixo('erro: sinal dentro da marca', '--marca-texto', '--erro', 4.5, ca4('indicador: alerta')),

  // Barra de projetos: o ícone de cada projeto usa a própria cor como --pc (data-cor no elemento).
  tingido('projeto ativo: sigla', '--sobre-cor', '--pc', 4.5, ca4('projeto ativo')),
  tingido('projeto ativo: anel', '--pc', '--painel', 3, ca4('projeto ativo')),
  tingido('projeto inativo: sigla', '--texto', '--projeto-inativo-fundo', 4.5, ca4('projeto inativo')),
  // Indisponível: a sigla continua em --texto (R-06.2: sem texto apagado); o sinal é o traço diagonal e a dica.
  tingido('projeto indisponível: sigla', '--texto', '--projeto-inativo-fundo', 4.5, ca4('projeto indisponível')),
  tingido('projeto indisponível: traço diagonal', '--esmaecido', '--projeto-inativo-fundo', 3, ca4('projeto indisponível')),

  // Texto de interface sobre superfícies fixas.
  fixo('texto sobre o fundo', '--texto', '--fundo', 4.5, ca4('texto de interface')),
  fixo('texto sobre o painel', '--texto', '--painel', 4.5, ca4('texto de interface')),
  fixo('texto sobre o elevado (botão)', '--texto', '--elevado', 4.5, ca4('texto de interface')),
  fixo('texto sobre o diálogo', '--texto', '--dialogo', 4.5, ca4('texto de interface')),
  fixo('texto sobre o campo', '--texto', '--campo', 4.5, ca4('texto de interface')),
  fixo('texto sobre a faixa de aviso', '--texto', '--faixa-aviso', 4.5, ca4('texto de interface')),
  fixo('texto sobre a faixa de revisão', '--texto', '--faixa-revisao', 4.5, ca4('texto de interface')),
  fixo('esmaecido sobre o fundo', '--esmaecido', '--fundo', 4.5, ca4('texto de interface')),
  fixo('esmaecido sobre o painel', '--esmaecido', '--painel', 4.5, ca4('texto de interface')),
  fixo('esmaecido sobre o elevado', '--esmaecido', '--elevado', 4.5, ca4('texto de interface')),
  fixo('esmaecido sobre o diálogo', '--esmaecido', '--dialogo', 4.5, ca4('texto de interface')),
  fixo('esmaecido sobre item sob o mouse', '--esmaecido', '--sobre', 4.5, ca4('texto de interface')),
  fixo('pílula aprovada', '--ok', '--pilula-ok', 4.5, ca4('texto de interface')),
  fixo('pílula pendente', '--aviso', '--pilula-aviso', 4.5, ca4('texto de interface')),

  // Cores fixas do código e do terminal: 4,5:1 sobre o fundo (CA-06.4).
  fixo('código: texto', '--texto', '--fundo', 4.5, ca4('código')),
  fixo('número de linha', '--fraco', '--fundo', 4.5, ca4('código: número de linha')),
  ...SINTAXE.map((cor) => fixo(`realce ${cor.replace('--sintaxe-', '')} sobre o fundo`, cor, '--fundo', 4.5, ca4('código: realce'))),
  ...SINTAXE.map((cor) => fixo(`realce ${cor.replace('--sintaxe-', '')} sobre a linha atual`, cor, '--linha-atual', 4.5, ca4('código: realce'))),
  fixo('código: texto sobre a seleção', '--texto', '--selecao-texto', 4.5, ca4('código')),
  fixo('terminal: texto', '--texto', '--fundo', 4.5, ca4('terminal')),
  ...TERMINAL.map((cor) => fixo(`terminal ${cor.replace('--terminal-ansi-', '')}`, cor, '--fundo', 4.5, ca4('terminal: 16 cores'))),

  // CA-06.14: anel de foco duplo, bordas, alças, chip, tom fraco e sublinhados (R-06.16, D-087).
  tingido('foco: anel escuro sobre a cor do projeto', '--foco-interno', '--pc', 3, ca14('anel de foco')),
  fixo('foco: anel claro sobre o anel escuro', '--foco', '--foco-interno', 3, ca14('anel de foco')),
  fixo('foco: anel claro sobre o fundo', '--foco', '--fundo', 3, ca14('anel de foco')),
  fixo('foco: anel claro sobre o painel', '--foco', '--painel', 3, ca14('anel de foco')),
  fixo('foco: anel claro sobre o elevado', '--foco', '--elevado', 3, ca14('anel de foco')),
  fixo('foco: anel claro sobre o diálogo', '--foco', '--dialogo', 3, ca14('anel de foco')),
  fixo('foco: anel claro sobre o campo', '--foco', '--campo', 3, ca14('anel de foco')),
  fixo('foco: anel claro sobre a linha atual', '--foco', '--linha-atual', 3, ca14('anel de foco')),
  tingido('foco: anel claro sobre a barra de título', '--foco', '--titulo-fundo', 3, ca14('anel de foco')),
  tingido('foco: anel claro sobre a aba ativa', '--foco', '--aba-ativa-fundo', 3, ca14('anel de foco')),
  tingido('foco: anel claro sobre a seleção da árvore', '--foco', '--arvore-selecao-fundo', 3, ca14('anel de foco')),
  fixo('borda de campo', '--borda-controle', '--campo', 3, ca14('bordas de campo e de controle')),
  fixo('borda de controle sobre o elevado (botão)', '--borda-controle', '--elevado', 3, ca14('bordas de campo e de controle')),
  fixo('borda de controle sobre o fundo', '--borda-controle', '--fundo', 3, ca14('bordas de campo e de controle')),
  fixo('borda de controle sobre o painel', '--borda-controle', '--painel', 3, ca14('bordas de campo e de controle')),
  fixo('borda de controle sobre o diálogo', '--borda-controle', '--dialogo', 3, ca14('bordas de campo e de controle')),
  tingido('borda do seletor sobre a barra de título', '--borda-controle', '--titulo-fundo', 3, ca14('borda do seletor')),
  fixo('alça da divisória sobre o fundo', '--alca', '--fundo', 3, ca14('alças')),
  fixo('alça da divisória sobre o painel', '--alca', '--painel', 3, ca14('alças')),
  tingido('borda do chip', '--chip-borda', '--titulo-fundo', 3, ca14('borda do chip')),
  fixo('tom fraco sobre o fundo', '--fraco', '--fundo', 4.5, ca14('tom fraco')),
  fixo('tom fraco sobre a linha atual', '--fraco', '--linha-atual', 4.5, ca14('tom fraco')),
  fixo('tom fraco sobre o diálogo', '--fraco', '--dialogo', 4.5, ca14('tom fraco')),
  fixo('tom fraco sobre o painel', '--fraco', '--painel', 4.5, ca14('tom fraco')),
  ...['--erro', '--aviso'].flatMap((cor) =>
    ['--fundo', '--linha-atual', '--selecao-texto'].map((fundo) =>
      fixo(`sublinhado de ${cor === '--erro' ? 'erro' : 'aviso'} sobre ${fundo.slice(2)}`, cor, fundo, 3, ca14('sublinhados')),
    ),
  ),
];
