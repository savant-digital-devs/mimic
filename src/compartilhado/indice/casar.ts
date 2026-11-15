// Correspondência aproximada de "abrir arquivo pelo nome" (R-12.1): o texto digitado casa com o caminho relativo quando as
// letras dele aparecem no caminho na mesma ordem, sem diferenciar maiúsculas nem acentos. A nota de cada caminho segue a
// conta conhecida dos buscadores de arquivo (letras seguidas valem mais; começo de nome, de pasta e de palavra valem mais;
// cada letra pulada desconta um pouco), e quem casa só com o nome do arquivo vem antes de quem precisa das pastas. Puro: sem
// Node e sem DOM, para o principal (que guarda a lista) e os testes usarem igual.

const BARRA = '\\';

/** Letras seguidas. */
const SEGUIDA = 1.0;
/** Primeira letra do nome do arquivo ou de uma pasta. */
const DEPOIS_DE_BARRA = 0.9;
/** Depois de ponto, hífen, sublinhado ou espaço: `pedido.service` casa "serv" no começo de "service". */
const DEPOIS_DE_SEPARADOR = 0.8;
/** Maiúscula depois de minúscula: `PedidoServico` casa "serv" em "Servico". */
const MAIUSCULA = 0.7;
const SALTO_NO_COMECO = -0.005;
const SALTO_NO_FIM = -0.005;
const SALTO_NO_MEIO = -0.01;
/** O texto inteiro cabe no nome do arquivo: vem antes de qualquer caminho que só casa usando as pastas. */
const TUDO_NO_NOME = 100;
/** Acima disto o caminho não passa pela conta completa (ela é proporcional ao tamanho dele): casa, com a nota mínima. */
const LIMITE_DA_CONTA = 1_024;

/** Uma unidade do texto, minúscula e sem acento, sem mudar o comprimento (a posição continua a mesma do original). */
function dobrar(unidade: string): string {
  const base = unidade.normalize('NFD')[0] ?? unidade;
  const minuscula = base.toLowerCase();
  return minuscula.length === 1 ? minuscula : base;
}

/** A forma comparável de um texto: minúsculas, sem acento e com `\` como separador. */
export function chaveParaCasar(texto: string): string {
  // O caso comum (só ASCII visível) não precisa olhar letra por letra.
  if (/^[ -~]*$/.test(texto)) return texto.toLowerCase().replaceAll('/', BARRA);
  let chave = '';
  for (let i = 0; i < texto.length; i++) chave += dobrar(texto[i]!);
  return chave.replaceAll('/', BARRA);
}

/** O texto digitado pronto para comparar: a chave dele sem espaços (o espaço só separa o que a pessoa digitou). */
export function prepararConsulta(texto: string): string {
  return chaveParaCasar(texto).replace(/\s+/g, '');
}

export interface Candidato {
  /** O caminho relativo como está no disco, com `\`. */
  caminho: string;
  chave: string;
  /** Onde começa o nome do arquivo dentro do caminho. */
  nome: number;
}

export function prepararCandidato(caminho: string): Candidato {
  return { caminho, chave: chaveParaCasar(caminho), nome: caminho.lastIndexOf(BARRA) + 1 };
}

/** As letras de `consulta` aparecem em `chave`, na ordem, a partir de `de`? */
function contem(consulta: string, chave: string, de: number): boolean {
  let j = de;
  for (let i = 0; i < consulta.length; i++) {
    j = chave.indexOf(consulta[i]!, j);
    if (j < 0) return false;
    j++;
  }
  return true;
}

/** Quanto vale casar a letra da posição `j`, pelo que vem antes dela no texto original. */
function valorDaPosicao(original: string, j: number, de: number): number {
  if (j === de) return DEPOIS_DE_BARRA;
  const antes = original[j - 1]!;
  if (antes === BARRA || antes === '/') return DEPOIS_DE_BARRA;
  if (antes === '.' || antes === '-' || antes === '_' || antes === ' ') return DEPOIS_DE_SEPARADOR;
  const atual = original[j]!;
  return antes !== antes.toUpperCase() && atual !== atual.toLowerCase() ? MAIUSCULA : 0;
}

