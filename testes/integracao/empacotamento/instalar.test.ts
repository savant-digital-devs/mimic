import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { hashDaPasta } from '../../../scripts/apoio/hash.mjs';
import { instalar, lerAtalho, lerOpcao, NOME_CONFIGURACAO_DE_TESTE } from '../../../scripts/instalar.mjs';

const COMMIT_ATUAL = spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim();

describe('npm run instalar (sempre em pasta temporária)', () => {
  let area = '';
  let saida = '';
  let destino = '';
  let atalhos = '';

  /** Cria um artefato de uso diário de mentira em `saida/diario` e o verificado.json dele. */
  function prepararSaida(opcoes: { commit?: string; conteudo?: string; arvoreLimpa?: boolean; comVerificado?: boolean } = {}): void {
    const diario = join(saida, 'diario');
    rmSync(diario, { recursive: true, force: true });
    mkdirSync(join(diario, 'resources'), { recursive: true });
    writeFileSync(join(diario, 'Mimic.exe'), opcoes.conteudo ?? 'executavel-falso');
    writeFileSync(join(diario, 'resources', 'app.asar'), 'asar-falso');
    writeFileSync(join(saida, 'diario.json'), JSON.stringify({ variante: 'A' }));
    if (opcoes.comVerificado === false) return;
    writeFileSync(
      join(saida, 'verificado.json'),
      JSON.stringify({ commit: opcoes.commit ?? COMMIT_ATUAL, arvoreLimpa: opcoes.arvoreLimpa ?? true, hashArtefatoDiario: hashDaPasta(diario) }),
    );
  }

  /** Instala com um "commit" diferente a cada vez, para gerar versões distintas. */
  function instalarComo(commit: string) {
    prepararSaida({ commit });
    return instalar({ destino, pastaAtalho: atalhos, saida, commit });
  }

  beforeEach(() => {
    // O atalho (.lnk) guarda o caminho longo; o TEMP pode vir no formato curto 8.3 (EDUARD~1). Canonicaliza a raiz.
    area = realpathSync.native(mkdtempSync(join(tmpdir(), 'mimic-instalar-')));
    saida = join(area, 'saida');
    destino = join(area, 'destino');
    atalhos = join(area, 'atalhos');
    mkdirSync(saida, { recursive: true });
  });
  afterEach(() => {
    rmSync(area, { recursive: true, force: true });
  });

  it('recusa sem verificado.json', () => {
    prepararSaida({ comVerificado: false });
    expect(() => instalar({ destino, pastaAtalho: atalhos, saida })).toThrow(/verificado\.json/);
    expect(existsSync(destino)).toBe(false);
  });

  it('recusa verificado.json de outro commit', () => {
    prepararSaida({ commit: '0'.repeat(40) });
    expect(() => instalar({ destino, pastaAtalho: atalhos, saida })).toThrow(/commit/);
    expect(existsSync(join(destino, 'versoes'))).toBe(false);
  });

  it('recusa quando o artefato mudou depois da verificação (hash)', () => {
    prepararSaida();
    writeFileSync(join(saida, 'diario', 'Mimic.exe'), 'adulterado');
    expect(() => instalar({ destino, pastaAtalho: atalhos, saida })).toThrow(/mudou depois da verificação/);
  });

  it('recusa verificação feita com árvore suja', () => {
    prepararSaida({ arvoreLimpa: false });
    expect(() => instalar({ destino, pastaAtalho: atalhos, saida })).toThrow(/suja/);
  });

  it('com verificação do commit e do hash atuais, instala a versão e cria o atalho', () => {
    prepararSaida();
    const resultado = instalar({ destino, pastaAtalho: atalhos, saida });
    expect(resultado.pasta).toBe(join(destino, 'versoes', resultado.versao));
    expect(resultado.versao).toMatch(new RegExp(String.raw`^\d+\.\d+\.\d+-${COMMIT_ATUAL.slice(0, 7)}$`));
    expect(hashDaPasta(resultado.pasta)).toBe(hashDaPasta(join(saida, 'diario')));
    const atalho = lerAtalho(join(atalhos, 'Mimic.lnk'));
    expect(atalho.destino).toBe(join(resultado.pasta, 'Mimic.exe'));
    expect(atalho.icone.replace(/,\d+$/, '')).toBe(join(destino, 'mimic.ico'));
    expect(existsSync(join(destino, 'mimic.ico'))).toBe(true);
  });

  it('mantém a nova e as 2 anteriores; a 4ª instalação remove a mais antiga', () => {
    const a = instalarComo('aaaaaaa1'.padEnd(40, '0'));
    const b = instalarComo('bbbbbbb2'.padEnd(40, '0'));
    const c = instalarComo('ccccccc3'.padEnd(40, '0'));
    expect(readdirSync(join(destino, 'versoes')).sort()).toEqual([a.versao, b.versao, c.versao].sort());
    expect(c.removidas).toEqual([]);
    const d = instalarComo('ddddddd4'.padEnd(40, '0'));
    expect(d.removidas).toEqual([a.versao]);
    expect(readdirSync(join(destino, 'versoes')).sort()).toEqual([b.versao, c.versao, d.versao].sort());
    expect(lerAtalho(join(atalhos, 'Mimic.lnk')).destino).toBe(join(d.pasta, 'Mimic.exe'));
  });

  it('nunca copia o arquivo de configuração de teste, mesmo presente no artefato', () => {
    prepararSaida();
    // O arquivo entra depois do hash do verificado.json: a instalação o recusaria por hash se o contasse. Por isso o
    // teste recalcula o verificado.json com o arquivo presente, como acontece quando um teste esquece de apagá-lo.
    writeFileSync(join(saida, 'diario', NOME_CONFIGURACAO_DE_TESTE), JSON.stringify({ pastaDados: area }));
    writeFileSync(
      join(saida, 'verificado.json'),
      JSON.stringify({ commit: COMMIT_ATUAL, arvoreLimpa: true, hashArtefatoDiario: hashDaPasta(join(saida, 'diario')) }),
    );
    const resultado = instalar({ destino, pastaAtalho: atalhos, saida });
    expect(readdirSync(resultado.pasta)).toContain('Mimic.exe');
    expect(readdirSync(resultado.pasta)).not.toContain(NOME_CONFIGURACAO_DE_TESTE);
    expect(readFileSync(join(resultado.pasta, 'Mimic.exe'), 'utf8')).toBe('executavel-falso');
  });

  describe('opções da linha de comando', () => {
    it('lerOpcao devolve o valor, ou undefined quando a opção não foi passada', () => {
      expect(lerOpcao(['--destino', 'pasta-x'], 'destino')).toBe('pasta-x');
      expect(lerOpcao(['--saida', 'y'], 'destino')).toBeUndefined();
      expect(lerOpcao([], 'destino')).toBeUndefined();
    });

    it.each([
      ['sem valor', ['--destino']],
      ['com valor vazio', ['--destino', '']],
      ['com valor só de espaços', ['--destino', '  ']],
      ['seguida de outra opção', ['--destino', '--pasta-atalho', 'x']],
    ])('lerOpcao recusa --destino %s', (_nome, argv) => {
      expect(() => lerOpcao(argv, 'destino')).toThrow(/--destino precisa de um valor/);
    });

    it.each([
      ['sem valor', ['--destino']],
      ['com valor vazio', ['--destino', '']],
      ['seguida de outra opção', ['--destino', '--pasta-atalho', 'x']],
    ])('o comando recusa --destino %s, com mensagem clara e sem instalar', (_nome, extras) => {
      // --saida aponta para uma pasta vazia: mesmo que a validação falhasse, a instalação seria recusada por falta de verificado.json.
      const resultado = spawnSync(process.execPath, ['scripts/instalar.mjs', '--saida', saida, '--pasta-atalho', atalhos, ...extras], { encoding: 'utf8' });
      expect(resultado.status).toBe(1);
      expect(resultado.stderr).toMatch(/--destino precisa de um valor/);
      expect(existsSync(destino)).toBe(false);
    });
  });
});
