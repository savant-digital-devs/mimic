// Para onde leva cada link e de onde vem cada imagem do preview de Markdown (R-11.4, R-11.5, D-066), decidido só pelo texto.
// Puro: sem DOM e sem canais. Nada aqui abre nem carrega coisa alguma: o preview usa a resposta para pedir ao principal (que
// confere de novo o esquema, o projeto e o confinamento) ou para mostrar "Link bloqueado" e "Imagem não carregada".
import { tipoDaImagem } from '../../compartilhado/imagens-do-projeto';
import { esquemaDoLink, esquemaPermitido } from '../../compartilhado/links';

export type DestinoDoLink =
  /** `http` e `https`: o principal abre no navegador padrão (ponto único, D-051). */
  | { tipo: 'externo'; url: string }
  /** `#titulo`: rola o preview. */
  | { tipo: 'ancora'; ancora: string }
  /** Caminho relativo que fica dentro do projeto: abre em aba. `relativo` é relativo à pasta do projeto, com `\`. */
  | { tipo: 'arquivo'; relativo: string }
  /** Outro esquema (`file:`, `javascript:`, esquemas do Windows, letra de unidade): "Link bloqueado: <esquema>". */
  | { tipo: 'bloqueado'; motivo: 'esquema'; esquema: string; url: string }
  /** Caminho que sai da pasta do projeto ou é de rede: "Link bloqueado". */
  | { tipo: 'bloqueado'; motivo: 'fora' };

function decodificar(texto: string): string {
  try {
    return decodeURIComponent(texto);
  } catch {
    return texto;
  }
}

/**
 * O caminho de um link ou de uma imagem, relativo à pasta do projeto (com `\`), a partir do que está escrito no documento e
 * do relativo do próprio documento: sempre a partir da pasta do documento. `null` quando o caminho não é relativo (começa por
 * barra: absoluto ou de rede) ou sobe além da pasta do projeto (R-11.4 e R-11.5 só aceitam caminho relativo). Só texto: quem
 * garante o confinamento de verdade (links, junções) é o principal.
 */
export function resolverNoProjeto(escrito: string, relativoDoDocumento: string): string | null {
  const semFragmento = decodificar(escrito.replace(/[?#].*$/s, ''));
  if (/^[\\/]/.test(semFragmento)) return null;
  // Dois-pontos (unidade, fluxo alternativo, esquema disfarçado com quebra de linha) e caractere de controle não existem em
  // caminho relativo de arquivo.
  if (/[:\p{Cc}]/u.test(semFragmento)) return null;
  const trechos = relativoDoDocumento.split(/[\\/]/).slice(0, -1);
  for (const trecho of semFragmento.split(/[\\/]/)) {
    if (trecho === '' || trecho === '.') continue;
    if (trecho === '..') {
      if (trechos.length === 0) return null;
      trechos.pop();
    } else trechos.push(trecho);
  }
  return trechos.join('\\');
}

/** R-11.4: o que um link do documento faz. */
export function destinoDoLink(escrito: string, relativoDoDocumento: string): DestinoDoLink {
  const destino = escrito.trim();
  if (destino === '' || destino.startsWith('#')) return { tipo: 'ancora', ancora: decodificar(destino.slice(1)) };
  const esquema = esquemaDoLink(destino);
  if (esquema !== null) return esquemaPermitido(esquema) ? { tipo: 'externo', url: destino } : { tipo: 'bloqueado', motivo: 'esquema', esquema, url: destino };
  const relativo = resolverNoProjeto(destino, relativoDoDocumento);
  // `outro.md#secao` abre o arquivo; a seção fica para quando houver como rolar até ela na aba que abre.
  return relativo === null || relativo === '' ? { tipo: 'bloqueado', motivo: 'fora' } : { tipo: 'arquivo', relativo };
}

/**
 * R-11.5: o relativo (à pasta do projeto) da imagem que pode ser pedida, ou `null` para toda imagem que não entra: com
 * esquema (internet, `data:`, `file:`, letra de unidade), de rede, absoluta para fora, subindo além do projeto ou de tipo que
 * não é PNG, JPEG, GIF, WebP nem SVG. Para essas o preview nem cria o elemento de imagem: nenhuma requisição sai (CA-11.3).
 */
export function relativoDaImagem(escrito: string, relativoDoDocumento: string): string | null {
  const destino = escrito.trim();
  if (destino === '' || destino.startsWith('#') || esquemaDoLink(destino) !== null) return null;
  const relativo = resolverNoProjeto(destino, relativoDoDocumento);
  if (relativo === null || relativo === '' || tipoDaImagem(relativo) === null) return null;
  return relativo;
}
