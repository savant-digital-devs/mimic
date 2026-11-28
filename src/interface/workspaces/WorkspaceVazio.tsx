import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { workspaceSemProjetos } from '../../compartilhado/textos';
import type { WorkspaceNaBarra } from '../../compartilhado/projetos/visao';
import { BotaoAbrirProjeto } from '../casca/BotaoAbrirProjeto';
import { configuracoesDoMimic } from '../estado/configuracoes';
import { marcarSeOFocoSai } from '../foco/foco-que-saiu';
import { enderecoDoIcone } from '../icones/catalogo';
import { ganchoTeste } from '../terminal/gancho-teste';
import '../casca/tela-inicial.css';

/**
 * O workspace vazio (F-17, R-17.6): a área principal mostra "<nome> sem projetos" e "Abrir pasta…" (Ctrl+O), com o foco inicial
 * nele; a pasta escolhida pergunta "Adicionar a" com este workspace pré-selecionado. Sem barra de status (a casca não a mostra
 * sem projeto). Desenhada, marca `pronto` no artefato de teste, como a tela inicial: a partida com o workspace vazio ativo
 * termina aqui (CA-17.18).
 */
export function WorkspaceVazio({ workspace }: { workspace: WorkspaceNaBarra }) {
  const botao = useRef<HTMLButtonElement>(null);
  const configuracoes = configuracoesDoMimic();
  const { icones } = useSyncExternalStore(configuracoes.assinar, configuracoes.obter);
  const titulo = workspaceSemProjetos(workspace.nome);

  useEffect(() => {
    botao.current?.focus();
    if (!__MIMIC_TESTE__) return;
    const quadro = requestAnimationFrame(() => ganchoTeste.marcarPronto());
    return () => cancelAnimationFrame(quadro);
    // O foco inicial é o da chegada a este workspace vazio, não o de cada mudança de nome.
  }, [workspace.id]);

  // Saindo da tela com o foco em "Abrir pasta…" (Ctrl+N para um workspace com projetos, o projeto aberto): a área principal que
  // entra no lugar leva o foco ao projeto (R-06.9), em vez de deixá-lo no corpo da página.
  useLayoutEffect(() => {
    const elemento = botao.current;
    return () => marcarSeOFocoSai(elemento);
  }, []);

  return (
    <main className="tela-inicial" aria-label={titulo} data-parte="workspace-vazio" data-cor={workspace.cor}>
      <img className="tela-inicial__icone" src={enderecoDoIcone(workspace.icone, icones)} alt="" draggable={false} width={72} height={72} />
      <h1 className="tela-inicial__titulo">{titulo}</h1>
      <div className="tela-inicial__acoes">
        <BotaoAbrirProjeto ref={botao} variante="primario" />
        <kbd className="atalho" aria-hidden="true">
          Ctrl O
        </kbd>
      </div>
    </main>
  );
}
