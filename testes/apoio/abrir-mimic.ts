import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { _electron as electron, type ElectronApplication, type Page } from '@playwright/test';
import { artefatoEmpacotado } from './artefato-empacotado';
import { ambienteDaPastaLenta } from './pasta-lenta';
import { ambienteDaPastaPessoal, criarPastaPessoal, VARIAVEIS_REAIS_QUE_SAEM, type PastaPessoal } from './pasta-pessoal';
import { descendentes, esperarSumirOuMatar, fotografar } from './processos';
import { pathExtraDeTeste } from './terminais-na-interface';
import { pastaTemporaria } from './temporaria';

export interface OpcoesAbrirMimic {
  /** Reaproveita uma pasta de dados (para reiniciar o Mimic no mesmo teste). Sem ela, cria uma temporária. */
  pastaDados?: string;
  /**
   * A pasta pessoal (`criarPastaPessoal`: HOME, USERPROFILE, AppData, ~/.config, .gitconfig, perfis.conf e as contas do `gh`), ou
   * só a raiz de uma já usada (`MimicAberto.pastaPessoal`, para reabrir no mesmo teste). Sem ela, cria uma vazia: nenhum teste
   * usa a pasta pessoal real. É nela que os substitutos do Claude e do `gh` gravam sessões e registros de chamadas.
   */
  pastaPessoal?: PastaPessoal | string;
  /** Pastas postas à frente das do apoio no PATH dos terminais (MIMIC_TESTE_PATH_EXTRA), na ordem dada. */
  pathNaFrente?: string[];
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
  pastaPessoal: string;
  requisicoesBarradas(): string[];
  /** Violações da política de conteúdo (evento securitypolicyviolation) como "diretiva endereço", todas, esperadas ou não. */
  violacoesDePolitica(): string[];
  /** Fecha o Mimic e apaga as pastas que o apoio criou (nesta abertura ou numa anterior encerrada por `matar`). */
  fechar(): Promise<void>;
  /**
   * Mata o principal com `taskkill /F` (sem passar pelo encerramento), grava barradas e violações e espera o vigia encerrar as
   * árvores de processos que o Mimic deixou (falha se sobrar alguma). Não apaga as pastas: a reabertura as reaproveita com
   * `pastaDados` e `pastaPessoal`, e o `fechar()` dela é que as apaga.
   */
  matar(): Promise<void>;
}

/** Prazo para o vigia encerrar as árvores dos shells depois de o principal morrer. */
const PRAZO_DAS_ARVORES_MS = 30_000;

