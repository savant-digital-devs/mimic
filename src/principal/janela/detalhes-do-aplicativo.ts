// D-282: os detalhes que o Windows usa no botão da barra de tarefas e ao fixar o Mimic nela: o id do aplicativo, o ícone
// (num .ico do disco) e o comando para abrir de novo. Instalado pela atualização (versoes\<nome>\Mimic.exe), o comando abre
// o atalho do Menu Iniciar, que sempre aponta para a versão mais nova; aberto de outro lugar, o próprio executável.
import { join, sep } from 'node:path';

export interface LugaresDoAplicativo {
  raiz: string;
  pastaDoAtalho: string;
  pastaDoWindows: string;
}

export function comandoParaReabrir(executavel: string, lugares: LugaresDoAplicativo): string {
  const instalado = executavel.toLowerCase().startsWith(join(lugares.raiz, 'versoes').toLowerCase() + sep);
  return instalado ? `"${join(lugares.pastaDoWindows, 'explorer.exe')}" "${join(lugares.pastaDoAtalho, 'Mimic.lnk')}"` : `"${executavel}"`;
}
