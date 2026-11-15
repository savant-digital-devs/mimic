// Confiança na pasta (R-15.8, R-07.3, CA-D.5; D-243): a faixa não bloqueante do modo restrito, o diálogo de confirmar, o item
// da barra de status (confiar ou revogar) e o interruptor das configurações do projeto. Nada aqui muda a confiança por conta
// própria: cada ação é um gesto da pessoa e chama o canal fixo do principal; o resultado chega pela `projetos.mudou` (a
// data da confiança) e pela `linguagem.estadoMudou` (o modo restrito). Nenhum arquivo da pasta concede confiança.
import { useEffect, useId, useRef, useState, useSyncExternalStore, type KeyboardEvent } from 'react';
import { dataEHora } from '../../compartilhado/contexto/tempo';
import type { ItemDeConfianca } from '../../compartilhado/linguagem/contrato';
import type { ProjetoNaBarra } from '../../compartilhado/projetos/visao';
import {
  AVISO_DA_CONFIANCA,
  CONFIANCA_NA_PASTA,
  CONFIANCA_SO_COM_A_PASTA_DISPONIVEL,
  CONFIAR,
  CONFIAR_NESTA_PASTA,
  CONFIAR_NESTA_PASTA_PERGUNTA,
  confiavelDesde,
  faixaDoModoRestrito,
  MANTER_RESTRITO,
  MODO_RESTRITO,
  NAO_CONFIAR,
  NOMES_DOS_ITENS_DE_CONFIANCA,
  PASTA_CONFIAVEL,
  RESTRITO_COMO_ADMINISTRADOR,
  REVOGAR_CONFIANCA,
} from '../../compartilhado/textos';
import { Dialogo } from '../comum/Dialogo';
import { Menu } from '../comum/Menu';
import { useEstadoDaLoja } from '../estado/usar-loja';
import { gerenteDeLinguagem } from './fonte-da-linguagem';
import '../configuracoes/config-mimic.css';
import './confianca.css';

/** R-15.8: teclas dos primeiros 500 ms do diálogo são ignoradas (um Enter que já vinha não confia). */
export const TECLAS_IGNORADAS_MS = 500;

/** As três ações do principal. `true` quando o principal respondeu `ok`. */
const confianca = {
  confiar: (projetoId: string) => feito(() => window.mimic.projetos.confiar({ projetoId })),
  revogar: (projetoId: string) => feito(() => window.mimic.projetos.revogarConfianca({ projetoId })),
  manterRestrito: (projetoId: string) => feito(() => window.mimic.projetos.manterRestrito({ projetoId })),
};

async function feito(chamada: () => Promise<{ ok: boolean }>): Promise<boolean> {
  try {
    return (await chamada()).ok;
  } catch {
    return false;
  }
}

/** O que a pasta tem e só roda com confiança, como a linguagem do projeto contou por último; vazio enquanto não chegou. */
function usePedemConfianca(projetoId: string): { restrito: boolean; itens: readonly ItemDeConfianca[] } {
  const gerente = gerenteDeLinguagem();
  const retrato = useSyncExternalStore(gerente.loja.assinar, gerente.loja.obter);
  useEffect(() => gerente.conhecer(projetoId), [gerente, projetoId]);
  const estado = retrato.porProjeto.get(projetoId);
  return { restrito: estado?.restrito ?? false, itens: estado?.pedemConfianca ?? [] };
}

interface PropriedadesDoDialogo {
  projeto: ProjetoNaBarra;
  devolverFocoA(): HTMLElement | null;
  aoFechar(): void;
}

/**
 * O diálogo de confirmar (R-15.8): o caminho e o texto da spec, com o foco em "Não confiar". As teclas dos primeiros 500 ms
 * não chegam aos botões nem ao Esc. "Confiar" chama o principal e fecha.
 */
export function DialogoDeConfianca({ projeto, devolverFocoA, aoFechar }: PropriedadesDoDialogo) {
  const naoConfiar = useRef<HTMLButtonElement>(null);
  const aberto = useRef(performance.now());
  const cedo = () => performance.now() - aberto.current < TECLAS_IGNORADAS_MS;
  const engolir = (evento: KeyboardEvent<HTMLDivElement>) => {
    if (!cedo()) return;
    evento.preventDefault();
    evento.stopPropagation();
  };
  return (
    <Dialogo titulo={CONFIAR_NESTA_PASTA_PERGUNTA} focoInicial={naoConfiar} devolverFocoA={devolverFocoA} aoFechar={aoFechar}>
      <div className="confianca__dialogo" onKeyDownCapture={engolir} onKeyUpCapture={engolir}>
        <p className="confianca__caminho" data-parte="caminho-da-confianca">
          {projeto.caminho}
        </p>
        <p className="confianca__aviso">{AVISO_DA_CONFIANCA}</p>
        <div className="dialogo__acoes">
          <button ref={naoConfiar} type="button" className="botao" data-acao="nao-confiar" onClick={aoFechar}>
            {NAO_CONFIAR}
          </button>
          <button
            type="button"
            className="botao"
            data-acao="confiar"
            onClick={() => {
              aoFechar();
              void confianca.confiar(projeto.id);
            }}
          >
            {CONFIAR}
          </button>
        </div>
      </div>
    </Dialogo>
  );
}

/**
 * A faixa não bloqueante (R-15.8, CA-D.5): só em projeto restrito que tem ESLint, Tailwind, TypeScript próprio ou ambiente do
 * Python; some com "Manter restrito" (lembrado) e com a confiança. Iniciado como administrador, não aparece: confiar não
 * mudaria nada.
 */
