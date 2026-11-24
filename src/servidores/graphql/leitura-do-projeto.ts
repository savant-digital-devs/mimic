// A leitura dos documentos GraphQL da pasta do projeto (D-265): o único arquivo do servidor que toca o disco. O processo roda
// sob o modelo de permissões do Node, só com leitura da pasta do projeto e de `linguagem/`, então nada daqui grava. Limites
// contra pasta enorme: profundidade, número de arquivos, tamanho de cada um e total.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { DocumentoDeTexto } from './documentos';

const EXTENSOES = new Set(['.graphql', '.gql', '.graphqls']);
const PASTAS_IGNORADAS = new Set(['node_modules', '.git', 'dist', 'build', 'out', 'saida', 'coverage', '.next', '.nuxt', '.turbo', '.cache']);
const MAXIMO_DE_PROFUNDIDADE = 10;
const MAXIMO_DE_ARQUIVOS = 300;
const MAXIMO_POR_ARQUIVO = 1_048_576;
const MAXIMO_TOTAL = 16 * 1_048_576;

export function lerDocumentosDoProjeto(raiz: string): DocumentoDeTexto[] {
  const documentos: DocumentoDeTexto[] = [];
  let total = 0;
  const visitar = (pasta: string, profundidade: number): void => {
    if (profundidade > MAXIMO_DE_PROFUNDIDADE) return;
    let entradas;
    try {
      entradas = readdirSync(pasta, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entrada of entradas) {
      if (documentos.length >= MAXIMO_DE_ARQUIVOS) return;
      const caminho = join(pasta, entrada.name);
      if (entrada.isDirectory()) {
        if (!PASTAS_IGNORADAS.has(entrada.name)) visitar(caminho, profundidade + 1);
        continue;
      }
      const ponto = entrada.name.lastIndexOf('.');
      if (!entrada.isFile() || ponto < 0 || !EXTENSOES.has(entrada.name.slice(ponto).toLowerCase())) continue;
      try {
        const tamanho = statSync(caminho).size;
        if (tamanho > MAXIMO_POR_ARQUIVO || total + tamanho > MAXIMO_TOTAL) continue;
        total += tamanho;
        documentos.push({ endereco: pathToFileURL(caminho).href, texto: readFileSync(caminho, 'utf8') });
      } catch {
        continue;
      }
    }
  };
  visitar(raiz, 0);
  return documentos;
}
