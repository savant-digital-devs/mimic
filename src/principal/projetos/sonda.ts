// Sonda de pastas, lado do principal (D-105, D-106). Sobe sob demanda um utilityProcess (src/sonda/index.ts) que confere se
// as pastas de projeto existem, com prazo por pedido. Uma pasta de rede muda prende só a sonda: estourado o prazo, o
// pedido devolve TEMPO_ESGOTADO e, sem outro pedido em andamento, o processo preso é descartado (o próximo pedido sobe
// outro). Ociosa por 30 s, a sonda encerra. Nada aqui registra caminho.
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { utilityProcess, type App, type UtilityProcess } from 'electron';
import type { ResultadoDaVerificacao } from '../arquivos/verificar-pasta';
import { registrar, type DadosDeLog } from '../log/log';
import { RespostaDaSonda, type MensagemASonda } from '../../sonda/mensagens';
import { lerPastasLentas, prazoDaVerificacao } from '../../sonda/pastas-lentas';

/** Prazo padrão de cada pedido (D-105). */
export const LIMITE_PADRAO_MS = 2000;
/** Ociosa por esse tempo (sem pedido em andamento), a sonda encerra. */
export const OCIOSA_MS = 30_000;
/** Linhas do threadpool da sonda: poucas pastas presas não travam as outras verificações. */
const LINHAS_DO_THREADPOOL = '16';

/** Os temporizadores da sonda; o padrão é o do Node. Os testes trocam por um relógio falso. */
export interface Relogio {
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(alca: unknown): void;
}

const RELOGIO_REAL: Relogio = {
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (alca) => clearTimeout(alca as NodeJS.Timeout),
};

export interface OpcoesSonda {
  /** Arquivo da sonda. Padrão: sonda.cjs ao lado do principal. */
  caminhoSonda?: string;
  /** Ambiente base, lido na hora de subir. Padrão: process.env. */
  ambienteBase?: () => NodeJS.ProcessEnv;
  relogio?: Relogio;
}

/** Diagnóstico (testes): processos de sonda que este principal subiu e ainda não saíram, e mensagens de verificação enviadas. */
export interface EstadoDaSonda {
  processos: { pid: number; encerrando: boolean }[];
  mensagensEnviadas: number;
}

interface Espera {
  resolver: (resultado: ResultadoDaVerificacao) => void;
  limite: unknown;
}

/** Uma verificação pedida à sonda: um caminho, uma mensagem, quantas esperas forem (pedidos do mesmo caminho se juntam). */
interface Verificacao {
  id: string;
  caminho: string;
  esperas: Set<Espera>;
}

interface Processo {
  filho: UtilityProcess;
  pronto: boolean;
  /** Mensagens que aguardam a sonda ficar pronta. */
  fila: MensagemASonda[];
  porCaminho: Map<string, Verificacao>;
  porId: Map<string, Verificacao>;
  diagnosticos: ((dados: { path: string; threadpool: string }) => void)[];
}

export class Sonda {
  private atual: Processo | undefined;
  /** Processos descartados (kill pedido) que ainda não saíram. */
  private readonly encerrando = new Set<UtilityProcess>();
  private ociosidade: unknown;
  private mensagensEnviadas = 0;
  private readonly relogio: Relogio;

  constructor(private readonly opcoes: OpcoesSonda = {}) {
    this.relogio = opcoes.relogio ?? RELOGIO_REAL;
  }

  /**
   * Confere se a pasta existe e responde, em até `limiteMs`. Nunca rejeita. Pedido para um caminho que já tem verificação
   * em andamento junta-se a ela; cada pedido tem o próprio prazo e, estourado, devolve TEMPO_ESGOTADO.
   */
  verificar(caminho: string, limiteMs: number = LIMITE_PADRAO_MS): Promise<ResultadoDaVerificacao> {
    this.desarmarOciosidade();
    const processo = this.garantirProcesso();
    if (!processo) return Promise.resolve({ estado: 'indisponivel', codigo: 'INESPERADO' });
    let verificacao = processo.porCaminho.get(caminho);
    if (!verificacao) {
      verificacao = { id: randomUUID(), caminho, esperas: new Set() };
      processo.porCaminho.set(caminho, verificacao);
      processo.porId.set(verificacao.id, verificacao);
      this.mensagensEnviadas++;
      this.enviar(processo, { tipo: 'verificar', id: verificacao.id, caminho });
    }
    const alvo = verificacao;
    const prazo = this.prazoDe(caminho, limiteMs);
    return new Promise((resolver) => {
      const espera: Espera = { resolver, limite: undefined };
      espera.limite = this.relogio.setTimeout(() => {
        alvo.esperas.delete(espera);
        resolver({ estado: 'indisponivel', codigo: 'TEMPO_ESGOTADO' });
        this.log('info', 'sonda.tempo-esgotado');
        this.aposMudanca(processo);
      }, prazo);
      alvo.esperas.add(espera);
    });
  }

