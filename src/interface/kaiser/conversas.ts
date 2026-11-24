// D-264: as conversas com o Kaiser na interface, uma por projeto, e o painel à direita (aberto e largura). As respostas
// chegam pelo evento `kaiser.evento` e entram na última mensagem do Kaiser da conversa. Nada aqui vê caminho absoluto:
// a interface manda o id do projeto e a pergunta; o principal acha a raiz.
import type { EventoDoKaiser } from '../../compartilhado/kaiser/contrato';
import type { PedidoAoKaiser } from './kaiser';
import { perguntaCompleta } from './kaiser';

export type Bloco = { tipo: 'texto'; texto: string } | { tipo: 'ferramenta'; nome: string; resumo: string };

export interface Mensagem {
  id: number;
  autor: 'voce' | 'kaiser';
  blocos: Bloco[];
  /** O alvo da pergunta (arquivo, pasta ou trecho), como a pessoa vê. */
  anexo?: string;
  estado: 'escrevendo' | 'pronta' | 'erro' | 'interrompida';
  erro?: string;
  duracaoMs?: number;
}

export interface Conversa {
  id: string;
  mensagens: Mensagem[];
  rodando: boolean;
}

/** O que as conversas usam do principal (a ponte do preload, ou um dublê nos testes). */
export interface PortaDoKaiser {
  enviar(entrada: { projetoId: string; conversaId: string; texto: string }): Promise<{ ok: true; valor: { estado: 'iniciado' | 'claude-nao-encontrado' } } | { ok: false; erro: { codigo: string; mensagem: string } }>;
  parar(entrada: { conversaId: string }): Promise<unknown>;
  aoEvento(ouvinte: (evento: EventoDoKaiser) => void): () => void;
}

export const AVISO_SEM_CLAUDE = 'O Claude Code não foi encontrado. Instale com "npm i -g @anthropic-ai/claude-code" e faça login com "claude".';
export const AVISO_RESTRITO = 'O Kaiser só trabalha em pasta confiável: ele lê e edita os arquivos do projeto.';
export const AVISO_OCUPADO = 'O Kaiser ainda está respondendo nesta conversa.';

function avisoDoErro(codigo: string, mensagem: string): string {
  if (codigo === 'ACESSO_NEGADO') return AVISO_RESTRITO;
  if (codigo === 'EM_USO') return AVISO_OCUPADO;
  return mensagem;
}

function novoId(): string {
  return globalThis.crypto.randomUUID();
}

/** Acrescenta um evento à mensagem do Kaiser (devolve a mensagem nova; a original não muda). */
export function aplicarEvento(mensagem: Mensagem, evento: EventoDoKaiser): Mensagem {
  switch (evento.tipo) {
    case 'inicio':
      return mensagem;
    case 'texto': {
      const blocos = [...mensagem.blocos];
      const ultimo = blocos.at(-1);
      if (ultimo?.tipo === 'texto') blocos[blocos.length - 1] = { tipo: 'texto', texto: ultimo.texto + evento.texto };
      else blocos.push({ tipo: 'texto', texto: evento.texto });
      return { ...mensagem, blocos };
    }
    case 'ferramenta':
      return { ...mensagem, blocos: [...mensagem.blocos, { tipo: 'ferramenta', nome: evento.nome, resumo: evento.resumo }] };
    case 'fim':
      return { ...mensagem, estado: 'pronta', duracaoMs: evento.duracaoMs };
    case 'erro':
      if (evento.motivo === 'interrompido') return { ...mensagem, estado: 'interrompida' };
      return { ...mensagem, estado: 'erro', erro: evento.motivo === 'claude-nao-encontrado' ? AVISO_SEM_CLAUDE : evento.detalhe };
  }
}

