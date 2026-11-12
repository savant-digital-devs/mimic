import { describe, expect, it } from 'vitest';
import { _limparRegistroParaTeste, carregarMontagens, estadosDaFatia, estadosEsperados, fatiasFechadas, montagensFaltando, registrarEstado } from '../apoio/montador';

// Falha se um estado de estados-esperados.json de fatia fechada (ou em fechamento) não tiver montagem registrada.

describe('montador de cenário', () => {
  it('registra e lista os estados por fatia, em ordem de registro', () => {
    _limparRegistroParaTeste();
    registrarEstado(2, 'projeto: ativo', async () => {});
    registrarEstado(2, 'projeto: indisponível', async () => {});
    registrarEstado(3, 'aba: suja', async () => {});
    expect(estadosDaFatia(2).map((e) => e.nome)).toEqual(['projeto: ativo', 'projeto: indisponível']);
    expect(estadosDaFatia(3).map((e) => e.nome)).toEqual(['aba: suja']);
    expect(estadosDaFatia(9)).toEqual([]);
  });

  it('recusa registrar o mesmo estado duas vezes', () => {
    _limparRegistroParaTeste();
    registrarEstado(2, 'projeto: ativo', async () => {});
    expect(() => registrarEstado(2, 'projeto: ativo', async () => {})).toThrow(/já registrado/);
  });

  it('montagensFaltando acusa o estado esperado de fatia fechada sem montagem', () => {
    _limparRegistroParaTeste();
    registrarEstado(2, 'a', async () => {});
    const esperados = [
      { nome: 'a', fatia: 2, grupo: 'projeto' },
      { nome: 'b', fatia: 2, grupo: 'projeto' },
      { nome: 'c', fatia: 5, grupo: 'terminal' },
    ];
    expect(montagensFaltando(esperados, new Set([2])).map((e) => e.nome)).toEqual(['b']);
    expect(montagensFaltando(esperados, new Set([2, 5])).map((e) => e.nome)).toEqual(['b', 'c']);
    expect(montagensFaltando(esperados, new Set())).toEqual([]);
  });

  it('a variável MIMIC_FATIA_FECHANDO conta a fatia como fechada', () => {
    expect([...fatiasFechadas({ MIMIC_FATIA_FECHANDO: '4' })]).toContain(4);
    // Valor inválido é recusado, como na cobertura dos critérios (mesma leitura): nunca ignorado em silêncio.
    expect(() => fatiasFechadas({ MIMIC_FATIA_FECHANDO: 'xx' })).toThrow(/MIMIC_FATIA_FECHANDO/);
  });

  it('o arquivo de estados esperados é válido: nome único, fatia inteira positiva, grupo conhecido', () => {
    const esperados = estadosEsperados();
    expect(esperados.length).toBeGreaterThan(0);
    expect(new Set(esperados.map((e) => e.nome)).size).toBe(esperados.length);
    for (const e of esperados) {
      expect(Number.isInteger(e.fatia) && e.fatia > 0, e.nome).toBe(true);
      expect(['aba', 'projeto', 'terminal', 'dialogo', 'painel', 'casca'], e.nome).toContain(e.grupo);
    }
  });

  it('todo estado esperado de fatia fechada ou em fechamento tem montagem registrada', async () => {
    _limparRegistroParaTeste();
    await carregarMontagens();
    const faltando = montagensFaltando(estadosEsperados(), fatiasFechadas(process.env));
    expect(faltando.map((e) => `${e.fatia}: ${e.nome}`)).toEqual([]);
  });
});
