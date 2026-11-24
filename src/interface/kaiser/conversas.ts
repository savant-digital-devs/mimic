// D-264, D-267: as conversas (sessões) com o Kaiser na interface e o painel à direita (aberto e largura). As respostas
// chegam pelo evento `kaiser.evento` e entram na última mensagem do Kaiser da conversa. Cada projeto tem uma conversa ativa
// e quantas sessões quiser; as que não foram apagadas nem dadas como finalizadas aparecem na lista, e tudo fica guardado
// no disco (sobrevive a fechar o Mimic e a desligar o computador). Nada aqui vê caminho absoluto: a interface manda o id do
// projeto e a pergunta; o principal acha a raiz e lembra a sessão do Claude Code de cada conversa.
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
  projetoId: string;
  /** A primeira pergunta, curta (vira o nome da sessão na lista). */
  titulo: string;
  criadaEm: number;
  atualizadaEm: number;
  mensagens: Mensagem[];
  rodando: boolean;
  /** "Dei como finalizada": some da lista de abertas, mas continua guardada. */
  finalizada: boolean;
}

/** O que as conversas usam do principal (a ponte do preload, ou um dublê nos testes). */
export interface PortaDoKaiser {
  enviar(entrada: { projetoId: string; conversaId: string; texto: string }): Promise<{ ok: true; valor: { estado: 'iniciado' | 'claude-nao-encontrado' } } | { ok: false; erro: { codigo: string; mensagem: string } }>;
  parar(entrada: { conversaId: string }): Promise<unknown>;
  aoEvento(ouvinte: (evento: EventoDoKaiser) => void): () => void;
}

/** D-267: onde as conversas ficam guardadas (o armazenamento local do Mimic, no disco). */
export interface GuardaDeConversas {
  ler(): Conversa[];
  gravar(conversas: Conversa[]): void;
}

export const CONVERSAS_GUARDADAS = 60;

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

export function tituloDe(texto: string): string {
  const linha = texto.replace(/\s+/g, ' ').trim();
  return linha.length > 60 ? `${linha.slice(0, 59)}…` : linha;
}

