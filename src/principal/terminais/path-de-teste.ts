// Só do artefato de teste (o index.ts chama dentro de `__MIMIC_TESTE__`): o PATH dos programas que os terminais rodam e que o
// Mimic procura. As pastas extras (o substituto do Claude e o node dos testes) vêm à frente, na ordem dada; das entradas do
// PATH sai toda pasta com um Claude (claude.exe, claude.cmd ou claude), para nenhum teste chamar o Claude real.

/** `path` e `extra` separados por ";"; `temClaude` diz se a pasta tem um Claude. Entradas vazias somem; as demais ficam como vieram. */
export function pathDeTeste(path: string, extra: string, temClaude: (pasta: string) => boolean): string {
  const daFrente = extra.split(';').filter((pasta) => pasta.trim() !== '');
  const restantes = path.split(';').filter((pasta) => pasta.trim() !== '' && !temClaude(pasta.replaceAll('"', '')));
  return [...daFrente, ...restantes].join(';');
}
