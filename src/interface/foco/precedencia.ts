// Quem decide o foco quando duas regras valem ao mesmo tempo (D-135; R-06.9, R-06.13, D-104, D-134 (4)). Puro: sem DOM.
//
// 1. "Fechar projeto" ou "Remover da lista" pelo menu (ou as configurações de um projeto que saiu): o ícone de origem sai da
//    barra e a barra põe o foco no ícone do novo ativo (D-134 (4)). Isso vence a volta à região lembrada do novo ativo
//    (R-06.9, "trocar de projeto"): menus e diálogos devolvem o foco à origem, e a origem era a barra.
// 2. Fora disso, trocar de projeto volta à região e ao elemento em que ele estava (R-06.9); destino escondido, a visão na tela.
// 3. Abrir projeto foca a árvore (R-06.9), também quando a pasta era de um projeto já aberto; vence o item 2, porque chega
//    depois (a resposta de `projetos.abrir` vem depois da `projetos.mudou`).
// 4. O elemento com o foco sumiu da área principal sem troca de projeto (a área do indisponível saiu porque "Tentar de novo"
//    ou "Localizar pasta" deu certo, ou a árvore saiu porque o projeto ficou indisponível): o foco vai à árvore (ou à visão
//    na tela) ou à área do indisponível, nunca fica no corpo da página.
import type { EstadoDoProjeto } from '../estado/contrato';
import type { FocoDoProjeto } from '../estado/loja';
import { ladoDaRegiao, type Regiao } from '../estado/regiao';
import type { Lado } from '../visoes/layout';
import type { PedidoDeFoco } from './foco-pendente';

type Lembrados = Readonly<Partial<Record<Regiao, string | null>>>;

export interface TrocaDeProjeto {
  /** A barra acabou de pôr o foco no ícone deste projeto (item 1). */
  focoPostoPelaBarra: boolean;
  /** A região e o elemento em que o projeto estava (`focoPorProjeto` da loja). */
  lembrado: FocoDoProjeto | null;
  lembrados: Lembrados;
  /** Os lados da área principal na tela agora (nunca vazio). */
  ladosNaTela: readonly Lado[];
  arvoreNaTela: boolean;
}

/** O pedido de foco ao trocar de projeto, ou `null` para deixar o foco onde está. */
export function focoAoTrocarDeProjeto(troca: TrocaDeProjeto): PedidoDeFoco | null {
  const { lembrado, ladosNaTela, lembrados } = troca;
  if (troca.focoPostoPelaBarra || !lembrado) return null;
  const lado = ladoDaRegiao(lembrado.regiao);
  const escondido = (lado !== null && !ladosNaTela.includes(lado)) || (lembrado.regiao === 'arvore' && !troca.arvoreNaTela);
  // As abas do terminal podem ter sumido (o último terminal fechou em segundo plano): aí o foco vai ao lado do terminal. O
  // mesmo vale para as abas do editor, que somem com a última aba.
  if (!escondido) {
    if (lembrado.regiao === 'abas-do-terminal') {
      return { regiao: lembrado.regiao, elemento: lembrado.elemento, senao: [{ regiao: 'terminal', elemento: lembrados.terminal ?? null }] };
    }
    if (lembrado.regiao === 'abas-do-editor') {
      return { regiao: lembrado.regiao, elemento: lembrado.elemento, senao: [{ regiao: 'editor', elemento: lembrados.editor ?? null }] };
    }
    // O painel de contexto pode ter sido fechado desde então: aí o foco vai à visão que está na tela.
    if (lembrado.regiao === 'painel-de-contexto') {
      const lado = ladosNaTela[0] ?? 'editor';
      return { regiao: lembrado.regiao, elemento: lembrado.elemento, senao: [{ regiao: lado, elemento: lembrados[lado] ?? null }] };
    }
    return { regiao: lembrado.regiao, elemento: lembrado.elemento };
  }
  const destino = ladosNaTela[0] ?? 'editor';
  return { regiao: destino, elemento: lembrados[destino] ?? null };
}

/** Item 4: para onde vai o foco que caiu no corpo porque o elemento dele saiu da área principal. */
export function focoQuandoSomeOElemento(entrada: { estado: EstadoDoProjeto; arvoreNaTela: boolean; ladosNaTela: readonly Lado[]; lembrados: Lembrados }): PedidoDeFoco {
  // A área do indisponível ocupa a região do editor; o alvo dela é "Tentar de novo" (`data-foco-inicial`).
  if (entrada.estado === 'indisponivel') return { regiao: 'editor', elemento: null };
  if (entrada.arvoreNaTela) return { regiao: 'arvore', elemento: entrada.lembrados.arvore ?? null };
  const destino = entrada.ladosNaTela[0] ?? 'editor';
  return { regiao: destino, elemento: entrada.lembrados[destino] ?? null };
}

/** Item 3: a árvore do projeto aberto; se ela não estiver na tela, a visão que está (editor, senão terminal). */
export function pedidoAoAbrir(lembrados: Lembrados): PedidoDeFoco {
  return {
    regiao: 'arvore',
    elemento: lembrados.arvore ?? null,
    senao: [
      { regiao: 'editor', elemento: lembrados.editor ?? null },
      { regiao: 'terminal', elemento: lembrados.terminal ?? null },
    ],
  };
}

/** Quanto vale a marca da barra: o commit que troca o ativo roda os efeitos da área principal logo depois. */
export const VALIDADE_DA_RESERVA_MS = 1_000;

/**
 * A marca do item 1: a barra registra o projeto em cujo ícone pôs o foco; a área principal consome a marca ao reagir à
 * troca. Vale uma vez e por pouco tempo, para não segurar uma troca feita bem depois.
 */
export function criarReservaDaBarra(agora: () => number = () => performance.now()) {
  let marca: { projetoId: string; quando: number } | null = null;
  return {
    registrar(projetoId: string | null): void {
      marca = projetoId === null ? null : { projetoId, quando: agora() };
    },
    consumir(projetoId: string): boolean {
      const atual = marca;
      marca = null;
      return atual !== null && atual.projetoId === projetoId && agora() - atual.quando <= VALIDADE_DA_RESERVA_MS;
    },
  };
}

/** A marca única da janela (a barra registra, a área principal consome). */
export const reservaDaBarra = criarReservaDaBarra();
