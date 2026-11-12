import { fotografarProtegidas } from './fotografia-appdata';

/** `globalSetup` do projeto `integracao` do Vitest: falha se algum teste mexeu em %APPDATA%\Mimic, Mimic-dev ou Electron (CA-G.10). */
export default function preparacaoGlobalVitest(): () => void {
  const conferir = fotografarProtegidas();
  return () => {
    const falhas = conferir();
    if (falhas.length > 0) throw new Error(falhas.join('\n'));
  };
}
