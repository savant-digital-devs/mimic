// Manifesto de critérios (testes/criterios.json), estado das fatias (docs/produto/planos/estado.json) e a conferência de cobertura
// do índice (planos/00-indice.md, "Como um critério é dado como entregue"). Usado pelo teste meta cobertura-criterios.test.ts e
// por scripts/gerar-matriz.mjs. Só lê: nada aqui grava arquivo.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { isAbsolute, join, relative, resolve } from 'node:path';
import ts from 'typescript';

export const TIPOS_DE_CLAUSULA = Object.freeze(['unitario', 'integracao', 'e2e', 'entrada-real', 'artefato-diario', 'longo', 'manual']);
export const NUMERO_DE_FATIAS = 20;
/** Modo da verificação: "normal" (npm run verificar) não roda os grupos de TIPOS_SO_NA_ENTREGA; "entrega" roda tudo. */
export const MODOS_DA_VERIFICACAO = Object.freeze(['normal', 'entrega']);
export const TIPOS_SO_NA_ENTREGA = Object.freeze(['entrada-real', 'longo']);
const SEPARADOR = ' > ';

// ---------------------------------------------------------------------------------------------------------------------------
// Spec e índice

/** IDs dos critérios de aceite da spec (linhas `- CA-xx.n texto` ou `- CA-xx.n: texto`), na ordem em que aparecem, com o texto. */
export function idsDaSpec(textoDaSpec) {
  const ids = new Map();
  for (const linha of textoDaSpec.replaceAll('\r\n', '\n').split('\n')) {
    const achado = /^- (CA-[A-Z0-9]+\.\d+):? (.*)$/.exec(linha);
    if (achado) ids.set(achado[1], achado[2]);
  }
  return ids;
}

/**
 * Fatia em que cada critério fecha, pelo índice: em cada linha `- NN ...`, a lista depois de "Fecham:" até o primeiro ponto ou
 * ponto e vírgula seguido de espaço (ou fim). "CA-a a CA-b" é expandido pela ordem da spec.
 */
export function fatiasDoIndice(textoDoIndice, ids) {
  const ordem = [...ids.keys()];
  const fatias = new Map();
  for (const linha of textoDoIndice.replaceAll('\r\n', '\n').split('\n')) {
    const numero = /^- (\d{2}) /.exec(linha);
    const lista = /Fecham: (.+?)[.;](?:\s|$)/.exec(linha);
    if (!numero || !lista) continue;
    const fatia = Number(numero[1]);
    for (const parte of lista[1].split(/,\s*/)) {
      const intervalo = /^(CA-[A-Z0-9]+\.\d+) a (CA-[A-Z0-9]+\.\d+)$/.exec(parte.trim());
      const membros = intervalo ? ordem.slice(ordem.indexOf(intervalo[1]), ordem.indexOf(intervalo[2]) + 1) : [parte.trim()];
      if (intervalo && (ordem.indexOf(intervalo[1]) < 0 || ordem.indexOf(intervalo[2]) < ordem.indexOf(intervalo[1]))) {
        throw new Error(`Intervalo inválido no índice: ${parte}`);
      }
      for (const ca of membros) {
        if (!ids.has(ca)) throw new Error(`O índice cita ${ca}, que não está na spec.`);
        if (fatias.has(ca)) throw new Error(`O índice fecha ${ca} duas vezes (fatias ${fatias.get(ca)} e ${fatia}).`);
        fatias.set(ca, fatia);
      }
    }
  }
  return fatias;
}

// ---------------------------------------------------------------------------------------------------------------------------
// Estado das fatias

/**
 * Lê `docs/produto/planos/estado.json`, formato definitivo:
 * `{ "descricao": string, "fatias": { "<n>": { "nome": string, "fechada": boolean, "auditoria": string | null } } }`.
 * Fatia fechada exige `auditoria` (caminho da evidência, relativo a docs/produto/). Qualquer outra chave é recusada.
 */
