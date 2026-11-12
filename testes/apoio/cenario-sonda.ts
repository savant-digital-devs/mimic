// Cenário dos testes da sonda de pastas: roda DENTRO do processo principal do Electron (aberto por comElectron) e expõe,
// como funções exportadas, o que os testes precisam da Sonda. Tudo o que entra e sai é JSON; os tempos são medidos aqui
// dentro, no relógio do principal, para não somar o vaivém do canal com o Vitest.
import { EventEmitter } from 'node:events';
import { utilityProcess } from 'electron';
import { Sonda, type EstadoDaSonda, type Relogio } from '../../src/principal/projetos/sonda';
import { RespostaDaSonda } from '../../src/sonda/mensagens';
import type { ResultadoDaVerificacao } from '../../src/principal/arquivos/verificar-pasta';

/** Relógio falso: os prazos só andam quando o teste manda (`avancar`). */
class RelogioFalso implements Relogio {
  private agora = 0;
  private proximo = 1;
  private readonly alarmes = new Map<number, { quando: number; fn: () => void }>();

  setTimeout(fn: () => void, ms: number): unknown {
    const alca = this.proximo++;
    this.alarmes.set(alca, { quando: this.agora + ms, fn });
    return alca;
  }

  clearTimeout(alca: unknown): void {
    this.alarmes.delete(alca as number);
  }

  avancar(ms: number): void {
    const alvo = this.agora + ms;
    for (;;) {
      const vencido = [...this.alarmes.entries()].filter(([, a]) => a.quando <= alvo).sort((x, y) => x[1].quando - y[1].quando)[0];
      if (!vencido) break;
      this.alarmes.delete(vencido[0]);
      this.agora = vencido[1].quando;
      vencido[1].fn();
    }
    this.agora = alvo;
  }
}

let sonda: Sonda | undefined;
let relogioFalso: RelogioFalso | undefined;

function atual(): Sonda {
  if (!sonda) throw new Error('chame iniciar() antes');
  return sonda;
}

export function iniciar(opcoes: { mudas?: string[]; relogioFalso?: boolean } = {}): void {
  // Como o Mimic de teste receberia do ambiente: a sonda herda o ambiente do principal na hora em que sobe.
  process.env.MIMIC_TESTE_PASTAS_MUDAS = JSON.stringify(opcoes.mudas ?? []);
  relogioFalso = opcoes.relogioFalso ? new RelogioFalso() : undefined;
  sonda = new Sonda({ caminhoSonda: process.env.MIMIC_SONDA_CJS, ...(relogioFalso ? { relogio: relogioFalso } : {}) });
}

export async function verificar(caminho: string, limiteMs?: number): Promise<{ resultado: ResultadoDaVerificacao; ms: number }> {
  const inicio = performance.now();
  const resultado = await atual().verificar(caminho, limiteMs);
  return { resultado, ms: performance.now() - inicio };
}

/** Pede todas juntas (no mesmo instante) e mede cada uma a partir desse instante. */
export async function verificarJuntos(caminhos: string[]): Promise<{ resultado: ResultadoDaVerificacao; ms: number }[]> {
  const inicio = performance.now();
  return Promise.all(caminhos.map(async (caminho) => ({ resultado: await atual().verificar(caminho), ms: performance.now() - inicio })));
}

/**
 * Começa a verificação de `lento`, espera `atrasoMs` e verifica `rapido` enquanto a primeira está em andamento.
 * Devolve as duas, cada uma medida do próprio pedido.
 */
export async function verificarDurante(lento: string, rapido: string, atrasoMs: number): Promise<{ lento: { resultado: ResultadoDaVerificacao; ms: number }; rapido: { resultado: ResultadoDaVerificacao; ms: number } }> {
  const pedidoLento = verificar(lento);
  await new Promise((resolver) => setTimeout(resolver, atrasoMs));
  const rapidoFeito = await verificar(rapido);
  return { lento: await pedidoLento, rapido: rapidoFeito };
}

export function estado(): EstadoDaSonda {
  return atual().estado();
}

export function avancar(ms: number): void {
  if (!relogioFalso) throw new Error('iniciar sem relógio falso');
  relogioFalso.avancar(ms);
}

