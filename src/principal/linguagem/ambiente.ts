// O ambiente dos servidores de linguagem (R-15.4): limpo, por lista do que passa, e não por lista do que sai. Nada do
// Electron, do Node (`NODE_OPTIONS`, `NODE_PATH`), do npm nem do Mimic chega ao servidor, e o PATH é só o do Windows: um
// servidor nunca acha, pelo ambiente, um executável plantado numa pasta de projeto ou no PATH do usuário (CA-15.7).
import { join } from 'node:path';

/** O que o Windows e o Node precisam para rodar; a comparação ignora a caixa, como o Windows. */
const VARIAVEIS_QUE_PASSAM: ReadonlySet<string> = new Set([
  'SYSTEMROOT',
  'SYSTEMDRIVE',
  'WINDIR',
  'TEMP',
  'TMP',
  'USERPROFILE',
  'HOMEDRIVE',
  'HOMEPATH',
  'APPDATA',
  'LOCALAPPDATA',
  'PROGRAMDATA',
  'PROGRAMFILES',
  'USERNAME',
  'COMPUTERNAME',
  'NUMBER_OF_PROCESSORS',
  'PROCESSOR_ARCHITECTURE',
  'PATHEXT',
  'COMSPEC',
]);

/**
 * O ambiente de um servidor. `adicional` é a parte fixa de cada servidor no inventário (nunca vem da interface nem da
 * pasta do projeto) e vence o resto.
 */
export function ambienteDoServidor(base: NodeJS.ProcessEnv, adicional: Readonly<Record<string, string>> = {}): Record<string, string> {
  const ambiente: Record<string, string> = {};
  for (const [nome, valor] of Object.entries(base)) {
    if (valor !== undefined && VARIAVEIS_QUE_PASSAM.has(nome.toUpperCase())) ambiente[nome] = valor;
  }
  const raizDoSistema = base.SystemRoot ?? base.SYSTEMROOT ?? 'C:\\Windows';
  return { ...ambiente, PATH: [join(raizDoSistema, 'System32'), raizDoSistema].join(';'), ...adicional };
}
