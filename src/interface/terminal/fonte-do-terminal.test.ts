import { describe, expect, it } from 'vitest';
import { corrigirFonteDoCanvas, fonteSemEspacosNasPontas } from './fonte-do-terminal';

// D-263: o WebGL do xterm manda a fonte com espaço na frente, que este Chromium recusa.
describe('fonte do canvas do terminal', () => {
  it('tira os espaços das pontas e deixa o resto como está', () => {
    expect(fonteSemEspacosNasPontas(" 400 14px 'JetBrains Mono'")).toBe("400 14px 'JetBrains Mono'");
    expect(fonteSemEspacosNasPontas("italic 700 14px 'JetBrains Mono'")).toBe("italic 700 14px 'JetBrains Mono'");
    expect(fonteSemEspacosNasPontas(12)).toBe(12);
  });

  it('a correção passa pelo setter original já sem os espaços', () => {
    let guardada = '10px sans-serif';
    const prototipo = {} as { font: string };
    Object.defineProperty(prototipo, 'font', {
      configurable: true,
      get: () => guardada,
      set: (v: string) => {
        if (!v.startsWith(' ')) guardada = v;
      },
    });
    corrigirFonteDoCanvas(prototipo);
    const ctx = Object.create(prototipo) as { font: string };
    ctx.font = " 400 14px 'JetBrains Mono'";
    expect(ctx.font).toBe("400 14px 'JetBrains Mono'");
  });
});
