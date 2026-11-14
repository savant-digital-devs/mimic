// Confere os ícones copiados para o repositório (D-150, CA-09.4): licença dentro da lista permitida, cada arquivo
// registrado em ORIGEM.json com o SHA-256 certo e conteúdo só de formas e cores (lista de permissão). Módulo importável,
// sem efeito ao importar: `verificar-icones.mjs` (linha de comando) e `build.mjs` chamam `verificarPasta` direto, sem
// depender de comparar o caminho do script com `process.argv` (o que falhava aberto com o repositório aberto por junção).
// Sem dependência: o leitor de marcação abaixo é pequeno de propósito e reprova o que não souber ler.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expressaoPermitida, PERMITIDAS } from './licencas-permitidas.mjs';

const RAIZ_DO_PROJETO = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ARQUIVO_DE_TIPOS = join(RAIZ_DO_PROJETO, 'src', 'compartilhado', 'icones', 'tipos-de-arquivo.ts');
/** A pasta de ícones do repositório (o padrão da linha de comando e a que o build confere). */
export const PASTA_PADRAO = join(RAIZ_DO_PROJETO, 'src', 'interface', 'icones');
const OBRIGATORIOS = ['generico', 'pasta', 'pasta-aberta'];

const ELEMENTOS = new Set([
  'svg', 'g', 'path', 'circle', 'ellipse', 'rect', 'line', 'polyline', 'polygon', 'defs', 'linearGradient',
  'radialGradient', 'stop', 'clipPath', 'mask', 'title', 'desc',
]);
const ATRIBUTOS = new Set([
  'd', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'rx', 'ry', 'width', 'height', 'viewBox', 'points', 'transform',
  'fill', 'fill-rule', 'fill-opacity', 'clip-rule', 'clip-path', 'mask', 'stroke', 'opacity', 'offset', 'stop-color',
  'stop-opacity', 'gradientUnits', 'gradientTransform', 'id', 'xmlns', 'version',
]);
const NAMESPACE_SVG = 'http://www.w3.org/2000/svg';

