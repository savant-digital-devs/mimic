import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { app } from 'electron';
import { lerConfiguracaoDeTeste } from '../arquivos/configuracao-de-teste';
import { resolverPastaDeDados, type ConfiguracaoDeTeste } from './escolher-pasta-de-dados';

/** Subpasta dos arquivos do produto (projetos, configurações, janela) dentro da pasta de dados. */
export function pastaDosArquivosDoProduto(pastaDados: string): string {
  return join(pastaDados, 'dados');
}

/**
 * Define a pasta de dados do ambiente e aponta `userData`, `sessionData` e `crashDumps` do Electron para dentro dela. Tem de
 * rodar antes do `ready` e antes de pedir a trava de instância (a trava é por `userData`). Devolve a pasta.
 * Uso diário: `%APPDATA%\Mimic`; desenvolvimento: `%APPDATA%\Mimic-dev`; teste: a pasta temporária de `MIMIC_PASTA_DADOS` (sem ela o artefato de teste sai com erro)
 * (a variável só vale no artefato de teste e em desenvolvimento; no uso diário só vale o arquivo ao lado do executável).
 */
export function prepararPastaDeDados(): string {
  // O arquivo de configuração ao lado do executável só existe na cópia sob teste; em desenvolvimento ele não vale.
  let configuracaoDeTeste: ConfiguracaoDeTeste | undefined;
  try {
    configuracaoDeTeste = __MIMIC_DEV__ ? undefined : lerConfiguracaoDeTeste(dirname(process.execPath));
  } catch (erro) {
    console.error(erro instanceof Error ? erro.message : erro);
    process.exit(2);
  }
  const resolvida = resolverPastaDeDados({
    teste: __MIMIC_TESTE__,
    desenvolvimento: __MIMIC_DEV__,
    env: process.env,
    configuracaoDeTeste,
    appData: app.getPath('appData'),
  });
  if (resolvida.tipo === 'recusa') {
    // Antes de tocar qualquer pasta de dados e antes de pedir a trava de instância.
    console.error(resolvida.motivo);
    process.exit(2);
  }
  const pastaDados = resolvida.pasta;
  mkdirSync(pastaDosArquivosDoProduto(pastaDados), { recursive: true });
  app.setPath('userData', pastaDados);
  app.setPath('sessionData', join(pastaDados, 'sessao'));
  app.setPath('crashDumps', join(pastaDados, 'quedas'));
  return pastaDados;
}
