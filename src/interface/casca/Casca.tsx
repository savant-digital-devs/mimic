import { useEffect, useRef, type ReactNode } from 'react';
import { tituloDaJanela } from '../../compartilhado/textos';
import { registrarAtalho, tratarTecla } from '../atalhos/atalhos';
import { estadoDaArvore } from '../arvore/fonte-da-arvore';
import { Avisos } from '../avisos/Avisos';
import { estadoDoEditor } from '../editor/fonte-do-editor';
import { regiaoDoElemento } from '../estado/regiao';
import { tamanhoDaFonte } from '../estado/tamanho-da-fonte';
import { useEstadoDaLoja, useLoja } from '../estado/usar-loja';
import { abrirProjetoEFocar } from '../foco/abrir-projeto';
import { acompanharModalidade } from '../foco/modalidade';
import { estadoDoGit } from '../git/fonte-do-git';
import { BarraDeProjetos } from '../projetos/BarraDeProjetos';
import { estadoDosTerminais } from '../terminal/fonte-dos-terminais';
import { AreaPrincipal, useTrocarVisao } from '../visoes/AreaPrincipal';
import { SeletorDeVisao } from '../visoes/SeletorDeVisao';
import { BarraDeStatus } from './BarraDeStatus';
import { BarraDeTitulo } from './BarraDeTitulo';
import { TelaInicial } from './TelaInicial';
import './casca.css';

interface Propriedades {
  /** A caixa de texto de medição do artefato de teste, no pé da janela. */
  caixaDeTeste?: ReactNode;
}

/**
 * A casca do mockup (R-06.5): barra de título (38 px), barra de projetos (54 px), árvore, área principal e barra de status
 * (26 px). Sem projeto ativo, a tela inicial ocupa o lugar da árvore, da área principal e da barra de status. Escuta o
 * teclado da janela para os atalhos (atalhos.ts), põe a cor do projeto ativo no <html> (`data-cor`, que define `--pc`;
 * sem projeto, o neutro de tokens.css) e o título da janela.
 */
export function Casca({ caixaDeTeste }: Propriedades) {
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
    const pararModalidade = acompanharModalidade(window);
    return () => {
      window.removeEventListener('keydown', aoTeclar);
      pararModalidade();
    };
  }, []);

  useEffect(() => registrarAtalho({ codigo: 'KeyO', ctrl: true, contexto: 'global', acao: () => void abrirProjetoEFocar(loja) }), [loja]);

  // R-03.4: o tamanho da fonte gravado vale desde a carga, para o editor e para todo terminal que abrir.
  useEffect(() => tamanhoDaFonte().iniciar(), []);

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

  // D-149: a memória da árvore de um projeto some quando ele sai da barra (fechado ou removido da lista). Aqui, e não na
  // área principal, porque ela sai da tela quando o último projeto fecha; reaberto, o projeto volta com o mesmo id. O mesmo
  // vale para o estado git (F-10), que além disso é pedido para todo projeto que entra na barra: ao trocar de projeto, a
  // barra de status já tem o do novo ativo (CA-10.3).
  const naBarra = useRef<ReadonlySet<string>>(new Set());
  useEffect(() => {
    const agora = new Set(estado.projetos.projetos.map((p) => p.id));
    for (const id of naBarra.current) {
      if (agora.has(id)) continue;
      estadoDaArvore().esquecer(id);
      estadoDoGit().esquecer(id);
      estadoDosTerminais().esquecer(id);
      // As abas do editor do projeto que saiu somem; o principal já soltou os arquivos dele (planos/06-editor-contrato.md).
      estadoDoEditor().esquecer(id);
    }
    for (const id of agora) {
      estadoDoGit().pedir(id);
      // As abas de terminal de todo projeto aberto (F-05): os terminais seguem montados em segundo plano e o ícone do
      // projeto mostra "em execução" (R-01.9); a página pode ter carregado depois de eles existirem.
      estadoDosTerminais().pedir(id);
    }
    naBarra.current = agora;
  }, [estado.projetos]);

  const trocarVisao = useTrocarVisao(ativo);

  return (
    <div className="casca">
      <BarraDeTitulo ativo={ativo} administrador={estado.administrador} seletor={ativo ? <SeletorDeVisao visao={ativo.interface.visao} aoEscolher={trocarVisao} /> : undefined} />
      <div className="casca__corpo">
        <BarraDeProjetos />
        {/* Árvore e área principal com as visões (tarefa 12): visoes/AreaPrincipal.tsx. */}
        {ativo ? <AreaPrincipal ativo={ativo} /> : estado.carregado && <TelaInicial />}
      </div>
      {ativo && <BarraDeStatus ativo={ativo} />}
      {caixaDeTeste}
      <Avisos />
    </div>
  );
}
