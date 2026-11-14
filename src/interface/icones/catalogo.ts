// O catálogo de ícones: de tipo e família para o endereço do arquivo (R-02.7, R-09.1, R-09.2). Os arquivos são SVGs
// copiados para o repositório e servidos por app:// (D-122, D-150); o nome do disco só escolhe um tipo de uma lista
// fechada e nunca entra no endereço.
import type { TipoDeIcone } from '../../compartilhado/icones/tipos-de-arquivo';

declare global {
  interface ImportMeta {
    /** Do Vite: importa todos os arquivos que casam com o padrão; com `eager` e `import: 'default'`, devolve o endereço. */
    glob(padrao: string, opcoes: { eager: true; import: 'default' }): Record<string, string>;
  }
}

export type Familia = 'symbols' | 'material';

/** A família que vale quando a pessoa não escolheu outra (R-09.1). */
export const FAMILIA_PADRAO: Familia = 'symbols';

const FAMILIAS: readonly Familia[] = ['symbols', 'material'];

/** O endereço servido de cada arquivo, pela chave `<familia>/<tipo>`. */
const ENDERECOS = new Map<string, string>();
for (const [caminho, endereco] of Object.entries(import.meta.glob('./svg/*/*.svg', { eager: true, import: 'default' }))) {
  const partes = /^\.\/svg\/([a-z]+)\/([a-z-]+)\.svg$/.exec(caminho);
  if (partes) ENDERECOS.set(`${partes[1]}/${partes[2]}`, endereco);
}

/** As famílias que têm ícone próprio do tipo (a fatia de F-09 usa para desabilitar a opção, R-09.2). */
export function familiasDe(tipo: TipoDeIcone): readonly Familia[] {
  return FAMILIAS.filter((familia) => ENDERECOS.has(`${familia}/${tipo}`));
}

/**
 * O endereço do ícone do tipo: na família escolhida (padrão Symbols); se ela não tem o arquivo, na outra (R-02.7, R-09.2).
 * `generico`, `pasta` e `pasta-aberta` existem nas duas famílias.
 */
export function enderecoDoIcone(tipo: TipoDeIcone, escolha: Partial<Record<TipoDeIcone, Familia>> = {}): string {
  const preferida = escolha[tipo] ?? FAMILIA_PADRAO;
  const ordem = [preferida, ...FAMILIAS.filter((familia) => familia !== preferida)];
  for (const familia of ordem) {
    const endereco = ENDERECOS.get(`${familia}/${tipo}`);
    if (endereco) return endereco;
  }
  // Inalcançável com os ícones conferidos no build (verificar-icones.mjs exige cada tipo em alguma família).
  return ENDERECOS.get(`${FAMILIA_PADRAO}/generico`) ?? '';
}
