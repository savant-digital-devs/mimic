import { open, readdir, stat, unlink, type FileHandle } from 'node:fs/promises';
import { join } from 'node:path';
import { LIMITE_DE_LINKS_RESOLVIDOS, type LinkDoItem, type TipoDeItem } from '../../compartilhado/arvore/contrato';
import { caminhoExato, caminhoRealNativo, estaDentro, normalizarParaExibicao } from './canonico';
import { validarRelativo } from './confinar';
import { falha, ok, type Resultado } from '../../compartilhado/erros';
import { resultadoDeErroDeDisco } from './erro-de-disco';

/**
 * Pontos de injeção só para teste. `aoAbrir` roda entre a validação e a abertura (é onde o teste troca uma pasta por
 * uma junção); `depoisDeAbrir` roda logo depois da abertura e antes da reconferência (é onde o teste restaura a pasta
 * ou injeta uma falha). Só as funções deste módulo recebem esse parâmetro; nenhum manipulador de IPC o repassa, e o que vem da
 * interface (projetoId + pastaId + relativo) nunca o carrega.
 */
export interface OpcoesDeTeste {
  aoAbrir?: () => void | Promise<void>;
  depoisDeAbrir?: () => void | Promise<void>;
}

export interface EntradaDeListagem {
  nome: string;
  tipo: TipoDeItem;
  /** Marca de link (D-147); `nao` para o que não é link simbólico nem junção. */
  link: LinkDoItem;
}

/** Resolução de links na listagem (D-147, emenda 1 da auditoria): lote paralelo, prazo por link e orçamento do conjunto. */
const LINKS_AO_MESMO_TEMPO = 16;
const PRAZO_POR_LINK_MS = 300;
const ORCAMENTO_DOS_LINKS_MS = 1000;

const foraDoProjeto = <T>() => falha<T>('FORA_DO_PROJETO', 'O caminho resolve para fora da pasta do projeto.');

/** Caminho real do que existe em `caminho`, ou o motivo de não existir. */
async function resolverReal(caminho: string): Promise<{ real: string } | { erro: unknown }> {
  try {
    return { real: await caminhoRealNativo(caminho) };
  } catch (erro) {
    return { erro };
  }
}

/**
 * Reconferência sobre o objeto ABERTO. O Node não oferece o caminho real a partir de um descritor no Windows,
 * então a prova é por identidade: o caminho real que o sistema dá ao nome tem de estar dentro do projeto e
 * apontar para o mesmo arquivo do identificador aberto (volume e número de arquivo iguais). Se a pasta foi
 * trocada por uma junção antes da abertura, o nome resolve para fora; se for trocada depois, a identidade
 * diverge. Em ambos os casos recusa. A janela restante (trocar e voltar entre as duas leituras) exigiria um
 * invasor com escrita na pasta do projeto, fora do modelo de ameaça.
 */
async function confirmarDentro(identificador: FileHandle, caminho: string, raiz: string): Promise<Resultado<string>> {
  const aberto = await identificador.stat({ bigint: true });
  const resolvido = await resolverReal(caminho);
  if ('erro' in resolvido) return foraDoProjeto();
  if (!estaDentro(raiz, caminhoExato(resolvido.real))) return foraDoProjeto();
  const porNome = await stat(resolvido.real, { bigint: true });
  if (porNome.ino !== aberto.ino || porNome.dev !== aberto.dev) return foraDoProjeto();
  return ok(resolvido.real);
}

/** Antes de abrir nada: a pasta tem de existir e resolver para dentro do projeto. */
async function pastaDentro(pasta: string, raiz: string): Promise<Resultado<string>> {
  const resolvido = await resolverReal(pasta);
  if ('erro' in resolvido) return resultadoDeErroDeDisco(resolvido.erro);
  if (!estaDentro(raiz, caminhoExato(resolvido.real))) return foraDoProjeto();
  return ok(resolvido.real);
}

/**
 * A raiz precisa ser caminho absoluto (unidade ou UNC); texto vazio, relativo ou `C:` virariam o diretório de trabalho.
 * É resolvida pelo sistema como o alvo, para os dois lados compararem a caixa gravada em disco, sem dobrar caixa.
 */
async function resolverRaiz(raizReal: string): Promise<Resultado<string>> {
  if (typeof raizReal !== 'string' || !/^(?:[a-zA-Z]:[\\/]|\\\\[^\\/?.])/.test(raizReal)) {
    return falha('ENTRADA_INVALIDA', 'A raiz do projeto precisa ser um caminho absoluto.');
  }
  const resolvida = await resolverReal(raizReal);
  if ('erro' in resolvida) return resultadoDeErroDeDisco(resolvida.erro);
  return ok(caminhoExato(resolvida.real));
}

