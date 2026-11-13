import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { motivoDe, type CodigoErro } from '../../compartilhado/erros';
import { LIMITE_DA_ARVORE_MINIMA } from '../../compartilhado/projetos/visao';
import { ACESSO_NEGADO_NA_ARVORE, maisItensNaArvore, PASTA_VAZIA, semLeitura } from '../../compartilhado/textos';
import { useDepoisDe } from '../comum/usar-depois-de';
import { focarElemento } from '../foco/focar';
import type { ProjetoNaBarra } from '../estado/contrato';
import { listarPrimeiroNivel, type ListagemDaArvore } from './fonte-da-arvore';
import './arvore.css';

/** R-06.10: o indicador de carregando só aparece depois de 200 ms. */
const ATRASO_DO_INDICADOR_MS = 200;
const PREFIXO_DO_ITEM = 'item:';

type Leitura = { tipo: 'carregando' } | { tipo: 'lida'; listagem: ListagemDaArvore } | { tipo: 'erro'; codigo: CodigoErro };

interface Propriedades {
  projeto: ProjetoNaBarra;
  /** O `data-foco` lembrado na árvore deste projeto (R-06.9): a leitura nova volta a ele. */
  lembrado: string | null;
  /** Chamado quando a primeira leitura do projeto termina (lida ou com erro): a marca `pronto`. */
  aoTerminarLeitura?: () => void;
}

/**
 * Árvore mínima da fatia 02 (F-02 parcial, D-113, D-125): o nome do projeto no topo e o primeiro nível da pasta, por
 * `arvore.listar`, com as pastas antes (a ordem vem do principal). Um `tree` com foco móvel: setas, Home e End movem entre os
 * itens, sem abrir pastas (a árvore completa é da fatia 03). Estados: carregando (indicador depois de 200 ms), vazia
 * ("Pasta vazia"), acesso negado ("Acesso negado"), mais de 2.000 itens (os 2.000 primeiros e "e mais <n> itens") e erro
 * de leitura. Tempo esgotado deixa o projeto indisponível pelo principal (D-105, D-125), e a casca mostra esse estado.
 */
