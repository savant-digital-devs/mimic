import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// CA-17.34 (D-312): a fotografia da pasta pessoal REAL em scripts/verificar.mjs cobre o que um teste que escapasse tocaria,
// a começar pelo `perfis.conf` de `~/.config/git-identidades`. Só metadados (nome, tamanho e data): o conteúdo nunca é lido nem
// impresso. Limite aceito: um teste que só LÊ o arquivo não muda a data nem o tamanho e passa.

const fonte = readFileSync(resolve('scripts', 'verificar.mjs'), 'utf8');
const corpo = (nome: string): string => {
  const inicio = fonte.indexOf(`function ${nome}(`);
  expect(inicio, nome).toBeGreaterThanOrEqual(0);
  return fonte.slice(inicio, fonte.indexOf('\n}\n', inicio));
};

describe('verificar.mjs: fotografia da pasta pessoal real (CA-17.34)', () => {
  it('inclui ~/.config/git-identidades (perfis.conf), ~/.gitconfig, ~/.config/git, ~/.config/gh* e GitHub CLI', () => {
    const pastas = corpo('pastasPessoaisReais');
    expect(pastas).toContain("join(configuracao, 'git-identidades')");
    expect(pastas).toContain("join(casa, '.gitconfig')");
    expect(pastas).toContain("join(configuracao, 'git')");
    expect(pastas).toContain("'GitHub CLI'");
  });

  it('a fotografia só guarda metadados: nunca lê o conteúdo dos arquivos', () => {
    const foto = corpo('fotografarPessoal');
    expect(foto).not.toMatch(/readFileSync|createReadStream|readFile\(/);
    expect(foto).toContain('statSync');
  });
});
