// O catálogo de ícones: de tipo e família para o endereço do arquivo (R-02.7, R-09.1, R-09.2). Os arquivos são SVGs
// copiados para o repositório e servidos por app:// (D-122, D-150); o nome do disco só escolhe um tipo de uma lista
// fechada e nunca entra no endereço.
import { FAMILIA_PADRAO, type FamiliaDeIcones } from '../../compartilhado/editor/contrato';
import type { TipoDeIcone } from '../../compartilhado/icones/tipos-de-arquivo';

declare global {
  interface ImportMeta {
    /** Do Vite: importa todos os arquivos que casam com o padrão; com `eager` e `import: 'default'`, devolve o endereço. */
    glob(padrao: string, opcoes: { eager: true; import: 'default' }): Record<string, string>;
  }
}

export type Familia = FamiliaDeIcones;

/** A família que vale quando a pessoa não escolheu outra (R-09.1). */
export { FAMILIA_PADRAO };

export const FAMILIAS: readonly Familia[] = ['symbols', 'material'];

/** O endereço do ícone do tipo numa família, ou `null` se ela não tem esse ícone (a opção fica desabilitada, R-09.2). */
export function enderecoNaFamilia(tipo: TipoDeIcone, familia: Familia): string | null {
  return ENDERECOS.get(`${familia}/${tipo}`) ?? null;
}

/**
 * A família que o tipo usa de fato: a escolhida (ou o padrão), se ela tem o ícone; senão a outra (R-09.2: "inclusive no
 * padrão e nas ações em massa").
 */
export function familiaEmUso(tipo: TipoDeIcone, escolha: Partial<Record<TipoDeIcone, Familia>> = {}): Familia {
  const preferida = escolha[tipo] ?? FAMILIA_PADRAO;
  if (ENDERECOS.has(`${preferida}/${tipo}`)) return preferida;
  return FAMILIAS.find((familia) => ENDERECOS.has(`${familia}/${tipo}`)) ?? preferida;
}

/**
 * O mapa a gravar quando todos os tipos passam a uma família (R-09.3): só o que difere do padrão (R-09.4), e só nos tipos em
 * que a família tem ícone (os demais continuam usando a outra, sem nada gravado).
 */
export function todosNaFamilia(tipos: readonly TipoDeIcone[], familia: Familia): Partial<Record<TipoDeIcone, Familia>> {
  const escolha: Partial<Record<TipoDeIcone, Familia>> = {};
  if (familia === FAMILIA_PADRAO) return escolha;
  for (const tipo of tipos) if (ENDERECOS.has(`${familia}/${tipo}`)) escolha[tipo] = familia;
  return escolha;
}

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
