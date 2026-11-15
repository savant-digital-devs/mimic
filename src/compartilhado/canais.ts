// Contrato entre o processo principal e a interface (o renderer é isolado e não confiável). Um só lugar para os dois lados:
// cada canal (interface -> principal, com resposta) e cada evento (principal -> interface) é definido aqui, com esquema
// zod estrito. O principal registra os canais (src/principal/canais), o preload gera `window.mimic` a partir desta lista
// e `docs/produto/canais.md` é gerado do que o principal registra de verdade.
import { z } from 'zod';
import { CANAIS_DA_ARVORE, EVENTOS_DA_ARVORE } from './canais-arvore';
import { CANAIS_DO_GIT, EVENTOS_DO_GIT } from './canais-git';
import { CANAIS_DE_PROJETOS, EVENTOS_DE_PROJETOS } from './canais-projetos';
import { definirCanaisDeTeste } from './canais-teste';
import { definirCanal, definirEvento, type Canal, type Evento, type QualquerCanal } from './definir';
import type { Resultado } from './erros';

/** Uma entrada vazia: o canal não recebe nada. */
const SemEntrada = z.strictObject({});

const identificador = z.string().min(1).max(128);

/** Resumo de um terminal para a interface: nunca leva caminho, comando nem ambiente. */
const ResumoDeTerminal = z.strictObject({ id: identificador, estado: z.string().min(1).max(32) });
export type TerminalResumido = z.infer<typeof ResumoDeTerminal>;

export const appVersao = definirCanal('app.versao', SemEntrada, z.strictObject({ versao: z.string() }), {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido'],
  naoSeAplica: {
    'projeto-inexistente': 'não recebe projeto',
    'fora-do-projeto': 'não toca arquivos',
    'recurso-inexistente': 'não recebe identificador de recurso',
  },
});

export const terminaisListar = definirCanal('terminais.listar', SemEntrada, z.array(ResumoDeTerminal), {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido'],
  naoSeAplica: {
    'projeto-inexistente': 'enquanto não há cadastro de projetos, todos os terminais são do projeto provisório',
    'fora-do-projeto': 'não toca arquivos',
    'recurso-inexistente': 'lista, não busca um terminal pelo identificador',
  },
});

export const terminaisPedirPorta = definirCanal('terminais.pedirPorta', z.strictObject({ terminalId: identificador, pedidoId: identificador }), z.null(), {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido', 'recurso-inexistente'],
  naoSeAplica: {
    'projeto-inexistente': 'enquanto não há cadastro de projetos, todos os terminais são do projeto provisório',
    'fora-do-projeto': 'não toca arquivos',
  },
});

/**
 * Canais do uso normal. Os de projetos, árvore mínima, avisos e `app.estado` vêm de `canais-projetos.ts`; os da árvore
 * completa (fatia 03), de `canais-arvore.ts`; o da branch (fatia 04), de `canais-git.ts`; os de teste (grupo `teste`) vêm de `canais-teste.ts` e só existem no
 * artefato de teste.
 */
export const CANAIS = [appVersao, terminaisListar, terminaisPedirPorta, ...CANAIS_DE_PROJETOS, ...CANAIS_DA_ARVORE, ...CANAIS_DO_GIT] as const;

/** O estado de um terminal mudou. */
export const terminaisMudou = definirEvento('terminais.mudou', ResumoDeTerminal);

/** O principal concedeu a porta de um terminal; o MessagePort chega junto, e o preload o entrega à página. */
export const terminaisPortaConcedida = definirEvento('terminais.portaConcedida', z.strictObject({ terminalId: identificador, pedidoId: identificador }), { comPorta: true });

export const EVENTOS = [terminaisMudou, terminaisPortaConcedida, ...EVENTOS_DE_PROJETOS, ...EVENTOS_DA_ARVORE, ...EVENTOS_DO_GIT] as const;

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
