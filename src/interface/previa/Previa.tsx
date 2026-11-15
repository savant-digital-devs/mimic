import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from 'react';
import { LIMITE_PARA_EDITAR_BYTES } from '../../compartilhado/editor/contrato';
import { motivoDe } from '../../compartilhado/erros';
import { enderecoDaImagem } from '../../compartilhado/imagens-do-projeto';
import { ESQUEMA_DESCONHECIDO, esquemaDoLink, TAMANHO_MAXIMO_DO_LINK_RECEBIDO } from '../../compartilhado/links';
import { IMAGEM_NAO_CARREGADA, IMAGEM_SEM_NOME, imagemNaoCarregada, linkBloqueado, SEM_VISUALIZACAO, TAREFA_FEITA, TAREFA_PENDENTE, visualizacaoDe } from '../../compartilhado/textos';
import { NomeDoItem } from '../arvore/NomeDoItem';
import { abrirArquivo } from '../editor/abrir-arquivo';
import type { AbaDoEditor } from '../editor/estado-do-editor';
import { estadoDoEditor } from '../editor/fonte-do-editor';
import type { ProjetoNaBarra } from '../estado/contrato';
import { useLoja } from '../estado/usar-loja';
import { destinoDoLink, relativoDaImagem, type DestinoDoLink } from './destinos';
import { montarDocumento, type Alinhamento, type Bloco, type ItemDeLista, type Trecho } from './documento';
import { linguagemDoBloco, realcarCodigo } from './realce-de-codigo';
import './previa.css';

/** Quanto o preview espera depois de o texto da aba mudar antes de se redesenhar (R-11.2 pede até 2 segundos). */
export const ATRASO_DA_VISUALIZACAO_MS = 200;

/** A rolagem do preview de cada aba, para voltar a ela ao trocar de aba e de projeto. Some com a aba. */
const rolagens = new Map<string, number>();

interface ContextoDaPrevia {
  /**
   * Com `externo`, o documento veio de fora (task do ClickUp, PR do GitHub; R-15.10, R-16.8): sem imagem e sem caminho
   * relativo — a imagem vira o texto de `externo.imagem` e só link `http` e `https` continua link (pelo ponto único).
   */
  externo?: { imagem(nome: string): string };
  projetoId: string;
  pastaId: string;
  /** O relativo do documento no projeto: links e imagens relativos partem da pasta dele. */
  relativo: string;
  ativarLink(escrito: string): void;
  /** O destino do link sob o mouse ou com o foco, mostrado no pé do preview (R-11.4: "com o destino visível"). */
  mostrarDestino(texto: string | null): void;
}

const Contexto = createContext<ContextoDaPrevia | null>(null);

function useContextoDaPrevia(): ContextoDaPrevia {
  const contexto = useContext(Contexto);
  if (!contexto) throw new Error('Elemento do preview fora de <Previa>.');
  return contexto;
}

const AVISO_DE_FORA = linkBloqueado(motivoDe('FORA_DO_PROJETO'));

/** O que o pé do preview mostra para cada link: o endereço, a âncora, o caminho no projeto ou o motivo do bloqueio. */
function textoDoDestino(destino: DestinoDoLink): string {
  switch (destino.tipo) {
    case 'externo':
      return destino.url;
    case 'ancora':
      return `#${destino.ancora}`;
    case 'arquivo':
      return destino.relativo.replaceAll('\\', '/');
    case 'bloqueado':
      return destino.motivo === 'esquema' ? linkBloqueado(destino.esquema) : AVISO_DE_FORA;
  }
}

/**
 * Um link do documento (R-11.4). Não é um `<a href>`: sem endereço no elemento, o navegador não tem para onde navegar nem o
 * que executar (`javascript:`), e tudo passa por `ativarLink`. Com o papel de link, na tabulação, ativado por clique e Enter.
 */
