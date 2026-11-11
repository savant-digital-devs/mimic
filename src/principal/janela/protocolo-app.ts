import { randomBytes } from 'node:crypto';
import { extname, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { protocol, session } from 'electron';

const ESQUEMA = 'app';
const HOST = 'bundle';
const MARCADOR_NONCE = '__MIMIC_NONCE__';

const TIPOS: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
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

/**
 * Converte um endereço `app://bundle/...` no caminho do arquivo dentro de `raiz`, ou devolve null se o
 * endereço não for do pacote ou tentar sair dele (subida de pasta, contrabarra, unidade, UNC, byte nulo).
 */
export function resolverCaminhoDoBundle(raiz: string, url: string): string | null {
  let endereco: URL;
  try {
    endereco = new URL(url);
  } catch {
    return null;
  }
  if (endereco.protocol !== `${ESQUEMA}:` || endereco.hostname !== HOST) return null;

  let caminho: string;
  try {
    caminho = decodeURIComponent(endereco.pathname);
  } catch {
    return null;
  }
  if (caminho === '/') caminho = '/index.html';
  if (!caminho.startsWith('/') || /[\\:\0]/.test(caminho)) return null;

  const partes = caminho.slice(1).split('/');
  if (partes.some((parte) => parte === '' || parte === '.' || parte === '..')) return null;

  const base = resolve(raiz);
  const alvo = resolve(base, ...partes);
  return alvo.startsWith(base + sep) ? alvo : null;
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

/** Serve `raiz` em app://bundle/. A página inicial leva um nonce novo a cada carga (meta `mimic-nonce`). */
export function registrarProtocoloApp(raiz: string): void {
  protocol.handle(ESQUEMA, async (pedido) => {
    const caminho = resolverCaminhoDoBundle(raiz, pedido.url);
    if (caminho === null) return new Response('Não encontrado', { status: 404 });

    const nonce = randomBytes(16).toString('base64');
    try {
      const arquivo = await leitorDoPacote().fetch(pathToFileURL(caminho).href, { bypassCustomProtocolHandlers: true });
      if (!arquivo.ok) return new Response('Não encontrado', { status: 404 });
      const cabecalho = cabecalhos(caminho, nonce);
      if (extname(caminho).toLowerCase() === '.html') {
        const texto = (await arquivo.text()).replaceAll(MARCADOR_NONCE, nonce);
        return new Response(texto, { status: 200, headers: cabecalho });
      }
      return new Response(arquivo.body, { status: 200, headers: cabecalho });
    } catch {
      return new Response('Não encontrado', { status: 404 });
    }
  });
}
