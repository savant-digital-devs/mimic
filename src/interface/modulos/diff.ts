export type TipoDeLinha = 'contexto' | 'adicao' | 'remocao' | 'trecho';

export interface LinhaDeDiff {
  tipo: TipoDeLinha;
  antiga: number | null;
  nova: number | null;
  texto: string;
}

export interface ParDeLinhas {
  chave: string;
  esquerda: LinhaDeDiff | null;
  direita: LinhaDeDiff | null;
}

export interface Contagem {
  adicoes: number;
  remocoes: number;
}

export type LinhaDaArvore = { tipo: 'pasta'; nome: string; nivel: number } | { tipo: 'arquivo'; caminho: string; nome: string; nivel: number };

const CABECALHO_DO_TRECHO = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/;

export function lerDiff(texto: string): LinhaDeDiff[] {
  const linhas: LinhaDeDiff[] = [];
  let antiga = 0;
  let nova = 0;
  for (const bruta of texto.split('\n')) {
    const cabecalho = CABECALHO_DO_TRECHO.exec(bruta);
    if (cabecalho) {
      antiga = Number(cabecalho[1]);
      nova = Number(cabecalho[2]);
      linhas.push({ tipo: 'trecho', antiga: null, nova: null, texto: bruta });
      continue;
    }
    const conteudo = bruta.slice(1);
    if (bruta.startsWith('+')) {
      linhas.push({ tipo: 'adicao', antiga: null, nova: nova++, texto: conteudo });
    } else if (bruta.startsWith('-')) {
      linhas.push({ tipo: 'remocao', antiga: antiga++, nova: null, texto: conteudo });
    } else {
      linhas.push({ tipo: 'contexto', antiga: antiga++, nova: nova++, texto: conteudo });
    }
  }
  return linhas;
}

export function contarLinhas(linhas: readonly LinhaDeDiff[]): Contagem {
  let adicoes = 0;
  let remocoes = 0;
  for (const linha of linhas) {
    if (linha.tipo === 'adicao') adicoes++;
    else if (linha.tipo === 'remocao') remocoes++;
  }
  return { adicoes, remocoes };
}

export function alinharLadoALado(linhas: readonly LinhaDeDiff[]): ParDeLinhas[] {
  const pares: ParDeLinhas[] = [];
  let indice = 0;
  while (indice < linhas.length) {
    const linha = linhas[indice]!;
    if (linha.tipo === 'trecho') {
      pares.push({ chave: `t${indice}`, esquerda: linha, direita: linha });
      indice++;
    } else if (linha.tipo === 'contexto') {
      pares.push({ chave: `c${indice}`, esquerda: linha, direita: linha });
      indice++;
    } else {
      const removidas: LinhaDeDiff[] = [];
      const adicionadas: LinhaDeDiff[] = [];
      const inicio = indice;
      while (indice < linhas.length && linhas[indice]!.tipo === 'remocao') removidas.push(linhas[indice++]!);
      while (indice < linhas.length && linhas[indice]!.tipo === 'adicao') adicionadas.push(linhas[indice++]!);
      const quantidade = Math.max(removidas.length, adicionadas.length);
      for (let i = 0; i < quantidade; i++) {
        pares.push({ chave: `m${inicio}-${i}`, esquerda: removidas[i] ?? null, direita: adicionadas[i] ?? null });
      }
    }
  }
  return pares;
}

export function linhasDaArvore(caminhos: readonly string[]): LinhaDaArvore[] {
  const resultado: LinhaDaArvore[] = [];
  const pastasEmitidas = new Set<string>();
  for (const caminho of [...caminhos].sort((a, b) => a.localeCompare(b, 'pt-BR'))) {
    const partes = caminho.split('/');
    let prefixo = '';
    partes.slice(0, -1).forEach((nome, nivel) => {
      prefixo = prefixo ? `${prefixo}/${nome}` : nome;
      if (pastasEmitidas.has(prefixo)) return;
      pastasEmitidas.add(prefixo);
      resultado.push({ tipo: 'pasta', nome, nivel });
    });
    resultado.push({ tipo: 'arquivo', caminho, nome: partes[partes.length - 1]!, nivel: partes.length - 1 });
  }
  return resultado;
}
