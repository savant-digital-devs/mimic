// D-278: a atualização automática na barra de status. Aparece só quando há o que dizer: versão nova (pergunta antes de
// baixar), baixando, instalando, pronta para reiniciar, falha ou `gh` sem login.
import { useEffect, useState } from 'react';
import type { EstadoDaAtualizacao } from '../../compartilhado/canais-atualizacao';
import './atualizacao.css';

type Resposta<T> = { ok: true; valor: T } | { ok: false; erro: { codigo: string; mensagem: string } };
type Acao = 'verificar' | 'baixar' | 'reiniciar';

const lerEstado = () => window.mimic.atualizacao.estado({}) as Promise<Resposta<EstadoDaAtualizacao>>;
const agir = (acao: Acao) => window.mimic.atualizacao.agir({ acao }) as Promise<Resposta<null>>;

export const formatarMegas = (bytes: number | null): string => (bytes === null ? '' : `${Math.max(1, Math.round(bytes / 1_048_576))} MB`);

/** De quanto em quanto tempo a barra pergunta o estado: rápido enquanto baixa ou instala. */
export const intervaloDaConsulta = (fase: EstadoDaAtualizacao['fase'] | undefined): number => (fase === 'baixando' || fase === 'instalando' || fase === 'verificando' ? 2_000 : 60_000);

export function AtualizacaoNaBarra() {
  const [estado, setEstado] = useState<EstadoDaAtualizacao | null>(null);
  const [perguntando, setPerguntando] = useState(false);
  const [dispensada, setDispensada] = useState<string | null>(null);
  const fase = estado?.fase;

  useEffect(() => {
    let vivo = true;
    const consultar = () =>
      void lerEstado()
        .then((resposta) => vivo && resposta.ok && setEstado(resposta.valor))
        .catch(() => undefined);
    consultar();
    const relogio = setInterval(consultar, intervaloDaConsulta(fase));
    return () => {
      vivo = false;
      clearInterval(relogio);
    };
  }, [fase]);

  const fazer = (acao: Acao) => {
    setPerguntando(false);
    void agir(acao).then(() => lerEstado().then((resposta) => resposta.ok && setEstado(resposta.valor)));
  };

  if (estado === null) return null;
  const nova = estado.nova ?? '';

  switch (estado.fase) {
    case 'disponivel':
      if (dispensada === nova) return null;
      return perguntando ? (
        <span className="atualizacao-na-barra" role="group" aria-label={`Atualizar o Mimic para a versão ${nova}`}>
          <button type="button" className="barra-de-status__item atualizacao-na-barra__principal" onClick={() => fazer('baixar')}>
            Baixar e instalar {nova} ({formatarMegas(estado.tamanho)})
          </button>
          <button
            type="button"
            className="barra-de-status__item"
            onClick={() => {
              setPerguntando(false);
              setDispensada(nova);
            }}
          >
            Agora não
          </button>
        </span>
      ) : (
        <button type="button" className="barra-de-status__item atualizacao-na-barra__aviso" data-item="atualizacao" title={estado.atual ? `Você está na ${estado.atual}` : undefined} onClick={() => setPerguntando(true)}>
          ↑ Versão {nova} disponível
        </button>
      );
    case 'baixando':
    case 'instalando':
      return (
        <span className="barra-de-status__item atualizacao-na-barra__progresso" data-item="atualizacao" role="status">
          {estado.fase === 'baixando' ? `Baixando a ${nova}…` : `Instalando a ${nova}…`}
        </span>
      );
    case 'pronta':
      return (
        <button type="button" className="barra-de-status__item atualizacao-na-barra__principal" data-item="atualizacao" title="Fecha o Mimic e abre a versão nova. Texto não salvo é perguntado antes, como ao fechar." onClick={() => fazer('reiniciar')}>
          Versão {nova} pronta · Reiniciar
        </button>
      );
    case 'falhou':
      return (
        <button type="button" className="barra-de-status__item atualizacao-na-barra__aviso" data-item="atualizacao" title={estado.mensagem ?? undefined} onClick={() => fazer(estado.nova ? 'baixar' : 'verificar')}>
          Atualização falhou · Tentar de novo
        </button>
      );
    case 'sem-acesso':
      return (
        <span className="barra-de-status__item" data-item="atualizacao" title="Nenhuma conta logada no gh enxerga o repositório do Mimic. Entre no gh com a conta que tem acesso (em Contas) para receber atualizações.">
          Atualizações: sem acesso
        </span>
      );
    case 'sem-login':
      return (
        <span className="barra-de-status__item" data-item="atualizacao" title="O Mimic baixa as versões novas pelo gh. Rode gh auth login num terminal para receber atualizações.">
          Atualizações: entre no gh
        </span>
      );
    default:
      return null;
  }
}
