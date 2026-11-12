// Formas do contrato de projetos e avisos que a casca consome. A origem é o compartilhado (o mesmo lugar que os esquemas
// dos canais, `canais-projetos.ts`, conferem com `satisfies`); aqui só reexporta, para a interface ter um ponto de entrada.
export type { InterfaceDoProjeto, Visao } from '../../compartilhado/projetos/interface-do-projeto';
export type { Aviso, EstadoDoProjeto, ProjetoNaBarra, VisaoDosProjetos } from '../../compartilhado/projetos/visao';
import type { InterfaceDoProjeto } from '../../compartilhado/projetos/interface-do-projeto';

/**
 * O que a loja muda de uma vez em `mudarInterface` (sem o `projetoId`). `fonteDoPrincipal` o manda a
 * `projetos.guardarInterface`, e o compilador confere que cabe na entrada do canal.
 */
export type ParcialDaInterface = Partial<InterfaceDoProjeto>;

/** Quanto um aviso de nível "aviso" fica na tela (o erro fica até ser dispensado); o mesmo valor do principal (D-120). */
export { DURACAO_DO_AVISO_MS } from '../../compartilhado/projetos/visao';