function LinkDaPrevia({ escrito, children }: { escrito: string; children: ReactNode }) {
  const contexto = useContextoDaPrevia();
  const destino = useMemo(() => destinoDoLink(escrito, contexto.relativo), [escrito, contexto.relativo]);
  const dica = textoDoDestino(destino);
  // Perfil externo: âncora, caminho relativo e outro esquema não são link nenhum, só o texto que estava dentro deles.
  if (contexto.externo && destino.tipo !== 'externo') return <>{children}</>;
  const aoTeclar = (evento: KeyboardEvent<HTMLAnchorElement>) => {
    if (evento.key !== 'Enter' || evento.ctrlKey || evento.altKey || evento.metaKey || evento.shiftKey) return;
    evento.preventDefault();
    contexto.ativarLink(escrito);
  };
  return (
    <a
      role="link"
      tabIndex={0}
      className={destino.tipo === 'bloqueado' ? 'previa__link previa__link--bloqueado' : 'previa__link'}
      data-link={destino.tipo}
      aria-description={dica}
      onClick={() => contexto.ativarLink(escrito)}
      onKeyDown={aoTeclar}
      onMouseEnter={() => contexto.mostrarDestino(dica)}
      onMouseLeave={() => contexto.mostrarDestino(null)}
      onFocus={() => contexto.mostrarDestino(dica)}
      onBlur={() => contexto.mostrarDestino(null)}
    >
      {children}
    </a>
  );
}

/**
 * Uma imagem do documento (R-11.5): só caminho relativo dentro do projeto e de tipo aceito chega a virar `<img>`, pelo
 * esquema próprio dos arquivos de projeto (D-051); o principal confere de novo o projeto, o confinamento, o tipo e o tamanho.
 * Qualquer outra, e a que o principal recusa, mostra o texto alternativo e "Imagem não carregada".
 */
function ImagemDaPrevia({ escrito, alternativo }: { escrito: string; alternativo: string }) {
  const contexto = useContextoDaPrevia();
  const relativo = useMemo(() => relativoDaImagem(escrito, contexto.relativo), [escrito, contexto.relativo]);
  const [falhou, setFalhou] = useState(false);
  // Perfil externo (R-16.12): nenhuma imagem é carregada, de lugar nenhum; fica o nome dela e para onde ir vê-la.
  if (contexto.externo) {
    return (
      <span className="previa__sem-imagem" data-parte="imagem-externa">
        <span className="previa__motivo">{contexto.externo.imagem(alternativo.trim() === '' ? IMAGEM_SEM_NOME : alternativo)}</span>
      </span>
    );
  }
  if (relativo === null || falhou) {
    return (
      <span className="previa__sem-imagem" role="img" aria-label={imagemNaoCarregada(alternativo)} data-parte="imagem-nao-carregada">
        {alternativo !== '' && <span className="previa__alternativo">{alternativo}</span>}
        <span className="previa__motivo">{IMAGEM_NAO_CARREGADA}</span>
      </span>
    );
  }
  return <img className="previa__imagem" src={enderecoDaImagem(contexto.projetoId, contexto.pastaId, relativo)} alt={alternativo} draggable={false} onError={() => setFalhou(true)} />;
}

function Trechos({ trechos }: { trechos: readonly Trecho[] }) {
  return (
    <>
      {trechos.map((trecho, indice) => {
        switch (trecho.tipo) {
          case 'texto':
            return trecho.texto;
          case 'enfase':
            return (
              <em key={indice}>
                <Trechos trechos={trecho.filhos} />
              </em>
            );
          case 'forte':
            return (
              <strong key={indice}>
                <Trechos trechos={trecho.filhos} />
              </strong>
            );
          case 'riscado':
            return (
              <del key={indice}>
                <Trechos trechos={trecho.filhos} />
              </del>
            );
          case 'codigo':
            return (
              <code key={indice} className="previa__codigo-em-linha">
                {trecho.texto}
              </code>
            );
          case 'quebra':
            return <br key={indice} />;
          case 'link':
            return (
              <LinkDaPrevia key={indice} escrito={trecho.destino}>
                <Trechos trechos={trecho.filhos} />
              </LinkDaPrevia>
            );
          case 'imagem':
            // A chave leva o destino: se a imagem daquela posição muda, o estado de "não carregada" recomeça.
            return <ImagemDaPrevia key={`${indice}:${trecho.destino}`} escrito={trecho.destino} alternativo={trecho.alternativo} />;
        }
      })}
    </>
  );
}

