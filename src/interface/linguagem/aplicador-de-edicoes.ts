// O aplicador único de edições, lado da interface (R-15.12, D-232). O principal já conferiu a edição do servidor (só texto,
// só documentos do projeto, faixas sem sobreposição; `principal/linguagem/aplicador.ts`); aqui ela vira texto nas abas, tudo
// ou nada: primeiro cada destino é aberto (os sem aba, em abas novas, sem trocar a ativa, pelo caminho normal de abrir, que
// confina pelo caminho real) e conferido (editável, sem conflito, não apagado, sem falha ao salvar, com o texto que o servidor
// viu); se algum não serve, nada é alterado, as abas abertas para isto fecham e o motivo volta. Depois cada aba recebe a parte
// dela numa transação só, que entra no histórico de desfazer dela (Ctrl+Z na aba desfaz só a parte da aba). A gravação é a do
// editor: com o salvamento automático ligado, grava cada aba e conta o que foi e o que não foi gravado; desligado, as abas
// ficam sujas até Ctrl+S. O fim de linha do arquivo é o da aba: a gravação o mantém (R-15.12, CA-15.18).
import type { ChangeSpec, Text } from '@codemirror/state';
import { lerEnderecoDoDocumento, type EdicaoDoPlano, type PlanoDeEdicao, type PosicaoDoProtocolo } from '../../compartilhado/linguagem/contrato';
import { arquivoComMotivo, MOTIVOS_DO_APLICADOR } from '../../compartilhado/textos';
import type { EstadoDoEditor } from '../editor/estado-do-editor';

/** Acima disto o Mimic não aplica (R-15.12): mostra a contagem e sugere o agente ou o terminal. */
export const MAXIMO_DE_ARQUIVOS_DO_APLICADOR = 100;

export interface DestinoDoPlano {
  uri: string;
  pastaId: string;
  relativo: string;
  /** Já tem aba no projeto (senão será aberta numa aba nova). */
  temAba: boolean;
  /** Está numa pasta `node_modules` (o diálogo destaca, R-15.12). */
  emNodeModules: boolean;
}

export type ResultadoDaAplicacao =
  | { tipo: 'aplicado'; abas: readonly { abaId: string; relativo: string }[] }
  | { tipo: 'recusado'; itens: readonly string[] };

/** O relativo que a mensagem mostra de um endereço (o do documento, ou o que o principal deixou para exibir). */
export function exibicaoDoEndereco(endereco: string): string {
  return lerEnderecoDoDocumento(endereco)?.relativo ?? endereco;
}

/** As recusas do principal como linhas da mensagem (CA-15.12): o destino e o motivo. */
export function recusasDoPlano(plano: PlanoDeEdicao): string[] {
  return plano.recusas.map((recusa) => arquivoComMotivo(exibicaoDoEndereco(recusa.exibicao), MOTIVOS_DO_APLICADOR[recusa.motivo]));
}

const chaveDe = (pastaId: string, relativo: string): string => `${pastaId}\n${relativo.replace(/\//g, '\\').toLowerCase()}`;

/** Os destinos do plano no projeto, com o que o diálogo mostra; `null` se algum endereço não é do projeto. */
export function destinosDoPlano(armazem: EstadoDoEditor, projetoId: string, plano: PlanoDeEdicao): DestinoDoPlano[] | null {
  const comAba = new Set(armazem.doProjeto(projetoId).abas.filter((a) => a.tipo === 'texto').map((a) => chaveDe(a.pastaId, a.relativo)));
  const destinos: DestinoDoPlano[] = [];
  for (const arquivo of plano.arquivos) {
    const partes = lerEnderecoDoDocumento(arquivo.uri);
    if (partes === null || partes.projetoId !== projetoId) return null;
    destinos.push({
      uri: arquivo.uri,
      pastaId: partes.pastaId,
      relativo: partes.relativo,
      temAba: comAba.has(chaveDe(partes.pastaId, partes.relativo)),
      emNodeModules: /(^|\\)node_modules(\\|$)/i.test(partes.relativo),
    });
  }
  return destinos;
}

/** Posição do protocolo no texto da aba; `null` se cai fora dele (o texto não é o que o servidor viu). */
function deslocamento(texto: Text, posicao: PosicaoDoProtocolo): number | null {
  if (posicao.line >= texto.lines) return null;
  const linha = texto.line(posicao.line + 1);
  return posicao.character <= linha.length ? linha.from + posicao.character : null;
}

