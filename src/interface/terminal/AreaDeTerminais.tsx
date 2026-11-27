import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { limparTitulo, truncar } from '../../compartilhado/terminais/aba';
import {
  ABRIR_LINK_COM_CTRL_CLIQUE,
  CANCELAR,
  COLAR,
  COLAR_VARIAS_LINHAS,
  COLAR_VARIAS_LINHAS_EXPLICACAO,
  CONFIRMAR_ENCERRAR_TERMINAL,
  DISPENSAR,
  ENCERRAR,
  falhaAoCriarTerminal,
  soAsPrimeirasAbasVoltaram,
  NOVO_TERMINAL_SEM_TERMINAL,
  TEXTO_A_COLAR,
} from '../../compartilhado/textos';
import { registrarAtalho } from '../atalhos/atalhos';
import { Dialogo } from '../comum/Dialogo';
import type { ProjetoNaBarra } from '../estado/contrato';
import { ladoDaRegiao, regiaoDoElemento } from '../estado/regiao';
import { useEstadoDaLoja, useLoja } from '../estado/usar-loja';
import { PALETA } from '../estilo/tokens';
import { pedirFoco } from '../foco/foco-pendente';
import { AbasDeTerminal } from './AbasDeTerminal';
import type { AbaNaTela } from './estado-dos-terminais';
import { estadoDosTerminais, sistemaDoPrincipal } from './fonte-dos-terminais';
import { ganchoTeste } from './gancho-teste';
import { abrirPorta } from './porta-terminais';
import { criarServicosDaSessao, motivoDoCodigo } from './servicos-da-sessao';
import type { LinkApontado } from './sessao-terminal';
import { VisaoTerminal } from './VisaoTerminal';
import './area-de-terminais.css';

interface Propriedades {
  /** O projeto ativo: as abas da barra são as dele; os terminais dos outros projetos abertos continuam montados, escondidos. */
  projeto: ProjetoNaBarra;
  /** A visão Terminal (ou o lado do terminal em Dividir) está na tela. Escondida, nenhum terminal é redimensionado (R-06.13). */
  visivel: boolean;
  /** Cria um terminal no projeto ativo (botão "+", botão do estado vazio): quem recebe também troca a visão (R-06.5). */
  aoNovoTerminal(): void;
  /** A ponte de teste pediu um terminal (`mimicTeste.mostrarTerminal(id)`): quem recebe põe a visão em Terminal antes. */
  aoPedirTerminal(): void;
}

/** Quanto do texto a colar o diálogo de confirmação mostra (o resto é colado igual, mas não cabe ler). */
const LIMITE_DO_TEXTO_MOSTRADO = 20_000;
/** Quanto do destino do link a dica mostra. */
const LIMITE_DO_LINK_MOSTRADO = 300;

/** O foco está no lado do terminal (nas abas ou no terminal): fechar e trocar de aba devolvem o foco ao terminal. */
const focoNoLadoDoTerminal = (): boolean => ladoDaRegiao(regiaoDoElemento(document.activeElement)) === 'terminal';

/**
 * A área de terminais (F-05): a barra de abas do projeto ativo, o terminal da aba ativa e, sem terminal, o botão "Novo
 * terminal (Ctrl+Shift+')" (R-05.1, D-065: nenhum terminal é criado sozinho). Cada terminal de cada projeto aberto tem a
 * própria sessão, montada enquanto a aba existir (R-05.3). Daqui saem também o diálogo de fechar um terminal em execução
 * (R-05.10), a confirmação da colagem de várias linhas (R-05.6), a dica com o destino do link (R-05.7) e os atalhos que só
 * valem com o foco no terminal (R-05.14: Ctrl+Shift+W, Ctrl+PageUp e Ctrl+PageDown).
 */
