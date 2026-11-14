import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmdirSync, rmSync, writeFileSync } from 'node:fs';
import { open } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { abrirParaGravarNoProjeto, lerNoProjeto, listarNoProjeto } from '../../../src/principal/arquivos/operacoes';
import { caminhoCurto, criarJuncao } from '../../apoio/disco-windows';

const texto = (b: Uint8Array) => Buffer.from(b).toString('utf8');

describe('operações confinadas ao projeto', () => {
  let base = '';
  let proj = '';
  let fora = '';
  let projOutro = '';

  beforeAll(() => {
    base = realpathSync.native(mkdtempSync(join(tmpdir(), 'mimic-operacoes-')));
    proj = join(base, 'projeto-com-nome-longo');
    fora = join(base, 'fora-do-projeto');
    projOutro = join(base, 'projeto-com-nome-longo-outro');
  });

  /** Recria a árvore a cada teste: projeto, uma pasta de fora e um irmão cujo nome começa igual ao do projeto. */
  beforeEach(() => {
    for (const p of [proj, fora, projOutro]) rmSync(p, { recursive: true, force: true });
    mkdirSync(join(proj, 'sub'), { recursive: true });
    mkdirSync(join(proj, 'pasta'), { recursive: true });
    mkdirSync(fora, { recursive: true });
    mkdirSync(projOutro, { recursive: true });
    writeFileSync(join(proj, 'sub', 'dentro.txt'), 'dentro');
    writeFileSync(join(proj, 'pasta', 'alvo.txt'), 'original-dentro');
    writeFileSync(join(fora, 'segredo.txt'), 'segredo-fora');
    writeFileSync(join(fora, 'alvo.txt'), 'alvo-fora');
    writeFileSync(join(projOutro, 'segredo.txt'), 'segredo-irmao');
  });

  afterAll(() => {
    rmSync(base, { recursive: true, force: true });
  });

  /** Troca a pasta `pasta` por uma junção para `fora`: o que a corrida faz entre validar e abrir. */
  const trocarPastaPorJuncao = () => {
    rmSync(join(proj, 'pasta'), { recursive: true });
    criarJuncao(join(proj, 'pasta'), fora);
  };

  describe('ler', () => {
    it('lê arquivo comum e devolve o caminho real', async () => {
      const r = await lerNoProjeto(proj, 'sub\\dentro.txt');
      expect(r.ok && texto(r.valor.bytes)).toBe('dentro');
      expect(r.ok && r.valor.caminhoReal.toLowerCase()).toBe(join(proj, 'sub', 'dentro.txt').toLowerCase());
    });

    it('junção para dentro lê o arquivo real', async () => {
      criarJuncao(join(proj, 'atalho'), join(proj, 'sub'));
      const r = await lerNoProjeto(proj, 'atalho\\dentro.txt');
      expect(r.ok && texto(r.valor.bytes)).toBe('dentro');
      expect(r.ok && r.valor.caminhoReal.toLowerCase()).toBe(join(proj, 'sub', 'dentro.txt').toLowerCase());
    });

    it('junção para fora devolve FORA_DO_PROJETO', async () => {
      criarJuncao(join(proj, 'saida'), fora);
      const r = await lerNoProjeto(proj, 'saida\\segredo.txt');
      expect(r).toMatchObject({ ok: false, erro: { codigo: 'FORA_DO_PROJETO' } });
    });

    it('nome curto 8.3 de junção que aponta para fora devolve FORA_DO_PROJETO', async () => {
      const longa = join(proj, 'juncao-com-nome-bem-longo');
      criarJuncao(longa, fora);
      const curta = caminhoCurto(longa).split('\\').pop() as string;
      expect(curta.toLowerCase()).not.toBe('juncao-com-nome-bem-longo');
      const r = await lerNoProjeto(proj, `${curta}\\segredo.txt`);
      expect(r).toMatchObject({ ok: false, erro: { codigo: 'FORA_DO_PROJETO' } });
    });

    it('raiz proj com destino em proj-outro devolve FORA_DO_PROJETO', async () => {
      criarJuncao(join(proj, 'irmao'), projOutro);
      const r = await lerNoProjeto(proj, 'irmao\\segredo.txt');
      expect(r).toMatchObject({ ok: false, erro: { codigo: 'FORA_DO_PROJETO' } });
    });

    it('corrida: pasta trocada por junção para fora entre validar e abrir devolve FORA_DO_PROJETO e nada é lido', async () => {
      const r = await lerNoProjeto(proj, 'pasta\\alvo.txt', { aoAbrir: trocarPastaPorJuncao });
      expect(r).toMatchObject({ ok: false, erro: { codigo: 'FORA_DO_PROJETO' } });
      expect(r).not.toHaveProperty('valor');
      expect(JSON.stringify(r)).not.toContain('alvo-fora');
    });

    it('arquivo inexistente devolve NAO_ENCONTRADO', async () => {
      expect(await lerNoProjeto(proj, 'sub\\nao-existe.txt')).toMatchObject({ ok: false, erro: { codigo: 'NAO_ENCONTRADO' } });
    });

    it('ler uma pasta devolve ENTRADA_INVALIDA, o mesmo código de gravar uma pasta', async () => {
      expect(await lerNoProjeto(proj, 'sub')).toMatchObject({ ok: false, erro: { codigo: 'ENTRADA_INVALIDA' } });
    });

    it('a mensagem de erro não leva o caminho absoluto nem o texto da exceção', async () => {
      const r = await lerNoProjeto(proj, 'sub\\nao-existe.txt');
      expect(r.ok).toBe(false);
      const texto = JSON.stringify(r);
      expect(texto).not.toContain(proj);
      expect(texto).not.toContain('ENOENT');
      expect(texto).not.toContain('nao-existe');
    });

    it('raiz em unidade que não existe devolve UNIDADE_INDISPONIVEL', async () => {
      const ausente = 'ZYXWVUTSRQPONMLKJIHGFED'.split('').find((letra) => !existsSync(`${letra}:\\`));
      expect(ausente).toBeDefined();
      expect(await lerNoProjeto(`${ausente}:\\projeto`, 'a.txt')).toMatchObject({ ok: false, erro: { codigo: 'UNIDADE_INDISPONIVEL' } });
    });
  });

  describe('gravar', () => {
    it('grava em arquivo existente (substitui o conteúdo) e cria arquivo novo', async () => {
      const a = await abrirParaGravarNoProjeto(proj, 'pasta\\alvo.txt');
      if (!a.ok) throw new Error('abrir falhou');
      expect((await a.valor.gravar(Buffer.from('novo'))).ok).toBe(true);
      await a.valor.fechar();
      expect(readFileSync(join(proj, 'pasta', 'alvo.txt'), 'utf8')).toBe('novo');

      const b = await abrirParaGravarNoProjeto(proj, 'pasta\\criado.txt');
      if (!b.ok) throw new Error('abrir falhou');
      expect((await b.valor.gravar(Buffer.from('criado'))).ok).toBe(true);
      await b.valor.fechar();
      expect(readFileSync(join(proj, 'pasta', 'criado.txt'), 'utf8')).toBe('criado');
    });

    it('arquivo fora do projeto por junção não é truncado nem criado', async () => {
      criarJuncao(join(proj, 'saida'), fora);
      const existente = await abrirParaGravarNoProjeto(proj, 'saida\\segredo.txt');
      expect(existente).toMatchObject({ ok: false, erro: { codigo: 'FORA_DO_PROJETO' } });
      expect(readFileSync(join(fora, 'segredo.txt'), 'utf8')).toBe('segredo-fora');

      const novo = await abrirParaGravarNoProjeto(proj, 'saida\\novo.txt');
      expect(novo).toMatchObject({ ok: false, erro: { codigo: 'FORA_DO_PROJETO' } });
      expect(existsSync(join(fora, 'novo.txt'))).toBe(false);
    });

    it('corrida: arquivo existente fora, alcançado por troca de pasta, não é truncado', async () => {
      const r = await abrirParaGravarNoProjeto(proj, 'pasta\\alvo.txt', { aoAbrir: trocarPastaPorJuncao });
      expect(r).toMatchObject({ ok: false, erro: { codigo: 'FORA_DO_PROJETO' } });
      expect(readFileSync(join(fora, 'alvo.txt'), 'utf8')).toBe('alvo-fora');
    });

    it('corrida: arquivo novo que seria criado fora não fica criado', async () => {
      const r = await abrirParaGravarNoProjeto(proj, 'pasta\\novo.txt', { aoAbrir: trocarPastaPorJuncao });
      expect(r).toMatchObject({ ok: false, erro: { codigo: 'FORA_DO_PROJETO' } });
      expect(existsSync(join(fora, 'novo.txt'))).toBe(false);
    });

    it('pasta pai inexistente devolve NAO_ENCONTRADO sem criar nada', async () => {
      const r = await abrirParaGravarNoProjeto(proj, 'nao-existe\\x.txt');
      expect(r).toMatchObject({ ok: false, erro: { codigo: 'NAO_ENCONTRADO' } });
      expect(existsSync(join(proj, 'nao-existe'))).toBe(false);
    });
  });

  describe('listar', () => {
    it('lista a raiz e uma subpasta', async () => {
      const raiz = await listarNoProjeto(proj, '');
      expect(raiz.ok && raiz.valor.map((e) => `${e.nome}:${e.tipo}`).sort()).toEqual(['pasta:pasta', 'sub:pasta']);
      const sub = await listarNoProjeto(proj, 'sub');
      // `link` (D-147): um arquivo comum não é link.
      expect(sub.ok && sub.valor).toEqual([{ nome: 'dentro.txt', tipo: 'arquivo', link: 'nao' }]);
    });

    it('junção para fora devolve FORA_DO_PROJETO', async () => {
      criarJuncao(join(proj, 'saida'), fora);
      expect(await listarNoProjeto(proj, 'saida')).toMatchObject({ ok: false, erro: { codigo: 'FORA_DO_PROJETO' } });
    });

    it('corrida: pasta trocada por junção para fora devolve FORA_DO_PROJETO sem lista', async () => {
      const r = await listarNoProjeto(proj, 'pasta', { aoAbrir: trocarPastaPorJuncao });
      expect(r).toMatchObject({ ok: false, erro: { codigo: 'FORA_DO_PROJETO' } });
      expect(r).not.toHaveProperty('valor');
    });

    it('pasta inexistente devolve NAO_ENCONTRADO', async () => {
      expect(await listarNoProjeto(proj, 'nao-existe')).toMatchObject({ ok: false, erro: { codigo: 'NAO_ENCONTRADO' } });
    });
  });
  /** Corrida em duas pontas: antes de abrir a pasta vira junção para fora; logo depois de abrir, volta ao normal. */
  const corridaDeIda = () => ({
    aoAbrir: () => {
      renameSync(join(proj, 'pasta'), join(proj, 'pasta-guardada'));
      criarJuncao(join(proj, 'pasta'), fora);
    },
    depoisDeAbrir: () => {
      rmdirSync(join(proj, 'pasta'));
      renameSync(join(proj, 'pasta-guardada'), join(proj, 'pasta'));
    },
  });

  describe('identidade do que foi aberto (troca restaurada antes da reconferência)', () => {
    it('ler: abriu o arquivo de fora, o nome voltou a apontar para dentro; FORA_DO_PROJETO e nenhuma leitura', async () => {
      const sonda = await open(join(proj, 'sub', 'dentro.txt'));
      const prototipo = Object.getPrototypeOf(sonda) as { readFile: unknown; read: unknown };
      await sonda.close();
      const lerArquivo = vi.spyOn(prototipo as { readFile: () => unknown }, 'readFile');
      const lerBytes = vi.spyOn(prototipo as { read: () => unknown }, 'read');
      try {
        const r = await lerNoProjeto(proj, 'pasta\\alvo.txt', corridaDeIda());
        expect(r).toMatchObject({ ok: false, erro: { codigo: 'FORA_DO_PROJETO' } });
        expect(JSON.stringify(r)).not.toContain('alvo-fora');
        expect(lerArquivo).not.toHaveBeenCalled();
        expect(lerBytes).not.toHaveBeenCalled();
      } finally {
        lerArquivo.mockRestore();
        lerBytes.mockRestore();
      }
    });

    it('gravar: abriu o arquivo de fora, o nome voltou para dentro; FORA_DO_PROJETO e nada gravado em lugar nenhum', async () => {
      const r = await abrirParaGravarNoProjeto(proj, 'pasta\\alvo.txt', corridaDeIda());
      expect(r).toMatchObject({ ok: false, erro: { codigo: 'FORA_DO_PROJETO' } });
      expect(readFileSync(join(fora, 'alvo.txt'), 'utf8')).toBe('alvo-fora');
      expect(readFileSync(join(proj, 'pasta', 'alvo.txt'), 'utf8')).toBe('original-dentro');
    });

    it('listar: abriu a pasta de fora, o nome voltou para dentro; FORA_DO_PROJETO e sem lista', async () => {
      const r = await listarNoProjeto(proj, 'pasta', corridaDeIda());
      expect(r).toMatchObject({ ok: false, erro: { codigo: 'FORA_DO_PROJETO' } });
      expect(r).not.toHaveProperty('valor');
    });
  });

  describe('limpeza quando a reconferência lança', () => {
    const lancar = () => {
      throw new Error('falha injetada depois da abertura');
    };

    it('arquivo criado por esta chamada é removido', async () => {
      const r = await abrirParaGravarNoProjeto(proj, 'pasta\\novo.txt', { depoisDeAbrir: lancar });
      expect(r.ok).toBe(false);
      expect(existsSync(join(proj, 'pasta', 'novo.txt'))).toBe(false);
    });

    it('arquivo que já existia nunca é removido nem truncado', async () => {
      const r = await abrirParaGravarNoProjeto(proj, 'pasta\\alvo.txt', { depoisDeAbrir: lancar });
      expect(r.ok).toBe(false);
      expect(readFileSync(join(proj, 'pasta', 'alvo.txt'), 'utf8')).toBe('original-dentro');
    });
  });

  describe('pasta no lugar de arquivo', () => {
    it('abrir uma pasta para gravar é recusado na abertura', async () => {
      const r = await abrirParaGravarNoProjeto(proj, 'sub');
      expect(r).toMatchObject({ ok: false, erro: { codigo: 'ENTRADA_INVALIDA' } });
    });
  });

  describe('raiz que não é caminho absoluto', () => {
    it.each(['', '.', 'projeto', '..\\fora', 'C:', 'C:projeto'])('recusa a raiz %j nas três operações', async (raizRuim) => {
      const antes = process.cwd();
      const vazado = join(antes, 'novo-de-teste.txt');
      // A limpeza fica em finally e o handle é fechado quando a operação dá ok: se a guarda regredir, nada fica na raiz do repositório.
      try {
        for (const r of [
          await lerNoProjeto(raizRuim, 'package.json'),
          await abrirParaGravarNoProjeto(raizRuim, 'novo-de-teste.txt'),
          await listarNoProjeto(raizRuim, ''),
        ]) {
          if (r.ok && 'fechar' in r.valor) await r.valor.fechar();
          expect(r).toMatchObject({ ok: false, erro: { codigo: 'ENTRADA_INVALIDA' } });
        }
        expect(existsSync(vazado)).toBe(false);
      } finally {
        rmSync(vazado, { force: true });
      }
    });
  });

  describe('confinamento sem dobrar caixa', () => {
    it('raiz passada com outra caixa pelo chamador ainda lê dentro do projeto', async () => {
      const r = await lerNoProjeto(proj.toUpperCase(), 'sub\\dentro.txt');
      expect(r.ok && texto(r.valor.bytes)).toBe('dentro');
    });

    it('junção para pasta irmã que só difere pelo sinal de Kelvin (U+212A) contra k é FORA_DO_PROJETO', async () => {
      const kelvin = join(base, 'Kelvin-raiz');
      const minuscula = join(base, 'kelvin-raiz');
      mkdirSync(kelvin);
      mkdirSync(minuscula);
      writeFileSync(join(minuscula, 'segredo.txt'), 'segredo-kelvin');
      criarJuncao(join(kelvin, 'irmao'), minuscula);
      const r = await lerNoProjeto(kelvin, 'irmao\\segredo.txt');
      expect(r).toMatchObject({ ok: false, erro: { codigo: 'FORA_DO_PROJETO' } });
    });
  });
});
