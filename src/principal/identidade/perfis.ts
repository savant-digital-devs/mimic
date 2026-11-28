// Leitor do `perfis.conf` (R-17.14): formato de git-config, só leitura. `lerPerfis` é puro; o serviço abaixo relê o arquivo
// quando ele muda, valida o `ghdir` de cada perfil e entrega a pasta do `gh` da conta (R-17.12). Nome, e-mail, `ghdir` e
// login nunca vão ao log (RG-4): o log leva só códigos e contagens.
import { win32 } from 'node:path';
import type { MotivoDePerfil, Perfil } from '../../compartilhado/identidade';
import type { EventoDeLog } from '../log/log';

export const TAMANHO_MAXIMO_DO_ARQUIVO = 64 * 1024;
export const TAMANHO_MAXIMO_DO_VALOR = 200;

// eslint-disable-next-line no-control-regex -- é justamente o caractere de controle que o perfil não pode ter
const CONTROLE = /[\u0000-\u001f\u007f]/u;

interface Rascunho {
  nome: string;
  linhaDoPerfil: number;
  valores: Map<string, { valor: string; linha: number }>;
  owners: Array<{ valor: string; linha: number }>;
}

/** Valor entre aspas (com `\"`, `\\`, `\n`, `\t`, `\b`) ou cru; o cru fica como está, para o `C:\tmp` de um `ghdir` não virar tabulação. */
function valorDe(bruto: string): string {
  const texto = bruto.trim();
  if (!texto.startsWith('"')) return texto;
  let saida = '';
  for (let i = 1; i < texto.length; i += 1) {
    const c = texto.charAt(i);
    if (c === '"') return saida;
    if (c === '\\' && i + 1 < texto.length) {
      i += 1;
      const e = texto.charAt(i);
      saida += e === 'n' ? '\n' : e === 't' ? '\t' : e === 'b' ? '\b' : e === '"' || e === '\\' ? e : `\\${e}`;
    } else saida += c;
  }
  return texto;
}

interface Analise {
  perfis: Array<{ perfil: Perfil; linhaDoGhdir: number }>;
  invalidos: MotivoDePerfil[];
}

