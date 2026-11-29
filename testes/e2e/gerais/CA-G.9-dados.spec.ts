import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { DADOS_DESCARTADOS, DADOS_VERSAO_MAIS_NOVA } from '../../../src/compartilhado/textos';
import { abrirMimic } from '../../apoio/abrir-mimic';
import { criarProjeto } from '../../apoio/projeto-de-teste';
import { escolherPasta, projetosDaBarra, quantosProjetosAbertos } from '../../apoio/projetos-na-interface';
import { eventosDoLog } from '../../apoio/segunda-instancia';
import { pastaTemporaria } from '../../apoio/temporaria';

// CA-G.9: arquivo de 0 byte ou truncado com cópia boa recupera sem perda; cor inválida recebe a próxima cor e os demais ficam;
// arquivo de versão mais nova não é sobrescrito e o Mimic avisa; valores hostis são ignorados com aviso (textos da D-104;
// avisos dos dados na tarefa 15 do plano 03).

// Plano 18a, tarefa 17: os projetos são lidos no seletor de projetos (R-17.4; os ícones saíram da coluna) e a pasta entra por
// "Abrir pasta…" e "Novo workspace" (R-17.7).

/** Os caminhos dos projetos abertos, como o principal os publica (o nome falado das opções do seletor não leva o caminho). */
async function caminhos(janela: Page): Promise<string[]> {
  const visao = await janela.evaluate(() => window.mimic.projetos.listar({}));
  if (!visao.ok) throw new Error('projetos.listar falhou');
  return visao.valor.projetos.map((p) => p.caminho);
}
const erroComTexto = (janela: Page, texto: string) => janela.getByRole('region', { name: 'Avisos' }).getByRole('alert').filter({ hasText: texto });

function novaPasta(): { pasta: string; dados: string; apagar(): void } {
  const execucao = process.env.MIMIC_EXECUCAO_TESTE ?? `avulsa-${process.pid}`;
  const pasta = pastaTemporaria(`mimic-teste-${execucao}-`);
  const dados = join(pasta, 'dados');
  mkdirSync(dados, { recursive: true });
  return { pasta, dados, apagar: () => rmSync(pasta, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }) };
}

// Formato 5 de projetos.json (F-17): a cópia íntegra já está no formato atual e volta igual.
const projetoValido = {
  id: 'p1',
  nomeExibicao: 'Meu projeto',
  cor: 'c3',
  aberto: true,
  interface: { visao: 'editor', arvore: { editor: true, terminal: false, dividir: false }, divisoria: null, larguraDaArvore: null, painelAberto: false, larguraDoPainel: null },
  task: { modelo: 'tipo-identificador', vinculos: {} },
  pastas: [{ id: 'f1', caminho: 'C:\\Users\\x\\codigo', ultimaChave: null }],
  config: {},
  workspaceId: 'geral',
};
/** Formato 5 (F-17): a raiz com o workspace "Geral" dos projetos acima, já como a carga o deixa. */
const formato5 = (projetoAtivoId: string | null, projetos: object[]) => ({
  versaoEsquema: 5,
  projetoAtivoId,
  projetos,
  workspaceAtivoId: 'geral',
  workspaces: [{ id: 'geral', nome: 'Geral', icone: 'pasta', cor: 'c1', tema: 'padrao', perfil: null, aberto: true, pastaRaiz: null, ultimoProjetoAtivoId: projetoAtivoId }],
  workspacesGuardados: [],
  avisoDeWorkspacesPendente: false,
});
// Formato 1, para o caso hostil passar também pela migração.
const projetoV1 = { id: 'p1', nomeExibicao: 'Meu projeto', cor: 'c3', pastas: [{ id: 'f1', caminho: 'C:\\Users\\x\\codigo' }], config: {} };

test('CA-G.9: arquivo de 0 byte com cópia íntegra recupera sem perda', async () => {
  const { pasta, dados, apagar } = novaPasta();
  const copia = formato5('p1', [projetoValido]);
  writeFileSync(join(dados, 'projetos.json'), '');
  writeFileSync(join(dados, 'projetos.json.bak'), JSON.stringify(copia));
  const mimic = await abrirMimic({ pastaDados: pasta });
  try {
    expect(JSON.parse(readFileSync(join(dados, 'projetos.json'), 'utf8'))).toEqual(copia);
    expect(eventosDoLog(pasta, 'dados.aviso')).toMatchObject([{ operacao: 'projetos', estado: 'recuperado' }]);
  } finally {
    await mimic.fechar();
    apagar();
  }
});

