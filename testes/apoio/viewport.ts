// Tamanhos do rastreador de telas e os parâmetros da emulação do viewport (sem Playwright, para o teste meta poder importar).

/** Alturas fixas por largura (plano 03, I17). Outra largura usa a proporção 16:10. */
export const ALTURAS: Readonly<Record<number, number>> = { 800: 500, 1280: 800, 1920: 1080 };

export function tamanhoDoRastreio(largura: number): { largura: number; altura: number } {
  if (!Number.isInteger(largura) || largura < 320) throw new Error(`Largura inválida para o rastreio: ${largura}`);
  return { largura, altura: ALTURAS[largura] ?? Math.round(largura * 0.625) };
}

/**
 * Parâmetros de `Emulation.setDeviceMetricsOverride` (CDP) para a área de conteúdo ter exatamente `largura` × `altura` px CSS,
 * independente da tela e da escala do Windows: a mesma técnica do viewport do Playwright. Escala 1 (px CSS = px do dispositivo
 * emulado), tela do mesmo tamanho, área de desktop (não móvel).
 */
export function metricasDoViewport(largura: number, altura: number) {
  return { width: largura, height: altura, deviceScaleFactor: 1, mobile: false, screenWidth: largura, screenHeight: altura, positionX: 0, positionY: 0 };
}
