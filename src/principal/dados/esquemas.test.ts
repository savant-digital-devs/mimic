import { describe, expect, it } from 'vitest';
import { INTERFACE_PADRAO } from '../../compartilhado/projetos/interface-do-projeto';
import { ConfiguracoesPadrao, EsquemaConfiguracoes, EsquemaJanela, EsquemaProjetos, JanelaPadrao, ProjetosPadrao } from './esquemas';

const interfaceGravada = { visao: 'dividir', arvore: { editor: true, terminal: true, dividir: false }, divisoria: 0.4, larguraDaArvore: 300, painelAberto: true, larguraDoPainel: 400 };
const projeto = {
  id: 'p1',
  nomeExibicao: 'Meu',
  cor: 'c3',
  aberto: true,
  interface: interfaceGravada,
  task: { modelo: 'tipo-identificador', vinculos: {} },
  pastas: [{ id: 'f1', caminho: 'C:\\Users\\x\\codigo', ultimaChave: 'c:\\users\\x\\codigo' }],
  config: {},
  workspaceId: 'w1',
};
const ler = (p: object) => EsquemaProjetos.parse({ versaoEsquema: 2, projetoAtivoId: null, projetos: [p] }).projetos[0];

describe('esquema de projetos (formato 5)', () => {
  it('aceita um projeto válido sem mudar nada e preserva campo desconhecido', () => {
    const lido = EsquemaProjetos.parse({ versaoEsquema: 2, projetoAtivoId: 'p1', projetos: [{ ...projeto, futuro: 1 }] });
    expect(lido.projetos[0]).toEqual({ ...projeto, futuro: 1 });
  });

  it.each(['red;background:url(x)', 'c9', 7, ''])('cor hostil %j vira null e os demais campos do projeto ficam', (cor) => {
    expect(ler({ ...projeto, cor })).toEqual({ ...projeto, cor: null });
  });

  it('cor null é aceita (projeto fechado guarda a cor que tiver)', () => {
    expect(ler({ ...projeto, cor: null })?.cor).toBeNull();
  });

  it('nome que não é texto vira texto vazio (a carga aplica nomeSeguro); nome longo passa como veio', () => {
    expect(ler({ ...projeto, nomeExibicao: 42 })?.nomeExibicao).toBe('');
    expect(ler({ ...projeto, nomeExibicao: 'x'.repeat(1024 * 1024) })?.nomeExibicao).toHaveLength(1024 * 1024);
  });

  it('projeto sem "aberto" lê como aberto; "aberto" que não é booleano também', () => {
    const semAberto: Record<string, unknown> = { ...projeto };
    delete semAberto.aberto;
    expect(ler(semAberto)?.aberto).toBe(true);
    expect(ler({ ...projeto, aberto: 'nao' })?.aberto).toBe(true);
    expect(ler({ ...projeto, aberto: false })?.aberto).toBe(false);
  });

  it('visao "x" volta a editor e a árvore lida fica', () => {
    expect(ler({ ...projeto, interface: { ...interfaceGravada, visao: 'x' } })?.interface).toEqual({ ...interfaceGravada, visao: 'editor' });
  });

  it('cada campo da árvore inválido volta ao seu padrão e os outros ficam (arvore.terminal lido fica)', () => {
    const lido = ler({ ...projeto, interface: { ...interfaceGravada, arvore: { editor: 'sim', terminal: true, dividir: 3 } } });
    expect(lido?.interface.arvore).toEqual({ editor: true, terminal: true, dividir: false });
  });

  it.each([-5, 3, 0, 1, 0.04, 0.96, '0.5'])('divisoria %j fora de 0,05 a 0,95 vira null', (divisoria) => {
    expect(ler({ ...projeto, interface: { ...interfaceGravada, divisoria } })?.interface).toEqual({ ...interfaceGravada, divisoria: null });
  });

  it.each([0.05, 0.5, 0.95])('divisoria %j fica', (divisoria) => {
    expect(ler({ ...projeto, interface: { ...interfaceGravada, divisoria } })?.interface.divisoria).toBe(divisoria);
  });

  it.each([159, 481, 214.5, '300', -1, {}])('larguraDaArvore %j fora de 160 a 480 px inteiros vira null (CA-D.3)', (larguraDaArvore) => {
    expect(ler({ ...projeto, interface: { ...interfaceGravada, larguraDaArvore } })?.interface).toEqual({ ...interfaceGravada, larguraDaArvore: null });
  });

  it.each([160, 214, 480, null])('larguraDaArvore %j fica', (larguraDaArvore) => {
    expect(ler({ ...projeto, interface: { ...interfaceGravada, larguraDaArvore } })?.interface.larguraDaArvore).toBe(larguraDaArvore);
  });

  it.each([undefined, null, 'x', [], 5])('interface %j vira a padrão do mockup', (valor) => {
    expect(ler({ ...projeto, interface: valor })?.interface).toEqual(INTERFACE_PADRAO);
  });

  it('a interface padrão é a do mockup aprovado', () => {
    expect(INTERFACE_PADRAO).toEqual({ visao: 'editor', arvore: { editor: true, terminal: false, dividir: false }, divisoria: null, larguraDaArvore: null, painelAberto: false, larguraDoPainel: null });
  });

  it('pasta sem ultimaChave lê null e o caminho fica', () => {
    expect(ler({ ...projeto, pastas: [{ id: 'f1', caminho: 'C:\\a\\b' }] })?.pastas).toEqual([{ id: 'f1', caminho: 'C:\\a\\b', ultimaChave: null }]);
  });

  it.each([7, '', 'a\u0000b', 'x'.repeat(40000)])('ultimaChave inválida %# vira null e a pasta fica', (ultimaChave) => {
    expect(ler({ ...projeto, pastas: [{ id: 'f1', caminho: 'C:\\a\\b', ultimaChave }] })?.pastas).toEqual([{ id: 'f1', caminho: 'C:\\a\\b', ultimaChave: null }]);
  });

  it.each(['C:\\', 'c:/', '\\\\servidor\\compartilhamento\\', 'relativo\\pasta', 'C:', '', 'C:\\a\u0000b'])('pasta com caminho %j é descartada', (caminho) => {
    const lido = EsquemaProjetos.parse({ versaoEsquema: 2, projetoAtivoId: null, projetos: [{ ...projeto, pastas: [{ id: 'f1', caminho }, projeto.pastas[0]] }] });
    expect(lido.projetos[0]?.pastas).toEqual([projeto.pastas[0]]);
  });

  it('projeto sem id utilizável é descartado e os outros ficam', () => {
    const lido = EsquemaProjetos.parse({ versaoEsquema: 2, projetoAtivoId: null, projetos: [{ ...projeto, id: '../x' }, 5, projeto] });
    expect(lido.projetos.map((p) => p.id)).toEqual(['p1']);
  });

  it('o padrão é válido e está no formato 5', () => {
    expect(EsquemaProjetos.parse(ProjetosPadrao)).toEqual(ProjetosPadrao);
    expect(ProjetosPadrao.versaoEsquema).toBe(5);
  });
});

