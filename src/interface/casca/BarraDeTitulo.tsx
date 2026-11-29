import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { moduloAtivo } from '../modulos/modulos';
import { SeletorDeContas } from '../modulos/SeletorDeContas';
import { NotificacaoDeRevisao, notificacoesDeRevisao } from '../modulos/NotificacaoDeRevisao';
import { SinoDeNotificacoes } from '../notificacoes/SinoDeNotificacoes';
import { corDaBarraDeTitulo } from '../../compartilhado/barra-de-titulo';
import { ADMINISTRADOR, MARCA_DA_BARRA_DE_TITULO, REGIAO_BARRA_DE_TITULO, tituloDaJanela } from '../../compartilhado/textos';
import { Tooltip } from '../comum/Tooltip';
import type { ProjetoNaBarra } from '../estado/contrato';
import type { WorkspaceNaBarra } from '../../compartilhado/projetos/visao';
import { useItemAtivo } from './item-ativo';
import './barra-de-titulo.css';

/** R-06.12: o nome do projeto ganha reticências até sobrarem 8 caracteres. */
const CARACTERES_MINIMOS_DO_NOME = 8;

/**
 * R-06.12 (alterada por F-17), o que a barra corta quando nem as reticências bastam, um nível por passo: no 1 o chip mostra só
 * a task; no 2, só um ícone; no 3 as contas de IA saem; no 4, o sino (F-18, sempre presente até aqui); no 5 o seletor vira três ícones; no 6 o nome do arquivo
 * ou do terminal some. Antes disso (nível 0) é o próprio layout que encolhe: primeiro o nome do arquivo ou do terminal, depois
 * o do projeto, até 8 caracteres. "Mimic Labs" nunca encolhe (R-17.3). Sem chip (projeto sem git), os primeiros níveis não
 * mudam nada e a medição passa por eles.
 */
const NIVEL_DO_CHIP_SO_COM_A_TASK = 1;
const NIVEL_DO_CHIP_SO_COM_O_ICONE = 2;
const NIVEL_SEM_CONTAS = 3;
const NIVEL_SEM_SINO = 4;
const NIVEL_DO_SELETOR_COMPACTO = 5;
const NIVEL_SEM_ITEM = 6;

