// D-271: as personas e as skills que o Mimic mostra são os próprios arquivos do Claude Code: `.claude/agents/<nome>.md` e
// `.claude/skills/<nome>/SKILL.md`, na pasta do projeto ou na pasta global do Claude (`~/.claude`). O Mimic lê, grava e
// apaga só esses arquivos: o nome é validado pelo texto (letras minúsculas, números e hífen), e a pasta de destino no projeto
// tem de resolver para dentro da raiz (uma junção em `.claude` apontando para fora é recusada). Gravação atômica.
import { lstat, mkdir, readdir, readFile, realpath, rename, rm, rmdir, unlink, writeFile } from 'node:fs/promises';
import { join, relative, isAbsolute } from 'node:path';
import { falha, ok, type Resultado } from '../../compartilhado/erros';
import { resultadoDeErroDeDisco } from './erro-de-disco';

export const NOME_DO_ARQUIVO_DO_CLAUDE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const LIMITE_DO_NOME_DO_ARQUIVO_DO_CLAUDE = 64;
export const LIMITE_DO_TEXTO_DO_ARQUIVO_DO_CLAUDE = 100_000;
/** Quantos arquivos de cada tipo a listagem devolve por pasta (o resto fica de fora, em ordem alfabética). */
export const LIMITE_DA_LISTAGEM_DO_CLAUDE = 200;

export type TipoDoArquivoDoClaude = 'agente' | 'skill';
export type EscopoDoArquivoDoClaude = 'global' | 'projeto';

export interface ArquivoDoClaude {
  escopo: EscopoDoArquivoDoClaude;
  nome: string;
  texto: string;
  /** D-287: a foto da persona (`agents/avatares/<nome>.png|jpg|webp`), como `data:`. */
  avatar?: string;
}

/** D-287: tamanho máximo da foto da persona no disco; acima disso ela é ignorada. */
export const LIMITE_DO_AVATAR_EM_BYTES = 400_000;
const TIPOS_DO_AVATAR: readonly [string, string][] = [
  ['png', 'image/png'],
  ['jpg', 'image/jpeg'],
  ['jpeg', 'image/jpeg'],
  ['webp', 'image/webp'],
];

/** A foto da persona, se houver uma regular e pequena o bastante na pasta `avatares` ao lado dos agentes. */
async function lerAvatar(pastaDosAgentes: string, nome: string): Promise<string | undefined> {
  for (const [extensao, tipo] of TIPOS_DO_AVATAR) {
    const caminho = join(pastaDosAgentes, 'avatares', `${nome}.${extensao}`);
    try {
      const info = await lstat(caminho);
      if (!info.isFile() || info.size === 0 || info.size > LIMITE_DO_AVATAR_EM_BYTES) continue;
      return `data:${tipo};base64,${(await readFile(caminho)).toString('base64')}`;
    } catch {
      continue;
    }
  }
  return undefined;
}

const SUBPASTA: Record<TipoDoArquivoDoClaude, string> = { agente: 'agents', skill: 'skills' };

/** Onde mora o arquivo, relativo à pasta `.claude` escolhida. */
function partes(tipo: TipoDoArquivoDoClaude, nome: string): { pasta: string[]; arquivo: string[] } {
  return tipo === 'agente' ? { pasta: [SUBPASTA.agente], arquivo: [SUBPASTA.agente, `${nome}.md`] } : { pasta: [SUBPASTA.skill, nome], arquivo: [SUBPASTA.skill, nome, 'SKILL.md'] };
}

function nomeValido(nome: string): boolean {
  return nome.length <= LIMITE_DO_NOME_DO_ARQUIVO_DO_CLAUDE && NOME_DO_ARQUIVO_DO_CLAUDE.test(nome);
}

function dentro(raiz: string, caminho: string): boolean {
  const rel = relative(raiz.toLowerCase(), caminho.toLowerCase());
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
}

async function lerSeRegular(caminho: string): Promise<string | null> {
  try {
    const info = await lstat(caminho);
    if (!info.isFile() || info.size > LIMITE_DO_TEXTO_DO_ARQUIVO_DO_CLAUDE * 4) return null;
    return await readFile(caminho, 'utf8');
  } catch {
    return null;
  }
}

async function nomesNaPasta(pasta: string): Promise<{ nome: string; ehPasta: boolean; ehArquivo: boolean }[]> {
  try {
    const entradas = await readdir(pasta, { withFileTypes: true });
    return entradas.map((e) => ({ nome: e.name, ehPasta: e.isDirectory(), ehArquivo: e.isFile() })).sort((a, b) => a.nome.localeCompare(b.nome));
  } catch {
    return [];
  }
}

/**
 * Os arquivos de um tipo numa pasta `.claude`. Pasta que não existe é lista vazia; arquivo ilegível, grande demais, com nome
 * fora do formato ou que é atalho fica de fora sem erro (a tela mostra o que dá para mostrar).
 */
