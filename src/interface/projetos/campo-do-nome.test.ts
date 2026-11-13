import { describe, expect, it } from 'vitest';
import { NOME_OBRIGATORIO } from '../../compartilhado/textos';
import { ajustarEntrada, confirmarNome, contadorDoCampo, mensagemDoErro, textoNoLugarDaQuebra } from './campo-do-nome';

// Plano 03, tarefa 13: o campo "Nome de exibição" das configurações do projeto (R-07.3, D-109). Puro: sem DOM.

const QUARENTA = 'a'.repeat(40);
const FAMILIA = '👨‍👩‍👧';

describe('textoNoLugarDaQuebra: a quebra de linha que o navegador trocaria por espaço', () => {
  // O campo de uma linha do Chromium troca "\n" por espaço antes do `input`: aí já não dá para separar a quebra colada de um
  // espaço digitado. Por isso a inserção com quebra é refeita, já limpa, antes de o navegador mexer no texto.
  it('texto com quebra (\\n, \\r\\n, \\r) volta limpo, sem a quebra e sem os outros controles', () => {
    expect(textoNoLugarDaQuebra('c\t\u0007\nd')).toBe('cd');
    expect(textoNoLugarDaQuebra('a\r\nb\rc‎d')).toBe('abcd');
    expect(textoNoLugarDaQuebra('\n')).toBe('');
  });

  it('texto sem quebra, ou sem texto: null (o navegador insere e o `input` ajusta, como sempre)', () => {
    expect(textoNoLugarDaQuebra('a\u0007b')).toBeNull();
    expect(textoNoLugarDaQuebra('a b')).toBeNull();
    expect(textoNoLugarDaQuebra('')).toBeNull();
    expect(textoNoLugarDaQuebra(null)).toBeNull();
  });
});

describe('ajustarEntrada: o que o campo aceita a cada digitação ou colagem', () => {
  it('texto comum entra como veio, com o cursor depois do inserido', () => {
    expect(ajustarEntrada('Loj', 'Loja')).toEqual({ valor: 'Loja', cursor: 4 });
    expect(ajustarEntrada('', 'x')).toEqual({ valor: 'x', cursor: 1 });
  });

  it('apagar tudo deixa vazio (o erro só aparece ao sair do campo)', () => {
    expect(ajustarEntrada('Loja', '')).toEqual({ valor: '', cursor: 0 });
  });

  it('com 40, o 41º caractere não entra, no fim ou no meio, e o cursor fica onde estava', () => {
    expect(ajustarEntrada(QUARENTA, `${QUARENTA}b`)).toEqual({ valor: QUARENTA, cursor: 40 });
    expect(ajustarEntrada(QUARENTA, `aaaaab${'a'.repeat(35)}`)).toEqual({ valor: QUARENTA, cursor: 5 });
  });

  it('colagem maior é cortada para o total ficar em 40', () => {
    expect(ajustarEntrada('ab', `ab${'x'.repeat(60)}`)).toEqual({ valor: `ab${'x'.repeat(38)}`, cursor: 40 });
    // Colagem no meio: entra só o que cabe, o resto do texto anterior fica.
    expect(ajustarEntrada('abcd', `ab${'x'.repeat(50)}cd`)).toEqual({ valor: `ab${'x'.repeat(36)}cd`, cursor: 38 });
  });

  it('colagem que substitui uma seleção conta só o que fica do texto anterior', () => {
    // "aaaa…" (40) com tudo selecionado e colado por cima um texto de 45: ficam os 40 primeiros do colado.
    expect(ajustarEntrada(QUARENTA, 'y'.repeat(45))).toEqual({ valor: 'y'.repeat(40), cursor: 40 });
  });

  it('caractere de controle e marca de direção saem ao digitar e ao colar', () => {
    expect(ajustarEntrada('', `${FAMILIA} a‮b`)).toEqual({ valor: `${FAMILIA} ab`, cursor: `${FAMILIA} ab`.length });
    // Nada entrou: o valor não muda (o cursor vai ao fim do trecho em comum, aqui o texto inteiro).
    expect(ajustarEntrada('ab', 'a\u0007b')).toEqual({ valor: 'ab', cursor: 2 });
    expect(ajustarEntrada('a', 'a\tb\n')).toEqual({ valor: 'ab', cursor: 2 });
  });

  it('marcas de direção LRM, RLM e ALM saem como as outras', () => {
    expect(ajustarEntrada('ab', 'a‎‏؜b')).toEqual({ valor: 'ab', cursor: 2 });
  });

  it('forma NFD vira NFC', () => {
    const nfd = 'Café';
    expect(ajustarEntrada('', nfd)).toEqual({ valor: 'Café', cursor: 4 });
    expect(ajustarEntrada('Cafe', nfd)).toEqual({ valor: 'Café', cursor: 4 });
  });

  it('emoji composto conta como um caractere: 39 + a família cabe; 40 + a família não', () => {
    const trinta9 = 'a'.repeat(39);
    expect(ajustarEntrada(trinta9, `${trinta9}${FAMILIA}`).valor).toBe(`${trinta9}${FAMILIA}`);
    expect(ajustarEntrada(QUARENTA, `${QUARENTA}${FAMILIA}`).valor).toBe(QUARENTA);
  });

  it('HTML é texto como qualquer outro', () => {
    const html = '<img src=x onerror=alert(1)>';
    expect(ajustarEntrada('', html)).toEqual({ valor: html, cursor: html.length });
  });
});