test('CA-G.9: arquivo truncado com cópia íntegra recupera sem perda', async () => {
  const { pasta, dados, apagar } = novaPasta();
  const copia = formato5(null, [projetoValido]);
  writeFileSync(join(dados, 'projetos.json'), '{"versaoEsquema":1,"projetoAtivoId":null,"proj');
  writeFileSync(join(dados, 'projetos.json.bak'), JSON.stringify(copia));
  const mimic = await abrirMimic({ pastaDados: pasta });
  try {
    // Nada se perde; com o workspace "Geral" ativo e um projeto aberto nele, esse projeto vira o ativo (R-17.5: ativar o
    // workspace ativa o primeiro da lista), lembrado como o último ativo do workspace (R-17.20), e só isso muda. A recuperação
    // grava a cópia íntegra primeiro e a escolha do ativo da partida grava logo depois: o arquivo é relido até a segunda gravação.
    await expect.poll(() => JSON.parse(readFileSync(join(dados, 'projetos.json'), 'utf8'))).toEqual({ ...copia, projetoAtivoId: 'p1', workspaces: [{ ...copia.workspaces[0], ultimoProjetoAtivoId: 'p1' }] });
  } finally {
    await mimic.fechar();
    apagar();
  }
});

test('CA-G.9: projeto com cor inválida entre c1 e c2 recebe Lilás (c3), os outros ficam iguais e o aviso de descartados aparece', async () => {
  const { pasta, dados, apagar } = novaPasta();
  const projeto = (id: string, nome: string, cor: unknown, i: number) => ({
    ...projetoValido,
    id,
    nomeExibicao: nome,
    cor,
    pastas: [{ id: `f${i}`, caminho: `C:\\Users\\x\\codigo-${i}`, ultimaChave: null }],
  });
  const lidos = [projeto('p1', 'Um', 'c1', 1), projeto('p2', 'Dois', 'roxo;color:red', 2), projeto('p3', 'Tres', 'c2', 3)];
  writeFileSync(join(dados, 'projetos.json'), JSON.stringify(formato5('p1', lidos)));
  const mimic = await abrirMimic({ pastaDados: pasta });
  try {
    await expect(erroComTexto(mimic.janela, DADOS_DESCARTADOS)).toHaveCount(1);
    // Na tela: a ordem e as cores dos outros dois não mudam; o do meio fica com a menor livre entre os abertos, Lilás (c3).
    await expect.poll(() => quantosProjetosAbertos(mimic.janela)).toBe(3);
    const cores = (await projetosDaBarra(mimic.janela)).map((p) => p.cor);
    expect(cores).toEqual(['c1', 'c3', 'c2']);
    const gravado = JSON.parse(readFileSync(join(dados, 'projetos.json'), 'utf8')) as { projetos: Record<string, unknown>[] };
    expect(gravado.projetos[0]).toEqual(lidos[0]);
    expect(gravado.projetos[1]).toEqual({ ...lidos[1], cor: 'c3' });
    expect(gravado.projetos[2]).toEqual(lidos[2]);
  } finally {
    await mimic.fechar();
    apagar();
  }
});

// D-138 (5): a posição e o tamanho da janela voltam ao padrão sem aviso; só o log registra.
test('janela.json ilegível sozinho é reiniciado sem nenhum aviso na tela', async () => {
  const { pasta, dados, apagar } = novaPasta();
  writeFileSync(join(dados, 'janela.json'), Buffer.from([0x00, 0xff, 0xfe, 0x7b, 0x00]));
  const mimic = await abrirMimic({ pastaDados: pasta });
  try {
    expect(eventosDoLog(pasta, 'dados.aviso')).toMatchObject([{ operacao: 'janela', estado: 'reiniciado' }]);
    // A lista do principal (lida pela interface na carga) não tem aviso, e a tela também não.
    const lista = await mimic.janela.evaluate(() => window.mimic.avisos.listar({}));
    expect(lista).toEqual({ ok: true, valor: [] });
    await expect(mimic.janela.getByRole('region', { name: 'Avisos' }).getByRole('alert')).toHaveCount(0);
  } finally {
    await mimic.fechar();
    apagar();
  }
});

