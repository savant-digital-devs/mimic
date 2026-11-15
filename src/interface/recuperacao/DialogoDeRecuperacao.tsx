import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { ResumoDaCopia } from '../../compartilhado/editor/contrato';
import { CANCELAR, DESCARTAR, descartarTextoNaoSalvo, falhaAoRecuperar, haTextoNaoSalvo, RECUPERAR } from '../../compartilhado/textos';
import { Dialogo } from '../comum/Dialogo';
import { nomeDoRelativo } from '../editor/estado-do-editor';
import { estadoDoEditor } from '../editor/fonte-do-editor';
import type { Loja } from '../estado/loja';
import { useEstadoDaLoja, useLoja } from '../estado/usar-loja';
import { copiasDeRecuperacao } from '../fechamento/fonte-do-fechamento';
import { motivoDoCodigo } from '../terminal/servicos-da-sessao';
import { criarOfertasDeRecuperacao, type OfertasDeRecuperacao } from './ofertas';
import '../fechamento/fechamento.css';

let unicas: OfertasDeRecuperacao | null = null;

/** As ofertas de recuperação da página: uma instância só, ligada às funções fixas de `window.mimic.recuperacao`. */
export function ofertasDeRecuperacao(loja: Loja): OfertasDeRecuperacao {
  unicas ??= criarOfertasDeRecuperacao({
    porta: { listar: () => window.mimic.recuperacao.listar({}), ler: (e) => window.mimic.recuperacao.ler(e), descartar: (e) => window.mimic.recuperacao.descartar(e) },
    editor: estadoDoEditor(),
    projetos: () => loja.obter().projetos.projetos,
    guardarCopiasAgora: () => copiasDeRecuperacao(loja).guardarAgora(),
  });
  return unicas;
}

const chaveDe = (oferta: ResumoDaCopia): string => `${oferta.projetoId}\n${oferta.chave}`;

/**
 * "Há texto não salvo de N arquivos" (R-13.2): a lista, por projeto, do texto que ficou de uma sessão que não terminou
 * normalmente, com "Recuperar" e "Descartar" por arquivo; "Descartar" pede a confirmação "Descartar o texto não salvo de
 * <arquivo>?", no mesmo diálogo, com o foco em "Cancelar". O diálogo fica até o último arquivo ser decidido: Esc não o fecha
 * (fechar sem decidir deixaria texto não salvo escondido), só cancela a confirmação.
 */
export function DialogoDeRecuperacao() {
  const loja = useLoja();
  const { projetos, carregado } = useEstadoDaLoja();
  const ofertas = ofertasDeRecuperacao(loja);
  const lista = useSyncExternalStore(ofertas.assinar, ofertas.obter);

  // As cópias são dos projetos da barra: só se pergunta depois de a lista de projetos chegar.
  useEffect(() => {
    if (carregado) void ofertas.carregar();
  }, [carregado, ofertas]);

  if (lista.length === 0) return null;
  return <Conteudo lista={lista} ofertas={ofertas} nomes={new Map(projetos.projetos.map((p) => [p.id, p.nome]))} />;
}

function Conteudo({ lista, ofertas, nomes }: { lista: readonly ResumoDaCopia[]; ofertas: OfertasDeRecuperacao; nomes: ReadonlyMap<string, string> }) {
  const loja = useLoja();
  const [descartando, setDescartando] = useState<ResumoDaCopia | null>(null);
  const [ocupadas, setOcupadas] = useState<ReadonlySet<string>>(new Set());
  const cancelar = useRef<HTMLButtonElement>(null);
  const primeiro = useRef<HTMLButtonElement>(null);

  // Ao entrar na confirmação o foco vai a "Cancelar"; ao voltar à lista (e a cada arquivo decidido), ao primeiro "Recuperar".
  const passo = descartando === null ? `lista:${lista.length}` : chaveDe(descartando);
  useEffect(() => (descartando === null ? primeiro.current : cancelar.current)?.focus(), [passo, descartando]);

  const recuperar = (oferta: ResumoDaCopia) => {
    const chave = chaveDe(oferta);
    if (ocupadas.has(chave)) return;
    setOcupadas((antes) => new Set(antes).add(chave));
    void ofertas.recuperar(oferta).then((resultado) => {
      setOcupadas((antes) => new Set([...antes].filter((c) => c !== chave)));
      if (!resultado.ok) {
        loja.avisarErro(falhaAoRecuperar(nomeDoRelativo(oferta.relativo), motivoDoCodigo(resultado.codigo)));
        return;
      }
      // CA-D.1: a aba recuperada aparece. Com o projeto dela na visão Terminal, a visão muda para Editor (R-06.13).
      const projeto = loja.obter().projetos.projetos.find((p) => p.id === oferta.projetoId);
      if (projeto?.interface.visao === 'terminal') void loja.mudarInterface(projeto.id, { visao: 'editor' });
    });
  };

  if (descartando !== null) {
    return (
      <Dialogo titulo={descartarTextoNaoSalvo(nomeDoRelativo(descartando.relativo))} largo focoInicial={cancelar} devolverFocoA={() => null} aoFechar={() => setDescartando(null)}>
        <div className="dialogo__acoes">
          <button ref={cancelar} type="button" className="botao" data-acao="cancelar" onClick={() => setDescartando(null)}>
            {CANCELAR}
          </button>
          <button
            type="button"
            className="botao botao--primario"
            data-acao="confirmar-descartar"
            onClick={() => {
              const oferta = descartando;
              setDescartando(null);
              void ofertas.descartar(oferta);
            }}
          >
            {DESCARTAR}
          </button>
        </div>
      </Dialogo>
    );
  }

  // Por projeto, na ordem em que o principal listou.
  const grupos = new Map<string, ResumoDaCopia[]>();
  for (const oferta of lista) grupos.set(oferta.projetoId, [...(grupos.get(oferta.projetoId) ?? []), oferta]);

  return (
    <Dialogo titulo={haTextoNaoSalvo(lista.length)} largo focoInicial={primeiro} devolverFocoA={() => null} aoFechar={() => undefined}>
      <div className="fechamento__lista">
        {[...grupos].map(([projetoId, doProjeto]) => (
          <section key={projetoId} className="fechamento__projeto" data-projeto={projetoId}>
            <h3 className="fechamento__nome">{nomes.get(projetoId) ?? ''}</h3>
            <ul className="recuperacao__itens">
              {doProjeto.map((oferta) => {
                const ocupada = ocupadas.has(chaveDe(oferta));
                const ePrimeiro = oferta === lista[0];
                return (
                  <li key={oferta.chave} className="recuperacao__item" data-arquivo={oferta.relativo}>
                    {/* O caminho relativo ao projeto: dois arquivos de mesmo nome não se confundem. */}
                    <span className="recuperacao__arquivo">{oferta.relativo}</span>
                    <button ref={ePrimeiro ? primeiro : undefined} type="button" className="botao" data-acao="recuperar" aria-disabled={ocupada} onClick={() => recuperar(oferta)}>
                      {RECUPERAR}
                    </button>
                    <button type="button" className="botao" data-acao="descartar" aria-disabled={ocupada} onClick={() => (ocupada ? undefined : setDescartando(oferta))}>
                      {DESCARTAR}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </Dialogo>
  );
}
