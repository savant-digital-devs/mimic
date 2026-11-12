import { app } from 'electron';
import { deveRecusarDepuracao } from './opcoes-de-depuracao';

// Importado em primeiro lugar por index.ts: roda antes de qualquer outro módulo do principal e antes do `ready`.
// Sem as travas do executável (D-098), a recusa é do código: opção de depuração no artefato de uso diário encerra o processo.
if (deveRecusarDepuracao({ teste: __MIMIC_TESTE__, desenvolvimento: __MIMIC_DEV__, argv: process.argv, execArgv: process.execArgv })) {
  app.exit(3);
}
