import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { PASTA_PADRAO, problemasDoSvg, tiposDoTexto, verificarERelatar, verificarPasta } from '../../scripts/icones-verificacao.mjs';
import { pastaTemporaria } from '../apoio/temporaria';

// Verificação dos ícones copiados (D-150, CA-09.4) sobre cópias temporárias da pasta do repositório: cada injeção reprova com a
// mensagem certa e a pasta original passa. O `npm run build` de verdade roda numa cópia temporária do repositório só com o que a
// verificação lê (scripts, package.json, ícones e a lista de tipos): o build para na verificação, antes de precisar do resto.

const criadas: string[] = [];
afterAll(() => {
  for (const pasta of criadas) rmSync(pasta, { recursive: true, force: true });
});

interface Origem {
  familias: Record<string, { licenca: string }>;
  arquivos: Record<string, { origem: string; sha256: string }>;
}

function copia(): string {
  const pasta = pastaTemporaria('mimic-icones-');
  criadas.push(pasta);
  cpSync(PASTA_PADRAO, pasta, { recursive: true });
  return pasta;
}

const lerOrigem = (pasta: string): Origem => JSON.parse(readFileSync(join(pasta, 'ORIGEM.json'), 'utf8')) as Origem;
const gravarOrigem = (pasta: string, origem: Origem): void => writeFileSync(join(pasta, 'ORIGEM.json'), JSON.stringify(origem, null, 2));
const sha256 = (texto: string): string => createHash('sha256').update(Buffer.from(texto, 'utf8')).digest('hex');

/** Troca o conteúdo de um SVG; com `hash`, registra o SHA-256 novo, para só o conteúdo reprovar. */
function injetar(chave: string, texto: string, hash = true): string[] {
  const pasta = copia();
  writeFileSync(join(pasta, 'svg', ...chave.split('/')), texto);
  if (hash) {
    const origem = lerOrigem(pasta);
    origem.arquivos[chave] = { ...origem.arquivos[chave]!, sha256: sha256(texto) };
    gravarOrigem(pasta, origem);
  }
  return verificarPasta(pasta);
}

const SVG = (corpo: string, atributos = ''): string => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"${atributos}>${corpo}</svg>`;
const ALVO = 'symbols/generico.svg';

