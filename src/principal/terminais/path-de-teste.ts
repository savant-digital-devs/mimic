// Só do artefato de teste (o index.ts chama dentro de `__MIMIC_TESTE__`): o PATH dos programas que os terminais rodam e que o
// Mimic procura. As pastas extras (o substituto do Claude e o node dos testes) vêm à frente, na ordem dada; das entradas do
// PATH sai toda pasta com um Claude (claude.exe, claude.cmd ou claude), para nenhum teste chamar o Claude real.

/** `path` e `extra` separados por ";"; `temClaude` diz se a pasta tem um Claude. Entradas vazias somem; as demais ficam como vieram. */
export function pathDeTeste(path: string, extra: string, temClaude: (pasta: string) => boolean): string {
  const daFrente = extra.split(';').filter((pasta) => pasta.trim() !== '');
  const restantes = path.split(';').filter((pasta) => pasta.trim() !== '' && !temClaude(pasta.replaceAll('"', '')));
  return [...daFrente, ...restantes].join(';');
}

/**
 * Só do artefato de teste: a pasta de `testes/programas` entre as extras (o `gh.cmd` dos terminais mora nela, e o script do
 * substituto do `gh` que o executor roda fica ao lado), ou `null` se o apoio não a passou.
 */
export function pastaDosProgramasDeTeste(extra: string): string | null {
  const achada = extra
    .split(';')
    .map((pasta) => pasta.trim().replaceAll('"', ''))
    .find((pasta) => /[\\/]testes[\\/]programas[\\/]?$/i.test(pasta));
  return achada ?? null;
}
