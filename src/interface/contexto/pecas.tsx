// Peças comuns das abas do painel de contexto (R-16.9, R-16.12): seção recolhível, marca de estado, lista em lotes, a área
// marcada do conteúdo de terceiros, os estados sem conteúdo e a faixa de falha de atualização. Tudo o que vem de fora entra
// como texto (filho de elemento React), nunca como HTML, atributo de navegação ou estilo.
import { useEffect, useId, useState, useSyncExternalStore, type ReactNode } from 'react';
import { LOTE_DO_PAINEL, type MarcaDeEstado } from '../../compartilhado/contexto/contrato';
import { dataEHora, tempoRelativo } from '../../compartilhado/contexto/tempo';
import { CARREGANDO, MOSTRAR_MAIS, origemDoConteudo } from '../../compartilhado/textos';
import { useDepoisDe } from '../comum/usar-depois-de';
import { estadoDoContexto } from './fonte-do-contexto';

/** O instante de agora, renovado a cada 20 segundos ("atualizado há X", "há N min") ou a cada segundo durante uma contagem. */
export function useAgora(contando: boolean): number {
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    setAgora(Date.now());
    const relogio = setInterval(() => setAgora(Date.now()), contando ? 1_000 : 20_000);
    return () => clearInterval(relogio);
  }, [contando]);
  return agora;
}

/** A memória do painel deste projeto (aba, seções recolhidas, lotes). */
export function useMemoriaDoPainel(projetoId: string) {
  const armazem = estadoDoContexto();
  return useSyncExternalStore(armazem.assinar, () => armazem.memoria(projetoId));
}

interface PropriedadesDaSecao {
  projetoId: string;
  /** Nome interno, estável: é por ele que o estado recolhido é lembrado. */
  nome: string;
  titulo: string;
  children: ReactNode;
}

/** Seção recolhível, com o estado lembrado por projeto (R-16.12). A atualização automática não a fecha nem a abre. */
export function Secao({ projetoId, nome, titulo, children }: PropriedadesDaSecao) {
  const id = useId();
  const recolhida = useMemoriaDoPainel(projetoId).recolhidas.has(nome);
  return (
    <section className="painel__secao" data-secao={nome}>
      <h3 className="painel__titulo-da-secao">
        <button type="button" className="painel__alternar" aria-expanded={!recolhida} aria-controls={id} onClick={() => estadoDoContexto().alternarSecao(projetoId, nome)}>
          <span className="painel__seta" aria-hidden="true" data-recolhida={recolhida || undefined} />
          {titulo}
        </button>
      </h3>
      <div id={id} className="painel__conteudo-da-secao" hidden={recolhida}>
        {!recolhida && children}
      </div>
    </section>
  );
}

const CLASSE_DA_MARCA: Readonly<Record<MarcaDeEstado | 'neutra', string>> = {
  aberto: 'pilula pilula--neutra',
  andamento: 'pilula pilula--aviso',
  concluido: 'pilula pilula--ok',
  fechado: 'pilula pilula--neutra pilula--fechada',
  neutra: 'pilula pilula--neutra',
};

/**
 * Marca de estado (R-16.12): uma das quatro marcas do Mimic, cada uma com a sua forma além da cor (R-06.2) — círculo vazado
 * (aberto), meio círculo (em andamento), círculo cheio (concluído) e traço (fechado). A cor que vem de fora nunca é usada.
 */
export function Marca({ marca, texto }: { marca: MarcaDeEstado | 'neutra'; texto: string }) {
  return (
    <span className={CLASSE_DA_MARCA[marca]} data-marca={marca}>
      {marca !== 'neutra' && <span className="pilula__forma" aria-hidden="true" />}
      {texto}
    </span>
  );
}

interface PropriedadesDosLotes<T> {
  projetoId: string;
  /** Nome interno da lista, para lembrar quantos lotes estão à mostra. */
  lista: string;
  itens: readonly T[];
  desenhar(item: T, indice: number): ReactNode;
}

