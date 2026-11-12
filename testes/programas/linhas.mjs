// Escreve N linhas numeradas ("linha 1" ... "linha N") e sai.
// Uso: node linhas.mjs [N=100] [porSegundo]
// Sem `porSegundo`, escreve tudo de uma vez. Com ele, mantém esse ritmo médio (a cada 10 ms escreve as linhas devidas).
const total = Number(process.argv[2] ?? 100);
const porSegundo = process.argv[3] === undefined ? 0 : Number(process.argv[3]);

if (porSegundo <= 0) {
  for (let i = 1; i <= total; i++) process.stdout.write(`linha ${i}\n`);
} else {
  const inicio = performance.now();
  let escritas = 0;
  const relogio = setInterval(() => {
    const devidas = Math.min(total, Math.floor(((performance.now() - inicio) * porSegundo) / 1000));
    let lote = '';
    while (escritas < devidas) lote += `linha ${++escritas}\n`;
    if (lote) process.stdout.write(lote);
    if (escritas >= total) clearInterval(relogio);
  }, 10);
}
