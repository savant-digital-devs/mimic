// O campo "Nome de exibição" das configurações do projeto (plano 03, tarefa 13; R-07.3, D-109). Puro: sem DOM, para ser
// testado sem janela. A regra do nome é a do compartilhado (`limparNome`, `validarNome`, 40 grafemas); aqui fica só o que o
// campo faz com ela: o que entra a cada digitação ou colagem, o contador e o que sair do campo ou Enter decide.
import { contarVisiveis, LIMITE_DO_NOME, limparNome, validarNome } from '../../compartilhado/projetos/regras';
import { contadorDoNome, NOME_OBRIGATORIO } from '../../compartilhado/textos';

const segmentador = new Intl.Segmenter('pt-BR', { granularity: 'grapheme' });
const grafemas = (texto: string): string[] => Array.from(segmentador.segment(texto), (s) => s.segment);

export interface EntradaAjustada {
  valor: string;
  /** Onde o cursor fica no valor ajustado (unidades de código, como `selectionStart`): logo depois do que entrou. */
  cursor: number;
}

/**
 * O valor do campo depois de uma digitação ou colagem. `bruto` é o que o navegador pôs no campo; `anterior`, o valor que o
 * campo tinha (já ajustado). Aplica `limparNome` (NFC, sem controle nem marca de direção) e, se o total passar de 40
 * grafemas, corta só o trecho que entrou agora: o 41º digitado não entra e a colagem maior entra até completar 40 (D-109).
 * O trecho novo é o que sobra entre o começo e o fim em comum com o anterior.
 */
export function ajustarEntrada(anterior: string, bruto: string): EntradaAjustada {
  const novo = grafemas(limparNome(bruto));
  const antes = grafemas(anterior);
  let comeco = 0;
  while (comeco < antes.length && comeco < novo.length && antes[comeco] === novo[comeco]) comeco++;
  let fim = 0;
  while (fim < antes.length - comeco && fim < novo.length - comeco && antes[antes.length - 1 - fim] === novo[novo.length - 1 - fim]) fim++;
  const inserido = novo.slice(comeco, novo.length - fim);
  const cabe = Math.max(0, LIMITE_DO_NOME - comeco - fim);
  const entra = inserido.slice(0, cabe);
  const prefixo = novo.slice(0, comeco).join('');
  return { valor: prefixo + entra.join('') + novo.slice(novo.length - fim).join(''), cursor: prefixo.length + entra.join('').length };
}

/**
 * O texto a inserir no lugar do que vai entrar (digitado, colado, arrastado ou vindo do IME), ou `null` para deixar o navegador
 * inserir. O campo de uma linha do Chromium troca a quebra de linha por espaço antes do `input`, e aí `ajustarEntrada` já não
 * separa a quebra (controle, sai) de um espaço digitado (fica). Por isso, só quando há quebra, a inserção é refeita limpa.
 */
export function textoNoLugarDaQuebra(entrando: string | null): string | null {
  if (!entrando || !/[\r\n]/.test(entrando)) return null;
  return limparNome(entrando);
}

/** O contador ao lado do campo: caracteres visíveis (grafemas) do que está digitado, sobre 40. */
export function contadorDoCampo(valor: string): string {
  return contadorDoNome(contarVisiveis(valor), LIMITE_DO_NOME);
}

export type ConfirmacaoDoNome =
  | { tipo: 'renomear'; nome: string }
  /** Igual ao atual depois de aparar: nada a gravar; o campo passa a mostrar o nome aparado. */
  | { tipo: 'igual'; nome: string }
  | { tipo: 'erro'; erro: 'vazio' | 'longo' };

/** Sair do campo ou Enter (R-07.3): o nome só vale depois de `validarNome`; com erro, o nome anterior continua em uso. */
export function confirmarNome(digitado: string, atual: string): ConfirmacaoDoNome {
  const validado = validarNome(digitado);
  if (!validado.ok) return { tipo: 'erro', erro: validado.erro };
  return validado.nome === atual ? { tipo: 'igual', nome: validado.nome } : { tipo: 'renomear', nome: validado.nome };
}

/**
 * O texto do erro, ou `null`. "longo" não tem texto na spec e não acontece pelo campo (`ajustarEntrada` nunca deixa passar de
 * 40): sem texto, o nome só não é gravado.
 */
export function mensagemDoErro(erro: 'vazio' | 'longo'): string | null {
  return erro === 'vazio' ? NOME_OBRIGATORIO : null;
}
