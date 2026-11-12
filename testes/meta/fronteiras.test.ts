import { resolve } from 'node:path';
import { Linter } from 'eslint';
import { describe, expect, it } from 'vitest';
// @ts-expect-error o arquivo de configuração do ESLint é JavaScript sem declaração de tipos
import configuracao from '../../eslint.config.js';

const linter = new Linter({ configType: 'flat', cwd: resolve('.') });
function importsProibidos(texto: string, arquivo: string): string[] {
  return linter
    .verify(texto, configuracao, { filename: resolve(arquivo) })
    .filter((m) => m.ruleId === 'no-restricted-imports')
    .map((m) => m.message);
}

describe('fronteiras de importação entre camadas', () => {
  it('compartilhado não importa principal nem interface', () => {
    expect(importsProibidos("import { x } from '../principal/dados/esquemas';\nexport { x };", 'src/compartilhado/intruso.ts')).toHaveLength(1);
    expect(importsProibidos("import { x } from '../../interface/app';\nexport { x };", 'src/compartilhado/projetos/intruso.ts')).toHaveLength(1);
    expect(importsProibidos("import { x } from '../estilo/tokens';\nexport { x };", 'src/compartilhado/projetos/ok.ts')).toHaveLength(0);
  });

  it('interface não importa principal', () => {
    expect(importsProibidos("import { x } from '../../principal/dados/esquemas';\nexport { x };", 'src/interface/estilo/intruso.ts')).toHaveLength(1);
    expect(importsProibidos("import { x } from '../../compartilhado/canais';\nexport { x };", 'src/interface/estilo/ok.ts')).toHaveLength(0);
  });

  it('sonda só importa compartilhado e verificar-pasta', () => {
    expect(importsProibidos("import { x } from '../principal/dados/esquemas';\nexport { x };", 'src/sonda/intruso.ts')).toHaveLength(1);
    expect(importsProibidos("import { x } from '../interface/app';\nexport { x };", 'src/sonda/intruso.ts')).toHaveLength(1);
    expect(importsProibidos("import { x } from '../compartilhado/erros';\nexport { x };", 'src/sonda/ok.ts')).toHaveLength(0);
    expect(importsProibidos("import { x } from '../principal/arquivos/verificar-pasta';\nexport { x };", 'src/sonda/ok.ts')).toHaveLength(0);
  });

  it('o fs continua restrito fora de arquivos, dados e log', () => {
    expect(importsProibidos("import { readFileSync } from 'node:fs';\nexport { readFileSync };", 'src/principal/outro/x.ts')).toHaveLength(1);
    expect(importsProibidos("import { readFileSync } from 'node:fs';\nexport { readFileSync };", 'src/principal/dados/x.ts')).toHaveLength(0);
  });
});