describe('contadorDoCampo: caracteres visíveis / 40', () => {
  it('conta grafemas, não unidades de código', () => {
    expect(contadorDoCampo('')).toBe('0/40');
    expect(contadorDoCampo('ordena')).toBe('6/40');
    expect(contadorDoCampo(`${FAMILIA} ab`)).toBe('4/40');
    expect(contadorDoCampo(QUARENTA)).toBe('40/40');
  });
});

describe('confirmarNome: o que sair do campo ou Enter faz (R-07.3)', () => {
  it('vazio e só espaços: erro "vazio", sem renomear', () => {
    expect(confirmarNome('', 'Loja')).toEqual({ tipo: 'erro', erro: 'vazio' });
    expect(confirmarNome('   ', 'Loja')).toEqual({ tipo: 'erro', erro: 'vazio' });
    expect(confirmarNome('​', 'Loja')).toEqual({ tipo: 'erro', erro: 'vazio' });
  });

  it('nome válido diferente do atual: renomear com as pontas aparadas', () => {
    expect(confirmarNome('  Loja  ', 'ordena')).toEqual({ tipo: 'renomear', nome: 'Loja' });
    expect(confirmarNome('x', 'ordena')).toEqual({ tipo: 'renomear', nome: 'x' });
    expect(confirmarNome(QUARENTA, 'ordena')).toEqual({ tipo: 'renomear', nome: QUARENTA });
  });

  it('nome igual ao atual (depois de aparar): nada a gravar, o campo mostra o nome aparado', () => {
    expect(confirmarNome('Loja', 'Loja')).toEqual({ tipo: 'igual', nome: 'Loja' });
    expect(confirmarNome(' Loja ', 'Loja')).toEqual({ tipo: 'igual', nome: 'Loja' });
  });

  it('acima de 40 (só chegaria sem o corte do campo): erro "longo", sem renomear', () => {
    expect(confirmarNome(`${QUARENTA}b`, 'Loja')).toEqual({ tipo: 'erro', erro: 'longo' });
  });
});

describe('mensagemDoErro', () => {
  it('vazio mostra o texto da spec; longo não tem texto (o campo nunca passa de 40)', () => {
    expect(mensagemDoErro('vazio')).toBe(NOME_OBRIGATORIO);
    expect(mensagemDoErro('longo')).toBeNull();
  });
});
