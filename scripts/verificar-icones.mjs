// Linha de comando da verificação dos ícones copiados (D-150, CA-09.4). A lógica mora em icones-verificacao.mjs; aqui a
// verificação roda sempre, sem guarda de "fui chamado direto?" (que falhava aberta com o repositório aberto por junção).
// Sai com código 1 e a lista dos problemas se algo falhar.
//
// Uso: node scripts/verificar-icones.mjs [--pasta <dir>]   (padrão: src/interface/icones)
import { resolve } from 'node:path';
// Quem quiser as funções (testes, build) importa icones-verificacao.mjs: importar este arquivo roda a verificação.
import { PASTA_PADRAO, verificarERelatar } from './icones-verificacao.mjs';

const argumentos = process.argv.slice(2);
const indice = argumentos.indexOf('--pasta');
const pasta = indice >= 0 && argumentos[indice + 1] ? resolve(argumentos[indice + 1]) : PASTA_PADRAO;
if (!verificarERelatar(pasta)) process.exit(1);
