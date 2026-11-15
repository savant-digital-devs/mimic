import { appendFileSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { _electron as electron, type ElectronApplication, type Page } from '@playwright/test';
import { artefatoEmpacotado } from './artefato-empacotado';
import { ambienteDaPastaLenta } from './pasta-lenta';
import { pastaTemporaria } from './temporaria';

export interface OpcoesAbrirMimic {
  /** Reaproveita uma pasta de dados (para reiniciar o Mimic no mesmo teste). Sem ela, cria uma temporária. */
  pastaDados?: string;
  env?: Record<string, string>;
  artefato?: 'teste' | 'diario';
  /**
   * Abre o artefato de teste empacotado (saida/teste, pela variante que `npm run empacotar` usou) em vez do build
   * desempacotado. Só vale com artefato 'teste': o de uso diário é aberto pelo grupo testes/artefato-diario.
   */
  empacotado?: boolean;
  /**
   * Prefixos de endereço cuja barragem este teste provoca de propósito. Só as barradas que não
   * casam com algum prefixo vão para o arquivo que a preparação global confere.
   */
  barradasEsperadas?: string[];
  /**
   * Violações da política de conteúdo que o teste provoca de propósito, no formato "diretiva endereço-bloqueado"
   * (ex.: "script-src eval"), comparadas por igualdade. Só as demais reprovam a suíte.
   */
  violacoesEsperadas?: string[];
  /**
   * `false`: não recarrega a página depois de conectar (plano 03, tarefa 14). A medição de partida (CA-G.4, CA-01.5) precisa
   * da marca `pronto` do primeiro documento; o coletor de violações da política de conteúdo só pega o que acontecer depois
   * de conectado, e o filtro de requisições, as que saírem depois da instalação.
   */
  recarregar?: boolean;
}

export interface MimicAberto {
  app: ElectronApplication;
  janela: Page;
  pastaDados: string;
  requisicoesBarradas(): string[];
  /** Violações da política de conteúdo (evento securitypolicyviolation) como "diretiva endereço", todas, esperadas ou não. */
  violacoesDePolitica(): string[];
  fechar(): Promise<void>;
}

/** Arquivo onde cada `fechar()` deixa as requisições barradas; a preparação global confere no fim da suíte. */
export const ARQUIVO_BARRADAS = resolve('saida', 'relatorios', 'requisicoes-barradas.jsonl');
/** Arquivo onde cada `fechar()` deixa as violações de política de conteúdo; a preparação global confere no fim. */
export const ARQUIVO_VIOLACOES = resolve('saida', 'relatorios', 'violacoes-politica.jsonl');
/** Arquivo com os processos principais abertos; a preparação global confere se algum sobrou. */
export const ARQUIVO_PROCESSOS = resolve('saida', 'relatorios', 'processos-abertos.jsonl');

const PREFIXO_REGISTRO = '[mimic-barrada] ';

/**
 * Abre o Mimic do build pedido (padrão: teste) com pasta de dados temporária e um filtro na sessão
 * que cancela e registra toda requisição que não seja o carregamento da própria interface.
 */
export async function abrirMimic(opcoes: OpcoesAbrirMimic = {}): Promise<MimicAberto> {
  const artefato = opcoes.artefato ?? 'teste';
  // O de uso diário ignora MIMIC_PASTA_DADOS: aberto aqui, tocaria %APPDATA%\Mimic (CA-G.10).
  if (artefato === 'diario') throw new Error('abrirMimic: o artefato de uso diário só abre pelo grupo testes/artefato-diario (cópia com mimic.teste.json).');
  if (opcoes.empacotado && artefato !== 'teste') throw new Error('abrirMimic: "empacotado" só vale para o artefato de teste.');
  const pastaBuild = resolve('saida', `build-${artefato}`);
  const principal = join(pastaBuild, 'principal', 'index.cjs');
  if (!opcoes.empacotado && !existsSync(principal)) {
    throw new Error(`Não há build do artefato "${artefato}" em ${pastaBuild}. Rode "npm run build" antes.`);
  }

  const execucao = process.env.MIMIC_EXECUCAO_TESTE ?? `avulsa-${process.pid}`;
  const criouPasta = opcoes.pastaDados === undefined;
  const pastaDados = opcoes.pastaDados ?? pastaTemporaria(`mimic-teste-${execucao}-`);

  const env: Record<string, string> = {};
  for (const [chave, valor] of Object.entries(process.env)) {
    if (valor !== undefined && chave !== 'ELECTRON_RUN_AS_NODE') env[chave] = valor;
  }
  // A pasta lenta das montagens (D-128) vale em toda abertura; o teste pode trocá-la pelo próprio `env`.
  Object.assign(env, ambienteDaPastaLenta(), opcoes.env, { MIMIC_PASTA_DADOS: pastaDados, MIMIC_EXECUCAO_TESTE: execucao });

  const empacotado = opcoes.empacotado ? artefatoEmpacotado('teste') : undefined;
  const app = await electron.launch({
    // O argumento --user-data-dir também chega aos processos filhos do Chromium, o que permite achar sobras.
    ...(empacotado ? { executablePath: empacotado.executavel } : {}),
    args: [...(empacotado ? empacotado.argumentos : [principal]), `--user-data-dir=${pastaDados}`],
    env,
    timeout: 90_000,
  });

  const barradas: string[] = [];
  const violacoes: string[] = [];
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

    // Só os esquemas do próprio Mimic passam: o da interface e o das imagens do projeto no preview de Markdown (D-198), que
    // o principal serve do disco, sem rede. Não há endereço interno do DevTools nem do Playwright que seja indispensável: os
    // testes não abrem o DevTools e o Playwright fala com o Electron por outro canal.
    await app.evaluate(
      ({ session }, { prefixo }) => {
        session.defaultSession.webRequest.onBeforeRequest((detalhes, responder) => {
          if (detalhes.url.startsWith('app://') || detalhes.url.startsWith('mimic-projeto://')) {
            responder({});
          } else {
            console.log(`${prefixo}${detalhes.url}`);
            responder({ cancel: true });
          }
        });
      },
      { prefixo: PREFIXO_REGISTRO },
    );

    janela = await app.firstWindow();
    // O Playwright só se conecta depois de o Electron iniciar e a janela pode já ter começado a carregar:
    // não há como instalar o filtro antes do primeiro carregamento sem pôr gancho de teste no principal.
    // Recarrega, com o coletor de violações ligado, para que a página testada passe toda pelo filtro.
    // Coleta pelo evento da própria página; a função exposta e o script de início valem para cada documento novo.
    await janela.exposeFunction('__mimicViolacao', (texto: string) => violacoes.push(texto));
    await janela.addInitScript(() => {
      document.addEventListener('securitypolicyviolation', (evento) => {
        const registrar = (window as unknown as { __mimicViolacao?: (texto: string) => void }).__mimicViolacao;
        registrar?.(`${evento.effectiveDirective} ${evento.blockedURI}`);
      });
    });
    if (opcoes.recarregar !== false) await janela.reload();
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
    violacoesDePolitica: () => [...violacoes],
    async fechar() {
      try {
        await app.close();
      } finally {
        const politicaEsperada = opcoes.violacoesEsperadas ?? [];
        const politicaInesperada = violacoes.filter((v) => !politicaEsperada.includes(v));
        if (politicaInesperada.length > 0) {
          appendFileSync(ARQUIVO_VIOLACOES, `${JSON.stringify({ pastaDados, violacoes: politicaInesperada })}\n`);
        }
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
