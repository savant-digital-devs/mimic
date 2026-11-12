import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Page } from '@playwright/test';
import { lerFatiasFechadas } from '../../scripts/apoio/criterios.mjs';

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
 * Fatias fechadas: as de `docs/produto/planos/estado.json` mais a de `MIMIC_FATIA_FECHANDO` (a fatia em fechamento conta como
 * fechada sem mexer no arquivo). Fonte única com a cobertura dos critérios: `lerFatiasFechadas` de scripts/apoio/criterios.mjs,
 * que recusa formato fora do definitivo e valor inválido na variável.
 */
export function fatiasFechadas(ambiente: Record<string, string | undefined>, arquivoDeEstado = ARQUIVO_DE_ESTADO_DAS_FATIAS): Set<number> {
  return lerFatiasFechadas(readFileSync(arquivoDeEstado, 'utf8'), ambiente);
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
