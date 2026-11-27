import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { CoroaDoKaiser } from '../kaiser/CoroaDoKaiser';
import { painelDoKaiser } from '../kaiser/conversas';
import { moduloAtivo } from '../modulos/modulos';
import { SeletorDeContas } from '../modulos/SeletorDeContas';
import { SeletorDoGithub } from '../modulos/SeletorDoGithub';
import { SinoDeNotificacoes } from '../modulos/SinoDeNotificacoes';
import { pesquisaGlobal } from '../pesquisa/fonte-da-pesquisa';
import iconeDoMimic from '../../../recursos/icone/mimic.svg';
import { corDaBarraDeTitulo } from '../../compartilhado/barra-de-titulo';
import { ADMINISTRADOR, NOME_DO_APLICATIVO, PESQUISAR_NOS_ARQUIVOS, REGIAO_BARRA_DE_TITULO, tituloDaJanela } from '../../compartilhado/textos';
import { Tooltip } from '../comum/Tooltip';
import type { ProjetoNaBarra } from '../estado/contrato';
import { useItemAtivo } from './item-ativo';
import './barra-de-titulo.css';

/** R-06.12: o nome do projeto ganha reticências até sobrarem 8 caracteres. */
const CARACTERES_MINIMOS_DO_NOME = 8;

/**
 * R-06.12, o que a barra corta quando nem as reticências bastam, um nível por passo: no 1 o chip mostra só a task; no 2, só
 * um ícone; no 3 o seletor vira três ícones; no 4 o nome do arquivo ou do terminal some. Antes disso (nível 0) é o próprio
 * layout que encolhe: primeiro o nome do arquivo ou do terminal, depois o do projeto, até 8 caracteres. Sem chip (projeto
 * sem git), os dois primeiros níveis não mudam nada e a medição passa por eles.
 */
const NIVEL_DO_CHIP_SO_COM_A_TASK = 1;
const NIVEL_DO_CHIP_SO_COM_O_ICONE = 2;
const NIVEL_DO_SELETOR_COMPACTO = 3;
const NIVEL_SEM_ITEM = 4;

interface Propriedades {
  ativo: ProjetoNaBarra | null;
  administrador: boolean;
  /**
   * O chip de contexto (F-16), à direita do seletor, cortado conforme o espaço (R-06.12). Como o seletor, só com projeto ativo
   * e disponível, e fora da área de arrasto (CA-D.4).
   */
  chip?: (corte: 'inteiro' | 'so-task' | 'so-icone') => ReactNode;
  /** O texto inteiro do chip: quando muda, a barra mede de novo o que cabe. */
  chaveDoChip?: string;
  /**
   * O seletor de visão (tarefa 12), compacto (três ícones) quando a barra não comporta os nomes. Só aparece com projeto ativo
   * e disponível (R-06.12); fica fora da área de arrasto, para o clique não mover a janela (CA-D.4).
   */
  seletor?: (compacto: boolean) => ReactNode;
}

/**
 * Barra de título própria (R-06.4, D-076, D-123): ícone, "Mimic" sempre visível, "Administrador" quando o Mimic roda com
 * privilégio (RG-5), o nome do projeto ativo, ao lado dele o arquivo ou o terminal ativo (CA-06.10) e o seletor de visão. Os
 * controles da janela são os do sistema, desenhados pelo Electron sobre a faixa da direita (`titleBarOverlay`); a barra
 * reserva essa faixa por `env(titlebar-area-*)`. A barra arrasta a janela (`app-region: drag`) na faixa livre de pelo menos
 * 48 px; ícone, nomes e seletor não arrastam. O fundo é `--barra-titulo`, o mesmo hexadecimal que o principal passa aos
 * controles (`corDaBarraDeTitulo`). O título da janela (R-06.12) sai daqui, do mesmo item que a barra mostra.
 */
