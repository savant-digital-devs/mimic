// Escreve uma linha "tique N" a cada I ms, T vezes, e sai. Uso: node emissor.mjs [I=100] [T=50]
const intervalo = Number(process.argv[2] ?? 100);
const vezes = Number(process.argv[3] ?? 50);
let n = 0;
const relogio = setInterval(() => {
  process.stdout.write(`tique ${++n}\n`);
  if (n >= vezes) clearInterval(relogio);
}, intervalo);
