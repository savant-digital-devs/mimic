import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { abrirMimic } from '../../apoio/abrir-mimic';
import { eventosDoLog } from '../../apoio/segunda-instancia';
import { pastaTemporaria } from '../../apoio/temporaria';

// CA-G.9 (cláusulas da fundação): arquivo de 0 byte com cópia boa recupera sem perda; arquivo de versão mais nova não é
// sobrescrito; valores hostis são saneados. As cláusulas "recebe a próxima cor" e "o Mimic avisa" fecham na fatia 03.

function novaPasta(): { pasta: string; dados: string; apagar(): void } {
  const execucao = process.env.MIMIC_EXECUCAO_TESTE ?? `avulsa-${process.pid}`;
  const pasta = pastaTemporaria(`mimic-teste-${execucao}-`);
  const dados = join(pasta, 'dados');
  mkdirSync(dados, { recursive: true });
  return { pasta, dados, apagar: () => rmSync(pasta, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }) };
}

// Formato 2 de projetos.json (tarefa 5 do plano 03): a cópia íntegra já está no formato atual e volta igual.
const projetoValido = {
  id: 'p1',
  nomeExibicao: 'Meu projeto',
  cor: 'c3',
  aberto: true,
  interface: { visao: 'editor', arvore: { editor: true, terminal: false, dividir: false }, divisoria: null },
  pastas: [{ id: 'f1', caminho: 'C:\\Users\\x\\codigo', ultimaChave: null }],
  config: {},
};
// Formato 1, para o caso hostil passar também pela migração.
const projetoV1 = { id: 'p1', nomeExibicao: 'Meu projeto', cor: 'c3', pastas: [{ id: 'f1', caminho: 'C:\\Users\\x\\codigo' }], config: {} };

test('CA-G.9: arquivo de 0 byte com cópia íntegra recupera sem perda', async () => {
  const { pasta, dados, apagar } = novaPasta();
  const copia = { versaoEsquema: 2, projetoAtivoId: 'p1', projetos: [projetoValido] };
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
  const copia = { versaoEsquema: 2, projetoAtivoId: null, projetos: [projetoValido] };
  writeFileSync(join(dados, 'projetos.json'), '{"versaoEsquema":1,"projetoAtivoId":null,"proj');
  writeFileSync(join(dados, 'projetos.json.bak'), JSON.stringify(copia));
  const mimic = await abrirMimic({ pastaDados: pasta });
  try {
    expect(JSON.parse(readFileSync(join(dados, 'projetos.json'), 'utf8'))).toEqual(copia);
  } finally {
    await mimic.fechar();
    apagar();
  }
});

test('CA-G.9: arquivo de versão mais nova não é sobrescrito, nem ao fechar o Mimic', async () => {
  const { pasta, dados, apagar } = novaPasta();
  const original = `{"versaoEsquema":99,"projetoAtivoId":null,"projetos":[],"recursoDoFuturo":{"a":[1,2,3]}}`;
  for (const nome of ['projetos.json', 'configuracoes.json', 'janela.json']) writeFileSync(join(dados, nome), original);
  const mimic = await abrirMimic({ pastaDados: pasta });
  try {
    // A janela abre com os padrões e se move: mesmo assim nada é gravado por cima.
    await mimic.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setBounds({ x: 30, y: 30, width: 900, height: 600 }));
  } finally {
    await mimic.fechar();
  }
  try {
    for (const nome of ['projetos.json', 'configuracoes.json', 'janela.json']) expect(readFileSync(join(dados, nome), 'utf8')).toBe(original);
    expect(readdirSync(dados).sort()).toEqual(['configuracoes.json', 'janela.json', 'projetos.json']);
    expect(eventosDoLog(pasta, 'dados.aviso').map((l) => l.estado)).toEqual(['versao-mais-nova', 'versao-mais-nova', 'versao-mais-nova']);
  } finally {
    apagar();
  }
});

test('CA-G.9: valores hostis são saneados, a janela abre visível e o arquivo regravado não os contém', async () => {
  const { pasta, dados, apagar } = novaPasta();
  const corHostil = 'red;background:url(x)';
  writeFileSync(
    join(dados, 'projetos.json'),
    JSON.stringify({
      versaoEsquema: 1,
      projetoAtivoId: 'p1',
      projetos: [
        { ...projetoV1, cor: corHostil, nomeExibicao: 'N'.repeat(1024 * 1024) },
        { id: 'p2', nomeExibicao: 'Raiz', cor: 'c2', pastas: [{ id: 'f9', caminho: 'C:\\' }, { id: 'f10', caminho: 'C:\\Users\\x\\ok' }], config: {} },
      ],
    }),
  );
  writeFileSync(join(dados, 'janela.json'), JSON.stringify({ versaoEsquema: 1, x: 99999, y: 99999, largura: 1000, altura: 700, maximizada: false, paineis: {} }));
  const mimic = await abrirMimic({ pastaDados: pasta });
  try {
    // A janela está visível, dentro de algum monitor.
    const posicao = await mimic.app.evaluate(({ BrowserWindow, screen }) => {
      const janela = BrowserWindow.getAllWindows()[0]!;
      const b = janela.getBounds();
      const dentro = screen.getAllDisplays().some((d) => {
        const w = d.workArea;
        return Math.min(b.x + b.width, w.x + w.width) - Math.max(b.x, w.x) >= 120 && Math.min(b.y + b.height, w.y + w.height) - Math.max(b.y, w.y) >= 60;
      });
      return { visivel: janela.isVisible(), dentro };
    });
    expect(posicao).toEqual({ visivel: true, dentro: true });

    // O arquivo regravado no abrir já está limpo.
    const bruto = readFileSync(join(dados, 'projetos.json'), 'utf8');
    expect(bruto).not.toContain('red;background');
    expect(bruto.length).toBeLessThan(10_000);
    const projetos = JSON.parse(bruto) as { versaoEsquema: number; projetos: { id: string; nomeExibicao: string; cor: string; pastas: { caminho: string }[] }[] };
    // Formato 1 migrado para o 2; nome cortado em 40 (D-109); cor inválida vira nula e recebe a menor livre entre os abertos (c2 em uso).
    expect(projetos.versaoEsquema).toBe(2);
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