test('CA-G.9: arquivo de versão mais nova não é sobrescrito, nem ao fechar o Mimic', async () => {
  const { pasta, dados, apagar } = novaPasta();
  const original = `{"versaoEsquema":99,"projetoAtivoId":null,"projetos":[],"recursoDoFuturo":{"a":[1,2,3]}}`;
  // F-18: notificacoes.json também é do Armazem; sem ele, o Mimic o criaria (linha de base) e a lista abaixo mudaria.
  const arquivos = ['configuracoes.json', 'janela.json', 'notificacoes.json', 'projetos.json'];
  for (const nome of arquivos) writeFileSync(join(dados, nome), original);
  const mimic = await abrirMimic({ pastaDados: pasta });
  try {
    // A janela abre com os padrões e se move: mesmo assim nada é gravado por cima.
    await mimic.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setBounds({ x: 30, y: 30, width: 900, height: 600 }));
  } finally {
    await mimic.fechar();
  }
  try {
    for (const nome of arquivos) expect(readFileSync(join(dados, nome), 'utf8')).toBe(original);
    expect(readdirSync(dados).sort()).toEqual(arquivos);
    expect(eventosDoLog(pasta, 'dados.aviso').map((l) => l.estado)).toEqual(arquivos.map(() => 'versao-mais-nova'));
  } finally {
    apagar();
  }
});

test('CA-G.9: arquivo de versão mais nova mostra o aviso e fica igual byte a byte depois de abrir e renomear um projeto e fechar o Mimic', async () => {
  const { pasta, dados, apagar } = novaPasta();
  const projeto = await criarProjeto('basico');
  const original = Buffer.from('{"versaoEsquema":99,"projetoAtivoId":null,"projetos":[],"recursoDoFuturo":{"a":[1,2,3]}}\n', 'utf8');
  writeFileSync(join(dados, 'projetos.json'), original);
  const mimic = await abrirMimic({ pastaDados: pasta });
  const { janela } = mimic;
  try {
    await expect(erroComTexto(janela, DADOS_VERSAO_MAIS_NOVA)).toHaveCount(1);
    // Abrir e renomear valem na tela (em memória), sem tocar o arquivo.
    await escolherPasta(janela, projeto.pasta);
    await expect.poll(() => quantosProjetosAbertos(janela)).toBe(1);
    const renomeado = await janela.evaluate(async () => {
      const visao = await window.mimic.projetos.listar({});
      if (!visao.ok) throw new Error('projetos.listar falhou');
      return window.mimic.projetos.renomear({ projetoId: visao.valor.projetos[0]!.id, nome: 'Renomeado' });
    });
    expect(renomeado.ok).toBe(true);
    await expect.poll(async () => (await projetosDaBarra(janela))[0]?.nome).toBe('Renomeado');
    expect(readFileSync(join(dados, 'projetos.json')).equals(original)).toBe(true);
  } finally {
    await mimic.fechar();
  }
  try {
    expect(readFileSync(join(dados, 'projetos.json')).equals(original)).toBe(true);
    expect(readdirSync(dados).filter((n) => n.startsWith('projetos'))).toEqual(['projetos.json']);
  } finally {
    await projeto.limpar();
    apagar();
  }
});

/** Os valores hostis de CA-G.9 (caminho `C:\`, cor com texto de estilo, nome de 1 MB, janela em x: 99999), no formato 1. */
const COR_HOSTIL = 'red;background:url(x)';
function gravarHostis(dados: string): void {
  writeFileSync(
    join(dados, 'projetos.json'),
    JSON.stringify({
      versaoEsquema: 1,
      projetoAtivoId: 'p1',
      projetos: [
        { ...projetoV1, cor: COR_HOSTIL, nomeExibicao: 'N'.repeat(1024 * 1024) },
        { id: 'p2', nomeExibicao: 'Raiz', cor: 'c2', pastas: [{ id: 'f9', caminho: 'C:\\' }, { id: 'f10', caminho: 'C:\\Users\\x\\ok' }], config: {} },
      ],
    }),
  );
  writeFileSync(join(dados, 'janela.json'), JSON.stringify({ versaoEsquema: 1, x: 99999, y: 99999, largura: 1000, altura: 700, maximizada: false, paineis: {} }));
}