describe('esquema de projetos: workspaces (formato 5, R-17.20)', () => {
  const workspace = { id: 'w1', nome: 'Trabalho', icone: 'react', cor: 'c2', tema: 'free', perfil: 'savant', aberto: false, pastaRaiz: 'C:\\codigo\\trab', ultimoProjetoAtivoId: 'p1' };
  const lerW = (w: object) => EsquemaProjetos.parse({ versaoEsquema: 5, projetoAtivoId: null, projetos: [], workspaces: [w] }).workspaces[0];

  it('aceita um workspace válido sem mudar nada e preserva campo desconhecido', () => {
    expect(lerW({ ...workspace, futuro: 1 })).toEqual({ ...workspace, futuro: 1 });
  });

  it('ícone desconhecido vira pasta, tema inválido vira Padrão, cor inválida vira nula, e os outros campos ficam', () => {
    expect(lerW({ ...workspace, icone: '../x.svg', tema: 'neon', cor: 'red;x' })).toEqual({ ...workspace, icone: 'pasta', tema: 'padrao', cor: null });
  });

  it('perfil com caractere de controle, vazio ou acima de 200 vira nulo; pasta-raiz de disco vira nula; workspace sem id válido sai', () => {
    for (const perfil of ['a\nb', '', 'x'.repeat(201), 7]) expect(lerW({ ...workspace, perfil })?.perfil).toBeNull();
    expect(lerW({ ...workspace, pastaRaiz: 'C:\\' })?.pastaRaiz).toBeNull();
    expect(EsquemaProjetos.parse({ versaoEsquema: 5, projetos: [], workspaces: [{ ...workspace, id: '../x' }, workspace] }).workspaces).toEqual([workspace]);
  });

  it('sem os campos do formato 5, a raiz lê sem workspace, sem guardados e sem aviso pendente; workspaceId hostil do projeto lê nulo', () => {
    const lido = EsquemaProjetos.parse({ versaoEsquema: 5, projetoAtivoId: null, projetos: [{ ...projeto, workspaceId: 42 }], workspaceAtivoId: 'x;y', avisoDeWorkspacesPendente: 'sim' });
    expect(lido).toMatchObject({ workspaceAtivoId: null, workspaces: [], workspacesGuardados: [], avisoDeWorkspacesPendente: false });
    expect(lido.projetos[0]?.workspaceId).toBeNull();
  });

  it('guardados: no máximo 50, os mais novos (os últimos); sem pasta-raiz válida a entrada sai', () => {
    const guardado = (n: number) => ({ pastaRaiz: `C:\\raiz${n}`, nome: `R${n}`, icone: 'pasta', cor: 'c1', tema: 'padrao', perfil: null });
    const lido = EsquemaProjetos.parse({ versaoEsquema: 5, projetos: [], workspacesGuardados: [{ ...guardado(0), pastaRaiz: 'C:\\' }, ...Array.from({ length: 60 }, (_, n) => guardado(n + 1))] });
    expect(lido.workspacesGuardados).toHaveLength(50);
    expect(lido.workspacesGuardados[0]?.nome).toBe('R11');
    expect(lido.workspacesGuardados.at(-1)?.nome).toBe('R60');
  });
});

describe('esquema de configurações', () => {
  it('campo inválido volta ao padrão e os demais ficam', () => {
    const lido = EsquemaConfiguracoes.parse({ versaoEsquema: 2, salvamentoAutomatico: false, tamanhoFonte: 9000, icones: 'sim' });
    expect(lido).toEqual({ ...ConfiguracoesPadrao, salvamentoAutomatico: false });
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
