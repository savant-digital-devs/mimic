// D-270: o Kaiser olhando o código que está aberto. Ctrl+Shift+A pede a ele sugestões para o arquivo da aba (desempenho,
// tipagem, clareza); elas aparecem nas próprias linhas, como um "💡" no fim da linha, e um clique manda o Kaiser aplicar
// na conversa à direita. Roda só quando a pessoa pede (cada análise é uma pergunta ao Claude Code dela, com o limite dela),
// numa conversa própria que não entra na lista de sessões. O Kaiser devolve só JSON e não edita nada nesta etapa.
import { Prec, RangeSet, StateEffect, StateField, type EditorState, type Range } from '@codemirror/state';
import { Decoration, EditorView, WidgetType, type DecorationSet } from '@codemirror/view';
import type { EventoDoKaiser } from '../../compartilhado/kaiser/contrato';
import { mandarAoKaiser } from './conversas';

export const TIPOS_DE_SUGESTAO = ['desempenho', 'tipagem', 'clareza', 'bug', 'seguranca'] as const;
export type TipoDeSugestao = (typeof TIPOS_DE_SUGESTAO)[number];

export interface SugestaoDoKaiser {
  linha: number;
  tipo: TipoDeSugestao;
  sugestao: string;
}

export const MAXIMO_DE_SUGESTOES = 8;
const LIMITE_DO_TEXTO = 300;

/** O pedido de análise que o Kaiser recebe (com o arquivo citado por @, como nas outras perguntas). */
export function pedidoDeAnalise(relativo: string): string {
  return [
    `Analise @${relativo.replace(/\\/g, '/')} e aponte até ${MAXIMO_DE_SUGESTOES} melhorias concretas: desempenho, tipagem, clareza, bugs e segurança.`,
    'NÃO edite nenhum arquivo. Responda SOMENTE com um array JSON, sem texto antes ou depois, no formato',
    '[{"linha": 12, "tipo": "desempenho", "sugestao": "Troque o find dentro do map por um Map indexado: O(n²) vira O(n)."}].',
    `"tipo" é um de: ${TIPOS_DE_SUGESTAO.join(', ')}. "sugestao" em português do Brasil, até 200 caracteres. Sem melhorias reais, responda [].`,
  ].join(' ');
}

/** As sugestões da resposta: o primeiro array JSON do texto, só com itens válidos e linhas que existem no arquivo. */
export function lerSugestoes(texto: string, totalDeLinhas: number): SugestaoDoKaiser[] | null {
  const inicio = texto.indexOf('[');
  const fim = texto.lastIndexOf(']');
  if (inicio < 0 || fim < inicio) return null;
  let dados: unknown;
  try {
    dados = JSON.parse(texto.slice(inicio, fim + 1));
  } catch {
    return null;
  }
  if (!Array.isArray(dados)) return null;
  const sugestoes: SugestaoDoKaiser[] = [];
  for (const item of dados) {
    if (typeof item !== 'object' || item === null) continue;
    const { linha, tipo, sugestao } = item as Record<string, unknown>;
    if (typeof linha !== 'number' || !Number.isInteger(linha) || linha < 1 || linha > totalDeLinhas) continue;
    if (typeof sugestao !== 'string' || sugestao.trim() === '') continue;
    const tipoValido = (TIPOS_DE_SUGESTAO as readonly unknown[]).includes(tipo) ? (tipo as TipoDeSugestao) : 'clareza';
    sugestoes.push({ linha, tipo: tipoValido, sugestao: sugestao.trim().slice(0, LIMITE_DO_TEXTO) });
    if (sugestoes.length >= MAXIMO_DE_SUGESTOES) break;
  }
  return sugestoes.sort((a, b) => a.linha - b.linha);
}

type EstadoDaAnalise = { tipo: 'nada' } | { tipo: 'analisando' } | { tipo: 'pronta'; projetoId: string; relativo: string; sugestoes: SugestaoDoKaiser[] };

export const mudarAnalise = StateEffect.define<EstadoDaAnalise>();

const ROTULO_DO_TIPO: Record<TipoDeSugestao, string> = { desempenho: 'Desempenho', tipagem: 'Tipagem', clareza: 'Clareza', bug: 'Possível bug', seguranca: 'Segurança' };

class Lampada extends WidgetType {
  constructor(
    private readonly sugestao: SugestaoDoKaiser,
    private readonly projetoId: string,
    private readonly relativo: string,
  ) {
    super();
  }
  override eq(outra: Lampada) {
    return outra.sugestao === this.sugestao;
  }
  toDOM() {
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'cm-sugestao-kaiser';
    botao.dataset.tipo = this.sugestao.tipo;
    botao.title = `${ROTULO_DO_TIPO[this.sugestao.tipo]}: ${this.sugestao.sugestao}\nClique para o Kaiser aplicar.`;
    const rotulo = document.createElement('span');
    rotulo.className = 'cm-sugestao-kaiser__tipo';
    rotulo.textContent = `💡 ${ROTULO_DO_TIPO[this.sugestao.tipo]}`;
    const texto = document.createElement('span');
    texto.className = 'cm-sugestao-kaiser__texto';
    texto.textContent = this.sugestao.sugestao;
    botao.append(rotulo, texto);
    botao.addEventListener('mousedown', (e) => e.preventDefault());
    botao.addEventListener('click', () => {
      const { linha, sugestao } = this.sugestao;
      mandarAoKaiser(this.projetoId, `Aplique esta sugestão da linha ${linha}, mostrando antes o que vai mudar: ${sugestao}`, { relativo: this.relativo, selecao: { inicio: linha, fim: linha } });
    });
    return botao;
  }
  override ignoreEvent() {
    return true;
  }
}

