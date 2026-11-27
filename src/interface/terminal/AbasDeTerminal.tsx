import { useState, type KeyboardEvent, type MouseEvent } from 'react';
import { nomeCompletoDaAba, nomeDaAba } from '../../compartilhado/terminais/aba';
import { ABA_EM_EXECUCAO, ABA_ENCERRADA, ABA_INICIANDO, ABA_RODAVA_AO_FECHAR, ABA_SESSAO_A_RETOMAR, ABAS_DE_TERMINAIS, ATALHO_FECHAR_TERMINAL, ATALHO_NOVO_TERMINAL, NOVO_TERMINAL } from '../../compartilhado/textos';
import { DicaDeAba } from '../comum/DicaDeAba';
import { Tooltip } from '../comum/Tooltip';
import { useDepoisDe } from '../comum/usar-depois-de';
import type { AbaNaTela } from './estado-dos-terminais';

interface Propriedades {
  abas: readonly AbaNaTela[];
  ativaId: string | null;
  /** `levarFoco`: clique, Enter e Espaço levam o foco ao terminal; as setas escolhem a aba e ficam na barra. */
  aoAtivar(terminalId: string, levarFoco: boolean): void;
  /** Botão de fechar, clique do meio e Delete (R-05.10): quem recebe decide se pergunta antes. */
  aoFechar(aba: AbaNaTela): void;
  aoNovo(): void;
}

/** O id do botão da aba, que o painel do terminal cita em `aria-labelledby`. */
export const idDaAba = (terminalId: string): string => `aba-do-terminal-${terminalId}`;

/**
 * A barra de abas de terminal do projeto (R-05.1, R-05.9; `.tabs` e `.tab` do mockup; estados de tokens.md, "aba"): uma aba
 * por terminal, com o nome ("pwsh N" ou o título do programa, texto puro cortado), o triângulo de em execução, a exclamação
 * do terminal que encerrou ou falhou, o botão de fechar e, no fim, o "+". É uma região própria (F6), antes do terminal.
 * Lista de abas com foco móvel: só a ativa entra na tabulação; setas, Home e End escolhem; Delete fecha. Com o mouse ou o
 * foco numa aba, a dica mostra o nome completo (a aba o corta em 32 caracteres) e o atalho de fechar (R-06.6, R-06.12).
 */
export function AbasDeTerminal({ abas, ativaId, aoAtivar, aoFechar, aoNovo }: Propriedades) {
  const [dica, setDica] = useState<{ abaId: string; alvo: HTMLElement } | null>(null);
  // A aba da dica pode ter saído da lista (fechada com o mouse em cima): sem ela, não há dica.
  const abaDaDica = dica ? abas.find((a) => a.id === dica.abaId) : undefined;
  const aoTeclar = (evento: KeyboardEvent<HTMLDivElement>) => {
    if (evento.ctrlKey || evento.altKey || evento.metaKey || evento.shiftKey) return;
    const alvo = evento.target instanceof HTMLElement ? evento.target : null;
    const atual = abas.findIndex((a) => a.id === alvo?.dataset['abaId']);
    if (atual < 0) return;
    const ir = (indice: number) => {
      const destino = abas[(indice + abas.length) % abas.length];
      if (!destino) return;
      aoAtivar(destino.id, false);
      evento.currentTarget.querySelector<HTMLElement>(`[data-aba-id="${CSS.escape(destino.id)}"]`)?.focus();
    };
    switch (evento.key) {
      case 'ArrowRight':
        ir(atual + 1);
        break;
      case 'ArrowLeft':
        ir(atual - 1);
        break;
      case 'Home':
        ir(0);
        break;
      case 'End':
        ir(abas.length - 1);
        break;
      case 'Delete':
        aoFechar(abas[atual]!);
        break;
      default:
        return;
    }
    evento.preventDefault();
  };

  return (
    <div className="abas-de-terminal" data-regiao="abas-do-terminal">
      <div className="abas-de-terminal__lista" role="tablist" aria-label={ABAS_DE_TERMINAIS} onKeyDown={aoTeclar} onScroll={() => setDica(null)}>
        {abas.map((aba) => (
          <Aba
            key={aba.id}
            aba={aba}
            ativa={aba.id === ativaId}
            aoAtivar={() => aoAtivar(aba.id, true)}
            aoFechar={() => aoFechar(aba)}
            aoApontar={(alvo) => setDica(alvo ? { abaId: aba.id, alvo } : null)}
          />
        ))}
      </div>
      <Tooltip texto={NOVO_TERMINAL} atalho={ATALHO_NOVO_TERMINAL} lado="abaixo-fim">
        <button type="button" className="abas-de-terminal__novo" aria-label={NOVO_TERMINAL} data-foco="novo-terminal" onClick={aoNovo}>
          +
        </button>
      </Tooltip>
      {dica && abaDaDica && (
        <DicaDeAba key={abaDaDica.id} alvo={dica.alvo} atalho={ATALHO_FECHAR_TERMINAL} aoFechar={() => setDica(null)}>
          <span className="dica-de-aba__texto">{nomeCompletoDaAba(abaDaDica, abaDaDica.titulo)}</span>
        </DicaDeAba>
      )}
    </div>
  );
}

