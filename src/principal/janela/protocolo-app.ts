import { randomBytes } from 'node:crypto';
import { extname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { protocol, session } from 'electron';
import { ESQUEMA, resolverCaminhoDoBundle } from './caminho-bundle';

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
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'none'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-src 'none'",
  ].join('; ');
}

/** Declara o esquema app:// como padrão e seguro. Tem de rodar antes do evento `ready`. */
export function declararEsquemaApp(): void {
  protocol.registerSchemesAsPrivileged([
    { scheme: ESQUEMA, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } },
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
