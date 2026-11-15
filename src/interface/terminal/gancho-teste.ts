// Gancho de teste da interface: entrega à ponte de teste (preload/ponte-teste.ts) o que só a página enxerga (o texto do
// xterm, tamanhos, marcas de tempo). Só é usado sob `if (__MIMIC_TESTE__)`; no build de uso diário nada daqui entra.
import type { VisaoParaTeste } from '../../preload/ponte-teste';
import { comportaDaArvore } from '../arvore/fonte-da-arvore';
import type { Aviso } from '../estado/contrato';
import type { FonteDaLoja } from '../estado/fonte';
import { abrirPorta } from './porta-terminais';
import { SessaoDeTerminal, type ServicosDaSessao } from './sessao-terminal';

// eslint-disable-next-line no-control-regex
const ANSI = /\x1b\[[0-9;?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b[()][A-Za-z0-9]|\x1b[=>]/g;

/** Confere a numeração "linha N" na saída que chegou ao xterm: conta o que faltou e o que veio repetido. */
export class VerificadorDeLinhas {
  ultima = 0;
  lacunas = 0;
  repetidas = 0;
  linhas = 0;
  /** Total de caracteres de saída que chegaram (conta também o que não é "linha N"). */
  caracteres = 0;
  private resto = '';

  alimentar(dados: string): void {
    this.caracteres += dados.length;
    const partes = (this.resto + dados).split('\n');
    this.resto = partes.pop() ?? '';
    for (const parte of partes) {
      for (const [, texto] of parte.replace(ANSI, '').matchAll(/linha (\d+)/g)) {
        const numero = Number(texto);
        this.linhas++;
        if (numero === this.ultima + 1) this.ultima = numero;
        else if (numero > this.ultima + 1) {
          this.lacunas += numero - this.ultima - 1;
          this.ultima = numero;
        } else this.repetidas++;
      }
    }
  }
}

/** Serviços de uma sessão que não está na tela (a remontagem de teste): só a porta é de verdade. */
const SERVICOS_SEM_TELA: ServicosDaSessao = {
  abrirPorta,
  lerAreaDeTransferencia: () => Promise.resolve(null),
  copiar: () => undefined,
  confirmarColagem: () => Promise.resolve(false),
  abrirLink: () => undefined,
  aoTitulo: () => undefined,
  aoApontarLink: () => undefined,
  fontePronta: () => Promise.resolve(),
};

const sessoes = new Map<string, SessaoDeTerminal>();
const verificadores = new Map<string, VerificadorDeLinhas>();
const marcas: { nome: string; ms: number; detalhe?: string }[] = [];
let aMostrar: ((terminalId: string | null) => void) | undefined;
let troca: { terminalId: string; inicio: number } | undefined;
let ultimaTecla = 0;
const ouvintesDeAvisoDeTeste = new Set<(aviso: Aviso) => void>();

/**
 * A fonte da loja com uma entrada a mais de `avisos.novo`: a ponte de teste (`simularAvisoNovo`) entrega um aviso à loja
 * pelo mesmo caminho do evento do principal. Só no artefato de teste (main.tsx).
 */
export function comAvisosDeTeste(fonte: FonteDaLoja): FonteDaLoja {
  return {
    ...fonte,
    aoNovoAviso(ouvinte) {
      const desligar = fonte.aoNovoAviso(ouvinte);
      ouvintesDeAvisoDeTeste.add(ouvinte);
      return () => {
        desligar();
        ouvintesDeAvisoDeTeste.delete(ouvinte);
      };
    },
  };
}

function depoisDeDoisQuadros(acao: () => void): void {
  requestAnimationFrame(() => requestAnimationFrame(acao));
}

function sessao(terminalId: string): SessaoDeTerminal {
  const encontrada = sessoes.get(terminalId);
  if (!encontrada) throw new Error(`terminal ${terminalId} sem sessão na interface`);
  return encontrada;
}

export const ganchoTeste = {
  registrarSessao(terminalId: string, nova: SessaoDeTerminal): void {
    sessoes.set(terminalId, nova);
    const verificador = new VerificadorDeLinhas();
    verificadores.set(terminalId, verificador);
    nova.aoReceberDados = (dados) => verificador.alimentar(dados);
  },
  removerSessao(terminalId: string): void {
    sessoes.delete(terminalId);
  },
  /**
   * A área de terminais registra como mostrar um terminal (ou nenhum). Com um terminal, ela põe antes a visão em Terminal
   * (`mimicTeste.mostrarTerminal(id)`, plano 03, tarefa 12): os terminais só aparecem na visão Terminal ou em Dividir.
   */
  registrarTela(mostrar: (terminalId: string | null) => void): void {
    aMostrar = mostrar;
  },
  /**
   * Marca `pronto` (CA-G.4), em ms desde a época, uma vez por carga: sem projeto, a tela inicial chama quando está
   * desenhada; com projeto, a área principal chama quando a barra de projetos e a árvore do ativo (ou a visão, com a árvore
   * escondida) estão desenhadas. `detalhe` diz o que estava na tela ("<projetoId> <estado>" do ativo), para a medição da
   * partida conferir que a marca não veio de um ativo que ia ser trocado (tarefa 14, D-137).
   */
  marcarPronto(detalhe?: string): void {
    if (marcas.some((m) => m.nome === 'pronto')) return;
    marcas.push({ nome: 'pronto', ms: performance.timeOrigin + performance.now(), ...(detalhe === undefined ? {} : { detalhe }) });
  },
  /** Chamado pela visão quando um terminal acaba de ficar visível: fecha a medição da troca no quadro seguinte à pintura. */
  aoMostrar(terminalId: string): void {
    if (troca?.terminalId !== terminalId) return;
    const { inicio } = troca;
    troca = undefined;
    depoisDeDoisQuadros(() => marcas.push({ nome: 'troca', ms: performance.now() - inicio }));
  },
  aoTeclaNaCaixa(evento: { timeStamp: number }): void {
    ultimaTecla = evento.timeStamp;
  },
  /** O texto chegou à caixa: atraso até o evento de entrada e, em separado, até a pintura seguinte. */
  aoEntradaNaCaixa(): void {
    const atraso = performance.now() - ultimaTecla;
    marcas.push({ nome: 'atraso-tecla', ms: atraso });
    const referencia = ultimaTecla;
    requestAnimationFrame(() => marcas.push({ nome: 'atraso-tecla-pintura', ms: performance.now() - referencia }));
  },
  /**
   * Reproduz o que o StrictMode faz em desenvolvimento: monta uma sessão, desmonta e monta outra no mesmo instante, antes
   * de qualquer porta chegar. Devolve o trecho da saída (a partir de "linha ") que a segunda sessão recebeu, ou 'sem saída'.
   */
  remontarSessao(terminalId: string): Promise<string> {
    const primeira = new SessaoDeTerminal(terminalId, document.createElement('div'), SERVICOS_SEM_TELA);
    primeira.iniciar().catch(() => undefined);
    primeira.dispose();
    const segunda = new SessaoDeTerminal(terminalId, document.createElement('div'), SERVICOS_SEM_TELA);
    return new Promise<string>((resolver) => {
      const limite = setTimeout(() => resolver('sem saída'), 8000);
      let recebido = '';
      segunda.aoReceberDados = (dados) => {
        recebido += dados;
        if (!recebido.includes('linha ')) return;
        clearTimeout(limite);
        resolver(recebido.slice(recebido.indexOf('linha '), recebido.indexOf('linha ') + 40));
      };
      segunda.iniciar().catch(() => resolver('erro ao abrir'));
    }).finally(() => segunda.dispose());
  },
  /** Liga a ponte de teste do preload a esta página. */
  instalar(): void {
    const visao: VisaoParaTeste = {
      texto: (id) => sessao(id).texto(),
      tamanho: (id) => {
        const s = sessoes.get(id);
        return s ? { colunas: s.terminal.cols, linhas: s.terminal.rows } : null;
      },
      redimensionamentos: (id) => sessao(id).redimensionamentos,
      lacunas: (id) => {
        const v = verificadores.get(id);
        return { ultima: v?.ultima ?? 0, lacunas: v?.lacunas ?? 0, repetidas: v?.repetidas ?? 0, linhas: v?.linhas ?? 0, caracteres: v?.caracteres ?? 0 };
      },
      marcas: () => marcas.map((m) => ({ ...m })),
      mostrar: (id) => {
        if (id !== null) troca = { terminalId: id, inicio: performance.now() };
        aMostrar?.(id);
      },
      escrever: (id, dados) => sessao(id).escrever(dados),
      remontar: (id) => ganchoTeste.remontarSessao(id),
      simularAviso: (aviso) => ouvintesDeAvisoDeTeste.forEach((ouvinte) => ouvinte({ ...aviso })),
      segurarArvore: () => comportaDaArvore.segurar(),
      liberarArvore: () => comportaDaArvore.liberar(),
    };
    window.mimicTeste?.registrar(visao);
  },
};
