import { describe, expect, it } from 'vitest';
import { lerDiff } from './diff';
import { PULL_REQUESTS } from './revisao-dados';
import { contarAchados, totaisDaPr } from './revisao';

describe('dados de exemplo da revisão', () => {
  it.each(PULL_REQUESTS.map((pr) => [pr.numero, pr] as const))('os achados e comentários da #%i apontam para linhas que existem no diff', (_, pr) => {
    const apontamentos = [...pr.achados.map((a) => ({ arquivo: a.arquivo, linha: a.linha })), ...pr.arquivos.flatMap((a) => a.comentarios.map((c) => ({ arquivo: a.caminho, linha: c.linha })))];
    const existem = apontamentos.map(({ arquivo, linha }) => {
      const diff = pr.arquivos.find((a) => a.caminho === arquivo)?.diff;
      return diff !== undefined && lerDiff(diff).some((l) => l.nova === linha);
    });
    expect(existem.every(Boolean)).toBe(true);
  });

  it('o número de cada PR é único', () => {
    expect(new Set(PULL_REQUESTS.map((pr) => pr.numero)).size).toBe(PULL_REQUESTS.length);
  });

  it('soma as adições e remoções de todos os arquivos da PR', () => {
    const pr = PULL_REQUESTS.find((p) => p.numero === 479)!;
    expect(totaisDaPr(pr)).toEqual({ adicoes: 11, remocoes: 2 });
  });

  it('conta os achados por gravidade', () => {
    const pr = PULL_REQUESTS.find((p) => p.numero === 482)!;
    expect(contarAchados(pr.achados)).toEqual({ bloqueante: 1, importante: 1, sugestao: 1 });
  });
});
