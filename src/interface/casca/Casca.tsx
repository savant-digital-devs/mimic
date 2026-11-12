import { useEffect, type ReactNode } from 'react';
import iconeDoMimic from '../../../recursos/icone/mimic.svg';
import {
  NOME_DO_APLICATIVO,
  REGIAO_AREA_PRINCIPAL,
  REGIAO_ARVORE,
  REGIAO_BARRA_DE_STATUS,
  REGIAO_BARRA_DE_TITULO,
  REGIAO_PROJETOS,
  tituloDaJanela,
} from '../../compartilhado/textos';
import { registrarAtalho, tratarTecla } from '../atalhos/atalhos';
import { Avisos } from '../avisos/Avisos';
import type { ProjetoNaBarra } from '../estado/contrato';
import { regiaoDoElemento } from '../estado/regiao';
import { useEstadoDaLoja, useLoja } from '../estado/usar-loja';
import { BotaoAbrirProjeto } from './BotaoAbrirProjeto';
import { TelaInicial } from './TelaInicial';
import './casca.css';

interface Propriedades {
  /**
   * A área de terminais da fundação (provisória até a tarefa 12): aparece na área principal enquanto houver terminal
   * criado pela ponte de teste, com ou sem projeto. `null` quando não há nenhum.
   */
  terminaisProvisorios: ReactNode | null;
  /** A caixa de texto de medição do artefato de teste, no pé da janela. */
  caixaDeTeste?: ReactNode;
}

/**
 * A casca do mockup (R-06.5): barra de título (38 px), barra de projetos (54 px), árvore, área principal e barra de status
 * (26 px). Sem projeto ativo, a tela inicial ocupa o lugar da árvore, da área principal e da barra de status. Escuta o
 * teclado da janela para os atalhos (atalhos.ts), põe a cor do projeto ativo no <html> (`data-cor`, que define `--pc`;
 * sem projeto, o neutro de tokens.css) e o título da janela.
 */
export function Casca({ terminaisProvisorios, caixaDeTeste }: Propriedades) {
  const loja = useLoja();
  const estado = useEstadoDaLoja();
  const ativo = estado.projetos.projetos.find((p) => p.id === estado.projetos.ativoId) ?? null;

  const cor = ativo?.cor ?? null;
  useEffect(() => {
    const raiz = document.documentElement;
    if (cor) raiz.dataset['cor'] = cor;
    else delete raiz.dataset['cor'];
  }, [cor]);

  const nome = ativo?.nome ?? null;
  useEffect(() => {
    document.title = tituloDaJanela(nome);
  }, [nome]);

  useEffect(() => {
    const aoTeclar = (evento: KeyboardEvent) => {
      if (tratarTecla(evento, regiaoDoElemento(document.activeElement))) evento.preventDefault();
    };
    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
  }, []);

  useEffect(() => registrarAtalho({ codigo: 'KeyO', ctrl: true, contexto: 'global', acao: () => void loja.abrirProjeto() }), [loja]);

  // R-06.9: cada projeto lembra a região e o elemento em que o foco estava (a tarefa 12 devolve o foco ao trocar).
  useEffect(() => {
    const aoFocar = (evento: FocusEvent) => {
      const projetoId = loja.obter().projetos.ativoId;
      const alvo = evento.target instanceof HTMLElement ? evento.target : null;
      const regiao = regiaoDoElemento(alvo);
      if (projetoId && alvo && regiao) loja.guardarFoco(projetoId, { regiao, elemento: alvo.dataset['foco'] ?? null });
    };
    document.addEventListener('focusin', aoFocar);
    return () => document.removeEventListener('focusin', aoFocar);
  }, [loja]);

  const comArea = ativo !== null || terminaisProvisorios !== null;
  const arvoreVisivel = ativo !== null && ativo.interface.arvore[ativo.interface.visao];

  return (
    <div className="casca">
      <RegiaoDoTitulo ativo={ativo} />
      <div className="casca__corpo">
        <nav className="barra-de-projetos" aria-label={REGIAO_PROJETOS} data-regiao="barra-de-projetos">
          {/* A lista de projetos (ícones, Ctrl+1 a Ctrl+9) é da tarefa 11; "Configurações" entra na fatia 07 (D-104). */}
          <div className="barra-de-projetos__lista" />
          <div className="barra-de-projetos__pe">
            <BotaoAbrirProjeto variante="icone" />
          </div>
        </nav>
        {arvoreVisivel && (
          <aside className="arvore" aria-label={REGIAO_ARVORE} data-regiao="arvore">
            <p className="arvore__rotulo">{ativo.nome}</p>
          </aside>
        )}
        {comArea ? (
          <main className="area-principal" aria-label={REGIAO_AREA_PRINCIPAL} data-regiao={terminaisProvisorios !== null || ativo?.interface.visao === 'terminal' ? 'terminal' : 'editor'}>
            {terminaisProvisorios}
          </main>
        ) : (
          estado.carregado && <TelaInicial />
        )}
      </div>
      {ativo && (
        <footer className="barra-de-status" role="status" aria-label={REGIAO_BARRA_DE_STATUS} data-regiao="barra-de-status">
          <span className="barra-de-status__item">{ativo.caminho}</span>
        </footer>
      )}
      {caixaDeTeste}
      <Avisos />
    </div>
  );
}

/**
 * A região da barra de título como no mockup (ícone, "Mimic" sempre visível, D-076, e o nome do projeto ativo). Os
 * controles da janela, o arrasto, o seletor de visão e o tingimento por `corDaBarraDeTitulo` são da tarefa 10, que troca
 * esta região por `BarraDeTitulo`.
 */
function RegiaoDoTitulo({ ativo }: { ativo: ProjetoNaBarra | null }) {
  return (
    <header className="barra-de-titulo" aria-label={REGIAO_BARRA_DE_TITULO} data-regiao="barra-de-titulo">
      <img className="barra-de-titulo__icone" src={iconeDoMimic} alt="" width={20} height={20} />
      <span className="barra-de-titulo__marca">{NOME_DO_APLICATIVO}</span>
      {ativo && (
        <>
          <span className="barra-de-titulo__separador" aria-hidden="true" />
          <span className="barra-de-titulo__projeto">{ativo.nome}</span>
        </>
      )}
    </header>
  );
}
