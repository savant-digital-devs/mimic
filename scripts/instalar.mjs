// Instala a cópia de uso diário (saida/diario) numa pasta versionada e cria o atalho "Mimic" (D-054).
// Uso: npm run instalar -- [--destino <pasta>] [--pasta-atalho <pasta>] [--saida <pasta>]
//   --destino        raiz da instalação (padrão %LOCALAPPDATA%\Programs\Mimic); a versão fica em <destino>\versoes\<versão>-<commit>
//   --pasta-atalho   onde criar o Mimic.lnk (padrão: Menu Iniciar do usuário)
//   --saida          pasta dos artefatos e do verificado.json (padrão saida)
// Recusa se saida/verificado.json não for do commit atual e do hash atual de saida/diario. Mantém as 2 versões anteriores.
// O arquivo mimic.teste.json (configuração da cópia sob teste) nunca é copiado.
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { hashDaPasta } from './apoio/hash.mjs';

export const NOME_CONFIGURACAO_DE_TESTE = 'mimic.teste.json';
export const VERSOES_ANTERIORES_MANTIDAS = 2;

function git(...argumentos) {
  const resultado = spawnSync('git', argumentos, { encoding: 'utf8' });
  return resultado.status === 0 ? resultado.stdout.trim() : '';
}

function lerJson(arquivo) {
  return JSON.parse(readFileSync(arquivo, 'utf8'));
}

/** Confere saida/verificado.json contra o commit e o hash atuais; devolve o motivo da recusa ou undefined. */
function motivoDeRecusa(saida, commitAtual, hashAtual) {
  const arquivo = join(saida, 'verificado.json');
  if (!existsSync(arquivo)) return 'não há saida/verificado.json: rode "npm run verificar" antes de instalar.';
  const verificado = lerJson(arquivo);
  if (verificado.commit !== commitAtual) {
    return `a verificação é do commit ${String(verificado.commit).slice(0, 7)}, mas o atual é ${commitAtual.slice(0, 7)}: rode "npm run verificar" de novo.`;
  }
  if (verificado.arvoreLimpa !== true) return 'a verificação foi feita com a árvore de trabalho suja: faça o commit e rode "npm run verificar" de novo.';
  if (verificado.hashArtefatoDiario !== hashAtual) return 'o artefato de uso diário mudou depois da verificação: rode "npm run verificar" de novo.';
  return undefined;
}

function criarAtalho({ pastaAtalho, executavel, argumentos, pastaDeTrabalho, icone }) {
  mkdirSync(pastaAtalho, { recursive: true });
  const atalho = join(pastaAtalho, 'Mimic.lnk');
  const texto = (valor) => `'${valor.replaceAll("'", "''")}'`;
  const comando =
    `$s=(New-Object -ComObject WScript.Shell).CreateShortcut(${texto(atalho)}); ` +
    `$s.TargetPath=${texto(executavel)}; $s.Arguments=${texto(argumentos)}; $s.WorkingDirectory=${texto(pastaDeTrabalho)}; ` +
    `$s.IconLocation=${texto(icone)}; $s.Description='Mimic'; $s.Save()`;
  const resultado = spawnSync('pwsh', ['-NoProfile', '-NonInteractive', '-Command', comando], { encoding: 'utf8' });
  if (resultado.status !== 0) throw new Error(`não foi possível criar o atalho: ${resultado.stderr || resultado.stdout}`);
  return atalho;
}

/** Lê um .lnk: { destino, argumentos, icone, pastaDeTrabalho }. */
export function lerAtalho(atalho) {
  const comando =
    `$s=(New-Object -ComObject WScript.Shell).CreateShortcut('${atalho.replaceAll("'", "''")}'); ` +
    `ConvertTo-Json -Compress @{ destino=$s.TargetPath; argumentos=$s.Arguments; icone=$s.IconLocation; pastaDeTrabalho=$s.WorkingDirectory }`;
  const resultado = spawnSync('pwsh', ['-NoProfile', '-NonInteractive', '-Command', comando], { encoding: 'utf8' });
  if (resultado.status !== 0) throw new Error(`não foi possível ler o atalho: ${resultado.stderr}`);
  return JSON.parse(resultado.stdout);
}

/**
 * Instala a versão de saida/diario. Devolve { pasta, versao, atalho, removidas }.
 * `commit` e `origem` existem para os testes (origem: pasta do artefato, quando não é saida/diario); no uso real vêm do git e de saida/diario.
 */
