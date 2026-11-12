import { mkdir, open, readFile, readdir, rename, rm } from 'node:fs/promises';
import { dirname, basename, join } from 'node:path';
import type { z } from 'zod';
import type { CodigoErro } from '../../compartilhado/erros';
import { resultadoDeErroDeDisco } from '../arquivos/erro-de-disco';

export type AvisoDoArmazem = 'reiniciado' | 'recuperado' | 'versao-mais-nova' | 'ilegivel';

/** O disco visto pelo armazém. Os testes trocam partes dele para injetar EBUSY, EPERM e queda; nada disso chega por IPC. */
export interface DiscoDoArmazem {
  ler(caminho: string): Promise<Buffer>;
  /** Grava e sincroniza com o disco. */
  escrever(caminho: string, bytes: Buffer): Promise<void>;
  renomear(de: string, para: string): Promise<void>;
  apagar(caminho: string): Promise<void>;
  listar(pasta: string): Promise<string[]>;
  criarPasta(pasta: string): Promise<void>;
}

export const discoReal: DiscoDoArmazem = {
  ler: (caminho) => readFile(caminho),
  async escrever(caminho, bytes) {
    const arquivo = await open(caminho, 'w');
    try {
      await arquivo.writeFile(bytes);
      await arquivo.sync();
    } finally {
      await arquivo.close();
    }
  },
  renomear: (de, para) => rename(de, para),
  apagar: (caminho) => rm(caminho, { force: true }),
  listar: (pasta) => readdir(pasta),
  async criarPasta(pasta) {
    await mkdir(pasta, { recursive: true });
  },
};

export interface OpcoesDoArmazem {
  disco?: DiscoDoArmazem;
  /** Relógio dos nomes das cópias `.corrompido`. */
  agora?: () => Date;
  /** Espera entre tentativas (EBUSY e EPERM). Os testes passam uma espera imediata. */
  esperar?: (ms: number) => Promise<void>;
  /** Atraso que funde as alterações antes de gravar. */
  atrasoMs?: number;
}

const ATRASO_DA_GRAVACAO_MS = 500;
const TENTATIVAS = 3;
const MAXIMO_DE_COPIAS_CORROMPIDAS = 5;

const esperarDeVerdade = (ms: number) => new Promise<void>((resolver) => setTimeout(resolver, ms));

function eTransitorio(erro: unknown): boolean {
  const code = (erro as { code?: unknown } | null)?.code;
  return code === 'EBUSY' || code === 'EPERM';
}
function eAusente(erro: unknown): boolean {
  return (erro as { code?: unknown } | null)?.code === 'ENOENT';
}