class Analisando extends WidgetType {
  toDOM() {
    const aviso = document.createElement('span');
    aviso.className = 'cm-sugestao-kaiser cm-sugestao-kaiser--analisando';
    aviso.textContent = 'O Kaiser está analisando este arquivo…';
    return aviso;
  }
}

function decoracoes(estado: EditorState, analise: EstadoDaAnalise): DecorationSet {
  if (analise.tipo === 'nada') return RangeSet.empty;
  if (analise.tipo === 'analisando') return RangeSet.of([Decoration.widget({ widget: new Analisando(), side: 1 }).range(estado.doc.line(1).to)]);
  const faixas: Range<Decoration>[] = [];
  for (const s of analise.sugestoes) {
    if (s.linha > estado.doc.lines) continue;
    const linha = estado.doc.line(s.linha);
    faixas.push(Decoration.line({ class: 'cm-linha-com-sugestao' }).range(linha.from));
    faixas.push(Decoration.widget({ widget: new Lampada(s, analise.projetoId, analise.relativo), side: 1 }).range(linha.to));
  }
  return RangeSet.of(faixas, true);
}

/** O evento da janela que pede a análise (o editor pega Ctrl+Shift+A antes do registro global de atalhos). */
export const EVENTO_DE_ANALISE = 'mimic-kaiser-analisar';

/** A extensão da aba: guarda a análise e desenha as sugestões (some quando o texto muda: a análise envelheceu). */
const campoDasSugestoes = StateField.define<{ analise: EstadoDaAnalise; desenho: DecorationSet }>({
  create: () => ({ analise: { tipo: 'nada' }, desenho: RangeSet.empty }),
  update(valor, transacao) {
    for (const efeito of transacao.effects) {
      if (efeito.is(mudarAnalise)) return { analise: efeito.value, desenho: decoracoes(transacao.state, efeito.value) };
    }
    if (transacao.docChanged && valor.analise.tipo === 'pronta') return { analise: valor.analise, desenho: valor.desenho.map(transacao.changes) };
    return valor;
  },
  provide: (f) => EditorView.decorations.from(f, (v) => v.desenho),
});

export const sugestoesNoEditor = [
  campoDasSugestoes,
  // No editor o CodeMirror leria Ctrl+Shift+A como "selecionar tudo" (ele ignora o Shift em letra, e o Caps Lock troca a
  // letra): o atalho vem antes, pela tecla física.
  Prec.highest(
    EditorView.domEventHandlers({
      keydown(evento) {
        if (evento.code !== 'KeyA' || !evento.ctrlKey || !evento.shiftKey || evento.altKey || evento.metaKey) return false;
        evento.preventDefault();
        window.dispatchEvent(new Event(EVENTO_DE_ANALISE));
        return true;
      },
    }),
  ),
];

/** O que a análise usa de fora (a ponte do preload e o armazém do editor), para o teste trocar. */
export interface PortaDaAnalise {
  enviar(entrada: { projetoId: string; conversaId: string; texto: string }): Promise<{ ok: boolean; valor?: { estado: string }; erro?: { codigo: string } }>;
  aoEvento(ouvinte: (evento: EventoDoKaiser) => void): () => void;
  mudar(abaId: string, analise: EstadoDaAnalise): void;
  totalDeLinhas(abaId: string): number;
  avisar(texto: string): void;
}

/** Pede a análise da aba e põe as sugestões nela quando o Kaiser terminar. */
export async function analisarArquivo(porta: PortaDaAnalise, alvo: { projetoId: string; abaId: string; relativo: string }): Promise<void> {
  const conversaId = `analise-${globalThis.crypto.randomUUID()}`;
  let texto = '';
  porta.mudar(alvo.abaId, { tipo: 'analisando' });
  const parar = porta.aoEvento((evento) => {
    if (evento.conversaId !== conversaId) return;
    if (evento.tipo === 'texto') texto += evento.texto;
    if (evento.tipo === 'erro') {
      parar();
      porta.mudar(alvo.abaId, { tipo: 'nada' });
      porta.avisar(evento.motivo === 'claude-nao-encontrado' ? 'O Claude Code não foi encontrado.' : 'O Kaiser não conseguiu analisar o arquivo.');
    }
    if (evento.tipo === 'fim') {
      parar();
      const sugestoes = lerSugestoes(texto, porta.totalDeLinhas(alvo.abaId));
      if (sugestoes === null) {
        porta.mudar(alvo.abaId, { tipo: 'nada' });
        porta.avisar('O Kaiser respondeu fora do formato esperado. Tente de novo.');
        return;
      }
      porta.mudar(alvo.abaId, { tipo: 'pronta', projetoId: alvo.projetoId, relativo: alvo.relativo, sugestoes });
      if (sugestoes.length === 0) porta.avisar('O Kaiser não achou nada para melhorar neste arquivo.');
    }
  });
  const resposta = await porta.enviar({ projetoId: alvo.projetoId, conversaId, texto: pedidoDeAnalise(alvo.relativo) });
  if (!resposta.ok || resposta.valor?.estado !== 'iniciado') {
    parar();
    porta.mudar(alvo.abaId, { tipo: 'nada' });
    porta.avisar(resposta.erro?.codigo === 'ACESSO_NEGADO' ? 'O Kaiser só analisa em pasta confiável.' : 'Não deu para chamar o Kaiser.');
  }
}
