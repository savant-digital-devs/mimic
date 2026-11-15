// O que um servidor respondeu, pronto para a interface (R-15.10, R-15.14, R-15.15): endereços trocados pelos do projeto e
// textos no perfil "externo", num percurso só e sem copiar. A resposta acabou de ser lida do servidor e é só deste pedido,
// então é alterada no lugar: copiar cada objeto de uma resposta de 2 MiB custava mais de 80 ms no laço do principal (D-218).
import { ENDERECO_FORA_DO_PROJETO } from '../../compartilhado/linguagem/contrato';
import { CHAVES_DE_ENDERECO } from './enderecos';
import { cortar, limparConteudoDeHover, limparDocumentacao, LIMITE_DO_ROTULO } from './texto-externo';

const CHAVES_DE_ROTULO: ReadonlySet<string> = new Set(['label', 'detail', 'title', 'description', 'filterText', 'sortText']);
const PROFUNDIDADE_MAXIMA = 64;

/**
 * Prepara a resposta, alterando-a no lugar, e a devolve. `traduzir` devolve o `mimic-doc://` de um endereço de servidor ou
 * `null` quando ele cai fora do projeto (vira `mimic-fora:`). Só chaves de endereço são traduzidas (`uri` e semelhantes, e as
 * chaves do mapa `changes` de uma edição); `documentation` e `contents` são limpos; rótulos são cortados. Posições e texto a
 * inserir não mudam. Estrutura funda demais vira `null`.
 */
export function respostaParaAInterface(valor: unknown, traduzir: (endereco: string) => string | null, nivel = 0): unknown {
  if (valor === null || typeof valor !== 'object') return valor;
  if (nivel > PROFUNDIDADE_MAXIMA) return null;
  if (Array.isArray(valor)) {
    for (let i = 0; i < valor.length; i++) {
      const item: unknown = valor[i];
      if (item !== null && typeof item === 'object') valor[i] = respostaParaAInterface(item, traduzir, nivel + 1);
    }
    return valor;
  }
  const objeto = valor as Record<string, unknown>;
  for (const chave in objeto) {
    const filho = objeto[chave];
    if (typeof filho === 'string') {
      if (CHAVES_DE_ENDERECO.has(chave)) objeto[chave] = traduzir(filho) ?? ENDERECO_FORA_DO_PROJETO;
      else if (chave === 'documentation') objeto[chave] = limparDocumentacao(filho);
      else if (chave === 'contents') objeto[chave] = limparConteudoDeHover(filho);
      else if (filho.length > LIMITE_DO_ROTULO && CHAVES_DE_ROTULO.has(chave)) objeto[chave] = cortar(filho, LIMITE_DO_ROTULO);
    } else if (filho !== null && typeof filho === 'object') {
      if (chave === 'documentation') {
        const limpo = limparDocumentacao(filho);
        if (limpo === undefined) delete objeto[chave];
        else objeto[chave] = limpo;
      } else if (chave === 'contents') objeto[chave] = limparConteudoDeHover(filho);
      else if (chave === 'changes' && !Array.isArray(filho)) {
        const mapa: Record<string, unknown> = {};
        // Edições em arquivo de fora do projeto ficam todas sob a mesma chave: quem aplica (fatia 14) recusa a edição inteira.
        for (const [endereco, edicoes] of Object.entries(filho)) mapa[traduzir(endereco) ?? ENDERECO_FORA_DO_PROJETO] = respostaParaAInterface(edicoes, traduzir, nivel + 1);
        objeto[chave] = mapa;
      } else objeto[chave] = respostaParaAInterface(filho, traduzir, nivel + 1);
    }
  }
  return objeto;
}
