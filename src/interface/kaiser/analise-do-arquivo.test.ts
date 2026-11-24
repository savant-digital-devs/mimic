import { describe, expect, it, vi } from 'vitest';
import type { EventoDoKaiser } from '../../compartilhado/kaiser/contrato';
import { analisarArquivo, lerSugestoes, pedidoDeAnalise, type PortaDaAnalise } from './analise-do-arquivo';

// D-270: o Kaiser analisa o arquivo aberto e as sugestões vão para as linhas.

describe('pedidoDeAnalise', () => {
  it('cita o arquivo com barra normal e pede só JSON, sem editar', () => {
    const pedido = pedidoDeAnalise('src\\app.ts');
    expect(pedido).toContain('@src/app.ts');
    expect(pedido).toContain('NÃO edite');
    expect(pedido).toContain('SOMENTE com um array JSON');
  });
});

describe('lerSugestoes', () => {
  it('lê o array mesmo com texto em volta, ordena por linha e descarta o inválido', () => {
    const texto = 'Aqui vai:\n[{"linha": 9, "tipo": "tipagem", "sugestao": "Tipar o retorno"}, {"linha": 2, "tipo": "desempenho", "sugestao": "Use Map"}, {"linha": 99, "tipo": "bug", "sugestao": "fora"}, {"linha": 3, "sugestao": ""}, {"linha": 4, "tipo": "outro", "sugestao": "Nome melhor"}]';
    expect(lerSugestoes(texto, 20)).toEqual([
      { linha: 2, tipo: 'desempenho', sugestao: 'Use Map' },
      { linha: 4, tipo: 'clareza', sugestao: 'Nome melhor' },
      { linha: 9, tipo: 'tipagem', sugestao: 'Tipar o retorno' },
    ]);
  });

  it('sem array ou com JSON quebrado é null; [] é lista vazia', () => {
    expect(lerSugestoes('não achei nada', 10)).toBeNull();
    expect(lerSugestoes('[{"linha": 1,', 10)).toBeNull();
    expect(lerSugestoes('[]', 10)).toEqual([]);
  });

  it('no máximo 8', () => {
    const itens = Array.from({ length: 12 }, (_, i) => ({ linha: i + 1, tipo: 'clareza', sugestao: `s${i}` }));
    expect(lerSugestoes(JSON.stringify(itens), 20)).toHaveLength(8);
  });
});

describe('analisarArquivo', () => {
  function porta(resposta: Awaited<ReturnType<PortaDaAnalise['enviar']>>) {
    let ouvinte: (e: EventoDoKaiser) => void = () => undefined;
    const p: PortaDaAnalise & { estados: unknown[]; avisos: string[] } = {
      estados: [],
      avisos: [],
      enviar: vi.fn(() => Promise.resolve(resposta)),
      aoEvento: (o) => {
        ouvinte = o;
        return () => undefined;
      },
      mudar: (_aba, a) => p.estados.push(a),
      totalDeLinhas: () => 50,
      avisar: (t) => p.avisos.push(t),
    };
    return { p, emitir: (e: EventoDoKaiser) => ouvinte(e) };
  }

  it('mostra "analisando", junta o texto da própria conversa e põe as sugestões', async () => {
    const { p, emitir } = porta({ ok: true, valor: { estado: 'iniciado' } });
    await analisarArquivo(p, { projetoId: 'proj', abaId: 'a1', relativo: 'src\\a.ts' });
    const conversaId = (p.enviar as ReturnType<typeof vi.fn>).mock.calls[0]![0].conversaId as string;
    expect(conversaId.startsWith('analise-')).toBe(true);
    emitir({ conversaId: 'outra', tipo: 'texto', texto: 'lixo' });
    emitir({ conversaId, tipo: 'texto', texto: '[{"linha": 3, "tipo": "desempenho",' });
    emitir({ conversaId, tipo: 'texto', texto: ' "sugestao": "Evite o loop duplo"}]' });
    emitir({ conversaId, tipo: 'fim', duracaoMs: 10 });
    expect(p.estados[0]).toEqual({ tipo: 'analisando' });
    expect(p.estados.at(-1)).toEqual({ tipo: 'pronta', projetoId: 'proj', relativo: 'src\\a.ts', sugestoes: [{ linha: 3, tipo: 'desempenho', sugestao: 'Evite o loop duplo' }] });
  });

  it('pasta não confiável: limpa e avisa', async () => {
    const { p } = porta({ ok: false, erro: { codigo: 'ACESSO_NEGADO' } });
    await analisarArquivo(p, { projetoId: 'proj', abaId: 'a1', relativo: 'a.ts' });
    expect(p.estados.at(-1)).toEqual({ tipo: 'nada' });
    expect(p.avisos).toEqual(['O Kaiser só analisa em pasta confiável.']);
  });
});
