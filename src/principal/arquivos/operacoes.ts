import { open, readdir, readlink, stat, unlink, type FileHandle } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { LIMITE_DE_LINKS_RESOLVIDOS, type LinkDoItem, type TipoDeItem } from '../../compartilhado/arvore/contrato';
import { escondidoNaArvore, PADRAO_DO_TEMPORARIO } from '../../compartilhado/arvore/escondidos';
import { limparTemporariosOrfaos } from './temporarios-orfaos';
import { caminhoExato, caminhoRealNativo, estaDentro, normalizarParaExibicao } from './canonico';
import { validarRelativo } from './confinar';
import { falha, ok, type Resultado } from '../../compartilhado/erros';
import { resultadoDeErroDeDisco } from './erro-de-disco';
import { PRAZO_PADRAO_MS } from './prazo';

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
/** Folga entre o fim dos links e o prazo da listagem inteira, para o resto da resposta caber nele. */
const MARGEM_DA_LISTAGEM_MS = 200;

export const foraDoProjeto = <T>() => falha<T>('FORA_DO_PROJETO', 'O caminho resolve para fora da pasta do projeto.');

/** Caminho real do que existe em `caminho`, ou o motivo de não existir. */
export async function resolverReal(caminho: string): Promise<{ real: string } | { erro: unknown }> {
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
export async function confirmarDentro(identificador: FileHandle, caminho: string, raiz: string): Promise<Resultado<string>> {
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
export async function resolverRaiz(raizReal: string): Promise<Resultado<string>> {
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

/** Link para fora do projeto: pasta, sem conferir o alvo (ver `resolverLink`). */
const FORA: LinkResolvido = { tipo: 'pasta', link: 'fora' };

/**
 * Alvo textual de rede ou de dispositivo: começa por dois separadores (`\\servidor`, `//servidor`, `\\?\UNC\`, `\\.\`) ou
 * pelo prefixo NT `\??\`. A única exceção é o prefixo de caminho longo de unidade local (`\\?\C:\`, `\??\C:\`), que é disco
 * local. Só texto: nada aqui conecta.
 */
function alvoDeRedeOuDispositivo(alvo: string): boolean {
  const c = alvo.replace(/\//g, '\\');
  if (/^\\(?:\\\?|\?\?)\\[a-zA-Z]:(?:\\|$)/.test(c)) return false;
  return c.startsWith('\\\\') || c.startsWith('\\??\\');
}

/**
 * Onde um link aponta, sem tocar a rede nem o disco de fora antes de saber:
 * 1. `readlink` lê o alvo gravado no próprio link (não segue nem conecta; numa junção devolve o alvo). Erro → `quebrado`.
 * 2. Alvo de rede ou de dispositivo, cru ou depois de resolvido textualmente contra a pasta do link → `fora`, sem
 *    `realpath` nem `stat` (um `\\servidor` fora do ar travaria a chamada até o Windows desistir).
 * 3. Os demais: caminho real pelo sistema, como antes. Sem alvo → `quebrado`; fora da raiz → `fora`, também sem `stat`.
 *    Dentro → o tipo do alvo, só por metadado (`stat`).
 * O conteúdo do alvo nunca é lido.
 *
 * O tipo de `fora` é sempre `pasta`: no Windows o Node não distingue junção nem link de diretório sem seguir o link (o
 * `lstat` e o `Dirent` de um link só dizem "link"), e a junção, o link mais comum aqui, sempre aponta para pasta. A pasta
 * de fora mostra "Fora do projeto" ao abrir (D-147).
 */
async function resolverLink(caminho: string, chaveRaiz: string): Promise<LinkResolvido> {
  let alvoGravado: string;
  try {
    alvoGravado = await readlink(caminho);
  } catch {
    return { tipo: 'outro', link: 'quebrado' };
  }
  if (alvoDeRedeOuDispositivo(alvoGravado) || alvoDeRedeOuDispositivo(resolve(dirname(caminho), alvoGravado))) return FORA;
  let alvo: string;
  try {
    alvo = caminhoExato(await caminhoRealNativo(caminho));
  } catch {
    return { tipo: 'outro', link: 'quebrado' };
  }
  if (!estaDentro(chaveRaiz, alvo)) return FORA;
  try {
    const info = await stat(alvo);
    return { tipo: info.isFile() ? 'arquivo' : info.isDirectory() ? 'pasta' : 'outro', link: 'dentro' };
  } catch {
    return { tipo: 'outro', link: 'quebrado' };
  }
}

/**
 * Orçamento dos links de uma listagem que começou em `inicioDaListagem`: no máximo `ORCAMENTO_DOS_LINKS_MS` e sempre
 * dentro do prazo da listagem inteira (`PRAZO_PADRAO_MS`), com `MARGEM_DA_LISTAGEM_MS` para o resto da resposta.
 */
function orcamentoDosLinks(inicioDaListagem: number): number {
  const decorrido = Date.now() - inicioDaListagem;
  return Math.min(ORCAMENTO_DOS_LINKS_MS, PRAZO_PADRAO_MS - MARGEM_DA_LISTAGEM_MS - decorrido);
}

/**
 * Resolve até `LIMITE_DE_LINKS_RESOLVIDOS` links da pasta, no máximo `LINKS_AO_MESMO_TEMPO` de cada vez. Cada link tem
 * prazo próprio (`PRAZO_POR_LINK_MS`, cortado pelo que resta do orçamento do conjunto); estourou, ou o orçamento acabou,
 * o link fica `nao-conferido`. O orçamento sai do que resta do prazo da listagem (`orcamentoDosLinks`); sem sobra, tudo vai
 * `nao-conferido` sem resolver nada. Nunca falha nem faz a listagem estourar o prazo: o pior caso é tudo `nao-conferido`.
 * A chamada presa continua ocupando uma linha do threadpool até o Windows desistir (risco aceito da D-105).
 */
async function resolverLinks(
  pasta: string,
  nomes: readonly string[],
  chaveRaiz: string,
  inicioDaListagem: number,
): Promise<LinkResolvido[]> {
  const resolvidos: LinkResolvido[] = nomes.map(() => NAO_CONFERIDO);
  const orcamento = orcamentoDosLinks(inicioDaListagem);
  if (orcamento <= 0) return resolvidos;
  const quantos = Math.min(nomes.length, LIMITE_DE_LINKS_RESOLVIDOS);
  const inicio = Date.now();
  let proximo = 0;
  const trabalhador = async (): Promise<void> => {
    while (proximo < quantos) {
      const restante = orcamento - (Date.now() - inicio);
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
  // O prazo da listagem conta daqui: o orçamento dos links é o que sobra dele (`orcamentoDosLinks`).
  const inicio = Date.now();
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
    // D-048: temporário de gravação que sobrou de uma queda do Mimic é apagado quando a pasta dele é listada (D-189). Em
    // segundo plano e sem mudar a lista: a árvore já não mostra esse nome.
    const temporarios = entradas.filter((e) => e.isFile() && PADRAO_DO_TEMPORARIO.test(e.name)).map((e) => e.name);
    if (temporarios.length > 0) void limparTemporariosOrfaos(depois.valor, temporarios);
    // Links (link simbólico ou junção) por último, sobre a pasta já confirmada; o teto vale por chamada (D-147). O que a
    // árvore esconde (`.git`, temporário do Mimic) não gasta vaga nem orçamento: vai `nao-conferido` e a listagem o tira.
    const ehLinkAResolver = (e: (typeof entradas)[number]): boolean => e.isSymbolicLink() && !escondidoNaArvore(e.name);
    const nomesDosLinks = entradas.filter(ehLinkAResolver).map((e) => e.name);
    const links = nomesDosLinks.length > 0 ? await resolverLinks(depois.valor, nomesDosLinks, chaveRaiz, inicio) : [];
    let proximoLink = 0;
    return ok(
      entradas.map((e): EntradaDeListagem => {
        if (ehLinkAResolver(e)) return { nome: e.name, ...(links[proximoLink++] ?? NAO_CONFERIDO) };
        if (e.isSymbolicLink()) return { nome: e.name, ...NAO_CONFERIDO };
        return { nome: e.name, tipo: e.isFile() ? 'arquivo' : e.isDirectory() ? 'pasta' : 'outro', link: 'nao' };
      }),
    );
  } catch (e) {
    return resultadoDeErroDeDisco(e);
  } finally {
    await identificador?.close().catch(() => undefined);
  }
}
