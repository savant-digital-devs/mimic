// Contrato entre o processo principal e a interface (o renderer é isolado e não confiável). Um só lugar para os dois lados:
// cada canal (interface -> principal, com resposta) e cada evento (principal -> interface) é definido aqui, com esquema
// zod estrito. O principal registra os canais (src/principal/canais), o preload gera `window.mimic` a partir desta lista
// e `docs/produto/canais.md` é gerado do que o principal registra de verdade.
import { z } from 'zod';
import { CANAIS_DA_ARVORE, EVENTOS_DA_ARVORE } from './canais-arvore';
import { CANAIS_DO_CONTEXTO, EVENTOS_DO_CONTEXTO } from './canais-contexto';
import { CANAIS_DO_EDITOR, EVENTOS_DO_EDITOR } from './canais-editor';
import { CANAIS_DO_FECHAMENTO, EVENTOS_DO_FECHAMENTO } from './canais-fechamento';
import { CANAIS_DO_GIT, EVENTOS_DO_GIT } from './canais-git';
import { CANAIS_DO_INDICE, EVENTOS_DO_INDICE } from './canais-indice';
import { CANAIS_DO_KAISER, EVENTOS_DO_KAISER } from './canais-kaiser';
import { CANAIS_DO_CLAUDE } from './canais-claude';
import { CANAIS_DAS_CONTAS } from './canais-contas';
import { CANAIS_DA_ATUALIZACAO } from './canais-atualizacao';
import { CANAIS_DO_GITHUB } from './canais-github';
import { CANAIS_DAS_NOTIFICACOES, EVENTOS_DAS_NOTIFICACOES } from './canais-notificacoes';
import { CANAIS_DA_PESQUISA } from './canais-pesquisa';
import { CANAIS_DA_LINGUAGEM, EVENTOS_DA_LINGUAGEM } from './canais-linguagem';
import { CANAIS_DE_PROJETOS, EVENTOS_DE_PROJETOS } from './canais-projetos';
import { CANAIS_DO_SISTEMA } from './canais-sistema';
import { CANAIS_DE_TERMINAIS, EVENTOS_DE_TERMINAIS } from './canais-terminais';
import { definirCanaisDeTeste } from './canais-teste';
import { definirCanal, type Canal, type Evento, type QualquerCanal } from './definir';
import type { Resultado } from './erros';

/** Uma entrada vazia: o canal não recebe nada. */
const SemEntrada = z.strictObject({});

export const appVersao = definirCanal('app.versao', SemEntrada, z.strictObject({ versao: z.string() }), {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido'],
  naoSeAplica: {
    'projeto-inexistente': 'não recebe projeto',
    'fora-do-projeto': 'não toca arquivos',
    'recurso-inexistente': 'não recebe identificador de recurso',
  },
});

/** "Abrir pasta de logs" de "Sobre", nas configurações do Mimic (R-08.5): o principal abre a pasta no Explorer; a interface não recebe o caminho. */
export const appAbrirPastaDeLogs = definirCanal('app.abrirPastaDeLogs', SemEntrada, z.null(), {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido'],
  naoSeAplica: {
    'projeto-inexistente': 'não recebe projeto',
    'fora-do-projeto': 'não toca arquivos de projeto',
    'recurso-inexistente': 'não recebe identificador de recurso',
  },
});

/**
 * Canais do uso normal. Os de projetos, árvore mínima, avisos e `app.estado` vêm de `canais-projetos.ts`; os da árvore
 * completa (fatia 03), de `canais-arvore.ts`; o da branch (fatia 04), de `canais-git.ts`; os do terminal (fatia 05), de
 * `canais-terminais.ts`, e os da área de transferência e dos links, de `canais-sistema.ts`; os do editor e das configurações
 * (fatia 06), de `canais-editor.ts`; os de teste (grupo `teste`) vêm
 * de `canais-teste.ts` e só existem no artefato de teste.
 */
