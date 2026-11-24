import { useId, useSyncExternalStore, type KeyboardEvent } from 'react';
import './notificacao.css';

export type MatizDoAvatar = 'kaiser' | 'ceu' | 'lilas' | 'menta' | 'ambar' | 'rosa';

export interface RespostaDeRevisao {
  id: number;
  autor: string;
  monograma: string;
  matiz: MatizDoAvatar;
  quantidade: number;
  pr: number;
  trecho: string;
}

export type DadosDaResposta = Omit<RespostaDeRevisao, 'id'>;

export const RESPOSTA_DE_EXEMPLO: DadosDaResposta = {
  autor: 'Rollo',
  monograma: 'R',
  matiz: 'ceu',
  quantidade: 3,
  pr: 482,
  trecho: 'Faz sentido extrair isso para um serviço, só deixe o tempo limite configurável, senão o teste de carga volta a falhar.',
};

export function descreverResposta({ autor, quantidade, pr }: Pick<RespostaDeRevisao, 'autor' | 'quantidade' | 'pr'>): string {
  return `${autor} respondeu ${quantidade} ${quantidade === 1 ? 'comentário' : 'comentários'} da sua revisão na PR ${pr}`;
}

export function tocarAviso(): void {
  try {
    const contexto = new AudioContext();
    const inicio = contexto.currentTime;
    const oscilador = contexto.createOscillator();
    const ganho = contexto.createGain();
    oscilador.type = 'sine';
    oscilador.frequency.setValueAtTime(880, inicio);
    oscilador.frequency.setValueAtTime(1175, inicio + 0.09);
    ganho.gain.setValueAtTime(0.0001, inicio);
    ganho.gain.exponentialRampToValueAtTime(0.12, inicio + 0.02);
    ganho.gain.exponentialRampToValueAtTime(0.0001, inicio + 0.28);
    oscilador.connect(ganho);
    ganho.connect(contexto.destination);
    oscilador.onended = () => {
      contexto.close().catch(() => undefined);
    };
    oscilador.start(inicio);
    oscilador.stop(inicio + 0.3);
  } catch {
    return;
  }
}

function criarNotificacoesDeRevisao() {
  let atual: RespostaDeRevisao | null = null;
  let proximoId = 1;
  const ouvintes = new Set<() => void>();
  const avisar = () => ouvintes.forEach((ouvinte) => ouvinte());
  return {
    obter: (): RespostaDeRevisao | null => atual,
    assinar: (ouvinte: () => void) => {
      ouvintes.add(ouvinte);
      return () => ouvintes.delete(ouvinte);
    },
    mostrar: (dados: DadosDaResposta = RESPOSTA_DE_EXEMPLO, opcoes: { comSom?: boolean } = {}) => {
      atual = { ...dados, id: proximoId++ };
      avisar();
      if (opcoes.comSom ?? true) tocarAviso();
    },
    fechar: () => {
      if (atual === null) return;
      atual = null;
      avisar();
    },
  };
}

export const notificacoesDeRevisao = criarNotificacoesDeRevisao();

interface PropriedadesDaNotificacao {
  aoVer: () => void;
  aoAutomatizar: () => void;
  aoFechar: () => void;
}

export function NotificacaoDeRevisao({ aoVer, aoAutomatizar, aoFechar }: PropriedadesDaNotificacao) {
  const resposta = useSyncExternalStore(notificacoesDeRevisao.assinar, notificacoesDeRevisao.obter, notificacoesDeRevisao.obter);
  const idDoTitulo = useId();

  const aoTeclar = (evento: KeyboardEvent<HTMLDivElement>) => {
    if (evento.key === 'Escape') aoFechar();
  };

  return (
    <div className="notificacao-regiao" role="status" aria-live="polite" aria-atomic="true">
      {resposta && (
        <div key={resposta.id} className="notificacao" onKeyDown={aoTeclar}>
          <span className="notificacao__avatar" data-matiz={resposta.matiz} aria-hidden="true">
            {resposta.monograma}
          </span>
          <div className="notificacao__corpo">
            <p id={idDoTitulo} className="notificacao__titulo">
              {descreverResposta(resposta)}
            </p>
            <blockquote className="notificacao__trecho">{resposta.trecho}</blockquote>
            <p className="notificacao__pergunta">Quer ver as respostas ou seguir com tudo automatizado?</p>
            <div className="notificacao__acoes">
              <button type="button" className="botao botao--primario" onClick={aoVer}>
                Ver respostas
              </button>
              <button type="button" className="botao" onClick={aoAutomatizar}>
                Seguir automático
              </button>
            </div>
          </div>
          <button type="button" className="notificacao__fechar" aria-label="Fechar notificação" onClick={aoFechar}>
            ×
          </button>
        </div>
      )}
    </div>
  );
}
