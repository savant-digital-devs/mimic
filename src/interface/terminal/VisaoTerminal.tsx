import { useEffect, useRef, useState } from 'react';
import {
  codigoDeSaida,
  DISPENSAR,
  FAIXA_RODAVA,
  FAIXA_SESSAO_DO_CLAUDE,
  falhaAoIniciarShell,
  PROCESSO_ENCERRADO,
  REINICIAR,
  RETOMAR_SESSAO_DO_CLAUDE,
  TENTAR_DE_NOVO,
  TERMINAIS_ENCERRADOS_POR_FALHA,
} from '../../compartilhado/textos';
import { useDepoisDe } from '../comum/usar-depois-de';
import { tamanhoDaFonte } from '../estado/tamanho-da-fonte';
import type { AbaNaTela } from './estado-dos-terminais';
import { ganchoTeste } from './gancho-teste';
import { SessaoDeTerminal, type ServicosDaSessao } from './sessao-terminal';

interface Propriedades {
  aba: AbaNaTela;
  /** A cor do projeto dono do terminal, em hexadecimal dos tokens: é a do cursor (D-063). */
  cursor: string;
  /** Só o terminal visível renderiza por GPU e acompanha o tamanho da área (R-05.5, R-06.13). */
  visivel: boolean;
  servicos: ServicosDaSessao;
  /** Este terminal deve receber o foco agora (terminal novo, reiniciado, aba escolhida; R-06.9). */
  focar: boolean;
  aoFocar(): void;
  /** "Reiniciar" e "Tentar de novo": resolve quando o principal respondeu. */
  aoReiniciar(): Promise<void>;
  /** "Retomar sessão do Claude" (R-19.6): resolve quando o principal respondeu. */
  aoRetomar(): Promise<void>;
  /** "Dispensar" a faixa da aba (R-19.7). */
  aoDispensar(): void;
}

/**
 * O painel de um terminal: o xterm numa caixa que ocupa a área e, conforme o estado, a linha de encerrado com o código de
 * saída e "Reiniciar" (R-05.11), a da queda do processo de terminais ou a mensagem de falha ao iniciar com "Tentar de
 * novo" (F-05, "Erros"). A sessão vive enquanto a aba existir, visível ou não: a saída do período está lá ao voltar
 * (R-05.3). Texto vindo do principal (motivo) e do programa entra sempre como texto.
 */
