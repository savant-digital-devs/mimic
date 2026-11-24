// Servidor de Dockerfile do Mimic (R-15.3, R-15.8, D-265): o `dockerfile-language-server-nodejs` 0.15.0 montado num arquivo só
// (`linguagem/dockerfile.cjs`, scripts/build-servidores.mjs), compartilhado entre os projetos. O `lib/server.js` do pacote já
// cria a conexão e escuta; este arquivo só o carrega. Roda sob o modelo de permissões do Node, como o "web" e o "yaml": sem
// escrita, sem processo filho, lendo só a pasta `linguagem/`. Sem rede: o pacote não importa módulo de rede.
import 'dockerfile-language-server-nodejs/lib/server.js';