// Pastas criadas pelo apoio e ainda não apagadas, e quantas aberturas vivas usam cada uma: a pasta de uma abertura morta por
// `matar` passa à que a reaproveita, e só é apagada quando a última que a usa fecha. Pasta passada pelo teste nunca é apagada aqui.
const pastasDoApoio = new Set<string>();
const usoDasPastas = new Map<string, number>();
function usar(pasta: string, delta: number): number {
  const uso = (usoDasPastas.get(pasta) ?? 0) + delta;
  if (uso > 0) usoDasPastas.set(pasta, uso);
  else usoDasPastas.delete(pasta);
  return uso;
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
  const pastaDados = opcoes.pastaDados ?? pastaTemporaria(`mimic-teste-${execucao}-`);
  // Pasta passada pelo teste nunca é apagada aqui; a criada aqui sim (no `fechar`). Só a raiz (reabertura) vale a mesma pasta.
  const dada = typeof opcoes.pastaPessoal === 'string' ? { raiz: opcoes.pastaPessoal, env: ambienteDaPastaPessoal(opcoes.pastaPessoal) } : opcoes.pastaPessoal;
  const pessoal = dada ?? (await criarPastaPessoal());
  const pastaPessoal = pessoal.raiz;
  if (opcoes.pastaDados === undefined) pastasDoApoio.add(pastaDados);
  if (dada === undefined) pastasDoApoio.add(pastaPessoal);
  usar(pastaDados, 1);
  usar(pastaPessoal, 1);
  // As pastas conhecidas do Windows (AppData etc.) são expandidas de %USERPROFILE%: sem elas na pasta pessoal, o Electron não
  // acha o `appData` e o Mimic nem abre.
  for (const pasta of [join('AppData', 'Roaming'), join('AppData', 'Local')]) mkdirSync(join(pastaPessoal, pasta), { recursive: true });

  const env: Record<string, string> = {};
  for (const [chave, valor] of Object.entries(process.env)) {
    if (valor !== undefined && chave !== 'ELECTRON_RUN_AS_NODE' && !/^(GIT_|GH_|XDG_)/i.test(chave) && !VARIAVEIS_REAIS_QUE_SAEM.includes(chave.toUpperCase())) env[chave] = valor;
  }
  // A pasta lenta das montagens (D-128) vale em toda abertura; o teste pode trocá-la pelo próprio `env`, e `MIMIC_TESTE_GH` (o
  // substituto do `gh` ligado por padrão) também. A pasta pessoal temporária e as pastas à frente do PATH dos terminais (os
  // substitutos do Claude e do `gh`) valem sempre, por cima do `env` do teste.
  const { MIMIC_TESTE_GH, ...daPastaPessoal } = pessoal.env;
  Object.assign(env, ambienteDaPastaLenta(), { MIMIC_TESTE_GH }, opcoes.env, daPastaPessoal, {
    MIMIC_PASTA_DADOS: pastaDados,
    MIMIC_EXECUCAO_TESTE: execucao,
    MIMIC_TESTE_PATH_EXTRA: [...(opcoes.pathNaFrente ?? []), pathExtraDeTeste(pastaPessoal)].join(';'),
  });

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
  // Solta as pastas desta abertura (uma vez); com `apagar`, apaga as do apoio que nenhuma outra abertura viva usa.
  let soltas = false;
  const soltarPastas = (apagar: boolean) => {
    if (soltas) return;
    soltas = true;
    for (const pasta of new Set([pastaDados, pastaPessoal])) {
      if (usar(pasta, -1) > 0 || !apagar || !pastasDoApoio.has(pasta)) continue;
      pastasDoApoio.delete(pasta);
      rmSync(pasta, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    }
  };
  // Barradas e violações inesperadas vão aos arquivos que a preparação global confere (uma vez, no fechar ou no matar).
  let registradas = false;
  const registrarOcorrencias = () => {
    if (registradas) return;
    registradas = true;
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
    soltarPastas(true);
    throw erro;
  }

  let morto = false;
  return {
    app,
    janela,
    pastaDados,
    pastaPessoal,
    requisicoesBarradas: () => [...barradas],
    violacoesDePolitica: () => [...violacoes],
    async fechar() {
      try {
        // Depois de `matar` não há o que fechar; as pastas ficam com quem as reaproveitou (ou somem aqui, se ninguém as usa).
        if (!morto) await app.close();
      } finally {
        registrarOcorrencias();
        soltarPastas(true);
      }
    },
    async matar() {
      if (morto) return;
      morto = true;
      // O processo que o Playwright lança não é o principal: o electron.exe dele sobe o principal como filho. Mata-se o
      // principal de verdade (o PID que ele mesmo informa); o lançador sai sozinho e entra na conta das sobras.
      const lancador = app.process().pid;
      const pid = await app.evaluate(() => process.pid);
      if (lancador === undefined) throw new Error('matar: o processo do Mimic não tem PID');
      // A árvore é fotografada antes: depois de o principal morrer, a cadeia de PID pai dos que sobram se perde.
      const foto = fotografar();
      const raiz = foto.find((p) => p.pid === lancador);
      const arvore = raiz ? [raiz, ...descendentes(foto, raiz)] : [];
      if (!arvore.some((p) => p.pid === pid)) throw new Error(`matar: o principal (PID ${pid}) não está na árvore do processo lançado (PID ${lancador})`);
      const morte = spawnSync('taskkill', ['/F', '/PID', String(pid)], { encoding: 'utf8', windowsHide: true });
      registrarOcorrencias();
      soltarPastas(false);
      if (morte.status !== 0) throw new Error(`matar: taskkill falhou (${String(morte.status)}): ${morte.stderr}`);
      const sobras = await esperarSumirOuMatar(
        arvore.map((p) => ({ pid: p.pid, criado: p.criado })),
        PRAZO_DAS_ARVORES_MS,
      );
      if (sobras.length > 0) {
        const nomes = sobras.map((sobra) => `${arvore.find((p) => p.pid === sobra.pid)?.nome ?? '?'} ${sobra.pid}`);
        throw new Error(`matar: ${sobras.length} processo(s) do Mimic sobraram ${PRAZO_DAS_ARVORES_MS} ms depois (o vigia não encerrou): ${nomes.join(', ')}`);
      }
    },
  };
}
