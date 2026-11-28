// Observador de disco de verdade (D-144, D-052, plano 04, tarefa 3): o `@parcel/watcher` nativo, atrás do `criarObservador`, com o
// gerente de observação e o filtro que o principal usa (`!caminhoEscondido`). O serviço de projetos é falso (um projeto local
// disponível numa pasta temporária); o resto é o código do principal. Os tempos contam do fim da operação de disco até a
// emissão chegar ao ouvinte do gerente (o que `arvore.mudou` repassa à interface).
import { spawn } from 'node:child_process';
import { appendFileSync, mkdirSync, renameSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { build } from 'vite';
import { afterAll, afterEach, describe, expect, it } from 'vitest';
import type { MudancaDoProjeto, MudancaNaArvore } from '../../../src/compartilhado/arvore/contrato';
import { caminhoEscondido } from '../../../src/compartilhado/arvore/escondidos';
import type { VisaoDosProjetos } from '../../../src/compartilhado/projetos/visao';
import { criarObservador, type EventoDeDisco } from '../../../src/principal/arquivos/observador';
import { criarGerenteDeObservacao, type GerenteDeObservacao } from '../../../src/principal/arvore/gerente-de-observacao';
import { JANELA_DO_AGRUPADOR_MS, MAXIMO_DO_AGRUPADOR_MS } from '../../../src/principal/arvore/agrupador';
import { pastaTemporaria } from '../../apoio/temporaria';

const RELATORIO = resolve('saida', 'relatorios', 'observador-medicoes.jsonl');
const area = pastaTemporaria('mimic-observador-');
afterAll(() => rmSync(area, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }), 240_000);

const dormir = (ms: number) => new Promise((r) => setTimeout(r, ms));

function anotar(registro: Record<string, unknown>): void {
  mkdirSync(resolve('saida', 'relatorios'), { recursive: true });
  appendFileSync(RELATORIO, `${JSON.stringify({ ...registro, quando: new Date().toISOString() })}\n`);
  console.log(`[observador-real] ${JSON.stringify(registro)}`);
}

function visaoDe(raiz: string): VisaoDosProjetos {
  return {
    ativoId: 'p',
    workspaces: [],
    workspaceAtivoId: null,
    projetos: [
      {
        id: 'p',
        pastaId: 'p-pasta',
        nome: 'p',
        cor: 'c1',
        caminho: raiz,
        estado: 'disponivel',
        motivo: null,
        interface: { visao: 'editor', arvore: { editor: true, terminal: false, dividir: false }, divisoria: null, larguraDaArvore: null, painelAberto: false, larguraDoPainel: null },
        workspaceId: 'w1',
      },
    ],
  };
}

interface Recebida {
  ms: number;
  mudanca: MudancaNaArvore;
}

interface Montado {
  gerente: GerenteDeObservacao;
  recebidas: Recebida[];
  /** Espera uma emissão que satisfaça `condicao` chegar depois do índice `desde`; devolve o instante em que chegou. */
  esperar(condicao: (m: MudancaNaArvore) => boolean, desde: number, prazoMs?: number): Promise<number>;
}

const abertos: GerenteDeObservacao[] = [];
afterEach(async () => {
  await Promise.all(abertos.splice(0).map((g) => g.encerrar()));
});

/** Gerente real sobre `raiz`, já `ativa` e com a emissão `todas` da assinatura (emenda 3) consumida. */
async function montar(raiz: string): Promise<Montado> {
  const recebidas: Recebida[] = [];
  const visao = visaoDe(raiz);
  const gerente = criarGerenteDeObservacao({
    servico: { visao: () => visao, aoMudar: () => () => undefined, raizDe: () => raiz },
    observador: criarObservador(),
    tipoDeUnidade: () => Promise.resolve('fixa'),
    filtro: (r) => !caminhoEscondido(r),
  });
  abertos.push(gerente);
  gerente.aoMudar((m: MudancaDoProjeto) => recebidas.push({ ms: performance.now(), mudanca: m.mudanca }));
  const esperar = async (condicao: (m: MudancaNaArvore) => boolean, desde: number, prazoMs = 5_000): Promise<number> => {
    const limite = performance.now() + prazoMs;
    for (;;) {
      const achada = recebidas.slice(desde).find((r) => condicao(r.mudanca));
      if (achada) return achada.ms;
      if (performance.now() > limite) throw new Error(`a emissão esperada não chegou em ${prazoMs} ms; chegaram: ${JSON.stringify(recebidas.slice(desde).map((r) => r.mudanca))}`);
      await dormir(5);
    }
  };
  gerente.iniciar();
  await esperar((m) => m.tipo === 'observacao' && m.estado === 'ativa', 0);
  await esperar((m) => m.tipo === 'todas', 0);
  return { gerente, recebidas, esperar };
}

