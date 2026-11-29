// Apoio dos testes do sino (fatia 19, F-18): o botão e a lista na barra de título, os ganchos do principal, a resposta da
// consulta `MimicAvisos` do substituto do `gh` e o registro de chamadas dele. Nunca o `gh` real nem a pasta pessoal real.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { Locator, Page } from '@playwright/test';
import type { MimicAberto } from './abrir-mimic';

interface GanchosDoSino {
  consultarAvisosAgora(): Promise<void>;
  avisarVersao(versao: string): void;
}

const barra = (janela: Page): Locator => janela.getByRole('banner', { name: 'Barra de título' });
/** O botão do sino ("Notificações, N não lidas"). */
export const sino = (janela: Page): Locator => barra(janela).getByRole('button', { name: /^Notificações, \d+ não lidas$/ });
/** A lista aberta do sino. */
export const listaDoSino = (janela: Page): Locator => janela.getByRole('dialog', { name: 'Notificações' });
/** Os botões dos avisos na lista aberta, na ordem. */
export const avisosDaLista = (janela: Page): Locator => listaDoSino(janela).locator('[data-aviso-id]');

export async function consultarAvisosAgora(mimic: MimicAberto): Promise<void> {
  await mimic.app.evaluate(() => (globalThis as unknown as { mimicTeste: GanchosDoSino }).mimicTeste.consultarAvisosAgora());
}

export async function avisarVersao(mimic: MimicAberto, versao: string): Promise<void> {
  await mimic.app.evaluate((_electron, v) => (globalThis as unknown as { mimicTeste: GanchosDoSino }).mimicTeste.avisarVersao(v), versao);
}

/** O principal passa a ver a janela com foco (o Windows nem sempre dá o primeiro plano à janela do teste). */
export async function janelaComFoco(mimic: MimicAberto): Promise<void> {
  await mimic.app.evaluate(({ BrowserWindow }) => {
    for (const janela of BrowserWindow.getAllWindows()) janela.emit('focus');
  });
}

/** As consultas `MimicAvisos` do registro do substituto, com a pasta do `gh` de cada uma (`null` é a pasta padrão). */
export function consultasDeAvisos(pastaPessoal: string): (string | null)[] {
  const arquivo = join(pastaPessoal, 'gh-registro.jsonl');
  if (!existsSync(arquivo)) return [];
  return readFileSync(arquivo, 'utf8')
    .split('\n')
    .filter((linha) => linha.trim() !== '')
    .map((linha) => JSON.parse(linha) as { argv: string[]; GH_CONFIG_DIR: string | null })
    .filter((c) => c.argv.includes('graphql') && c.argv.some((a) => a.includes('MimicAvisos')))
    .map((c) => c.GH_CONFIG_DIR);
}

/** O texto de todos os arquivos de uma pasta (recursivo), para conferir que um canário não foi a disco nem a log. */
export function textoDaPasta(pasta: string): string {
  let texto = '';
  for (const nome of readdirSync(pasta)) {
    const caminho = join(pasta, nome);
    texto += statSync(caminho).isDirectory() ? textoDaPasta(caminho) : `\n${readFileSync(caminho, 'utf8')}`;
  }
  return texto;
}

export interface PedidoDeReview {
  dono: string;
  nome: string;
  numero: number;
  /** Instante ISO do pedido (o evento da linha do tempo). */
  quando: string;
  /** Sufixo dos ids (do nó da PR e do evento). */
  id: string;
}

export interface Canarios {
  titulo: string;
  revisor: string;
  comentario: string;
}

/**
 * O corpo da resposta da consulta: os pedidos de review à conta (com título, corpo e nome de pessoa de canário, que o Mimic
 * não pede e não pode guardar) e, com `canarios`, uma PR minha com um review antigo de outra pessoa (o revisor e o comentário
 * de canário), velho demais para virar aviso.
 */
export function corpoDosAvisos(login: string, pedidos: PedidoDeReview[], canarios?: Canarios): unknown {
  const repositorio = (dono: string, nome: string) => ({ name: nome, owner: { login: dono } });
  return {
    data: {
      viewer: { login },
      pedidos: {
        nodes: pedidos.map((p) => ({
          id: `PR_${p.id}`,
          number: p.numero,
          title: canarios?.titulo ?? 'Título',
          body: canarios?.comentario ?? 'Corpo',
          repository: repositorio(p.dono, p.nome),
          author: { login: canarios?.revisor ?? 'outra-pessoa', name: canarios?.revisor ?? 'Outra Pessoa' },
          timelineItems: { nodes: [{ __typename: 'ReviewRequestedEvent', id: `RRE_${p.id}`, createdAt: p.quando, actor: { login: canarios?.revisor ?? 'outra-pessoa' }, requestedReviewer: { __typename: 'User', login } }] },
        })),
      },
      minhas: {
        nodes: canarios
          ? [
              {
                id: 'PR_minha1',
                number: 3,
                title: canarios.titulo,
                headRefName: 'feat/x',
                repository: repositorio('minha-org', 'minha-lib'),
                author: { login },
                reviews: { nodes: [{ id: 'PRR_antigo1', state: 'COMMENTED', submittedAt: '2020-01-01T00:00:00Z', body: canarios.comentario, author: { login: canarios.revisor, name: canarios.revisor } }] },
                reviewThreads: { nodes: [] },
                commits: { nodes: [] },
              },
            ]
          : [],
      },
      revisadas: { nodes: [] },
      fechadas: { nodes: [] },
    },
  };
}

/** A visão do sino como o principal a publica (`notificacoes.estado`). */
export async function visaoDoSino(janela: Page): Promise<{ naoLidos: number; linhasDeBase: { login: string }[]; grupos: { rotulo: string; avisos: { id: string; tipo: string; lido: boolean }[] }[] }> {
  const r = (await janela.evaluate(() => window.mimic.notificacoes.estado({}))) as { ok: boolean; valor?: Awaited<ReturnType<typeof visaoDoSino>> };
  if (!r.ok || !r.valor) throw new Error('notificacoes.estado falhou');
  return r.valor;
}
