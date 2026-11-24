// D-264: lê a saída do `claude -p --output-format stream-json --include-partial-messages`, uma linha JSON por vez, e devolve
// só o que a conversa mostra: pedaços de texto (dos deltas, para a resposta aparecer enquanto é escrita), as ferramentas
// usadas (nome e um resumo curto, com caminho relativo ao projeto), o id da sessão (para continuar a conversa) e o fim.
// Linha que não é JSON, ou tipo que não se conhece, é ignorada: a saída é de um programa de fora.
import { LIMITE_DO_NOME_DA_FERRAMENTA, LIMITE_DO_PEDACO, LIMITE_DO_RESUMO } from '../../compartilhado/kaiser/contrato';

export type Leitura =
  | { tipo: 'sessao'; id: string }
  | { tipo: 'texto'; texto: string }
  | { tipo: 'ferramenta'; nome: string; resumo: string }
  | { tipo: 'resultado'; erro: boolean; texto: string; duracaoMs: number };

type Objeto = Record<string, unknown>;

function objeto(valor: unknown): Objeto | null {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor) ? (valor as Objeto) : null;
}

function texto(valor: unknown): string | null {
  return typeof valor === 'string' ? valor : null;
}

function cortar(valor: string, limite: number): string {
  return valor.length > limite ? `${valor.slice(0, limite - 1)}…` : valor;
}

/** O caminho como a conversa mostra: relativo ao projeto quando está dentro dele, com barra normal. */
export function caminhoNaConversa(caminho: string, raiz: string): string {
  const normal = caminho.replace(/\\/g, '/');
  const base = raiz.replace(/\\/g, '/').replace(/\/+$/, '');
  if (base !== '' && normal.toLowerCase().startsWith(`${base.toLowerCase()}/`)) return normal.slice(base.length + 1);
  return normal;
}

/** O resumo de uma chamada de ferramenta: o alvo dela (arquivo, comando, padrão de busca ou endereço). */
export function resumoDaFerramenta(entrada: unknown, raiz: string): string {
  const e = objeto(entrada);
  if (!e) return '';
  const caminho = texto(e.file_path) ?? texto(e.notebook_path) ?? texto(e.path);
  const comando = texto(e.command);
  const padrao = texto(e.pattern);
  const outro = texto(e.url) ?? texto(e.query) ?? texto(e.description) ?? texto(e.prompt);
  let resumo = '';
  if (comando) resumo = comando;
  else if (padrao) resumo = caminho ? `${padrao} em ${caminhoNaConversa(caminho, raiz)}` : padrao;
  else if (caminho) resumo = caminhoNaConversa(caminho, raiz);
  else if (outro) resumo = outro;
  return cortar(resumo.replace(/\s+/g, ' ').trim(), LIMITE_DO_RESUMO);
}

/** O que uma linha da saída diz, na ordem em que aparece. */
export function interpretarLinha(linha: string, raiz: string): Leitura[] {
  let dados: unknown;
  try {
    dados = JSON.parse(linha);
  } catch {
    return [];
  }
  const d = objeto(dados);
  if (!d) return [];
  const leituras: Leitura[] = [];
  const sessao = texto(d.session_id);
  if (d.type === 'system' && d.subtype === 'init' && sessao) leituras.push({ tipo: 'sessao', id: sessao });

  if (d.type === 'stream_event') {
    const evento = objeto(d.event);
    const delta = objeto(evento?.delta);
    const pedaco = texto(delta?.text);
    if (evento?.type === 'content_block_delta' && delta?.type === 'text_delta' && pedaco) leituras.push({ tipo: 'texto', texto: cortar(pedaco, LIMITE_DO_PEDACO) });
  }

  if (d.type === 'assistant') {
    const conteudo = objeto(d.message)?.content;
    if (Array.isArray(conteudo)) {
      for (const bloco of conteudo) {
        const b = objeto(bloco);
        const nome = texto(b?.name);
        if (b?.type === 'tool_use' && nome) leituras.push({ tipo: 'ferramenta', nome: cortar(nome, LIMITE_DO_NOME_DA_FERRAMENTA), resumo: resumoDaFerramenta(b.input, raiz) });
      }
    }
  }

  if (d.type === 'result') {
    const duracao = typeof d.duration_ms === 'number' && Number.isFinite(d.duration_ms) ? Math.max(0, Math.round(d.duration_ms)) : 0;
    leituras.push({ tipo: 'resultado', erro: d.is_error === true || d.subtype !== 'success', texto: texto(d.result) ?? '', duracaoMs: duracao });
  }
  return leituras;
}

/** Junta os pedaços que chegam do processo e entrega linhas inteiras (a última, incompleta, espera o próximo pedaço). */
export function criarLeitorDeLinhas(aoLer: (linha: string) => void): { escrever(pedaco: string): void; terminar(): void } {
  let resto = '';
  return {
    escrever(pedaco) {
      resto += pedaco;
      let fim = resto.indexOf('\n');
      while (fim >= 0) {
        const linha = resto.slice(0, fim).trim();
        resto = resto.slice(fim + 1);
        if (linha !== '') aoLer(linha);
        fim = resto.indexOf('\n');
      }
    },
    terminar() {
      const linha = resto.trim();
      resto = '';
      if (linha !== '') aoLer(linha);
    },
  };
}
