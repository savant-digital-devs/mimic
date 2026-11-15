// Localizar no arquivo (F-04), o lado do CodeMirror: o estado da busca de cada aba (um campo do `EditorState`, então vai e
// volta com a aba), a procura literal linha a linha, os destaques e os comandos que a barra do Mimic chama. A barra em si
// (campo, contador, botões) é `BarraDeLocalizar.tsx`.
//
// A procura é própria, e não o cursor de busca de `@codemirror/search` (D-177): ele normaliza o texto antes de comparar
// (decompõe letra acentuada), e a spec pede busca literal em que acento diferencia (R-04.5). A consulta nunca tem quebra de
// linha (o campo é de uma linha só), então nenhuma ocorrência atravessa linhas.
import { StateEffect, StateField, type EditorState, type Text, type Transaction } from '@codemirror/state';
import { Decoration, EditorView, ViewPlugin, type DecorationSet, type ViewUpdate } from '@codemirror/view';
import { RangeSetBuilder } from '@codemirror/state';

export interface Ocorrencia {
  from: number;
  to: number;
}

/** R-04.3: acima de 999 o contador mostra "999+"; a contagem para em 1000. */
export const TETO_DA_CONTAGEM = 1_000;

export interface EstadoDeLocalizar {
  aberta: boolean;
  consulta: string;
  /** "Diferenciar maiúsculas" (R-04.4): desligado por padrão. */
  sensivel: boolean;
  atual: Ocorrencia | null;
  /** Quantas ocorrências há, até `TETO_DA_CONTAGEM`. */
  total: number;
  /** Posição da ocorrência atual entre as ocorrências, a partir de 1; 0 sem ocorrência atual (ou além do teto). */
  indice: number;
}

const FECHADA: EstadoDeLocalizar = { aberta: false, consulta: '', sensivel: false, atual: null, total: 0, indice: 0 };

/** Posições de `consulta` em `linha`, sem sobreposição. Sem diferenciar maiúsculas, compara as duas em minúsculas. */
export function posicoesNaLinha(linha: string, consulta: string, sensivel: boolean): number[] {
  if (consulta === '') return [];
  const achadas: number[] = [];
  if (sensivel) {
    for (let i = linha.indexOf(consulta); i >= 0; i = linha.indexOf(consulta, i + consulta.length)) achadas.push(i);
    return achadas;
  }
  const alvo = consulta.toLowerCase();
  const minuscula = linha.toLowerCase();
  if (minuscula.length === linha.length) {
    for (let i = minuscula.indexOf(alvo); i >= 0; i = minuscula.indexOf(alvo, i + alvo.length)) achadas.push(i);
    return achadas;
  }
  // Raro: uma letra que muda de tamanho ao virar minúscula desalinha as posições; aí compara trecho a trecho.
  for (let i = 0; i + consulta.length <= linha.length; i++) {
    if (linha.slice(i, i + consulta.length).toLowerCase() !== alvo) continue;
    achadas.push(i);
    i += consulta.length - 1;
  }
  return achadas;
}

/** A primeira ocorrência que começa em `pos` ou depois; não havendo, a primeira do arquivo (dá a volta, R-04.2). */
export function proximaOcorrencia(doc: Text, consulta: string, sensivel: boolean, pos: number): Ocorrencia | null {
  if (consulta === '') return null;
  const partida = doc.lineAt(Math.min(pos, doc.length)).number;
  for (let volta = 0; volta < 2; volta++) {
    const inicio = volta === 0 ? partida : 1;
    const fim = volta === 0 ? doc.lines : partida;
    for (let n = inicio; n <= fim; n++) {
      const linha = doc.line(n);
      for (const i of posicoesNaLinha(linha.text, consulta, sensivel)) {
        const from = linha.from + i;
        if (volta === 0 && from < pos) continue;
        return { from, to: from + consulta.length };
      }
    }
  }
  return null;
}

