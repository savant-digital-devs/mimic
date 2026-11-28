// Ctrl+1 a Ctrl+9 da coluna da esquerda (R-06.8, D-121; desde F-17, R-17.1, ativam o 1º ao 9º workspace, não mais projetos):
// globais, pela posição física da tecla, também com o foco no terminal (teclas-do-mimic.ts as deixa passar). Alt e AltGr nunca
// disparam (o registro de atalhos.ts já recusa; I11). Só as posições ocupadas viram atalho: com três workspaces, Ctrl+4 segue
// para quem tiver o foco.
import type { RegistroDeAtalhos } from '../atalhos/atalhos';
import { atalhoDaPosicao, MAXIMO_DE_ATALHOS } from './barra';

/**
 * Registra um atalho por posição ocupada (até a nona) e devolve a função que desfaz todos. `ativarNaPosicao` recebe a
 * posição (0 = primeiro) e deve ler a coluna na hora da tecla, não a do registro.
 */
export function registrarAtalhosDosProjetos(registrar: RegistroDeAtalhos['registrarAtalho'], quantos: number, ativarNaPosicao: (posicao: number) => void): () => void {
  const desfazer: Array<() => void> = [];
  for (let posicao = 0; posicao < Math.min(quantos, MAXIMO_DE_ATALHOS); posicao++) {
    const atalho = atalhoDaPosicao(posicao)!;
    desfazer.push(registrar({ codigo: atalho.codigo, ctrl: true, contexto: 'global', acao: () => ativarNaPosicao(posicao) }));
  }
  return () => {
    for (const d of desfazer.splice(0)) d();
  };
}
