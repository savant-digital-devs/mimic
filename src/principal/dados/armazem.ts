import { mkdir, open, readFile, readdir, rename, rm } from 'node:fs/promises';
import { dirname, basename, join } from 'node:path';
import type { z } from 'zod';
import type { CodigoErro } from '../../compartilhado/erros';
import { codigoDeErroDeDisco, resultadoDeErroDeDisco } from '../arquivos/erro-de-disco';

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

export interface OpcoesDoArmazem<T> {
  disco?: DiscoDoArmazem;
  /** Relógio dos nomes das cópias `.corrompido`. */
  agora?: () => Date;
  /** Espera entre tentativas (EBUSY e EPERM). Os testes passam uma espera imediata. */
  esperar?: (ms: number) => Promise<void>;
  /** Atraso que funde as alterações antes de gravar. */
  atrasoMs?: number;
  /**
   * Saneamento entre arquivos, aplicado depois do esquema e antes de decidir se regrava: o que ele corrige já sai limpo na primeira
   * gravação (arquivo e `.bak`). Recebe e devolve os caminhos descartados.
   */
  sanear?: (valor: T, descartados: string[]) => { valor: T; descartados: string[] };
}

/** Resultado da leitura. `descartados`: caminhos (como `projetos[2].cor`) cujo valor lido foi trocado ou tirado; nunca o valor. */
export interface Leitura<T> {
  valor: T;
  aviso?: AvisoDoArmazem;
  /**
   * Código do contrato para o `<motivo>` do aviso (nunca o texto da exceção): com `ilegivel`, a falha de leitura; com
   * `reiniciado`, a falha ao guardar a cópia `.corrompido` (o armazém fica bloqueado, D-138 (5)). Ausente nos outros casos.
   */
  motivo?: CodigoErro;
  descartados: string[];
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

/** Nome de campo que entra no caminho; outro (vindo do disco, talvez enorme ou hostil) vira `?`. */
const CAMPO_SIMPLES = /^[A-Za-z_][A-Za-z0-9_]{0,63}$/;
const juntar = (caminho: string, campo: string): string => {
  const nome = CAMPO_SIMPLES.test(campo) ? campo : '?';
  return caminho === '' ? nome : `${caminho}.${nome}`;
};
const JANELA_DE_CASAMENTO = 64;
const mesmoId = (a: unknown, b: unknown): boolean => eObjetoSimples(a) && eObjetoSimples(b) && Object.hasOwn(a, 'id') && a.id === b.id;

/**
 * Acrescenta a `saida` os caminhos em que o valor lido (`bruto`) difere do resultado do esquema (`lido`): valor trocado pelo
 * padrão, campo tirado, elemento de lista tirado. Campo ausente no bruto e preenchido pelo esquema não conta: nada do disco
 * foi perdido. Só caminhos, nunca valores.
 */
function compararCampos(bruto: unknown, lido: unknown, caminho: string, saida: string[]): void {
  if (iguais(bruto, lido)) return;
  if (Array.isArray(bruto) && Array.isArray(lido)) {
    compararListas(bruto, lido, caminho, saida);
    return;
  }
  if (eObjetoSimples(bruto) && eObjetoSimples(lido)) {
    for (const campo of Object.keys(bruto)) {
      if (Object.hasOwn(lido, campo)) compararCampos(bruto[campo], lido[campo], juntar(caminho, campo), saida);
      else saida.push(juntar(caminho, campo));
    }
    return;
  }
  saida.push(caminho === '' ? '?' : caminho);
}

/**
 * Listas: o esquema só tira elementos (lista tolerante), então os índices do resultado andam atrás dos do bruto. Cada elemento do
 * resultado é casado com o primeiro do bruto, dentro da folga de elementos tirados, que for igual a ele; senão, com o primeiro de
 * mesmo `id`; senão, com o próximo. Os pulados são os tirados e aparecem pelo índice do bruto.
 */
function compararListas(bruto: unknown[], lido: unknown[], caminho: string, saida: string[]): void {
  let folga = bruto.length - lido.length;
  if (folga < 0) {
    bruto.forEach((item, i) => compararCampos(item, lido[i], `${caminho}[${i}]`, saida));
    return;
  }
  let j = 0;
  for (let i = 0; i < bruto.length; i += 1) {
    if (j >= lido.length) {
      saida.push(`${caminho}[${i}]`);
      continue;
    }
    if (folga > 0) {
      // Janela limitada: um arquivo hostil com milhares de elementos inválidos não deixa a comparação quadrática.
      const candidatos = Array.from({ length: Math.min(folga, JANELA_DE_CASAMENTO) + 1 }, (_, k) => i + k);
      const par = candidatos.find((k) => iguais(bruto[k], lido[j])) ?? candidatos.find((k) => mesmoId(bruto[k], lido[j])) ?? i;
      for (; i < par; i += 1, folga -= 1) saida.push(`${caminho}[${i}]`);
    }
    compararCampos(bruto[i], lido[j], `${caminho}[${i}]`, saida);
    j += 1;
  }
}

type Analise<T> =
  | { tipo: 'ok'; valor: T; extras: Record<string, unknown>; migrou: boolean; versaoOriginal: number; sujo: boolean; descartados: string[] }
  | { tipo: 'mais-nova' }
  | { tipo: 'invalido' };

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
  private readonly sanear: OpcoesDoArmazem<T>['sanear'];
  private readonly base: string;
  private valor: T;
  /** Campos do arquivo que o esquema não conhece: voltam intactos na próxima gravação. */
  private extras: Record<string, unknown> = {};
  private bloqueado = false;
  private pendente = false;
  private relogio: NodeJS.Timeout | undefined;
  private fila: Promise<void> = Promise.resolve();
  private readonly ouvintes: ((motivo: CodigoErro) => void)[] = [];
  private readonly ouvintesDeGravacao: (() => void)[] = [];

