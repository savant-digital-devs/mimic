import { app, BrowserWindow } from 'electron';

/**
 * Pede a trava de instância única (por `userData`: cada pasta de dados tem a sua). Devolve falso se outro Mimic já a tem; quem
 * chama então encerra. A segunda instância não passa nada adiante: os argumentos dela são ignorados (nunca viram projeto
 * nem opção de depuração), e a instância viva só restaura e foca a janela.
 */
export function pedirInstanciaUnica(aoPedirFoco: () => void): boolean {
  if (!app.requestSingleInstanceLock()) return false;
  // De propósito sem ler os argumentos do evento.
  app.on('second-instance', () => {
    void app.whenReady().then(() => {
      focarJanela();
      aoPedirFoco();
    });
  });
  return true;
}

/** Restaura (se minimizada), mostra e foca a janela existente. O Windows pode recusar o foco a um processo em segundo plano. */
export function focarJanela(): void {
  const janela = BrowserWindow.getAllWindows()[0];
  if (janela === undefined || janela.isDestroyed()) return;
  if (janela.isMinimized()) janela.restore();
  if (!janela.isVisible()) janela.show();
  janela.focus();
}
