import { ATALHO_CONFIGURACOES, CONFIGURACOES } from '../../compartilhado/textos';
import { Tooltip } from '../comum/Tooltip';
import { useLoja } from '../estado/usar-loja';
import { abrirConfiguracoes } from './abrir-configuracoes';

/**
 * "Configurações" no pé da barra de projetos (R-07.1; o segundo `.ib` do `.foot` no mockup), sempre visível: abre as
 * configurações do Mimic. A engrenagem é só desenho; o nome e o atalho (Ctrl+vírgula) vão na dica e para o leitor de tela.
 */
export function BotaoConfiguracoes() {
  const loja = useLoja();
  return (
    <Tooltip texto={CONFIGURACOES} atalho={ATALHO_CONFIGURACOES} lado="direita">
      <button type="button" className="botao botao--icone" aria-label={CONFIGURACOES} aria-keyshortcuts="Control+," data-acao="configuracoes" onClick={() => abrirConfiguracoes(loja)}>
        <span aria-hidden="true">⚙</span>
      </button>
    </Tooltip>
  );
}
