// O lugar do `@prisma/config` dentro de `linguagem/prisma.cjs` (D-265): o build troca o pacote por este arquivo. O pacote
// original carrega o `prisma.config.ts` da pasta do projeto pelo `jiti`, ou seja, executa código do projeto; o servidor de
// Prisma do Mimic nunca lê essa configuração, e o esquema vem do texto aberto (e dos outros `.prisma` da pasta).
export function loadConfigFromFile(): Promise<{ config: undefined; error: { _tag: 'ConfigFileNotFound' }; resolvedPath: string }> {
  return Promise.resolve({ config: undefined, error: { _tag: 'ConfigFileNotFound' }, resolvedPath: 'prisma.config.ts' });
}
