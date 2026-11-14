import { expect, test } from '@playwright/test';
import { TIPOS_DE_ARQUIVO } from '../../../src/compartilhado/icones/tipos-de-arquivo';
import { linhaDoNome, linhaDoRelativo, linhasDaArvoreInteira, tipoDoEndereco } from '../../apoio/arvore-na-interface';
import { abrirMimic } from '../../apoio/abrir-mimic';
import { criarProjeto } from '../../apoio/projeto-de-teste';
import { abrirPelaInterface, imagensEstranhas, itensDaArvore } from '../../apoio/projetos-na-interface';

// CA-09.4 (fatia 03, dívida da D-143), R-02.7, D-122 e D-150: com um arquivo de cada tipo da tabela de R-02.7 na raiz do
// projeto "básico" (`ARQUIVOS_DE_ICONE`) e um de cada linguagem em `linguagens/`, com as pastas abertas, cada ícone da árvore
// é um `<img>` servido por app:// (nunca `data:` nem rede) do tipo certo, e nenhuma requisição sai de app:// (o filtro de
// CA-G.1 de `abrirMimic` cancela e registra qualquer outra).

/** O tipo esperado de cada arquivo, pela tabela de R-02.7 (o comentário de cada linha de `ARQUIVOS_DE_ICONE`). */
const ESPERADO: Record<string, string> = {
  'App.jsx': 'react',
  'App.tsx': 'react-ts',
  'main.ts': 'typescript',
  'main.js': 'javascript',
  'dados.json': 'json',
  'index.html': 'html',
  'estilo.css': 'css',
  'notas.md': 'markdown',
  'consulta.sql': 'sql',
  'config.yml': 'yaml',
  'script.py': 'python',
  'build.sh': 'shell',
  'rodar.ps1': 'powershell',
  'package.json': 'npm',
  'vite.config.ts': 'vite',
  'tsconfig.json': 'tsconfig',
  '.gitattributes': 'git',
  '.gitignore': 'git',
  '.env': 'env',
  '.env.local': 'env',
  Dockerfile: 'docker',
  'docker-compose.yml': 'docker',
  'README.md': 'leia-me',
  'imagem.png': 'imagem',
  'imagem.svg': 'imagem',
  'notas.xyz': 'generico',
  'alfa.txt': 'generico',
  'linguagens\\exemplo.ts': 'typescript',
  'linguagens\\exemplo.js': 'javascript',
  'linguagens\\Exemplo.tsx': 'react-ts',
  'linguagens\\exemplo.json': 'json',
  'linguagens\\exemplo.html': 'html',
  'linguagens\\exemplo.css': 'css',
  'linguagens\\exemplo.md': 'markdown',
  'linguagens\\exemplo.sql': 'sql',
  'linguagens\\exemplo.yaml': 'yaml',
  'linguagens\\exemplo.py': 'python',
  'linguagens\\exemplo.sh': 'shell',
  'linguagens\\exemplo.ps1': 'powershell',
  'src\\index.ts': 'typescript',
  linguagens: 'pasta-aberta',
  src: 'pasta-aberta',
  Beta: 'pasta',
};

test('CA-09.4: com um arquivo de cada tipo de R-02.7 e as pastas abertas, nenhuma requisição sai de app:// e cada img da árvore tem src de app://', async () => {
  const projeto = await criarProjeto('basico');
  const mimic = await abrirMimic();
  const { janela } = mimic;
  try {
    await abrirPelaInterface(mimic, projeto.pasta);
    await expect(itensDaArvore(janela).first()).toBeVisible();
    await linhaDoNome(janela, 'linguagens').click();
    await expect(linhaDoRelativo(janela, 'linguagens\\exemplo.ts')).toBeVisible();
    await linhaDoNome(janela, 'src').click();
    await expect(linhaDoRelativo(janela, 'src\\index.ts')).toBeVisible();

    const linhas = await linhasDaArvoreInteira(janela);
    // Toda linha de item tem ícone, todo ícone é de app:// e com o formato dos arquivos copiados (tipoDoEndereco lança senão).
    const porChave = new Map<string, string>();
    for (const linha of linhas) {
      expect(linha.icone, `ícone de ${linha.chave}`).not.toBeNull();
      expect(linha.icone!.startsWith('app://'), linha.icone!).toBe(true);
      porChave.set(linha.chave!, tipoDoEndereco(linha.icone!));
    }
    for (const [chave, tipo] of Object.entries(ESPERADO)) expect(porChave.get(chave), chave).toBe(tipo);
    // Os 22 tipos de arquivo de R-02.7 aparecem (nenhum caiu no genérico por engano), mais os dois de pasta.
    const vistos = new Set(porChave.values());
    for (const tipo of [...TIPOS_DE_ARQUIVO, 'pasta', 'pasta-aberta']) expect(vistos.has(tipo), tipo).toBe(true);

    // Nenhuma imagem da página fora de app:// (nem `data:`), nenhuma estranha, e nenhum recurso carregado de outro esquema.
    const enderecos = await janela.locator('img').evaluateAll((imgs) => imgs.map((i) => (i as HTMLImageElement).src));
    expect(enderecos.filter((src) => !src.startsWith('app://'))).toEqual([]);
    expect(await imagensEstranhas(janela)).toEqual([]);
    const recursos = await janela.evaluate(() => performance.getEntriesByType('resource').map((r) => r.name));
    expect(recursos.length).toBeGreaterThan(0);
    expect(recursos.filter((nome) => !nome.startsWith('app://'))).toEqual([]);
    expect(mimic.requisicoesBarradas()).toEqual([]);
    expect(mimic.violacoesDePolitica()).toEqual([]);
  } finally {
    await mimic.fechar();
    await projeto.limpar();
  }
});
