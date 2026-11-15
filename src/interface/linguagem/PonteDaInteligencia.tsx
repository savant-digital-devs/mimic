import { useEffect, useRef, useState } from 'react';
import { arquivosSemAbaSeraoAlterados, CANCELAR, CORRECOES_RAPIDAS, entendiQueSaoArquivos, MARCA_NODE_MODULES } from '../../compartilhado/textos';
import { Dialogo } from '../comum/Dialogo';
import { Menu } from '../comum/Menu';
import { abrirArquivo, mostrarAba } from '../editor/abrir-arquivo';
import { useLoja } from '../estado/usar-loja';
import type { DestinoDoPlano } from './aplicador-de-edicoes';
import { gerenteDeLinguagem } from './fonte-da-linguagem';
import './problemas.css';

/** Acima disto o diálogo exige marcar "Entendi que são N arquivos" (R-15.12). */
const ARQUIVOS_SEM_MARCACAO = 20;

type Confirmacao = { titulo: string; rotulo: string; destinos: readonly DestinoDoPlano[]; origem: HTMLElement | null; responder(sim: boolean): void };
type Escolha = { itens: readonly { id: string; rotulo: string }[]; ponto: { x: number; y: number }; ancora: HTMLElement; responder(id: string | null): void };

/**
 * O que as ações da inteligência (`acoes-da-inteligencia.ts`) pedem à casca React (F-15, fatia 14): os avisos da loja, abrir
 * arquivo pelo caminho normal com o cursor no ponto, o diálogo "Renomear X para Y em N arquivos?" de R-15.12 (com os arquivos,
 * os de `node_modules` destacados, quantos sem aba serão abertos e, acima de 20, a marcação "Entendi que são N arquivos") e o
 * menu das correções rápidas no ponto (títulos do servidor como texto, R-15.10). Uma por página, dentro da área do editor.
 */
export function PonteDaInteligencia() {
  const loja = useLoja();
  const [confirmacao, setConfirmacao] = useState<Confirmacao | null>(null);
  const [escolha, setEscolha] = useState<Escolha | null>(null);
  const [entendi, setEntendi] = useState(false);
  const botaoCancelar = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const gerente = gerenteDeLinguagem();
    gerente.ligarInterface({
      avisar: (texto) => loja.avisar(texto),
      avisarErro: (texto) => loja.avisarErro(texto),
      abrirNoPonto: (projetoId, pastaId, relativo, ponto) => abrirArquivo(loja, { id: projetoId, pastaId }, relativo, { ponto }),
      mostrarAba: (projetoId, abaId, ponto) => mostrarAba(loja, projetoId, abaId, ponto),
      confirmar: (pedido) =>
        new Promise<boolean>((resolve) => {
          setEntendi(false);
          setConfirmacao({ ...pedido, origem: document.activeElement instanceof HTMLElement ? document.activeElement : null, responder: resolve });
        }),
      escolher: (itens, ponto) =>
        new Promise<string | null>((resolve) => {
          const ancora = document.activeElement instanceof HTMLElement ? document.activeElement : document.body;
          setEscolha({ itens, ponto, ancora, responder: resolve });
        }),
    });
    return () => gerente.ligarInterface(null);
  }, [loja]);

  const responderConfirmacao = (sim: boolean) => {
    confirmacao?.responder(sim);
    setConfirmacao(null);
  };
  const responderEscolha = (id: string | null) => {
    escolha?.responder(id);
    setEscolha(null);
  };

  const exigeMarcacao = (confirmacao?.destinos.length ?? 0) > ARQUIVOS_SEM_MARCACAO;
  const semAba = confirmacao?.destinos.filter((d) => !d.temAba).length ?? 0;
  return (
    <>
      {confirmacao && (
        <Dialogo titulo={confirmacao.titulo} largo focoInicial={botaoCancelar} devolverFocoA={() => confirmacao.origem} aoFechar={() => responderConfirmacao(false)}>
          <ul className="dialogo__lista" data-parte="arquivos-da-edicao">
            {confirmacao.destinos.map((destino) => (
              <li key={destino.uri} data-node-modules={destino.emNodeModules || undefined}>
                {destino.relativo}
                {destino.emNodeModules && <strong className="dialogo__marca"> ({MARCA_NODE_MODULES})</strong>}
              </li>
            ))}
          </ul>
          {semAba > 0 && <p className="dialogo__motivo">{arquivosSemAbaSeraoAlterados(semAba)}</p>}
          {exigeMarcacao && (
            <label className="dialogo__marcacao">
              <input type="checkbox" checked={entendi} onChange={(evento) => setEntendi(evento.currentTarget.checked)} />
              {entendiQueSaoArquivos(confirmacao.destinos.length)}
            </label>
          )}
          <div className="dialogo__acoes">
            <button ref={botaoCancelar} type="button" className="botao" data-acao="cancelar" onClick={() => responderConfirmacao(false)}>
              {CANCELAR}
            </button>
            <button type="button" className="botao botao--primario" data-acao="aplicar" disabled={exigeMarcacao && !entendi} onClick={() => responderConfirmacao(true)}>
              {confirmacao.rotulo}
            </button>
          </div>
        </Dialogo>
      )}
      {escolha && <Menu rotulo={CORRECOES_RAPIDAS} itens={escolha.itens} ancora={escolha.ancora} ponto={escolha.ponto} aoEscolher={(id) => responderEscolha(id)} aoFechar={() => responderEscolha(null)} />}
    </>
  );
}
