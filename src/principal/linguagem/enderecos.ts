// Tradução de endereços entre a interface e os servidores (R-15.14, R-15.15, D-216). A interface só conhece
// `mimic-doc://<projeto>/<pasta>/<relativo>`; os servidores só conhecem `file://`. Tudo aqui é conta de texto, sem tocar o
// disco: quem for abrir ou gravar um arquivo a partir de um endereço de servidor ainda passa pelo confinamento por caminho
// real de `arquivos/` (fatia 14). Endereço de servidor é entrada não confiável: só `file://` local com letra de unidade, e o
// que cai fora da pasta do projeto vira `mimic-fora:`, sem o caminho.
/** O `file://` de um caminho absoluto do Windows, na forma que o VS Code e os servidores dele usam (`file:///c%3A/pasta/a.css`). */
export function caminhoParaEndereco(caminho: string): string {
  const partes = caminho.replace(/\//g, '\\').split('\\').filter((parte) => parte !== '');
  const [unidade = '', ...resto] = partes;
  return `file:///${encodeURIComponent(unidade.toLowerCase())}${resto.map((parte) => `/${encodeURIComponent(parte)}`).join('')}`;
}

/**
 * O caminho de um `file://` local; `null` para qualquer outra coisa: outro esquema, endereço com servidor (caminho de rede),
 * sem letra de unidade, com `..` ou com trecho que decodifica para uma barra.
 */
export function enderecoParaCaminho(endereco: unknown): string | null {
  if (typeof endereco !== 'string' || endereco.length > 8_192) return null;
  const achado = /^file:\/\/\/([^?#]*)$/i.exec(endereco);
  if (!achado) return null;
  let partes: string[];
  try {
    partes = (achado[1] ?? '').split('/').map((parte) => decodeURIComponent(parte));
  } catch {
    return null;
  }
  const [unidade = '', ...resto] = partes;
  if (!/^[a-z]:$/i.test(unidade)) return null;
  if (resto.some((parte) => parte === '' || parte === '.' || parte === '..' || parte.includes('\\') || parte.includes('/') || parte.includes('\0'))) return null;
  return [unidade.toUpperCase(), ...resto].join('\\');
}

/** O relativo de `caminho` dentro de `raiz` (sem diferença de caixa, como o NTFS); `null` se está fora ou é a própria raiz. */
export function relativoDentroDe(raiz: string, caminho: string): string | null {
  const base = raiz.replace(/\//g, '\\').replace(/\\+$/, '');
  const alvo = caminho.replace(/\//g, '\\');
  if (alvo.length <= base.length + 1 || alvo[base.length] !== '\\') return null;
  if (alvo.slice(0, base.length).toLowerCase() !== base.toLowerCase()) return null;
  return alvo.slice(base.length + 1);
}

/** As chaves cujo valor é um endereço de documento nas mensagens do protocolo. Texto livre nunca é tocado. */
export const CHAVES_DE_ENDERECO: ReadonlySet<string> = new Set(['uri', 'targetUri', 'oldUri', 'newUri', 'scopeUri']);
