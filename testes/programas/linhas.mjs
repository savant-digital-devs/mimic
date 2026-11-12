// Escreve N linhas numeradas ("linha 1" ... "linha N") e sai. Uso: node linhas.mjs [N]
const total = Number(process.argv[2] ?? 100);
for (let i = 1; i <= total; i++) process.stdout.write(`linha ${i}\n`);
