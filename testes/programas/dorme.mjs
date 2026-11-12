// Dorme o tempo pedido (ms, padrão 10 minutos) e sai. Serve de neto: um processo que só existe para ser encerrado.
const ms = Number(process.argv[2] ?? 600_000);
setTimeout(() => undefined, ms);
