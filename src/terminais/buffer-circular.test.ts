import { describe, expect, it } from 'vitest';
import { BufferCircular } from './buffer-circular';

const codificar = (texto: string) => new TextEncoder().encode(texto);
const decodificarRigido = (bytes: Uint8Array) => new TextDecoder('utf-8', { fatal: true }).decode(bytes);

describe('BufferCircular', () => {
  it('abaixo do limite guarda tudo, na ordem', () => {
    const buffer = new BufferCircular(1024);
    buffer.acrescentar(codificar('um\n'));
    buffer.acrescentar(codificar('dois\n'));
    expect(decodificarRigido(buffer.conteudo())).toBe('um\ndois\n');
  });

  it('começa vazio', () => {
    expect(new BufferCircular(16).conteudo()).toHaveLength(0);
  });

  it('acima do limite mantém os últimos 2 MiB (cortando no primeiro limite seguro)', () => {
    const limite = 2 * 1024 * 1024;
    const buffer = new BufferCircular(limite);
    const linha = 'x'.repeat(99) + '\n'; // 100 bytes
    const total = 3 * 1024 * 1024;
    const bloco = codificar(linha.repeat(1000));
    for (let escrito = 0; escrito < total; escrito += bloco.length) buffer.acrescentar(bloco);
    const conteudo = buffer.conteudo();
    expect(conteudo.length).toBeLessThanOrEqual(limite);
    // O corte só descarta o resto de uma linha: perde menos de 100 bytes além do limite.
    expect(conteudo.length).toBeGreaterThan(limite - 100);
    expect(decodificarRigido(conteudo.subarray(conteudo.length - 100))).toBe(linha);
    expect(conteudo[0]).toBe('x'.charCodeAt(0));
    expect(decodificarRigido(conteudo).length % 100).toBe(0);
  });

  it('o conteúdo guardado são sempre os bytes finais do que entrou', () => {
    const buffer = new BufferCircular(256);
    let tudo = '';
    for (let i = 0; i < 400; i++) {
      const linha = `linha ${i}\n`;
      tudo += linha;
      buffer.acrescentar(codificar(linha));
    }
    const conteudo = decodificarRigido(buffer.conteudo());
    expect(tudo.endsWith(conteudo)).toBe(true);
    expect(conteudo.length).toBeLessThanOrEqual(256);
    expect(conteudo.startsWith('linha ')).toBe(true);
  });

  it('nunca começa no meio de um caractere UTF-8', () => {
    // Cada ESC abre uma sequência inteira; o texto entre elas é de caracteres de 3 bytes.
    for (let deslocamento = 0; deslocamento < 7; deslocamento++) {
      const buffer = new BufferCircular(64);
      buffer.acrescentar(codificar('a'.repeat(deslocamento)));
      for (let i = 0; i < 40; i++) buffer.acrescentar(codificar('日本語日本語\x1b[0m'));
      const conteudo = buffer.conteudo();
      expect(conteudo.length).toBeGreaterThan(0);
      expect(() => decodificarRigido(conteudo)).not.toThrow();
      expect(conteudo[0]! & 0b1100_0000).not.toBe(0b1000_0000);
    }
  });

  it('nunca começa no meio de uma sequência de escape', () => {
    for (let deslocamento = 0; deslocamento < 20; deslocamento++) {
      const buffer = new BufferCircular(100);
      buffer.acrescentar(codificar('z'.repeat(deslocamento)));
      for (let i = 0; i < 30; i++) buffer.acrescentar(codificar('\x1b[38;5;196mvermelho\x1b[0m\n'));
      const texto = decodificarRigido(buffer.conteudo());
      expect(texto.length).toBeGreaterThan(0);
      // Ou abre uma sequência inteira, ou começa numa linha nova.
      expect(texto.startsWith('\x1b[')).toBe(true);
    }
  });

  it('sem nenhum limite seguro dentro do que cabe, devolve vazio em vez de um pedaço de sequência', () => {
    const buffer = new BufferCircular(8);
    buffer.acrescentar(codificar('abcdefghijklmnopqrstuvwxyz'));
    expect(buffer.conteudo()).toHaveLength(0);
  });

  it('um único bloco maior que o limite também é cortado', () => {
    const buffer = new BufferCircular(32);
    buffer.acrescentar(codificar('a\n'.repeat(100)));
    const conteudo = buffer.conteudo();
    expect(conteudo.length).toBeLessThanOrEqual(32);
    expect(decodificarRigido(conteudo)).toBe('a\n'.repeat(conteudo.length / 2));
  });
});
