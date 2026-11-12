// Verificação única do Mimic. Roda as etapas em ordem e para na primeira que falhar.
// `--entrega` acrescenta repetições dos grupos instáveis e a ordem embaralhada no Vitest.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { hashDaPasta } from './apoio/hash.mjs';
import { problemasDeRelatorios } from './apoio/relatorios.mjs';

const entrega = process.argv.includes('--entrega');
const node = process.execPath;
const bin = (caminho) => join('node_modules', caminho);
const RELATORIOS = join('saida', 'relatorios');

function rodar(comando, argumentos, env = {}) {
  const resultado = spawnSync(comando, argumentos, { stdio: 'inherit', env: { ...process.env, ...env } });
  return resultado.status === 0;
}

function npmRun(script) {
  // npm é um .cmd no Windows: vai como texto único pelo shell.
  return spawnSync(`npm run ${script}`, { stdio: 'inherit', shell: true }).status === 0;
}

/** Testes pulados em relatório precisam estar listados em testes/pulados.json. */
function conferirPulados() {
  const ausentes = problemasDeRelatorios(RELATORIOS, relatoriosEsperados());
  if (ausentes.length > 0) {
    console.error('Relatórios do Playwright que a verificação exige:');
    for (const item of ausentes) console.error(`- ${item}`);
    return false;
  }
  const permitidos = new Set(JSON.parse(readFileSync(join('testes', 'pulados.json'), 'utf8')).pulados);
  const pulados = [];

  // Um relatório por execução do Playwright: o dos testes ponta a ponta e o da prova de carga (etapa própria).
  const relatoriosPlaywright = existsSync(RELATORIOS) ? readdirSync(RELATORIOS).filter((nome) => /^playwright(-.*)?\.json$/.test(nome)) : [];
  for (const nomeDoRelatorio of relatoriosPlaywright) {
    const caminhoPlaywright = join(RELATORIOS, nomeDoRelatorio);
    const coletar = (suite, caminho = []) => {
      const titulos = suite.title && !suite.file ? [...caminho, suite.title] : caminho;
      for (const especificacao of suite.specs ?? []) {
        const pulado = especificacao.tests?.some((t) => t.status === 'skipped' || t.expectedStatus === 'skipped');
        if (pulado) pulados.push(`${(suite.file ?? especificacao.file).replace(/\\/g, '/')} > ${[...titulos, especificacao.title].join(' > ')}`);
      }
      for (const filha of suite.suites ?? []) coletar(filha, titulos);
    };
    for (const suite of JSON.parse(readFileSync(caminhoPlaywright, 'utf8')).suites ?? []) coletar(suite);
  }

  const relatoriosVitest = existsSync(RELATORIOS) ? readdirSync(RELATORIOS).filter((nome) => /^vitest-.*\.json$/.test(nome)) : [];
  for (const nome of relatoriosVitest) {
    for (const arquivo of JSON.parse(readFileSync(join(RELATORIOS, nome), 'utf8')).testResults ?? []) {
      for (const teste of arquivo.assertionResults ?? []) {
        if (teste.status === 'skipped' || teste.status === 'pending' || teste.status === 'todo') {
          pulados.push(`${relative(process.cwd(), arquivo.name).replaceAll('\\', '/')} > ${teste.fullName}`);
        }
      }
    }
  }

  const naoListados = pulados.filter((item) => !permitidos.has(item));
  if (naoListados.length > 0) {
    console.error('Testes pulados que não estão em testes/pulados.json:');
    for (const item of naoListados) console.error(`- ${item}`);
    return false;
  }
  return true;
}

function git(...argumentos) {
  const resultado = spawnSync('git', argumentos, { encoding: 'utf8' });
  return resultado.status === 0 ? resultado.stdout.trim() : '';
}

function gravarVerificado() {
  const hashDiario = hashDaPasta(join('saida', 'diario'));
  const registro = {
    commit: git('rev-parse', 'HEAD'),
    arvoreLimpa: git('status', '--porcelain') === '',
    modo: entrega ? 'entrega' : 'normal',
    hashArtefatoDiario: hashDiario,
    data: new Date().toISOString(),
  };
  writeFileSync(join('saida', 'verificado.json'), `${JSON.stringify(registro, null, 2)}\n`);
  console.log(`\nsaida/verificado.json gravado (commit ${registro.commit.slice(0, 7)}).`);
  return true;
}

const vitest = (projeto, extras = [], { aceitaSemTeste = true } = {}) => () =>
  rodar(node, [
    bin('vitest/vitest.mjs'),
    'run',
    '--project',
    projeto,
    ...(aceitaSemTeste ? ['--passWithNoTests'] : []),
    `--outputFile.json=${join(RELATORIOS, `vitest-${projeto}.json`)}`,
    ...extras,
  ]);
// `relatorio` escolhe o arquivo do relatório JSON (playwright.config.ts lê MIMIC_RELATORIO_PLAYWRIGHT): cada execução tem o seu.
// Sem `--pass-with-no-tests`: se o Playwright não achar teste nenhum, a etapa falha. Os relatórios esperados também são
// conferidos em `conferirPulados` (existem e têm teste aprovado).
const playwright = (extras = [], relatorio = 'playwright.json', env = {}) => () =>
  rodar(node, [bin('@playwright/test/cli.js'), 'test', ...extras], { ...env, MIMIC_RELATORIO_PLAYWRIGHT: join(RELATORIOS, relatorio) });