/** Bloco de código com o realce do editor (R-11.1). O nome da linguagem escrito no documento só escolhe a gramática. */
function CodigoDaPrevia({ texto, linguagem }: { texto: string; linguagem: string }) {
  const pedacos = useMemo(() => realcarCodigo(texto, linguagemDoBloco(linguagem)), [texto, linguagem]);
  return (
    <pre className="previa__codigo">
      <code>
        {pedacos.map((pedaco, indice) =>
          pedaco.grupo === null ? (
            pedaco.texto
          ) : (
            <span key={indice} className={`previa-s-${pedaco.grupo}`}>
              {pedaco.texto}
            </span>
          ),
        )}
      </code>
    </pre>
  );
}

const CLASSE_DO_ALINHAMENTO: Readonly<Record<Exclude<Alinhamento, null>, string>> = { esquerda: 'previa__celula--esquerda', centro: 'previa__celula--centro', direita: 'previa__celula--direita' };
const classeDaCelula = (alinhamento: Alinhamento | undefined): string | undefined => (alinhamento ? CLASSE_DO_ALINHAMENTO[alinhamento] : undefined);

function ItemDaLista({ item, justa }: { item: ItemDeLista; justa: boolean }) {
  const [primeiro, ...resto] = item.blocos;
  // Lista sem linha em branco entre os itens: o texto do item fica direto nele, sem o espaço de um parágrafo.
  const emLinha = justa && primeiro?.tipo === 'paragrafo';
  return (
    <li className={item.tarefa === null ? undefined : 'previa__tarefa'}>
      {item.tarefa !== null && (
        // Caixa de tarefa só de leitura (R-11.1): um sinal desenhado, não um controle.
        <span className="previa__caixa" role="img" aria-label={item.tarefa ? TAREFA_FEITA : TAREFA_PENDENTE} data-feita={item.tarefa || undefined}>
          {item.tarefa ? '☑' : '☐'}
        </span>
      )}
      {emLinha ? (
        <>
          <Trechos trechos={primeiro.filhos} />
          <Blocos blocos={resto} />
        </>
      ) : (
        <Blocos blocos={item.blocos} />
      )}
    </li>
  );
}

