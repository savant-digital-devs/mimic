// Matriz critério × cláusula × teste × resultado, para a evidência da auditoria de entrega (00-indice.md, "Fechamento de cada
// fatia"). Lê a spec, testes/criterios.json, docs/produto/planos/estado.json, as auditorias e os relatórios de saida/relatorios
// (da última verificação). Uso: node scripts/gerar-matriz.mjs [--fatia <n>] [--saida <arquivo.md>]. Sem --saida, imprime.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { idsDaSpec, lerAuditorias, lerFatiasFechadas, lerResultados, montarMatriz } from './apoio/criterios.mjs';

const argumentos = process.argv.slice(2);
const opcao = (nome) => {
  const indice = argumentos.indexOf(nome);
  return indice >= 0 ? argumentos[indice + 1] : undefined;
};
const fatia = opcao('--fatia') === undefined ? null : Number(opcao('--fatia'));
if (fatia !== null && !(Number.isInteger(fatia) && fatia >= 1)) {
  console.error('--fatia espera um número de fatia.');
  process.exit(2);
}

const raiz = process.cwd();
const ler = (...partes) => readFileSync(resolve(raiz, ...partes), 'utf8');
const ids = idsDaSpec(ler('docs', 'produto', 'spec.md'));
const manifesto = JSON.parse(ler('testes', 'criterios.json'));
const fechadas = lerFatiasFechadas(ler('docs', 'produto', 'planos', 'estado.json'), process.env);
const pastaDeRelatorios = resolve(raiz, 'saida', 'relatorios');
const resultados = lerResultados(pastaDeRelatorios, raiz);
const linhas = montarMatriz({
  ids,
  manifesto,
  lerFonte: (arquivo) => (arquivo !== '' && existsSync(resolve(raiz, arquivo)) ? readFileSync(resolve(raiz, arquivo), 'utf8') : null),
  resultados,
  auditorias: lerAuditorias(resolve(raiz, 'docs', 'produto', 'auditorias')),
}).filter((linha) => fatia === null || linha.fechaNaFatia === fatia || linha.fatia === fatia);

const celula = (texto) => String(texto ?? '').replaceAll('|', '\\|').replaceAll('\n', ' ');
const contagem = linhas.reduce((total, linha) => ({ ...total, [linha.resultado]: (total[linha.resultado] ?? 0) + 1 }), {});
const saida = [
  `# Matriz de critérios${fatia === null ? '' : ` — fatia ${String(fatia).padStart(2, '0')}`}`,
  '',
  `Gerada em ${new Date().toISOString()} a partir de \`testes/criterios.json\` e dos relatórios em \`saida/relatorios\` (${resultados.size} testes com resultado).`,
  `Fatias fechadas ou em fechamento: ${fechadas.size === 0 ? 'nenhuma' : [...fechadas].sort((a, b) => a - b).join(', ')}.`,
  '',
  `Resumo: ${Object.entries(contagem).map(([resultado, n]) => `${resultado} ${n}`).join(' · ') || 'nenhuma linha'}.`,
  '',
  '| Critério | Fecha na | Cláusula | Tipo | Teste | Fatia | Resultado | Parcial |',
  '| --- | --- | --- | --- | --- | --- | --- | --- |',
  ...linhas.map((l) => `| ${l.ca} | ${l.fechaNaFatia ?? ''} | ${celula(l.clausula)} | ${l.tipo} | ${celula(l.teste)} | ${l.fatia ?? ''} | ${l.resultado} | ${celula(l.parcial)} |`),
  '',
].join('\n');

const destino = opcao('--saida');
if (destino) {
  mkdirSync(dirname(resolve(raiz, destino)), { recursive: true });
  writeFileSync(resolve(raiz, destino), saida);
  console.log(`Matriz gravada em ${destino} (${linhas.length} linhas).`);
} else {
  process.stdout.write(saida);
}
