import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { NOME_DA_PASTA_HOSTIL, comPrefixoLongo, gerarBasico, gerarHostil, marcarSomenteLeitura, registrarNaoGerado, removerJuncoes } from '../dados/gerar.mjs';
import { pastaTemporaria } from './temporaria';

export type TipoDeProjeto = 'basico' | 'estados' | 'grande' | 'hostil' | 'markdown' | `git:${string}`;

export interface OpcoesDeProjeto {
  /** Marca os arquivos como somente leitura (atributo do Windows). `limpar` desfaz antes de apagar. */
  somenteLeitura?: boolean;
}

export interface ProjetoDeTeste {
  /** Pasta do projeto, em caminho canônico (nome longo). */
  pasta: string;
  /** Apaga tudo o que o projeto criou, sem seguir junções. Pode ser chamada mais de uma vez. */
  limpar(): Promise<void>;
}

let readmeRegistrado = false;

/**
 * Cria uma cópia nova do projeto de teste em pasta temporária. Nesta parte (A) só `basico` e `hostil` são gerados; os demais
 * tipos pertencem à parte B (D-111) e lançam erro.
 */
export async function criarProjeto(tipo: TipoDeProjeto, opcoes: OpcoesDeProjeto = {}): Promise<ProjetoDeTeste> {
  if (tipo !== 'basico' && tipo !== 'hostil') throw new Error(`criarProjeto('${tipo}'): gerado na parte B (tarefa 14 do plano 01, D-111).`);
  const base = pastaTemporaria(`mimic-${tipo}-`);
  if (!readmeRegistrado) {
    readmeRegistrado = true;
    registrarNaoGerado(base);
  }
  let pasta: string;
  try {
    if (tipo === 'basico') {
      gerarBasico(base, { somenteLeitura: opcoes.somenteLeitura === true });
      pasta = base;
    } else {
      pasta = gerarHostil(base);
    }
  } catch (erro) {
    await apagar(base, tipo);
    throw erro;
  }
  let limpo = false;
  return {
    pasta,
    async limpar() {
      if (limpo) return;
      limpo = true;
      await apagar(base, tipo);
    },
  };
}

async function apagar(base: string, tipo: TipoDeProjeto): Promise<void> {
  if (tipo === 'hostil') removerJuncoes(join(base, NOME_DA_PASTA_HOSTIL));
  else marcarSomenteLeituraSePreciso(base);
  await rm(comPrefixoLongo(base), { recursive: true, force: true, maxRetries: 3 });
}

function marcarSomenteLeituraSePreciso(base: string): void {
  try {
    marcarSomenteLeitura(base, false);
  } catch {
    // Pasta já apagada ou incompleta: o rm a seguir decide.
  }
}
