import { useRef, useState, useSyncExternalStore, type KeyboardEvent } from 'react';
import { AbaKaiser, type DecisaoDoAchado, type DecisoesDosAchados } from './AbaKaiser';
import { AbaArquivos, type ModoDoDiff } from './AbaArquivos';
import { AbaChecks, AbaCommits, AbaConversa } from './AbasDaPr';
import { NavegacaoDePrs } from './NavegacaoDePrs';
import { Autor, SeloDosChecks } from './PecasDaRevisao';
import { prEscolhida, textoDeAprovacoes, totaisDaPr, type PullRequest } from './revisao';
import { PULL_REQUESTS } from './revisao-dados';
import './code-review.css';

type IdDaAba = 'conversa' | 'arquivos' | 'commits' | 'checks' | 'kaiser';

interface DescricaoDaAba {
  id: IdDaAba;
  rotulo: string;
  contar?: (pr: PullRequest) => number;
}

const ABAS: readonly DescricaoDaAba[] = [
  { id: 'conversa', rotulo: 'Conversa' },
  { id: 'arquivos', rotulo: 'Arquivos', contar: (pr) => pr.arquivos.length },
  { id: 'commits', rotulo: 'Commits' },
  { id: 'checks', rotulo: 'Checks' },
  { id: 'kaiser', rotulo: 'Revisão do Kaiser', contar: (pr) => pr.achados.length },
];

function CabecalhoDaPr({ pr }: { pr: PullRequest }) {
  const { adicoes, remocoes } = totaisDaPr(pr);
  return (
    <header className="cabecalho-pr">
      <div className="cabecalho-pr__principal">
        <h1 className="cabecalho-pr__titulo">
          {pr.titulo} <span className="cabecalho-pr__numero">#{pr.numero}</span>
        </h1>
        <p className="cabecalho-pr__meta">
          <Autor nome={pr.autor} />
          <span>
            <strong>{pr.autor}</strong> abriu {pr.abertaHa} em {pr.repositorio}
          </span>
          <span className="cabecalho-pr__ramos">
            <code>{pr.origem}</code>
            <span role="img" aria-label="para">
              →
            </span>
            <code>{pr.destino}</code>
          </span>
        </p>
        <p className="cabecalho-pr__situacao">
          <SeloDosChecks estado={pr.checks} pr={pr} />
          <span className="cabecalho-pr__aprovacoes" data-completa={pr.aprovacoes >= pr.aprovacoesNecessarias}>
            {textoDeAprovacoes(pr)}
          </span>
          <span className="contagem-diff">
            <span className="contagem-diff__mais">+{adicoes}</span>
            <span className="contagem-diff__menos">−{remocoes}</span>
          </span>
          <span className="cabecalho-pr__exemplo">Prévia · dados de exemplo</span>
        </p>
      </div>
      <div className="cabecalho-pr__acoes">
        <button type="button" className="botao botao--primario">
          Aprovar
        </button>
        <button type="button" className="botao">
          Pedir mudanças
        </button>
        <button type="button" className="botao">
          Comentar
        </button>
        <button type="button" className="botao">
          Abrir no GitHub
        </button>
      </div>
    </header>
  );
}

function ListaDeAbas({ pr, aba, aoEscolher }: { pr: PullRequest; aba: IdDaAba; aoEscolher: (id: IdDaAba) => void }) {
  const lista = useRef<HTMLDivElement>(null);

  function aoTeclar(evento: KeyboardEvent<HTMLDivElement>) {
    const atual = ABAS.findIndex((a) => a.id === aba);
    const destinos: Record<string, number> = {
      ArrowRight: (atual + 1) % ABAS.length,
      ArrowLeft: (atual - 1 + ABAS.length) % ABAS.length,
      Home: 0,
      End: ABAS.length - 1,
    };
    const destino = destinos[evento.key];
    if (destino === undefined) return;
    evento.preventDefault();
    aoEscolher(ABAS[destino]!.id);
    lista.current?.querySelectorAll<HTMLElement>('[role="tab"]')[destino]?.focus();
  }

  return (
    <div ref={lista} className="abas-revisao" role="tablist" aria-label="Seções da PR" onKeyDown={aoTeclar}>
      {ABAS.map((descricao) => {
        const quantidade = descricao.contar?.(pr);
        return (
          <button
            key={descricao.id}
            type="button"
            role="tab"
            id={`aba-revisao-${descricao.id}`}
            aria-selected={aba === descricao.id}
            aria-controls={`painel-revisao-${descricao.id}`}
            tabIndex={aba === descricao.id ? 0 : -1}
            className="abas-revisao__aba"
            data-kaiser={descricao.id === 'kaiser'}
            onClick={() => aoEscolher(descricao.id)}
          >
            {descricao.rotulo}
            {quantidade !== undefined && <span className="abas-revisao__contagem">{descricao.id === 'arquivos' ? `(${quantidade})` : quantidade}</span>}
          </button>
        );
      })}
    </div>
  );
}