/** As mudanças do CodeMirror para as edições, no texto atual da aba; `null` se alguma não cabe ou o texto esperado não bate. */
export function mudancasDe(texto: Text, edicoes: readonly EdicaoDoPlano[], esperado?: string): ChangeSpec[] | null {
  const mudancas: ChangeSpec[] = [];
  for (const edicao of edicoes) {
    const de = deslocamento(texto, edicao.range.start);
    const ate = deslocamento(texto, edicao.range.end);
    if (de === null || ate === null || ate < de) return null;
    // Renomear: toda faixa trocada tem o nome antigo. Outro texto ali é arquivo que mudou depois do pedido (CA-15.13).
    if (esperado !== undefined && texto.sliceString(de, ate) !== esperado) return null;
    mudancas.push({ from: de, to: ate, insert: edicao.newText });
  }
  return mudancas;
}

export interface OpcoesDaAplicacao {
  armazem: EstadoDoEditor;
  projetoId: string;
  plano: PlanoDeEdicao;
  /** Renomear: o texto que cada faixa trocada deve ter agora (o nome antigo). */
  esperado?: string;
  /** O `userEvent` da transação (`input.renomear`, `input.corrigir`, `input.formatar`). */
  evento: string;
}

export async function aplicarPlano(opcoes: OpcoesDaAplicacao): Promise<ResultadoDaAplicacao> {
  const { armazem, projetoId, plano } = opcoes;
  if (plano.recusas.length > 0) return { tipo: 'recusado', itens: recusasDoPlano(plano) };
  const destinos = destinosDoPlano(armazem, projetoId, plano);
  if (destinos === null) return { tipo: 'recusado', itens: [MOTIVOS_DO_APLICADOR['fora-do-projeto']] };
  const recusas: string[] = [];
  const abertasAgora: string[] = [];
  const alvos: { abaId: string; relativo: string; edicoes: readonly EdicaoDoPlano[] }[] = [];
  // Primeiro todos os destinos abertos e conferidos; nada muda até o último passar.
  for (const [i, destino] of destinos.entries()) {
    const jaTinha = destino.temAba;
    const aberto = await armazem.abrir({ id: projetoId, pastaId: destino.pastaId }, destino.relativo, { ativar: false });
    if (aberto.tipo !== 'aba') {
      recusas.push(arquivoComMotivo(destino.relativo, MOTIVOS_DO_APLICADOR['nao-abriu']));
      continue;
    }
    if (!jaTinha) abertasAgora.push(aberto.abaId);
    const aba = armazem.aba(aberto.abaId);
    const motivo =
      !aba || aba.tipo !== 'texto' || aba.somenteLeitura !== null
        ? 'somente-leitura'
        : aba.conflito
          ? 'conflito'
          : aba.apagada
            ? 'apagada'
            : aba.falha !== null
              ? 'falha'
              : null;
    if (motivo !== null) {
      recusas.push(arquivoComMotivo(destino.relativo, MOTIVOS_DO_APLICADOR[motivo]));
      continue;
    }
    alvos.push({ abaId: aberto.abaId, relativo: aba?.relativo ?? destino.relativo, edicoes: plano.arquivos[i]!.edicoes });
  }
  const conferidos = alvos.map((alvo) => {
    const texto = armazem.estadoDe(alvo.abaId)?.doc;
    const mudancas = texto === undefined ? null : mudancasDe(texto, alvo.edicoes, opcoes.esperado);
    if (mudancas === null) recusas.push(arquivoComMotivo(alvo.relativo, MOTIVOS_DO_APLICADOR.mudou));
    return { ...alvo, mudancas };
  });
  if (recusas.length > 0) {
    // Tudo ou nada: as abas abertas só para esta edição saem, sem nada alterado.
    for (const abaId of abertasAgora) armazem.fechar(abaId);
    return { tipo: 'recusado', itens: recusas };
  }
  // Tudo conferido: cada aba recebe a parte dela, num passo só do desfazer, no mesmo instante (sem espera entre uma e outra).
  for (const alvo of conferidos) armazem.editar(alvo.abaId, () => ({ changes: alvo.mudancas ?? [], userEvent: opcoes.evento }));
  return { tipo: 'aplicado', abas: conferidos.map(({ abaId, relativo }) => ({ abaId, relativo })) };
}

/**
 * Com o salvamento automático ligado (R-15.12, CA-15.25): grava cada aba alterada pelo caminho normal e devolve o que foi e
 * o que não foi gravado. As já gravadas não são revertidas; a que falhou fica em "falha ao salvar" (é o armazém que marca).
 */
export async function gravarAlteradas(armazem: EstadoDoEditor, abas: readonly { abaId: string; relativo: string }[]): Promise<{ gravados: string[]; falhas: string[] }> {
  const resultados = await Promise.all(abas.map(async (aba) => ({ ...aba, limpa: await armazem.salvar(aba.abaId).catch(() => false) })));
  return { gravados: resultados.filter((r) => r.limpa).map((r) => r.relativo), falhas: resultados.filter((r) => !r.limpa).map((r) => r.relativo) };
}
