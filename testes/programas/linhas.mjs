// Escreve N linhas numeradas ("linha 1" ... "linha N") e sai.
// Uso: node linhas.mjs [N=100] [porSegundo]
// Sem `porSegundo`, escreve tudo de uma vez. Com ele, mantém esse ritmo médio (a cada 10 ms escreve as linhas devidas)
// e, se a entrada for um terminal, a tecla "d" (seguida de Enter) despeja cerca de 3 MiB de linhas "x...x" (que não
// entram na numeração) para a prova de contrapressão: ela só bloqueia a escrita enquanto a saída estiver pausada.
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
    if (escritas >= total) {
      clearInterval(relogio);
      process.stdin.pause();
    }
  }, 10);

  if (process.stdin.isTTY) {
    const bloco = `${'x'.repeat(99)}\n`.repeat(1024);
    process.stdin.on('data', (dados) => {
      if (dados.toString().includes('d')) for (let i = 0; i < 31; i++) process.stdout.write(bloco);
    });
  }
}