export function VisaoTerminal({ aba, cursor, visivel, servicos, focar, aoFocar, aoReiniciar, aoRetomar, aoDispensar }: Propriedades) {
  const caixa = useRef<HTMLDivElement>(null);
  const acao = useRef<HTMLButtonElement>(null);
  const sessao = useRef<SessaoDeTerminal | null>(null);
  const visivelAgora = useRef(visivel);
  visivelAgora.current = visivel;
  const estadoAgora = useRef(aba.estado);
  estadoAgora.current = aba.estado;
  const cursorAgora = useRef(cursor);
  cursorAgora.current = cursor;
  const [reiniciando, setReiniciando] = useState(false);
  const [retomando, setRetomando] = useState(false);
  const indicador = useDepoisDe(reiniciando, 200);

  const terminalId = aba.id;
  const falhou = aba.estado === 'falha-ao-iniciar';
  const encerrado = aba.estado === 'encerrado';

  useEffect(() => {
    const elemento = caixa.current;
    if (!elemento) return;
    const fonte = tamanhoDaFonte();
    const nova = new SessaoDeTerminal(terminalId, elemento, servicos, cursorAgora.current, fonte.obter());
    sessao.current = nova;
    // R-03.4: o tamanho da fonte do editor e do terminal é um só; cada mudança chega a todo terminal aberto.
    const pararFonte = fonte.assinar(() => nova.definirTamanhoDaFonte(fonte.obter()));
    if (__MIMIC_TESTE__) ganchoTeste.registrarSessao(terminalId, nova);
    if (visivelAgora.current) nova.definirVisivel(true);
    nova.definirEstado(estadoAgora.current);
    return () => {
      pararFonte();
      if (__MIMIC_TESTE__) ganchoTeste.removerSessao(terminalId);
      sessao.current = null;
      nova.dispose();
    };
  }, [terminalId, servicos]);

  useEffect(() => {
    sessao.current?.definirEstado(aba.estado);
  }, [aba.estado]);

  useEffect(() => {
    sessao.current?.definirCursor(cursor);
  }, [cursor]);

  useEffect(() => {
    sessao.current?.definirVisivel(visivel && !falhou);
    if (__MIMIC_TESTE__ && visivel) ganchoTeste.aoMostrar(terminalId);
  }, [visivel, falhou, terminalId]);

  // O foco pedido é entregue quando o painel está na tela: ao xterm, ou à ação quando não há terminal para digitar.
  useEffect(() => {
    if (!focar || !visivel) return;
    if (falhou) acao.current?.focus();
    else sessao.current?.focar();
    aoFocar();
  }, [focar, visivel, falhou, aoFocar]);

  const reiniciar = () => {
    if (reiniciando) return;
    setReiniciando(true);
    void aoReiniciar().finally(() => setReiniciando(false));
  };

  const retomar = () => {
    if (retomando) return;
    setRetomando(true);
    void aoRetomar().finally(() => setRetomando(false));
  };

  const botao = (rotulo: string, primario: boolean) => (
    <button
      ref={acao}
      type="button"
      className={primario ? 'botao botao--primario' : 'botao'}
      data-foco="reiniciar-terminal"
      data-foco-inicial={(primario && visivel) || undefined}
      aria-disabled={reiniciando || undefined}
      aria-busy={indicador || undefined}
      onClick={reiniciar}
    >
      {indicador && <span className="indicador" aria-hidden="true" />}
      {rotulo}
    </button>
  );

  return (
    <div
      className={visivel ? 'painel-do-terminal' : 'painel-do-terminal painel-do-terminal--escondido'}
      role="tabpanel"
      id={`painel-do-terminal-${terminalId}`}
      aria-labelledby={`aba-do-terminal-${terminalId}`}
      data-estado={aba.estado}
    >
      {/* Faixa da aba recriada na partida (R-19.6, R-19.7), acima do terminal; o texto é fixo. Só a da aba visível é anunciada. */}
      {aba.faixa !== null && !falhou && (
        <div className="terminal-faixa" data-faixa={aba.faixa} role={visivel ? 'status' : undefined}>
          <span className="terminal-faixa__linha">{aba.faixa === 'sessao-a-retomar' ? FAIXA_SESSAO_DO_CLAUDE : FAIXA_RODAVA}</span>
          {aba.faixa === 'sessao-a-retomar' && (
            <button type="button" className="botao" data-acao="retomar-sessao" aria-disabled={retomando || undefined} onClick={retomar}>
              {RETOMAR_SESSAO_DO_CLAUDE}
            </button>
          )}
          {/* Esc continua do programa (R-05.14): o botão se alcança por Tab. */}
          <button type="button" className="botao" data-acao="dispensar-faixa" onClick={aoDispensar}>
            {DISPENSAR}
          </button>
        </div>
      )}
      {/* A caixa recebe o foco da região (F6, Ctrl+') e o passa ao xterm; com a falha ao iniciar não há o que mostrar nela. */}
      <div
        ref={caixa}
        className={falhou ? 'visao-terminal escondida' : 'visao-terminal'}
        data-terminal-id={terminalId}
        tabIndex={-1}
        data-foco-inicial={(visivel && !falhou) || undefined}
        onFocus={(evento) => {
          if (evento.target === evento.currentTarget) sessao.current?.focar();
        }}
      />
      {encerrado && (
        <div className="terminal-encerrado" role="status">
          <span className="terminal-encerrado__linha">{aba.porQueda ? TERMINAIS_ENCERRADOS_POR_FALHA : PROCESSO_ENCERRADO}</span>
          {aba.codigoSaida !== null && <span className="terminal-encerrado__codigo">{codigoDeSaida(aba.codigoSaida)}</span>}
          {botao(REINICIAR, false)}
        </div>
      )}
      {falhou && (
        <div className="terminal-falha" role="alert">
          <p className="terminal-falha__mensagem">{falhaAoIniciarShell(aba.motivo ?? '')}</p>
          {botao(TENTAR_DE_NOVO, true)}
        </div>
      )}
    </div>
  );
}
