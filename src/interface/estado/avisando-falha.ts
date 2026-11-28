// A chamada ao principal que pode falhar sem aviso dele (a gravação que falhou, CA-17.31): o aviso de erro na interface, com
// o motivo. `NAO_ENCONTRADO` é corrida com outro fechamento (o alvo já saiu da tela): sem aviso.
import { motivoDe, type Resultado } from '../../compartilhado/erros';

/** `true` quando o principal respondeu `ok`; recusa (fora `NAO_ENCONTRADO`) e canal que rejeita viram aviso e `false`. */
export function avisandoFalha(avisarErro: (texto: string) => void, chamada: () => Promise<Resultado<unknown>>, texto: (motivo: string) => string): Promise<boolean> {
  let promessa: Promise<Resultado<unknown>>;
  try {
    promessa = chamada();
  } catch {
    promessa = Promise.reject(new Error('canal'));
  }
  return promessa.then(
    (resposta) => {
      if (!resposta.ok && resposta.erro.codigo !== 'NAO_ENCONTRADO') avisarErro(texto(motivoDe(resposta.erro.codigo === 'CONFLITO_DISCO' ? 'INESPERADO' : resposta.erro.codigo)));
      return resposta.ok;
    },
    () => {
      avisarErro(texto(motivoDe('INESPERADO')));
      return false;
    },
  );
}