/** Como `lerPerfis`, mais a linha do `ghdir` de cada perfil, para o serviço dizer onde recusou. */
export function analisarPerfis(texto: string): Analise {
  const rascunhos: Rascunho[] = [];
  let atual: Rascunho | null = null;
  texto.split(/\r\n|\n|\r/u).forEach((linhaCrua, indice) => {
    const linha = indice + 1;
    const t = linhaCrua.trim();
    if (t === '' || t.startsWith('#') || t.startsWith(';')) return;
    const secao = /^\[\s*perfil\s+"((?:[^"\\]|\\.)*)"\s*\]/iu.exec(t);
    if (secao) {
      const nome = (secao[1] ?? '').replace(/\\(.)/gu, '$1');
      atual = nome === '' ? null : { nome, linhaDoPerfil: linha, valores: new Map(), owners: [] };
      if (atual) rascunhos.push(atual);
      return;
    }
    if (t.startsWith('[')) {
      atual = null;
      return;
    }
    const chave = /^([A-Za-z][A-Za-z0-9-]*)\s*=(.*)$/u.exec(t);
    if (!atual || !chave) return;
    const nomeDaChave = (chave[1] ?? '').toLowerCase();
    const valor = valorDe(chave[2] ?? '');
    if (nomeDaChave === 'owner') {
      if (valor !== '') atual.owners.push({ valor, linha });
    } else if (['nome', 'email', 'ghuser', 'ghdir'].includes(nomeDaChave)) atual.valores.set(nomeDaChave, { valor, linha });
  });

  const perfis: Analise['perfis'] = [];
  const invalidos: MotivoDePerfil[] = [];
  const vistos = new Set<string>();
  for (const r of rascunhos) {
    if (vistos.has(r.nome)) {
      invalidos.push({ linha: r.linhaDoPerfil, campo: 'perfil', codigo: 'repetido' });
      continue;
    }
    vistos.add(r.nome);
    const nome = r.valores.get('nome');
    const email = r.valores.get('email');
    if (!email || email.valor === '') {
      invalidos.push({ linha: email?.linha ?? r.linhaDoPerfil, campo: 'email', codigo: 'sem-email' });
      continue;
    }
    let motivo: MotivoDePerfil | null = null;
    const outros: Array<readonly [string, { valor: string; linha: number } | undefined]> = [['perfil', { valor: r.nome, linha: r.linhaDoPerfil }], ['nome', nome], ['email', email], ['ghuser', r.valores.get('ghuser')], ...r.owners.map((o) => ['owner', o] as const)];
    for (const [campo, item] of outros) {
      if (!item) continue;
      if (CONTROLE.test(item.valor)) motivo = { linha: item.linha, campo, codigo: 'controle' };
      else if (item.valor.length > TAMANHO_MAXIMO_DO_VALOR) motivo = { linha: item.linha, campo, codigo: 'tamanho' };
      if (motivo) break;
    }
    if (!motivo && !/^[^@\s]+@[^@\s]+$/u.test(email.valor)) motivo = { linha: email.linha, campo: 'email', codigo: 'email-invalido' };
    if (motivo) {
      invalidos.push(motivo);
      continue;
    }
    const ghuser = r.valores.get('ghuser')?.valor ?? '';
    const ghdir = r.valores.get('ghdir');
    perfis.push({
      perfil: {
        nome: r.nome,
        nomeDoAutor: nome && nome.valor !== '' ? nome.valor : r.nome,
        email: email.valor,
        ghuser: ghuser === '' ? null : ghuser,
        ghdir: ghdir && ghdir.valor !== '' ? ghdir.valor : null,
        owners: r.owners.map((o) => o.valor),
      },
      linhaDoGhdir: ghdir?.linha ?? r.linhaDoPerfil,
    });
  }
  return { perfis, invalidos };
}

/** Lê o texto do `perfis.conf`: os válidos e o motivo (linha e campo, nunca o valor) de cada inválido. O `ghdir` ainda é o texto do arquivo. */
export function lerPerfis(texto: string): { perfis: Perfil[]; invalidos: MotivoDePerfil[] } {
  const { perfis, invalidos } = analisarPerfis(texto);
  return { perfis: perfis.map((p) => p.perfil), invalidos };
}

export type ResultadoDoGhdir = 'ok' | 'fora-do-usuario' | 'unc' | 'dispositivo' | 'reanalise' | 'inexistente' | 'em-projeto' | 'em-dados';

export interface ContextoDoGhdir {
  pastaDoUsuario: string;
  pastasDeProjeto: string[];
  pastaDeDados: string;
  /** Outras pastas do Mimic que também recusam um `ghdir` dentro delas (a `userData` do Electron, quando difere). */
  outrasPastasDoMimic?: string[];
  /** O caminho é ponto de reanálise (junção ou link simbólico). */
  eReanalise: boolean;
  existe: boolean;
}

const chaveDe = (caminho: string): string => win32.normalize(caminho).replace(/[\\/]+$/u, '').toLowerCase();
const dentroDe = (raiz: string, alvo: string): boolean => {
  const r = chaveDe(raiz);
  const a = chaveDe(alvo);
  return a === r || a.startsWith(`${r}\\`);
};