export async function listarArquivosDoClaude(pastaDoClaude: string, limite: string | null, tipo: TipoDoArquivoDoClaude, escopo: EscopoDoArquivoDoClaude): Promise<ArquivoDoClaude[]> {
  const base = join(pastaDoClaude, SUBPASTA[tipo]);
  const itens: ArquivoDoClaude[] = [];
  if (limite !== null) {
    try {
      if (!dentro(await realpath(limite), await realpath(base))) return itens;
    } catch {
      return itens;
    }
  }
  for (const entrada of await nomesNaPasta(base)) {
    if (itens.length >= LIMITE_DA_LISTAGEM_DO_CLAUDE) break;
    if (tipo === 'agente') {
      if (!entrada.ehArquivo || !entrada.nome.endsWith('.md')) continue;
      const nome = entrada.nome.slice(0, -3);
      if (!nomeValido(nome)) continue;
      const texto = await lerSeRegular(join(base, entrada.nome));
      if (texto === null) continue;
      const avatar = await lerAvatar(base, nome);
      itens.push({ escopo, nome, texto: texto.slice(0, LIMITE_DO_TEXTO_DO_ARQUIVO_DO_CLAUDE), ...(avatar ? { avatar } : {}) });
    } else {
      if (!entrada.ehPasta || !nomeValido(entrada.nome)) continue;
      const texto = await lerSeRegular(join(base, entrada.nome, 'SKILL.md'));
      if (texto !== null) itens.push({ escopo, nome: entrada.nome, texto: texto.slice(0, LIMITE_DO_TEXTO_DO_ARQUIVO_DO_CLAUDE) });
    }
  }
  return itens;
}

/**
 * Cria a pasta do arquivo dentro de `pastaDoClaude` e confere que ela resolve para dentro de `limite` (a raiz do projeto;
 * `null` na pasta global, que é da própria pessoa). Devolve o caminho real da pasta.
 */
async function prepararPasta(pastaDoClaude: string, subpastas: string[], limite: string | null): Promise<Resultado<string>> {
  const pasta = join(pastaDoClaude, ...subpastas);
  try {
    await mkdir(pasta, { recursive: true });
    const real = await realpath(pasta);
    if (limite !== null && !dentro(await realpath(limite), real)) return falha('FORA_DO_PROJETO', 'A pasta .claude do projeto aponta para fora dele.');
    return ok(real);
  } catch (erro) {
    return resultadoDeErroDeDisco(erro);
  }
}

/** Grava (cria ou substitui) o arquivo. `limite` é a raiz do projeto, ou `null` na pasta global. */
export async function gravarArquivoDoClaude(pastaDoClaude: string, limite: string | null, tipo: TipoDoArquivoDoClaude, nome: string, texto: string): Promise<Resultado<null>> {
  if (!nomeValido(nome)) return falha('ENTRADA_INVALIDA', 'Nome inválido: use letras minúsculas, números e hífen.');
  if (texto.length > LIMITE_DO_TEXTO_DO_ARQUIVO_DO_CLAUDE) return falha('ENTRADA_INVALIDA', 'Texto grande demais.');
  const { pasta } = partes(tipo, nome);
  const preparada = await prepararPasta(pastaDoClaude, pasta, limite);
  if (!preparada.ok) return preparada;
  const destino = join(preparada.valor, tipo === 'agente' ? `${nome}.md` : 'SKILL.md');
  const temporario = `${destino}.${process.pid}.tmp`;
  try {
    await writeFile(temporario, texto, 'utf8');
    await rename(temporario, destino);
    return ok(null);
  } catch (erro) {
    await unlink(temporario).catch(() => undefined);
    return resultadoDeErroDeDisco(erro);
  }
}

/**
 * Apaga o arquivo. Na skill, apaga o `SKILL.md` e a pasta só se ela ficar vazia: o que mais houver lá (scripts, modelos) é
 * da pessoa e não some por um clique.
 */
export async function apagarArquivoDoClaude(pastaDoClaude: string, limite: string | null, tipo: TipoDoArquivoDoClaude, nome: string): Promise<Resultado<null>> {
  if (!nomeValido(nome)) return falha('ENTRADA_INVALIDA', 'Nome inválido.');
  const { pasta, arquivo } = partes(tipo, nome);
  try {
    const real = await realpath(join(pastaDoClaude, ...pasta));
    if (limite !== null && !dentro(await realpath(limite), real)) return falha('FORA_DO_PROJETO', 'A pasta .claude do projeto aponta para fora dele.');
    const alvo = join(pastaDoClaude, ...arquivo);
    const info = await lstat(alvo);
    if (!info.isFile()) return falha('NAO_ENCONTRADO');
    await rm(alvo);
    if (tipo === 'skill') await rmdir(real).catch(() => undefined);
    return ok(null);
  } catch (erro) {
    if ((erro as NodeJS.ErrnoException).code === 'ENOENT') return falha('NAO_ENCONTRADO');
    return resultadoDeErroDeDisco(erro);
  }
}
