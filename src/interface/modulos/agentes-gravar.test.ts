import { describe, expect, it } from 'vitest';
import { lerArquivoDaPersona } from './agentes-arquivo';
import { gerarArquivoDaPersona, novaPersona, PERSONAS_DE_EXEMPLO, type Persona } from './agentes-dados';
import { apagarPersona, carregarPersonas, gravarPersona } from './agentes-gravar';
import type { ArquivoLido, PortaDosArquivos } from './arquivos-do-claude';

// D-271: as personas gravadas como arquivos do Claude Code, com uma porta de mentira no lugar do principal.

function disco(codigoDeFalha?: string) {
  const arquivos = new Map<string, ArquivoLido>();
  const chamadas: string[] = [];
  const porta: PortaDosArquivos = {
    listar: () => Promise.resolve({ ok: true, valor: { itens: [...arquivos.values()] } }),
    gravar: ({ escopo, nome, texto }) => {
      chamadas.push(`gravar ${escopo}/${nome}`);
      if (codigoDeFalha) return Promise.resolve({ ok: false, erro: { codigo: codigoDeFalha, mensagem: '' } });
      arquivos.set(`${escopo}/${nome}`, { escopo, nome, texto });
      return Promise.resolve({ ok: true, valor: null });
    },
    apagar: ({ escopo, nome }) => {
      chamadas.push(`apagar ${escopo}/${nome}`);
      const existia = arquivos.delete(`${escopo}/${nome}`);
      return Promise.resolve(existia ? { ok: true, valor: null } : { ok: false, erro: { codigo: 'NAO_ENCONTRADO', mensagem: '' } });
    },
  };
  return { porta, arquivos, chamadas };
}

const rollo = PERSONAS_DE_EXEMPLO.find((p) => p.id === 'rollo') as Persona;

describe('gravarPersona', () => {
  it('grava no arquivo do nome e a persona passa a apontar para ele', async () => {
    const { porta, arquivos } = disco();
    const resultado = await gravarPersona(porta, 'proj', rollo, []);
    expect(resultado).toMatchObject({ ok: true, persona: { id: 'projeto/rollo', arquivo: { escopo: 'projeto', nome: 'rollo' } } });
    expect(arquivos.get('projeto/rollo')?.texto).toBe(gerarArquivoDaPersona(rollo));
    expect(await carregarPersonas(porta, 'proj')).toMatchObject([{ nome: 'Rollo', papel: rollo.papel }]);
  });

  it('renomear ou mudar o escopo grava o novo e apaga o antigo', async () => {
    const { porta, arquivos, chamadas } = disco();
    const salva = await gravarPersona(porta, 'proj', rollo, []);
    if (!salva.ok) throw new Error('falhou');
    await gravarPersona(porta, 'proj', { ...salva.persona, nome: 'Rollo Front', escopo: 'global' }, []);
    expect([...arquivos.keys()]).toEqual(['global/rollo-front']);
    expect(chamadas).toEqual(['gravar projeto/rollo', 'gravar global/rollo-front', 'apagar projeto/rollo']);
  });

  it('não sobrescreve o arquivo de outra persona nem grava sem nome', async () => {
    const { porta, chamadas } = disco();
    const outra = lerArquivoDaPersona('rollo', 'projeto', 'x');
    expect(await gravarPersona(porta, 'proj', { ...novaPersona([]), nome: 'Rollo' }, [outra])).toEqual({ ok: false, motivo: 'Já existe uma persona deste projeto gravada como rollo.md.' });
    expect(await gravarPersona(porta, 'proj', { ...novaPersona([]), nome: '  ' }, [])).toMatchObject({ ok: false });
    expect(chamadas).toEqual([]);
  });

  it('projeto não confiável: explica o motivo', async () => {
    const { porta } = disco('ACESSO_NEGADO');
    const resultado = await gravarPersona(porta, 'proj', rollo, []);
    expect(resultado).toMatchObject({ ok: false, motivo: expect.stringContaining('não é confiável') });
  });
});

describe('apagarPersona', () => {
  it('apaga o arquivo; persona nunca salva só sai da lista; arquivo sumido não é erro', async () => {
    const { porta, arquivos, chamadas } = disco();
    await gravarPersona(porta, 'proj', rollo, []);
    expect(await apagarPersona(porta, 'proj', lerArquivoDaPersona('rollo', 'projeto', ''))).toEqual({ ok: true });
    expect(arquivos.size).toBe(0);
    expect(await apagarPersona(porta, 'proj', novaPersona([]))).toEqual({ ok: true });
    expect(await apagarPersona(porta, 'proj', lerArquivoDaPersona('sumiu', 'projeto', ''))).toEqual({ ok: true });
    expect(chamadas.filter((c) => c.startsWith('apagar'))).toEqual(['apagar projeto/rollo', 'apagar projeto/sumiu']);
  });
});
