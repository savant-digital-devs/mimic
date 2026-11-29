// O registro dos avisos (F-18, R-18.4 a R-18.6, D-316): decide o que, de cada consulta do GitHub, vira aviso, e guarda tudo em
// `notificacoes.json` pelo `Armazem`. Regras:
// - chave de cada evento = HMAC-SHA256(segredo, `login\0dono/nome\0pr\0tipo\0id`), tudo minúsculo menos o id, em base64url:
//   o id de uma verificação (`<oid>_<ESTADO>`) não diz a PR, por isso a chave leva conta, repositório, PR, tipo e id;
// - a conta é `contaChave` (HMAC de `conta\0login`, 22 caracteres): o login nunca vai a disco;
// - linha de base (tudo vira visto, nenhum aviso, marca = `data`): conta sem marca, marca de mais de 7 dias, ou segredo novo
//   / qualquer aviso do armazém no `carregar` (reiniciado, recuperado de um `.bak` talvez antigo, versão mais nova, ilegível):
//   aí as contas e as chaves recomeçam, e os avisos guardados ficam;
// - fora da linha de base, evento com data anterior à marca menos 10 minutos nunca vira aviso; verificações (sem data) só
//   pela chave (decisão 4); chave já vista só renova o `vistoEm`;
// - agrupamento: mesma conta, `dono/nome` e PR, com o evento até 5 minutos depois do `inicio` do aviso (pelo `quando`, ou pela
//   `data` da consulta sem ele), soma na contagem e volta a não lido; senão, aviso novo;
// - chaves sem uso há 30 dias saem, teto de 5.000; acima de 200 avisos sai o lido mais antigo, sem lido o mais antigo;
// - uma gravação (`alterar`) por chamada.
import { createHmac, randomBytes } from 'node:crypto';
import type { Armazem, AvisoDoArmazem } from '../dados/armazem';
import { MAXIMO_DE_AVISOS, MAXIMO_DE_CHAVES, NotificacoesPadrao, VERSAO_DO_AVISO, type AvisoGuardado, type Notificacoes } from '../dados/esquemas';
import type { EventoDoGithub } from './consulta-do-github';

const MINUTO = 60_000;
const DIA = 24 * 60 * MINUTO;
const FOLGA_DA_MARCA_MS = 10 * MINUTO;
const JANELA_DO_GRUPO_MS = 5 * MINUTO;
const MARCA_VENCIDA_MS = 7 * DIA;
const VALIDADE_DA_CHAVE_MS = 30 * DIA;

type AvisoDoGithub = Extract<AvisoGuardado, { tipo: 'github' }>;

export interface DependenciasDoRegistro {
  armazem: Pick<Armazem<Notificacoes>, 'ler' | 'alterar'>;
  segredo: { carregar(): Promise<{ segredo: Buffer; novo: boolean }> };
  agora(): number;
  idNovo(): string;
}

const iso = (ms: number): string => new Date(ms).toISOString();
const instanteValido = (ms: number): boolean => Number.isFinite(ms) && Number.isFinite(new Date(ms).getTime());

export class RegistroDeAvisos {
  private estado: Notificacoes = structuredClone(NotificacoesPadrao);
  private segredo: Buffer | null = null;
  private readonly ouvintes = new Set<() => void>();

  constructor(private readonly deps: DependenciasDoRegistro) {}

  async carregar(): Promise<void> {
    let aviso: AvisoDoArmazem | undefined;
    try {
      const lido = await this.deps.armazem.ler();
      this.estado = lido.valor;
      aviso = lido.aviso;
    } catch {
      this.estado = structuredClone(NotificacoesPadrao);
    }
    let novo: boolean;
    try {
      ({ segredo: this.segredo, novo } = await this.deps.segredo.carregar());
    } catch {
      this.segredo = randomBytes(32);
      novo = true;
    }
    // Segredo novo: as chaves e as contas guardadas foram calculadas com o antigo e não valem mais. Qualquer aviso do armazém:
    // o que veio pode ser antigo (o `.bak` é o da última leitura boa, a cópia `.v<N>` é de antes da versão mais nova) ou nada
    // (reiniciado, ilegível), e uma marca antiga com chaves perdidas repetiria avisos. Cada conta recomeça pela linha de base,
    // sem repetir os avisos antigos. Com o armazém bloqueado (versão mais nova, ilegível) o `alterar` não vai ao disco.
    if (novo || aviso !== undefined) {
      this.estado = { ...this.estado, contas: {}, chaves: {} };
      this.gravar();
    }
    this.avisar();
  }