export function AreaDeTerminais({ projeto, visivel, aoNovoTerminal, aoPedirTerminal }: Propriedades) {
  const loja = useLoja();
  const { projetos } = useEstadoDaLoja().projetos;
  const armazem = estadoDosTerminais();
  const retrato = useSyncExternalStore(armazem.assinar, armazem.obter);
  const { abas, ativaId } = retrato.porProjeto.get(projeto.id) ?? armazem.doProjeto(projeto.id);

  /** Projetos cuja faixa do limite de 20 abas a pessoa dispensou (R-19.7). */
  const [limiteDispensado, setLimiteDispensado] = useState<ReadonlySet<string>>(new Set());
  const naoVoltaram = abas[0]?.naoVoltaram ?? 0;
  const [fechamento, setFechamento] = useState<{ aba: AbaNaTela; origem: HTMLElement | null; comFoco: boolean } | null>(null);
  const [colagem, setColagem] = useState<{ texto: string; origem: HTMLElement | null; responder(colar: boolean): void } | null>(null);
  const [link, setLink] = useState<LinkApontado | null>(null);
  /** Só no artefato de teste: `mostrarTerminal(null)` esconde todos os terminais (medição da troca). */
  const [escondidoPeloTeste, setEscondidoPeloTeste] = useState(false);
  const cancelarFechamento = useRef<HTMLButtonElement>(null);
  const cancelarColagem = useRef<HTMLButtonElement>(null);
  const colagemAgora = useRef(colagem);
  colagemAgora.current = colagem;

  // Os serviços das sessões são os mesmos enquanto a área existir: trocá-los recriaria cada xterm.
  const servicos = useMemo(
    () =>
      criarServicosDaSessao(
        sistemaDoPrincipal(window.mimic),
        {
          confirmarColagem: (texto) =>
            new Promise<boolean>((resolver) => {
              // Uma confirmação por vez: a anterior, sem resposta, vale como cancelada.
              colagemAgora.current?.responder(false);
              const origem = document.activeElement instanceof HTMLElement ? document.activeElement : null;
              setColagem({ texto, origem, responder: resolver });
            }),
          apontarLink: setLink,
          avisarErro: (texto) => loja.avisarErro(texto),
          definirTitulo: (terminalId, titulo) => armazem.definirTitulo(terminalId, titulo),
        },
        abrirPorta,
      ),
    [loja, armazem],
  );

  const responderColagem = (colar: boolean) => {
    colagem?.responder(colar);
    setColagem(null);
  };

  const ativar = useCallback(
    (terminalId: string, levarFoco: boolean) => {
      armazem.ativar(projeto.id, terminalId);
      if (levarFoco) armazem.pedirFoco(terminalId);
    },
    [armazem, projeto.id],
  );

  /** Fecha de fato: a aba some na hora; o foco que estava no lado do terminal vai ao terminal que ficou, ou ao estado vazio. */
  const fecharAgora = useCallback(
    (terminalId: string, comFoco: boolean) => {
      void armazem.fechar(terminalId);
      if (!comFoco) return;
      const proxima = armazem.doProjeto(projeto.id).ativaId;
      if (proxima !== null) armazem.pedirFoco(proxima);
      else pedirFoco({ regiao: 'terminal', elemento: null });
    },
    [armazem, projeto.id],
  );

  /** R-05.10: com o terminal em execução, o diálogo pergunta antes de encerrar. */
  const pedirFechar = useCallback(
    (aba: AbaNaTela) => {
      const comFoco = focoNoLadoDoTerminal();
      if (aba.emExecucao && aba.estado === 'vivo') {
        setFechamento({ aba, origem: document.activeElement instanceof HTMLElement ? document.activeElement : null, comFoco });
        return;
      }
      fecharAgora(aba.id, comFoco);
    },
    [fecharAgora],
  );

  const reiniciar = useCallback(
    async (terminalId: string) => {
      const resultado = await armazem.reiniciar(terminalId);
      if (!resultado.ok) loja.avisarErro(falhaAoCriarTerminal(motivoDoCodigo(resultado.codigo)));
    },
    [armazem, loja],
  );

  const retomar = useCallback(
    async (terminalId: string) => {
      const resultado = await armazem.retomar(terminalId);
      if (!resultado.ok) loja.avisarErro(falhaAoCriarTerminal(motivoDoCodigo(resultado.codigo)));
    },
    [armazem, loja],
  );

  // R-05.14: com o foco no terminal ou nas abas dele, Ctrl+Shift+W fecha a aba ativa e Ctrl+PageUp e Ctrl+PageDown trocam de aba.
  useEffect(() => {
    const ativaAgora = (): AbaNaTela | undefined => {
      const atual = armazem.doProjeto(projeto.id);
      return atual.abas.find((a) => a.id === atual.ativaId);
    };
    const trocar = (sentido: 1 | -1) => {
      const nasAbas = regiaoDoElemento(document.activeElement) === 'abas-do-terminal';
      const destino = armazem.ativarVizinha(projeto.id, sentido);
      if (destino === null) return;
      // O foco continua onde estava: no terminal (o da aba nova) ou na barra de abas (a aba nova).
      if (nasAbas) pedirFoco({ regiao: 'abas-do-terminal', elemento: `aba:${destino}` });
      else armazem.pedirFoco(destino);
    };
    const desfazer = (['terminal', 'abas-do-terminal'] as const).flatMap((contexto) => [
      registrarAtalho({
        codigo: 'KeyW',
        ctrl: true,
        shift: true,
        contexto,
        acao: () => {
          const ativa = ativaAgora();
          if (ativa) pedirFechar(ativa);
        },
      }),
      registrarAtalho({ codigo: 'PageUp', ctrl: true, contexto, acao: () => trocar(-1) }),
      registrarAtalho({ codigo: 'PageDown', ctrl: true, contexto, acao: () => trocar(1) }),
    ]);
    return () => desfazer.forEach((d) => d());
  }, [armazem, projeto.id, pedirFechar]);

  const pedir = useRef(aoPedirTerminal);
  pedir.current = aoPedirTerminal;
  useEffect(() => {
    if (!__MIMIC_TESTE__) return;
    ganchoTeste.registrarTela((terminalId) => {
      setEscondidoPeloTeste(terminalId === null);
      if (terminalId === null) return;
      pedir.current();
      for (const [projetoId, doProjeto] of armazem.obter().porProjeto) {
        if (doProjeto.abas.some((a) => a.id === terminalId)) armazem.ativar(projetoId, terminalId);
      }
    });
  }, [armazem]);

  const aoFocar = useCallback(() => {
    const pedido = armazem.obter().focoPara;
    if (pedido !== null) armazem.focoEntregue(pedido);
  }, [armazem]);

  const terminalVisivel = visivel && !escondidoPeloTeste;

  return (
    <div className="terminais">
      {naoVoltaram > 0 && !limiteDispensado.has(projeto.id) && (
        <div className="terminal-faixa" data-faixa="limite" role={visivel ? 'status' : undefined}>
          <span className="terminal-faixa__linha">{soAsPrimeirasAbasVoltaram(naoVoltaram)}</span>
          <button type="button" className="botao" data-acao="dispensar-limite" onClick={() => setLimiteDispensado((antes) => new Set(antes).add(projeto.id))}>
            {DISPENSAR}
          </button>
        </div>
      )}
      {abas.length > 0 && <AbasDeTerminal abas={abas} ativaId={ativaId} aoAtivar={ativar} aoFechar={pedirFechar} aoNovo={aoNovoTerminal} />}
      <div className="terminais__corpo">
        {abas.length === 0 && (
          <div className="terminais__vazio">
            <button type="button" className="botao" data-foco="sem-terminal" data-foco-inicial onClick={aoNovoTerminal}>
              {NOVO_TERMINAL_SEM_TERMINAL}
            </button>
          </div>
        )}
        {projetos.flatMap((dono) =>
          (retrato.porProjeto.get(dono.id)?.abas ?? []).map((aba) => (
            <VisaoTerminal
              key={aba.id}
              aba={aba}
              cursor={PALETA[dono.cor].hex}
              visivel={terminalVisivel && dono.id === projeto.id && aba.id === ativaId}
              servicos={servicos}
              focar={retrato.focoPara === aba.id}
              aoFocar={aoFocar}
              aoReiniciar={() => reiniciar(aba.id)}
              aoRetomar={() => retomar(aba.id)}
              aoDispensar={() => armazem.dispensarFaixa(aba.id)}
            />
          )),
        )}
      </div>
      {link && <DicaDoLink link={link} />}
      {fechamento && (
        <Dialogo titulo={CONFIRMAR_ENCERRAR_TERMINAL} focoInicial={cancelarFechamento} devolverFocoA={() => fechamento.origem} aoFechar={() => setFechamento(null)}>
          <div className="dialogo__acoes">
            <button ref={cancelarFechamento} type="button" className="botao" onClick={() => setFechamento(null)}>
              {CANCELAR}
            </button>
            <button
              type="button"
              className="botao botao--primario"
              data-acao="encerrar-terminal"
              onClick={() => {
                const { aba, comFoco } = fechamento;
                setFechamento(null);
                fecharAgora(aba.id, comFoco);
              }}
            >
              {ENCERRAR}
            </button>
          </div>
        </Dialogo>
      )}
      {colagem && (
        <Dialogo titulo={COLAR_VARIAS_LINHAS} focoInicial={cancelarColagem} devolverFocoA={() => colagem.origem} aoFechar={() => responderColagem(false)}>
          <p className="colagem__explicacao">{COLAR_VARIAS_LINHAS_EXPLICACAO}</p>
          {/* O texto entra como texto, nunca como marcação; focável para a rolagem pelo teclado. */}
          <pre className="colagem__texto" aria-label={TEXTO_A_COLAR} tabIndex={0}>
            {colagem.texto.length > LIMITE_DO_TEXTO_MOSTRADO ? `${colagem.texto.slice(0, LIMITE_DO_TEXTO_MOSTRADO)}…` : colagem.texto}
          </pre>
          <div className="dialogo__acoes">
            <button ref={cancelarColagem} type="button" className="botao" onClick={() => responderColagem(false)}>
              {CANCELAR}
            </button>
            <button type="button" className="botao botao--primario" data-acao="colar" onClick={() => responderColagem(true)}>
              {COLAR}
            </button>
          </div>
        </Dialogo>
      )}
    </div>
  );
}

