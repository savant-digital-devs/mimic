import { useEffect, useLayoutEffect, useRef, useSyncExternalStore, type KeyboardEvent } from 'react';
import { tempoRelativo } from '../../compartilhado/contexto/tempo';
import { ABA_PR, ABA_TASK, abaDaPr, ABRIR_NO_CLICKUP, ABRIR_NO_GITHUB, ATALHO_DO_PAINEL, ATUALIZAR, atualizadoHa, FECHAR_PAINEL, REGIAO_PAINEL_DE_CONTEXTO, TASK_E_PR } from '../../compartilhado/textos';
import { Tooltip } from '../comum/Tooltip';
import { useDepoisDe } from '../comum/usar-depois-de';
import type { ProjetoNaBarra } from '../estado/contrato';
import { useLoja } from '../estado/usar-loja';
import { AbaPr } from './AbaPr';
import { AbaTask } from './AbaTask';
import type { AbaDoPainel } from './estado-do-contexto';
import { estadoDoContexto } from './fonte-do-contexto';
import { fecharPainel } from './painel';
import { Esqueleto, useAgora, useMemoriaDoPainel } from './pecas';
import './contexto.css';

interface Propriedades {
  projeto: ProjetoNaBarra;
  /** Sem espaço ao lado da área principal, o painel fica por cima dela, à direita (R-06.5). */
  sobreposto: boolean;
}

const ABAS: readonly AbaDoPainel[] = ['task', 'pr'];

/**
 * O painel de contexto (R-16.2 a R-16.4, R-16.12; `.ctx` do mockup): à direita, com as abas "Task" e "PR #n" à esquerda e
 * "Atualizar" e fechar à direita; numa segunda linha fixa, "atualizado há X" e "Abrir no ClickUp" ou "Abrir no GitHub"; o
 * corpo rola na vertical. Funciona nas três visões e nunca tira o foco de onde ele está ao atualizar (R-16.10): o conteúdo
 * novo chega por evento e só redesenha — a rolagem, as seções abertas e o foco ficam como estavam (R-16.5). O conteúdo de
 * terceiros entra como texto, dentro das áreas marcadas com autor e origem (R-16.8).
 */
