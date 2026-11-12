import { appendFileSync, mkdirSync, renameSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';

// Log local do Mimic: `<dados>\logs\mimic.log`, uma linha JSON por evento, 5 MB × 3 arquivos. Só o processo principal grava
// (o de terminais e o vigia mandam eventos a ele). Nunca entra conteúdo de arquivo, de terminal, da área de transferência
// nem variável de ambiente: `dados` só aceita as chaves abaixo e `registrarErro` grava apenas nome e código do erro.

export type NivelDeLog = 'info' | 'aviso' | 'erro';
export type ChaveDeDados = 'canal' | 'operacao' | 'caminho' | 'duracaoMs' | 'pid' | 'estado' | 'tentativa' | 'versao';
export type DadosDeLog = Partial<Record<ChaveDeDados, string | number>>;

export interface EventoDeLog {
  nivel: NivelDeLog;
  origem: string;
  codigo: string;
  dados?: DadosDeLog;
}

export const TAMANHO_MAXIMO = 5 * 1024 * 1024;
export const ARQUIVOS_MAXIMOS = 3;
export const TAMANHO_DO_VALOR = 300;

const CHAVES: readonly string[] = ['canal', 'operacao', 'caminho', 'duracaoMs', 'pid', 'estado', 'tentativa', 'versao'];

const cortar = (valor: string | number): string | number => (typeof valor === 'string' && valor.length > TAMANHO_DO_VALOR ? valor.slice(0, TAMANHO_DO_VALOR) : valor);

export interface Log {
  registrar(evento: EventoDeLog): void;
  registrarErro(origem: string, codigo: string, erro: unknown): void;
  /** Só para os chamadores antigos (`arquivos/registro-minimo`): campo `evento` e dados livres, com o mesmo corte e a mesma rotação. */
  registrarLegado(nivel: 'info' | 'erro', evento: string, dados: Record<string, string | number | boolean>): void;
}

export function criarLog(pastaDados: string): Log {
  const pasta = join(pastaDados, 'logs');
  const atual = join(pasta, 'mimic.log');
  const numerado = (n: number): string => join(pasta, `mimic.${n}.log`);
  let tamanho: number | undefined;

  function rotacionar(): void {
    // mimic.2.log é descartado; mimic.1.log vira .2; mimic.log vira .1.
    for (let n = ARQUIVOS_MAXIMOS - 1; n >= 1; n--) {
      const destino = numerado(n);
      const origem = n === 1 ? atual : numerado(n - 1);
      rmSync(destino, { force: true });
      try {
        renameSync(origem, destino);
      } catch (erro) {
        if ((erro as NodeJS.ErrnoException).code !== 'ENOENT') throw erro;
      }
    }
    tamanho = 0;
  }

  function gravar(linha: Record<string, unknown>): void {
    // O log nunca derruba quem o chama (nem muda a resposta à interface): falha de disco aqui é engolida.
    try {
      mkdirSync(pasta, { recursive: true });
      const texto = `${JSON.stringify({ quando: new Date().toISOString(), ...linha })}\n`;
      const bytes = Buffer.byteLength(texto);
      tamanho ??= (() => {
        try {
          return statSync(atual).size;
        } catch {
          return 0;
        }
      })();
      if (tamanho > 0 && tamanho + bytes > TAMANHO_MAXIMO) rotacionar();
      appendFileSync(atual, texto);
      tamanho += bytes;
    } catch {
      tamanho = undefined;
    }
  }

  function dadosPermitidos(dados: object | undefined): Record<string, string | number> {
    const saida: Record<string, string | number> = {};
    for (const [chave, valor] of Object.entries(dados ?? {})) {
      if (CHAVES.includes(chave) && (typeof valor === 'string' || typeof valor === 'number')) saida[chave] = cortar(valor);
    }
    return saida;
  }

  return {
    registrar: ({ nivel, origem, codigo, dados }) => gravar({ nivel, origem: cortar(origem), codigo: cortar(codigo), ...dadosPermitidos(dados) }),
    registrarErro(origem, codigo, erro) {
      // Só o nome da classe e o código (`code`) do erro; a mensagem pode carregar caminho ou conteúdo.
      const nome = erro instanceof Error ? erro.name : typeof erro;
      const codigoDoErro = typeof (erro as { code?: unknown } | null)?.code === 'string' ? (erro as { code: string }).code : undefined;
      gravar({ nivel: 'erro', origem: cortar(origem), codigo: cortar(codigo), estado: cortar([nome, codigoDoErro].filter(Boolean).join(' ')) });
    },
    registrarLegado(nivel, evento, dados) {
      const cortados = Object.fromEntries(Object.entries(dados).map(([k, v]) => [k, typeof v === 'string' ? cortar(v) : v]));
      gravar({ nivel, evento, ...cortados });
    },
  };
}

let ativo: Log | undefined;

/** Aponta o log do processo para a pasta de dados. Chamado uma vez, logo depois de `prepararPastaDeDados`. */
export function iniciarLog(pastaDados: string): void {
  ativo = criarLog(pastaDados);
}

/** Sem `iniciarLog` antes, não grava nada. */
export function registrar(evento: EventoDeLog): void {
  ativo?.registrar(evento);
}

export function registrarErro(origem: string, codigo: string, erro: unknown): void {
  ativo?.registrarErro(origem, codigo, erro);
}
