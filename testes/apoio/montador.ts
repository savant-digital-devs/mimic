import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Page } from '@playwright/test';

// Montador de cenário: abas e terminais não persistem, então cada estado de tela ganha um roteiro que leva a janela até ele
// (para o rastreador e para as capturas). Cada tarefa que cria um estado o registra com `registrarEstado` num arquivo de
// `testes/apoio/montagens/` e o lista em `testes/estados-esperados.json`; `montador.test.ts` confere que toda fatia fechada
// tem montagem para todos os seus estados esperados.

export type Preparar = (janela: Page) => Promise<void>;
export interface EstadoMontado {
  fatia: number;
  nome: string;
  preparar: Preparar;
}
export interface EstadoEsperado {
  nome: string;
  fatia: number;
  grupo: string;
}

const registro = new Map<string, EstadoMontado>();

export function registrarEstado(fatia: number, nome: string, preparar: Preparar): void {
  if (registro.has(nome)) throw new Error(`Estado "${nome}" já registrado (fatia ${registro.get(nome)!.fatia}).`);
  registro.set(nome, { fatia, nome, preparar });
}

/** Estados registrados para a fatia, na ordem do registro. */
export function estadosDaFatia(fatia: number): EstadoMontado[] {
  return [...registro.values()].filter((e) => e.fatia === fatia);
}

/** Só para os testes do próprio montador. */
export function _limparRegistroParaTeste(): void {
  registro.clear();
}

export const ARQUIVO_DE_ESTADOS_ESPERADOS = resolve('testes', 'estados-esperados.json');
export const ARQUIVO_DE_ESTADO_DAS_FATIAS = resolve('docs', 'produto', 'planos', 'estado.json');
export const PASTA_DE_MONTAGENS = resolve('testes', 'apoio', 'montagens');

/** Lê `testes/estados-esperados.json`: `{ "estados": [{ "nome", "fatia", "grupo" }] }`. */
export function estadosEsperados(): EstadoEsperado[] {
  const bruto = JSON.parse(readFileSync(ARQUIVO_DE_ESTADOS_ESPERADOS, 'utf8')) as { estados: EstadoEsperado[] };
  return bruto.estados;
}

/**
 * Fatias fechadas: as de `docs/produto/planos/estado.json` (criado pela tarefa 3; sem ele, nenhuma) mais a da variável
 * `MIMIC_FATIA_FECHANDO`, que conta a fatia em fechamento como fechada sem mexer no arquivo.
 */
export function fatiasFechadas(ambiente: Record<string, string | undefined>, arquivoDeEstado = ARQUIVO_DE_ESTADO_DAS_FATIAS): Set<number> {
  const fechadas = new Set<number>();
  if (existsSync(arquivoDeEstado)) {
    const estado = JSON.parse(readFileSync(arquivoDeEstado, 'utf8')) as unknown;
    for (const fatia of fatiasFechadasDoEstado(estado)) fechadas.add(fatia);
  }
  const fechando = Number(ambiente['MIMIC_FATIA_FECHANDO']);
  if (Number.isInteger(fechando) && fechando > 0) fechadas.add(fechando);
  return fechadas;
}

/** Aceita `{ fatias: { "1": { fechada: true } } }`, `{ fechadas: [1, 2] }` ou `{ "1": "fechada" }`; formato definitivo é da tarefa 3. */
function fatiasFechadasDoEstado(estado: unknown): number[] {
  if (typeof estado !== 'object' || estado === null) return [];
  const o = estado as Record<string, unknown>;
  if (Array.isArray(o['fechadas'])) return o['fechadas'].filter((n): n is number => Number.isInteger(n));
  const fatias = (typeof o['fatias'] === 'object' && o['fatias'] !== null ? o['fatias'] : o) as Record<string, unknown>;
  return Object.entries(fatias).flatMap(([chave, valor]) => {
    const numero = Number(chave);
    const fechada = valor === 'fechada' || valor === true || (typeof valor === 'object' && valor !== null && ((valor as Record<string, unknown>)['fechada'] === true || (valor as Record<string, unknown>)['estado'] === 'fechada'));
    return Number.isInteger(numero) && fechada ? [numero] : [];
  });
}

/** Estados esperados de fatia fechada que não têm montagem registrada. */
export function montagensFaltando(esperados: EstadoEsperado[], fechadas: Set<number>): EstadoEsperado[] {
  return esperados.filter((e) => fechadas.has(e.fatia) && !registro.has(e.nome));
}

/** Importa todos os arquivos de `testes/apoio/montagens/` (cada um chama `registrarEstado` ao carregar). */
export async function carregarMontagens(pasta = PASTA_DE_MONTAGENS): Promise<void> {
  if (!existsSync(pasta)) return;
  for (const arquivo of readdirSync(pasta).filter((n) => n.endsWith('.ts')).sort()) await import(pathToFileURL(join(pasta, arquivo)).href);
}
