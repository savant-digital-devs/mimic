// Gravar o pendente antes de sair (D-108, CA-D.3). O `before-quit` impede a saída enquanto a gravação corre e pede a saída
// de novo quando ela termina. Outros ouvintes (o supervisor de terminais) também impedem e pedem de novo: um pedido que chega
// durante a gravação precisa continuar impedido, senão o processo sai no meio da escrita e a mudança se perde (D-140).
/** O que se usa do `app` do Electron (o próprio `app` serve). */
export interface AppQueSai {
  on(evento: 'before-quit', ouvinte: (evento: { preventDefault(): void }) => void): unknown;
  quit(): void;
}

export function descarregarAoSair(app: AppQueSai, descarregar: () => Promise<void>): void {
  let gravando = false;
  let gravado = false;
  app.on('before-quit', (evento) => {
    if (gravado) return;
    evento.preventDefault();
    if (gravando) return;
    gravando = true;
    // A falha de gravação já foi avisada pelo armazém (aoFalharGravacao): não segura o Mimic aberto.
    void descarregar()
      .catch(() => undefined)
      .finally(() => {
        gravado = true;
        app.quit();
      });
  });
}
