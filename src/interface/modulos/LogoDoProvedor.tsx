// D-280: o logo de verdade de cada provedor de IA (Claude e Codex), no lugar da sigla. Origem e licença em marcas/ORIGEM.md.
import type { IdDoProvedor } from './contas-dados';
import logoDoClaude from './marcas/claude.svg';
import logoDoCodex from './marcas/codex.svg';

const LOGOS: Readonly<Record<IdDoProvedor, string>> = { claude: logoDoClaude, codex: logoDoCodex };

export function LogoDoProvedor({ provedor }: { provedor: IdDoProvedor }) {
  return (
    <span className="conta-logo" data-provedor={provedor} aria-hidden="true">
      <img className="conta-logo__imagem" src={LOGOS[provedor]} alt="" draggable={false} />
    </span>
  );
}