export function instalar({ destino, pastaAtalho, saida = 'saida', origem: origemPedida, commit = git('rev-parse', 'HEAD') } = {}) {
  const raizSaida = resolve(saida);
  const origem = resolve(origemPedida ?? join(raizSaida, 'diario'));
  if (!existsSync(join(origem, 'Mimic.exe')) && !existsSync(join(origem, 'electron.exe'))) {
    throw new Error(`não há artefato de uso diário em ${origem}: rode "npm run empacotar" antes.`);
  }
  const hashAtual = hashDaPasta(origem);
  const motivo = motivoDeRecusa(raizSaida, commit, hashAtual);
  if (motivo) throw new Error(`instalação recusada: ${motivo}`);

  const manifesto = lerJson(join(raizSaida, 'diario.json'));
  const raiz = resolve(destino ?? join(process.env.LOCALAPPDATA ?? join(homedir(), 'AppData', 'Local'), 'Programs', 'Mimic'));
  const atalhos = resolve(pastaAtalho ?? join(process.env.APPDATA ?? join(homedir(), 'AppData', 'Roaming'), 'Microsoft', 'Windows', 'Start Menu', 'Programs'));
  const versao = `${lerJson('package.json').version}-${commit.slice(0, 7)}`;
  const pastaVersoes = join(raiz, 'versoes');
  const pasta = join(pastaVersoes, versao);
  mkdirSync(pastaVersoes, { recursive: true });

  const provisoria = `${pasta}.novo`;
  rmSync(provisoria, { recursive: true, force: true });
  cpSync(origem, provisoria, { recursive: true, filter: (caminho) => !caminho.endsWith(`${NOME_CONFIGURACAO_DE_TESTE}`) });
  rmSync(pasta, { recursive: true, force: true });
  renameSync(provisoria, pasta);

  // Ícone fora da pasta da versão (o hash dela continua igual ao do artefato verificado).
  const icone = join(raiz, 'mimic.ico');
  cpSync(resolve('recursos', 'icone', 'mimic.ico'), icone);

  // Ordem das instalações guardada em arquivo: a mais antiga sai primeiro.
  const arquivoOrdem = join(raiz, 'instalacoes.json');
  const anteriores = existsSync(arquivoOrdem) ? lerJson(arquivoOrdem) : [];
  const ordem = [...anteriores.filter((nome) => nome !== versao), versao];
  const removidas = [];
  while (ordem.length > 1 + VERSOES_ANTERIORES_MANTIDAS) {
    const velha = ordem.shift();
    rmSync(join(pastaVersoes, velha), { recursive: true, force: true });
    removidas.push(velha);
  }
  writeFileSync(arquivoOrdem, `${JSON.stringify(ordem, null, 2)}\n`);

  const executavel = join(pasta, manifesto.variante === 'D' ? 'electron.exe' : 'Mimic.exe');
  const atalho = criarAtalho({
    pastaAtalho: atalhos,
    executavel,
    argumentos: manifesto.variante === 'D' ? `"${join(pasta, 'app')}"` : '',
    pastaDeTrabalho: pasta,
    icone,
  });
  return { pasta, versao, atalho, removidas, executavel };
}

/**
 * Valor da opção `--<nome>` em `argv`; undefined se a opção não foi passada. Se foi passada sem valor, com valor
 * vazio ou seguida de outra opção, lança erro: nunca cai no padrão (que seria o destino real).
 */
export function lerOpcao(argv, nome) {
  const indice = argv.indexOf(`--${nome}`);
  if (indice < 0) return undefined;
  const valor = argv[indice + 1];
  if (valor === undefined || valor.trim() === '' || valor.startsWith('--')) {
    throw new Error(`a opção --${nome} precisa de um valor (ex.: --${nome} <pasta>)`);
  }
  return valor;
}

const opcao = (nome) => lerOpcao(process.argv.slice(2), nome);

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try {
    const resultado = instalar({ destino: opcao('destino'), pastaAtalho: opcao('pasta-atalho'), saida: opcao('saida') });
    console.log(`Mimic ${resultado.versao} instalado em ${resultado.pasta}`);
    console.log(`Atalho: ${resultado.atalho}`);
    if (resultado.removidas.length > 0) console.log(`Versões removidas: ${resultado.removidas.join(', ')}`);
  } catch (erro) {
    console.error(`erro: ${erro instanceof Error ? erro.message : erro}`);
    process.exit(1);
  }
}