export function ArvoreMinima({ projeto, lembrado, aoTerminarLeitura }: Propriedades) {
  const rotuloId = useId();
  const [leitura, setLeitura] = useState<Leitura>({ tipo: 'carregando' });
  const [atual, setAtual] = useState(0);
  const conteudo = useRef<HTMLDivElement>(null);
  const aoTerminar = useRef(aoTerminarLeitura);
  aoTerminar.current = aoTerminarLeitura;
  const lembradoAgora = useRef(lembrado);
  lembradoAgora.current = lembrado;

  const disponivel = projeto.estado === 'disponivel';
  const { id: projetoId, pastaId } = projeto;
  useEffect(() => {
    setLeitura({ tipo: 'carregando' });
    if (!disponivel) return;
    let valendo = true;
    // O item lembrado é o de agora, na troca de projeto: enquanto a leitura corre, o foco passa pelo `tree` carregando e a
    // loja passa a lembrar dele.
    const lembradoNoInicio = lembradoAgora.current;
    const nomeLembrado = lembradoNoInicio?.startsWith(PREFIXO_DO_ITEM) ? lembradoNoInicio.slice(PREFIXO_DO_ITEM.length) : null;
    const terminar = (nova: Leitura) => {
      if (!valendo) return;
      const indice = nova.tipo === 'lida' && nomeLembrado !== null ? nova.listagem.itens.findIndex((i) => i.nome === nomeLembrado) : -1;
      setAtual(Math.max(0, indice));
      setLeitura(nova);
      aoTerminar.current?.();
    };
    void listarPrimeiroNivel(projetoId, pastaId).then(
      (resposta) => terminar(resposta.ok ? { tipo: 'lida', listagem: resposta.valor } : { tipo: 'erro', codigo: resposta.erro.codigo }),
      () => terminar({ tipo: 'erro', codigo: 'INESPERADO' }),
    );
    return () => {
      valendo = false;
    };
  }, [projetoId, pastaId, disponivel]);

  // O elemento com foco pode sair ou deixar de ser focável na troca de estado (o `tree` carregando vira itens ou texto): o
  // foco que estava aqui dentro continua aqui dentro, no item atual ou no texto do estado, em vez de cair no <body>. Lido
  // antes do commit.
  const focoDentro = useRef(false);
  focoDentro.current = conteudo.current?.contains(document.activeElement) ?? false;
  useLayoutEffect(() => {
    const raiz = conteudo.current;
    if (!raiz || !focoDentro.current) return;
    const ativo = document.activeElement;
    if (ativo instanceof HTMLElement && raiz.contains(ativo) && ativo.hasAttribute('tabindex')) return;
    const destino = raiz.querySelector<HTMLElement>('[data-foco-inicial]');
    if (destino) focarElemento(destino);
  }, [leitura]);

  const mostrarIndicador = useDepoisDe(leitura.tipo === 'carregando', ATRASO_DO_INDICADOR_MS);
  const itens = leitura.tipo === 'lida' ? leitura.listagem.itens.slice(0, LIMITE_DA_ARVORE_MINIMA) : [];
  const indiceAtual = Math.min(atual, Math.max(0, itens.length - 1));

  const aoTeclar = (evento: KeyboardEvent<HTMLUListElement>) => {
    if (evento.ctrlKey || evento.altKey || evento.metaKey || itens.length === 0) return;
    const deAgora = Number((document.activeElement as HTMLElement | null)?.dataset['indice'] ?? indiceAtual);
    const destinos: Record<string, number> = { ArrowDown: deAgora + 1, ArrowUp: deAgora - 1, Home: 0, End: itens.length - 1 };
    const destino = destinos[evento.key];
    if (destino === undefined) return;
    evento.preventDefault();
    const limitado = Math.min(itens.length - 1, Math.max(0, destino));
    setAtual(limitado);
    conteudo.current?.querySelectorAll<HTMLElement>('[role="treeitem"]')[limitado]?.focus();
  };

  let corpo;
  if (leitura.tipo === 'erro' || (leitura.tipo === 'lida' && itens.length === 0)) {
    const texto =
      leitura.tipo === 'lida'
        ? PASTA_VAZIA
        : leitura.codigo === 'ACESSO_NEGADO'
          ? ACESSO_NEGADO_NA_ARVORE
          : semLeitura(projeto.caminho, motivoDe(leitura.codigo === 'CONFLITO_DISCO' ? 'INESPERADO' : leitura.codigo));
    // Sem itens não há `tree` (ele exige `treeitem`): o estado é um texto focável, o destino de F6 e de Ctrl+Shift+E.
    corpo = (
      <p className="arvore__estado" tabIndex={0} data-foco="arvore-estado" data-foco-inicial aria-describedby={rotuloId}>
        {texto}
      </p>
    );
  } else {
    const resto = leitura.tipo === 'lida' ? leitura.listagem.total - itens.length : 0;
    corpo = (
      <>
        <ul
          className="arvore__lista"
          role="tree"
          aria-labelledby={rotuloId}
          aria-busy={leitura.tipo === 'carregando' || undefined}
          // Carregando, o próprio `tree` recebe o foco (ainda não há item).
          tabIndex={itens.length === 0 ? 0 : undefined}
          data-foco-inicial={itens.length === 0 || undefined}
          onKeyDown={aoTeclar}
        >
          {itens.map((item, indice) => (
            <li
              key={item.nome}
              role="treeitem"
              aria-selected={indice === indiceAtual}
              tabIndex={indice === indiceAtual ? 0 : -1}
              className="arvore__item"
              data-tipo={item.tipo}
              data-indice={indice}
              data-foco={`${PREFIXO_DO_ITEM}${item.nome}`}
              data-foco-inicial={indice === indiceAtual || undefined}
              onFocus={() => setAtual(indice)}
            >
              {item.nome}
            </li>
          ))}
        </ul>
        {mostrarIndicador && <span className="indicador arvore__indicador" aria-hidden="true" />}
        {resto > 0 && <p className="arvore__mais">{maisItensNaArvore(resto)}</p>}
      </>
    );
  }

  return (
    <div ref={conteudo} className="arvore__conteudo">
      <p className="arvore__rotulo" id={rotuloId}>
        {projeto.nome}
      </p>
      {corpo}
    </div>
  );
}
