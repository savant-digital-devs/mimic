// Despeja o mais rápido que der N MiB de texto no stdout, sem pausa, e termina com a linha "FIM". Uso: node rajada.mjs [MiB]
const mib = Number(process.argv[2] ?? 8);
const bloco = `${'x'.repeat(1023)}\n`.repeat(1024);
for (let i = 0; i < mib; i++) process.stdout.write(bloco);
process.stdout.write('FIM\n');
