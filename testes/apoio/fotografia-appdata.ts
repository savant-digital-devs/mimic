import { existsSync, readdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

/** Nome, tamanho e data de cada arquivo e pasta (recursivo) das pastas de dados reais do Mimic. */
export type Fotografia = Record<string, string>;

/** As pastas de dados que nenhum teste pode tocar: `%APPDATA%\Mimic`, `Mimic-dev` e `Electron`. */
export function pastasProtegidas(): string[] {
  const appdata = process.env.APPDATA ?? join(homedir(), 'AppData', 'Roaming');
  return ['Mimic', 'Mimic-dev', 'Electron'].map((nome) => join(appdata, nome));
}

/** Nome, tamanho e data de cada arquivo e pasta (recursivo); pasta ausente vira fotografia vazia. */
export function fotografar(raiz: string, base = raiz, resultado: Fotografia = {}): Fotografia {
  if (!existsSync(raiz)) return resultado;
  for (const nome of readdirSync(raiz)) {
    const caminho = join(raiz, nome);
    const info = statSync(caminho);
    resultado[caminho.slice(base.length)] = `${info.isDirectory() ? 'pasta' : info.size}|${info.mtimeMs}`;
    if (info.isDirectory()) fotografar(caminho, base, resultado);
  }
  return resultado;
}

export function diferencas(antes: Fotografia, depois: Fotografia): string[] {
  const achadas: string[] = [];
  for (const chave of new Set([...Object.keys(antes), ...Object.keys(depois)])) {
    if (antes[chave] !== depois[chave]) achadas.push(chave);
  }
  return achadas;
}

/** Fotografa as pastas protegidas agora; a função devolvida lista as mudanças em relação a este momento (vazia = intacto). */
export function fotografarProtegidas(): () => string[] {
  const antes = new Map(pastasProtegidas().map((pasta) => [pasta, fotografar(pasta)]));
  return () => {
    const falhas: string[] = [];
    for (const [pasta, fotoAntes] of antes) {
      const mudou = diferencas(fotoAntes, fotografar(pasta));
      if (mudou.length > 0) falhas.push(`A pasta ${pasta} mudou durante a suíte: ${mudou.slice(0, 10).join(', ')}`);
    }
    return falhas;
  };
}