test('CA-G.9: valores hostis mostram o aviso de descartados e o resto abre, com o nome cortado em 40', async () => {
  const { pasta, dados, apagar } = novaPasta();
  gravarHostis(dados);
  const mimic = await abrirMimic({ pastaDados: pasta });
  const { janela } = mimic;
  try {
    // Um aviso só, embora projetos.json e janela.json tenham descartados.
    await expect(erroComTexto(janela, DADOS_DESCARTADOS)).toHaveCount(1);
    await expect.poll(() => quantosProjetosAbertos(janela)).toBe(2);
    expect((await projetosDaBarra(janela)).map((p) => p.nome)).toEqual(['N'.repeat(40), 'Raiz']);
    expect(await caminhos(janela)).toEqual(['C:\\Users\\x\\codigo', 'C:\\Users\\x\\ok']);
    // O texto do aviso não leva caminho de campo nem valor descartado.
    await expect(janela.getByRole('region', { name: 'Avisos' })).not.toContainText('projetos[');
    await expect(janela.getByRole('region', { name: 'Avisos' })).not.toContainText(COR_HOSTIL);
  } finally {
    await mimic.fechar();
    apagar();
  }
});

test('CA-G.9: valores hostis são saneados, a janela abre visível e o arquivo regravado não os contém', async () => {
  const { pasta, dados, apagar } = novaPasta();
  const corHostil = COR_HOSTIL;
  gravarHostis(dados);
  const mimic = await abrirMimic({ pastaDados: pasta });
  try {
    // A janela está visível, dentro de algum monitor. O principal só mostra a janela no `ready-to-show`, que pode chegar
    // depois do `load` em que `abrirMimic` volta (medido: ~250 ms): espera o primeiro quadro, com o prazo padrão do expect.
    const posicao = () =>
      mimic.app.evaluate(({ BrowserWindow, screen }) => {
        const janela = BrowserWindow.getAllWindows()[0]!;
        const b = janela.getBounds();
        const dentro = screen.getAllDisplays().some((d) => {
          const w = d.workArea;
          return Math.min(b.x + b.width, w.x + w.width) - Math.max(b.x, w.x) >= 120 && Math.min(b.y + b.height, w.y + w.height) - Math.max(b.y, w.y) >= 60;
        });
        return { visivel: janela.isVisible(), dentro };
      });
    await expect.poll(posicao).toEqual({ visivel: true, dentro: true });

    // O arquivo regravado no abrir já está limpo.
    const bruto = readFileSync(join(dados, 'projetos.json'), 'utf8');
    expect(bruto).not.toContain('red;background');
    expect(bruto.length).toBeLessThan(10_000);
    const projetos = JSON.parse(bruto) as { versaoEsquema: number; projetos: { id: string; nomeExibicao: string; cor: string; pastas: { caminho: string }[] }[] };
    // Formato 1 migrado para o atual; nome cortado em 40 (D-109); cor inválida vira nula e recebe a menor livre entre os abertos (c2 em uso).
    expect(projetos.versaoEsquema).toBe(5);
    expect(projetos.projetos[0]).toMatchObject({ id: 'p1', nomeExibicao: 'N'.repeat(40), cor: 'c1', aberto: true });
    expect(projetos.projetos[1]?.pastas).toEqual([{ id: 'f10', caminho: 'C:\\Users\\x\\ok', ultimaChave: null }]);

    // Nenhum estilo da página (folhas, atributos de estilo, texto do documento) contém o texto da cor.
    const rastros = await mimic.janela.evaluate((cor) => {
      const folhas = [...document.styleSheets].flatMap((folha) => {
        try {
          return [...folha.cssRules].map((regra) => regra.cssText);
        } catch {
          return [];
        }
      });
      const atributos = [...document.querySelectorAll('[style]')].map((e) => e.getAttribute('style') ?? '');
      return [...folhas, ...atributos, document.documentElement.outerHTML].filter((texto) => texto.includes(cor));
    }, corHostil);
    expect(rastros).toEqual([]);
  } finally {
    await mimic.fechar();
  }
  try {
    // Depois de fechar, a janela guardou uma posição que não é a hostil.
    const janela = JSON.parse(readFileSync(join(dados, 'janela.json'), 'utf8')) as { x: number | null; y: number | null };
    expect(janela.x).not.toBe(99999);
    expect(janela.y).not.toBe(99999);
    expect(readFileSync(join(dados, 'projetos.json'), 'utf8')).not.toContain('red;background');
  } finally {
    apagar();
  }
});