  /**
   * O prazo do pedido. No artefato de teste, a pasta "lenta" (D-128) ganha a demora que a sonda vai esperar antes de
   * verificá-la. A variável só é lida dentro do `if`: no uso diário o ramo some do código, com o nome dela (I14).
   */
  private prazoDe(caminho: string, limiteMs: number): number {
    if (__MIMIC_TESTE__) {
      const base = this.opcoes.ambienteBase?.() ?? process.env;
      return prazoDaVerificacao(caminho, limiteMs, lerPastasLentas(base.MIMIC_TESTE_PASTAS_LENTAS));
    }
    return limiteMs;
  }

  /** Encerra a sonda agora (fechamento do Mimic). Pedidos em andamento devolvem INESPERADO. Um pedido depois disso sobe outra. */
  encerrar(): void {
    this.desarmarOciosidade();
    const processo = this.atual;
    if (!processo) return;
    this.resolverTodas(processo, { estado: 'indisponivel', codigo: 'INESPERADO' });
    this.descartar(processo, 'sonda.encerrada');
  }

  /** Faz o fechamento do Mimic encerrar a sonda. */
  instalarEncerramento(app: Pick<App, 'on'>): void {
    app.on('before-quit', () => this.encerrar());
  }

  estado(): EstadoDaSonda {
    const processos: EstadoDaSonda['processos'] = [];
    for (const filho of this.encerrando) if (filho.pid !== undefined) processos.push({ pid: filho.pid, encerrando: true });
    if (this.atual?.filho.pid !== undefined) processos.push({ pid: this.atual.filho.pid, encerrando: false });
    return { processos, mensagensEnviadas: this.mensagensEnviadas };
  }

  /** Só no artefato de teste: o PATH e o UV_THREADPOOL_SIZE que a sonda recebeu. */
  diagnosticoDoAmbiente(): Promise<{ path: string; threadpool: string }> {
    if (!__MIMIC_TESTE__) return Promise.reject(new Error('diagnóstico só no artefato de teste'));
    this.desarmarOciosidade();
    const processo = this.garantirProcesso();
    if (!processo) return Promise.reject(new Error('a sonda não subiu'));
    return new Promise((resolver) => {
      processo.diagnosticos.push((dados) => {
        resolver(dados);
        this.aposMudanca(processo);
      });
      this.enviar(processo, { tipo: 'diagnostico' });
    });
  }

  private garantirProcesso(): Processo | undefined {
    if (this.atual) return this.atual;
    const caminho = this.opcoes.caminhoSonda ?? join(__dirname, 'sonda.cjs');
    const base = this.opcoes.ambienteBase?.() ?? process.env;
    const env: Record<string, string> = {};
    for (const [chave, valor] of Object.entries(base)) if (valor !== undefined) env[chave] = valor;
    // Qualquer grafia de UV_THREADPOOL_SIZE herdada sai; vale a da sonda.
    for (const chave of Object.keys(env)) if (chave.toUpperCase() === 'UV_THREADPOOL_SIZE') delete env[chave];
    env.UV_THREADPOOL_SIZE = LINHAS_DO_THREADPOOL;
    let filho: UtilityProcess;
    try {
      filho = utilityProcess.fork(caminho, [], { serviceName: 'mimic-sonda', stdio: 'ignore', env });
    } catch {
      this.log('erro', 'sonda.nao-subiu');
      return undefined;
    }
    const processo: Processo = { filho, pronto: false, fila: [], porCaminho: new Map(), porId: new Map(), diagnosticos: [] };
    this.atual = processo;
    filho.on('message', (dados: unknown) => this.aoReceber(processo, dados));
    filho.once('exit', (codigo) => this.aoSair(processo, codigo));
    filho.once('spawn', () => this.log('info', 'sonda.iniciada', { pid: filho.pid ?? 0 }));
    return processo;
  }

