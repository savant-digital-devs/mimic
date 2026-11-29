// D-278: a atualização automática. Confere os lançamentos do Mimic pelo `gh` da pessoa ao abrir e a cada 4 h; com versão
// nova, avisa e espera a pessoa pedir para baixar. O zip baixado só é instalado se o SHA-256 bater com o que o GitHub
// publicou. Instalada, a versão nova vale ao reiniciar (ou na próxima vez que o Mimic abrir pelo atalho).
import type { EstadoDaAtualizacao } from '../../compartilhado/canais-atualizacao';
import { registrar } from '../log/log';
import { escolherAtualizacao, lerLancamentos, meuLancamento, type Lancamento } from './lancamentos';

export const ESPERA_DA_PRIMEIRA_VERIFICACAO_MS = 15_000;
export const INTERVALO_DE_VERIFICACAO_MS = 4 * 60 * 60_000;

export type RespostaDoGhParaAtualizacao = { tipo: 'ok'; texto: string } | { tipo: 'sem-gh' } | { tipo: 'sem-login' } | { tipo: 'sem-acesso' } | { tipo: 'falhou' };

export interface DependenciasDaAtualizacao {
  /** Falso em desenvolvimento, no artefato de teste e sem commit no build. */
  ligada: boolean;
  commit: string;
  lancamentos(): Promise<RespostaDoGhParaAtualizacao>;
  /** Baixa o zip do lançamento para a pasta de downloads; devolve o caminho do arquivo. */
  baixar(lancamento: Lancamento): Promise<RespostaDoGhParaAtualizacao & { arquivo?: string }>;
  sha256(arquivo: string): Promise<string>;
  /** O Mimic.exe da versão, se ela já está instalada; senão `null`. */
  instalada(nomeDaPasta: string): Promise<string | null>;
  /** Extrai, aponta o atalho e limpa as versões antigas. Devolve o Mimic.exe novo. */
  instalar(arquivo: string, nomeDaPasta: string): Promise<string>;
  apagarDownload(arquivo: string): Promise<void>;
  reiniciar(executavel: string): void;
  agendar?: (tarefa: () => void, ms: number) => () => void;
  /** D-316: cada mudança de estado (o sino avisa a versão nova pelo `nova`). Quem ouve não muda a atualização. */
  aoMudar?: (estado: EstadoDaAtualizacao) => void;
}

export interface ServicoDeAtualizacao {
  estado(): EstadoDaAtualizacao;
  /** `pedida`: a pessoa clicou; só então uma falha da consulta aparece na barra (D-281). */
  verificar(origem?: 'automatica' | 'pedida'): Promise<void>;
  baixar(): Promise<void>;
  reiniciar(): void;
  iniciar(): void;
  encerrar(): void;
}

export const nomeDaPasta = (lancamento: Lancamento): string => `${lancamento.versao}-${lancamento.commit}`;

const agendarDeVerdade = (tarefa: () => void, ms: number): (() => void) => {
  const relogio = setTimeout(tarefa, ms);
  return () => clearTimeout(relogio);
};

