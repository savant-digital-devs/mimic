// Registro de atalhos por contexto (decisão D-121). Cada atalho diz a tecla pela posição física (`KeyboardEvent.code`,
// R-06.7: Ctrl+' é a tecla à esquerda do 1 em qualquer layout), os modificadores e o contexto: `global` ou uma região.
// O atalho da região atual vem antes do global de mesma tecla. Com Alt ou AltGr pressionado nada dispara (no Windows
// AltGr chega como Ctrl+Alt, e AltGr+1 tem de produzir o caractere, CA-06.5). Tecla que outro componente já tratou
// (`defaultPrevented`, como o xterm faz com o que manda ao programa) também não dispara.
import type { Regiao } from '../estado/regiao';

export type ContextoDeAtalho = 'global' | Regiao;

export interface DefinicaoDeAtalho {
  /** `KeyboardEvent.code`: `KeyO`, `Digit1`, `F6`, `Quote`… */
  codigo: string;
  ctrl?: boolean;
  shift?: boolean;
  contexto: ContextoDeAtalho;
  acao: () => void;
}

/** O que `tratarTecla` lê do evento (um `KeyboardEvent` serve). */
export type EventoDeTecla = Pick<KeyboardEvent, 'code' | 'key' | 'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey' | 'defaultPrevented' | 'getModifierState'>;

export interface RegistroDeAtalhos {
  /** Registra e devolve a função que desfaz o registro. */
  registrarAtalho(definicao: DefinicaoDeAtalho): () => void;
  /** Executa o atalho da tecla, se houver; devolve verdadeiro quando executou (quem chama impede o padrão). */
  tratarTecla(evento: EventoDeTecla, regiaoAtual: Regiao | null): boolean;
}

function bate(definicao: DefinicaoDeAtalho, evento: EventoDeTecla): boolean {
  return definicao.codigo === evento.code && Boolean(definicao.ctrl) === evento.ctrlKey && Boolean(definicao.shift) === evento.shiftKey;
}

export function criarRegistroDeAtalhos(): RegistroDeAtalhos {
  const atalhos = new Set<DefinicaoDeAtalho>();
  return {
    registrarAtalho(definicao) {
      // Cópia: o mesmo objeto registrado duas vezes conta como dois registros independentes.
      const registrado = { ...definicao };
      atalhos.add(registrado);
      return () => atalhos.delete(registrado);
    },
    tratarTecla(evento, regiaoAtual) {
      if (evento.defaultPrevented || evento.altKey || evento.metaKey || evento.getModifierState('AltGraph')) return false;
      const candidatos = [...atalhos].filter((a) => bate(a, evento));
      const escolhido = candidatos.find((a) => a.contexto !== 'global' && a.contexto === regiaoAtual) ?? candidatos.find((a) => a.contexto === 'global');
      if (!escolhido) return false;
      escolhido.acao();
      return true;
    },
  };
}

/** O registro da janela: a casca escuta o teclado e chama `tratarTecla`; cada componente registra os seus. */
const daJanela = criarRegistroDeAtalhos();
export const registrarAtalho = daJanela.registrarAtalho;
export const tratarTecla = daJanela.tratarTecla;