/** O ambiente que a sonda recebeu (PATH e UV_THREADPOOL_SIZE) e o PATH do principal, para comparar. */
export async function ambiente(): Promise<{ sonda: { path: string; threadpool: string }; principal: string }> {
  return { sonda: await atual().diagnosticoDoAmbiente(), principal: process.env.PATH ?? '' };
}

/** "Tentar de novo" repetido: `vezes` pedidos seguidos, cada um esperado, anotando os processos depois de cada um. */
export async function tentarDeNovo(caminho: string, vezes: number, limiteMs: number): Promise<{ codigos: string[]; vivosNaoEncerrando: number[]; pids: number[] }> {
  const codigos: string[] = [];
  const vivosNaoEncerrando: number[] = [];
  const pids = new Set<number>();
  for (let i = 0; i < vezes; i++) {
    const pedido = atual().verificar(caminho, limiteMs);
    for (const p of atual().estado().processos) pids.add(p.pid);
    vivosNaoEncerrando.push(atual().estado().processos.filter((p) => !p.encerrando).length);
    const resultado = await pedido;
    codigos.push(resultado.estado === 'indisponivel' ? resultado.codigo : 'disponivel');
    vivosNaoEncerrando.push(atual().estado().processos.filter((p) => !p.encerrando).length);
  }
  return { codigos, vivosNaoEncerrando, pids: [...pids] };
}

/**
 * Rajada: `vezes` pedidos sem esperar um pelo outro, com `intervaloMs` entre eles. `pids` são os processos não encerrando
 * vistos durante a rajada (um descartado antes dela, ainda saindo, não conta).
 */
export async function rajada(caminho: string, vezes: number, intervaloMs: number): Promise<{ codigos: string[]; maiorNaoEncerrando: number; pids: number[] }> {
  const pedidos: Promise<ResultadoDaVerificacao>[] = [];
  const pids = new Set<number>();
  let maiorNaoEncerrando = 0;
  const anotar = () => {
    const naoEncerrando = atual().estado().processos.filter((p) => !p.encerrando);
    for (const p of naoEncerrando) pids.add(p.pid);
    maiorNaoEncerrando = Math.max(maiorNaoEncerrando, naoEncerrando.length);
  };
  for (let i = 0; i < vezes; i++) {
    pedidos.push(atual().verificar(caminho));
    anotar();
    await new Promise((resolver) => setTimeout(resolver, intervaloMs));
  }
  const resultados = await Promise.all(pedidos);
  anotar();
  return { codigos: resultados.map((r) => (r.estado === 'indisponivel' ? r.codigo : 'disponivel')), maiorNaoEncerrando, pids: [...pids] };
}

/** Fecha o Mimic de mentira: um `app` falso recebe o before-quit e a sonda deve encerrar. */
export function simularBeforeQuit(): void {
  const appFalso = new EventEmitter();
  atual().instalarEncerramento(appFalso as unknown as Pick<Electron.App, 'on'>);
  appFalso.emit('before-quit', { preventDefault: () => undefined });
}

/** Sobe a sonda.cjs sozinha, manda uma mensagem crua e devolve o que ela respondeu em `esperaMs`. */
export async function mensagemCrua(mensagem: unknown, esperaMs = 1500): Promise<unknown[]> {
  const caminho = process.env.MIMIC_SONDA_CJS;
  if (!caminho) throw new Error('falta MIMIC_SONDA_CJS');
  const filho = utilityProcess.fork(caminho, [], { serviceName: 'mimic-sonda-crua', stdio: 'ignore' });
  const respostas: unknown[] = [];
  try {
    await new Promise<void>((resolver, rejeitar) => {
      const limite = setTimeout(() => rejeitar(new Error('a sonda crua não ficou pronta')), 15_000);
      filho.on('message', (dados: unknown) => {
        if ((dados as { tipo?: unknown }).tipo === 'pronto') {
          clearTimeout(limite);
          resolver();
        } else {
          respostas.push(dados);
        }
      });
    });
    filho.postMessage(mensagem);
    await new Promise((resolver) => setTimeout(resolver, esperaMs));
    return respostas;
  } finally {
    filho.kill();
  }
}

/** O lado do principal: a resposta passa no esquema? */
export function respostaAceita(resposta: unknown): boolean {
  return RespostaDaSonda.safeParse(resposta).success;
}

export function limpar(): void {
  sonda?.encerrar();
}