export function lerEstadoDasFatias(texto) {
  const bruto = JSON.parse(texto);
  const recusar = (motivo) => {
    throw new Error(`estado.json inválido: ${motivo}`);
  };
  if (typeof bruto !== 'object' || bruto === null || Array.isArray(bruto)) recusar('não é um objeto');
  for (const chave of Object.keys(bruto)) if (!['descricao', 'fatias'].includes(chave)) recusar(`chave desconhecida "${chave}"`);
  if (typeof bruto.descricao !== 'string') recusar('falta "descricao"');
  if (typeof bruto.fatias !== 'object' || bruto.fatias === null || Array.isArray(bruto.fatias)) recusar('falta "fatias" (objeto por número)');
  const fatias = {};
  for (const [numero, fatia] of Object.entries(bruto.fatias)) {
    if (!/^[1-9]\d*$/.test(numero) || Number(numero) > NUMERO_DE_FATIAS) recusar(`número de fatia inválido "${numero}"`);
    if (typeof fatia !== 'object' || fatia === null) recusar(`fatia ${numero} não é objeto`);
    for (const chave of Object.keys(fatia)) if (!['nome', 'fechada', 'auditoria'].includes(chave)) recusar(`fatia ${numero}: chave desconhecida "${chave}"`);
    if (typeof fatia.nome !== 'string' || typeof fatia.fechada !== 'boolean') recusar(`fatia ${numero}: "nome" e "fechada" são obrigatórios`);
    if (fatia.auditoria !== null && typeof fatia.auditoria !== 'string') recusar(`fatia ${numero}: "auditoria" é texto ou null`);
    if (fatia.fechada && !fatia.auditoria) recusar(`fatia ${numero} fechada sem auditoria`);
    fatias[numero] = { nome: fatia.nome, fechada: fatia.fechada, auditoria: fatia.auditoria };
  }
  return { descricao: bruto.descricao, fatias };
}

/**
 * Fatias fechadas: as marcadas em estado.json mais a de `MIMIC_FATIA_FECHANDO=<n>` (a fatia em fechamento conta como fechada sem
 * mexer no arquivo). Valor inválido na variável é erro, não silêncio.
 */
export function lerFatiasFechadas(textoDoEstado, ambiente) {
  const fechadas = new Set(
    Object.entries(lerEstadoDasFatias(textoDoEstado).fatias)
      .filter(([, fatia]) => fatia.fechada)
      .map(([numero]) => Number(numero)),
  );
  const fechando = ambiente.MIMIC_FATIA_FECHANDO;
  if (fechando !== undefined && fechando !== '') {
    const numero = Number(fechando);
    if (!/^\d+$/.test(fechando) || numero < 1 || numero > NUMERO_DE_FATIAS) throw new Error(`MIMIC_FATIA_FECHANDO inválida: "${fechando}" (esperado 1 a ${NUMERO_DE_FATIAS}).`);
    fechadas.add(numero);
  }
  return fechadas;
}

// ---------------------------------------------------------------------------------------------------------------------------
// Testes no código-fonte

const RAIZES_DE_TESTE = new Set(['describe', 'suite', 'it', 'test']);
const MODIFICADORES_DE_PULO = new Set(['skip', 'fixme', 'todo']);
const NOMES_DE_ASSERCAO = new Set(['expect', 'assert', 'falhou']);

/** `test.describe.skip` → ['test', 'describe', 'skip']; outra forma → null. */
function cadeiaDoChamado(expressao) {
  const partes = [];
  let atual = expressao;
  while (ts.isPropertyAccessExpression(atual)) {
    partes.unshift(atual.name.text);
    atual = atual.expression;
  }
  if (!ts.isIdentifier(atual)) return null;
  partes.unshift(atual.text);
  return partes;
}

function raizDoChamado(expressao) {
  let atual = expressao;
  for (;;) {
    if (ts.isPropertyAccessExpression(atual) || ts.isElementAccessExpression(atual)) atual = atual.expression;
    else if (ts.isCallExpression(atual)) atual = atual.expression;
    else if (ts.isNonNullExpression(atual) || ts.isParenthesizedExpression(atual) || ts.isAwaitExpression(atual)) atual = atual.expression;
    else break;
  }
  return ts.isIdentifier(atual) ? atual.text : null;
}

