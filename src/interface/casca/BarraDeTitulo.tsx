import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import iconeDoMimic from '../../../recursos/icone/mimic.svg';
import { corDaBarraDeTitulo } from '../../compartilhado/barra-de-titulo';
import { ADMINISTRADOR, NOME_DO_APLICATIVO, REGIAO_BARRA_DE_TITULO } from '../../compartilhado/textos';
import { Tooltip } from '../comum/Tooltip';
import type { ProjetoNaBarra } from '../estado/contrato';
import './barra-de-titulo.css';

/** R-06.12: o nome do projeto ganha reticências até sobrarem 8 caracteres. */
const CARACTERES_MINIMOS_DO_NOME = 8;

interface Propriedades {
  ativo: ProjetoNaBarra | null;
  administrador: boolean;
  /**
   * O seletor de visão (tarefa 12). Só aparece com projeto ativo e disponível (R-06.12); fica fora da área de arrasto, para
   * o clique não mover a janela (CA-D.4).
   */
  seletor?: ReactNode;
}

/**
 * Barra de título própria (R-06.4, D-076, D-123): ícone, "Mimic" sempre visível, "Administrador" quando o Mimic roda com
 * privilégio (RG-5), o nome do projeto ativo e o seletor de visão. Os controles da janela são os do sistema, desenhados
 * pelo Electron sobre a faixa da direita (`titleBarOverlay`); a barra reserva essa faixa por `env(titlebar-area-*)`.
 * A barra arrasta a janela (`app-region: drag`) na faixa livre de pelo menos 48 px; ícone, nomes e seletor não arrastam.
 * O fundo é `--barra-titulo`, o mesmo hexadecimal que o principal passa aos controles (`corDaBarraDeTitulo`).
 */
export function BarraDeTitulo({ ativo, administrador, seletor }: Propriedades) {
  const barra = useRef<HTMLElement>(null);
  const cor = ativo?.cor ?? null;
  useLayoutEffect(() => {
    // Propriedade pelo CSSOM, não atributo `style`: a política de conteúdo não aceita estilo em linha.
    barra.current?.style.setProperty('--barra-titulo', corDaBarraDeTitulo(cor).fundo);
  }, [cor]);

  const comSeletor = ativo !== null && ativo.estado === 'disponivel' && seletor !== undefined;

  return (
    <header ref={barra} className="barra-de-titulo" aria-label={REGIAO_BARRA_DE_TITULO} data-regiao="barra-de-titulo">
      <div className="barra-de-titulo__identidade" data-parte="identidade">
        <img className="barra-de-titulo__icone sem-arrasto" src={iconeDoMimic} alt="" width={20} height={20} />
        <span className="barra-de-titulo__marca sem-arrasto">{NOME_DO_APLICATIVO}</span>
        {administrador && <span className="barra-de-titulo__administrador sem-arrasto">{ADMINISTRADOR}</span>}
        {ativo && (
          <>
            <span className="barra-de-titulo__separador" aria-hidden="true" />
            <NomeDoProjeto nome={ativo.nome} />
          </>
        )}
      </div>
      <div className="barra-de-titulo__arrasto" data-parte="arrasto" aria-hidden="true" />
      {comSeletor && <div className="barra-de-titulo__seletor sem-arrasto">{seletor}</div>}
    </header>
  );
}

/**
 * Nome do projeto: encolhe com reticências até 8 caracteres (R-06.12). Cortado, mostra o nome completo no `Tooltip` ao
 * passar o mouse ou focar, e só então entra na ordem de tabulação.
 */
function NomeDoProjeto({ nome }: { nome: string }) {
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

  const longo = [...nome].length > CARACTERES_MINIMOS_DO_NOME;
  return (
    <Tooltip texto={nome} ativa={cortado}>
      <span
        ref={elemento}
        className={`barra-de-titulo__projeto sem-arrasto${longo ? ' barra-de-titulo__projeto--longo' : ''}`}
        data-parte="projeto"
        tabIndex={cortado ? 0 : undefined}
      >
        {nome}
      </span>
    </Tooltip>
  );
}