  constructor(
    private readonly arquivo: string,
    private readonly esquema: z.ZodType<T>,
    private readonly padrao: T,
    private readonly versaoAtual: number,
    private readonly migracoes: Record<number, (antigo: unknown) => unknown>,
    opcoes: OpcoesDoArmazem<T> = {},
  ) {
    this.sanear = opcoes.sanear;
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

  /** Chamado a cada gravação boa do arquivo (não do `.bak` nem das cópias): quem avisou a falha sabe que ela passou. */
  aoGravar(fn: () => void): void {
    this.ouvintesDeGravacao.push(fn);
  }

  async ler(): Promise<Leitura<T>> {
    await this.disco.criarPasta(dirname(this.arquivo)).catch(() => undefined);
    await this.disco.apagar(this.temporario()).catch(() => undefined);

    let bytes: Buffer | undefined;
    try {
      bytes = await this.lerComTentativas(this.arquivo);
    } catch (erro) {
      this.bloqueado = true;
      this.valor = this.padrao;
      return { valor: this.valor, aviso: 'ilegivel', motivo: await codigoDeErroDeDisco(erro), descartados: [] };
    }
    if (bytes === undefined) {
      this.valor = this.padrao;
      return { valor: this.valor, descartados: [] };
    }

    const analise = this.analisar(bytes);
    if (analise.tipo === 'ok') {
      this.adotar(analise);
      if (analise.migrou) await this.migrarGravando(analise, bytes);
      else if (analise.sujo) await this.gravarAgora();
      else await this.gravarAtomico(`${this.arquivo}.bak`, bytes);
      return { valor: this.valor, descartados: analise.descartados };
    }

    if (analise.tipo === 'mais-nova') return this.lerComoVersaoMaisNova();

    // Inválido: tenta a cópia da última leitura boa. Ausente é undefined; preso ou ilegível nas 3 tentativas lança.
    let bak: Buffer | undefined;
    try {
      bak = await this.lerComTentativas(`${this.arquivo}.bak`);
    } catch (erro) {
      // A única cópia recuperável está inacessível agora: nada é gravado por cima de nenhum dos dois arquivos.
      this.bloqueado = true;
      this.valor = this.padrao;
      this.extras = {};
      return { valor: this.valor, aviso: 'ilegivel', motivo: await codigoDeErroDeDisco(erro), descartados: [] };
    }
    const doBak = bak === undefined ? undefined : this.analisar(bak);
    if (bak !== undefined && doBak?.tipo === 'ok') {
      this.adotar(doBak);
      // A cópia de versão anterior também vale para o .bak: regravar arquivo e .bak migrados apagaria a única versão antiga.
      if (doBak.migrou) await this.migrarGravando(doBak, bak);
      else await this.gravarAgora();
      return { valor: this.valor, aviso: 'recuperado', descartados: doBak.descartados };
    }
    if (doBak?.tipo === 'mais-nova') {
      // A última leitura boa é de uma versão mais nova: o .bak nunca pode ser regravado (CA-G.9). Guarda o principal inválido
      // e segue como versão mais nova, bloqueado.
      await this.guardarCorrompido(bytes);
      return this.lerComoVersaoMaisNova();
    }

    // Sem a cópia .corrompido o original inválido não pode ser sobrescrito: bloqueia (nada será salvo) e devolve o código da
    // falha como motivo; a partida avisa com o texto de dados ilegíveis, sem a falha de gravação junto (D-138 (5)).
    const falhaDaCopia = await this.guardarCorrompido(bytes);
    if (falhaDaCopia !== null) this.bloqueado = true;
    this.valor = this.padrao;
    this.extras = {};
    return { valor: this.valor, aviso: 'reiniciado', ...(falhaDaCopia === null ? {} : { motivo: falhaDaCopia }), descartados: [] };
  }

  /** Dados de uma versão que este Mimic não conhece: nunca regravar nada. Vale a cópia da versão conhecida, se houver. */
  private async lerComoVersaoMaisNova(): Promise<Leitura<T>> {
    this.bloqueado = true;
    const copia = await this.lerComTentativas(`${this.base}.v${this.versaoAtual}.json`).catch(() => undefined);
    const daCopia = copia === undefined ? undefined : this.analisar(copia);
    if (daCopia?.tipo === 'ok') {
      this.adotar(daCopia);
      return { valor: this.valor, aviso: 'versao-mais-nova', descartados: daCopia.descartados };
    }
    this.valor = this.padrao;
    this.extras = {};
    return { valor: this.valor, aviso: 'versao-mais-nova', descartados: [] };
  }

  /** A cópia da versão anterior vem antes de qualquer gravação. Sem ela nada é tocado, e a falha é avisada (o armazém bloqueia). */
  private async migrarGravando(analise: Extract<Analise<T>, { tipo: 'ok' }>, bytesOriginais: Buffer): Promise<void> {
    const copiou = await this.gravarAtomico(`${this.base}.v${analise.versaoOriginal}.json`, bytesOriginais, true);
    if (copiou) await this.gravarAgora();
    else this.bloqueado = true;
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

  /**
   * Há alteração que ainda não foi ao disco (esperando o atraso, numa gravação que falhou, ou chegada durante uma gravação).
   * Armazém bloqueado nunca grava: nada pendente.
   */
  get temPendente(): boolean {
    return this.pendente && !this.bloqueado;
  }

  async descarregar(): Promise<void> {
    if (this.relogio !== undefined) {
      clearTimeout(this.relogio);
      this.relogio = undefined;
    }
    await this.enfileirarGravacao();
  }

  /**
   * Apaga o arquivo, o `.bak`, as cópias de versão (`.v<N>`) e as de arquivo corrompido, cancelando a gravação pendente: o que
   * ainda não foi ao disco não recria nada. Com o armazém bloqueado (versão mais nova ou ilegível) não toca arquivo nenhum.
   * O valor em memória fica como está. Falha ao apagar um arquivo não impede apagar os outros.
   */
  async esvaziar(): Promise<void> {
    if (this.bloqueado) return;
    if (this.relogio !== undefined) {
      clearTimeout(this.relogio);
      this.relogio = undefined;
    }
    this.pendente = false;
    // Depois de uma gravação em andamento: ela já escolheu o que escrever e terminaria por recriar o arquivo.
    this.fila = this.fila.then(async () => {
      const pasta = dirname(this.arquivo);
      const nome = basename(this.base);
      const prefixo = `${nome}.`;
      const eCopia = (n: string): boolean => {
        const sufixo = n.startsWith(prefixo) ? n.slice(prefixo.length).replace(/\.tmp$/, '') : '';
        return /^v\d+\.json$/.test(sufixo) || /^corrompido-.+\.json$/.test(sufixo);
      };
      const copias = (await this.disco.listar(pasta).catch(() => [] as string[])).filter(eCopia);
      const alvos = [this.arquivo, `${this.arquivo}.bak`, this.temporario(), `${this.arquivo}.bak.tmp`, ...copias.map((n) => join(pasta, n))];
      for (const alvo of alvos) await this.disco.apagar(alvo).catch(() => undefined);
    });
    await this.fila;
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
    const gravado = await this.gravarAtomicoOuErro(destino, bytes);
    if (gravado.ok) return true;
    if (avisar) await this.avisarFalha(gravado.erro);
    return false;
  }

  /** O mesmo que `gravarAtomico`, devolvendo o erro da última tentativa em vez de avisar. */
  private async gravarAtomicoOuErro(destino: string, bytes: Buffer): Promise<{ ok: true } | { ok: false; erro: unknown }> {
    const temporario = destino === this.arquivo ? this.temporario() : `${destino}.tmp`;
    let ultimo: unknown;
    try {
      await this.disco.criarPasta(dirname(destino));
      await this.disco.escrever(temporario, bytes);
      for (let tentativa = 1; tentativa <= TENTATIVAS; tentativa += 1) {
        try {
          await this.disco.renomear(temporario, destino);
          if (destino === this.arquivo) this.avisarGravacao();
          return { ok: true };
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
    return { ok: false, erro: ultimo };
  }

  private avisarGravacao(): void {
    for (const ouvinte of this.ouvintesDeGravacao) {
      try {
        ouvinte();
      } catch {
        // Quem ouve não muda o resultado da gravação.
      }
    }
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

    const validado = this.validar(atual);
    if (validado === undefined) return { tipo: 'invalido' };
    const extras: Record<string, unknown> = {};
    for (const [chave, conteudo] of Object.entries(atual)) if (!Object.hasOwn(validado, chave)) extras[chave] = conteudo;
    const doEsquema: string[] = [];
    compararCampos(atual, { ...extras, ...validado }, '', doEsquema);
    let valor = validado;
    let descartados = doEsquema;
    if (this.sanear !== undefined) ({ valor, descartados } = this.sanear(validado, doEsquema));
    const migrou = declarada < this.versaoAtual;
    const sujo = !iguais({ ...extras, ...valor, versaoEsquema: this.versaoAtual }, atual);
    return { tipo: 'ok', valor, extras, migrou, versaoOriginal: declarada, sujo, descartados };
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

  /** Devolve `null` quando a cópia foi gravada, senão o código do contrato da falha (não avisa os ouvintes de gravação). */
  private async guardarCorrompido(bytes: Buffer): Promise<CodigoErro | null> {
    const data = this.agora().toISOString().replaceAll(':', '-').replaceAll('.', '-');
    // O nome da data não leva ":" nem outro caractere que o Windows recuse.
    const gravado = await this.gravarAtomicoOuErro(`${this.base}.corrompido-${data}.json`, bytes);
    // Pelo `resultadoDeErroDeDisco`: o errno da cópia vai ao log (D-133 (5)), como numa falha de gravação avisada.
    // `resultadoDeErroDeDisco` sempre devolve falha; o `ok: false` só estreita o tipo.
    const resultado = gravado.ok ? null : await resultadoDeErroDeDisco(gravado.erro);
    const falhou = resultado?.ok === false ? resultado.erro.codigo : null;
    try {
      const prefixo = `${basename(this.base)}.corrompido-`;
      const copias = (await this.disco.listar(dirname(this.arquivo))).filter((n) => n.startsWith(prefixo) && n.endsWith('.json')).sort();
      for (const antiga of copias.slice(0, Math.max(0, copias.length - MAXIMO_DE_COPIAS_CORROMPIDAS))) {
        await this.disco.apagar(join(dirname(this.arquivo), antiga));
      }
    } catch {
      // Limpar as cópias antigas é conforto; a leitura já tem o que precisa.
    }
    return falhou;
  }
}