export function criarConversas(porta: PortaDoKaiser) {
  const porProjeto = new Map<string, Conversa>();
  const ouvintes = new Set<() => void>();
  let proximoId = 1;
  const avisar = () => ouvintes.forEach((o) => o());

  const conversaDe = (projetoId: string): Conversa => {
    let conversa = porProjeto.get(projetoId);
    if (!conversa) {
      conversa = { id: novoId(), mensagens: [], rodando: false };
      porProjeto.set(projetoId, conversa);
    }
    return conversa;
  };

  const trocar = (projetoId: string, conversa: Conversa) => {
    porProjeto.set(projetoId, conversa);
    avisar();
  };

  /** Muda a última mensagem do Kaiser da conversa `conversaId` (onde quer que ela esteja). */
  const mudarUltimaDoKaiser = (conversaId: string, mudar: (m: Mensagem) => Mensagem, rodando?: boolean) => {
    for (const [projetoId, conversa] of porProjeto) {
      if (conversa.id !== conversaId) continue;
      const indice = conversa.mensagens.findLastIndex((m) => m.autor === 'kaiser');
      if (indice < 0) return;
      const mensagens = [...conversa.mensagens];
      mensagens[indice] = mudar(mensagens[indice]!);
      trocar(projetoId, { ...conversa, mensagens, rodando: rodando ?? conversa.rodando });
      return;
    }
  };

  porta.aoEvento((evento) => {
    const terminou = evento.tipo === 'fim' || evento.tipo === 'erro';
    mudarUltimaDoKaiser(evento.conversaId, (m) => aplicarEvento(m, evento), terminou ? false : undefined);
  });

  return {
    assinar(ouvinte: () => void) {
      ouvintes.add(ouvinte);
      return () => ouvintes.delete(ouvinte);
    },
    /** A conversa do projeto (a mesma referência enquanto nada muda: serve ao useSyncExternalStore). */
    de(projetoId: string): Conversa {
      return conversaDe(projetoId);
    },
    async enviar(projetoId: string, texto: string, pedido?: PedidoAoKaiser): Promise<void> {
      const pergunta = texto.trim();
      const conversa = conversaDe(projetoId);
      if (pergunta === '' || conversa.rodando) return;
      const alvo = pedido?.relativo?.replace(/\\/g, '/');
      const anexo = alvo ? `${alvo}${pedido?.selecao ? ` · linhas ${pedido.selecao.inicio}–${pedido.selecao.fim}` : ''}` : undefined;
      const daPessoa: Mensagem = { id: proximoId++, autor: 'voce', blocos: [{ tipo: 'texto', texto: pergunta }], estado: 'pronta', ...(anexo ? { anexo } : {}) };
      const doKaiser: Mensagem = { id: proximoId++, autor: 'kaiser', blocos: [], estado: 'escrevendo' };
      trocar(projetoId, { ...conversa, mensagens: [...conversa.mensagens, daPessoa, doKaiser], rodando: true });
      const completa = pedido ? perguntaCompleta(pergunta, { ...pedido, projetoId }) : pergunta;
      const resposta = await porta.enviar({ projetoId, conversaId: conversa.id, texto: completa });
      if (!resposta.ok) mudarUltimaDoKaiser(conversa.id, (m) => ({ ...m, estado: 'erro', erro: avisoDoErro(resposta.erro.codigo, resposta.erro.mensagem) }), false);
      else if (resposta.valor.estado === 'claude-nao-encontrado') mudarUltimaDoKaiser(conversa.id, (m) => ({ ...m, estado: 'erro', erro: AVISO_SEM_CLAUDE }), false);
    },
    parar(projetoId: string): void {
      const conversa = porProjeto.get(projetoId);
      if (conversa?.rodando) void porta.parar({ conversaId: conversa.id });
    },
    /** Conversa nova (a anterior, se respondendo, é interrompida). */
    nova(projetoId: string): void {
      this.parar(projetoId);
      trocar(projetoId, { id: novoId(), mensagens: [], rodando: false });
    },
  };
}

export type Conversas = ReturnType<typeof criarConversas>;

let unicas: Conversas | null = null;

/** As conversas da página: uma só instância, ligada à ponte do preload na primeira chamada. */
export function conversasDoKaiser(): Conversas {
  unicas ??= criarConversas({
    enviar: (e) => window.mimic.kaiser.enviar(e) as ReturnType<PortaDoKaiser['enviar']>,
    parar: (e) => window.mimic.kaiser.parar(e),
    aoEvento: (ouvinte) => window.mimic.aoEvento.kaiser.evento(ouvinte),
  });
  return unicas;
}

/** O painel do Kaiser à direita: aberto ou não, e a largura (lembrada nesta máquina). */
export const LARGURA_MINIMA_DO_KAISER = 320;
export const LARGURA_MAXIMA_DO_KAISER = 760;
export const LARGURA_PADRAO_DO_KAISER = 420;
const CHAVE_DA_LARGURA = 'mimic.kaiser.largura';

export function larguraNaFaixa(px: number, maximo = LARGURA_MAXIMA_DO_KAISER): number {
  return Math.round(Math.min(Math.max(px, LARGURA_MINIMA_DO_KAISER), Math.max(LARGURA_MINIMA_DO_KAISER, maximo)));
}

function lerLargura(): number {
  try {
    const valor = Number(globalThis.localStorage?.getItem(CHAVE_DA_LARGURA));
    return Number.isFinite(valor) && valor > 0 ? larguraNaFaixa(valor) : LARGURA_PADRAO_DO_KAISER;
  } catch {
    return LARGURA_PADRAO_DO_KAISER;
  }
}

function criarPainel() {
  let estado = { aberto: false, largura: lerLargura() };
  const ouvintes = new Set<() => void>();
  const mudar = (novo: Partial<typeof estado>) => {
    estado = { ...estado, ...novo };
    ouvintes.forEach((o) => o());
  };
  return {
    obter: () => estado,
    assinar: (ouvinte: () => void) => {
      ouvintes.add(ouvinte);
      return () => ouvintes.delete(ouvinte);
    },
    abrir: () => mudar({ aberto: true }),
    fechar: () => mudar({ aberto: false }),
    alternar: () => mudar({ aberto: !estado.aberto }),
    definirLargura: (px: number, gravar: boolean) => {
      mudar({ largura: larguraNaFaixa(px) });
      if (!gravar) return;
      try {
        globalThis.localStorage?.setItem(CHAVE_DA_LARGURA, String(estado.largura));
      } catch {
        // Sem armazenamento local, a largura vale até fechar o Mimic.
      }
    },
  };
}

export const painelDoKaiser = criarPainel();

/** Abre o painel e manda a pergunta direto (ações prontas: "Kaiser faz o commit", "Corrigir" um problema). */
export function mandarAoKaiser(projetoId: string, texto: string, pedido?: Omit<PedidoAoKaiser, 'projetoId'>): void {
  painelDoKaiser.abrir();
  void conversasDoKaiser().enviar(projetoId, texto, pedido ? { ...pedido, projetoId } : undefined);
}
