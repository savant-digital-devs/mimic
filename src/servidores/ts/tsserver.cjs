/* eslint-disable @typescript-eslint/no-require-imports -- roda no node.exe embutido como CommonJS, copiado sem build */
/* global require, __dirname */
'use strict';
// O tsserver do Mimic em modo restrito (R-15.8, D-085 item 4). O `typescript-language-server` cria o tsserver com `fork` deste
// arquivo (é o `tsserver.path` que o inventário passa), e o `fork` usa o mesmo executável do servidor: o `node.exe` embutido.
//
// Por que um arquivo próprio no lugar do `tsserver.js` do TypeScript: o tsserver carrega as extensões ("plugins") que o
// `tsconfig` do projeto declara, procurando o pacote em `node_modules` a partir da pasta do TypeScript e de cada pasta acima
// dela (a resolução de módulos do Node sobe até a raiz do disco). Nenhuma opção de linha de comando desliga isso: sem
// `--allowLocalPluginLoads` a pasta do projeto não entra na busca, mas uma pasta acima do Mimic (o `node_modules` da pasta do
// usuário, por exemplo) entraria. Sem a função `require` no sistema do TypeScript, o tsserver não carrega extensão nenhuma
// ("Plugins were requested but not running in environment that supports 'require'"): nem do `tsconfig`, nem global, nem as
// que o servidor de linguagem pedisse. É a mesma porta para todas, fechada antes de o tsserver começar.
const { join } = require('node:path');

const pastaDoTypeScript = join(__dirname, '..', '..', 'typescript', 'lib');
// O mesmo módulo que o tsserver carrega (`./typescript.js` da mesma pasta): a mudança vale para ele.
const ts = require(join(pastaDoTypeScript, 'typescript.js'));
ts.sys.require = undefined;
ts.sys.importPlugin = undefined;
require(join(pastaDoTypeScript, 'tsserver.js'));