export function FaixaDoModoRestrito({ projeto }: { projeto: ProjetoNaBarra }) {
  const { administrador } = useEstadoDaLoja();
  const { restrito, itens } = usePedemConfianca(projeto.id);
  const [confirmando, setConfirmando] = useState(false);
  const botao = useRef<HTMLButtonElement>(null);
  if (administrador || !restrito || itens.length === 0 || projeto.manterRestrito === true || projeto.estado !== 'disponivel') return null;
  return (
    <div role="region" aria-label={MODO_RESTRITO} className="confianca__faixa" data-parte="faixa-do-modo-restrito">
      <span className="confianca__marca" aria-hidden="true">
        !
      </span>
      <span className="confianca__texto">{faixaDoModoRestrito(itens.map((item) => NOMES_DOS_ITENS_DE_CONFIANCA[item]))}</span>
      <button ref={botao} type="button" className="botao" data-acao="confiar-nesta-pasta" onClick={() => setConfirmando(true)}>
        {CONFIAR_NESTA_PASTA}
      </button>
      <button type="button" className="botao" data-acao="manter-restrito" onClick={() => void confianca.manterRestrito(projeto.id)}>
        {MANTER_RESTRITO}
      </button>
      {confirmando && <DialogoDeConfianca projeto={projeto} devolverFocoA={() => botao.current} aoFechar={() => setConfirmando(false)} />}
    </div>
  );
}

/**
 * O estado da confiança na barra de status (R-15.6, R-15.8, R-03.13): "Modo restrito" com "Confiar nesta pasta", ou "Pasta
 * confiável" com "Revogar confiança" (encerra na hora os servidores do projeto). Fica à esquerda e nunca some.
 */
export function ConfiancaNaBarra({ projeto, restrito }: { projeto: ProjetoNaBarra; restrito: boolean }) {
  const { administrador } = useEstadoDaLoja();
  const botao = useRef<HTMLButtonElement>(null);
  const [menu, setMenu] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const confiavel = !restrito && projeto.confiavelDesde != null;
  if (!restrito && !confiavel) return null;
  const itens = confiavel
    ? [{ id: 'revogar', rotulo: REVOGAR_CONFIANCA }]
    : [
        {
          id: 'confiar',
          rotulo: CONFIAR_NESTA_PASTA,
          ...(administrador ? { desabilitado: RESTRITO_COMO_ADMINISTRADOR } : projeto.estado !== 'disponivel' ? { desabilitado: CONFIANCA_SO_COM_A_PASTA_DISPONIVEL } : {}),
        },
      ];
  return (
    <>
      <button
        ref={botao}
        type="button"
        className="barra-de-status__item barra-de-status__item--fixo modo-restrito"
        data-item="modo-restrito"
        data-confiavel={confiavel || undefined}
        aria-haspopup="menu"
        aria-expanded={menu}
        onClick={() => setMenu((valor) => !valor)}
      >
        {confiavel ? PASTA_CONFIAVEL : MODO_RESTRITO}
      </button>
      {menu && botao.current && (
        <Menu
          rotulo={CONFIANCA_NA_PASTA}
          itens={itens}
          ancora={botao.current}
          aoEscolher={(id) => {
            setMenu(false);
            if (id === 'revogar') void confianca.revogar(projeto.id);
            else if (!administrador && projeto.estado === 'disponivel') setConfirmando(true);
          }}
          aoFechar={() => setMenu(false)}
        />
      )}
      {confirmando && <DialogoDeConfianca projeto={projeto} devolverFocoA={() => botao.current} aoFechar={() => setConfirmando(false)} />}
    </>
  );
}

/**
 * "Confiar nesta pasta" das configurações do projeto (R-07.3): interruptor com o texto de R-15.8 e "Confiável desde <data>".
 * Ligar abre o diálogo de confirmar; desligar revoga na hora. Iniciado como administrador, fica desligado e sem ação.
 */
export function InterruptorDeConfianca({ projeto }: { projeto: ProjetoNaBarra }) {
  const id = useId();
  const { administrador } = useEstadoDaLoja();
  const interruptor = useRef<HTMLButtonElement>(null);
  const [confirmando, setConfirmando] = useState(false);
  const desde = projeto.confiavelDesde ?? null;
  const ligado = desde !== null && !administrador;
  const bloqueado = administrador || (desde === null && projeto.estado !== 'disponivel');
  return (
    <div className="configuracoes__campo" data-parte="confiar-nesta-pasta">
      <span className="confianca__linha">
        <button
          ref={interruptor}
          type="button"
          role="switch"
          className="interruptor"
          aria-checked={ligado}
          aria-labelledby={id}
          aria-describedby={`${id}-aviso`}
          aria-disabled={bloqueado || undefined}
          onClick={() => {
            if (bloqueado) return;
            if (ligado) void confianca.revogar(projeto.id);
            else setConfirmando(true);
          }}
        >
          <span className="interruptor__botao" aria-hidden="true" />
        </button>
        <span id={id} className="configuracoes__rotulo">
          {CONFIAR_NESTA_PASTA}
        </span>
      </span>
      <p id={`${id}-aviso`} className="configuracoes__prova">
        {administrador ? RESTRITO_COMO_ADMINISTRADOR : AVISO_DA_CONFIANCA}
      </p>
      {ligado && <p className="configuracoes__prova">{confiavelDesde(dataEHora(Date.parse(desde)))}</p>}
      {confirmando && <DialogoDeConfianca projeto={projeto} devolverFocoA={() => interruptor.current} aoFechar={() => setConfirmando(false)} />}
    </div>
  );
}