/** A última ocorrência que termina em `pos` ou antes; não havendo, a última do arquivo (dá a volta). */
export function ocorrenciaAnterior(doc: Text, consulta: string, sensivel: boolean, pos: number): Ocorrencia | null {
  if (consulta === '') return null;
  const partida = doc.lineAt(Math.max(0, Math.min(pos, doc.length))).number;
  for (let volta = 0; volta < 2; volta++) {
    const inicio = volta === 0 ? partida : doc.lines;
    const fim = volta === 0 ? 1 : partida;
    for (let n = inicio; n >= fim; n--) {
      const linha = doc.line(n);
      const posicoes = posicoesNaLinha(linha.text, consulta, sensivel);
      for (let k = posicoes.length - 1; k >= 0; k--) {
        const from = linha.from + posicoes[k]!;
        if (volta === 0 && from + consulta.length > pos) continue;
        return { from, to: from + consulta.length };
      }
    }
  }
  return null;
}

/** Conta as ocorrências (até o teto) e acha a posição da atual entre elas. */
export function contarOcorrencias(doc: Text, consulta: string, sensivel: boolean, atual: Ocorrencia | null): { total: number; indice: number } {
  if (consulta === '') return { total: 0, indice: 0 };
  let total = 0;
  let indice = 0;
  let inicio = 0;
  for (const texto of doc.iterLines()) {
    for (const i of posicoesNaLinha(texto, consulta, sensivel)) {
      total++;
      if (atual !== null && inicio + i === atual.from) indice = total;
      if (total >= TETO_DA_CONTAGEM) return { total, indice };
    }
    inicio += texto.length + 1;
  }
  return { total, indice };
}

/** Abre a barra; `consulta` nula mantém a que a aba já tinha (R-04.1: o texto selecionado, de uma linha só, a preenche). */
const abrir = StateEffect.define<{ consulta: string | null }>();
const fechar = StateEffect.define<null>();
const consultar = StateEffect.define<string>();
const diferenciar = StateEffect.define<boolean>();
const irPara = StateEffect.define<Ocorrencia>();

function comContagem(doc: Text, base: Omit<EstadoDeLocalizar, 'total' | 'indice'>): EstadoDeLocalizar {
  return { ...base, ...contarOcorrencias(doc, base.consulta, base.sensivel, base.atual) };
}

/** O estado da busca da aba. Recontado quando a consulta, a alternância ou o texto mudam; fechada, não custa nada. */
export const campoDeLocalizar = StateField.define<EstadoDeLocalizar>({
  create: () => FECHADA,
  update(valor, tr: Transaction) {
    let { aberta, consulta, sensivel } = valor;
    const { atual } = valor;
    let refazer = false;
    for (const efeito of tr.effects) {
      if (efeito.is(abrir)) {
        aberta = true;
        if (efeito.value.consulta !== null) consulta = efeito.value.consulta;
        refazer = true;
      } else if (efeito.is(fechar)) {
        return { ...valor, aberta: false, atual: null, total: 0, indice: 0 };
      } else if (efeito.is(consultar)) {
        consulta = efeito.value;
        refazer = true;
      } else if (efeito.is(diferenciar)) {
        sensivel = efeito.value;
        refazer = true;
      } else if (efeito.is(irPara)) {
        return comContagem(tr.newDoc, { aberta, consulta, sensivel, atual: efeito.value });
      }
    }
    if (!aberta) return aberta === valor.aberta && consulta === valor.consulta && sensivel === valor.sensivel ? valor : { ...valor, consulta, sensivel };
    if (!refazer && !tr.docChanged) return valor;
    // R-04.5: a ocorrência atual é a seguinte à posição do cursor. Depois de uma edição, a seguinte ao lugar da de antes.
    const partida = refazer || atual === null ? tr.newSelection.main.from : tr.changes.mapPos(atual.from, 1);
    return comContagem(tr.newDoc, { aberta, consulta, sensivel, atual: proximaOcorrencia(tr.newDoc, consulta, sensivel, partida) });
  },
});

const marcaDeOcorrencia = Decoration.mark({ class: 'cm-ocorrencia' });
const marcaDaAtual = Decoration.mark({ class: 'cm-ocorrencia cm-ocorrencia-atual' });

