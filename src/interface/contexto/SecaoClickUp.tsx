import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import {
  CANCELAR,
  CLICKUP_SEM_TOKEN,
  conectadoComo,
  CONECTADO_SEM_NOME,
  CONFIRMAR_REMOVER_TOKEN,
  INFORMAR_TOKEN,
  REMOVER_TOKEN,
  SECAO_CLICKUP,
  TOKEN_NAO_GUARDADO,
  TOKEN_RECUSADO,
  TROCAR_TOKEN,
} from '../../compartilhado/textos';
import { Dialogo } from '../comum/Dialogo';
import { useLoja } from '../estado/usar-loja';
import { estadoDoContexto } from './fonte-do-contexto';

/**
 * A seção "ClickUp" das configurações do Mimic (R-08.5, R-16.6): sem token, "Informar token"; com token, "Conectado como
 * <nome>", "Trocar token" e "Remover token", este com a confirmação da spec. A tela só sabe se há token e o nome da conta:
 * o token não volta do principal por canal nenhum.
 */
export function SecaoClickUp() {
  const loja = useLoja();
  const id = useId();
  const armazem = estadoDoContexto();
  const clickup = useSyncExternalStore(armazem.assinar, armazem.clickup);
  const [confirmando, setConfirmando] = useState(false);
  const botaoDeRemover = useRef<HTMLButtonElement>(null);
  const cancelar = useRef<HTMLButtonElement>(null);

  // O estado do token é pedido uma vez pela página (sem projeto aberto, o chip ainda não o pediu).
  useEffect(() => armazem.pedirClickUp(), [armazem]);

  const remover = (): void => {
    setConfirmando(false);
    void armazem.porta.removerToken().then(
      (resposta) => {
        if (!resposta.ok || !resposta.valor.removido) loja.avisarErro(TOKEN_NAO_GUARDADO);
      },
      () => loja.avisarErro(TOKEN_NAO_GUARDADO),
    );
  };

  return (
    <>
      <h3 id={id} className="config-mimic__titulo">
        {SECAO_CLICKUP}
      </h3>
      <div className="config-mimic__linha" role="group" aria-labelledby={id} data-parte="secao-clickup">
        <span className="config-mimic__rotulo" data-parte="conta-do-clickup">
          {!clickup.temToken ? CLICKUP_SEM_TOKEN : clickup.conta === null ? CONECTADO_SEM_NOME : conectadoComo(clickup.conta)}
          {clickup.temToken && clickup.recusado && <span className="config-mimic__apoio"> · {TOKEN_RECUSADO}</span>}
        </span>
        {clickup.temToken ? (
          <>
            <button type="button" className="botao" data-acao="trocar-token" onClick={() => armazem.abrirDialogoDoToken()}>
              {TROCAR_TOKEN}
            </button>
            <button ref={botaoDeRemover} type="button" className="botao" data-acao="remover-token" onClick={() => setConfirmando(true)}>
              {REMOVER_TOKEN}
            </button>
          </>
        ) : (
          <button type="button" className="botao" data-acao="informar-token" onClick={() => armazem.abrirDialogoDoToken()}>
            {INFORMAR_TOKEN}
          </button>
        )}
      </div>
      {confirmando && (
        <Dialogo titulo={REMOVER_TOKEN} focoInicial={cancelar} devolverFocoA={() => botaoDeRemover.current} aoFechar={() => setConfirmando(false)}>
          <p className="dialogo__motivo">{CONFIRMAR_REMOVER_TOKEN}</p>
          <div className="dialogo__acoes">
            <button ref={cancelar} type="button" className="botao" onClick={() => setConfirmando(false)}>
              {CANCELAR}
            </button>
            <button type="button" className="botao botao--primario" data-acao="confirmar-remover-token" onClick={remover}>
              {REMOVER_TOKEN}
            </button>
          </div>
        </Dialogo>
      )}
    </>
  );
}