export function PainelDeContexto({ projeto, sobreposto }: Propriedades) {
  const loja = useLoja();
  const armazem = estadoDoContexto();
  const contexto = useSyncExternalStore(armazem.assinar, () => armazem.retrato(projeto.id));
  const memoria = useMemoriaDoPainel(projeto.id);
  const aba = memoria.aba;
  const corpo = useRef<HTMLDivElement>(null);
  const abas = useRef(new Map<AbaDoPainel, HTMLButtonElement>());

  useEffect(() => armazem.pedir(projeto.id), [armazem, projeto.id]);
  // Projeto que já abre com o painel aberto (gravado assim) e troca de projeto com ele aberto: pede o que falta (R-16.5).
  useEffect(() => {
    void armazem.porta.atualizar({ projetoId: projeto.id, forcar: false }).catch(() => undefined);
  }, [armazem, projeto.id]);

  // Ao trocar de aba ou de projeto, o corpo volta à rolagem em que aquela aba estava.
  useLayoutEffect(() => {
    if (corpo.current) corpo.current.scrollTop = armazem.memoria(projeto.id).rolagem[aba];
  }, [armazem, projeto.id, aba]);

  const parte = contexto === null ? null : aba === 'task' ? contexto.task : contexto.pr;
  const esperando = contexto !== null && contexto.task.esperarAte !== null;
  const agora = useAgora(esperando);
  const contando = contexto !== null && contexto.task.esperarAte !== null && contexto.task.esperarAte > agora;
  const carregando = contexto !== null && (contexto.task.carregando || contexto.pr.carregando);
  const girando = useDepoisDe(carregando, 200);

  const atualizar = (): void => {
    if (carregando || contando) return;
    void armazem.porta.atualizar({ projetoId: projeto.id, forcar: true }).catch(() => undefined);
  };

  const aoTeclarNasAbas = (evento: KeyboardEvent<HTMLDivElement>) => {
    if (evento.ctrlKey || evento.altKey || evento.metaKey || evento.shiftKey) return;
    const sentido = evento.key === 'ArrowRight' ? 1 : evento.key === 'ArrowLeft' ? -1 : 0;
    if (sentido === 0) return;
    evento.preventDefault();
    const proxima = ABAS[(ABAS.indexOf(aba) + sentido + ABAS.length) % ABAS.length]!;
    armazem.mudarAba(projeto.id, proxima);
    abas.current.get(proxima)?.focus();
  };

  const temDestino = contexto !== null && (aba === 'task' ? contexto.task.id !== null : contexto.pr.numero !== null);
  const abrirFora = (): void => {
    void armazem.porta.abrirFora({ projetoId: projeto.id, destino: aba === 'task' ? 'clickup' : 'github' }).catch(() => undefined);
  };

  const rotuloDaAba = (qual: AbaDoPainel): string => (qual === 'task' ? ABA_TASK : contexto?.pr.numero != null ? abaDaPr(contexto.pr.numero) : ABA_PR);

  return (
    <aside className={sobreposto ? 'painel painel--sobreposto' : 'painel'} aria-label={REGIAO_PAINEL_DE_CONTEXTO} data-regiao="painel-de-contexto" data-aba={aba}>
      <div className="painel__topo">
        <div className="painel__abas" role="tablist" aria-label={TASK_E_PR} onKeyDown={aoTeclarNasAbas}>
          {ABAS.map((qual) => (
            <button
              key={qual}
              ref={(botao) => {
                if (botao) abas.current.set(qual, botao);
                else abas.current.delete(qual);
              }}
              type="button"
              role="tab"
              className="painel__aba"
              id={`aba-do-painel-${qual}`}
              aria-selected={aba === qual}
              aria-controls="corpo-do-painel"
              tabIndex={aba === qual ? 0 : -1}
              // A aba ativa é onde o foco entra no painel (R-16.13).
              data-foco={aba === qual ? 'aba-do-painel' : undefined}
              data-foco-inicial={aba === qual || undefined}
              data-sem-conteudo={(qual === 'pr' && contexto?.pr.numero == null) || undefined}
              onClick={() => armazem.mudarAba(projeto.id, qual)}
            >
              {rotuloDaAba(qual)}
            </button>
          ))}
        </div>
        <div className="painel__botoes">
          {/* Bloqueado enquanto corre (R-06.10) e desabilitado durante a contagem do limite de pedidos (R-16.5). */}
          <button type="button" className="botao" data-acao="atualizar-painel" disabled={contando} aria-disabled={carregando} onClick={atualizar}>
            {girando && <span className="indicador" aria-hidden="true" />}
            {ATUALIZAR}
          </button>
          <Tooltip texto={FECHAR_PAINEL} atalho={ATALHO_DO_PAINEL} lado="abaixo-fim">
            <button type="button" className="painel__fechar" data-acao="fechar-painel" aria-label={FECHAR_PAINEL} onClick={() => fecharPainel(loja, projeto.id)}>
              ×
            </button>
          </Tooltip>
        </div>
      </div>
      <div className="painel__segunda-linha">
        <span className="painel__atualizado" data-parte="atualizado">
          {parte?.atualizadoEm != null ? atualizadoHa(tempoRelativo(parte.atualizadoEm, agora)) : ''}
        </span>
        {temDestino && (
          // O endereço é montado pelo principal (R-16.8): daqui só sai "abra a task deste projeto" ou "a PR deste projeto".
          <button type="button" className="painel__abrir-fora" data-acao="abrir-fora" onClick={abrirFora}>
            {aba === 'task' ? ABRIR_NO_CLICKUP : ABRIR_NO_GITHUB}
          </button>
        )}
      </div>
      <div
        ref={corpo}
        id="corpo-do-painel"
        className="painel__corpo"
        role="tabpanel"
        aria-labelledby={`aba-do-painel-${aba}`}
        tabIndex={0}
        data-foco="corpo-do-painel"
        onScroll={(evento) => armazem.guardarRolagem(projeto.id, aba, evento.currentTarget.scrollTop)}
      >
        {contexto === null ? (
          <Esqueleto ativo />
        ) : aba === 'task' ? (
          <AbaTask projetoId={projeto.id} contexto={contexto} agora={agora} aoAtualizar={atualizar} />
        ) : (
          <AbaPr projeto={projeto} contexto={contexto} agora={agora} aoAtualizar={atualizar} />
        )}
      </div>
    </aside>
  );
}