// Linhas da conta, reaproveitadas entre as chamadas (uma busca passa por dezenas de milhares de caminhos).
let melhorAnterior = new Float64Array(256);
let terminandoAnterior = new Float64Array(256);
let melhorAtual = new Float64Array(256);
let terminandoAtual = new Float64Array(256);

/**
 * A melhor nota de `consulta` dentro de `chave` a partir de `de`. Programação dinâmica em duas linhas: `terminando[j]` é a
 * melhor nota casando a letra atual exatamente em `j`; `melhor[j]` é a melhor nota usando o texto até `j`.
 */
function nota(consulta: string, chave: string, original: string, de: number): number {
  const m = chave.length - de;
  if (melhorAtual.length < m) {
    melhorAnterior = new Float64Array(m * 2);
    terminandoAnterior = new Float64Array(m * 2);
    melhorAtual = new Float64Array(m * 2);
    terminandoAtual = new Float64Array(m * 2);
  }
  for (let i = 0; i < consulta.length; i++) {
    const letra = consulta[i]!;
    const salto = i === consulta.length - 1 ? SALTO_NO_FIM : SALTO_NO_MEIO;
    let corrente = -Infinity;
    for (let j = 0; j < m; j++) {
      let aqui = -Infinity;
      if (chave[de + j] === letra) {
        if (i === 0) aqui = j * SALTO_NO_COMECO + valorDaPosicao(original, de + j, de);
        else if (j > 0) aqui = Math.max(melhorAnterior[j - 1]! + valorDaPosicao(original, de + j, de), terminandoAnterior[j - 1]! + SEGUIDA);
      }
      terminandoAtual[j] = aqui;
      corrente = Math.max(aqui, corrente + salto);
      melhorAtual[j] = corrente;
    }
    [melhorAnterior, melhorAtual] = [melhorAtual, melhorAnterior];
    [terminandoAnterior, terminandoAtual] = [terminandoAtual, terminandoAnterior];
  }
  return melhorAnterior[m - 1]!;
}

/** A nota do caminho para o texto já preparado (`prepararConsulta`), ou `null` se não casa. Maior é melhor. */
export function pontuar(consulta: string, candidato: Candidato): number | null {
  const { chave, caminho, nome } = candidato;
  if (consulta === '' || consulta.length > chave.length || !contem(consulta, chave, 0)) return null;
  if (chave.length > LIMITE_DA_CONTA) return chave.length * SALTO_NO_MEIO;
  // Dobrar uma letra rara pode mudar o comprimento do texto: aí as posições do original não valem, e a chave serve de original.
  const original = caminho.length === chave.length ? caminho : chave;
  if (!consulta.includes(BARRA) && contem(consulta, chave, nome)) return TUDO_NO_NOME + nota(consulta, chave, original, nome);
  return nota(consulta, chave, original, 0);
}

/**
 * Os `limite` melhores caminhos para o texto digitado, do melhor para o pior, e quantos casam ao todo. No empate de nota
 * vem antes o caminho mais curto e, entre iguais, a ordem alfabética (o resultado não depende da ordem da lista).
 */
export function melhores(consultaDigitada: string, candidatos: readonly Candidato[], limite: number): { total: number; resultados: string[] } {
  const consulta = prepararConsulta(consultaDigitada);
  if (consulta === '') return { total: 0, resultados: [] };
  const casados: { indice: number; nota: number }[] = [];
  for (let indice = 0; indice < candidatos.length; indice++) {
    const valor = pontuar(consulta, candidatos[indice]!);
    if (valor !== null) casados.push({ indice, nota: valor });
  }
  casados.sort((a, b) => {
    if (a.nota !== b.nota) return b.nota - a.nota;
    const ca = candidatos[a.indice]!.caminho;
    const cb = candidatos[b.indice]!.caminho;
    if (ca.length !== cb.length) return ca.length - cb.length;
    return ca < cb ? -1 : ca > cb ? 1 : 0;
  });
  return { total: casados.length, resultados: casados.slice(0, Math.max(0, limite)).map((c) => candidatos[c.indice]!.caminho) };
}