/** Cria `quantos` arquivos vazios em `pasta` a partir de um processo Node à parte; resolve quando ele termina. */
function criarEmOutroProcesso(pasta: string, quantos: number): Promise<void> {
  const codigo = `const {writeFileSync}=require('node:fs');const {join}=require('node:path');for(let i=0;i<${quantos};i++)writeFileSync(join(process.argv[1],'arquivo'+i+'.txt'),'');`;
  const filho = spawn(process.execPath, ['-e', codigo, pasta], { stdio: 'ignore' });
  return new Promise((pronto, falhou) => filho.once('exit', (codigoDeSaida) => (codigoDeSaida === 0 ? pronto() : falhou(new Error(`o criador saiu com ${codigoDeSaida}`)))));
}

const sujou = (pasta: string) => (m: MudancaNaArvore) => m.tipo === 'pastas' && m.pastas.includes(pasta);

let contador = 0;
function novaRaiz(): string {
  const raiz = join(area, `r${contador++}`);
  mkdirSync(raiz, { recursive: true });
  return raiz;
}

describe('CA-02.3: @tempo observador real', () => {
  it('criar, apagar e renomear um arquivo numa subpasta entregam a pasta certa em até 1 s do fim da operação', async () => {
    const raiz = novaRaiz();
    mkdirSync(join(raiz, 'src', 'sub'), { recursive: true });
    const { recebidas, esperar } = await montar(raiz);
    const tempos: Record<string, number> = {};
    const operacoes: Array<[string, () => void]> = [
      ['criar', () => writeFileSync(join(raiz, 'src', 'sub', 'a.ts'), 'x')],
      ['renomear', () => renameSync(join(raiz, 'src', 'sub', 'a.ts'), join(raiz, 'src', 'sub', 'b.ts'))],
      ['apagar', () => unlinkSync(join(raiz, 'src', 'sub', 'b.ts'))],
    ];
    for (const [nome, operacao] of operacoes) {
      // Cada operação numa janela própria do agrupador: a anterior já emitiu e a janela fechou.
      await dormir(MAXIMO_DO_AGRUPADOR_MS + 100);
      const desde = recebidas.length;
      operacao();
      const fim = performance.now();
      const chegou = await esperar(sujou('src\\sub'), desde);
      tempos[nome] = Math.round(chegou - fim);
      // Só a pasta-mãe do arquivo fica suja; nenhuma releitura de tudo.
      for (const r of recebidas.slice(desde)) expect(r.mudanca).toEqual({ tipo: 'pastas', pastas: ['src\\sub'] });
    }
    anotar({ teste: 'criar, renomear, apagar', ms: tempos });
    for (const ms of Object.values(tempos)) expect(ms).toBeLessThanOrEqual(1_000);
  });

  it('criar 20.000 arquivos numa pasta emite no máximo uma vez a cada 300 ms e nunca todas', async () => {
    const raiz = novaRaiz();
    mkdirSync(join(raiz, 'rajada'));
    const { recebidas, esperar } = await montar(raiz);
    const desde = recebidas.length;
    const inicio = performance.now();
    // Os arquivos nascem em outro processo (como num `npm install` ou `git checkout`): criá-los aqui com escrita síncrona
    // pararia a linha de execução do teste, e os eventos só seriam entregues no fim, todos de uma vez.
    await criarEmOutroProcesso(join(raiz, 'rajada'), 20_000);
    const fim = performance.now();
    // A última criação também chega: a pasta fica suja depois do fim da rajada.
    const ultima = await esperar((m) => m.tipo === 'pastas', desde);
    await dormir(1_000);
    const emissoes = recebidas.slice(desde);
    const depoisDoFim = emissoes.filter((r) => r.ms >= fim);
    const intervalos = emissoes.slice(1).map((r, i) => Math.round(r.ms - emissoes[i]!.ms));
    anotar({ teste: 'rajada 20.000', msDaRajada: Math.round(fim - inicio), emissoes: emissoes.length, menorIntervalo: Math.min(...intervalos), intervalos });
    expect(ultima).toBeGreaterThan(0);
    expect(emissoes.length).toBeGreaterThan(0);
    expect(depoisDoFim.length).toBeGreaterThan(0);
    // Uma pasta suja por janela: toda emissão é só a pasta da rajada, nunca `todas` (nem estouro do buffer nem teto de pastas).
    for (const r of emissoes) expect(r.mudanca).toEqual({ tipo: 'pastas', pastas: ['rajada'] });
    // No máximo uma emissão a cada 300 ms enquanto a rajada dura. A última janela é a exceção da regra (D-052): ela fecha
    // 150 ms depois do último evento, sem esperar o teto, então só ela pode vir antes de 300 ms da anterior (nunca antes de 150).
    expect(intervalos.length).toBeGreaterThan(0);
    for (const ms of intervalos.slice(0, -1)) expect(ms).toBeGreaterThanOrEqual(MAXIMO_DO_AGRUPADOR_MS);
    expect(intervalos.at(-1)!).toBeGreaterThanOrEqual(JANELA_DO_AGRUPADOR_MS);
  }, 180_000);

  it('mudanças dentro de .git, na raiz e em subpasta de qualquer nível, não chegam ao gerente nem ao agrupador', async () => {
    const raiz = novaRaiz();
    for (const pasta of ['.git\\refs\\heads', 'pacote\\.git', 'a\\b\\c\\.GIT\\objects']) mkdirSync(join(raiz, pasta), { recursive: true });
    mkdirSync(join(raiz, 'src'));
    // O observador cru também: o `ignore` do `@parcel/watcher` já corta `.git` em qualquer nível.
    const crus: EventoDeDisco[] = [];
    const assinada = await criarObservador().assinar(raiz, (lote) => crus.push(...lote), () => undefined);
    if (!assinada.ok) throw new Error(assinada.erro.codigo);
    try {
      const { recebidas, esperar } = await montar(raiz);
      const desde = recebidas.length;
      writeFileSync(join(raiz, '.git', 'index'), 'x');
      writeFileSync(join(raiz, '.git', 'refs', 'heads', 'main'), 'x');
      writeFileSync(join(raiz, 'pacote', '.git', 'HEAD'), 'x');
      writeFileSync(join(raiz, 'a', 'b', 'c', '.GIT', 'objects', 'pack'), 'x');
      renameSync(join(raiz, '.git', 'index'), join(raiz, '.git', 'index.lock'));
      await dormir(1_000);
      expect(recebidas.slice(desde).map((r) => r.mudanca)).toEqual([]);
      // Controle positivo: o observador está vivo e entrega o que não é `.git`.
      writeFileSync(join(raiz, 'src', 'controle.txt'), 'x');
      await esperar(sujou('src'), desde);
      expect(recebidas.slice(desde).map((r) => r.mudanca)).toEqual([{ tipo: 'pastas', pastas: ['src'] }]);
      await dormir(200);
      // O `ignore` do `@parcel/watcher` diferencia caixa: `.GIT` passa por ele e quem o corta é o filtro do gerente (acima).
      expect(crus.map((e) => e.caminho).filter((c) => c.includes('\\.git'))).toEqual([]);
      expect(crus.map((e) => e.caminho)).toContain(join(raiz, 'src', 'controle.txt'));
    } finally {
      await assinada.valor.cancelar();
    }
  });

  it('apagar a raiz do projeto aberto entrega a raiz como pasta suja', async () => {
    const raiz = novaRaiz();
    writeFileSync(join(raiz, 'a.txt'), 'x');
    const { recebidas, esperar } = await montar(raiz);
    const desde = recebidas.length;
    rmSync(raiz, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
    const fim = performance.now();
    const chegou = await esperar((m) => m.tipo === 'todas' || (m.tipo === 'pastas' && m.pastas.includes('')), desde);
    anotar({ teste: 'raiz apagada', ms: Math.round(chegou - fim), mudancas: recebidas.slice(desde).map((r) => r.mudanca) });
    expect(chegou - fim).toBeLessThanOrEqual(1_000);
  });
});

describe('CA-C.4: @tempo observador real', () => {
  it('renomear só a caixa de um arquivo entrega a pasta certa em até 1 s do fim da operação', async () => {
    const raiz = novaRaiz();
    mkdirSync(join(raiz, 'src', 'sub'), { recursive: true });
    writeFileSync(join(raiz, 'src', 'sub', 'leia.txt'), 'x');
    const { recebidas, esperar } = await montar(raiz);
    const desde = recebidas.length;
    renameSync(join(raiz, 'src', 'sub', 'leia.txt'), join(raiz, 'src', 'sub', 'LEIA.txt'));
    const fim = performance.now();
    const chegou = await esperar(sujou('src\\sub'), desde);
    anotar({ teste: 'troca só de caixa', ms: Math.round(chegou - fim) });
    expect(chegou - fim).toBeLessThanOrEqual(1_000);
    for (const r of recebidas.slice(desde)) expect(r.mudanca).toEqual({ tipo: 'pastas', pastas: ['src\\sub'] });
  });
});

describe('CA-02.3: @tempo observador real', () => {
  // O cenário roda num processo Node próprio, empacotado do código-fonte (como o arnês do Electron), para o teste ver se o
  // processo sai sozinho: uma assinatura nativa viva segura o processo (o controle positivo `nada` prova que o teste enxerga isso).
  let cenario: Promise<string> | null = null;
  const empacotado = (): Promise<string> => {
    const pasta = resolve('saida', 'cenario-observador', String(process.pid));
    cenario ??= build({
      configFile: false,
      logLevel: 'silent',
      define: { __MIMIC_TESTE__: 'true', __MIMIC_DEV__: 'false' },
      build: {
        ssr: true,
        target: 'node24',
        outDir: pasta,
        emptyOutDir: true,
        minify: false,
        rollupOptions: { input: { cenario: resolve('testes', 'apoio', 'cenario-observador.ts') }, output: { format: 'cjs', entryFileNames: '[name].cjs' } },
      },
    }).then(() => join(pasta, 'cenario.cjs'));
    return cenario;
  };
  afterAll(() => rmSync(resolve('saida', 'cenario-observador', String(process.pid)), { recursive: true, force: true }));

  /** Roda o cenário e devolve se o processo saiu sozinho até `prazoMs` depois de escrever PRONTO (e quanto levou). */
  async function rodar(modo: 'encerrar' | 'cancelar' | 'nada', prazoMs: number): Promise<{ saiu: boolean; ms: number; saida: string }> {
    const script = await empacotado();
    const raiz = novaRaiz();
    const filho = spawn(process.execPath, [script, raiz, modo], { stdio: ['ignore', 'pipe', 'pipe'] });
    let saida = '';
    filho.stderr.on('data', (d: Buffer) => (saida += d.toString()));
    const saiu = new Promise<void>((r) => filho.once('exit', () => r()));
    await new Promise<void>((pronto, falhou) => {
      filho.stdout.on('data', (d: Buffer) => {
        saida += d.toString();
        if (saida.includes('PRONTO')) pronto();
        if (saida.includes('FALHOU')) falhou(new Error(saida));
      });
      filho.once('exit', () => (saida.includes('PRONTO') ? pronto() : falhou(new Error(`o cenário saiu antes de PRONTO: ${saida}`))));
    });
    const inicio = performance.now();
    const venceu = await Promise.race([saiu.then(() => true), dormir(prazoMs).then(() => false)]);
    const ms = Math.round(performance.now() - inicio);
    if (!venceu) {
      filho.kill();
      await saiu;
    }
    return { saiu: venceu, ms, saida };
  }

  it('depois de encerrar o processo de teste sai sem linha de execução pendurada', async () => {
    const encerrado = await rodar('encerrar', 5_000);
    const cancelado = await rodar('cancelar', 5_000);
    // Controle positivo: com a assinatura viva, o processo não sai sozinho.
    const vivo = await rodar('nada', 3_000);
    anotar({ teste: 'saída do processo', encerrar: encerrado.ms, cancelar: cancelado.ms, semSoltar: vivo.saiu ? vivo.ms : 'não saiu' });
    expect(encerrado.saiu, encerrado.saida).toBe(true);
    expect(cancelado.saiu, cancelado.saida).toBe(true);
    expect(vivo.saiu, vivo.saida).toBe(false);
  }, 120_000);
});
