import { falha, ok, type Resultado } from '../../compartilhado/erros';

const RESERVADOS = /^(con|prn|aux|nul|conin\$|conout\$|com[1-9¹²³]|lpt[1-9¹²³])$/i;
// eslint-disable-next-line no-control-regex
const INVALIDOS = /[\u0000-\u001f<>"|?*:]/;

/**
 * Valida um caminho relativo vindo da interface, só pelo texto (nunca toca o disco). Recusa o que sai da pasta
 * (`..`), caminho absoluto, de unidade, de rede (`\\servidor`, `\\?\`, `\\.\`), fluxo alternativo (`:`), nomes
 * reservados do Windows (com ou sem extensão), nome terminado em ponto ou espaço e caracteres de controle.
 * Devolve o caminho normalizado, com `\` e sem segmentos vazios ou `.`. Texto vazio é a própria raiz.
 */
export function validarRelativo(relativo: string): Resultado<string> {
  const invalido = (motivo: string) => falha<string>('ENTRADA_INVALIDA', `Caminho inválido: ${motivo}.`);
  if (typeof relativo !== 'string') return invalido('não é texto');
  if (/^[\\/]/.test(relativo)) return invalido('começa com barra (absoluto ou de rede)');
  const segmentos: string[] = [];
  for (const segmento of relativo.split(/[\\/]/)) {
    if (segmento === '' || segmento === '.') continue;
    if (segmento === '..') return invalido('sai da pasta do projeto');
    if (INVALIDOS.test(segmento)) return invalido('contém caractere proibido, controle ou fluxo alternativo');
    if (/[. ]$/.test(segmento)) return invalido('nome termina em ponto ou espaço');
    if (RESERVADOS.test((segmento.split('.')[0] ?? '').replace(/ +$/, ''))) return invalido('nome reservado do Windows');
    segmentos.push(segmento);
  }
  return ok(segmentos.join('\\'));
}
