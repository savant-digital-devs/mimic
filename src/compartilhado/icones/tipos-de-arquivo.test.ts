import { describe, expect, it } from 'vitest';
import { TIPOS_DE_ARQUIVO, TIPOS_DE_ICONE, tipoDoArquivo, type TipoDeArquivo } from './tipos-de-arquivo';

// Plano 04, tarefa 1 (dívida D-143): o tipo de ícone de cada arquivo (R-02.7), pelo nome.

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
      ['script.py', 'python'],
      ['script.sh', 'shell'],
      ['script.bash', 'shell'],
      ['script.ps1', 'powershell'],
      ['modulo.psm1', 'powershell'],
      ['package.json', 'npm'],
      ['package-lock.json', 'npm'],
      ['Package.JSON', 'npm'],
      ['vite.config.ts', 'vite'],
      ['vite.config.mts', 'vite'],
      ['tsconfig.json', 'tsconfig'],
      ['tsconfig.app.json', 'tsconfig'],
      ['TSConfig.Node.json', 'tsconfig'],
      ['.gitignore', 'git'],
      ['.gitattributes', 'git'],
      ['.env', 'env'],
      ['.env.local', 'env'],
      ['Dockerfile', 'docker'],
      ['dockerfile', 'docker'],
      ['docker-compose.yml', 'docker'],
      ['README.md', 'leia-me'],
      ['readme.MD', 'leia-me'],
      ['foto.png', 'imagem'],
      ['foto.jpg', 'imagem'],
      ['foto.jpeg', 'imagem'],
      ['foto.gif', 'imagem'],
      ['foto.webp', 'imagem'],
      ['logo.svg', 'imagem'],
    ];
    for (const [nome, tipo] of casos) expect(tipoDoArquivo(nome), nome).toBe(tipo);
    // Todo tipo de arquivo, fora o genérico, aparece em algum caso.
    expect(new Set(casos.map(([, tipo]) => tipo))).toEqual(new Set(TIPOS_DE_ARQUIVO.filter((t) => t !== 'generico')));
  });

  it('o que não tem tipo conhecido (`notas.xyz`, `.bashrc`, `Makefile`) cai no genérico', () => {
    for (const nome of ['notas.xyz', '.bashrc', 'Makefile', 'semponto', 'arquivo.', '.', 'a.tsx.bak', 'README.txt']) {
      expect(tipoDoArquivo(nome), nome).toBe('generico');
    }
  });
});

describe('tipo do arquivo pelo nome', () => {
  it('a extensão é a parte depois do último ponto e o nome conhecido só vale inteiro', () => {
    expect(tipoDoArquivo('a.test.ts')).toBe('typescript');
    expect(tipoDoArquivo('meu-package.json')).toBe('json');
    expect(tipoDoArquivo('README.md.bak')).toBe('generico');
    expect(tipoDoArquivo('notas.README.md')).toBe('markdown');
    expect(tipoDoArquivo('.env.example')).toBe('env');
  });

  it('os tipos de ícone são os de arquivo mais os dois de pasta', () => {
    expect(TIPOS_DE_ARQUIVO).toHaveLength(22);
    expect(TIPOS_DE_ICONE).toEqual([...TIPOS_DE_ARQUIVO, 'pasta', 'pasta-aberta']);
  });
});