/**
 * A dica do link sob o mouse (R-05.7): o destino real, como texto, e como abrir. Fica junto do ponteiro, dentro da janela;
 * a posição vai pelo CSSOM (a política de conteúdo não aceita estilo em linha). É só do mouse: o link do terminal não recebe foco.
 */
function DicaDoLink({ link }: { link: LinkApontado }) {
  const dica = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const elemento = dica.current;
    if (!elemento) return;
    const margem = 8;
    const x = Math.max(margem, Math.min(link.x + 12, window.innerWidth - elemento.offsetWidth - margem));
    const abaixo = link.y + 18;
    const y = abaixo + elemento.offsetHeight + margem > window.innerHeight ? Math.max(margem, link.y - elemento.offsetHeight - 10) : abaixo;
    elemento.style.setProperty('--dica-x', `${x}px`);
    elemento.style.setProperty('--dica-y', `${y}px`);
  }, [link]);
  // O endereço vem do programa: sem caracteres invisíveis nem de direção (que esconderiam o destino real) e cortado.
  const destino = truncar(limparTitulo(link.url) ?? '', LIMITE_DO_LINK_MOSTRADO);
  return (
    <div ref={dica} className="dica-do-link" role="tooltip">
      <span className="dica-do-link__destino">{destino}</span>
      <span className="dica-do-link__como">{ABRIR_LINK_COM_CTRL_CLIQUE}</span>
    </div>
  );
}