  private enviar(processo: Processo, mensagem: MensagemASonda): void {
    if (!processo.pronto) {
      processo.fila.push(mensagem);
      return;
    }
    try {
      processo.filho.postMessage(mensagem);
    } catch {
      // A sonda saiu: o `exit` resolve as esperas.
    }
  }

  private aoReceber(processo: Processo, dados: unknown): void {
    const analise = RespostaDaSonda.safeParse(dados);
    if (!analise.success) {
      this.log('erro', 'sonda.mensagem-invalida');
      return;
    }
    const resposta = analise.data;
    switch (resposta.tipo) {
      case 'pronto': {
        processo.pronto = true;
        const fila = processo.fila.splice(0);
        for (const mensagem of fila) this.enviar(processo, mensagem);
        break;
      }
      case 'resultado': {
        const verificacao = processo.porId.get(resposta.id);
        if (!verificacao) return;
        this.esquecer(processo, verificacao);
        for (const espera of verificacao.esperas) {
          this.relogio.clearTimeout(espera.limite);
          espera.resolver(resposta.resultado);
        }
        verificacao.esperas.clear();
        this.aposMudanca(processo);
        break;
      }
      case 'diagnostico':
        for (const entregar of processo.diagnosticos.splice(0)) entregar({ path: resposta.path, threadpool: resposta.threadpool });
        break;
      case 'recusada':
        this.log('erro', 'sonda.recusada', { estado: resposta.motivo });
        break;
    }
  }

  /**
   * Depois de uma resposta ou de um prazo estourado: sem nenhum pedido em andamento, ou a sonda tem verificação presa (todas as
   * esperas dela estouraram) e é descartada, ou fica ociosa e encerra em 30 s.
   */
  private aposMudanca(processo: Processo): void {
    if (this.atual !== processo) return;
    const emAndamento = [...processo.porId.values()].some((v) => v.esperas.size > 0) || processo.diagnosticos.length > 0;
    if (emAndamento) return;
    if (processo.porId.size > 0) {
      this.descartar(processo, 'sonda.descartada');
      return;
    }
    this.armarOciosidade(processo);
  }

  private armarOciosidade(processo: Processo): void {
    this.desarmarOciosidade();
    this.ociosidade = this.relogio.setTimeout(() => {
      this.ociosidade = undefined;
      if (this.atual === processo) this.descartar(processo, 'sonda.ociosa');
    }, OCIOSA_MS);
  }

  private desarmarOciosidade(): void {
    if (this.ociosidade === undefined) return;
    this.relogio.clearTimeout(this.ociosidade);
    this.ociosidade = undefined;
  }

  private esquecer(processo: Processo, verificacao: Verificacao): void {
    processo.porId.delete(verificacao.id);
    if (processo.porCaminho.get(verificacao.caminho) === verificacao) processo.porCaminho.delete(verificacao.caminho);
  }

  /** Mata o processo (a chamada presa no kernel pode segurá-lo um pouco: ele fica em `encerrando` até sair). */
  private descartar(processo: Processo, codigo: string): void {
    if (this.atual === processo) this.atual = undefined;
    this.desarmarOciosidade();
    this.encerrando.add(processo.filho);
    this.log('info', codigo, { pid: processo.filho.pid ?? 0 });
    processo.filho.kill();
  }

  private resolverTodas(processo: Processo, resultado: ResultadoDaVerificacao): void {
    for (const verificacao of processo.porId.values()) {
      for (const espera of verificacao.esperas) {
        this.relogio.clearTimeout(espera.limite);
        espera.resolver(resultado);
      }
      verificacao.esperas.clear();
    }
    processo.porId.clear();
    processo.porCaminho.clear();
  }

  /** A sonda saiu (descartada, ociosa ou caída): quem ainda esperava por ela recebe INESPERADO. */
  private aoSair(processo: Processo, codigo: number | undefined): void {
    this.encerrando.delete(processo.filho);
    const caiu = this.atual === processo;
    if (caiu) {
      this.atual = undefined;
      this.desarmarOciosidade();
      this.log('erro', 'sonda.caiu', { estado: String(codigo ?? -1) });
    }
    this.resolverTodas(processo, { estado: 'indisponivel', codigo: 'INESPERADO' });
    processo.diagnosticos.splice(0);
  }

  private log(nivel: 'info' | 'erro', codigo: string, dados: DadosDeLog = {}): void {
    try {
      registrar({ nivel, origem: 'sonda', codigo, dados });
    } catch {
      // Falha de log nunca muda o resultado da verificação.
    }
  }
}