const GRUPOS_REPETIDOS = ['terminal', 'observador', 'tempo'];

/** Relatórios JSON do Playwright que esta verificação precisa ter gerado, cada um com pelo menos um teste aprovado (os das repetições, não). */
function relatoriosEsperados() {
  return ['playwright.json', 'playwright-desempenho.json', ...(entrega ? ['playwright-entrada-real.json'] : [])];
}

const etapas = [
  { nome: 'lint', executar: () => npmRun('lint') },
  { nome: 'tipos', executar: () => npmRun('tipos') },
  { nome: 'licenças', executar: () => npmRun('licencas') },
  { nome: 'unitário', executar: vitest('unitario', entrega ? ['--sequence.shuffle'] : []) },
  // Conferências do repositório (inventário de canais gerado do código): aqui "nenhum teste" é falha.
  { nome: 'meta (inventário e documentos gerados)', executar: vitest('meta', entrega ? ['--sequence.shuffle'] : [], { aceitaSemTeste: false }) },
  { nome: 'build dos dois artefatos', executar: () => npmRun('build') },
  { nome: 'empacotar', executar: () => npmRun('empacotar') },
  { nome: 'integração', executar: vitest('integracao', entrega ? ['--sequence.shuffle'] : []) },
  { nome: 'ponta a ponta', executar: playwright(['--project=e2e']) },
  // A prova de carga (15 terminais, cerca de 3 minutos) roda sozinha, depois dos e2e, para os tempos medidos não se misturarem com outros testes.
  { nome: 'prova de carga dos terminais (desempenho)', executar: playwright(['--project=desempenho'], 'playwright-desempenho.json') },
  // Entrada real do sistema (SendInput): só na entrega, com a máquina ociosa, depois dos e2e e da prova de carga (00-indice.md).
  // O apoio confere, antes de cada entrada, que o Mimic está em primeiro plano e sob o ponto; se não estiver, o teste falha sem clicar.
  // O projeto só existe com MIMIC_ENTRADA_REAL=1 (playwright.config.ts), que só esta etapa define (D-124).
  ...(entrega
    ? [{ nome: 'entrada real do sistema (máquina ociosa)', executar: playwright(['--project=entrada-real'], 'playwright-entrada-real.json', { MIMIC_ENTRADA_REAL: '1' }) }]
    : []),
  { nome: 'artefato de uso diário', executar: vitest('artefato-diario') },
  { nome: 'testes pulados', executar: conferirPulados },
  ...(entrega
    ? GRUPOS_REPETIDOS.map((grupo) => ({
        nome: `5 repetições do grupo ${grupo}`,
        // Os grupos repetidos ainda não têm teste marcado: aqui, e só aqui, "nenhum teste" é aceito.
        executar: playwright(['--project=e2e', '--grep', `@${grupo}`, '--repeat-each', '5', '--pass-with-no-tests'], `playwright-repeticao-${grupo}.json`),
      }))
    : []),
  // Testes de tempo do Vitest (`@tempo` no título): 5 execuções seguidas do projeto de integração, só eles. O relatório de cada
  // uma não começa com "vitest-": os testes filtrados por -t aparecem como pulados e não entram na conferência de pulados.
  ...(entrega
    ? [1, 2, 3, 4, 5].map((vez) => ({
        nome: `repetição ${vez}/5 dos testes @tempo do Vitest`,
        executar: () =>
          rodar(node, [bin('vitest/vitest.mjs'), 'run', '--project', 'integracao', '-t', '@tempo', `--outputFile.json=${join(RELATORIOS, `repeticao-tempo-vitest-${vez}.json`)}`]),
      }))
    : []),
  // Cobertura dos critérios com os relatórios desta verificação (00-indice.md): na etapa meta só valem as regras estáticas, porque
  // os relatórios ainda não existem; aqui, cláusula de fatia fechada (ou de MIMIC_FATIA_FECHANDO) cujo teste não rodou, falhou ou
  // foi pulado reprova. O relatório desta etapa não começa com "vitest-" e não entra como resultado de critério.
  {
    nome: 'cobertura dos critérios (com os relatórios)',
    executar: () =>
      rodar(
        node,
        [bin('vitest/vitest.mjs'), 'run', '--project', 'meta', join('testes', 'meta', 'cobertura-criterios.test.ts'), `--outputFile.json=${join(RELATORIOS, 'cobertura-criterios.json')}`],
        // No modo normal os grupos entrada-real e longo não rodam: a ausência deles vira aviso; na entrega, reprova.
        { MIMIC_COBERTURA_RELATORIOS: '1', MIMIC_COBERTURA_MODO: entrega ? 'entrega' : 'normal' },
      ),
  },
  { nome: 'registro da verificação', executar: gravarVerificado },
];

mkdirSync('saida', { recursive: true });
rmSync(join('saida', 'verificado.json'), { force: true });
rmSync(RELATORIOS, { recursive: true, force: true });
mkdirSync(RELATORIOS, { recursive: true });

for (const [indice, etapa] of etapas.entries()) {
  console.log(`\n=== Etapa ${indice + 1}/${etapas.length}: ${etapa.nome} ===`);
  if (!etapa.executar()) {
    console.error(`\nVerificação reprovada na etapa "${etapa.nome}".`);
    process.exit(1);
  }
}
console.log(`\nVerificação${entrega ? ' de entrega' : ''} aprovada.`);
