// Verificação única do Mimic. Roda as etapas em ordem e para na primeira que falhar.
// `--entrega` acrescenta repetições dos grupos instáveis e a ordem embaralhada no Vitest.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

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
  const permitidos = new Set(JSON.parse(readFileSync(join('testes', 'pulados.json'), 'utf8')).pulados);
  const pulados = [];

  const caminhoPlaywright = join(RELATORIOS, 'playwright.json');
  if (existsSync(caminhoPlaywright)) {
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

function hashDoArtefato(pasta) {
  const hash = createHash('sha256');
  const arquivos = [];
  const andar = (raiz) => {
    for (const nome of readdirSync(raiz).sort()) {
      const caminho = join(raiz, nome);
      if (statSync(caminho).isDirectory()) andar(caminho);
      else arquivos.push(caminho);
    }
  };
  andar(pasta);
  for (const arquivo of arquivos) {
    hash.update(relative(pasta, arquivo).replace(/\\/g, '/'));
    hash.update(readFileSync(arquivo));
  }
  return hash.digest('hex');
}

function git(...argumentos) {
  const resultado = spawnSync('git', argumentos, { encoding: 'utf8' });
  return resultado.status === 0 ? resultado.stdout.trim() : '';
}

function gravarVerificado() {
  const hashDiario = hashDoArtefato(join('saida', 'build-diario'));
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

/** Etapa que a tarefa 3 liga: por ora só avisa e segue. */
const indisponivel = () => {
  console.log('etapa indisponível até a tarefa 3');
  return true;
};

const vitest = (projeto, extras = []) => () =>
  rodar(node, [
    bin('vitest/vitest.mjs'),
    'run',
    '--project',
    projeto,
    '--passWithNoTests',
    `--outputFile.json=${join(RELATORIOS, `vitest-${projeto}.json`)}`,
    ...extras,
  ]);
const playwright = (extras = []) => () => rodar(node, [bin('@playwright/test/cli.js'), 'test', ...extras, '--pass-with-no-tests']);

const GRUPOS_REPETIDOS = ['terminal', 'observador', 'tempo'];

const etapas = [
  { nome: 'lint', executar: () => npmRun('lint') },
  { nome: 'tipos', executar: () => npmRun('tipos') },
  { nome: 'licenças', executar: () => npmRun('licencas') },
  { nome: 'unitário', executar: vitest('unitario', entrega ? ['--sequence.shuffle'] : []) },
  { nome: 'build dos dois artefatos', executar: () => npmRun('build') },
  { nome: 'empacotar', executar: indisponivel },
  { nome: 'integração', executar: vitest('integracao', entrega ? ['--sequence.shuffle'] : []) },
  { nome: 'ponta a ponta', executar: playwright() },
  { nome: 'artefato de uso diário', executar: indisponivel },
  { nome: 'testes pulados', executar: conferirPulados },
  ...(entrega
    ? GRUPOS_REPETIDOS.map((grupo) => ({
        nome: `5 repetições do grupo ${grupo}`,
        executar: playwright(['--grep', `@${grupo}`, '--repeat-each', '5']),
      }))
    : []),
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
