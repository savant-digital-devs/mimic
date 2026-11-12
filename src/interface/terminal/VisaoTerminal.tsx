import { useEffect, useRef } from 'react';
import { SessaoDeTerminal } from './sessao-terminal';
import { ganchoTeste } from './gancho-teste';

interface Propriedades {
  terminalId: string;
  /** Só o terminal visível renderiza por GPU e acompanha o tamanho da janela. */
  visivel: boolean;
}

/** Visão de um terminal: um xterm dentro de uma caixa que ocupa o espaço da área de terminais. */
export function VisaoTerminal({ terminalId, visivel }: Propriedades) {
  const caixa = useRef<HTMLDivElement>(null);
  const sessao = useRef<SessaoDeTerminal | null>(null);
  const visivelAgora = useRef(visivel);
  visivelAgora.current = visivel;

  useEffect(() => {
    const elemento = caixa.current;
    if (!elemento) return;
    const nova = new SessaoDeTerminal(terminalId, elemento);
    sessao.current = nova;
    if (__MIMIC_TESTE__) ganchoTeste.registrarSessao(terminalId, nova);
    if (visivelAgora.current) nova.definirVisivel(true);
    nova.iniciar().catch((erro: unknown) => console.error('Falha ao abrir o terminal:', erro instanceof Error ? erro.message : erro));
    return () => {
      if (__MIMIC_TESTE__) ganchoTeste.removerSessao(terminalId);
      sessao.current = null;
      nova.dispose();
    };
  }, [terminalId]);

  useEffect(() => {
    sessao.current?.definirVisivel(visivel);
    if (__MIMIC_TESTE__ && visivel) ganchoTeste.aoMostrar(terminalId);
  }, [visivel, terminalId]);

  return <div ref={caixa} className={visivel ? 'visao-terminal' : 'visao-terminal escondida'} data-terminal-id={terminalId} />;
}