interface PropriedadesDaAba {
  aba: AbaNaTela;
  ativa: boolean;
  aoAtivar(): void;
  aoFechar(): void;
  /** O mouse ou o foco entrou (o elemento) ou saiu (`null`) da aba: a dica com o nome completo e o atalho de fechar. */
  aoApontar(alvo: HTMLElement | null): void;
}

function Aba({ aba, ativa, aoAtivar, aoFechar, aoApontar }: PropriedadesDaAba) {
  const iniciando = useDepoisDe(aba.estado === 'iniciando', 200);
  const nome = nomeDaAba(aba, aba.titulo);
  const parou = aba.estado === 'encerrado' || aba.estado === 'falha-ao-iniciar';
  // O que está dentro de uma aba é apresentação para o leitor de tela: as marcas entram no nome falado, em texto (R-06.2).
  const falado = [
    nomeCompletoDaAba(aba, aba.titulo),
    aba.emExecucao ? ABA_EM_EXECUCAO : null,
    parou ? ABA_ENCERRADA : null,
    iniciando ? ABA_INICIANDO : null,
    aba.faixa === 'rodava' ? ABA_RODAVA_AO_FECHAR : null,
    aba.faixa === 'sessao-a-retomar' ? ABA_SESSAO_A_RETOMAR : null,
  ]
    .filter(Boolean)
    .join(', ');

  // Clique do meio fecha (R-05.10); o `mousedown` do meio é impedido para a rolagem automática do navegador não abrir.
  const aoBotaoDoMeio = (evento: MouseEvent) => {
    if (evento.button !== 1) return;
    evento.preventDefault();
    if (evento.type === 'auxclick') aoFechar();
  };

  return (
    <div className={ativa ? 'aba-de-terminal aba-de-terminal--ativa' : 'aba-de-terminal'}
      role="presentation"
      data-estado={aba.estado}
      onMouseDown={aoBotaoDoMeio}
      onAuxClick={aoBotaoDoMeio}
      onMouseEnter={(evento) => aoApontar(evento.currentTarget)}
      onMouseLeave={() => aoApontar(null)}
    >
      <button
        type="button"
        role="tab"
        id={idDaAba(aba.id)}
        className="aba-de-terminal__nome"
        aria-selected={ativa}
        aria-label={falado}
        aria-busy={iniciando || undefined}
        tabIndex={ativa ? 0 : -1}
        data-aba-id={aba.id}
        data-foco={`aba:${aba.id}`}
        onClick={aoAtivar}
        onFocus={(evento) => aoApontar(evento.currentTarget.parentElement)}
        onBlur={() => aoApontar(null)}
      >
        {iniciando && <span className="indicador" aria-hidden="true" />}
        {aba.emExecucao && <span className="aba-de-terminal__execucao" aria-hidden="true" />}
        {parou && (
          <span className="aba-de-terminal__alerta" aria-hidden="true">
            !
          </span>
        )}
        <span className="aba-de-terminal__texto">{nome}</span>
      </button>
      {/*
        Fora da árvore de acessibilidade e da tabulação: uma lista de abas só tem abas. Pelo teclado, fechar é Delete na aba ou
        Ctrl+Shift+W no terminal (R-06.7); o atalho vai na dica da aba.
      */}
      <button type="button" className="aba-de-terminal__fechar" aria-hidden="true" tabIndex={-1} data-fechar={aba.id} onClick={aoFechar}>
        ×
      </button>
    </div>
  );
}
