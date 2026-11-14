import { caractereInvisivel } from '../../compartilhado/textos';
import { partesDoNome } from './nome-visivel';
import './nome-do-item.css';

/** R-02.12: o nome é sempre texto (nunca HTML); o invisível aparece como marcador e é lido pelo código. */
export function NomeDoItem({ nome }: { nome: string }) {
  return (
    <span className="nome-do-item">
      {partesDoNome(nome).map((parte, posicao) =>
        parte.tipo === 'texto' ? (
          parte.texto
        ) : (
          <span key={posicao}>
            <span className="nome-do-item__marcador" aria-hidden="true">
              {parte.simbolo}
            </span>
            <span className="nome-do-item__leitor">{caractereInvisivel(parte.codigo)}</span>
          </span>
        ),
      )}
    </span>
  );
}
