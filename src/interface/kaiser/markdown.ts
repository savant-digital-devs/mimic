// D-264: o Markdown simples das respostas do Kaiser, lido para virar elementos React (nunca HTML: nada da resposta vira
// marcação). Cobre o que o Kaiser usa: parágrafos, títulos, listas, blocos de código (inclusive o ainda aberto enquanto a
// resposta chega), `código`, **negrito** e *itálico*.

export type Trecho = { tipo: 'texto'; texto: string } | { tipo: 'codigo'; texto: string } | { tipo: 'forte'; texto: string } | { tipo: 'enfase'; texto: string };

export type BlocoDeMarkdown =
  | { tipo: 'paragrafo'; linhas: Trecho[][] }
  | { tipo: 'titulo'; nivel: 1 | 2 | 3; trechos: Trecho[] }
  | { tipo: 'lista'; ordenada: boolean; itens: Trecho[][] }
  | { tipo: 'codigo'; linguagem: string; texto: string; aberto: boolean };

/** Os trechos de uma linha: `código` primeiro (o que está dentro não é lido), depois **negrito** e *itálico*. */
export function trechos(linha: string): Trecho[] {
  const saida: Trecho[] = [];
  const partes = linha.split(/(`[^`]+`)/);
  for (const parte of partes) {
    if (parte === '') continue;
    if (parte.length > 2 && parte.startsWith('`') && parte.endsWith('`')) {
      saida.push({ tipo: 'codigo', texto: parte.slice(1, -1) });
      continue;
    }
    for (const pedaco of parte.split(/(\*\*[^*]+\*\*|\*[^*\s][^*]*\*)/)) {
      if (pedaco === '') continue;
      if (pedaco.length > 4 && pedaco.startsWith('**') && pedaco.endsWith('**')) saida.push({ tipo: 'forte', texto: pedaco.slice(2, -2) });
      else if (pedaco.length > 2 && pedaco.startsWith('*') && pedaco.endsWith('*')) saida.push({ tipo: 'enfase', texto: pedaco.slice(1, -1) });
      else saida.push({ tipo: 'texto', texto: pedaco });
    }
  }
  return saida;
}

const ITEM = /^\s*(?:[-*+]|(\d+)[.)])\s+(.*)$/;
const TITULO = /^(#{1,3})\s+(.*)$/;
const CERCA = /^\s*```\s*([\w+#.-]*)\s*$/;

export function lerMarkdown(texto: string): BlocoDeMarkdown[] {
  const blocos: BlocoDeMarkdown[] = [];
  const linhas = texto.replace(/\r\n/g, '\n').split('\n');
  let paragrafo: Trecho[][] = [];
  let lista: { ordenada: boolean; itens: Trecho[][] } | null = null;
  const fecharParagrafo = () => {
    if (paragrafo.length > 0) blocos.push({ tipo: 'paragrafo', linhas: paragrafo });
    paragrafo = [];
  };
  const fecharLista = () => {
    if (lista) blocos.push({ tipo: 'lista', ...lista });
    lista = null;
  };

  for (let i = 0; i < linhas.length; i++) {
    const linha = linhas[i]!;
    const cerca = CERCA.exec(linha);
    if (cerca) {
      fecharParagrafo();
      fecharLista();
      const corpo: string[] = [];
      let j = i + 1;
      while (j < linhas.length && !/^\s*```\s*$/.test(linhas[j]!)) corpo.push(linhas[j++]!);
      blocos.push({ tipo: 'codigo', linguagem: cerca[1] ?? '', texto: corpo.join('\n'), aberto: j >= linhas.length });
      i = j;
      continue;
    }
    if (linha.trim() === '') {
      fecharParagrafo();
      fecharLista();
      continue;
    }
    const titulo = TITULO.exec(linha);
    if (titulo) {
      fecharParagrafo();
      fecharLista();
      blocos.push({ tipo: 'titulo', nivel: titulo[1]!.length as 1 | 2 | 3, trechos: trechos(titulo[2]!) });
      continue;
    }
    const item = ITEM.exec(linha);
    if (item) {
      fecharParagrafo();
      const ordenada = item[1] !== undefined;
      if (lista && (lista as { ordenada: boolean }).ordenada !== ordenada) fecharLista();
      lista ??= { ordenada, itens: [] };
      lista.itens.push(trechos(item[2]!));
      continue;
    }
    fecharLista();
    paragrafo.push(trechos(linha));
  }
  fecharParagrafo();
  fecharLista();
  return blocos;
}
