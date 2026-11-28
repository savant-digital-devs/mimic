import { forwardRef, useRef, useState, useSyncExternalStore } from 'react';
import { MAIS_MODULOS, REGIAO_MODULOS } from '../../compartilhado/textos';
import { Menu } from '../comum/Menu';
import { Tooltip } from '../comum/Tooltip';
import { IconeDoModulo } from './IconeDoModulo';
import { configurados, MODULOS, moduloAtivo, type Modulo } from './modulos';
import './modulos.css';
import './kaiser-modulo.css';

/** Os módulos que a coluna mostra (os ocultos e os que pedem configuração que não houve ficam de fora). */
export function useModulosVisiveis(): readonly Modulo[] {
  const prontos = useSyncExternalStore(configurados.assinar, configurados.obter);
  return MODULOS.filter((m) => !m.oculto && (!m.requer || prontos.has(m.requer)));
}

interface Propriedades {
  /**
   * R-17.2: quantos módulos ficam à vista; os outros recolhem no menu "Mais módulos" (o último botão). Sem limite, todos.
   * Quem calcula é a coluna, que sabe quanto espaço sobra sem a lista de workspaces ficar abaixo de 2.
   */
  limite?: number;
}

/**
 * D-251, D-279, D-266: os módulos na coluna da esquerda, abaixo dos workspaces (`toolbar` "Módulos", R-17.1), no estilo da
 * Activity Bar do VS Code: ícone de traço, barra de 2 px à esquerda no ativo, selo com número e ponto de atividade.
 */
export const BarraDeModulos = forwardRef<HTMLDivElement, Propriedades>(function BarraDeModulos({ limite }, ref) {
  const ativo = useSyncExternalStore(moduloAtivo.assinar, moduloAtivo.obter);
  // Os selos e o ponto de atividade ainda são de exemplo: só em `npm run dev` (D-279).
  const comSelos = __MIMIC_DEV__;
  const visiveis = useModulosVisiveis();
  const quantos = limite === undefined ? visiveis.length : Math.max(0, Math.min(limite, visiveis.length));
  const aVista = visiveis.slice(0, quantos);
  const recolhidos = visiveis.slice(quantos);
  const botaoDoMais = useRef<HTMLButtonElement>(null);
  const [menuAberto, setMenuAberto] = useState(false);
  const rotuloDoModulo = (modulo: Modulo): string =>
    [modulo.rotulo, comSelos && modulo.selo > 0 ? `${modulo.selo} pendentes` : '', comSelos && modulo.ativo ? 'em execução' : '', modulo.previa ? 'prévia' : ''].filter(Boolean).join(', ');
  return (
    <div ref={ref} className="barra-de-modulos" role="toolbar" aria-orientation="vertical" aria-label={REGIAO_MODULOS}>
      {aVista.map((modulo) => (
        <Tooltip key={modulo.id} texto={modulo.rotulo} detalhes={modulo.previa ? [modulo.detalhe, 'Prévia · dados de exemplo'] : [modulo.detalhe]} lado="direita" fixa>
          <button type="button" className="botao-de-modulo" aria-pressed={ativo === modulo.id} aria-label={rotuloDoModulo(modulo)} data-modulo={modulo.id} onClick={() => moduloAtivo.definir(modulo.id)}>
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
      {recolhidos.length > 0 && (
        <Tooltip texto={MAIS_MODULOS} lado="direita" fixa>
          <button
            ref={botaoDoMais}
            type="button"
            className="botao-de-modulo"
            aria-label={MAIS_MODULOS}
            aria-haspopup="menu"
            aria-expanded={menuAberto}
            data-acao="mais-modulos"
            // O módulo ativo que está recolhido no menu deixa a marca de ativo neste botão.
            data-com-ativo={recolhidos.some((m) => m.id === ativo) || undefined}
            onClick={() => setMenuAberto((aberto) => !aberto)}
          >
            <span className="botao-de-modulo__reticencias" aria-hidden="true">
              ⋯
            </span>
          </button>
        </Tooltip>
      )}
      {menuAberto && botaoDoMais.current && recolhidos.length > 0 && (
        <Menu
          rotulo={MAIS_MODULOS}
          itens={recolhidos.map((m) => ({ id: m.id, rotulo: m.rotulo }))}
          ancora={botaoDoMais.current}
          aoEscolher={(id) => {
            setMenuAberto(false);
            const escolhido = recolhidos.find((m) => m.id === id);
            if (escolhido) moduloAtivo.definir(escolhido.id);
          }}
          aoFechar={() => setMenuAberto(false)}
        />
      )}
    </div>
  );
});
