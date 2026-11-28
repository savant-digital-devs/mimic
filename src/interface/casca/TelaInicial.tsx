import { useEffect, useRef } from 'react';
import iconeDoMimic from '../../../recursos/icone/mimic.svg';
import { ABRA_UMA_PASTA, REGIAO_TELA_INICIAL } from '../../compartilhado/textos';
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
