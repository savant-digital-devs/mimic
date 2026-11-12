import { open, readdir, stat, unlink, type FileHandle } from 'node:fs/promises';
import { join } from 'node:path';
import { caminhoRealNativo, chaveDeCaminhoReal, estaDentro, normalizarParaExibicao } from './canonico';
import { validarRelativo } from './confinar';
import { falha, ok, type Resultado } from './resultado';

/**
 * Ponto de injeção só para teste: roda entre a validação e a abertura, e é onde o teste troca uma pasta por uma
 * junção. Só as funções deste módulo recebem esse parâmetro; nenhum manipulador de IPC o repassa, e o que vem da
 * interface (projetoId + pastaId + relativo) nunca o carrega.
 */
export interface OpcoesDeTeste {
  aoAbrir?: () => void | Promise<void>;
}

export interface EntradaDeListagem {
  nome: string;
  tipo: 'arquivo' | 'pasta' | 'outro';
}

function erroDeDisco<T>(e: unknown): Resultado<T> {
  const codigo = (e as NodeJS.ErrnoException | undefined)?.code;
  if (codigo === 'ENOENT' || codigo === 'ENOTDIR') return falha<T>('NAO_ENCONTRADO', 'Arquivo ou pasta não encontrado.');
  return falha<T>('ERRO_DE_DISCO', `Falha de disco${typeof codigo === 'string' ? ` (${codigo})` : ''}.`);
}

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
async function confirmarDentro(identificador: FileHandle, caminho: string, chaveRaiz: string): Promise<Resultado<string>> {
  const aberto = await identificador.stat({ bigint: true });
  const resolvido = await resolverReal(caminho);
  if ('erro' in resolvido) return foraDoProjeto();
  if (!estaDentro(chaveRaiz, chaveDeCaminhoReal(resolvido.real))) return foraDoProjeto();
  const porNome = await stat(resolvido.real, { bigint: true });
  if (porNome.ino !== aberto.ino || porNome.dev !== aberto.dev) return foraDoProjeto();
  return ok(resolvido.real);
}

/** Antes de abrir nada: a pasta tem de existir e resolver para dentro do projeto. */
async function pastaDentro(pasta: string, chaveRaiz: string): Promise<Resultado<string>> {
  const resolvido = await resolverReal(pasta);
  if ('erro' in resolvido) return erroDeDisco(resolvido.erro);
  if (!estaDentro(chaveRaiz, chaveDeCaminhoReal(resolvido.real))) return foraDoProjeto();
  return ok(resolvido.real);
}

export async function lerNoProjeto(
  raizReal: string,
  relativo: string,
  opcoes: OpcoesDeTeste = {},
): Promise<Resultado<{ bytes: Uint8Array; caminhoReal: string }>> {
  const valido = validarRelativo(relativo);
  if (!valido.ok) return valido;
  const chaveRaiz = chaveDeCaminhoReal(raizReal);
  const caminho = join(raizReal, valido.valor);
  let identificador: FileHandle | undefined;
  try {
    await opcoes.aoAbrir?.();
    identificador = await open(caminho, 'r');
    const confirmado = await confirmarDentro(identificador, caminho, chaveRaiz);
    if (!confirmado.ok) return confirmado;
    if ((await identificador.stat()).isDirectory()) return falha('ERRO_DE_DISCO', 'O caminho é uma pasta, não um arquivo.');
    const bytes = new Uint8Array(await identificador.readFile());
    return ok({ bytes, caminhoReal: normalizarParaExibicao(confirmado.valor) });
  } catch (e) {
    return erroDeDisco(e);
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
  if (valido.valor === '') return falha('CAMINHO_INVALIDO', 'Caminho inválido: é a própria raiz.');
  const chaveRaiz = chaveDeCaminhoReal(raizReal);
  const caminho = join(raizReal, valido.valor);
  let identificador: FileHandle | undefined;
  let criado = false;
  try {
    const paiOk = await pastaDentro(join(caminho, '..'), chaveRaiz);
    if (!paiOk.ok) return paiOk;
    const existente = await resolverReal(caminho);
    if (!('erro' in existente) && !estaDentro(chaveRaiz, chaveDeCaminhoReal(existente.real))) return foraDoProjeto();
    await opcoes.aoAbrir?.();
    try {
      identificador = await open(caminho, 'r+');
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
      identificador = await open(caminho, 'wx');
      criado = true;
    }
    const confirmado = await confirmarDentro(identificador, caminho, chaveRaiz);
    if (!confirmado.ok) {
      if (criado) await removerCriado(identificador, caminho);
      await identificador.close().catch(() => undefined);
      return confirmado;
    }
    const aberto = identificador;
    let fechado = false;
    return ok({
      async gravar(bytes: Uint8Array): Promise<Resultado<void>> {
        try {
          await aberto.truncate(0);
          await aberto.write(bytes, 0, bytes.length, 0);
          await aberto.sync();
          return ok(undefined);
        } catch (e) {
          return erroDeDisco(e);
        }
      },
      async fechar(): Promise<void> {
        if (fechado) return;
        fechado = true;
        await aberto.close().catch(() => undefined);
      },
    });
  } catch (e) {
    await identificador?.close().catch(() => undefined);
    return erroDeDisco(e);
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

export async function listarNoProjeto(
  raizReal: string,
  relativo: string,
  opcoes: OpcoesDeTeste = {},
): Promise<Resultado<EntradaDeListagem[]>> {
  const valido = validarRelativo(relativo);
  if (!valido.ok) return valido;
  const chaveRaiz = chaveDeCaminhoReal(raizReal);
  const caminho = join(raizReal, valido.valor);
  let identificador: FileHandle | undefined;
  try {
    await opcoes.aoAbrir?.();
    identificador = await open(caminho, 'r');
    const confirmado = await confirmarDentro(identificador, caminho, chaveRaiz);
    if (!confirmado.ok) return confirmado;
    const entradas = await readdir(confirmado.valor, { withFileTypes: true });
    // A leitura foi por nome: reconfere que o identificador ainda é o mesmo antes de entregar a lista.
    const depois = await confirmarDentro(identificador, caminho, chaveRaiz);
    if (!depois.ok) return depois;
    return ok(entradas.map((e) => ({ nome: e.name, tipo: e.isFile() ? 'arquivo' : e.isDirectory() ? 'pasta' : 'outro' })));
  } catch (e) {
    return erroDeDisco(e);
  } finally {
    await identificador?.close().catch(() => undefined);
  }
}