export const CANAIS = [
  appVersao,
  appAbrirPastaDeLogs,
  ...CANAIS_DE_TERMINAIS,
  ...CANAIS_DO_SISTEMA,
  ...CANAIS_DE_PROJETOS,
  ...CANAIS_DA_ARVORE,
  ...CANAIS_DO_GIT,
  ...CANAIS_DO_EDITOR,
  // Fatia 08: recuperação de texto não salvo (F-13), fechamento (F-14) e o erro inesperado da interface (R-06.11).
  ...CANAIS_DO_FECHAMENTO,
  // Fatia 09: abrir arquivo pelo nome (F-12), de `canais-indice.ts`.
  ...CANAIS_DO_INDICE,
  // Fatia 11: painel de contexto, task do ClickUp e PR do GitHub (F-16), de `canais-contexto.ts`.
  ...CANAIS_DO_CONTEXTO,
  // Fatia 13: inteligência de linguagem (F-15), de `canais-linguagem.ts`.
  ...CANAIS_DA_LINGUAGEM,
  // D-264: a conversa com o Kaiser no painel à direita, de `canais-kaiser.ts`.
  ...CANAIS_DO_KAISER,
  // D-271: personas e skills do Claude Code (arquivos em .claude), de `canais-claude.ts`.
  ...CANAIS_DO_CLAUDE,
  ...CANAIS_DA_PESQUISA,
  // D-277: contas de IA (Claude Code e Codex), plano e limites, de `canais-contas.ts`.
  ...CANAIS_DAS_CONTAS,
  // D-278: atualização automática pelos lançamentos do GitHub, de `canais-atualizacao.ts`.
  ...CANAIS_DA_ATUALIZACAO,
  // D-281: contas do GitHub (as do `gh`) e a conta de cada projeto, de `canais-github.ts`.
  ...CANAIS_DO_GITHUB,
  // F-18 (D-316): o sino, de `canais-notificacoes.ts`.
  ...CANAIS_DAS_NOTIFICACOES,
] as const;

export const EVENTOS = [
  ...EVENTOS_DE_TERMINAIS,
  ...EVENTOS_DE_PROJETOS,
  ...EVENTOS_DA_ARVORE,
  ...EVENTOS_DO_GIT,
  ...EVENTOS_DO_EDITOR,
  ...EVENTOS_DO_FECHAMENTO,
  ...EVENTOS_DO_INDICE,
  ...EVENTOS_DO_CONTEXTO,
  ...EVENTOS_DA_LINGUAGEM,
  ...EVENTOS_DO_KAISER,
  ...EVENTOS_DAS_NOTIFICACOES,
] as const;

/** Todos os canais deste artefato: os de uso normal e, só no artefato de teste, os de teste. */
export function canaisDoArtefato(): readonly QualquerCanal[] {
  const lista: readonly QualquerCanal[] = [...CANAIS] as unknown as readonly QualquerCanal[];
  return __MIMIC_TESTE__ ? [...lista, ...(Object.values(definirCanaisDeTeste()) as unknown as readonly QualquerCanal[])] : lista;
}

/** Os eventos deste artefato (hoje todos são de uso normal). */
export function eventosDoArtefato(): readonly Evento[] {
  return EVENTOS;
}

// --- Tipos da API gerada (window.mimic) ---

type GrupoDe<N extends string> = N extends `${infer G}.${string}` ? G : never;
type AcaoDe<N extends string, G extends string> = N extends `${G}.${infer A}` ? A : never;
type ChamadaDe<C> = C extends Canal<string, infer E, infer S> ? (entrada: E) => Promise<Resultado<S>> : never;
type OuvirDe<V> = V extends Evento<string, infer D, boolean> ? (ouvinte: (dados: D) => void) => () => void : never;

/** `window.mimic.<grupo>.<acao>(entrada)` para cada canal. */
export type ApiDeCanais<L extends QualquerCanal> = {
  [G in GrupoDe<L['nome']>]: { [A in AcaoDe<L['nome'], G>]: ChamadaDe<Extract<L, { nome: `${G}.${A}` }>> };
};

/** `window.mimic.aoEvento.<grupo>.<nome>(ouvinte)` para cada evento sem porta. */
export type ApiDeEventos<V extends Evento> = {
  [G in GrupoDe<V['nome']>]: { [A in AcaoDe<V['nome'], G>]: OuvirDe<Extract<V, { nome: `${G}.${A}` }>> };
};

type CanaisDeUso = (typeof CANAIS)[number];
type CanaisDeTeste = ReturnType<typeof definirCanaisDeTeste>[keyof ReturnType<typeof definirCanaisDeTeste>];
type EventosSemPorta = Extract<(typeof EVENTOS)[number], { comPorta: false }>;

/** O tipo de `window.mimic`. O grupo `teste` só existe no artefato de teste. */
export type ApiMimic = ApiDeCanais<CanaisDeUso> & { teste?: ApiDeCanais<CanaisDeTeste>['teste'] } & { aoEvento: ApiDeEventos<EventosSemPorta> };