/** Ao abrir o Mimic: o que estava respondendo quando ele fechou fica como interrompido. */
export function retomarGuardada(conversa: Conversa): Conversa {
  if (!conversa.rodando && !conversa.mensagens.some((m) => m.estado === 'escrevendo')) return conversa;
  return { ...conversa, rodando: false, mensagens: conversa.mensagens.map((m) => (m.estado === 'escrevendo' ? { ...m, estado: 'interrompida' } : m)) };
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

export function criarConversas(porta: PortaDoKaiser, guarda?: GuardaDeConversas) {
  const todas = new Map<string, Conversa>();
  const ativaPorProjeto = new Map<string, string>();
  const ouvintes = new Set<() => void>();
  let lista: readonly Conversa[] = [];
  let proximoId = 1;
  let gravacao: ReturnType<typeof setTimeout> | null = null;

  for (const guardada of guarda?.ler() ?? []) {
    const conversa = retomarGuardada(guardada);
    todas.set(conversa.id, conversa);
    for (const m of conversa.mensagens) proximoId = Math.max(proximoId, m.id + 1);
  }

  const refazerLista = () => {
    lista = [...todas.values()].filter((c) => c.mensagens.length > 0).sort((x, y) => y.atualizadaEm - x.atualizadaEm);
  };
  refazerLista();

  const gravarJa = () => {
    gravacao = null;
    guarda?.gravar(lista.slice(0, CONVERSAS_GUARDADAS));
  };
  /** Grava logo ao terminar uma resposta; enquanto o texto chega, no máximo uma vez por segundo. */
  const agendarGravacao = (agora: boolean) => {
    if (!guarda) return;
    if (!agora) {
      gravacao ??= setTimeout(gravarJa, 1_000);
      return;
    }
    if (gravacao) clearTimeout(gravacao);
    gravarJa();
  };

  const avisar = (gravarAgora = true) => {
    refazerLista();
    agendarGravacao(gravarAgora);
    ouvintes.forEach((o) => o());
  };

  const vazia = (projetoId: string): Conversa => ({ id: novoId(), projetoId, titulo: '', criadaEm: Date.now(), atualizadaEm: Date.now(), mensagens: [], rodando: false, finalizada: false });

  /** A conversa ativa do projeto: a escolhida, ou a aberta mais recente dele, ou uma nova. */
  const conversaDe = (projetoId: string): Conversa => {
    const ativa = ativaPorProjeto.get(projetoId);
    const escolhida = ativa ? todas.get(ativa) : undefined;
    if (escolhida) return escolhida;
    const conversa = lista.find((c) => c.projetoId === projetoId && !c.finalizada) ?? vazia(projetoId);
    todas.set(conversa.id, conversa);
    ativaPorProjeto.set(projetoId, conversa.id);
    return conversa;
  };

  const trocar = (conversa: Conversa, gravarAgora = true) => {
    todas.set(conversa.id, conversa);
    avisar(gravarAgora);
  };

  /** Muda a última mensagem do Kaiser da conversa `conversaId`. */
  const mudarUltimaDoKaiser = (conversaId: string, mudar: (m: Mensagem) => Mensagem, rodando?: boolean) => {
    const conversa = todas.get(conversaId);
    if (!conversa) return;
    const indice = conversa.mensagens.findLastIndex((m) => m.autor === 'kaiser');
    if (indice < 0) return;
    const mensagens = [...conversa.mensagens];
    mensagens[indice] = mudar(mensagens[indice]!);
    trocar({ ...conversa, mensagens, rodando: rodando ?? conversa.rodando, atualizadaEm: Date.now() }, rodando === false);
  };

  porta.aoEvento((evento) => {
    const terminou = evento.tipo === 'fim' || evento.tipo === 'erro';
    mudarUltimaDoKaiser(evento.conversaId, (m) => aplicarEvento(m, evento), terminou ? false : undefined);
  });

  const parar = (conversa: Conversa | undefined) => {
    if (conversa?.rodando) void porta.parar({ conversaId: conversa.id });
  };

  return {
    assinar(ouvinte: () => void) {
      ouvintes.add(ouvinte);
      return () => {
        ouvintes.delete(ouvinte);
      };
    },
    /** A conversa ativa do projeto (a mesma referência enquanto nada muda: serve ao useSyncExternalStore). */
    de(projetoId: string): Conversa {
      return conversaDe(projetoId);
    },
    /** Todas as sessões com mensagem, da mais recente para a mais antiga (a mesma referência enquanto nada muda). */
    lista(): readonly Conversa[] {
      return lista;
    },
    async enviar(projetoId: string, texto: string, pedido?: PedidoAoKaiser): Promise<void> {
      const pergunta = texto.trim();
      const conversa = conversaDe(projetoId);
      if (pergunta === '' || conversa.rodando) return;
      const alvo = pedido?.relativo?.replace(/\\/g, '/');
      const anexo = alvo ? `${alvo}${pedido?.selecao ? ` · linhas ${pedido.selecao.inicio}–${pedido.selecao.fim}` : ''}` : undefined;
      const daPessoa: Mensagem = { id: proximoId++, autor: 'voce', blocos: [{ tipo: 'texto', texto: pergunta }], estado: 'pronta', ...(anexo ? { anexo } : {}) };
      const doKaiser: Mensagem = { id: proximoId++, autor: 'kaiser', blocos: [], estado: 'escrevendo' };
      const titulo = conversa.titulo || tituloDe(alvo ? `${alvo}: ${pergunta}` : pergunta);
      trocar({ ...conversa, titulo, finalizada: false, atualizadaEm: Date.now(), mensagens: [...conversa.mensagens, daPessoa, doKaiser], rodando: true });
      const completa = pedido ? perguntaCompleta(pergunta, { ...pedido, projetoId }) : pergunta;
      const resposta = await porta.enviar({ projetoId, conversaId: conversa.id, texto: completa });
      if (!resposta.ok) mudarUltimaDoKaiser(conversa.id, (m) => ({ ...m, estado: 'erro', erro: avisoDoErro(resposta.erro.codigo, resposta.erro.mensagem) }), false);
      else if (resposta.valor.estado === 'claude-nao-encontrado') mudarUltimaDoKaiser(conversa.id, (m) => ({ ...m, estado: 'erro', erro: AVISO_SEM_CLAUDE }), false);
    },
    parar(projetoId: string): void {
      parar(conversaDe(projetoId));
    },
    /** Conversa nova no projeto (a anterior continua na lista de sessões). */
    nova(projetoId: string): void {
      const conversa = vazia(projetoId);
      todas.set(conversa.id, conversa);
      ativaPorProjeto.set(projetoId, conversa.id);
      avisar();
    },
    /** Torna a sessão a ativa do projeto dela; devolve o projeto (ou `null` se não existe mais). */
    abrir(conversaId: string): string | null {
      const conversa = todas.get(conversaId);
      if (!conversa) return null;
      ativaPorProjeto.set(conversa.projetoId, conversa.id);
      avisar();
      return conversa.projetoId;
    },
    finalizar(conversaId: string, finalizada = true): void {
      const conversa = todas.get(conversaId);
      if (!conversa) return;
      parar(conversa);
      trocar({ ...conversa, finalizada });
    },
    apagar(conversaId: string): void {
      const conversa = todas.get(conversaId);
      if (!conversa) return;
      parar(conversa);
      todas.delete(conversaId);
      if (ativaPorProjeto.get(conversa.projetoId) === conversaId) ativaPorProjeto.delete(conversa.projetoId);
      avisar();
    },
  };
}

export type Conversas = ReturnType<typeof criarConversas>;

/** D-267: as conversas no armazenamento local do Mimic (fica no disco, na pasta de dados do Electron). */
function guardaLocal(): GuardaDeConversas {
  const CHAVE = 'mimic.kaiser.conversas';
  return {
    ler() {
      try {
        const dados = JSON.parse(globalThis.localStorage?.getItem(CHAVE) ?? '[]') as unknown;
        if (!Array.isArray(dados)) return [];
        return dados.filter((c): c is Conversa => typeof c === 'object' && c !== null && typeof (c as Conversa).id === 'string' && typeof (c as Conversa).projetoId === 'string' && Array.isArray((c as Conversa).mensagens));
      } catch {
        return [];
      }
    },
    gravar(conversas) {
      try {
        globalThis.localStorage?.setItem(CHAVE, JSON.stringify(conversas));
      } catch {
        // Sem espaço ou sem armazenamento: as conversas valem até fechar o Mimic.
      }
    },
  };
}

let unicas: Conversas | null = null;

/** As conversas da página: uma só instância, ligada à ponte do preload na primeira chamada. */
export function conversasDoKaiser(): Conversas {
  unicas ??= criarConversas(
    {
      enviar: (e) => window.mimic.kaiser.enviar(e) as ReturnType<PortaDoKaiser['enviar']>,
      parar: (e) => window.mimic.kaiser.parar(e),
      aoEvento: (ouvinte) => window.mimic.aoEvento.kaiser.evento(ouvinte),
    },
    guardaLocal(),
  );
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
      return () => {
        ouvintes.delete(ouvinte);
      };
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

/** Abre uma sessão da lista no painel à direita. */
export function abrirSessaoDoKaiser(conversaId: string): string | null {
  const projetoId = conversasDoKaiser().abrir(conversaId);
  if (projetoId) painelDoKaiser.abrir();
  return projetoId;
}
