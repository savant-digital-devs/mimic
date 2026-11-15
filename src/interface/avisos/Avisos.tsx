import { FECHAR, REGIAO_AVISOS } from '../../compartilhado/textos';
import { useEstadoDaLoja, useLoja } from '../estado/usar-loja';
import './avisos.css';

/**
 * Avisos flutuantes, empilhados no canto inferior direito. Erro (`role="alert"`, marca redonda) fica até "Fechar"; aviso
 * (`role="status"`, marca triangular) sai sozinho no prazo que a loja conta (8 s). O texto vem do principal e aparece
 * sempre como texto. A forma da marca e o papel distinguem os dois, não só a cor (R-06.2).
 */
export function Avisos() {
  const loja = useLoja();
  const { avisos } = useEstadoDaLoja();
  return (
    <section className="avisos" aria-label={REGIAO_AVISOS}>
      {/* Contêiner vivo fixo: existe antes dos avisos, para cada um que entra ser anunciado (o erro também por role="alert"). */}
      <div className="avisos__lista" aria-live="polite" aria-relevant="additions text">
        {avisos.map((aviso) => (
          <div key={aviso.id} className={`aviso aviso--${aviso.nivel}`} role={aviso.nivel === 'erro' ? 'alert' : 'status'}>
            <span className="aviso__marca" aria-hidden="true">
              !
            </span>
            <p className="aviso__texto">{aviso.texto}</p>
            {/* A ação de um aviso criado na interface (R-03.5: "Mostrar no Explorer"); o aviso continua até "Fechar". */}
            {aviso.acao && (
              <button type="button" className="botao aviso__fechar" data-acao="acao-do-aviso" onClick={aviso.acao.executar}>
                {aviso.acao.rotulo}
              </button>
            )}
            <button type="button" className="botao aviso__fechar" onClick={() => void loja.dispensarAviso(aviso.id)}>
              {FECHAR}
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
