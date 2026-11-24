import { EditorSelection, EditorState } from '@codemirror/state';
import { describe, expect, it } from 'vitest';
import { cursorPedeSugestoes, RetomadaDeSugestoes } from './teclas-da-inteligencia';

/** Estado com o cursor onde está a barra vertical do texto. */
const com = (texto: string): EditorState => {
  const pos = texto.indexOf('|');
  return EditorState.create({ doc: texto.replace('|', ''), selection: { anchor: pos } });
};

const GATILHOS = ['.', '"', "'", '/', '@', '<', ' '];

describe('cursorPedeSugestoes (D-256)', () => {
  it.each([
    ["const nome = 'mimic'.|", true],
    ["const nome = 'mimic'.toU|", true],
    ['this.servico|', true],
    ['import x from "./|', true],
    ['const açúcar = doce|', true],
    ['$el|', true],
  ])('depois de gatilho ou identificador sendo digitado: %s', (texto, esperado) => {
    expect(cursorPedeSugestoes(com(texto), GATILHOS)).toBe(esperado);
  });

  it.each([
    ['|', false],
    ['const x = 1 |', false],
    ['const x = 1;|', false],
    ['foo(|', false],
    ['const x = 12|', false],
    ['a.b\n|', false],
  ])('fora de gatilho (espaço não conta, número não é identificador): %j', (texto, esperado) => {
    expect(cursorPedeSugestoes(com(texto), GATILHOS)).toBe(esperado);
  });

  it('com seleção ou mais de um cursor, não pede', () => {
    const selecao = EditorState.create({ doc: 'abc.def', selection: { anchor: 4, head: 7 } });
    expect(cursorPedeSugestoes(selecao, GATILHOS)).toBe(false);
    const dois = EditorState.create({ doc: 'a.b\nc.d', selection: EditorSelection.create([EditorSelection.cursor(2), EditorSelection.cursor(6)]), extensions: EditorState.allowMultipleSelections.of(true) });
    expect(cursorPedeSugestoes(dois, GATILHOS)).toBe(false);
  });
});

describe('RetomadaDeSugestoes (D-256)', () => {
  it('editou com o servidor carregando: pede de novo uma vez, quando ele fica pronto', () => {
    const retomada = new RetomadaDeSugestoes('iniciando');
    expect(retomada.mudou('carregando')).toBe(false);
    retomada.quis('carregando');
    expect(retomada.mudou('carregando')).toBe(false);
    expect(retomada.mudou('pronto')).toBe(true);
    // A espera acabou: outra mudança não pede de novo.
    expect(retomada.mudou('carregando')).toBe(false);
    expect(retomada.mudou('pronto')).toBe(false);
  });

  it('Ctrl+Espaço antes de o estado chegar também espera', () => {
    const retomada = new RetomadaDeSugestoes(null);
    retomada.quis(null);
    expect(retomada.mudou('pronto')).toBe(true);
  });

  it('editou com o servidor já pronto: nada a retomar', () => {
    const retomada = new RetomadaDeSugestoes('pronto');
    retomada.quis('pronto');
    expect(retomada.mudou('pronto')).toBe(false);
  });

  it('mover o cursor sem editar desiste', () => {
    const retomada = new RetomadaDeSugestoes('carregando');
    retomada.quis('carregando');
    retomada.moveu();
    expect(retomada.mudou('pronto')).toBe(false);
  });

  it('sem ninguém esperando, ficar pronto não pede nada (abrir um arquivo não abre lista sozinha)', () => {
    const retomada = new RetomadaDeSugestoes('iniciando');
    expect(retomada.mudou('carregando')).toBe(false);
    expect(retomada.mudou('pronto')).toBe(false);
  });

  it('servidor que caiu e voltou: a edição feita enquanto reiniciava é retomada', () => {
    const retomada = new RetomadaDeSugestoes('pronto');
    expect(retomada.mudou('reiniciando')).toBe(false);
    retomada.quis('reiniciando');
    expect(retomada.mudou('pronto')).toBe(true);
  });
});
