import { describe, expect, it } from 'vitest';
import { TIPOS_DE_ARQUIVO, TIPOS_DE_ICONE, tipoDoArquivo, type TipoDeArquivo } from './tipos-de-arquivo';

describe('CA-02.2: tipo do arquivo pelo nome', () => {
  it('cada nome e extensão de R-02.7 dá o seu tipo, com nome conhecido antes da extensão e sem diferenciar maiúsculas', () => {
    const casos: Array<[string, TipoDeArquivo]> = [
      ['App.jsx', 'react'],
      ['App.JSX', 'react'],
      ['App.tsx', 'react-ts'],
      ['a.ts', 'typescript'],
      ['a.mts', 'typescript'],
      ['a.cts', 'typescript'],
      ['a.js', 'javascript'],
      ['a.mjs', 'javascript'],
      ['a.cjs', 'javascript'],
      ['dados.json', 'json'],
      ['dados.jsonc', 'json'],
      ['index.html', 'html'],
      ['index.htm', 'html'],
      ['estilo.css', 'css'],
      ['estilo.scss', 'css'],
      ['notas.md', 'markdown'],
      ['notas.markdown', 'markdown'],
      ['consulta.sql', 'sql'],
      ['ci.yml', 'yaml'],
      ['ci.yaml', 'yaml'],
      ['main.py', 'python'],
      ['instalar.sh', 'shell'],
      ['instalar.bash', 'shell'],
      ['instalar.ps1', 'powershell'],
      ['modulo.psm1', 'powershell'],
      ['package.json', 'npm'],
      ['package-lock.json', 'npm'],
      ['vite.config.ts', 'vite'],
      ['vite.config.mts', 'vite'],
      ['tsconfig.json', 'tsconfig'],
      ['tsconfig.app.json', 'tsconfig'],
      ['.gitignore', 'git'],
      ['.gitattributes', 'git'],
      ['.env', 'env'],
      ['.env.local', 'env'],
      ['Dockerfile', 'docker'],
      ['docker-compose.yml', 'docker'],
      ['README.md', 'leia-me'],
      ['readme.MD', 'leia-me'],
      ['foto.png', 'imagem'],
      ['foto.jpg', 'imagem'],
      ['foto.jpeg', 'imagem'],
      ['foto.gif', 'imagem'],
      ['foto.webp', 'imagem'],
      ['logo.svg', 'imagem'],
      ['FOTO.PNG', 'imagem'],
      ['PACKAGE.JSON', 'npm'],
    ];
    for (const [nome, tipo] of casos) expect(tipoDoArquivo(nome), nome).toBe(tipo);
    // Todo tipo de arquivo, menos o genérico, aparece em algum caso acima.
    const cobertos = new Set(casos.map(([, tipo]) => tipo));
    expect(TIPOS_DE_ARQUIVO.filter((t) => t !== 'generico' && !cobertos.has(t))).toEqual([]);
  });

  it('o que não tem tipo conhecido (`notas.xyz`, `.bashrc`, `Makefile`) cai no genérico', () => {
    for (const nome of ['notas.xyz', '.bashrc', 'Makefile', 'sem-extensao', 'arquivo.', 'tsconfig', '']) expect(tipoDoArquivo(nome), nome).toBe('generico');
    expect(TIPOS_DE_ICONE).toEqual([...TIPOS_DE_ARQUIVO, 'pasta', 'pasta-aberta']);
  });
});