describe('CA-09.4: verificação dos ícones', () => {
  it('cada injeção reprova com a mensagem certa (script, onload, image e use externos, style com url, foreignObject, DOCTYPE com entidade, hash alterado, SVG sem registro, licença GPL-3.0) e a pasta original passa', () => {
    expect(verificarPasta(PASTA_PADRAO)).toEqual([]);
    expect(verificarPasta(copia())).toEqual([]);

    const casos: Array<[string, string, string[]]> = [
      ['script', SVG('<script>alert(1)</script>'), [`${ALVO}: elemento fora da lista de permissão: <script>`]],
      ['onload', SVG('<path d="M0 0"/>', ' onload="alert(1)"'), [`${ALVO}: atributo de evento: onload`]],
      [
        'image externo',
        SVG('<image href="https://exemplo.invalid/x.png"/>'),
        [`${ALVO}: elemento fora da lista de permissão: <image>`, `${ALVO}: referência externa: href`],
      ],
      [
        'use externo',
        SVG('<use xlink:href="x.svg#a"/>'),
        [`${ALVO}: elemento fora da lista de permissão: <use>`, `${ALVO}: referência externa: xlink:href`],
      ],
      [
        'style com url',
        SVG('<path d="M0 0" style="background:url(https://exemplo.invalid/x)"/>'),
        [`${ALVO}: atributo style`, `${ALVO}: url() que não aponta para um #id: url(https://exemplo.invalid/x)`],
      ],
      ['foreignObject', SVG('<foreignObject width="1" height="1"></foreignObject>'), [`${ALVO}: elemento fora da lista de permissão: <foreignObject>`]],
      ['DOCTYPE com entidade', `<!DOCTYPE svg [<!ENTITY x "y">]>${SVG('<path d="M0 0"/>')}`, [`${ALVO}: DOCTYPE`]],
    ];
    for (const [nome, texto, esperado] of casos) {
      const problemas = injetar(ALVO, texto);
      for (const mensagem of esperado) expect(problemas, nome).toContain(mensagem);
      // Só o arquivo injetado reprova.
      expect(problemas.every((p) => p.startsWith(`${ALVO}: `)), nome).toBe(true);
    }

    // Hash alterado: o conteúdo continua permitido, mas não é o registrado.
    const original = readFileSync(join(PASTA_PADRAO, 'svg', 'symbols', 'generico.svg'), 'utf8');
    expect(injetar(ALVO, `${original}\n`, false)).toEqual([`${ALVO}: o SHA-256 diverge do registrado em ORIGEM.json`]);

    // SVG sem registro.
    const semRegistro = copia();
    const origem = lerOrigem(semRegistro);
    delete origem.arquivos[ALVO];
    gravarOrigem(semRegistro, origem);
    expect(verificarPasta(semRegistro)).toEqual([`${ALVO}: sem registro em ORIGEM.json`]);

    // Licença fora da lista permitida.
    const gpl = copia();
    const comGpl = lerOrigem(gpl);
    comGpl.familias.symbols!.licenca = 'GPL-3.0';
    gravarOrigem(gpl, comGpl);
    const problemasDaLicenca = verificarPasta(gpl);
    expect(problemasDaLicenca).toHaveLength(1);
    expect(problemasDaLicenca[0]).toMatch(/^licença fora da lista permitida na família symbols: GPL-3\.0 /);
  });

  it('o arquivo solto, o nome que não é tipo, o obrigatório que falta e o registro sem arquivo também reprovam', () => {
    const pasta = copia();
    const texto = readFileSync(join(pasta, 'svg', 'symbols', 'generico.svg'), 'utf8');
    writeFileSync(join(pasta, 'svg', 'symbols', 'xyz.svg'), texto);
    const origem = lerOrigem(pasta);
    origem.arquivos['symbols/xyz.svg'] = { origem: 'x', sha256: sha256(texto) };
    gravarOrigem(pasta, origem);
    expect(verificarPasta(pasta)).toEqual(['symbols/xyz.svg: o nome não é um tipo de ícone conhecido']);

    const semObrigatorio = copia();
    rmSync(join(semObrigatorio, 'svg', 'symbols', 'pasta.svg'));
    const problemas = verificarPasta(semObrigatorio);
    expect(problemas).toContain('symbols/pasta.svg: registrado em ORIGEM.json mas o arquivo não existe');
    expect(problemas).toContain('falta o ícone obrigatório pasta na família symbols');

    const semOrigem = copia();
    rmSync(join(semOrigem, 'ORIGEM.json'));
    expect(verificarPasta(semOrigem)).toEqual([`ORIGEM.json não existe em ${semOrigem}`]);
  });

  it('problemasDoSvg: url(#id) e geometria passam; CDATA, instrução de processamento, texto solto e marcação ilegível reprovam', () => {
    expect(problemasDoSvg(SVG('<defs><linearGradient id="g"><stop offset="0" stop-color="#fff"/></linearGradient></defs><path d="M0 0" fill="url(#g)"/>'))).toEqual([]);
    expect(problemasDoSvg(`<?xml version="1.0"?>${SVG('<title>a</title>')}`)).toEqual([]);
    expect(problemasDoSvg(SVG('<![CDATA[x]]>'))).toContain('CDATA');
    expect(problemasDoSvg(SVG('<?php x ?>'))).toContain('instrução de processamento além da declaração XML');
    expect(problemasDoSvg(SVG('solto'))).toContain('texto solto fora de title e desc');
    expect(problemasDoSvg(SVG('<path d="M0 0" class="a"/>'))).toContain('atributo class');
    expect(problemasDoSvg(SVG('<path d="M0 0" fill="javascript:x"/>'))).toContain('valor com esquema perigoso em fill');
    expect(problemasDoSvg(SVG('<path d=M0/>'))).toEqual(['marcação que o verificador não sabe ler perto de <path>']);
    expect(problemasDoSvg('<svg xmlns="http://www.w3.org/2000/svg"><g></svg>')).toEqual(['fechamento fora de ordem: </svg>']);
    expect(problemasDoSvg('<svg xmlns="http://exemplo.invalid"/>')).toContain('xmlns diferente do namespace do SVG: http://exemplo.invalid');
  });

  it('tiposDoTexto lê a lista do texto e lança no que não souber ler; verificarERelatar devolve o veredito', () => {
    expect(tiposDoTexto("export const TIPOS_DE_ARQUIVO = [\n  'a', // 'comentario'\n  /* 'b' */ 'c-d',\n] as const;")).toEqual(['a', 'c-d']);
    expect(() => tiposDoTexto('const X = 1;')).toThrow();
    expect(() => tiposDoTexto('TIPOS_DE_ARQUIVO = [OUTRO]')).toThrow();
    expect(() => tiposDoTexto('TIPOS_DE_ARQUIVO = []')).toThrow();

    const erro = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    try {
      expect(verificarERelatar(PASTA_PADRAO)).toBe(true);
      const pasta = copia();
      writeFileSync(join(pasta, 'svg', 'symbols', 'generico.svg'), SVG('<script/>'));
      expect(verificarERelatar(pasta)).toBe(false);
      expect(erro).toHaveBeenCalled();
    } finally {
      erro.mockRestore();
      log.mockRestore();
    }
  });

  it('npm run build com o SVG de script injetado sai com código diferente de zero', () => {
    const montar = (): string => {
      const raiz = pastaTemporaria('mimic-build-icones-');
      criadas.push(raiz);
      cpSync(resolve('scripts'), join(raiz, 'scripts'), { recursive: true });
      cpSync(resolve('package.json'), join(raiz, 'package.json'));
      cpSync(PASTA_PADRAO, join(raiz, 'src', 'interface', 'icones'), { recursive: true });
      cpSync(resolve('src', 'compartilhado', 'icones'), join(raiz, 'src', 'compartilhado', 'icones'), { recursive: true });
      return raiz;
    };
    const construir = (raiz: string) => spawnSync('npm run build', { cwd: raiz, shell: true, encoding: 'utf8' });

    const injetada = montar();
    writeFileSync(join(injetada, 'src', 'interface', 'icones', 'svg', 'symbols', 'generico.svg'), SVG('<script>alert(1)</script>'));
    const reprovado = construir(injetada);
    expect(reprovado.status).not.toBe(0);
    expect(reprovado.stderr).toContain('a verificação dos ícones falhou; o build não começou');
    expect(reprovado.stdout + reprovado.stderr).not.toContain('build do artefato');

    // Controle: a mesma cópia sem a injeção passa da verificação e chega ao build (que aqui não tem o que construir).
    const limpa = construir(montar());
    expect(limpa.stderr).not.toContain('a verificação dos ícones falhou');
    expect(limpa.stdout).toContain('build do artefato "teste"');
  }, 60_000);
});
