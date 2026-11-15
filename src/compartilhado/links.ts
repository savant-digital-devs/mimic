// Links vindos de conteúdo não confiável (a saída do terminal; depois, o preview de Markdown). Puro. Quem abre é o ponto
// único do principal (`Sistema.abrirLink`, D-051), que só aceita `http` e `https`; aqui fica só a leitura do esquema, para
// o aviso "Link bloqueado: <esquema>" (R-05.7).

/** Teto do endereço aceito pelo canal `links.abrir` (o `Sistema` só abre até 2.048; o resto é bloqueado com o aviso). */
export const TAMANHO_MAXIMO_DO_LINK_RECEBIDO = 8192;

/** Nome que o aviso mostra quando o texto não tem um esquema legível. */
export const ESQUEMA_DESCONHECIDO = 'desconhecido';

/**
 * O esquema do endereço, em minúsculas e sem os dois-pontos (`https`, `file`, `javascript`), ou `null` se o texto não começa
 * por um esquema. Só letras, dígitos, `+`, `.` e `-` (RFC 3986), até 32 caracteres: o que sai daqui pode ir a um aviso.
 */
export function esquemaDoLink(url: string): string | null {
  const achado = /^\s*([a-z][a-z0-9+.-]{0,31}):/i.exec(url);
  return achado ? achado[1]!.toLowerCase() : null;
}

/** O esquema é um dos que o Mimic abre no navegador padrão. */
export function esquemaPermitido(esquema: string | null): boolean {
  return esquema === 'http' || esquema === 'https';
}