export async function lerNoProjeto(
  raizReal: string,
  relativo: string,
  opcoes: OpcoesDeTeste = {},
): Promise<Resultado<{ bytes: Uint8Array; caminhoReal: string }>> {
  const valido = validarRelativo(relativo);
  if (!valido.ok) return valido;
  const raizOk = await resolverRaiz(raizReal);
  if (!raizOk.ok) return raizOk;
  const chaveRaiz = raizOk.valor;
  const caminho = join(raizReal, valido.valor);
  let identificador: FileHandle | undefined;
  try {
    await opcoes.aoAbrir?.();
    identificador = await open(caminho, 'r');
    await opcoes.depoisDeAbrir?.();
    const confirmado = await confirmarDentro(identificador, caminho, chaveRaiz);
    if (!confirmado.ok) return confirmado;
    if ((await identificador.stat()).isDirectory()) return falha('ENTRADA_INVALIDA', 'O caminho é uma pasta, não um arquivo.');
    const bytes = new Uint8Array(await identificador.readFile());
    return ok({ bytes, caminhoReal: normalizarParaExibicao(confirmado.valor) });
  } catch (e) {
    return resultadoDeErroDeDisco(e);
  } finally {
    await identificador?.close().catch(() => undefined);
  }
}

/**
 * Abre `relativo` para gravação sem truncar nem criar nada antes de confirmar que ele está dentro do projeto:
 * a abertura é `r+` (sem truncar) e a criação, `wx`; a truncagem só acontece em `gravar`, depois da confirmação.
 * Se o arquivo foi criado e a confirmação falha, o arquivo recém-criado é removido.
 */
export async function abrirParaGravarNoProjeto(
  raizReal: string,
  relativo: string,
  opcoes: OpcoesDeTeste = {},
): Promise<Resultado<{ gravar(bytes: Uint8Array): Promise<Resultado<void>>; fechar(): Promise<void> }>> {
  const valido = validarRelativo(relativo);
  if (!valido.ok) return valido;
  if (valido.valor === '') return falha('ENTRADA_INVALIDA', 'Caminho inválido: é a própria raiz.');
  const raizOk = await resolverRaiz(raizReal);
  if (!raizOk.ok) return raizOk;
  const chaveRaiz = raizOk.valor;
  const caminho = join(raizReal, valido.valor);
  let identificador: FileHandle | undefined;
  let criado = false;
  let entregue = false;
  try {
    const paiOk = await pastaDentro(join(caminho, '..'), chaveRaiz);
    if (!paiOk.ok) return paiOk;
    const existente = await resolverReal(caminho);
    if (!('erro' in existente) && !estaDentro(chaveRaiz, caminhoExato(existente.real))) return foraDoProjeto();
    await opcoes.aoAbrir?.();
    try {
      identificador = await open(caminho, 'r+');
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
      identificador = await open(caminho, 'wx');
      criado = true;
    }
    await opcoes.depoisDeAbrir?.();
    const confirmado = await confirmarDentro(identificador, caminho, chaveRaiz);
    if (!confirmado.ok) return confirmado;
    if ((await identificador.stat()).isDirectory()) return falha('ENTRADA_INVALIDA', 'O caminho é uma pasta, não um arquivo.');
    const aberto = identificador;
    let fechado = false;
    entregue = true;
    return ok({
      async gravar(bytes: Uint8Array): Promise<Resultado<void>> {
        try {
          await aberto.truncate(0);
          await aberto.write(bytes, 0, bytes.length, 0);
          await aberto.sync();
          return ok(undefined);
        } catch (e) {
          return resultadoDeErroDeDisco(e);
        }
      },
      async fechar(): Promise<void> {
        if (fechado) return;
        fechado = true;
        await aberto.close().catch(() => undefined);
      },
    });
  } catch (e) {
    return resultadoDeErroDeDisco(e);
  } finally {
    // Qualquer saída sem entregar o handle (recusa, pasta, exceção): só remove o que ESTA chamada criou com `wx`.
    if (!entregue && identificador) {
      if (criado) await removerCriado(identificador, caminho);
      await identificador.close().catch(() => undefined);
    }
  }
}

/** Remove o arquivo que esta própria chamada acabou de criar (confere que o nome ainda aponta para o mesmo arquivo). */
async function removerCriado(identificador: FileHandle, caminho: string): Promise<void> {
  try {
    const aberto = await identificador.stat({ bigint: true });
    const resolvido = await resolverReal(caminho);
    if ('erro' in resolvido) return;
    const porNome = await stat(resolvido.real, { bigint: true });
    if (porNome.ino === aberto.ino && porNome.dev === aberto.dev) await unlink(resolvido.real);
  } catch {
    // Sem como remover: o arquivo vazio fica, mas nada foi gravado nele.
  }
}

type LinkResolvido = Pick<EntradaDeListagem, 'tipo' | 'link'>;

const NAO_CONFERIDO: LinkResolvido = { tipo: 'pasta', link: 'nao-conferido' };

