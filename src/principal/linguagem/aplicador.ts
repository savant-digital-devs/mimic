// O aplicador único de edições, lado do principal (R-15.12, D-085 item 3, D-232). Toda edição que vem de um servidor como
// resposta a uma ação da pessoa (renomear, correção rápida, organizar importações, formatar) passa por aqui antes de chegar à
// interface: só edição de texto, em documento do projeto do pedido, com faixas válidas, ordenadas e sem sobreposição. Criar,
// renomear e apagar arquivo são recusados, e endereço fora do projeto também; com qualquer recusa a interface não aplica nada
// (tudo ou nada) e lista o que foi recusado. Conta de texto, sem disco: abrir e gravar cada arquivo é pelo caminho normal do
// editor, que confina pelo caminho real (`editor.abrir`, `editor.salvar`).
import type { EdicaoDoPlano, FaixaDoProtocolo, PlanoDeEdicao } from '../../compartilhado/linguagem/contrato';
import { enderecoParaCaminho } from './enderecos';

type Objeto = Record<string, unknown>;
const ehObjeto = (valor: unknown): valor is Objeto => valor !== null && typeof valor === 'object' && !Array.isArray(valor);
const ehInteiro = (valor: unknown): valor is number => typeof valor === 'number' && Number.isInteger(valor) && valor >= 0 && valor <= 0x7fffffff;

/** Arquivos numa edição: acima disto nem a lista vai (a interface recusa acima de 100, R-15.12, com a contagem). */
export const MAXIMO_DE_ARQUIVOS_DA_EDICAO = 1_000;
const MAXIMO_DE_EDICOES_POR_ARQUIVO = 10_000;
/** Texto novo somado numa edição, em unidades UTF-16: uma formatação de um arquivo de 5 MiB cabe. */
const LIMITE_DO_TEXTO_NOVO = 12 * 1_048_576;
const LIMITE_DA_EXIBICAO = 300;

function lerFaixa(valor: unknown): FaixaDoProtocolo | null {
  if (!ehObjeto(valor) || !ehObjeto(valor.start) || !ehObjeto(valor.end)) return null;
  const { start, end } = valor;
  if (!ehInteiro(start.line) || !ehInteiro(start.character) || !ehInteiro(end.line) || !ehInteiro(end.character)) return null;
  // Fim antes do começo: fora do formato.
  if (end.line < start.line || (end.line === start.line && end.character < start.character)) return null;
  return { start: { line: start.line, character: start.character }, end: { line: end.line, character: end.character } };
}

const antes = (a: FaixaDoProtocolo['start'], b: FaixaDoProtocolo['start']): number => a.line - b.line || a.character - b.character;

/**
 * As edições de um documento, conferidas e ordenadas; `null` se alguma está fora do formato ou duas se sobrepõem (o
 * resultado dependeria da ordem). Duas inserções no mesmo ponto valem, na ordem em que vieram.
 */
export function conferirEdicoesDeTexto(valor: unknown, orcamento = { texto: LIMITE_DO_TEXTO_NOVO }): EdicaoDoPlano[] | null {
  if (!Array.isArray(valor) || valor.length > MAXIMO_DE_EDICOES_POR_ARQUIVO) return null;
  const edicoes: EdicaoDoPlano[] = [];
  for (const item of valor) {
    if (!ehObjeto(item) || typeof item.newText !== 'string') return null;
    const faixa = lerFaixa(item.range);
    if (faixa === null) return null;
    orcamento.texto -= item.newText.length;
    if (orcamento.texto < 0) return null;
    edicoes.push({ range: faixa, newText: item.newText });
  }
  // Ordenação estável: inserções no mesmo ponto mantêm a ordem do servidor.
  edicoes.sort((a, b) => antes(a.range.start, b.range.start));
  for (let i = 1; i < edicoes.length; i++) {
    if (antes(edicoes[i]!.range.start, edicoes[i - 1]!.range.end) < 0) return null;
  }
  return edicoes;
}

/** O que a mensagem mostra de um destino recusado: o caminho, quando é um arquivo local; senão o começo do endereço. */
function exibicaoDe(endereco: string): string {
  const caminho = enderecoParaCaminho(endereco);
  return (caminho ?? endereco).slice(0, LIMITE_DA_EXIBICAO);
}

/**
 * Confere uma `WorkspaceEdit` vinda de um servidor e devolve o plano para a interface. `traduzir` dá o `mimic-doc://` de um
 * endereço de servidor dentro do projeto do documento de origem, ou `null` (fora). Endereço repetido junta as edições.
 */
export function conferirEdicaoDoServidor(valor: unknown, traduzir: (endereco: string) => string | null): PlanoDeEdicao {
  const plano: PlanoDeEdicao = { arquivos: [], recusas: [] };
  if (!ehObjeto(valor)) {
    plano.recusas.push({ motivo: 'formato', exibicao: '' });
    return plano;
  }
  const porEndereco = new Map<string, unknown[]>();
  const juntar = (endereco: unknown, edicoes: unknown): void => {
    if (typeof endereco !== 'string' || !Array.isArray(edicoes)) {
      plano.recusas.push({ motivo: 'formato', exibicao: typeof endereco === 'string' ? exibicaoDe(endereco) : '' });
      return;
    }
    const destino = traduzir(endereco);
    if (destino === null) {
      plano.recusas.push({ motivo: 'fora-do-projeto', exibicao: exibicaoDe(endereco) });
      return;
    }
    const lista = porEndereco.get(destino) ?? [];
    lista.push(...edicoes);
    porEndereco.set(destino, lista);
  };
  if (Array.isArray(valor.documentChanges)) {
    for (const mudanca of valor.documentChanges.slice(0, MAXIMO_DE_ARQUIVOS_DA_EDICAO * 2)) {
      if (!ehObjeto(mudanca)) {
        plano.recusas.push({ motivo: 'formato', exibicao: '' });
        continue;
      }
      // R-15.12: criar, renomear e apagar arquivo não são aceitos.
      if (typeof mudanca.kind === 'string') {
        const alvo = typeof mudanca.uri === 'string' ? mudanca.uri : typeof mudanca.oldUri === 'string' ? mudanca.oldUri : '';
        plano.recusas.push({ motivo: 'operacao-de-arquivo', exibicao: exibicaoDe(alvo) });
        continue;
      }
      juntar(ehObjeto(mudanca.textDocument) ? mudanca.textDocument.uri : undefined, mudanca.edits);
    }
  } else if (ehObjeto(valor.changes)) {
    for (const [endereco, edicoes] of Object.entries(valor.changes).slice(0, MAXIMO_DE_ARQUIVOS_DA_EDICAO * 2)) juntar(endereco, edicoes);
  }
  const orcamento = { texto: LIMITE_DO_TEXTO_NOVO };
  for (const [uri, edicoes] of porEndereco) {
    const conferidas = conferirEdicoesDeTexto(edicoes, orcamento);
    if (conferidas === null) plano.recusas.push({ motivo: 'formato', exibicao: uri });
    else if (conferidas.length > 0) plano.arquivos.push({ uri, edicoes: conferidas });
  }
  if (plano.arquivos.length > MAXIMO_DE_ARQUIVOS_DA_EDICAO) plano.arquivos.length = MAXIMO_DE_ARQUIVOS_DA_EDICAO;
  return plano;
}
