// D-277: as contas de IA no disco. O registro (`contas.json` na pasta de dados do Mimic) guarda só id, provedor, apelido,
// se a pasta é própria do Mimic e qual conta o Kaiser usa; nenhum token. O login de cada conta fica onde o próprio programa
// o grava: a conta do sistema em `~/.claude` (com o perfil em `~/.claude.json`) ou `~/.codex`; as outras em
// `<dados>\contas\<id>`, que o Mimic passa ao programa por CLAUDE_CONFIG_DIR ou CODEX_HOME. Daqui o token só sai para o
// módulo de rede; nada do conteúdo dos arquivos vai ao log.
import { mkdir, readFile, rm, stat } from 'node:fs/promises';
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { IdDaConta, IdDoProvedor, LIMITE_DO_APELIDO, type IdDoProvedor as Provedor } from '../../compartilhado/contas/contrato';
import { registrar } from '../log/log';

export const ARQUIVO_DAS_CONTAS = 'contas.json';
/** O perfil do Claude Code (`.claude.json`) guarda o histórico dos projetos e passa fácil de alguns MiB. */
const TETO_DO_PERFIL = 64 * 1_048_576;
const TETO_DO_LOGIN = 1_048_576;

export interface ContaSalva {
  id: string;
  provedor: Provedor;
  apelido: string;
  /** A pasta é `<dados>\contas\<id>`, criada pelo Mimic; senão é a conta do sistema. */
  propria: boolean;
}

export interface RegistroDeContas {
  contas: ContaSalva[];
  /** A conta que o Kaiser usa, por provedor. */
  ativas: Partial<Record<Provedor, string>>;
}

/** O que o login guardado diz. O token não sai do principal. */
export interface LoginLido {
  token: string;
  /** O id da conta no provedor (o Codex manda no cabeçalho), quando há. */
  contaDoProvedor: string | null;
  expiraEm: number | null;
  email: string | null;
  plano: string | null;
}

const vazio = (): RegistroDeContas => ({ contas: [], ativas: {} });

function contaValida(valor: unknown): ContaSalva | null {
  if (typeof valor !== 'object' || valor === null) return null;
  const { id, provedor, apelido, propria } = valor as Record<string, unknown>;
  if (!IdDaConta.safeParse(id).success || !IdDoProvedor.safeParse(provedor).success) return null;
  if (typeof apelido !== 'string' || apelido.length === 0 || apelido.length > LIMITE_DO_APELIDO || typeof propria !== 'boolean') return null;
  return { id: id as string, provedor: provedor as Provedor, apelido, propria };
}

export interface ArquivoDasContas {
  ler(): RegistroDeContas;
  gravar(registro: RegistroDeContas): void;
}

/** Arquivo ilegível vale como vazio; gravação atômica (temporário e renomear). */
export function criarArquivoDasContas(pastaDados: string): ArquivoDasContas {
  const arquivo = join(pastaDados, ARQUIVO_DAS_CONTAS);
  return {
    ler() {
      try {
        const dados = JSON.parse(readFileSync(arquivo, 'utf8')) as { contas?: unknown; ativas?: unknown };
        const contas = Array.isArray(dados.contas) ? dados.contas.map(contaValida).filter((c): c is ContaSalva => c !== null) : [];
        const ativas: RegistroDeContas['ativas'] = {};
        if (typeof dados.ativas === 'object' && dados.ativas !== null) {
          for (const [provedor, id] of Object.entries(dados.ativas)) {
            if (IdDoProvedor.safeParse(provedor).success && typeof id === 'string' && contas.some((c) => c.id === id)) ativas[provedor as Provedor] = id;
          }
        }
        return { contas, ativas };
      } catch {
        return vazio();
      }
    },
    gravar(registro) {
      try {
        const temporario = `${arquivo}.tmp`;
        writeFileSync(temporario, JSON.stringify(registro), 'utf8');
        renameSync(temporario, arquivo);
      } catch {
        registrar({ nivel: 'aviso', origem: 'contas', codigo: 'contas.registro_nao_gravado' });
      }
    },
  };
}

/** A pasta própria de uma conta criada pelo Mimic. O id já passou pelo esquema (letras, números e hífen). */
export const pastaPropria = (pastaDados: string, id: string): string => join(pastaDados, 'contas', id);

