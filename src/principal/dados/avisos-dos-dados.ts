// Avisos dos dados do Mimic (plano 03, tarefa 15; CA-G.9, D-104, D-115, D-133): traduz o resultado da leitura e das gravações
// dos três arquivos do produto em avisos da `ListaDeAvisos` (I-6). Só textos de `textos.ts`; nenhum caminho de campo, valor
// nem conteúdo de arquivo entra no aviso.
import { motivoDe, type CodigoErro } from '../../compartilhado/erros';
import type { Aviso } from '../../compartilhado/projetos/visao';
import {
  CONFIGURACOES_REINICIADAS,
  DADOS_DESCARTADOS,
  DADOS_VERSAO_MAIS_NOVA,
  LISTA_REINICIADA,
  dadosIlegiveis,
  falhaAoGravarDados,
} from '../../compartilhado/textos';
import type { AvisoDoArmazem } from './armazem';

export type ArquivoDeDados = 'projetos' | 'configuracoes' | 'janela';
const ORDEM: readonly ArquivoDeDados[] = ['projetos', 'configuracoes', 'janela'];

export interface LeituraDeDados {
  aviso?: AvisoDoArmazem;
  motivo?: CodigoErro;
  descartados: readonly string[];
}
export type LeiturasDosDados = Record<ArquivoDeDados, LeituraDeDados>;
export type AvisoDosDados = Omit<Aviso, 'id'>;

/** D-133: todo aviso de dados é erro (fica até "Fechar"): nasce antes de a interface existir e fala de dado perdido ou não gravado. */
export const NIVEL_DOS_AVISOS_DE_DADOS: Aviso['nivel'] = 'erro';
const erro = (texto: string): AvisoDosDados => ({ nivel: NIVEL_DOS_AVISOS_DE_DADOS, texto });

/** `<motivo>` só por `motivoDe`; CONFLITO_DISCO (estado de aba) e ausência viram erro inesperado. */
const motivo = (codigo: CodigoErro | undefined): string => motivoDe(codigo === undefined || codigo === 'CONFLITO_DISCO' ? 'INESPERADO' : codigo);

/** Texto do aviso de um arquivo; `null` quando a leitura não avisa por si (limpa, `recuperado`, ou janela reiniciada, D-138 (5)). */
function textoDaLeitura(arquivo: ArquivoDeDados, leitura: LeituraDeDados): string | null {
  switch (leitura.aviso) {
    case 'reiniciado':
      // Reiniciado com motivo: a cópia `.corrompido` não foi gravada e o armazém ficou bloqueado. Vale o texto de dados
      // ilegíveis ("Nada será gravado até reabrir"), no lugar do reiniciado mais a falha de gravação (D-138 (5)).
      if (leitura.motivo !== undefined) return dadosIlegiveis(motivo(leitura.motivo));
      if (arquivo === 'projetos') return LISTA_REINICIADA;
      if (arquivo === 'configuracoes') return CONFIGURACOES_REINICIADAS;
      return null;
    case 'versao-mais-nova':
      return DADOS_VERSAO_MAIS_NOVA;
    case 'ilegivel':
      return dadosIlegiveis(motivo(leitura.motivo));
    default:
      return null;
  }
}

/**
 * Avisos da partida, na ordem dos arquivos e sem repetir texto: versão mais nova uma vez para os três, ilegível uma vez por
 * motivo. Descartados (só a presença, nunca o índice, D-115) dão um único `DADOS_DESCARTADOS`, no fim; `janela.json` reiniciado
 * sozinho não avisa (D-138 (5)).
 */
export function avisosDaPartida(leituras: LeiturasDosDados): AvisoDosDados[] {
  const textos: string[] = [];
  for (const arquivo of ORDEM) {
    const texto = textoDaLeitura(arquivo, leituras[arquivo]);
    if (texto !== null && !textos.includes(texto)) textos.push(texto);
  }
  const descartou = ORDEM.some((a) => leituras[a].descartados.length > 0);
  if (descartou) textos.push(DADOS_DESCARTADOS);
  return textos.map(erro);
}

/** As fontes dos avisos de dados numa partida: leitura, descartados do serviço e falhas de gravação. */
export class AvisosDosDados {
  private descartadosAvisados = false;
  /** Arquivo → texto da falha avisada e ainda não seguida de gravação boa. */
  private readonly falhas = new Map<ArquivoDeDados, string>();

  constructor(private readonly avisar: (aviso: AvisoDosDados) => void) {}

  partida(leituras: LeiturasDosDados): void {
    for (const aviso of avisosDaPartida(leituras)) {
      if (aviso.texto === DADOS_DESCARTADOS) this.descartadosAvisados = true;
      this.avisar(aviso);
    }
  }

  /** Caminhos que o serviço acusou na partida (pasta de dados do Mimic, conflito revelado pela chave): avisa se ninguém avisou. */
  descartadosDoServico(caminhos: readonly string[]): void {
    if (caminhos.length === 0 || this.descartadosAvisados) return;
    this.descartadosAvisados = true;
    this.avisar(erro(DADOS_DESCARTADOS));
  }

  /** Uma vez por arquivo até a próxima gravação boa dele; o mesmo texto já ativo por outro arquivo não repete. */
  falhaAoGravar(arquivo: ArquivoDeDados, codigo: CodigoErro): void {
    if (this.falhas.has(arquivo)) return;
    const texto = falhaAoGravarDados(motivo(codigo));
    const ativo = [...this.falhas.values()].includes(texto);
    this.falhas.set(arquivo, texto);
    if (!ativo) this.avisar(erro(texto));
  }

  gravou(arquivo: ArquivoDeDados): void {
    this.falhas.delete(arquivo);
  }
}