function Blocos({ blocos }: { blocos: readonly Bloco[] }) {
  return (
    <>
      {blocos.map((bloco, indice) => {
        switch (bloco.tipo) {
          case 'titulo': {
            const Titulo = `h${bloco.nivel}` as const;
            return (
              <Titulo key={indice} className="previa__titulo" data-ancora={bloco.ancora}>
                <Trechos trechos={bloco.filhos} />
              </Titulo>
            );
          }
          case 'paragrafo':
            return (
              <p key={indice}>
                <Trechos trechos={bloco.filhos} />
              </p>
            );
          case 'citacao':
            return (
              <blockquote key={indice} className="previa__citacao">
                <Blocos blocos={bloco.blocos} />
              </blockquote>
            );
          case 'lista': {
            const itens = bloco.itens.map((item, posicao) => <ItemDaLista key={posicao} item={item} justa={bloco.justa} />);
            return bloco.ordenada ? (
              <ol key={indice} className="previa__lista" start={bloco.inicio ?? undefined}>
                {itens}
              </ol>
            ) : (
              <ul key={indice} className="previa__lista">
                {itens}
              </ul>
            );
          }
          case 'codigo':
            return <CodigoDaPrevia key={indice} texto={bloco.texto} linguagem={bloco.linguagem} />;
          case 'linha':
            return <hr key={indice} className="previa__linha" />;
          case 'tabela':
            return (
              // A tabela larga rola dentro da própria caixa, sem alargar o documento.
              <div key={indice} className="previa__tabela">
                <table>
                  <thead>
                    <tr>
                      {bloco.cabecalho.map((celula, coluna) => (
                        <th key={coluna} className={classeDaCelula(bloco.alinhamentos[coluna])}>
                          <Trechos trechos={celula} />
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {bloco.linhas.map((linha, posicao) => (
                      <tr key={posicao}>
                        {linha.map((celula, coluna) => (
                          <td key={coluna} className={classeDaCelula(bloco.alinhamentos[coluna])}>
                            <Trechos trechos={celula} />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          case 'literal':
            // HTML embutido (D-066): o texto que está no arquivo, como texto.
            return (
              <p key={indice} className="previa__literal">
                {bloco.texto}
              </p>
            );
        }
      })}
    </>
  );
}

/**
 * Markdown vindo de fora (descrição e comentários de task e de PR), no perfil "externo" (R-15.10, R-16.8): o mesmo
 * renderizador de lista fechada do preview, sem HTML no caminho, sem imagem e sem caminho relativo; link só `http` e `https`,
 * aberto pelo ponto único do principal. Não tem rolagem nem foco próprios: quem o usa é o corpo do painel de contexto.
 */
export function MarkdownExterno({ texto, imagem }: { texto: string; imagem(nome: string): string }) {
  const loja = useLoja();
  const documento = useMemo(() => montarDocumento(texto), [texto]);
  const contexto = useMemo<ContextoDaPrevia>(
    () => ({
      externo: { imagem },
      projetoId: '',
      pastaId: '',
      relativo: '',
      mostrarDestino: () => undefined,
      ativarLink(escrito) {
        const alvo = destinoDoLink(escrito, '');
        if (alvo.tipo !== 'externo') return;
        const bloquear = () => loja.avisar(linkBloqueado(esquemaDoLink(alvo.url) ?? ESQUEMA_DESCONHECIDO));
        if (alvo.url.length > TAMANHO_MAXIMO_DO_LINK_RECEBIDO) return bloquear();
        void window.mimic.links.abrir({ url: alvo.url }).then((resposta) => {
          if (!resposta.ok) bloquear();
        }, bloquear);
      },
    }),
    [loja, imagem],
  );
  return (
    <Contexto.Provider value={contexto}>
      <div className="previa__documento previa__documento--externo">
        <Blocos blocos={documento.blocos} />
      </div>
    </Contexto.Provider>
  );
}

interface Propriedades {
  /** A aba de Markdown que está na visualização. Quem usa põe `key={aba.id}`: cada aba tem o próprio preview. */
  aba: AbaDoEditor;
  projeto: ProjetoNaBarra;
}

/**
 * O preview de Markdown de uma aba (F-11; `.md` do mockup). Lê o texto do armazém do editor (o mesmo `EditorState` do código:
 * vale o que foi digitado e ainda não salvo, e o que a recarga trouxe quando outro programa alterou o arquivo, R-11.2) e o
 * desenha como elementos da interface, de uma lista fechada, sem HTML no caminho (R-11.3). É somente leitura. O texto, os
 * links e as imagens do documento não são confiáveis: nada dele vira atributo de navegação, estilo ou script.
 */
export function Previa({ aba, projeto }: Propriedades) {
  const loja = useLoja();
  const armazem = estadoDoEditor();
  const caixa = useRef<HTMLDivElement>(null);
  const docAtual = useSyncExternalStore(armazem.assinarTexto, () => armazem.estadoDe(aba.id)?.doc ?? null);
  const [doc, setDoc] = useState(docAtual);
  const [destino, setDestino] = useState<string | null>(null);

  // O texto da aba mudou (recarga do disco, desfazer pelo menu): o preview acompanha logo depois, uma vez por rajada.
  useEffect(() => {
    if (docAtual === doc) return;
    const prazo = setTimeout(() => setDoc(docAtual), ATRASO_DA_VISUALIZACAO_MS);
    return () => clearTimeout(prazo);
  }, [docAtual, doc]);

  // R-11.6: documento acima de 5 MiB não tem visualização (o texto da aba pode ter crescido depois de aberto).
  const grande = doc !== null && doc.length > LIMITE_PARA_EDITAR_BYTES;
  const documento = useMemo(() => (doc === null || grande ? null : montarDocumento(doc.toString())), [doc, grande]);

  // A rolagem volta para onde estava nesta aba; as das abas que já fecharam saem da memória.
  useLayoutEffect(() => {
    for (const id of rolagens.keys()) if (id !== aba.id && armazem.aba(id) === undefined) rolagens.delete(id);
    if (caixa.current) caixa.current.scrollTop = rolagens.get(aba.id) ?? 0;
  }, [aba.id, armazem]);

  const contexto = useMemo<ContextoDaPrevia>(() => {
    /** O principal é o ponto único que abre endereço (D-051): `http` e `https` abrem; o resto ele bloqueia e avisa. */
    const pedirAoPrincipal = (url: string, esquema: string): void => {
      const bloquear = () => loja.avisar(linkBloqueado(esquema));
      if (url.length > TAMANHO_MAXIMO_DO_LINK_RECEBIDO) return bloquear();
      void window.mimic.links.abrir({ url }).then((resposta) => {
        if (!resposta.ok) bloquear();
      }, bloquear);
    };
    return {
      projetoId: projeto.id,
      pastaId: projeto.pastaId,
      relativo: aba.relativo,
      mostrarDestino: setDestino,
      ativarLink(escrito) {
        const alvo = destinoDoLink(escrito, aba.relativo);
        if (alvo.tipo === 'ancora') {
          const raiz = caixa.current;
          if (!raiz) return;
          // Âncora vazia (`#`) leva ao começo; a de um título, até ele. Âncora que não existe não faz nada.
          if (alvo.ancora === '') raiz.scrollTop = 0;
          else raiz.querySelector(`[data-ancora="${CSS.escape(alvo.ancora.toLowerCase())}"]`)?.scrollIntoView({ block: 'start' });
        } else if (alvo.tipo === 'arquivo') void abrirArquivo(loja, projeto, alvo.relativo, { avisoDeForaDoProjeto: AVISO_DE_FORA });
        else if (alvo.tipo === 'externo') pedirAoPrincipal(alvo.url, esquemaDoLink(alvo.url) ?? ESQUEMA_DESCONHECIDO);
        else if (alvo.motivo === 'esquema') pedirAoPrincipal(alvo.url, alvo.esquema);
        else loja.avisar(AVISO_DE_FORA);
      },
    };
  }, [loja, projeto, aba.relativo]);

  return (
    <div className="previa" data-parte="previa">
      <div
        ref={caixa}
        className="previa__rolagem"
        role="document"
        tabIndex={0}
        aria-label={visualizacaoDe(aba.nome)}
        // O alvo do foco da região "editor" enquanto a aba está na visualização (F6, troca de visão, abrir arquivo).
        data-foco="visualizacao"
        data-foco-inicial
        onScroll={(evento) => rolagens.set(aba.id, evento.currentTarget.scrollTop)}
      >
        {documento === null ? (
          <p className="previa__aviso">{grande ? SEM_VISUALIZACAO : ''}</p>
        ) : (
          <Contexto.Provider value={contexto}>
            <article className="previa__documento">
              <Blocos blocos={documento.blocos} />
            </article>
          </Contexto.Provider>
        )}
      </div>
      {/* O destino do link apontado, no pé, como nos navegadores; o leitor de tela o recebe pela descrição do próprio link. */}
      {destino !== null && (
        <div className="previa__destino" aria-hidden="true" data-parte="destino-do-link">
          <NomeDoItem nome={destino} />
        </div>
      )}
    </div>
  );
}