/** R-04.5: a ocorrência atual com fundo cheio e as demais com contorno. Só as linhas visíveis são procuradas. */
const destaques = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;
    constructor(view: EditorView) {
      this.decorations = this.montar(view);
    }
    update(atualizacao: ViewUpdate): void {
      const mudou = atualizacao.startState.field(campoDeLocalizar) !== atualizacao.state.field(campoDeLocalizar);
      if (mudou || atualizacao.docChanged || atualizacao.viewportChanged) this.decorations = this.montar(atualizacao.view);
    }
    montar(view: EditorView): DecorationSet {
      const { aberta, consulta, sensivel, atual } = view.state.field(campoDeLocalizar);
      if (!aberta || consulta === '') return Decoration.none;
      const construtor = new RangeSetBuilder<Decoration>();
      const { doc } = view.state;
      for (const faixa of view.visibleRanges) {
        const ultima = doc.lineAt(faixa.to).number;
        for (let n = doc.lineAt(faixa.from).number; n <= ultima; n++) {
          const linha = doc.line(n);
          for (const i of posicoesNaLinha(linha.text, consulta, sensivel)) {
            const from = linha.from + i;
            construtor.add(from, from + consulta.length, atual !== null && atual.from === from ? marcaDaAtual : marcaDeOcorrencia);
          }
        }
      }
      return construtor.finish();
    }
  },
  { decorations: (plugin) => plugin.decorations },
);

/** O que entra no estado de cada aba de texto. */
export const extensaoDeLocalizar = [campoDeLocalizar, destaques];

export function estadoDeLocalizar(estado: EditorState): EstadoDeLocalizar {
  return estado.field(campoDeLocalizar);
}

/** Leva a ocorrência atual para a vista, sem mexer na seleção (CA-04.2: sem resultado, o cursor não se move). */
function mostrarAtual(view: EditorView): void {
  const { atual } = estadoDeLocalizar(view.state);
  if (atual !== null) view.dispatch({ effects: EditorView.scrollIntoView(atual.from, { y: 'center' }) });
}

/** Ctrl+F (R-04.1): abre a barra com o texto selecionado, se ele é de uma linha só; senão, com a consulta que a aba tinha. */
export function abrirLocalizar(view: EditorView): void {
  const { main } = view.state.selection;
  const selecionado = main.empty ? '' : view.state.sliceDoc(main.from, main.to);
  const consulta = selecionado !== '' && !selecionado.includes('\n') ? selecionado : null;
  view.dispatch({ effects: abrir.of({ consulta }) });
  mostrarAtual(view);
}

export function mudarConsulta(view: EditorView, consulta: string): void {
  view.dispatch({ effects: consultar.of(consulta) });
  mostrarAtual(view);
}

export function diferenciarMaiusculas(view: EditorView, ligado: boolean): void {
  view.dispatch({ effects: diferenciar.of(ligado) });
  mostrarAtual(view);
}

/** Enter e F3 (1) ou Shift+Enter e Shift+F3 (-1), dando a volta (R-04.2): a ocorrência vira a atual e a seleção do editor. */
export function irParaOcorrencia(view: EditorView, sentido: 1 | -1): void {
  const { aberta, consulta, sensivel, atual } = estadoDeLocalizar(view.state);
  if (!aberta || consulta === '') return;
  const { doc, selection } = view.state;
  const destino =
    sentido === 1
      ? proximaOcorrencia(doc, consulta, sensivel, atual?.to ?? selection.main.to)
      : ocorrenciaAnterior(doc, consulta, sensivel, atual?.from ?? selection.main.from);
  if (destino === null) return;
  view.dispatch({
    effects: [irPara.of(destino), EditorView.scrollIntoView(destino.from, { y: 'center' })],
    selection: { anchor: destino.from, head: destino.to },
  });
}

/** Esc (R-04.1): fecha, tira os destaques e deixa o cursor na ocorrência atual; quem chama devolve o foco ao editor. */
export function fecharLocalizar(view: EditorView): void {
  const { atual } = estadoDeLocalizar(view.state);
  view.dispatch({ effects: fechar.of(null), selection: atual === null ? undefined : { anchor: atual.from, head: atual.to } });
}