export function BarraDeTitulo({ ativo, administrador, seletor, chip, chaveDoChip }: Propriedades) {
  const barra = useRef<HTMLElement>(null);
  const identidade = useRef<HTMLDivElement>(null);
  const cor = ativo?.cor ?? null;
  useLayoutEffect(() => {
    // Propriedade pelo CSSOM, não atributo `style`: a política de conteúdo não aceita estilo em linha.
    barra.current?.style.setProperty('--barra-titulo', corDaBarraDeTitulo(cor).fundo);
  }, [cor]);

  const item = useItemAtivo(ativo).nome;
  const nome = ativo?.nome ?? null;
  useEffect(() => {
    document.title = tituloDaJanela(nome, item);
  }, [nome, item]);

  // D-254: o seletor de visão foi para a barra de status; o chip continua aqui, com projeto disponível.
  const comSeletor = ativo !== null && ativo.estado === 'disponivel' && seletor !== undefined;
  const comChip = ativo !== null && ativo.estado === 'disponivel';

  // A largura da barra e o que ela mostra decidem o nível: a cada mudança, a conta recomeça do zero (o mesmo método da
  // barra de status, D-180). Não coube quando o último elemento da identidade passa da caixa dela: os nomes já estão no
  // mínimo e não há mais o que encolher. Mede o elemento, e não a rolagem da caixa: a dica aberta de um nome cortado fica
  // para fora dela e não pode contar como falta de espaço.
  const kaiserAberto = useSyncExternalStore(painelDoKaiser.assinar, () => painelDoKaiser.obter().aberto);
  const [nivel, setNivel] = useState(0);
  const [largura, setLargura] = useState(0);
  useLayoutEffect(() => {
    const elemento = barra.current;
    if (!elemento) return;
    const observador = new ResizeObserver(() => setLargura(elemento.clientWidth));
    observador.observe(elemento);
    return () => observador.disconnect();
  }, []);
  // As fontes embutidas chegam depois do primeiro desenho e mudam a largura dos nomes sem mudar a da barra: mede de novo.
  const [fontes, setFontes] = useState(false);
  useEffect(() => {
    let vivo = true;
    void document.fonts.ready.then(() => {
      if (vivo) setFontes(true);
    });
    return () => {
      vivo = false;
    };
  }, []);
  const conteudo = `${largura}|${fontes}|${ativo?.id ?? ''}|${nome ?? ''}|${item ?? ''}|${administrador}|${comSeletor}|${chaveDoChip ?? ''}`;
  const medido = useRef(conteudo);
  useLayoutEffect(() => {
    const caixa = identidade.current;
    if (!caixa) return;
    if (medido.current !== conteudo) {
      medido.current = conteudo;
      if (nivel !== 0) {
        setNivel(0);
        return;
      }
    }
    if (nivel >= NIVEL_SEM_ITEM) return;
    // Não coube: corta mais um passo e a medição se repete antes de a tela ser pintada.
    const ultimo = caixa.lastElementChild;
    if (ultimo && ultimo.getBoundingClientRect().right > caixa.getBoundingClientRect().right + 0.5) setNivel(nivel + 1);
  });

  const mostrarItem = ativo !== null && item !== null && nivel < NIVEL_SEM_ITEM;
  const pesquisavel = ativo !== null && ativo.estado === 'disponivel';
  const abrirPesquisa = () => {
    if (ativo) pesquisaGlobal().abrir({ id: ativo.id, pastaId: ativo.pastaId });
  };

  return (
    <header ref={barra} className="barra-de-titulo" aria-label={REGIAO_BARRA_DE_TITULO} data-regiao="barra-de-titulo" data-nivel={nivel}>
      <div ref={identidade} className="barra-de-titulo__identidade" data-parte="identidade">
        <img className="barra-de-titulo__icone sem-arrasto" src={iconeDoMimic} alt="" width={24} height={24} />
        <span className="barra-de-titulo__marca sem-arrasto">{NOME_DO_APLICATIVO}</span>
        {administrador && <span className="barra-de-titulo__administrador sem-arrasto">{ADMINISTRADOR}</span>}
      </div>
      {/* D-254: o projeto (e o arquivo ou terminal ativo) no centro da barra. D-286: é também a barra de pesquisa: o clique
          em qualquer ponto dela abre a pesquisa global sobre a janela (a do Spotlight, D-276), como o Ctrl+P. */}
      <div
        className={pesquisavel ? 'barra-de-titulo__centro barra-de-titulo__centro--pesquisa sem-arrasto' : 'barra-de-titulo__centro'}
        data-parte="centro"
        onClick={pesquisavel ? abrirPesquisa : undefined}
      >
        {ativo && (
          <>
            {pesquisavel && (
              <button type="button" className="barra-de-titulo__lupa" aria-label={`${PESQUISAR_NOS_ARQUIVOS} (Ctrl+P)`}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
                  <circle cx="11" cy="11" r="6" />
                  <path d="M20 20l-4.2-4.2" />
                </svg>
              </button>
            )}
            <span className="barra-de-titulo__ponto" aria-hidden="true" />
            <NomeCortavel nome={ativo.nome} parte="projeto" longo={[...ativo.nome].length > CARACTERES_MINIMOS_DO_NOME} />
            {mostrarItem && (
              <>
                <span className="barra-de-titulo__barra" aria-hidden="true">
                  /
                </span>
                <NomeCortavel nome={item} parte="item" longo />
              </>
            )}
            {pesquisavel && (
              <kbd className="barra-de-titulo__atalho-pesquisa" aria-hidden="true">
                Ctrl P
              </kbd>
            )}
          </>
        )}
      </div>
      <div className="barra-de-titulo__direita" data-parte="arrasto">
        {/* D-259: o Kaiser, agente principal do Mimic, sempre à mão: abre "Perguntar ao Kaiser" sobre o projeto. */}
        {comChip && ativo && (
          <button type="button" className="botao-kaiser sem-arrasto" onClick={() => painelDoKaiser.alternar()} aria-pressed={kaiserAberto} aria-label="Conversa com o Kaiser (Ctrl+I)" title="Conversa com o Kaiser (Ctrl+I)">
            <span className="botao-kaiser__coroa" aria-hidden="true">
              <CoroaDoKaiser tamanho={18} />
            </span>
            Kaiser
          </button>
        )}
        {/* D-266: troca rápida de conta (Claude, Codex, Grok...) e o consumo (protótipo, só em dev). */}
        {/* D-277: as contas são reais e valem também no executável. */}
        {comChip && <SeletorDeContas aoGerenciarContas={() => moduloAtivo.definir('consumo')} />}
        {/* D-285: as contas do GitHub (as do `gh`) ao lado das de IA. */}
        {comChip && <SeletorDoGithub projeto={ativo ? { id: ativo.id, nome: ativo.nome } : null} aoGerenciar={() => moduloAtivo.definir('consumo')} />}
        {comSeletor && <div className="barra-de-titulo__seletor sem-arrasto">{seletor(nivel >= NIVEL_DO_SELETOR_COMPACTO)}</div>}
        {comChip && chip && (
          <div className="barra-de-titulo__chip sem-arrasto">{chip(nivel >= NIVEL_DO_CHIP_SO_COM_O_ICONE ? 'so-icone' : nivel >= NIVEL_DO_CHIP_SO_COM_A_TASK ? 'so-task' : 'inteiro')}</div>
        )}
        {/* D-266: o sino de notificações (protótipo, só em dev). */}
        {__MIMIC_DEV__ && <SinoDeNotificacoes />}
      </div>
    </header>
  );
}

/**
 * Um nome da barra (o do projeto, ou o do arquivo ou terminal ativo) que encolhe com reticências (R-06.12). Cortado, mostra
 * o nome completo no `Tooltip` ao passar o mouse ou focar, e só então entra na ordem de tabulação. `longo` desligado é o
 * nome do projeto de até 8 caracteres, que nunca é cortado.
 */
function NomeCortavel({ nome, parte, longo }: { nome: string; parte: 'projeto' | 'item'; longo: boolean }) {
  const elemento = useRef<HTMLSpanElement>(null);
  const [cortado, setCortado] = useState(false);

  useLayoutEffect(() => {
    const alvo = elemento.current;
    if (!alvo) return;
    const medir = () => setCortado(alvo.scrollWidth > alvo.clientWidth);
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(alvo);
    return () => observador.disconnect();
  }, [nome]);

  return (
    <Tooltip texto={nome} ativa={cortado}>
      <span
        ref={elemento}
        className={`barra-de-titulo__${parte} sem-arrasto${longo ? ` barra-de-titulo__${parte}--longo` : ''}`}
        data-parte={parte}
        tabIndex={cortado ? 0 : undefined}
      >
        {nome}
      </span>
    </Tooltip>
  );
}