/** R-17.12: a pasta do `gh` só vale absoluta, local, dentro da pasta do usuário, sem reanálise, existente e fora de projeto e dos dados. */
export function validarGhdir(real: string, ctx: ContextoDoGhdir): ResultadoDoGhdir {
  const t = real.replace(/\//gu, '\\');
  if (/^\\\\\?\\unc\\/iu.test(t)) return 'unc';
  if (/^\\\\[?.]\\/u.test(t)) return 'dispositivo';
  if (t.startsWith('\\\\')) return 'unc';
  if (!/^[A-Za-z]:\\/u.test(t)) return 'fora-do-usuario';
  if (ctx.eReanalise) return 'reanalise';
  if (!dentroDe(ctx.pastaDoUsuario, t) || chaveDe(t) === chaveDe(ctx.pastaDoUsuario)) return 'fora-do-usuario';
  if ([ctx.pastaDeDados, ...(ctx.outrasPastasDoMimic ?? [])].some((p) => dentroDe(p, t))) return 'em-dados';
  if (ctx.pastasDeProjeto.some((p) => dentroDe(p, t))) return 'em-projeto';
  if (!ctx.existe) return 'inexistente';
  return 'ok';
}

/** Dono (minúsculas) do `origin` em HTTPS, `ssh://` ou `git@host:dono/repo`; nulo se a URL não tem a forma dono/repositório. */
export function donoDoRemoto(url: string): string | null {
  const m = /^(?:https?:\/\/(?:[^@/\s]+@)?|ssh:\/\/(?:[^@/\s]+@)?|[^@/:\s]+@)[^/:\s]+(?::\d+)?[/:]+([^/\s]+)\/[^/\s]+?(?:\.git)?\/?$/iu.exec(url.trim());
  return m?.[1] ? m[1].toLowerCase() : null;
}

/** O dono do remoto está entre os `owner` do perfil, sem diferenciar caixa. */
export function casaOwner(dono: string, owners: string[]): boolean {
  const d = dono.toLowerCase();
  return owners.some((o) => o.toLowerCase() === d);
}

export type LeituraDoArquivo = { tipo: 'ok'; bytes: Uint8Array } | { tipo: 'ausente' } | { tipo: 'ilegivel' };

export interface DependenciasDePerfis {
  caminho: string;
  lerArquivo(caminho: string): LeituraDoArquivo;
  /** Avisa quando o arquivo muda no disco; devolve o cancelamento. */
  observar(caminho: string, aoMudar: () => void): () => void;
  /** Se o caminho existe e o caminho real dele (todos os links e junções do caminho resolvidos). */
  inspecionarPasta(caminho: string): { existe: boolean; real: string };
  criarPasta(caminho: string): void;
  registrar(evento: EventoDeLog): void;
  pastaDeDados: string;
  /** Outras pastas do Mimic onde um `ghdir` é recusado como `em-dados`. */
  outrasPastasDoMimic?: string[];
  pastaDoUsuario: string;
  pastasDeProjeto(): string[];
}

export class ServicoDePerfis {
  private perfis: Perfil[] = [];
  private invalidosAtuais: MotivoDePerfil[] = [];
  private readonly ouvintes = new Set<() => void>();
  private readonly vazia: string;
  private ultimo = '';
  private ausente = true;

  constructor(private readonly deps: DependenciasDePerfis) {
    this.vazia = win32.join(deps.pastaDeDados, 'gh-vazio');
    try {
      deps.criarPasta(this.vazia);
    } catch {
      deps.registrar({ nivel: 'aviso', origem: 'identidade', codigo: 'gh-vazio-nao-criada' });
    }
    this.carregar();
    this.ultimo = this.assinatura();
    deps.observar(deps.caminho, () => this.reler());
  }

  lista(): Perfil[] {
    return this.perfis;
  }

  invalidos(): MotivoDePerfil[] {
    return this.invalidosAtuais;
  }

  caminho(): string {
    return this.deps.caminho;
  }

  /** O `perfis.conf` existia na última leitura ("Nenhum perfil encontrado em <caminho>" quando não, R-17.9). */
  existe(): boolean {
    return !this.ausente;
  }

  aoMudar(fn: () => void): () => void {
    this.ouvintes.add(fn);
    return () => this.ouvintes.delete(fn);
  }

  /** Relê o arquivo (ao abrir um diálogo de perfil, ou quando o disco avisa). */
  reler(): void {
    this.carregar();
    this.avisarSeMudou();
  }

  /** Revalida os `ghdir` quando os projetos abertos mudam: um que passou a ficar dentro de projeto aberto é recusado. */
  projetosMudaram(): void {
    this.reler();
  }

  /** A pasta vazia do Mimic (`<dados>\gh-vazio`): a conta de quem não pode ter conta nenhuma (o `gh` responde "sem login"). */
  pastaVazia(): string {
    return this.vazia;
  }

  /** `null` é a pasta padrão do `gh`; perfil inválido, sumido ou de nome desconhecido usa a pasta vazia do Mimic (falha fechada). */
  pastaDaConta(nome: string | null): string | null {
    if (nome === null) return null;
    const perfil = this.perfis.find((p) => p.nome === nome);
    if (!perfil) return this.vazia;
    // A pasta pode ter mudado no disco desde a leitura (apagada, ou trocada por uma junção): confere de novo no uso.
    return perfil.ghdir === null || this.veredito(perfil.ghdir) === 'ok' ? perfil.ghdir : this.vazia;
  }

  /** O caminho real decide: junção em qualquer ponto do caminho ou nome curto 8.3 fazem o real diferir do declarado (reanálise). */
  private veredito(normal: string): ResultadoDoGhdir {
    const local = /^[A-Za-z]:\\/u.test(normal);
    const { existe, real } = local ? this.deps.inspecionarPasta(normal) : { existe: false, real: normal };
    const alvo = existe ? real : normal;
    return validarGhdir(alvo, {
      pastaDoUsuario: this.deps.pastaDoUsuario,
      pastasDeProjeto: this.deps.pastasDeProjeto(),
      pastaDeDados: this.deps.pastaDeDados,
      outrasPastasDoMimic: this.deps.outrasPastasDoMimic ?? [],
      eReanalise: existe && chaveDe(real) !== chaveDe(normal),
      existe,
    });
  }

  private assinatura(): string {
    return JSON.stringify([this.perfis, this.invalidosAtuais]);
  }

  private avisarSeMudou(): void {
    const agora = this.assinatura();
    if (agora === this.ultimo) return;
    this.ultimo = agora;
    for (const fn of [...this.ouvintes]) fn();
  }

  private recusar(codigo: 'ilegivel' | 'arquivo-grande'): void {
    this.perfis = [];
    this.invalidosAtuais = [{ linha: 0, campo: 'arquivo', codigo }];
  }

  private carregar(): void {
    const leitura = this.deps.lerArquivo(this.deps.caminho);
    this.ausente = leitura.tipo === 'ausente';
    if (leitura.tipo === 'ausente') {
      this.perfis = [];
      this.invalidosAtuais = [];
      return;
    }
    if (leitura.tipo === 'ilegivel') return this.recusar('ilegivel');
    if (leitura.bytes.length > TAMANHO_MAXIMO_DO_ARQUIVO) return this.recusar('arquivo-grande');
    let texto: string;
    try {
      texto = new TextDecoder('utf-8', { fatal: true }).decode(leitura.bytes).replace(/^\uFEFF/u, '');
    } catch {
      return this.recusar('ilegivel');
    }
    if (texto.includes('\u0000')) return this.recusar('ilegivel');

    const { perfis, invalidos } = analisarPerfis(texto);
    const validos: Perfil[] = [];
    for (const { perfil, linhaDoGhdir } of perfis) {
      if (perfil.ghdir === null) {
        validos.push(perfil);
        continue;
      }
      const expandido = /^~(?=[\\/]|$)/u.test(perfil.ghdir) ? win32.join(this.deps.pastaDoUsuario, perfil.ghdir.slice(1)) : perfil.ghdir;
      const normal = win32.normalize(expandido.replace(/\//gu, '\\'));
      if (this.veredito(normal) === 'ok') validos.push({ ...perfil, ghdir: normal });
      else invalidos.push({ linha: linhaDoGhdir, campo: 'ghdir', codigo: 'ghdir-recusado' });
    }
    this.perfis = validos;
    this.invalidosAtuais = invalidos.sort((a, b) => a.linha - b.linha);
    this.deps.registrar({ nivel: invalidos.length > 0 ? 'aviso' : 'info', origem: 'identidade', codigo: 'perfis-lidos', dados: { estado: `${validos.length}/${invalidos.length}` } });
  }
}
