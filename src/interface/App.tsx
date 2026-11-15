import { Casca } from './casca/Casca';
import { ganchoTeste } from './terminal/gancho-teste';

/**
 * A janela: a casca (casca/Casca.tsx). A área de terminais mora na visão Terminal do projeto ativo
 * (terminal/AreaDeTerminais.tsx, F-05). No artefato de teste há também uma caixa de texto, usada
 * para medir o atraso das teclas enquanto os terminais trabalham.
 */
export function App() {
  return (
    <Casca
      caixaDeTeste={
        __MIMIC_TESTE__ && (
          <textarea
            className="caixa-de-teste"
            aria-label="Caixa de texto de teste"
            rows={1}
            onKeyDown={(evento) => ganchoTeste.aoTeclaNaCaixa(evento.nativeEvent)}
            onInput={() => ganchoTeste.aoEntradaNaCaixa()}
          />
        )
      }
    />
  );
}