export async function criarPastaPropria(pastaDados: string, id: string): Promise<string> {
  const pasta = pastaPropria(pastaDados, id);
  await mkdir(pasta, { recursive: true });
  return pasta;
}

export async function apagarPastaPropria(pastaDados: string, id: string): Promise<void> {
  if (!IdDaConta.safeParse(id).success) return;
  await rm(pastaPropria(pastaDados, id), { recursive: true, force: true });
}

async function lerJson(arquivo: string, teto: number): Promise<Record<string, unknown> | null> {
  try {
    if ((await stat(arquivo)).size > teto) return null;
    const dados = JSON.parse(await readFile(arquivo, 'utf8')) as unknown;
    return typeof dados === 'object' && dados !== null && !Array.isArray(dados) ? (dados as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

const texto = (valor: unknown): string | null => (typeof valor === 'string' && valor.length > 0 ? valor : null);
const objeto = (valor: unknown): Record<string, unknown> | null => (typeof valor === 'object' && valor !== null && !Array.isArray(valor) ? (valor as Record<string, unknown>) : null);

/** O nome do plano do Claude pelo tipo de assinatura e pela faixa de limite (`default_claude_max_5x` vira "Max 5x"). */
export function planoDoClaude(assinatura: string | null, faixa: string | null): string | null {
  if (assinatura === null) return null;
  const multiplo = faixa?.match(/(\d+)x$/)?.[1];
  const nome = assinatura.charAt(0).toUpperCase() + assinatura.slice(1);
  return assinatura === 'max' && multiplo ? `${nome} ${multiplo}x` : nome;
}

/** O nome do plano do ChatGPT (`plus` vira "Plus"). */
export const planoDoChatGpt = (plano: string | null): string | null => (plano === null ? null : plano.charAt(0).toUpperCase() + plano.slice(1));

/** O conteúdo de um JWT, sem conferir assinatura: serve só para mostrar e-mail e plano que o próprio login gravou. */
export function conteudoDoJwt(jwt: string): Record<string, unknown> | null {
  const parte = jwt.split('.')[1];
  if (!parte) return null;
  try {
    return objeto(JSON.parse(Buffer.from(parte, 'base64url').toString('utf8')));
  } catch {
    return null;
  }
}

/**
 * O login guardado de uma conta, ou `null` se não há. `perfilDoSistema` é o `.claude.json` da conta do sistema (fica na
 * pasta pessoal, fora de `~/.claude`); nas contas próprias ele fica dentro da pasta da conta.
 */
export async function lerLogin(provedor: Provedor, pasta: string, perfilDoSistema: string | null): Promise<LoginLido | null> {
  if (provedor === 'claude') {
    const credenciais = objeto((await lerJson(join(pasta, '.credentials.json'), TETO_DO_LOGIN))?.claudeAiOauth);
    const token = texto(credenciais?.accessToken);
    if (!credenciais || token === null) return null;
    const perfil = objeto((await lerJson(perfilDoSistema ?? join(pasta, '.claude.json'), TETO_DO_PERFIL))?.oauthAccount);
    const expiraEm = typeof credenciais.expiresAt === 'number' ? credenciais.expiresAt : null;
    return { token, contaDoProvedor: null, expiraEm, email: texto(perfil?.emailAddress), plano: planoDoClaude(texto(credenciais.subscriptionType), texto(credenciais.rateLimitTier)) };
  }
  const tokens = objeto((await lerJson(join(pasta, 'auth.json'), TETO_DO_LOGIN))?.tokens);
  const token = texto(tokens?.access_token);
  if (!tokens || token === null) return null;
  const identidade = conteudoDoJwt(texto(tokens.id_token) ?? '');
  const autorizacao = objeto(identidade?.['https://api.openai.com/auth']);
  const acesso = conteudoDoJwt(token);
  const expiraEm = typeof acesso?.exp === 'number' ? acesso.exp * 1000 : null;
  return {
    token,
    contaDoProvedor: texto(tokens.account_id) ?? texto(autorizacao?.chatgpt_account_id),
    expiraEm,
    email: texto(identidade?.email),
    plano: planoDoChatGpt(texto(autorizacao?.chatgpt_plan_type)),
  };
}