const ATRIBUTO = /\s+([A-Za-z_][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/y;
const FIM_DA_ABERTURA = /\s*(\/?)>/y;
const NOME_DO_ELEMENTO = /<([A-Za-z][\w:.-]*)/y;

function atributoPermitido(nome) {
  return ATRIBUTOS.has(nome) || /^stroke-[a-z]+$/.test(nome);
}

/** Os problemas do conteúdo de um SVG (lista vazia quando está tudo dentro da lista de permissão). */
export function problemasDoSvg(texto) {
  const problemas = [];
  const falha = (mensagem) => {
    if (!problemas.includes(mensagem)) problemas.push(mensagem);
  };
  const pilha = [];
  let i = 0;
  let raizVista = false;
  let primeiro = true;

  while (i < texto.length) {
    const proximo = texto.indexOf('<', i);
    const trecho = texto.slice(i, proximo === -1 ? texto.length : proximo);
    if (trecho.includes('&')) falha('entidade ou referência de caractere (&)');
    if (trecho.trim() !== '') {
      const dentro = pilha[pilha.length - 1];
      if (dentro !== 'title' && dentro !== 'desc') falha('texto solto fora de title e desc');
    }
    if (proximo === -1) break;
    i = proximo;
    if (primeiro && texto.slice(i, i + 5) === '<?xml') {
      const fim = texto.indexOf('?>', i);
      if (fim === -1) return [...problemas, 'declaração XML sem fim'];
      i = fim + 2;
      primeiro = false;
      continue;
    }
    primeiro = false;
    if (texto.startsWith('<!--', i)) {
      const fim = texto.indexOf('-->', i);
      if (fim === -1) return [...problemas, 'comentário sem fim'];
      i = fim + 3;
      continue;
    }
    if (texto.startsWith('<![CDATA[', i)) return [...problemas, 'CDATA'];
    if (/^<!doctype/i.test(texto.slice(i, i + 9))) return [...problemas, 'DOCTYPE'];
    if (texto.startsWith('<!ENTITY', i)) return [...problemas, 'declaração de entidade (<!ENTITY)'];
    if (texto.startsWith('<!', i)) return [...problemas, 'declaração de marcação (<!) não permitida'];
    if (texto.startsWith('<?', i)) return [...problemas, 'instrução de processamento além da declaração XML'];

    if (texto.startsWith('</', i)) {
      const fecha = /<\/([A-Za-z][\w:.-]*)\s*>/y;
      fecha.lastIndex = i;
      const achado = fecha.exec(texto);
      if (!achado) return [...problemas, 'fechamento de elemento ilegível'];
      if (pilha.pop() !== achado[1]) return [...problemas, `fechamento fora de ordem: </${achado[1]}>`];
      i = fecha.lastIndex;
      continue;
    }

    NOME_DO_ELEMENTO.lastIndex = i;
    const abertura = NOME_DO_ELEMENTO.exec(texto);
    if (!abertura) return [...problemas, 'marcação que o verificador não sabe ler'];
    const nome = abertura[1];
    if (!ELEMENTOS.has(nome)) falha(`elemento fora da lista de permissão: <${nome}>`);
    if (!raizVista) {
      raizVista = true;
      if (nome !== 'svg') falha('a raiz não é <svg>');
    } else if (pilha.length === 0) {
      falha('mais de um elemento na raiz');
    }
    let posicao = NOME_DO_ELEMENTO.lastIndex;
    for (;;) {
      ATRIBUTO.lastIndex = posicao;
      const atributo = ATRIBUTO.exec(texto);
      if (!atributo) break;
      posicao = ATRIBUTO.lastIndex;
      const [, chave, duplas, simples] = atributo;
      const valor = duplas ?? simples ?? '';
      if (/^on/i.test(chave)) falha(`atributo de evento: ${chave}`);
      else if (/^(xlink:)?href$/i.test(chave)) falha(`referência externa: ${chave}`);
      else if (chave === 'style') falha('atributo style');
      else if (chave === 'class') falha('atributo class');
      else if (!atributoPermitido(chave)) falha(`atributo fora da lista de permissão: ${chave}`);
      if (valor.includes('&')) falha('entidade ou referência de caractere (&)');
      for (const uso of valor.matchAll(/url\(([^)]*)\)/gi)) {
        if (!/^#[\w.-]+$/.test((uso[1] ?? '').trim())) falha(`url() que não aponta para um #id: url(${uso[1]})`);
      }
      if (/url\s*\(/i.test(valor) && !/url\([^)]*\)/i.test(valor)) falha('url() sem fechamento');
      if (/^\s*(javascript|data):/i.test(valor)) falha(`valor com esquema perigoso em ${chave}`);
      if (chave === 'xmlns' && valor !== NAMESPACE_SVG) falha(`xmlns diferente do namespace do SVG: ${valor}`);
    }
    FIM_DA_ABERTURA.lastIndex = posicao;
    const fim = FIM_DA_ABERTURA.exec(texto);
    if (!fim) return [...problemas, `marcação que o verificador não sabe ler perto de <${nome}>`];
    i = FIM_DA_ABERTURA.lastIndex;
    if (fim[1] !== '/') pilha.push(nome);
  }
  if (pilha.length > 0) falha('elemento sem fechamento');
  if (!raizVista) falha('arquivo sem elemento <svg>');
  return problemas;
}

/**
 * As strings do literal de array `TIPOS_DE_ARQUIVO = [ ... ]` em `texto`. Lê caractere a caractere a partir do `[`:
 * pula comentários de linha e de bloco, junta as strings entre aspas simples e para no `]` que fecha o literal. Qualquer
 * outra coisa entre os itens (identificador, aspas duplas, crase, string sem fim, tipo fora de `[a-z-]+`) lança: um
 * apóstrofo num comentário não vira tipo e uma lista que o leitor não entende não passa em silêncio.
 */
export function tiposDoTexto(texto) {
  const declaracao = /\bTIPOS_DE_ARQUIVO\s*=\s*\[/.exec(texto);
  if (!declaracao) throw new Error('não achei TIPOS_DE_ARQUIVO em tipos-de-arquivo.ts');
  const tipos = [];
  let i = declaracao.index + declaracao[0].length;
  while (i < texto.length) {
    const c = texto[i];
    if (c === ']') {
      if (tipos.length === 0) throw new Error('TIPOS_DE_ARQUIVO está vazio');
      return tipos;
    }
    if (/[\s,]/.test(c)) {
      i++;
    } else if (texto.startsWith('//', i)) {
      const fim = texto.indexOf('\n', i);
      i = fim === -1 ? texto.length : fim + 1;
    } else if (texto.startsWith('/*', i)) {
      const fim = texto.indexOf('*/', i + 2);
      if (fim === -1) throw new Error('comentário sem fim em TIPOS_DE_ARQUIVO');
      i = fim + 2;
    } else if (c === "'") {
      const fim = texto.indexOf("'", i + 1);
      if (fim === -1) throw new Error('string sem fim em TIPOS_DE_ARQUIVO');
      const tipo = texto.slice(i + 1, fim);
      if (!/^[a-z-]+$/.test(tipo)) throw new Error(`tipo ilegível em TIPOS_DE_ARQUIVO: ${tipo}`);
      tipos.push(tipo);
      i = fim + 1;
    } else {
      throw new Error(`TIPOS_DE_ARQUIVO tem algo que não é string entre aspas simples: ${c}`);
    }
  }
  throw new Error('TIPOS_DE_ARQUIVO sem o ] que fecha o literal');
}

/** Os tipos de ícone, lidos do texto de tipos-de-arquivo.ts (o script não compila TypeScript). */
export function tiposDeIcone() {
  return [...tiposDoTexto(readFileSync(ARQUIVO_DE_TIPOS, 'utf8')), 'pasta', 'pasta-aberta'];
}

const sha256 = (conteudo) => createHash('sha256').update(conteudo).digest('hex');

/** Confere uma pasta de ícones e devolve a lista de problemas em texto. */
export function verificarPasta(pasta) {
  const problemas = [];
  const falha = (mensagem) => problemas.push(mensagem);
  const tipos = tiposDeIcone();

  const caminhoDaOrigem = join(pasta, 'ORIGEM.json');
  if (!existsSync(caminhoDaOrigem)) return [`ORIGEM.json não existe em ${pasta}`];
  let origem;
  try {
    origem = JSON.parse(readFileSync(caminhoDaOrigem, 'utf8'));
  } catch {
    return ['ORIGEM.json não é um JSON válido'];
  }
  const familias = origem?.familias;
  const registrados = origem?.arquivos;
  if (typeof familias !== 'object' || familias === null) return ['ORIGEM.json sem o campo "familias"'];
  if (typeof registrados !== 'object' || registrados === null) return ['ORIGEM.json sem o campo "arquivos"'];

  for (const [familia, dados] of Object.entries(familias)) {
    const campos = ['endereco', 'versao', 'licenca', 'arquivoDaLicenca'];
    const faltando = campos.filter((c) => typeof dados?.[c] !== 'string' || dados[c] === '');
    if (faltando.length > 0) {
      falha(`ORIGEM.json: família ${familia} sem ${faltando.join(', ')}`);
      continue;
    }
    if (!expressaoPermitida(dados.licenca)) {
      falha(`licença fora da lista permitida na família ${familia}: ${dados.licenca} (permitidas: ${PERMITIDAS.join(', ')})`);
    }
    if (!existsSync(join(pasta, dados.arquivoDaLicenca))) {
      falha(`arquivo da licença da família ${familia} não existe: ${dados.arquivoDaLicenca}`);
    }
  }

  const pastaDosSvg = join(pasta, 'svg');
  const presentes = new Map(); // "<familia>/<tipo>.svg" -> conteúdo
  if (!existsSync(pastaDosSvg)) {
    falha('a pasta svg/ não existe');
  } else {
    for (const familia of readdirSync(pastaDosSvg)) {
      const dir = join(pastaDosSvg, familia);
      if (!statSync(dir).isDirectory()) {
        falha(`arquivo solto em svg/: ${familia}`);
        continue;
      }
      if (!(familia in familias)) falha(`família ${familia} não está em ORIGEM.json`);
      for (const arquivo of readdirSync(dir)) {
        const chave = `${familia}/${arquivo}`;
        if (!arquivo.endsWith('.svg')) {
          falha(`arquivo que não é .svg em svg/${familia}: ${arquivo}`);
          continue;
        }
        presentes.set(chave, readFileSync(join(dir, arquivo)));
      }
    }
  }

  for (const [chave, conteudo] of presentes) {
    const tipo = chave.slice(chave.indexOf('/') + 1, -'.svg'.length);
    if (!tipos.includes(tipo)) falha(`${chave}: o nome não é um tipo de ícone conhecido`);
    const registro = registrados[chave];
    if (!registro || typeof registro.sha256 !== 'string' || typeof registro.origem !== 'string') {
      falha(`${chave}: sem registro em ORIGEM.json`);
    } else if (registro.sha256 !== sha256(conteudo)) {
      falha(`${chave}: o SHA-256 diverge do registrado em ORIGEM.json`);
    }
    for (const problema of problemasDoSvg(conteudo.toString('utf8'))) falha(`${chave}: ${problema}`);
  }
  for (const chave of Object.keys(registrados)) {
    if (!presentes.has(chave)) falha(`${chave}: registrado em ORIGEM.json mas o arquivo não existe`);
  }

  for (const familia of Object.keys(familias)) {
    for (const tipo of OBRIGATORIOS) {
      if (!presentes.has(`${familia}/${tipo}.svg`)) falha(`falta o ícone obrigatório ${tipo} na família ${familia}`);
    }
  }
  for (const tipo of tipos) {
    if (!Object.keys(familias).some((familia) => presentes.has(`${familia}/${tipo}.svg`))) {
      falha(`o tipo ${tipo} não existe em nenhuma família`);
    }
  }
  return problemas;
}

/**
 * Confere `pasta` e relata no console. Devolve `true` quando passou; nunca encerra o processo (quem chama decide).
 * Um erro ao ler a lista de tipos conta como reprovação, não como passe.
 */
export function verificarERelatar(pasta = PASTA_PADRAO) {
  let problemas;
  try {
    problemas = verificarPasta(pasta);
  } catch (erro) {
    problemas = [`a verificação não conseguiu rodar: ${erro instanceof Error ? erro.message : String(erro)}`];
  }
  if (problemas.length > 0) {
    console.error(`Ícones reprovados (${problemas.length} problema${problemas.length === 1 ? '' : 's'}):`);
    for (const problema of problemas) console.error(`- ${problema}`);
    return false;
  }
  console.log('Ícones conferidos: licenças, hashes e conteúdo dos SVGs dentro do permitido.');
  return true;
}