  contaChave(login: string): string {
    return this.hmac(`conta\0${login.toLowerCase()}`).slice(0, 22);
  }

  aplicarConsulta(login: string, data: number, eventos: readonly EventoDoGithub[]): { novos: number; linhaDeBase: boolean } {
    if (this.segredo === null || !instanteValido(data)) return { novos: 0, linhaDeBase: false };
    const agora = this.deps.agora();
    const conta = this.contaChave(login);
    const anterior = this.estado.contas[conta];
    const marca = anterior === undefined ? Number.NaN : Date.parse(anterior.marca);
    const linhaDeBase = !Number.isFinite(marca) || data - marca > MARCA_VENCIDA_MS;

    const chaves = { ...this.estado.chaves };
    const avisos = [...this.estado.avisos];
    const guardados = new Set(this.estado.avisos.map((a) => a.id));
    let novos = 0;
    const comInstante = eventos.map((evento) => ({ evento, instante: evento.quando ?? data })).filter((e) => instanteValido(e.instante));
    if (linhaDeBase) {
      for (const { evento } of comInstante) chaves[this.chaveDoEvento(login, evento)] = agora;
    } else {
      // Em ordem de instante, para o agrupamento abrir cada aviso pelo evento mais antigo.
      comInstante.sort((a, b) => a.instante - b.instante);
      for (const { evento, instante } of comInstante) {
        const chave = this.chaveDoEvento(login, evento);
        if (chaves[chave] !== undefined) {
          chaves[chave] = agora;
          continue;
        }
        if (evento.quando !== null && evento.quando < marca - FOLGA_DA_MARCA_MS) continue;
        chaves[chave] = agora;
        novos += 1;
        this.agrupar(avisos, conta, evento, instante);
      }
    }

    const novaMarca = linhaDeBase ? data : Math.max(data, marca);
    this.estado = {
      ...this.estado,
      contas: { ...this.estado.contas, [conta]: { marca: iso(novaMarca), ultima: iso(agora) } },
      chaves: podarChaves(chaves, agora),
      // Os criados nesta chamada não saem pelo teto: `novos` sempre fala de avisos que existem.
      avisos: limitarAvisos(avisos, (a) => guardados.has(a.id)),
    };
    this.gravar();
    if (novos > 0) this.avisar();
    return { novos, linhaDeBase };
  }

  avisarVersao(versao: string): void {
    if (this.segredo === null || !VERSAO_DO_AVISO.test(versao)) return;
    const chave = this.hmac(`versao\0${versao}`);
    // O aviso guardado também conta: com o segredo novo a chave antiga não vale mais.
    if (this.estado.chaves[chave] !== undefined || this.estado.avisos.some((a) => a.tipo === 'versao' && a.versao === versao)) return;
    const agora = this.deps.agora();
    const aviso: AvisoGuardado = { id: this.deps.idNovo(), tipo: 'versao', versao, atualizado: iso(agora), lido: false };
    this.estado = {
      ...this.estado,
      chaves: podarChaves({ ...this.estado.chaves, [chave]: agora }, agora),
      avisos: limitarAvisos([...this.estado.avisos, aviso], (a) => a !== aviso),
    };
    this.gravar();
    this.avisar();
  }

  marcarLido(id: string): boolean {
    const aviso = this.estado.avisos.find((a) => a.id === id);
    if (aviso === undefined) return false;
    if (aviso.lido) return true;
    this.estado = { ...this.estado, avisos: this.estado.avisos.map((a) => (a.id === id ? { ...a, lido: true } : a)) };
    this.gravar();
    this.avisar();
    return true;
  }