/** Promessa que dá `null` passados `ms`, com o relógio limpável. */
function esperar(ms: number): { promessa: Promise<null>; limpar(): void } {
  let relogio: ReturnType<typeof setTimeout> | undefined;
  const promessa = new Promise<null>((resolver) => {
    relogio = setTimeout(() => resolver(null), ms);
  });
  return { promessa, limpar: () => clearTimeout(relogio) };
}

/**
 * Onde um link aponta: sem alvo → `quebrado`; alvo dentro da raiz → `dentro`, senão `fora`; o tipo é o do alvo, só por
 * metadado (`stat`). O conteúdo do alvo nunca é lido.
 */
async function resolverLink(caminho: string, chaveRaiz: string): Promise<LinkResolvido> {
  let alvo: string;
  try {
    alvo = caminhoExato(await caminhoRealNativo(caminho));
  } catch {
    return { tipo: 'outro', link: 'quebrado' };
  }
  const link: LinkDoItem = estaDentro(chaveRaiz, alvo) ? 'dentro' : 'fora';
  try {
    const info = await stat(alvo);
    return { tipo: info.isFile() ? 'arquivo' : info.isDirectory() ? 'pasta' : 'outro', link };
  } catch {
    return { tipo: 'outro', link: 'quebrado' };
  }
}

/**
 * Resolve até `LIMITE_DE_LINKS_RESOLVIDOS` links da pasta, no máximo `LINKS_AO_MESMO_TEMPO` de cada vez. Cada link tem
 * prazo próprio (`PRAZO_POR_LINK_MS`, cortado pelo que resta do orçamento do conjunto); estourou, ou o orçamento acabou,
 * o link fica `nao-conferido`. Nunca falha nem estoura o prazo da listagem: o pior caso é tudo `nao-conferido`.
 * A chamada presa continua ocupando uma linha do threadpool até o Windows desistir (risco aceito da D-105).
 */
async function resolverLinks(pasta: string, nomes: readonly string[], chaveRaiz: string): Promise<LinkResolvido[]> {
  const resolvidos: LinkResolvido[] = nomes.map(() => NAO_CONFERIDO);
  const quantos = Math.min(nomes.length, LIMITE_DE_LINKS_RESOLVIDOS);
  const inicio = Date.now();
  let proximo = 0;
  const trabalhador = async (): Promise<void> => {
    while (proximo < quantos) {
      const restante = ORCAMENTO_DOS_LINKS_MS - (Date.now() - inicio);
      if (restante <= 0) return;
      const indice = proximo++;
      const prazo = esperar(Math.min(PRAZO_POR_LINK_MS, restante));
      const resolvido = await Promise.race([resolverLink(join(pasta, nomes[indice] ?? ''), chaveRaiz), prazo.promessa]);
      prazo.limpar();
      if (resolvido !== null) resolvidos[indice] = resolvido;
    }
  };
  await Promise.all(Array.from({ length: Math.min(LINKS_AO_MESMO_TEMPO, quantos) }, trabalhador));
  return resolvidos;
}

export async function listarNoProjeto(
  raizReal: string,
  relativo: string,
  opcoes: OpcoesDeTeste = {},
): Promise<Resultado<EntradaDeListagem[]>> {
  const valido = validarRelativo(relativo);
  if (!valido.ok) return valido;
  const raizOk = await resolverRaiz(raizReal);
  if (!raizOk.ok) return raizOk;
  const chaveRaiz = raizOk.valor;
  const caminho = join(raizReal, valido.valor);
  let identificador: FileHandle | undefined;
  try {
    await opcoes.aoAbrir?.();
    identificador = await open(caminho, 'r');
    await opcoes.depoisDeAbrir?.();
    const confirmado = await confirmarDentro(identificador, caminho, chaveRaiz);
    if (!confirmado.ok) return confirmado;
    const entradas = await readdir(confirmado.valor, { withFileTypes: true });
    // A leitura foi por nome: reconfere que o identificador ainda é o mesmo antes de entregar a lista.
    const depois = await confirmarDentro(identificador, caminho, chaveRaiz);
    if (!depois.ok) return depois;
    // Links (link simbólico ou junção) por último, sobre a pasta já confirmada; o teto vale por chamada (D-147).
    const nomesDosLinks = entradas.filter((e) => e.isSymbolicLink()).map((e) => e.name);
    const links = nomesDosLinks.length > 0 ? await resolverLinks(depois.valor, nomesDosLinks, chaveRaiz) : [];
    let proximoLink = 0;
    return ok(
      entradas.map((e): EntradaDeListagem => {
        if (e.isSymbolicLink()) return { nome: e.name, ...(links[proximoLink++] ?? NAO_CONFERIDO) };
        return { nome: e.name, tipo: e.isFile() ? 'arquivo' : e.isDirectory() ? 'pasta' : 'outro', link: 'nao' };
      }),
    );
  } catch (e) {
    return resultadoDeErroDeDisco(e);
  } finally {
    await identificador?.close().catch(() => undefined);
  }
}