interface Propriedades {
  ativo: ProjetoNaBarra | null;
  /**
   * F-17: o workspace ativo; `null` sem workspace. O nome entra no título da janela com o workspace vazio (R-17.3); a cor e o
   * tema dele tingem a barra (R-17.16), como os controles da janela.
   */
  workspace?: Pick<WorkspaceNaBarra, 'nome' | 'cor' | 'tema'> | null;
  /** F-17 (R-17.3): clicar no nome do projeto abre o seletor de projetos (R-17.4). */
  aoEscolherProjeto?: () => void;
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
 * Barra de título própria (R-06.4, D-123; F-17, R-17.3): "Mimic Labs" à esquerda, sempre visível e sem encolher (no lugar do
 * ícone e de "Mimic" da D-076), "Administrador" quando o Mimic roda com privilégio (RG-5), o nome do projeto ativo (um botão
 * que abre o seletor de projetos), ao lado dele o arquivo ou o terminal ativo (CA-06.10) e o seletor de visão. Os
 * controles da janela são os do sistema, desenhados pelo Electron sobre a faixa da direita (`titleBarOverlay`); a barra
 * reserva essa faixa por `env(titlebar-area-*)`. A barra arrasta a janela (`app-region: drag`) na faixa livre de pelo menos
 * 48 px; marca, nomes e seletor não arrastam. O fundo é `--barra-titulo`, o mesmo hexadecimal que o principal passa aos
 * controles (`corDaBarraDeTitulo`, pela cor e pelo tema do workspace ativo, R-17.16). O título da janela (R-17.3) sai daqui, do mesmo item que a barra mostra; o principal o
 * recebe como título da janela do Windows.
 */
export function BarraDeTitulo({ ativo, workspace = null, aoEscolherProjeto, administrador, seletor, chip, chaveDoChip }: Propriedades) {
  const barra = useRef<HTMLElement>(null);
  const identidade = useRef<HTMLDivElement>(null);
  const direita = useRef<HTMLDivElement>(null);
  const cor = workspace?.cor ?? null;
  const tema = workspace?.tema ?? 'padrao';
  useLayoutEffect(() => {
    // Propriedade pelo CSSOM, não atributo `style`: a política de conteúdo não aceita estilo em linha.
    barra.current?.style.setProperty('--barra-titulo', corDaBarraDeTitulo(cor, tema).fundo);
  }, [cor, tema]);

  const item = useItemAtivo(ativo).nome;
  const nome = ativo?.nome ?? null;
  const nomeDoWorkspace = workspace?.nome ?? null;
  useEffect(() => {
    document.title = tituloDaJanela(nomeDoWorkspace, nome, item);
  }, [nomeDoWorkspace, nome, item]);

  // D-254: o seletor de visão foi para a barra de status; o chip continua aqui, com projeto disponível.
  const comSeletor = ativo !== null && ativo.estado === 'disponivel' && seletor !== undefined;
  const comChip = ativo !== null && ativo.estado === 'disponivel';

  // A largura da barra e o que ela mostra decidem o nível: a cada mudança, a conta recomeça do zero (o mesmo método da
  // barra de status, D-180). Não coube quando o último elemento da identidade passa da caixa dela, ou quando o último da
  // direita passa da área livre antes dos controles da janela: os nomes já estão no mínimo e não há mais o que encolher.
  // Mede o elemento, e não a rolagem da caixa: a dica aberta de um nome cortado fica para fora dela e não pode contar como
  // falta de espaço.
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
    const elemento = barra.current;
    if (!caixa || !elemento) return;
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
    const naoCoubeNaIdentidade = ultimo !== null && ultimo.getBoundingClientRect().right > caixa.getBoundingClientRect().right + 0.5;
    const limite = elemento.getBoundingClientRect().right - (Number.parseFloat(getComputedStyle(elemento).paddingRight) || 0);
    const ultimoDaDireita = direita.current?.lastElementChild ?? null;
    const naoCoubeNaDireita = ultimoDaDireita !== null && ultimoDaDireita.getBoundingClientRect().right > limite + 0.5;
    if (naoCoubeNaIdentidade || naoCoubeNaDireita) setNivel(nivel + 1);
  });

  const mostrarItem = ativo !== null && item !== null && nivel < NIVEL_SEM_ITEM;

  return (
    <header ref={barra} className="barra-de-titulo" aria-label={REGIAO_BARRA_DE_TITULO} data-regiao="barra-de-titulo" data-nivel={nivel}>
      <div ref={identidade} className="barra-de-titulo__identidade" data-parte="identidade">
        <span className="barra-de-titulo__marca sem-arrasto">{MARCA_DA_BARRA_DE_TITULO}</span>
        {administrador && <span className="barra-de-titulo__administrador sem-arrasto">{ADMINISTRADOR}</span>}
      </div>
      {/* D-254: o projeto (e o arquivo ou terminal ativo) no centro da barra. D-294: só o nome, sem a pesquisa (Ctrl+P). */}
      <div className="barra-de-titulo__centro" data-parte="centro">
        {ativo && (
          <>
            <span className="barra-de-titulo__ponto" aria-hidden="true" />
            <NomeCortavel nome={ativo.nome} parte="projeto" longo={[...ativo.nome].length > CARACTERES_MINIMOS_DO_NOME} aoClicar={aoEscolherProjeto} />
            {mostrarItem && (
              <>
                <span className="barra-de-titulo__barra" aria-hidden="true">
                  /
                </span>
                <NomeCortavel nome={item} parte="item" longo />
              </>
            )}
          </>
        )}
      </div>
      <div ref={direita} className="barra-de-titulo__direita" data-parte="arrasto">
        {/* D-294: o Kaiser fica só na barra lateral (D-262), sem botão aqui. */}
        {/* D-266: troca rápida de conta (Claude, Codex, Grok...) e o consumo. D-277: as contas são reais e valem no executável. */}
        {/* F-17: as contas e o sino entram na ordem de corte depois do chip. */}
        {comChip && nivel < NIVEL_SEM_CONTAS && <SeletorDeContas aoGerenciarContas={() => moduloAtivo.definir('consumo')} />}
        {comSeletor && <div className="barra-de-titulo__seletor sem-arrasto">{seletor(nivel >= NIVEL_DO_SELETOR_COMPACTO)}</div>}
        {comChip && chip && (
          <div className="barra-de-titulo__chip sem-arrasto">{chip(nivel >= NIVEL_DO_CHIP_SO_COM_O_ICONE ? 'so-icone' : nivel >= NIVEL_DO_CHIP_SO_COM_A_TASK ? 'so-task' : 'inteiro')}</div>
        )}
        {/* F-18 (D-316): o sino de notificações, sempre (também sem projeto), cortado no seu nível. */}
        {nivel < NIVEL_SEM_SINO && <SinoDeNotificacoes />}
      </div>
      {/* D-266: o aviso de resposta a uma revisão continua protótipo, só em dev; fora da direita, que a barra mede. */}
      {__MIMIC_DEV__ && (
        <NotificacaoDeRevisao
          aoVer={() => {
            notificacoesDeRevisao.fechar();
            moduloAtivo.definir('revisao');
          }}
          aoAutomatizar={() => notificacoesDeRevisao.fechar()}
          aoFechar={() => notificacoesDeRevisao.fechar()}
        />
      )}
    </header>
  );
}

/**
 * Um nome da barra (o do projeto, ou o do arquivo ou terminal ativo) que encolhe com reticências (R-06.12). Cortado, mostra
 * o nome completo no `Tooltip` ao passar o mouse ou focar, e só então entra na ordem de tabulação. `longo` desligado é o
 * nome do projeto de até 8 caracteres, que nunca é cortado. Com `aoClicar` (o nome do projeto, R-17.3), o nome é um botão que
 * abre o seletor de projetos, sempre na tabulação.
 */
function NomeCortavel({ nome, parte, longo, aoClicar }: { nome: string; parte: 'projeto' | 'item'; longo: boolean; aoClicar?: (() => void) | undefined }) {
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

  const texto = (
    <span
      ref={elemento}
      className={`barra-de-titulo__${parte} sem-arrasto${longo ? ` barra-de-titulo__${parte}--longo` : ''}`}
      data-parte={parte}
      tabIndex={cortado && aoClicar === undefined ? 0 : undefined}
    >
      {nome}
    </span>
  );
  return (
    <Tooltip texto={nome} ativa={cortado}>
      {aoClicar === undefined ? (
        texto
      ) : (
        <button type="button" className="barra-de-titulo__nome-botao sem-arrasto" aria-haspopup="listbox" data-acao="seletor-de-projetos" onClick={aoClicar}>
          {texto}
        </button>
      )}
    </Tooltip>
  );
}
