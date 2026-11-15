// O gerente de linguagem da página: um só, criado na primeira chamada, sobre as funções fixas de `window.mimic.linguagem`.
import { criarGerenteDeLinguagem, type GerenteDeLinguagem } from './gerente-de-linguagem';

let unico: GerenteDeLinguagem | null = null;

export function gerenteDeLinguagem(): GerenteDeLinguagem {
  unico ??= criarGerenteDeLinguagem(window.mimic);
  return unico;
}
