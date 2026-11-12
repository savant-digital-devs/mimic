import { describe, expect, it } from 'vitest';
import { ConfiguracoesPadrao, EsquemaConfiguracoes, EsquemaJanela, EsquemaProjetos, JanelaPadrao, ProjetosPadrao } from './esquemas';

const projeto = { id: 'p1', nomeExibicao: 'Meu', cor: 'c3', pastas: [{ id: 'f1', caminho: 'C:\\Users\\x\\codigo' }], config: {} };

describe('esquema de projetos', () => {
  it('aceita um projeto válido e preserva campo desconhecido', () => {
    const lido = EsquemaProjetos.parse({ versaoEsquema: 1, projetoAtivoId: 'p1', projetos: [{ ...projeto, futuro: 1 }] });
    expect(lido.projetos[0]).toMatchObject({ ...projeto, futuro: 1 });
  });

  it.each(['red;background:url(x)', 'c9', 7, null])('cor hostil %j volta ao padrão e o resto do projeto fica', (cor) => {
    const lido = EsquemaProjetos.parse({ versaoEsquema: 1, projetoAtivoId: null, projetos: [{ ...projeto, cor }] });
    expect(lido.projetos[0]).toMatchObject({ id: 'p1', nomeExibicao: 'Meu', cor: 'c1' });
  });

  it('nome de 1 MB volta ao padrão', () => {
    const lido = EsquemaProjetos.parse({ versaoEsquema: 1, projetoAtivoId: null, projetos: [{ ...projeto, nomeExibicao: 'x'.repeat(1024 * 1024) }] });
    expect(lido.projetos[0]?.nomeExibicao).toBe('Projeto');
  });

  it.each(['C:\\', 'c:/', '\\\\servidor\\compartilhamento\\', 'relativo\\pasta', 'C:', '', 'C:\\a\0b'])('pasta com caminho %j é descartada', (caminho) => {
    const lido = EsquemaProjetos.parse({ versaoEsquema: 1, projetoAtivoId: null, projetos: [{ ...projeto, pastas: [{ id: 'f1', caminho }, projeto.pastas[0]] }] });
    expect(lido.projetos[0]?.pastas).toEqual([projeto.pastas[0]]);
  });

  it('projeto sem id utilizável é descartado e os outros ficam', () => {
    const lido = EsquemaProjetos.parse({ versaoEsquema: 1, projetoAtivoId: null, projetos: [{ ...projeto, id: '../x' }, 5, projeto] });
    expect(lido.projetos.map((p) => p.id)).toEqual(['p1']);
  });

  it('o padrão é válido', () => {
    expect(EsquemaProjetos.parse(ProjetosPadrao)).toEqual(ProjetosPadrao);
  });
});

describe('esquema de configurações', () => {
  it('campo inválido volta ao padrão e os demais ficam', () => {
    const lido = EsquemaConfiguracoes.parse({ versaoEsquema: 1, salvamentoAutomatico: true, tamanhoFonte: 9000, icones: 'sim' });
    expect(lido).toEqual({ ...ConfiguracoesPadrao, salvamentoAutomatico: true });
  });
});

describe('esquema da janela', () => {
  it('posição absurda volta ao padrão (sem posição) e o tamanho fica', () => {
    const lido = EsquemaJanela.parse({ versaoEsquema: 1, x: 99999, y: 10, largura: 1000, altura: 700, maximizada: true, paineis: {} });
    expect(lido).toMatchObject({ x: null, y: 10, largura: 1000, altura: 700, maximizada: true });
  });

  it('tamanho absurdo volta ao padrão', () => {
    const lido = EsquemaJanela.parse({ versaoEsquema: 1, x: 0, y: 0, largura: 1e9, altura: -5, maximizada: false, paineis: {} });
    expect(lido).toMatchObject({ largura: JanelaPadrao.largura, altura: JanelaPadrao.altura });
  });
});