function eObjetoSimples(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function iguais(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((item, i) => iguais(item, b[i]));
  if (eObjetoSimples(a) && eObjetoSimples(b)) {
    const chaves = Object.keys(a);
    return chaves.length === Object.keys(b).length && chaves.every((c) => Object.hasOwn(b, c) && iguais(a[c], b[c]));
  }
  return false;
}

type Analise<T> = { tipo: 'ok'; valor: T; extras: Record<string, unknown>; migrou: boolean; versaoOriginal: number; sujo: boolean } | { tipo: 'mais-nova' } | { tipo: 'invalido' };

/**
 * Um arquivo JSON versionado do Mimic: leitura com recuperação e migração, gravação atômica com atraso.
 * `<arquivo>.bak` guarda a última leitura boa; `<base>.v<N>.json` guarda a versão N antes de migrar; `<base>.corrompido-<data>.json`
 * guarda o que não deu para ler (no máximo 5). `<base>` é o caminho sem o `.json`.
 */
export class Armazem<T extends object> {
  private readonly disco: DiscoDoArmazem;
  private readonly agora: () => Date;
  private readonly esperar: (ms: number) => Promise<void>;
  private readonly atrasoMs: number;
  private readonly base: string;
  private valor: T;
  /** Campos do arquivo que o esquema não conhece: voltam intactos na próxima gravação. */
  private extras: Record<string, unknown> = {};
  private bloqueado = false;
  private pendente = false;
  private relogio: NodeJS.Timeout | undefined;
  private fila: Promise<void> = Promise.resolve();
  private readonly ouvintes: ((motivo: CodigoErro) => void)[] = [];

  constructor(
    private readonly arquivo: string,
    private readonly esquema: z.ZodType<T>,
    private readonly padrao: T,
    private readonly versaoAtual: number,
    private readonly migracoes: Record<number, (antigo: unknown) => unknown>,
    opcoes: OpcoesDoArmazem = {},
  ) {
    this.disco = opcoes.disco ?? discoReal;
    this.agora = opcoes.agora ?? (() => new Date());
    this.esperar = opcoes.esperar ?? esperarDeVerdade;
    this.atrasoMs = opcoes.atrasoMs ?? ATRASO_DA_GRAVACAO_MS;
    this.base = this.arquivo.replace(/\.json$/i, '');
    this.valor = padrao;
  }

  aoFalharGravacao(fn: (motivo: CodigoErro) => void): void {
    this.ouvintes.push(fn);
  }

  async ler(): Promise<{ valor: T; aviso?: AvisoDoArmazem }> {
    await this.disco.criarPasta(dirname(this.arquivo)).catch(() => undefined);
    await this.disco.apagar(this.temporario()).catch(() => undefined);

    let bytes: Buffer | undefined;
    try {
      bytes = await this.lerComTentativas(this.arquivo);
    } catch {
      this.bloqueado = true;
      this.valor = this.padrao;
      return { valor: this.valor, aviso: 'ilegivel' };
    }
    if (bytes === undefined) {
      this.valor = this.padrao;
      return { valor: this.valor };
    }

    const analise = this.analisar(bytes);
    if (analise.tipo === 'ok') {
      this.adotar(analise);
      if (analise.migrou) {
        // A cópia da versão anterior vem antes de qualquer gravação. Sem ela o arquivo não é tocado.
        const copiou = await this.gravarAtomico(`${this.base}.v${analise.versaoOriginal}.json`, bytes);
        if (copiou) await this.gravarAgora();
        else this.bloqueado = true;
      } else if (analise.sujo) {
        await this.gravarAgora();
      } else {
        await this.gravarAtomico(`${this.arquivo}.bak`, bytes);
      }
      return { valor: this.valor };
    }

    if (analise.tipo === 'mais-nova') {
      // Dados de uma versão que este Mimic não conhece: nunca regravar. Vale a cópia da versão conhecida, se houver.
      this.bloqueado = true;
      const copia = await this.lerComTentativas(`${this.base}.v${this.versaoAtual}.json`).catch(() => undefined);
      const daCopia = copia === undefined ? undefined : this.analisar(copia);
      if (daCopia?.tipo === 'ok') this.adotar(daCopia);
      else this.valor = this.padrao;
      return { valor: this.valor, aviso: 'versao-mais-nova' };
    }

    // Inválido: tenta a cópia da última leitura boa. Ausente é undefined; preso ou ilegível nas 3 tentativas lança.
    let bak: Buffer | undefined;
    try {
      bak = await this.lerComTentativas(`${this.arquivo}.bak`);
    } catch {
      // A única cópia recuperável está inacessível agora: nada é gravado por cima de nenhum dos dois arquivos.
      this.bloqueado = true;
      this.valor = this.padrao;
      this.extras = {};
      return { valor: this.valor, aviso: 'ilegivel' };
    }
    const doBak = bak === undefined ? undefined : this.analisar(bak);
    if (doBak?.tipo === 'ok') {
      this.adotar(doBak);
      await this.gravarAgora();
      return { valor: this.valor, aviso: 'recuperado' };
    }

    // Sem a cópia .corrompido o original inválido não pode ser sobrescrito.
    if (!(await this.guardarCorrompido(bytes))) this.bloqueado = true;
    this.valor = this.padrao;
    this.extras = {};
    return { valor: this.valor, aviso: 'reiniciado' };
  }

  alterar(fn: (v: T) => T): void {
    this.valor = fn(this.valor);
    if (this.bloqueado) return;
    this.pendente = true;
    this.relogio ??= setTimeout(() => {
      this.relogio = undefined;
      void this.enfileirarGravacao();
    }, this.atrasoMs);
  }

  async descarregar(): Promise<void> {
    if (this.relogio !== undefined) {
      clearTimeout(this.relogio);
      this.relogio = undefined;
    }
    await this.enfileirarGravacao();
  }

  private temporario(): string {
    return `${this.arquivo}.tmp`;
  }

  private adotar(analise: Extract<Analise<T>, { tipo: 'ok' }>): void {
    this.valor = analise.valor;
    this.extras = analise.extras;
  }

  private enfileirarGravacao(): Promise<void> {
    this.fila = this.fila.then(() => this.gravarPendente());
    return this.fila;
  }

  private async gravarPendente(): Promise<void> {
    if (!this.pendente || this.bloqueado) return;
    this.pendente = false;
    const gravou = await this.gravarAtomico(this.arquivo, this.serializar(), true);
    if (!gravou) this.pendente = true;
  }

  /** Grava já, sem atraso, o valor corrente (usada na leitura: migração, saneamento e recuperação). */
  private async gravarAgora(): Promise<void> {
    const bytes = this.serializar();
    if (await this.gravarAtomico(this.arquivo, bytes, true)) await this.gravarAtomico(`${this.arquivo}.bak`, bytes);
  }

  private serializar(): Buffer {
    return Buffer.from(`${JSON.stringify({ ...this.extras, ...this.valor, versaoEsquema: this.versaoAtual }, null, 2)}\n`, 'utf8');
  }

  /** Temporário + renomear, com até 3 tentativas quando o arquivo está em uso. Devolve se gravou; avisa os ouvintes só se `avisar`. */
  private async gravarAtomico(destino: string, bytes: Buffer, avisar = false): Promise<boolean> {
    const temporario = destino === this.arquivo ? this.temporario() : `${destino}.tmp`;
    let ultimo: unknown;
    try {
      await this.disco.criarPasta(dirname(destino));
      await this.disco.escrever(temporario, bytes);
      for (let tentativa = 1; tentativa <= TENTATIVAS; tentativa += 1) {
        try {
          await this.disco.renomear(temporario, destino);
          return true;
        } catch (erro) {
          ultimo = erro;
          if (!eTransitorio(erro) || tentativa === TENTATIVAS) break;
          await this.esperar(50 * tentativa);
        }
      }
    } catch (erro) {
      ultimo = erro;
    }
    await this.disco.apagar(temporario).catch(() => undefined);
    if (avisar) await this.avisarFalha(ultimo);
    return false;
  }

  private async avisarFalha(erro: unknown): Promise<void> {
    const resultado = await resultadoDeErroDeDisco(erro);
    if (resultado.ok) return;
    for (const ouvinte of this.ouvintes) {
      try {
        ouvinte(resultado.erro.codigo);
      } catch {
        // Quem ouve não muda o resultado da gravação.
      }
    }
  }

  /** Lê com até 3 tentativas em EBUSY e EPERM. Ausente devolve undefined; qualquer outra falha lança. */
  private async lerComTentativas(caminho: string): Promise<Buffer | undefined> {
    for (let tentativa = 1; ; tentativa += 1) {
      try {
        return await this.disco.ler(caminho);
      } catch (erro) {
        if (eAusente(erro)) return undefined;
        if (!eTransitorio(erro) || tentativa === TENTATIVAS) throw erro;
        await this.esperar(50 * tentativa);
      }
    }
  }

  private analisar(bytes: Buffer): Analise<T> {
    let bruto: unknown;
    try {
      const comBom = bytes.toString('utf8');
      const texto = comBom.charCodeAt(0) === 0xfeff ? comBom.slice(1) : comBom;
      bruto = JSON.parse(texto);
    } catch {
      return { tipo: 'invalido' };
    }
    if (!eObjetoSimples(bruto)) return { tipo: 'invalido' };
    const declarada = bruto.versaoEsquema ?? 0;
    if (typeof declarada !== 'number' || !Number.isInteger(declarada) || declarada < 0) return { tipo: 'invalido' };
    if (declarada > this.versaoAtual) return { tipo: 'mais-nova' };

    let atual: Record<string, unknown> = bruto;
    try {
      for (let versao = declarada; versao < this.versaoAtual; versao += 1) {
        const migrar = this.migracoes[versao];
        if (migrar === undefined) return { tipo: 'invalido' };
        const migrado = migrar(atual);
        if (!eObjetoSimples(migrado)) return { tipo: 'invalido' };
        atual = { ...migrado, versaoEsquema: versao + 1 };
      }
    } catch {
      return { tipo: 'invalido' };
    }

    const valor = this.validar(atual);
    if (valor === undefined) return { tipo: 'invalido' };
    const extras: Record<string, unknown> = {};
    for (const [chave, conteudo] of Object.entries(atual)) if (!Object.hasOwn(valor, chave)) extras[chave] = conteudo;
    const migrou = declarada < this.versaoAtual;
    const sujo = !iguais({ ...extras, ...valor, versaoEsquema: this.versaoAtual }, atual);
    return { tipo: 'ok', valor, extras, migrou, versaoOriginal: declarada, sujo };
  }

  /** Valida o objeto; campo de primeiro nível inválido volta ao valor padrão e os demais ficam. */
  private validar(objeto: Record<string, unknown>): T | undefined {
    const direto = this.esquema.safeParse(objeto);
    if (direto.success) return direto.data;
    const invalidos = new Set<string>();
    for (const problema of direto.error.issues) {
      const chave = problema.path[0];
      if (typeof chave !== 'string') return undefined;
      invalidos.add(chave);
    }
    const corrigido: Record<string, unknown> = { ...objeto };
    for (const chave of invalidos) {
      if (!Object.hasOwn(this.padrao, chave)) return undefined;
      corrigido[chave] = (this.padrao as Record<string, unknown>)[chave];
    }
    const segunda = this.esquema.safeParse(corrigido);
    return segunda.success ? segunda.data : undefined;
  }

  /** Devolve se a cópia foi gravada. */
  private async guardarCorrompido(bytes: Buffer): Promise<boolean> {
    const data = this.agora().toISOString().replaceAll(':', '-').replaceAll('.', '-');
    // O nome da data não leva ":" nem outro caractere que o Windows recuse.
    const gravou = await this.gravarAtomico(`${this.base}.corrompido-${data}.json`, bytes);
    try {
      const prefixo = `${basename(this.base)}.corrompido-`;
      const copias = (await this.disco.listar(dirname(this.arquivo))).filter((n) => n.startsWith(prefixo) && n.endsWith('.json')).sort();
      for (const antiga of copias.slice(0, Math.max(0, copias.length - MAXIMO_DE_COPIAS_CORROMPIDAS))) {
        await this.disco.apagar(join(dirname(this.arquivo), antiga));
      }
    } catch {
      // Limpar as cópias antigas é conforto; a leitura já tem o que precisa.
    }
    return gravou;
  }
}

