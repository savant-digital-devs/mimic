import { useEffect, useLayoutEffect, useRef } from 'react';
import iconeDoMimic from '../../../recursos/icone/mimic.svg';
import { ABRA_UMA_PASTA, REGIAO_TELA_INICIAL } from '../../compartilhado/textos';
import { marcarSeOFocoSai } from '../foco/foco-que-saiu';
import { ganchoTeste } from '../terminal/gancho-teste';
import { BotaoAbrirProjeto } from './BotaoAbrirProjeto';
import './tela-inicial.css';

/**
 * Tela inicial, sem projeto (mockup "Tela inicial, sem projeto"): o ícone, "Abra uma pasta para começar" e "Abrir pasta…" (R-17.6: também com todos os workspaces fechados)
 * com o atalho. Ao aparecer, o foco vai para "Abrir pasta…" (D-104). Desenhada, marca `pronto` no artefato de teste.
 */
export function TelaInicial() {
  const botao = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    botao.current?.focus();
    if (!__MIMIC_TESTE__) return;
    // O quadro seguinte ao da montagem é o primeiro com a tela pintada.
    const quadro = requestAnimationFrame(() => ganchoTeste.marcarPronto());
    return () => cancelAnimationFrame(quadro);
  }, []);

  // Saindo da tela com o foco em "Abrir pasta…" (Ctrl+N para um workspace com projetos, o projeto aberto): a área principal que
  // entra no lugar leva o foco ao projeto (R-06.9), em vez de deixá-lo no corpo da página.
  useLayoutEffect(() => {
    const elemento = botao.current;
    return () => marcarSeOFocoSai(elemento);
  }, []);

  return (
    <main className="tela-inicial" aria-label={REGIAO_TELA_INICIAL}>
      <img className="tela-inicial__icone" src={iconeDoMimic} alt="" width={72} height={72} />
      <h1 className="tela-inicial__titulo">{ABRA_UMA_PASTA}</h1>
      <div className="tela-inicial__acoes">
        <BotaoAbrirProjeto ref={botao} variante="primario" />
        <kbd className="atalho" aria-hidden="true">
          Ctrl O
        </kbd>
      </div>
    </main>
  );
}
