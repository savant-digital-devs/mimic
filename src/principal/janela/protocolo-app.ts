import { randomBytes } from 'node:crypto';
import { extname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { protocol, session } from 'electron';
import { ESQUEMA_DAS_IMAGENS } from '../../compartilhado/imagens-do-projeto';
import { ESQUEMA, resolverCaminhoDoBundle } from './caminho-bundle';
import { cabecalhosDaImagem, criarRespostaDeImagens, type DependenciasDasImagens, type RespostaDeImagem } from './imagens-do-projeto';

const MARCADOR_NONCE = '__MIMIC_NONCE__';

const TIPOS: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
};

/** Política de conteúdo das páginas servidas por app://; o nonce vale para uma carga de página. */
export function politicaDeConteudo(nonce: string): string {
  return [
    "default-src 'none'",
    "script-src 'self'",
    `style-src 'self' 'nonce-${nonce}'`,
    // `mimic-projeto:` é só para as imagens do preview de Markdown (R-11.5, D-051): arquivo do projeto chega por esse esquema,
    // de outra origem, e só como imagem. Nenhuma outra diretiva o aceita.
    `img-src 'self' data: ${ESQUEMA_DAS_IMAGENS}:`,
    "font-src 'self'",
    "connect-src 'none'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-src 'none'",
  ].join('; ');
}

/**
 * Declara os dois esquemas do Mimic, de uma vez (o Electron só aceita uma declaração, antes do evento `ready`): `app://`, da
 * interface, padrão e seguro; e `mimic-projeto://`, das imagens do projeto no preview de Markdown (D-051: outro esquema e
 * outra origem), padrão e seguro para a página segura poder mostrá-lo, e sem mais nada: a página não o alcança por `fetch`,
 * ele não entra em CORS e não registra service worker.
 */
export function declararEsquemas(): void {
  protocol.registerSchemesAsPrivileged([
    { scheme: ESQUEMA, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } },
    { scheme: ESQUEMA_DAS_IMAGENS, privileges: { standard: true, secure: true } },
  ]);
}

function cabecalhos(caminho: string, nonce: string): Headers {
  return new Headers({
    'content-type': TIPOS[extname(caminho).toLowerCase()] ?? 'application/octet-stream',
    'content-security-policy': politicaDeConteudo(nonce),
    'x-content-type-options': 'nosniff',
  });
}

/**
 * Sessão própria, só para ler os arquivos do pacote: o filtro de requisições da sessão padrão (que nos testes
 * cancela tudo que não é app://) não vê essa leitura, e o principal não precisa importar fs.
 */
function leitorDoPacote(): Electron.Session {
  return session.fromPartition('mimic-leitura-do-pacote');
}

function naoEncontrado(nonce: string, status = 404): Response {
  const cabecalho = cabecalhos('.txt', nonce);
  return new Response('Não encontrado', { status, headers: cabecalho });
}
/** Serve a pasta do pacote em app://bundle/. A página inicial leva um nonce novo a cada carga (meta mimic-nonce). */
export function registrarProtocoloApp(raiz: string): void {
  protocol.handle(ESQUEMA, async (pedido) => {
    const nonce = randomBytes(16).toString('base64');
    if (pedido.method !== 'GET' && pedido.method !== 'HEAD') return naoEncontrado(nonce, 405);

    const caminho = resolverCaminhoDoBundle(raiz, pedido.url);
    // Sem extensão = pasta (o pacote só tem arquivos com extensão): nunca lista diretório.
    if (caminho === null || extname(caminho) === '') return naoEncontrado(nonce);

    try {
      const arquivo = await leitorDoPacote().fetch(pathToFileURL(caminho).href, { bypassCustomProtocolHandlers: true });
      if (!arquivo.ok) return naoEncontrado(nonce);
      const cabecalho = cabecalhos(caminho, nonce);
      if (extname(caminho).toLowerCase() === '.html') {
        const texto = (await arquivo.text()).replaceAll(MARCADOR_NONCE, nonce);
        return new Response(pedido.method === 'HEAD' ? null : texto, { status: 200, headers: cabecalho });
      }
      return new Response(pedido.method === 'HEAD' ? null : arquivo.body, { status: 200, headers: cabecalho });
    } catch {
      return naoEncontrado(nonce);
    }
  });
}

/**
 * Serve as imagens do preview de Markdown em `mimic-projeto://imagem/<projeto>/<pasta>/<relativo>` (R-11.5, D-051). Quem
 * decide o que pode sair é `criarRespostaDeImagens` (projeto aberto, confinamento, tipo fechado, 5 MiB); aqui só o registro.
 */
export function registrarProtocoloDoProjeto(dependencias: DependenciasDasImagens): void {
  const responder = criarRespostaDeImagens(dependencias);
  protocol.handle(ESQUEMA_DAS_IMAGENS, async (pedido) => {
    const resposta = await responder(pedido.method, pedido.url).catch((): RespostaDeImagem => ({ status: 404 }));
    if (resposta.status !== 200) return new Response(null, { status: resposta.status, headers: cabecalhosDaImagem('text/plain; charset=utf-8') });
    // Cópia num `ArrayBuffer` próprio: o corpo da resposta não divide memória com o que foi lido.
    return new Response(new Uint8Array(resposta.bytes).buffer, { status: 200, headers: cabecalhosDaImagem(resposta.tipo) });
  });
}
