/** Códigos de erro das operações de arquivo confinadas. A interface recebe só o código e a mensagem. */
export type CodigoErroArquivo = 'CAMINHO_INVALIDO' | 'FORA_DO_PROJETO' | 'NAO_ENCONTRADO' | 'ERRO_DE_DISCO';

export interface ErroArquivo {
  codigo: CodigoErroArquivo;
  mensagem: string;
}

export type Resultado<T> = { ok: true; valor: T } | { ok: false; erro: ErroArquivo };

export function ok<T>(valor: T): Resultado<T> {
  return { ok: true, valor };
}

export function falha<T = never>(codigo: CodigoErroArquivo, mensagem: string): Resultado<T> {
  return { ok: false, erro: { codigo, mensagem } };
}
