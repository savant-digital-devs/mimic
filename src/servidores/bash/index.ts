// Servidor de shell do Mimic (R-15.3, R-15.8, D-265): o `bash-language-server` 5.8.1 montado num arquivo só
// (`linguagem/bash.cjs`, scripts/build-servidores.mjs), um processo por projeto. O build troca, dentro do arquivo, os dois
// `.wasm` que o pacote lê do disco (o do analisador `tree-sitter-bash` e o do próprio `web-tree-sitter`) pelos bytes embutidos,
// o `zod` 3 pelo `zod/v3` do `zod` instalado (o 3 tem aviso de segurança sem correção) e o `editorconfig` (que só serve ao shfmt)
// por `sem-editorconfig.ts`. Este arquivo faz o que o `cli.js` faz
// com o comando `start`. Sem processo filho: o ShellCheck e o shfmt não rodam, e a consulta ao `man` também não.
import { listen } from 'bash-language-server/out/cli.js';

listen();
