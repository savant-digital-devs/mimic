// Servidor de Prisma do Mimic (R-15.3, R-15.8, D-265): o `@prisma/language-server` 31.13.0 montado num arquivo só
// (`linguagem/prisma.cjs`, scripts/build-servidores.mjs), um processo por projeto, com `--stdio`. O build troca o
// `@prisma/config` por `sem-configuracao.ts` (o pacote executaria o `prisma.config.ts` do projeto) e embute o `.wasm` do
// validador e do formatador do Prisma, que o pacote lê do disco. O pacote escreve `console.debug` na saída padrão, que aqui é
// o canal do protocolo: os três métodos que ele não redireciona viram nada, e `log` e `error` ele mesmo manda ao cliente.
import { startServer } from '@prisma/language-server';

console.debug = (): void => undefined;
console.info = (): void => undefined;
console.warn = (): void => undefined;

startServer();
