// Observador de disco (D-052, D-144): o único lugar que carrega o `@parcel/watcher`, por `createRequire` (como o teste de
// fumaça dos nativos), atrás de uma interface própria. Uma assinatura recursiva por raiz, ignorando `.git` em qualquer nível
// (o padrão, da árvore); quem observa outra coisa — a pasta do git, F-10 — passa a própria lista em `opcoes.ignorar`.
// A assinatura passa pelo prazo de 2 s (D-105): a que chega depois é cancelada na hora. Nada aqui lança para fora: falha vira
// `Resultado` ou `aoErro`, e o log leva só códigos, nunca caminho nem nome.
import { createRequire } from 'node:module';
import type { AsyncSubscription, Event as EventoDoWatcher, Options, SubscribeCallback } from '@parcel/watcher';
import { falha, ok, type Resultado } from '../../compartilhado/erros';
import { registrarErro } from '../log/log';
import { comPrazo, PRAZO_PADRAO_MS } from './prazo';

export interface EventoDeDisco {
  caminho: string;
  tipo: 'criado' | 'alterado' | 'removido';
}

export interface Assinatura {
  cancelar(): Promise<void>;
}

export interface OpcoesDaAssinatura {
  /**
   * O que a assinatura ignora, no lugar do padrão (`.git` em qualquer nível): caminhos relativos à raiz ou globs, como o
   * `@parcel/watcher` os recebe. Lista vazia não ignora nada.
   */
  ignorar?: readonly string[];
}

export interface Observador {
  assinar(
    raiz: string,
    aoEventos: (eventos: readonly EventoDeDisco[]) => void,
    aoErro: (erro: unknown) => void,
    opcoes?: OpcoesDaAssinatura,
  ): Promise<Resultado<Assinatura>>;
}

interface ModuloDoWatcher {
  subscribe(dir: string, fn: SubscribeCallback, opts?: Options): Promise<AsyncSubscription>;
}

const IGNORAR: readonly string[] = ['.git', '**/.git', '**/.git/**'];

/**
 * O backend nativo do Windows (ReadDirectoryChangesW), sempre. Sem ele, o `@parcel/watcher` tenta antes o Watchman rodando
 * `watchman` pelo shell a cada assinatura: um processo a mais procurado no PATH e na pasta atual, que nesta máquina levava a
 * assinatura a mais de 5 s (estourando o prazo de 2 s e deixando a observação em `falhou`).
 */
const opcoesDaAssinatura = (ignorar: readonly string[] = IGNORAR): Options => ({ ignore: [...ignorar], backend: 'windows' });

const TIPOS: Record<EventoDoWatcher['type'], EventoDeDisco['tipo']> = { create: 'criado', update: 'alterado', delete: 'removido' };

const carregar = createRequire(__filename);
let modulo: ModuloDoWatcher | undefined;

/** Carrega o módulo nativo na primeira assinatura (não na partida, RG-3). Falha → `undefined`, registrada uma vez por tentativa. */
function watcher(): ModuloDoWatcher | undefined {
  if (modulo) return modulo;
  try {
    const carregado = carregar('@parcel/watcher') as Partial<ModuloDoWatcher>;
    if (typeof carregado.subscribe !== 'function') throw new Error('a interface do @parcel/watcher não é a esperada');
    modulo = carregado as ModuloDoWatcher;
    return modulo;
  } catch (erro) {
    registrarErro('arquivos', 'arquivos.observador_carregar', erro);
    return undefined;
  }
}

/** Desfaz uma assinatura nativa sem lançar e sem esperar mais que o prazo; o erro só vai ao log. */
async function desfazer(assinatura: AsyncSubscription): Promise<void> {
  try {
    const resultado = await comPrazo(async () => {
      await assinatura.unsubscribe();
      return ok(undefined);
    }, PRAZO_PADRAO_MS);
    if (!resultado.ok) registrarErro('arquivos', 'arquivos.observador_cancelar', new Error(resultado.erro.codigo));
  } catch (erro) {
    registrarErro('arquivos', 'arquivos.observador_cancelar', erro);
  }
}

/** Chama o ouvinte de quem assinou sem deixar exceção voltar à linha nativa (viraria exceção solta no principal). */
function chamarSemLancar(fn: () => void): void {
  try {
    fn();
  } catch (erro) {
    registrarErro('arquivos', 'arquivos.observador_ouvinte', erro);
  }
}

export function criarObservador(): Observador {
  return {
    async assinar(raiz, aoEventos, aoErro, opcoes) {
      const w = watcher();
      if (!w) return falha('INESPERADO');
      // Só a assinatura viva repassa eventos: antes de devolvida (prazo estourado) e depois de cancelada, o callback cala.
      let viva = false;
      const callback: SubscribeCallback = (erro, eventos) => {
        if (!viva) return;
        if (erro) {
          chamarSemLancar(() => aoErro(erro));
          return;
        }
        if (eventos.length === 0) return;
        const traduzidos = eventos.map((e): EventoDeDisco => ({ caminho: e.path, tipo: TIPOS[e.type] ?? 'alterado' }));
        chamarSemLancar(() => aoEventos(traduzidos));
      };
      let resultado: Resultado<AsyncSubscription>;
      try {
        resultado = await comPrazo(async (sinal) => {
          const nativa = await w.subscribe(raiz, callback, opcoesDaAssinatura(opcoes?.ignorar));
          if (sinal.aborted) {
            // Chegou depois do prazo: quem esperava já recebeu TEMPO_ESGOTADO; não pode sobrar assinatura.
            await desfazer(nativa);
            return falha('TEMPO_ESGOTADO');
          }
          return ok(nativa);
        }, PRAZO_PADRAO_MS);
      } catch (erro) {
        registrarErro('arquivos', 'arquivos.observador_assinar', erro);
        return falha('INESPERADO');
      }
      if (!resultado.ok) return resultado;
      const nativa = resultado.valor;
      viva = true;
      return ok({
        async cancelar() {
          if (!viva) return;
          viva = false;
          await desfazer(nativa);
        },
      });
    },
  };
}

/**
 * O observador do artefato. No de teste, a variável de ambiente lida abaixo troca pelo substituto: `falha` (assinar devolve
 * INESPERADO) ou `mudo` (assina e nunca emite); valor desconhecido é ignorado. Fora do artefato de teste o nome da variável nem
 * existe (D-128 (3)); por isso ele não aparece neste comentário, que o build de uso diário mantém.
 */
export function observadorDoArtefato(): Observador {
  if (__MIMIC_TESTE__) {
    const pedido = process.env.MIMIC_TESTE_OBSERVADOR;
    if (pedido === 'falha') return { assinar: () => Promise.resolve(falha('INESPERADO')) };
    if (pedido === 'mudo') return { assinar: () => Promise.resolve(ok({ cancelar: () => Promise.resolve() })) };
  }
  return criarObservador();
}
