// Falha se alguma dependência instalada tiver licença fora da lista permitida.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const PERMITIDAS = ['MIT', 'APACHE-2.0', 'BSD', 'ISC', '0BSD', 'CC0', 'BLUEOAK'];
const raiz = join(process.cwd(), 'node_modules');

// Exceções nomeadas: ferramentas só de build (dependências de vite e de electron-vite), que não entram no
// artefato nem no instalador. Qualquer outra licença fora da lista reprova.
const EXCECOES = new Map([
  ['lightningcss', 'MPL-2.0: usado sem modificação como ferramenta de build do vite'],
  ['lightningcss-win32-x64-msvc', 'MPL-2.0: binário do lightningcss, só de build'],
  ['caniuse-lite', 'CC-BY-4.0: dados do browserslist, só de build'],
]);

function permitida(identificador) {
  const alvo = identificador.toUpperCase();
  return PERMITIDAS.some((p) => alvo === p || alvo.startsWith(`${p}-`) || alvo.startsWith(`${p}.`));
}

/** Aceita expressões SPDX: basta uma alternativa de um OR; um AND exige todas. */
function expressaoPermitida(expressao) {
  const limpa = expressao.replace(/[()]/g, ' ').trim();
  return limpa.split(/\s+OR\s+/i).some((alternativa) => alternativa.split(/\s+AND\s+/i).every((id) => permitida(id.trim())));
}

function licencaDe(pacote) {
  if (typeof pacote.license === 'string') return pacote.license;
  if (pacote.license && typeof pacote.license.type === 'string') return pacote.license.type;
  if (Array.isArray(pacote.licenses)) return pacote.licenses.map((l) => l.type ?? l).join(' OR ');
  return 'SEM LICENÇA DECLARADA';
}

function pastasDePacotes() {
  const pastas = [];
  for (const nome of readdirSync(raiz)) {
    if (nome.startsWith('.')) continue;
    const base = join(raiz, nome);
    if (nome.startsWith('@')) {
      for (const interno of readdirSync(base)) pastas.push(join(base, interno));
    } else {
      pastas.push(base);
    }
  }
  return pastas;
}

const reprovados = [];
let total = 0;
for (const pasta of pastasDePacotes()) {
  const arquivo = join(pasta, 'package.json');
  if (!existsSync(arquivo)) continue;
  const pacote = JSON.parse(readFileSync(arquivo, 'utf8'));
  total += 1;
  const licenca = licencaDe(pacote);
  if (EXCECOES.has(pacote.name)) {
    console.log(`exceção: ${pacote.name}@${pacote.version} (${EXCECOES.get(pacote.name)})`);
  } else if (!expressaoPermitida(licenca)) reprovados.push(`${pacote.name}@${pacote.version}: ${licenca}`);
}

if (reprovados.length > 0) {
  console.error(`Dependências com licença fora da lista permitida (${PERMITIDAS.join(', ')}):`);
  for (const linha of reprovados) console.error(`- ${linha}`);
  process.exit(1);
}
console.log(`Licenças conferidas: ${total} pacotes, todos dentro da lista permitida ou das exceções nomeadas.`);
