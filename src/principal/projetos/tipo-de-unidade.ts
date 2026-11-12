// Tipo da unidade de uma pasta de projeto (D-110), para o aviso de R-01.4 ("Pasta em rede ou removível"). Rede sai da chave
// canônica (UNC), sem processo. Letra de unidade: uma consulta por letra na sessão, em cache, por `powershell.exe` com caminho
// absoluto, sem shell e com limite de 2 s. Falha ou prazo estourado dá `desconhecida`, que não fica em cache. Nada aqui
// registra caminho.
import { execFile } from 'node:child_process';
import { join } from 'node:path';

export type TipoDeUnidade = 'fixa' | 'removivel' | 'rede' | 'desconhecida';

/** Roda um programa sem shell e devolve a saída padrão. Rejeita em falha; `sinal` abortado encerra o processo. */
export type Executor = (arquivo: string, args: string[], sinal: AbortSignal) => Promise<string>;

export const LIMITE_DA_CONSULTA_MS = 2000;

const POWERSHELL = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');

const executarDeVerdade: Executor = (arquivo, args, sinal) =>
  new Promise((resolver, rejeitar) => {
    execFile(arquivo, args, { shell: false, windowsHide: true, signal: sinal, encoding: 'utf8', maxBuffer: 4096 }, (erro, saida) => (erro ? rejeitar(erro) : resolver(saida)));
  });

/** `System.IO.DriveType` (nomes invariantes do .NET, não traduzidos) → tipo do Mimic. */
const POR_DRIVE_TYPE: Record<string, TipoDeUnidade> = {
  Fixed: 'fixa',
  Ram: 'fixa',
  Removable: 'removivel',
  CDRom: 'removivel',
  Network: 'rede',
};

export interface OpcoesDoTipoDeUnidade {
  executar?: Executor;
  limiteMs?: number;
  /** Caminho do `powershell.exe`. Padrão: `%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe`. */
  powershell?: string;
}

/** Comando da consulta de uma letra já validada (uma letra ASCII): nada vindo de fora entra no texto do comando. */
export const comandoDaConsulta = (letra: string): string => `[System.IO.DriveInfo]::new('${letra}:').DriveType`;

/** Cria a função de consulta, com o cache da sessão. */
export function criarTipoDeUnidade(opcoes: OpcoesDoTipoDeUnidade = {}): (chave: string) => Promise<TipoDeUnidade> {
  const executar = opcoes.executar ?? executarDeVerdade;
  const limiteMs = opcoes.limiteMs ?? LIMITE_DA_CONSULTA_MS;
  const powershell = opcoes.powershell ?? POWERSHELL;
  const cache = new Map<string, Promise<TipoDeUnidade>>();

  const consultar = async (letra: string): Promise<TipoDeUnidade> => {
    const controle = new AbortController();
    let relogio: ReturnType<typeof setTimeout> | undefined;
    const prazo = new Promise<TipoDeUnidade>((resolver) => {
      relogio = setTimeout(() => {
        controle.abort();
        resolver('desconhecida');
      }, limiteMs);
    });
    const consulta = executar(powershell, ['-NoProfile', '-NonInteractive', '-Command', comandoDaConsulta(letra)], controle.signal).then(
      (saida) => POR_DRIVE_TYPE[saida.trim()] ?? 'desconhecida',
      () => 'desconhecida' as const,
    );
    try {
      return await Promise.race([consulta, prazo]);
    } finally {
      clearTimeout(relogio);
    }
  };

  return (chave) => {
    const c = chave.replace(/\//g, '\\');
    if (c.startsWith('\\\\')) return Promise.resolve('rede');
    const letra = /^([a-z]):/i.exec(c)?.[1]?.toUpperCase();
    if (letra === undefined) return Promise.resolve('desconhecida');
    const emCache = cache.get(letra);
    if (emCache) return emCache;
    const pedido = consultar(letra).then((tipo) => {
      // Só resposta conhecida fica: `desconhecida` (prazo, falha) é tentada de novo na próxima abertura.
      if (tipo === 'desconhecida') cache.delete(letra);
      return tipo;
    });
    cache.set(letra, pedido);
    return pedido;
  };
}
