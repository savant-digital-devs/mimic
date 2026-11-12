import { realpath } from 'node:fs';
import { resolve } from 'node:path';

/** Tira o prefixo `\\?\` (e `\\?\UNC\`) e troca barras: a base de toda comparação de caminhos. */
function semPrefixo(caminho: string): string {
  const c = caminho.replace(/\//g, '\\');
  if (c.startsWith('\\\\?\\UNC\\')) return `\\\\${c.slice(8)}`;
  if (c.startsWith('\\\\?\\')) return c.slice(4);
  return c;
}

function semBarraFinal(caminho: string): string {
  return caminho.length > 3 && caminho.endsWith('\\') ? caminho.slice(0, -1) : caminho;
}

/**
 * Forma exata de um caminho já resolvido pelo sistema (sem prefixo, sem barra final, letra da unidade maiúscula),
 * preservando a caixa gravada em disco. É a base do confinamento: raiz e alvo vêm do `realpath.native`, então
 * comparam sem dobrar caixa (dobrar confundiria, por exemplo, K e o sinal de Kelvin, que o NTFS distingue).
 */
export function caminhoExato(caminhoReal: string): string {
  return normalizarParaExibicao(caminhoReal);
}

/**
 * Reduz um caminho já resolvido pelo sistema à forma comparável: sem prefixo `\\?\`, barras invertidas,
 * sem barra final e sem diferença de caixa (NTFS ignora a caixa).
 */
export function chaveDeCaminhoReal(caminhoReal: string): string {
  return semBarraFinal(resolve(semPrefixo(caminhoReal))).toLowerCase();
}

/**
 * Caminho real que o sistema dá a `caminho` (GetFinalPathNameByHandle): resolve junções, `subst` e nomes curtos 8.3.
 * Precisa ser a versão nativa da API de callback: o `realpath` de `fs/promises` é em JS e não expande nomes curtos.
 */
export function caminhoRealNativo(caminho: string): Promise<string> {
  return new Promise((resolvido, rejeitado) => {
    realpath.native(caminho, (erro, real) => (erro ? rejeitado(erro) : resolvido(real)));
  });
}

/**
 * Chave canônica de um caminho que existe: o caminho real que o sistema resolve (junções, unidades `subst`
 * e nomes curtos 8.3 já expandidos), comparado sem diferenciar caixa. Rejeita se o caminho não existe.
 */
export async function chaveCanonica(caminho: string): Promise<string> {
  return (await resolverCanonico(caminho)).chave;
}

/**
 * Chave canônica (sem caixa, para comparar) e caminho real exato (com a caixa gravada em disco, para usar como raiz) de um
 * caminho que existe, numa só resolução pelo sistema. Rejeita se o caminho não existe.
 */
export async function resolverCanonico(caminho: string): Promise<{ chave: string; real: string }> {
  const real = await caminhoRealNativo(resolve(semPrefixo(caminho)));
  return { chave: chaveDeCaminhoReal(real), real: caminhoExato(real) };
}

/** Forma para mostrar ao usuário: sem prefixo `\\?\`, barras invertidas, sem barra final, letra da unidade maiúscula. */
export function normalizarParaExibicao(caminho: string): string {
  return semBarraFinal(resolve(semPrefixo(caminho))).replace(/^[a-z]:/, (unidade) => unidade.toUpperCase());
}

/**
 * Raiz de disco para a recusa de R-01.4, pela chave (só texto): a raiz de uma letra de unidade (`c:\`) ou de um
 * compartilhamento de rede (`\\servidor\pasta`, D-113). A raiz de uma unidade `subst` não chega aqui como raiz: a chave dela é a
 * pasta real.
 */
export function ehRaizDeDisco(chave: string): boolean {
  const c = chave.replace(/\//g, '\\');
  return /^[a-z]:\\?$/i.test(c) || /^\\\\[^\\]+(?:\\[^\\]*)?\\?$/.test(c);
}

/** Verdadeiro se a chave `alvo` é a própria `raiz` ou está dentro dela (separador exigido: `proj` não contém `proj-outro`). */
export function estaDentro(raiz: string, alvo: string): boolean {
  return alvo === raiz || alvo.startsWith(raiz.endsWith('\\') ? raiz : `${raiz}\\`);
}
