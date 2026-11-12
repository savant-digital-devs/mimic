import { app, type WebContents } from 'electron';
import { enderecoDesenvolvimento } from './endereco-desenvolvimento';

export interface ContagemDeBloqueios {
  navegacoes: number;
  aberturas: number;
}

const contagem: ContagemDeBloqueios = { navegacoes: 0, aberturas: 0 };

// Só o artefato de teste deixa o contador à mostra, para os testes lerem pelo processo principal.
if (__MIMIC_TESTE__) {
  (globalThis as unknown as { __mimicBloqueios: { contagem(): ContagemDeBloqueios } }).__mimicBloqueios = {
    contagem: () => ({ ...contagem }),
  };
}

/** Na interface empacotada só o app://bundle/ é destino de navegação; em desenvolvimento, também o servidor do Vite. */
function destinoPermitido(url: string): boolean {
  if (url.startsWith('app://bundle/')) return true;
  const desenvolvimento = enderecoDesenvolvimento();
  if (desenvolvimento === undefined) return false;
  try {
    return new URL(url).origin === new URL(desenvolvimento).origin;
  } catch {
    return false;
  }
}

const sessoesProtegidas = new WeakSet<object>();

/**
 * Nega navegação para fora da interface, novas janelas e permissões. Roda para todo `webContents` criado
 * (`app.on('web-contents-created')`) e conta o que barrou.
 */
export function aplicarBloqueios(conteudo: WebContents): void {
  conteudo.setWindowOpenHandler(() => {
    contagem.aberturas += 1;
    return { action: 'deny' };
  });

  const barrarNavegacao = (evento: { preventDefault(): void }, url: string) => {
    if (destinoPermitido(url)) return;
    evento.preventDefault();
    contagem.navegacoes += 1;
  };
  conteudo.on('will-navigate', (evento) => barrarNavegacao(evento, evento.url));
  conteudo.on('will-redirect', (evento) => barrarNavegacao(evento, evento.url));
  conteudo.on('will-frame-navigate', (evento) => barrarNavegacao(evento, evento.url));

  const sessao = conteudo.session;
  if (!sessoesProtegidas.has(sessao)) {
    sessoesProtegidas.add(sessao);
    sessao.setPermissionRequestHandler((_conteudo, _permissao, responder) => responder(false));
    sessao.setPermissionCheckHandler(() => false);
    sessao.setDevicePermissionHandler(() => false);
  }
}

/** Instala os bloqueios em todo conteúdo web que o aplicativo criar. */
export function instalarBloqueios(): void {
  app.on('web-contents-created', (_evento, conteudo) => aplicarBloqueios(conteudo));
}
