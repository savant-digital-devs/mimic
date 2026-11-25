import { useSyncExternalStore } from 'react';
import { Tooltip } from '../comum/Tooltip';
import { IconeDoModulo } from './IconeDoModulo';
import { configurados, MODULOS, moduloAtivo } from './modulos';
import './modulos.css';
import './kaiser-modulo.css';

/**
 * D-251, D-279: os módulos na barra lateral, abaixo dos projetos, no estilo da Activity Bar do VS Code: ícone de
 * traço, barra de 2 px à esquerda no ativo, selo com número e ponto de atividade.
 */
export function BarraDeModulos() {
  const ativo = useSyncExternalStore(moduloAtivo.assinar, moduloAtivo.obter);
  const prontos = useSyncExternalStore(configurados.assinar, configurados.obter);
  // Os selos e o ponto de atividade ainda são de exemplo: só em `npm run dev` (D-279).
  const comSelos = __MIMIC_DEV__;
  const visiveis = MODULOS.filter((m) => !m.oculto && (!m.requer || prontos.has(m.requer)));
  return (
    <div className="barra-de-modulos" role="toolbar" aria-orientation="vertical" aria-label="Módulos">
      {visiveis.map((modulo) => (
        <Tooltip key={modulo.id} texto={modulo.rotulo} detalhes={modulo.previa ? [modulo.detalhe, 'Prévia · dados de exemplo'] : [modulo.detalhe]} lado="direita" fixa>
          <button
            type="button"
            className="botao-de-modulo"
            aria-pressed={ativo === modulo.id}
            aria-label={[modulo.rotulo, comSelos && modulo.selo > 0 ? `${modulo.selo} pendentes` : "", comSelos && modulo.ativo ? "em execução" : "", modulo.previa ? "prévia" : ""].filter(Boolean).join(", ")}
            data-modulo={modulo.id}
            onClick={() => moduloAtivo.definir(modulo.id)}
          >
            <IconeDoModulo id={modulo.id} />
            {comSelos && modulo.selo > 0 && (
              <span className="botao-de-modulo__selo" aria-hidden="true">
                {modulo.selo}
              </span>
            )}
            {comSelos && modulo.ativo && <span className="botao-de-modulo__ponto" aria-hidden="true" />}
          </button>
        </Tooltip>
      ))}
    </div>
  );
}
