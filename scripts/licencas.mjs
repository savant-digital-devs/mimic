// Falha se alguma dependência instalada tiver licença fora da lista permitida.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const PERMITIDAS = ['MIT', 'APACHE-2.0', 'BSD', 'ISC', '0BSD', 'CC0', 'BLUEOAK'];
// Exceções nomeadas: ferramentas só de build (dependências de vite e de electron-vite), que não entram no
// artefato nem no instalador. Qualquer outra licença fora da lista reprova.
const EXCECOES = new Map([
  ['lightningcss', 'MPL-2.0: usado sem modificação como ferramenta de build do vite'],
  ['caniuse-lite', 'CC-BY-4.0: dados do browserslist, só de build'],
  // Só de teste: o rastreador de telas injeta o axe-core na página testada; não entra no artefato nem no instalador (D-117).
  ['axe-core', 'MPL-2.0: usado sem modificação, só nos testes (rastreador de telas)'],
]);

// Os binários por plataforma do lightningcss (lightningcss-<plataforma>) herdam a exceção do pacote.
function excecaoDe(nome) {
  return EXCECOES.get(nome.startsWith('lightningcss-') ? 'lightningcss' : nome);
}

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

// O package-lock.json lista todo pacote, inclusive os aninhados (node_modules/a/node_modules/b).
const lock = JSON.parse(readFileSync(join(process.cwd(), 'package-lock.json'), 'utf8'));
const reprovados = [];
let total = 0;
for (const [caminho, entrada] of Object.entries(lock.packages ?? {})) {
  if (caminho === '') continue;
  const nome = caminho.slice(caminho.lastIndexOf('node_modules/') + 'node_modules/'.length);
  total += 1;
  let licenca = licencaDe(entrada);
  if (licenca === 'SEM LICENÇA DECLARADA') {
    const instalado = join(process.cwd(), caminho, 'package.json');
    if (existsSync(instalado)) licenca = licencaDe(JSON.parse(readFileSync(instalado, 'utf8')));
  }
  if (excecaoDe(nome)) {
    console.log(`exceção: ${nome}@${entrada.version} (${excecaoDe(nome)})`);
  } else if (!expressaoPermitida(licenca)) {
    reprovados.push(`${nome}@${entrada.version}: ${licenca}`);
  }
}

if (reprovados.length > 0) {
  console.error(`Dependências com licença fora da lista permitida (${PERMITIDAS.join(', ')}):`);
  for (const linha of reprovados) console.error(`- ${linha}`);
  process.exit(1);
}
console.log(`Licenças conferidas: ${total} pacotes, todos dentro da lista permitida ou das exceções nomeadas.`);
