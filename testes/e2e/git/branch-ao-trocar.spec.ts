import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { abrirMimic, type MimicAberto } from '../../apoio/abrir-mimic';
import { montarProjetosJson, type ProjetoGerado } from '../../apoio/dados-do-mimic';
import { ativarProjetoPeloSeletor } from '../../apoio/projetos-na-interface';
import { pastaTemporaria } from '../../apoio/temporaria';

// CA-10.3 com repositórios de verdade: a branch da barra de status acompanha o projeto ativo, ida e volta, entre dois
// repositórios em branches diferentes, uma pasta sem git (também dentro de um repositório alheio), um HEAD destacado e o ↑ de um commit a subir.

const git = (pasta: string, ...args: string[]) => execFileSync('git', ['-c', 'user.name=Teste', '-c', 'user.email=teste@exemplo.invalid', ...args], { cwd: pasta, stdio: 'pipe' });

function repositorio(pasta: string, branch: string): void {
  mkdirSync(pasta, { recursive: true });
  git(pasta, 'init', '-q', '-b', branch);
  writeFileSync(join(pasta, 'leia.md'), '# teste\n');
  git(pasta, 'add', '.');
  git(pasta, 'commit', '-q', '-m', 'primeiro');
}

const branch = (janela: Page) => janela.locator('.branch-na-barra');

let mimic: MimicAberto;
let base: string;

test.beforeAll(async () => {
  base = pastaTemporaria('mimic-branches-');
  const back = join(base, 'geopay-back');
  const front = join(base, 'geopay-front');
  const semGit = join(base, 'sem-git');
  const destacado = join(base, 'destacado');
  repositorio(back, 'develop');
  const remoto = join(base, 'remoto.git');
  git(base, 'init', '-q', '--bare', remoto);
  git(back, 'remote', 'add', 'origin', remoto);
  git(back, 'push', '-q', '-u', 'origin', 'develop');
  writeFileSync(join(back, 'novo.md'), 'novo\n');
  git(back, 'add', '.');
  git(back, 'commit', '-q', '-m', 'a subir');
  repositorio(front, 'main');
  mkdirSync(semGit, { recursive: true });
  // A pasta acima do back sem git é um repositório (um `git init` antigo na pasta do usuário, por exemplo): o git subiria
  // até ele e a barra mostraria a branch dele, que costuma ter o mesmo nome da do front.
  const acima = join(base, 'acima');
  repositorio(acima, 'main');
  // Já a pasta de um monorepo, no último commit do repositório, é dele: mostra a branch (D-284).
  const pacote = join(acima, 'pacotes', 'ui');
  mkdirSync(pacote, { recursive: true });
  writeFileSync(join(pacote, 'index.ts'), 'export {};\n');
  git(acima, 'checkout', '-q', '-b', 'monorepo');
  git(acima, 'add', '.');
  git(acima, 'commit', '-q', '-m', 'pacote');
  const backSemGit = join(acima, 'trabalho', 'back-sem-git');
  mkdirSync(backSemGit, { recursive: true });
  writeFileSync(join(backSemGit, 'app.ts'), 'export {};\n');
  repositorio(destacado, 'main');
  git(destacado, 'checkout', '-q', '--detach');

  const projetos: ProjetoGerado[] = [
    { id: 'p-back', nomeExibicao: 'Back', cor: 'c1', pasta: back },
    { id: 'p-front', nomeExibicao: 'Front', cor: 'c2', pasta: front },
    { id: 'p-sem-git', nomeExibicao: 'SemGit', cor: 'c3', pasta: semGit },
    { id: 'p-back-sem-git', nomeExibicao: 'BackSemGit', cor: 'c4', pasta: backSemGit },
    { id: 'p-pacote', nomeExibicao: 'Pacote', cor: 'c6', pasta: pacote },
    { id: 'p-destacado', nomeExibicao: 'Destacado', cor: 'c5', pasta: destacado },
  ];
  const pastaDados = join(base, 'dados-do-mimic');
  mkdirSync(join(pastaDados, 'dados'), { recursive: true });
  writeFileSync(join(pastaDados, 'dados', 'projetos.json'), JSON.stringify(montarProjetosJson(projetos, 'p-front'), null, 2));
  mimic = await abrirMimic({ pastaDados });
});

test.afterAll(async () => {
  await mimic?.fechar();
  rmSync(base, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

// Plano 18a, tarefa 17: o projeto é ativado pelo seletor de projetos (R-17.4); os ícones saíram da coluna.
const ativar = (janela: Page, nome: string) => ativarProjetoPeloSeletor(janela, nome);

test('a branch da barra de status muda com o projeto ativo, ida e volta', async () => {
  const { janela } = mimic;
  const esperado: [string, string | RegExp][] = [
    ['Front', 'main'],
    ['Back', /develop\s*↑1/],
    ['Front', 'main'],
    ['SemGit', /sem git/i],
    ['Back', /develop\s*↑1/],
    ['BackSemGit', /sem git/i],
    ['Front', 'main'],
    ['BackSemGit', /sem git/i],
    ['Pacote', 'monorepo'],
    ['BackSemGit', /sem git/i],
    ['Destacado', /[0-9a-f]{7}/],
    ['Back', /develop\s*↑1/],
    ['Front', 'main'],
  ];
  await expect(branch(janela)).toContainText('main');
  for (const [nome, texto] of esperado) {
    await ativar(janela, nome);
    await expect(branch(janela), `ao ativar ${nome}`).toContainText(texto);
  }
});