function temAssercao(no) {
  let achou = false;
  const visitar = (filho) => {
    if (achou) return;
    if (ts.isCallExpression(filho)) {
      const raiz = raizDoChamado(filho.expression);
      if (raiz && (NOMES_DE_ASSERCAO.has(raiz) || /^(expect|assert)/.test(raiz))) {
        achou = true;
        return;
      }
    }
    ts.forEachChild(filho, visitar);
  };
  visitar(no);
  return achou;
}

/**
 * Testes declarados num arquivo de teste (Vitest ou Playwright), com o título completo (describe e teste unidos por " > ", como
 * nos relatórios), se estão pulados na declaração (skip, fixme, todo, inclusive por um describe pulado) e se o corpo tem asserção
 * (chamada a expect, assert ou falhou). Títulos montados em tempo de execução (com `${}`) não entram. A asserção é heurística,
 * como a regra expect-expect do ESLint: aceita expect dentro de função aninhada nunca chamada e acusa o teste que só confere por
 * um auxiliar de outro nome (o relatório de execução e o requireAssertions do Vitest cobrem o resto).
 */
export function testesDoCodigo(codigo, nomeDoArquivo = 'teste.ts') {
  const fonte = ts.createSourceFile(nomeDoArquivo, codigo, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const textoFixo = (no) => (no && (ts.isStringLiteral(no) || ts.isNoSubstitutionTemplateLiteral(no)) ? no.text : null);
  // Listas de textos fixos declaradas no arquivo (`const X = ['a', 'b']`, com ou sem `as const`), para expandir `it.each(X)`.
  const listas = new Map();
  const listaDeTextos = (no) => {
    let atual = no;
    while (atual && (ts.isAsExpression(atual) || ts.isParenthesizedExpression(atual) || ts.isSatisfiesExpression?.(atual))) atual = atual.expression;
    if (atual && ts.isIdentifier(atual)) return listas.get(atual.text) ?? null;
    if (!atual || !ts.isArrayLiteralExpression(atual)) return null;
    const textos = atual.elements.map(textoFixo);
    return textos.every((t) => t !== null) ? textos : null;
  };
  for (const declaracao of fonte.statements.filter(ts.isVariableStatement).flatMap((s) => [...s.declarationList.declarations])) {
    const textos = ts.isIdentifier(declaracao.name) ? listaDeTextos(declaracao.initializer) : null;
    if (textos) listas.set(declaracao.name.text, textos);
  }
  const testes = [];
  const MODIFICADORES = ['describe', 'serial', 'parallel', 'only', 'concurrent', 'sequential', ...MODIFICADORES_DE_PULO];
  const visitar = (no, grupos, puladoAcima) => {
    if (ts.isCallExpression(no)) {
      // `it.each(lista)('título %s', fn)`: um teste por item, com o primeiro marcador trocado pelo item (como o Vitest faz).
      const comEach = ts.isCallExpression(no.expression) ? cadeiaDoChamado(no.expression.expression) : null;
      const itens = comEach && comEach.at(-1) === 'each' ? listaDeTextos(no.expression.arguments[0]) : null;
      const cadeia = itens ? comEach.slice(0, -1) : cadeiaDoChamado(no.expression);
      const tituloFixo = textoFixo(no.arguments[0]);
      if (cadeia && RAIZES_DE_TESTE.has(cadeia[0]) && tituloFixo !== null && (!comEach || itens) && cadeia.slice(1).every((m) => MODIFICADORES.includes(m))) {
        const pulado = puladoAcima || cadeia.some((parte) => MODIFICADORES_DE_PULO.has(parte));
        const corpo = no.arguments.slice(1).find((a) => ts.isArrowFunction(a) || ts.isFunctionExpression(a));
        const titulos = itens ? itens.map((item) => tituloFixo.replace(/%[sdifjo]/, item)) : [tituloFixo];
        if (cadeia[0] === 'describe' || cadeia[0] === 'suite' || cadeia.includes('describe')) {
          for (const titulo of titulos) if (corpo) ts.forEachChild(corpo, (filho) => visitar(filho, [...grupos, titulo], pulado));
          return;
        }
        const assercao = corpo ? temAssercao(corpo) : false;
        for (const titulo of titulos) testes.push({ titulo: [...grupos, titulo].join(SEPARADOR), pulado, temAssercao: assercao });
        return;
      }
    }
    ts.forEachChild(no, (filho) => visitar(filho, grupos, puladoAcima));
  };
  visitar(fonte, [], false);
  return testes;
}

// ---------------------------------------------------------------------------------------------------------------------------
// Relatórios

const PRIORIDADE = { passou: 0, pulado: 1, falhou: 2 };
const juntar = (mapa, chave, estado) => {
  const anterior = mapa.get(chave);
  if (anterior === undefined || PRIORIDADE[estado] > PRIORIDADE[anterior]) mapa.set(chave, estado);
};
const relativoAoRepositorio = (raiz, caminho) => relative(raiz, caminho).replaceAll('\\', '/');

/**
 * Resultados dos relatórios JSON de `pasta` (Vitest e Playwright), por "arquivo relativo à raiz > título completo":
 * 'passou', 'pulado' ou 'falhou'. O mesmo teste em vários relatórios (repetições): falha vence pulado, que vence passou. Os
 * relatórios das repetições de `@tempo` do Vitest (`repeticao-*`, filtrados por -t) são ignorados.
 */
export function lerResultados(pasta, raiz) {
  const resultados = new Map();
  if (!existsSync(pasta)) return resultados;
  for (const nome of readdirSync(pasta).filter((n) => n.endsWith('.json') && !n.startsWith('repeticao-')).sort()) {
    let relatorio;
    try {
      relatorio = JSON.parse(readFileSync(join(pasta, nome), 'utf8'));
    } catch {
      continue;
    }
    if (Array.isArray(relatorio?.testResults)) {
      for (const arquivo of relatorio.testResults) {
        const caminho = relativoAoRepositorio(raiz, arquivo.name);
        for (const teste of arquivo.assertionResults ?? []) {
          const estado = teste.status === 'passed' ? 'passou' : teste.status === 'failed' ? 'falhou' : 'pulado';
          juntar(resultados, `${caminho}${SEPARADOR}${[...(teste.ancestorTitles ?? []), teste.title].join(SEPARADOR)}`, estado);
        }
      }
    } else if (Array.isArray(relatorio?.suites) && relatorio.config) {
      const raizDosTestes = relatorio.config.rootDir ?? raiz;
      const coletar = (suite, grupos) => {
        for (const especificacao of suite.specs ?? []) {
          const arquivo = isAbsolute(especificacao.file) ? especificacao.file : resolve(raizDosTestes, especificacao.file);
          for (const execucao of especificacao.tests ?? []) {
            const estado = execucao.status === 'skipped' || execucao.expectedStatus === 'skipped' ? 'pulado' : execucao.status === 'expected' ? 'passou' : 'falhou';
            juntar(resultados, `${relativoAoRepositorio(raiz, arquivo)}${SEPARADOR}${[...grupos, especificacao.title].join(SEPARADOR)}`, estado);
          }
        }
        for (const filha of suite.suites ?? []) coletar(filha, [...grupos, filha.title]);
      };
      // O primeiro nível é o arquivo; os seguintes, os describe.
      for (const suite of relatorio.suites) coletar(suite, []);
    }
  }
  return resultados;
}

/** Arquivos `.md` de `docs/produto/auditorias/` (registros de execução manual e evidências). */
export function lerAuditorias(pasta) {
  if (!existsSync(pasta)) return [];
  return readdirSync(pasta)
    .filter((nome) => nome.endsWith('.md'))
    .map((nome) => ({ nome, texto: readFileSync(join(pasta, nome), 'utf8') }));
}

// ---------------------------------------------------------------------------------------------------------------------------
// Conferência

/**
 * Problemas de cobertura, pelas regras do índice. Sempre: ID da spec ausente do manifesto, ID que não está na spec, tipo de
 * cláusula inválido, cláusula com fatia depois do fechamento do critério, título sem o ID. Para as fatias fechadas (cláusula com
 * `fatia` fechada; critério com `fechaNaFatia` fechada): critério sem cláusula; cláusula sem teste no arquivo, com teste pulado
 * ou sem asserção; com `resultados`, teste que não rodou, falhou ou foi pulado; manual sem registro datado em auditorias/ (com o
 * ID e o roteiro) nem `lacuna`. `pulados` (testes/pulados.json) não desculpa um teste de critério.
 */
export function conferirCobertura({ ids, manifesto, fechadas, lerFonte, resultados, auditorias, modo = 'entrega' }) {
  if (!MODOS_DA_VERIFICACAO.includes(modo)) throw new Error(`modo de cobertura inválido: "${modo}" (esperado ${MODOS_DA_VERIFICACAO.join(' ou ')}).`);
  const problemas = [];
  const acusar = (codigo, ca, clausula, detalhe, aviso = false) =>
    problemas.push({ codigo, ca, ...(clausula ? { titulo: clausula.titulo, arquivo: clausula.arquivo } : {}), ...(detalhe ? { detalhe } : {}), ...(aviso ? { aviso: true } : {}) });
  const criterios = Object.entries(manifesto).filter(([chave]) => !chave.startsWith('_'));
  const doManifesto = new Set(criterios.map(([chave]) => chave));
  for (const ca of ids.keys()) if (!doManifesto.has(ca)) acusar('id-ausente', ca);
  const fontes = new Map();
  const testesDe = (arquivo) => {
    if (!fontes.has(arquivo)) {
      const codigo = lerFonte(arquivo);
      fontes.set(arquivo, codigo === null ? null : { codigo, testes: /\.(m|c)?[jt]sx?$/.test(arquivo) ? testesDoCodigo(codigo, arquivo) : [] });
    }
    return fontes.get(arquivo);
  };
  const registrosDatados = auditorias.filter((a) => /^\d{4}-\d{2}-\d{2}-/.test(a.nome));

  for (const [ca, criterio] of criterios) {
    if (!ids.has(ca)) acusar('id-desconhecido', ca);
    const clausulas = Array.isArray(criterio?.clausulas) ? criterio.clausulas : [];
    if (fechadas.has(criterio.fechaNaFatia) && clausulas.length === 0) acusar('sem-clausula', ca);
    for (const clausula of clausulas) {
      if (!TIPOS_DE_CLAUSULA.includes(clausula.tipo)) acusar('tipo-invalido', ca, clausula, String(clausula.tipo));
      if (!(Number.isInteger(clausula.fatia) && clausula.fatia >= 1 && clausula.fatia <= criterio.fechaNaFatia)) acusar('fatia-depois-do-fechamento', ca, clausula, `fatia ${clausula.fatia}, critério fecha na ${criterio.fechaNaFatia}`);
      if (!String(clausula.titulo).includes(`${ca}`)) acusar('titulo-sem-id', ca, clausula);
      if (clausula.parcial !== undefined && (typeof clausula.parcial !== 'string' || clausula.parcial === '')) acusar('parcial-invalida', ca, clausula);
      const temLacuna = typeof clausula.lacuna === 'string' && clausula.lacuna.trim() !== '';
      // Lacuna declarada só vale para cláusula manual (00-indice.md): teste automático não se desculpa com uma frase.
      if (clausula.lacuna !== undefined && clausula.tipo !== 'manual') acusar('lacuna-fora-de-manual', ca, clausula);
      if (!fechadas.has(clausula.fatia) && !fechadas.has(criterio.fechaNaFatia)) continue;

      if (temLacuna && clausula.tipo === 'manual') continue;
      const fonte = clausula.arquivo ? testesDe(clausula.arquivo) : null;
      if (clausula.tipo === 'manual') {
        if (fonte === null) acusar('sem-teste', ca, clausula, 'roteiro manual inexistente');
        else if (!registrosDatados.some((a) => a.texto.includes(ca) && a.texto.includes(clausula.arquivo))) acusar('manual-sem-registro', ca, clausula);
        continue;
      }
      const teste = fonte?.testes.find((t) => t.titulo === clausula.titulo);
      if (!teste) {
        acusar('sem-teste', ca, clausula, fonte === null ? 'arquivo inexistente' : 'título não encontrado no arquivo');
        continue;
      }
      if (teste.pulado) acusar('pulado', ca, clausula, 'pulado na declaração');
      else if (!teste.temAssercao) acusar('sem-assercao', ca, clausula);
      if (resultados && !teste.pulado) {
        const estado = resultados.get(`${clausula.arquivo}${SEPARADOR}${clausula.titulo}`);
        // No modo normal, os grupos que só rodam no verificar:entrega (entrada-real, longo) ausentes viram aviso.
        if (estado === undefined) acusar('nao-rodou', ca, clausula, undefined, modo === 'normal' && TIPOS_SO_NA_ENTREGA.includes(clausula.tipo));
        else if (estado === 'falhou') acusar('falhou', ca, clausula);
        else if (estado === 'pulado') acusar('pulado', ca, clausula, 'pulado na execução');
      }
    }
  }
  return problemas;
}

const DESCRICOES = {
  'id-ausente': 'critério da spec ausente do manifesto',
  'id-desconhecido': 'critério do manifesto que não está na spec',
  'sem-clausula': 'critério de fatia fechada sem cláusula',
  'tipo-invalido': 'tipo de cláusula inválido',
  'fatia-depois-do-fechamento': 'cláusula com fatia depois da que fecha o critério',
  'titulo-sem-id': 'título do teste sem o ID do critério',
  'parcial-invalida': '"parcial" precisa ser texto não vazio',
  'sem-teste': 'cláusula de fatia fechada sem teste',
  'lacuna-fora-de-manual': '"lacuna" só vale para cláusula manual',
  pulado: 'teste pulado',
  'sem-assercao': 'teste sem asserção',
  'nao-rodou': 'teste não rodou (ausente dos relatórios)',
  falhou: 'teste falhou',
  'manual-sem-registro': 'cláusula manual sem registro datado em auditorias/ nem lacuna',
};

/** Uma linha legível por problema. */
export function descreverProblema(problema) {
  const aviso = problema.aviso ? '[aviso] ' : '';
  const onde = problema.titulo ? ` — ${problema.arquivo} > ${problema.titulo}` : '';
  return `${aviso}${problema.ca}: ${DESCRICOES[problema.codigo] ?? problema.codigo}${onde}${problema.detalhe ? ` (${problema.detalhe})` : ''}`;
}

// ---------------------------------------------------------------------------------------------------------------------------
// Matriz

/**
 * Linhas da matriz critério × cláusula × teste × resultado, na ordem da spec. `resultado`: 'passou', 'falhou', 'pulado',
 * 'não rodou', 'sem teste' (arquivo ou título ausente), 'manual: registrado', 'manual: sem registro', 'lacuna', 'sem cláusula'.
 */
export function montarMatriz({ ids, manifesto, lerFonte, resultados, auditorias }) {
  const registrosDatados = auditorias.filter((a) => /^\d{4}-\d{2}-\d{2}-/.test(a.nome));
  const linhas = [];
  for (const ca of ids.keys()) {
    const criterio = manifesto[ca];
    const clausulas = criterio?.clausulas ?? [];
    if (clausulas.length === 0) {
      linhas.push({ ca, fechaNaFatia: criterio?.fechaNaFatia ?? null, clausula: '', tipo: '', teste: '', fatia: null, resultado: 'sem cláusula', parcial: '' });
      continue;
    }
    for (const clausula of clausulas) {
      let resultado;
      const codigo = clausula.arquivo ? lerFonte(clausula.arquivo) : null;
      if (clausula.tipo === 'manual' && typeof clausula.lacuna === 'string' && clausula.lacuna.trim() !== '') resultado = 'lacuna';
      else if (clausula.tipo === 'manual') resultado = codigo === null ? 'sem teste' : registrosDatados.some((a) => a.texto.includes(ca) && a.texto.includes(clausula.arquivo)) ? 'manual: registrado' : 'manual: sem registro';
      else if (codigo === null || !testesDoCodigo(codigo, clausula.arquivo).some((t) => t.titulo === clausula.titulo)) resultado = 'sem teste';
      else resultado = { passou: 'passou', falhou: 'falhou', pulado: 'pulado' }[resultados.get(`${clausula.arquivo}${SEPARADOR}${clausula.titulo}`)] ?? 'não rodou';
      linhas.push({
        ca,
        fechaNaFatia: criterio.fechaNaFatia,
        clausula: clausula.texto,
        tipo: clausula.tipo,
        teste: `${clausula.arquivo}${SEPARADOR}${clausula.titulo}`,
        fatia: clausula.fatia,
        resultado,
        parcial: clausula.parcial ?? '',
      });
    }
  }
  return linhas;
}
