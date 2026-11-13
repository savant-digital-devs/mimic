import { describe, expect, it } from 'vitest';
import { descarregarAoSair } from './descarregar-ao-sair';

/** Um `app` de mentira: `quit()` dispara os `before-quit` na ordem e só "sai" se nenhum impedir. */
function appFalso() {
  const ouvintes: Array<(evento: { preventDefault(): void }) => void> = [];
  let saiu = false;
  const app = {
    on(_nome: 'before-quit', ouvinte: (evento: { preventDefault(): void }) => void) {
      ouvintes.push(ouvinte);
      return app;
    },
    quit() {
      let impedido = false;
      const evento = { preventDefault: () => (impedido = true) };
      for (const ouvinte of ouvintes) ouvinte(evento);
      if (!impedido) saiu = true;
    },
  };
  return { app, saiu: () => saiu };
}

/** Uma gravação que só termina quando o teste manda. */
function gravacaoPendente() {
  let terminar!: () => void;
  const promessa = new Promise<void>((resolver) => (terminar = resolver));
  let chamadas = 0;
  return { tarefa: () => ((chamadas += 1), promessa), terminar: () => terminar(), chamadas: () => chamadas };
}

describe('descarregarAoSair (CA-D.3, D-108: o que foi mudado chega ao disco antes de o Mimic sair)', () => {
  it('impede a saída até a gravação terminar e então pede a saída de novo', async () => {
    const { app, saiu } = appFalso();
    const gravacao = gravacaoPendente();
    descarregarAoSair(app, gravacao.tarefa);
    app.quit();
    expect(saiu()).toBe(false);
    gravacao.terminar();
    await new Promise((r) => setTimeout(r, 0));
    expect(saiu()).toBe(true);
    expect(gravacao.chamadas()).toBe(1);
  });

  it('outro pedido de saída durante a gravação (o supervisor que terminou antes) continua impedido', () => {
    const { app, saiu } = appFalso();
    const gravacao = gravacaoPendente();
    descarregarAoSair(app, gravacao.tarefa);
    app.quit();
    // O supervisor de terminais, sem terminal aberto, termina na hora e pede a saída de novo.
    app.quit();
    expect(saiu()).toBe(false);
    expect(gravacao.chamadas()).toBe(1);
  });

  it('a gravação que falha também deixa sair', async () => {
    const { app, saiu } = appFalso();
    descarregarAoSair(app, () => Promise.reject(new Error('disco')));
    app.quit();
    await new Promise((r) => setTimeout(r, 0));
    expect(saiu()).toBe(true);
  });
});
