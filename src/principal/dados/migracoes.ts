import { INTERFACE_PADRAO } from '../../compartilhado/projetos/interface-do-projeto';

// Migrações dos arquivos do Mimic. A chave N é a migração da versão N para a N+1. Quando um formato mudar: suba a versão,
// escreva a migração e o teste a partir de cada versão anterior. A migração só acrescenta e renomeia; validar é do esquema, e o
// armazém guarda a cópia `<base>.v<N>.json` antes de gravar o resultado.
export type Migracoes = Record<number, (antigo: unknown) => unknown>;

export const VERSAO_PROJETOS = 4;
export const VERSAO_CONFIGURACOES = 2;
export const VERSAO_JANELA = 1;
export const VERSAO_TERMINAIS = 1;

const eObjeto = (valor: unknown): valor is Record<string, unknown> => typeof valor === 'object' && valor !== null && !Array.isArray(valor);

/** Aplica `fn` a cada elemento objeto da lista; o que não é lista ou não é objeto passa como veio (o esquema decide). */
const cadaObjeto = (lista: unknown, fn: (item: Record<string, unknown>) => Record<string, unknown>): unknown =>
  Array.isArray(lista) ? lista.map((item) => (eObjeto(item) ? fn(item) : item)) : lista;

/**
 * Projetos 1 → 2: todo projeto da versão 1 estava na barra, então fica `aberto: true`; ganha a interface padrão do mockup; cada
 * pasta ganha `ultimaChave: null` (D-107), preenchida na próxima verificação. Campo desconhecido é preservado.
 */
function projetosDe1Para2(antigo: unknown): unknown {
  if (!eObjeto(antigo)) return antigo;
  return {
    ...antigo,
    projetos: cadaObjeto(antigo.projetos, (projeto) => ({
      ...projeto,
      aberto: true,
      interface: { ...INTERFACE_PADRAO, arvore: { ...INTERFACE_PADRAO.arvore } },
      ...(Array.isArray(projeto.pastas) ? { pastas: cadaObjeto(projeto.pastas, (pasta) => ({ ...pasta, ultimaChave: null })) } : {}),
    })),
  };
}

/**
 * Projetos 2 → 3 (fatia 10): a interface de cada projeto ganha `larguraDaArvore: null` (R-02.13), isto é, a árvore ainda não
 * ajustada, nos 214 px de antes. Interface que não é objeto passa como veio: o esquema a troca pela padrão.
 */
function projetosDe2Para3(antigo: unknown): unknown {
  if (!eObjeto(antigo)) return antigo;
  return {
    ...antigo,
    projetos: cadaObjeto(antigo.projetos, (projeto) => (eObjeto(projeto.interface) ? { ...projeto, interface: { larguraDaArvore: null, ...projeto.interface } } : projeto)),
  };
}

/**
 * Projetos 3 → 4 (fatia 11, F-16): a interface de cada projeto ganha o painel de contexto fechado e sem largura ajustada
 * (R-16.2), e o projeto ganha `task`, com o modelo padrão "tipo/identificador" (D-090) e nenhum vínculo manual (R-16.1).
 */
function projetosDe3Para4(antigo: unknown): unknown {
  if (!eObjeto(antigo)) return antigo;
  return {
    ...antigo,
    projetos: cadaObjeto(antigo.projetos, (projeto) => ({
      task: { modelo: 'tipo-identificador', vinculos: {} },
      ...projeto,
      ...(eObjeto(projeto.interface) ? { interface: { painelAberto: false, larguraDoPainel: null, ...projeto.interface } } : {}),
    })),
  };
}

export const MIGRACOES_PROJETOS: Migracoes = { 1: projetosDe1Para2, 2: projetosDe2Para3, 3: projetosDe3Para4 };
/**
 * Configurações 1 → 2 (fatia 07): no formato 1 ninguém escolhia o salvamento automático nem os ícones (não havia tela), e o
 * padrão gravado do primeiro era `false`. O formato 2 começa com o padrão da D-020 (ligado) e sem ícone trocado.
 */
function configuracoesDe1Para2(antigo: unknown): unknown {
  if (!eObjeto(antigo)) return antigo;
  return { ...antigo, salvamentoAutomatico: true, icones: {} };
}

export const MIGRACOES_CONFIGURACOES: Migracoes = { 1: configuracoesDe1Para2 };
export const MIGRACOES_JANELA: Migracoes = {};
export const MIGRACOES_TERMINAIS: Migracoes = {};