function DetalheDaPr({ pr }: { pr: PullRequest }) {
  const [aba, setAba] = useState<IdDaAba>('conversa');
  const [caminhoAberto, setCaminhoAberto] = useState(pr.arquivos[0]?.caminho ?? '');
  const [vistos, setVistos] = useState<ReadonlySet<string>>(new Set());
  const [modo, setModo] = useState<ModoDoDiff>('unificado');
  const [decisoes, setDecisoes] = useState<DecisoesDosAchados>({});

  function alternarVisto(caminho: string) {
    setVistos((atuais) => {
      const proximos = new Set(atuais);
      if (!proximos.delete(caminho)) proximos.add(caminho);
      return proximos;
    });
  }

  function decidir(id: string, decisao: DecisaoDoAchado | null) {
    setDecisoes((atuais) => ({ ...atuais, [id]: decisao ?? undefined }));
  }

  function abrirArquivoNoDiff(caminho: string) {
    setCaminhoAberto(caminho);
    setAba('arquivos');
  }

  return (
    <>
      <CabecalhoDaPr pr={pr} />
      <ListaDeAbas pr={pr} aba={aba} aoEscolher={setAba} />
      <div className="revisao-corpo" role="tabpanel" id={`painel-revisao-${aba}`} aria-labelledby={`aba-revisao-${aba}`} data-aba={aba}>
        {aba === 'conversa' && <AbaConversa pr={pr} />}
        {aba === 'arquivos' && <AbaArquivos arquivos={pr.arquivos} caminhoAberto={caminhoAberto} vistos={vistos} modo={modo} aoAbrir={setCaminhoAberto} aoAlternarVisto={alternarVisto} aoMudarModo={setModo} />}
        {aba === 'commits' && <AbaCommits pr={pr} />}
        {aba === 'checks' && <AbaChecks pr={pr} />}
        {aba === 'kaiser' && <AbaKaiser pr={pr} decisoes={decisoes} aoDecidir={decidir} aoAbrirArquivo={abrirArquivoNoDiff} />}
      </div>
    </>
  );
}

function SemPrEscolhida() {
  const aguardando = PULL_REQUESTS.filter((pr) => pr.grupo === 'aguardando');
  return (
    <div className="revisao-vazio">
      <h1 className="revisao-vazio__titulo">Nenhuma PR escolhida</h1>
      <p className="revisao-vazio__texto">Escolha uma PR na lista ao lado para revisar aqui, com o diff, os checks e os achados do Kaiser.</p>
      {aguardando.length > 0 && (
        <ul className="revisao-vazio__lista" aria-label="PRs aguardando a sua revisão">
          {aguardando.map((pr) => (
            <li key={pr.numero}>
              <button type="button" className="revisao-vazio__pr" onClick={() => prEscolhida.definir(pr.numero)}>
                <span className="revisao-vazio__numero">#{pr.numero}</span>
                <span className="revisao-vazio__nome">{pr.titulo}</span>
                <span className="revisao-vazio__autor">{pr.autor}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <span className="cabecalho-pr__exemplo">Prévia · dados de exemplo</span>
    </div>
  );
}

export function TelaDeCodeReview() {
  const numero = useSyncExternalStore(prEscolhida.assinar, prEscolhida.obter);
  const [listaRecolhida, setListaRecolhida] = useState(false);
  const pr = PULL_REQUESTS.find((p) => p.numero === numero);
  return (
    <section className="tela-revisao" aria-label="Code review">
      {listaRecolhida ? (
        <div className="nav-pr nav-pr--recolhida">
          <button type="button" className="nav-pr__recolher" aria-label="Mostrar a lista de PRs" title="Mostrar a lista de PRs" aria-expanded="false" onClick={() => setListaRecolhida(false)}>
            ›
          </button>
        </div>
      ) : (
        <NavegacaoDePrs aoRecolher={() => setListaRecolhida(true)} />
      )}
      <div className="tela-revisao__principal">{pr ? <DetalheDaPr key={pr.numero} pr={pr} /> : <SemPrEscolhida />}</div>
    </section>
  );
}
