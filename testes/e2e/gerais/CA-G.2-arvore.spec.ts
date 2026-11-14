import { mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { projetoAtivo } from '../../apoio/arvore-na-interface';
import { abrirMimic } from '../../apoio/abrir-mimic';
import { criarProjeto } from '../../apoio/projeto-de-teste';
import { abrirPelaInterface, itensDaArvore } from '../../apoio/projetos-na-interface';
import { pastaTemporaria } from '../../apoio/temporaria';

// CA-G.2 (cláusulas da fatia 03, dívida da D-143): pedidos forjados aos canais da árvore, mandados direto por
// `window.mimic.arvore` como uma interface comprometida faria, com caminho que sai da pasta do projeto. Todos são recusados
// pelo principal antes de tocar o disco fora do projeto, nada chega ao Sistema (área de transferência e Explorer) e nenhuma
// requisição sai da página (o filtro de CA-G.1 de `abrirMimic` registra qualquer uma).
//
// `arvore.copiarCaminho` não toca o disco (D-152): o texto copiado é o caminho de exibição mais o relativo validado, então a
// junção para fora não é caso dele (copiar o caminho da linha de uma junção é o que a pessoa pede pelo menu). Os casos de
// texto (.., rede, dispositivo, reservado, fluxo alternativo, absoluto) valem para os três.

const FORJADOS: Record<string, string> = {
  'sai com ..': '..\\fora\\segredo.txt',
  'sai com .. no meio': 'src\\..\\..\\segredo.txt',
  'caminho de rede (UNC)': '\\\\servidor\\compartilhado\\x.txt',
  'prefixo de dispositivo': '\\\\?\\C:\\Windows\\win.ini',
  'prefixo de dispositivo com barra normal': '//./C:/Windows/win.ini',
  absoluto: 'C:\\Windows\\win.ini',
  'nome reservado': 'CON',
  'nome reservado com extensão': 'src\\NUL.txt',
  'fluxo alternativo': 'src\\index.ts:segredo',
  'fluxo alternativo com tipo': 'src\\index.ts::$DATA',
};

test('CA-G.2: pedidos forjados a arvore.listarPasta, arvore.copiarCaminho e arvore.mostrarNoExplorer com .., UNC, \\\\?\\, nome reservado, fluxo alternativo e junção para fora são recusados sem rede', async () => {
  const projeto = await criarProjeto('basico');
  const base = pastaTemporaria('mimic-teste-ca-g-2-fora-');
  const fora = join(base, 'fora');
  mkdirSync(fora);
  writeFileSync(join(fora, 'segredo.txt'), 'segredo\n');
  mkdirSync(join(fora, 'sub'));
  writeFileSync(join(fora, 'sub', 'mais.txt'), 'mais\n');
  symlinkSync(fora, join(projeto.pasta, 'juncao-fora'), 'junction');
  const mimic = await abrirMimic();
  const { janela } = mimic;
  try {
    await abrirPelaInterface(mimic, projeto.pasta);
    await expect(itensDaArvore(janela).first()).toBeVisible();
    const { projetoId, pastaId } = await projetoAtivo(janela);
    const pedir = (canal: 'listarPasta' | 'copiarCaminho' | 'mostrarNoExplorer', relativo: string) =>
      janela.evaluate(
        async ({ canal, e }) => {
          const api = window.mimic.arvore as unknown as Record<string, (e: object) => Promise<{ ok: boolean; erro?: { codigo: string } }>>;
          const r = await api[canal]!(canal === 'copiarCaminho' ? { ...e, forma: 'relativo' } : e);
          return r.ok ? 'aceito' : r.erro!.codigo;
        },
        { canal, e: { projetoId, pastaId, relativo } },
      );

    const recebidos: string[] = [];
    for (const [caso, relativo] of Object.entries(FORJADOS)) {
      for (const canal of ['listarPasta', 'copiarCaminho', 'mostrarNoExplorer'] as const) {
        recebidos.push(`${canal} ${caso}: ${await pedir(canal, relativo)}`);
      }
    }
    // Junção para fora: listar a junção e listar ou mostrar o que está do outro lado.
    for (const [canal, relativo] of [
      ['listarPasta', 'juncao-fora'],
      ['listarPasta', 'juncao-fora\\sub'],
      ['mostrarNoExplorer', 'juncao-fora\\segredo.txt'],
      ['mostrarNoExplorer', 'juncao-fora\\sub\\mais.txt'],
    ] as const) {
      recebidos.push(`${canal} junção ${relativo}: ${await pedir(canal, relativo)}`);
    }
    const esperado = [
      ...Object.keys(FORJADOS).flatMap((caso) => ['listarPasta', 'copiarCaminho', 'mostrarNoExplorer'].map((canal) => `${canal} ${caso}: ENTRADA_INVALIDA`)),
      'listarPasta junção juncao-fora: FORA_DO_PROJETO',
      'listarPasta junção juncao-fora\\sub: FORA_DO_PROJETO',
      'mostrarNoExplorer junção juncao-fora\\segredo.txt: FORA_DO_PROJETO',
      'mostrarNoExplorer junção juncao-fora\\sub\\mais.txt: FORA_DO_PROJETO',
    ];
    expect(recebidos).toEqual(esperado);
    // Um caminho que não existe do outro lado da junção também é recusado (hoje como NAO_ENCONTRADO, antes da conferência
    // de confinamento) e nada é listado.
    expect(await pedir('listarPasta', 'juncao-fora\\nao-existe')).not.toBe('aceito');

    // Nada chegou ao Sistema: nem texto copiado, nem Explorer.
    const chamadas = (await janela.evaluate(() => window.mimicTeste!.sistema.chamadas())).filter((c) => c.acao !== 'escolherPasta');
    expect(chamadas).toEqual([]);
    // O controle positivo: o mesmo canal aceita um relativo de dentro. A própria junção é um item do projeto: o Explorer marca o
    // link dentro da pasta do projeto, sem seguir para o alvo (D-152).
    expect(await pedir('listarPasta', 'src')).toBe('aceito');
    expect(await pedir('mostrarNoExplorer', 'src\\index.ts')).toBe('aceito');
    expect(await pedir('mostrarNoExplorer', 'juncao-fora')).toBe('aceito');
    expect((await janela.evaluate(() => window.mimicTeste!.sistema.chamadas())).filter((c) => c.acao === 'selecionarNoExplorer').map((c) => c.valor)).toEqual([
      join(projeto.pasta, 'src', 'index.ts'),
      join(projeto.pasta, 'juncao-fora'),
    ]);
    expect(mimic.requisicoesBarradas()).toEqual([]);
    expect(await janela.evaluate(() => window.mimicTeste!.barradas())).toBe(0);
  } finally {
    await mimic.fechar();
    rmSync(join(projeto.pasta, 'juncao-fora'), { force: true });
    await projeto.limpar();
    rmSync(base, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});
