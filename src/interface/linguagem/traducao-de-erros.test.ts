import { describe, expect, it } from 'vitest';
import { traduzirMensagem } from './traducao-de-erros';

// D-269: os erros mais comuns do TypeScript e do ESLint em português, preservando nomes e tipos.

describe('traduzirMensagem', () => {
  it('traduz e preserva os tipos', () => {
    expect(traduzirMensagem("Type 'string' is not assignable to type 'number'.")).toBe("O tipo 'string' não pode ser atribuído ao tipo 'number'.");
    expect(traduzirMensagem("Argument of type 'number | undefined' is not assignable to parameter of type 'number'.")).toBe(
      "O argumento do tipo 'number | undefined' não serve para o parâmetro do tipo 'number'.",
    );
    expect(traduzirMensagem("Property 'nmoe' does not exist on type 'Usuario'. Did you mean 'nome'?")).toBe("A propriedade 'nmoe' não existe no tipo 'Usuario'. Você quis dizer 'nome'?");
    expect(traduzirMensagem('Expected 2 arguments, but got 1.')).toBe('A função espera 2 argumento(s), mas recebeu 1.');
    expect(traduzirMensagem("'conta' is possibly 'undefined'.")).toBe("'conta' pode ser 'undefined': confira antes de usar (com ?. ou um if).");
  });

  it('traduz só a primeira linha e mantém o detalhe encadeado', () => {
    expect(traduzirMensagem("Type 'A' is not assignable to type 'B'.\n  Property 'x' is missing in type 'A'.")).toBe("O tipo 'A' não pode ser atribuído ao tipo 'B'.\n  Property 'x' is missing in type 'A'.");
  });

  it('o que não conhece devolve null', () => {
    expect(traduzirMensagem('Some brand new compiler message.')).toBeNull();
    expect(traduzirMensagem('')).toBeNull();
  });
});