/** Lista em lotes de 30, com "Mostrar mais" (R-16.12). */
export function Lotes<T>({ projetoId, lista, itens, desenhar }: PropriedadesDosLotes<T>) {
  const visiveis = useMemoriaDoPainel(projetoId).visiveis[lista] ?? LOTE_DO_PAINEL;
  return (
    <>
      {itens.slice(0, visiveis).map(desenhar)}
      {itens.length > visiveis && (
        <button type="button" className="botao painel__mostrar-mais" data-acao="mostrar-mais" onClick={() => estadoDoContexto().mostrarMais(projetoId, lista)}>
          {MOSTRAR_MAIS}
        </button>
      )}
    </>
  );
}

/** Uma data com o tempo relativo à mostra e a data completa no `title`-livre: aqui, os dois no texto ("ontem · 13/11/2026 15:30"). */
export function Quando({ quando, agora }: { quando: number | null; agora: number }) {
  if (quando === null) return null;
  const relativo = tempoRelativo(quando, agora);
  const completo = dataEHora(quando);
  return <time className="painel__quando">{relativo === completo ? completo : `${relativo} · ${completo}`}</time>;
}

interface PropriedadesDeTerceiros {
  autor: string;
  origem: string;
  quando?: number | null;
  agora: number;
  /** Complemento do cabeçalho (o arquivo e a linha de um comentário de revisão, o estado de uma revisão). */
  detalhe?: string;
  children: ReactNode;
}

/**
 * Área marcada do conteúdo de terceiros (R-16.8): o que veio de fora fica dentro dela, com o autor e a origem no cabeçalho.
 * Pedidos do Mimic (token, vínculo) nunca são desenhados aqui dentro.
 */
export function Terceiros({ autor, origem, quando = null, agora, detalhe, children }: PropriedadesDeTerceiros) {
  const rotulo = origemDoConteudo(autor === '' ? origem : autor, origem);
  return (
    <article className="terceiros" aria-label={rotulo} data-origem={origem}>
      <header className="terceiros__cabecalho">
        <b className="terceiros__autor">{autor === '' ? origem : autor}</b>
        <span className="terceiros__origem">{origem}</span>
        <Quando quando={quando} agora={agora} />
        {detalhe !== undefined && detalhe !== '' && <span className="terceiros__detalhe">{detalhe}</span>}
      </header>
      <div className="terceiros__corpo">{children}</div>
    </article>
  );
}

/** Estado sem conteúdo de uma aba (R-16.9): o texto e, abaixo, as ações. */
export function EstadoDaAba({ texto, children }: { texto: ReactNode; children?: ReactNode }) {
  return (
    <div className="painel__estado" role="status">
      <p className="painel__estado-texto">{texto}</p>
      {children !== undefined && <div className="painel__estado-acoes">{children}</div>}
    </div>
  );
}

/** "Carregando": a pílula e as barras de esqueleto, só depois de 200 ms (R-16.9, R-06.10). */
export function Esqueleto({ ativo }: { ativo: boolean }) {
  const mostrar = useDepoisDe(ativo, 200);
  if (!mostrar) return null;
  return (
    <div className="painel__esqueleto" role="status" data-parte="carregando">
      <span className="pilula pilula--neutra">{CARREGANDO}</span>
      <span className="painel__barra painel__barra--longa" aria-hidden="true" />
      <span className="painel__barra" aria-hidden="true" />
      <span className="painel__barra painel__barra--curta" aria-hidden="true" />
    </div>
  );
}

/** A faixa de falha de atualização: o conteúdo anterior fica, com o motivo e de quando são os dados (R-16.9). */
export function FaixaDeFalha({ texto }: { texto: string }) {
  return (
    <div className="painel__faixa" role="status" data-parte="falha-de-atualizacao">
      <span className="painel__faixa-marca" aria-hidden="true">
        !
      </span>
      <span className="painel__faixa-texto">{texto}</span>
    </div>
  );
}

/** Uma linha "rótulo: valor" do bloco de dados (.kv do mockup). Sem valor, a linha não aparece. */
export function Dado({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  if (children === null || children === undefined || children === '' || children === false) return null;
  return (
    <>
      <dt className="painel__rotulo">{rotulo}</dt>
      <dd className="painel__valor">{children}</dd>
    </>
  );
}
