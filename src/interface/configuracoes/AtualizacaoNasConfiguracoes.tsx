// D-288: a seção "Atualização" das Configurações: a versão instalada, a situação e a atualização manual (procurar, baixar
// e instalar, reiniciar), sobre os mesmos canais da barra de status (D-278).
import { useEffect, useState } from 'react';
import type { EstadoDaAtualizacao } from '../../compartilhado/canais-atualizacao';
import { ATUALIZACAO } from '../../compartilhado/textos';
import { intervaloDaConsulta } from '../casca/AtualizacaoNaBarra';
import { descreverAtualizacao, type AcaoDaAtualizacao } from './atualizacao-nas-configuracoes';

type Resposta<T> = { ok: true; valor: T } | { ok: false; erro: { codigo: string; mensagem: string } };

const lerEstado = () => window.mimic.atualizacao.estado({}) as Promise<Resposta<EstadoDaAtualizacao>>;
const agir = (acao: AcaoDaAtualizacao) => window.mimic.atualizacao.agir({ acao }) as Promise<Resposta<null>>;

export function AtualizacaoNasConfiguracoes({ versaoDoPacote }: { versaoDoPacote: string | null }) {
  const [estado, setEstado] = useState<EstadoDaAtualizacao | null>(null);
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

  const fazer = (acao: AcaoDaAtualizacao) =>
    void agir(acao)
      .then(() => lerEstado())
      .then((resposta) => resposta.ok && setEstado(resposta.valor))
      .catch(() => undefined);

  const d = descreverAtualizacao(estado, versaoDoPacote);
  return (
    // F-18: o aviso de versão nova leva o foco a esta linha (focável só por programa, fora da tabulação).
    <div className="config-mimic__linha" data-parte="atualizacao" data-foco="atualizacao" role="group" aria-label={ATUALIZACAO} tabIndex={-1}>
      <span className="config-mimic__rotulo">Versão instalada</span>
      <span className="config-mimic__texto">
        <span className="config-mimic__nome" data-parte="versao-instalada">
          {d.versao}
        </span>
        <span className="config-mimic__apoio" role="status" data-parte="situacao-da-atualizacao">
          {d.situacao}
        </span>
      </span>
      <span className="config-mimic__acoes">
        {d.principal && (
          <button type="button" className="botao" data-acao={`atualizacao-${d.principal.acao}`} onClick={() => fazer(d.principal!.acao)}>
            {d.principal.rotulo}
          </button>
        )}
        <button type="button" className="botao" data-acao="atualizacao-verificar" disabled={!d.podeProcurar} onClick={() => fazer('verificar')}>
          Procurar atualização
        </button>
      </span>
    </div>
  );
}
