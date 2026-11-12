// Devolve cada linha recebida no stdin com o prefixo "eco:". Sai no fim do stdin.
import { createInterface } from 'node:readline';

createInterface({ input: process.stdin }).on('line', (linha) => process.stdout.write(`eco:${linha}\n`));