  marcarTodos(): void {
    if (this.estado.avisos.every((a) => a.lido)) return;
    this.estado = { ...this.estado, avisos: this.estado.avisos.map((a) => (a.lido ? a : { ...a, lido: true })) };
    this.gravar();
    this.avisar();
  }

  avisos(): readonly AvisoGuardado[] {
    return this.estado.avisos;
  }

  aoMudar(fn: () => void): () => void {
    this.ouvintes.add(fn);
    return () => this.ouvintes.delete(fn);
  }

  private agrupar(avisos: AvisoGuardado[], conta: string, evento: EventoDoGithub, instante: number): void {
    const dono = evento.dono.toLowerCase();
    const nome = evento.nome.toLowerCase();
    for (let i = avisos.length - 1; i >= 0; i -= 1) {
      const aviso = avisos[i]!;
      if (aviso.tipo !== 'github' || aviso.contaChave !== conta || aviso.pr !== evento.pr) continue;
      if (aviso.dono.toLowerCase() !== dono || aviso.nome.toLowerCase() !== nome) continue;
      const inicio = Date.parse(aviso.inicio);
      if (instante < inicio || instante > inicio + JANELA_DO_GRUPO_MS) continue;
      avisos[i] = {
        ...aviso,
        contagens: { ...aviso.contagens, [evento.tipo]: (aviso.contagens[evento.tipo] ?? 0) + 1 },
        atualizado: iso(Math.max(Date.parse(aviso.atualizado), instante)),
        lido: false,
      };
      return;
    }
    const novo: AvisoDoGithub = {
      id: this.deps.idNovo(),
      tipo: 'github',
      contaChave: conta,
      dono: evento.dono,
      nome: evento.nome,
      pr: evento.pr,
      contagens: { [evento.tipo]: 1 },
      inicio: iso(instante),
      atualizado: iso(instante),
      lido: false,
    };
    avisos.push(novo);
  }

  private chaveDoEvento(login: string, evento: EventoDoGithub): string {
    const repositorio = `${evento.dono}/${evento.nome}`.toLowerCase();
    return this.hmac(`${login.toLowerCase()}\0${repositorio}\0${evento.pr}\0${evento.tipo.toLowerCase()}\0${evento.id}`);
  }

  private hmac(texto: string): string {
    if (this.segredo === null) throw new Error('registro dos avisos não carregado');
    return createHmac('sha256', this.segredo).update(texto, 'utf8').digest('base64url');
  }

  private gravar(): void {
    const valor = this.estado;
    this.deps.armazem.alterar(() => valor);
  }

  private avisar(): void {
    for (const ouvinte of [...this.ouvintes]) {
      try {
        ouvinte();
      } catch {
        // Quem ouve não muda o registro.
      }
    }
  }
}

/** Tira as chaves sem uso há 30 dias e, acima do teto, as de `vistoEm` mais antigo. */
function podarChaves(chaves: Record<string, number>, agora: number): Record<string, number> {
  const vivas = Object.entries(chaves).filter(([, visto]) => agora - visto <= VALIDADE_DA_CHAVE_MS);
  if (vivas.length > MAXIMO_DE_CHAVES) vivas.sort((a, b) => b[1] - a[1]).splice(MAXIMO_DE_CHAVES);
  return Object.fromEntries(vivas);
}

/**
 * Acima de 200 avisos sai o lido mais antigo; sem lido, o mais antigo (pelo `atualizado`), só entre os que `podeSair` aceita
 * (os de antes da chamada). Se só restarem os da chamada, sai o mais antigo deles.
 */
function limitarAvisos(avisos: AvisoGuardado[], podeSair: (aviso: AvisoGuardado) => boolean): AvisoGuardado[] {
  const lista = [...avisos];
  while (lista.length > MAXIMO_DE_AVISOS) {
    const elegiveis = lista.some(podeSair) ? lista.filter(podeSair) : lista;
    const candidatos = elegiveis.some((a) => a.lido) ? elegiveis.filter((a) => a.lido) : elegiveis;
    const maisAntigo = candidatos.reduce((a, b) => (Date.parse(b.atualizado) < Date.parse(a.atualizado) ? b : a));
    lista.splice(lista.indexOf(maisAntigo), 1);
  }
  return lista;
}
