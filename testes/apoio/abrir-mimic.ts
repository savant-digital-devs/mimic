import { appendFileSync, existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { _electron as electron, type ElectronApplication, type Page } from '@playwright/test';

export interface OpcoesAbrirMimic {
  /** Reaproveita uma pasta de dados (para reiniciar o Mimic no mesmo teste). Sem ela, cria uma temporária. */
  pastaDados?: string;
  env?: Record<string, string>;
  artefato?: 'teste' | 'diario';
  /**
   * Prefixos de endereço cuja barragem este teste provoca de propósito. Só as barradas que não
   * casam com algum prefixo vão para o arquivo que a preparação global confere.
   */
  barradasEsperadas?: string[];
}

export interface MimicAberto {
  app: ElectronApplication;
  janela: Page;
  pastaDados: string;
  requisicoesBarradas(): string[];
  fechar(): Promise<void>;
}

/** Arquivo onde cada `fechar()` deixa as requisições barradas; a preparação global confere no fim da suíte. */
export const ARQUIVO_BARRADAS = resolve('saida', 'relatorios', 'requisicoes-barradas.jsonl');
/** Arquivo com os processos principais abertos; a preparação global confere se algum sobrou. */
export const ARQUIVO_PROCESSOS = resolve('saida', 'relatorios', 'processos-abertos.jsonl');

const PREFIXO_REGISTRO = '[mimic-barrada] ';

/**
 * Abre o Mimic do build pedido (padrão: teste) com pasta de dados temporária e um filtro na sessão
 * que cancela e registra toda requisição que não seja o carregamento da própria interface.
 */
export async function abrirMimic(opcoes: OpcoesAbrirMimic = {}): Promise<MimicAberto> {
  const artefato = opcoes.artefato ?? 'teste';
  const pastaBuild = resolve('saida', `build-${artefato}`);
  const principal = join(pastaBuild, 'principal', 'index.cjs');
  if (!existsSync(principal)) {
    throw new Error(`Não há build do artefato "${artefato}" em ${pastaBuild}. Rode "npm run build" antes.`);
  }

  const execucao = process.env.MIMIC_EXECUCAO_TESTE ?? `avulsa-${process.pid}`;
  const criouPasta = opcoes.pastaDados === undefined;
  const pastaDados = opcoes.pastaDados ?? mkdtempSync(join(tmpdir(), `mimic-teste-${execucao}-`));

  const env: Record<string, string> = {};
  for (const [chave, valor] of Object.entries(process.env)) {
    if (valor !== undefined && chave !== 'ELECTRON_RUN_AS_NODE') env[chave] = valor;
  }
  Object.assign(env, opcoes.env, { MIMIC_PASTA_DADOS: pastaDados, MIMIC_EXECUCAO_TESTE: execucao });

  const app = await electron.launch({
    // O argumento --user-data-dir também chega aos processos filhos do Chromium, o que permite achar sobras.
    args: [principal, `--user-data-dir=${pastaDados}`],
    env,
  });

  const barradas: string[] = [];
  const apagarPasta = () => {
    if (criouPasta) rmSync(pastaDados, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  };

  let janela: Page;
  try {
    app.on('console', (mensagem) => {
      const texto = mensagem.text();
      if (texto.startsWith(PREFIXO_REGISTRO)) barradas.push(texto.slice(PREFIXO_REGISTRO.length));
    });

    mkdirSync(resolve('saida', 'relatorios'), { recursive: true });
    appendFileSync(ARQUIVO_PROCESSOS, `${JSON.stringify({ pid: app.process().pid, pastaDados })}\n`);

    await app.evaluate(
      ({ session }, { pastaInterface, prefixo }) => {
        const normalizar = (caminho: string) => caminho.replace(/\\/g, '/').toLowerCase();
        const interna = normalizar(pastaInterface);
        session.defaultSession.webRequest.onBeforeRequest((detalhes, responder) => {
          const url = detalhes.url;
          let permitida = url.startsWith('app://');
          if (!permitida && url.startsWith('file:')) {
            const caminho = normalizar(decodeURIComponent(new URL(url).pathname.replace(/^\//, '')));
            permitida = caminho.startsWith(`${interna}/`);
          }
          if (permitida) {
            responder({});
          } else {
            console.log(`${prefixo}${url}`);
            responder({ cancel: true });
          }
        });
      },
      { pastaInterface: join(pastaBuild, 'interface'), prefixo: PREFIXO_REGISTRO },
    );

    janela = await app.firstWindow();
    // A janela pode ter começado a carregar antes do filtro existir: recarrega para que tudo passe por ele.
    await janela.reload();
    await janela.waitForLoadState('load');
  } catch (erro) {
    // Nada pode ficar vivo nem em disco se a abertura falhar.
    await app.close().catch(() => undefined);
    apagarPasta();
    throw erro;
  }

  return {
    app,
    janela,
    pastaDados,
    requisicoesBarradas: () => [...barradas],
    async fechar() {
      try {
        await app.close();
      } finally {
        const esperadas = opcoes.barradasEsperadas ?? [];
        const inesperadas = barradas.filter((url) => !esperadas.some((prefixo) => url.startsWith(prefixo)));
        if (inesperadas.length > 0) {
          appendFileSync(ARQUIVO_BARRADAS, `${JSON.stringify({ pastaDados, barradas: inesperadas })}\n`);
        }
        apagarPasta();
      }
    },
  };
}