export function criarServicoDeAtualizacao(deps: DependenciasDaAtualizacao): ServicoDeAtualizacao {
  const agendar = deps.agendar ?? agendarDeVerdade;
  let atual: EstadoDaAtualizacao = { fase: deps.ligada ? 'verificando' : 'desligada', atual: null, nova: null, tamanho: null, mensagem: null };
  let oferecida: Lancamento | null = null;
  let executavelPronto: string | null = null;
  let cancelar: () => void = () => undefined;
  const ocupada = () => atual.fase === 'baixando' || atual.fase === 'instalando';

  const mudar = (parcial: Partial<EstadoDaAtualizacao>) => {
    atual = { ...atual, ...parcial };
    try {
      deps.aoMudar?.(atual);
    } catch {
      // Quem ouve não muda a atualização.
    }
  };
  const falhou = (mensagem: string) => mudar({ fase: 'falhou', mensagem });

  async function verificar(origem: 'automatica' | 'pedida' = 'automatica'): Promise<void> {
    if (!deps.ligada || ocupada() || atual.fase === 'pronta') return;
    const antes = atual;
    mudar({ fase: 'verificando', mensagem: null });
    const resposta = await deps.lancamentos();
    registrar({ nivel: resposta.tipo === 'ok' ? 'info' : 'aviso', origem: 'atualizacao', codigo: 'atualizacao.verificacao', dados: { estado: resposta.tipo } });
    if (resposta.tipo !== 'ok') {
      if (resposta.tipo !== 'falhou') mudar({ fase: resposta.tipo });
      else if (origem === 'pedida') falhou('Não deu para consultar os lançamentos agora. O Mimic tenta de novo mais tarde.');
      // Falha passageira (rede, GitHub fora) na verificação automática: fica como estava, sem alarme; tenta de novo depois.
      else atual = antes.fase === 'verificando' || antes.fase === 'falhou' ? { ...antes, fase: 'em-dia' } : antes;
      return;
    }
    let lancamentos: Lancamento[];
    try {
      lancamentos = lerLancamentos(JSON.parse(resposta.texto) as unknown);
    } catch {
      falhou('A lista de lançamentos veio num formato inesperado.');
      return;
    }
    const versaoAtual = meuLancamento(lancamentos, deps.commit)?.versao ?? null;
    oferecida = escolherAtualizacao(lancamentos, deps.commit);
    if (oferecida === null) {
      mudar({ fase: 'em-dia', atual: versaoAtual, nova: null, tamanho: null });
      return;
    }
    const jaInstalada = await deps.instalada(nomeDaPasta(oferecida));
    executavelPronto = jaInstalada;
    mudar({ fase: jaInstalada ? 'pronta' : 'disponivel', atual: versaoAtual, nova: oferecida.versao, tamanho: oferecida.tamanho });
  }

  async function baixar(): Promise<void> {
    const lancamento = oferecida;
    if (!deps.ligada || lancamento === null || ocupada() || atual.fase === 'pronta') return;
    mudar({ fase: 'baixando', mensagem: null });
    const baixado = await deps.baixar(lancamento);
    if (baixado.tipo !== 'ok' || !baixado.arquivo) {
      registrar({ nivel: 'aviso', origem: 'atualizacao', codigo: 'atualizacao.download', dados: { estado: baixado.tipo } });
      if (baixado.tipo === 'sem-gh' || baixado.tipo === 'sem-login' || baixado.tipo === 'sem-acesso') mudar({ fase: baixado.tipo });
      else falhou('O download não terminou. Tente de novo.');
      return;
    }
    const arquivo = baixado.arquivo;
    try {
      if ((await deps.sha256(arquivo)) !== lancamento.sha256) {
        falhou('O arquivo baixado não confere com o que o GitHub publicou. Nada foi instalado.');
        return;
      }
      mudar({ fase: 'instalando' });
      executavelPronto = await deps.instalar(arquivo, nomeDaPasta(lancamento));
      mudar({ fase: 'pronta' });
    } catch (erro) {
      registrar({ nivel: 'erro', origem: 'atualizacao', codigo: 'atualizacao.instalacao', dados: { estado: erro instanceof Error ? erro.name : 'desconhecido' } });
      falhou('Não deu para instalar a versão nova. A versão atual continua funcionando.');
    } finally {
      await deps.apagarDownload(arquivo).catch(() => undefined);
    }
  }

  function ciclo(espera: number): void {
    cancelar = agendar(() => {
      void verificar().finally(() => ciclo(INTERVALO_DE_VERIFICACAO_MS));
    }, espera);
  }

  return {
    estado: () => atual,
    verificar,
    baixar,
    reiniciar() {
      if (atual.fase === 'pronta' && executavelPronto !== null) deps.reiniciar(executavelPronto);
    },
    iniciar() {
      if (deps.ligada) ciclo(ESPERA_DA_PRIMEIRA_VERIFICACAO_MS);
    },
    encerrar: () => cancelar(),
  };
}
