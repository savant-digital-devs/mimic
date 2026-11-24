import { Autor, SeloDosChecks } from './PecasDaRevisao';
import { textoDeAprovacoes, type CheckDaPr, type EventoDaConversa, type PullRequest, type TipoDeEvento } from './revisao';

const MARCA_DO_EVENTO: Record<TipoDeEvento, string> = {
  comentario: '“',
  aprovacao: '✓',
  mudancas: '!',
  kaiser: 'K',
  push: '↑',
};

const ROTULO_DA_VERIFICACAO: Record<CheckDaPr['estado'], string> = { ok: 'Passou', falhou: 'Falhou', rodando: 'Rodando', pulado: 'Pulado' };

function Evento({ evento }: { evento: EventoDaConversa }) {
  const ehComentario = evento.tipo === 'comentario' || evento.tipo === 'kaiser';
  return (
    <li className="linha-do-tempo__item" data-tipo={evento.tipo}>
      <span className="linha-do-tempo__marca" aria-hidden="true">
        {MARCA_DO_EVENTO[evento.tipo]}
      </span>
      {ehComentario ? (
        <article className="cartao-revisao">
          <header className="cartao-revisao__topo">
            <Autor nome={evento.autor} />
            <strong>{evento.autor}</strong>
            <span className="cartao-revisao__hora">{evento.hora}</span>
          </header>
          <p className="cartao-revisao__texto">{evento.texto}</p>
        </article>
      ) : (
        <p className="linha-do-tempo__fato">
          <strong>{evento.autor}</strong> {evento.texto} <span className="cartao-revisao__hora">{evento.hora}</span>
        </p>
      )}
    </li>
  );
}

export function AbaConversa({ pr }: { pr: PullRequest }) {
  return (
    <div className="revisao-conversa">
      <div className="revisao-conversa__principal">
        <article className="cartao-revisao cartao-revisao--descricao">
          <header className="cartao-revisao__topo">
            <Autor nome={pr.autor} />
            <strong>{pr.autor}</strong>
            <span className="cartao-revisao__hora">abriu {pr.abertaHa}</span>
          </header>
          {pr.descricao.map((paragrafo) => (
            <p key={paragrafo} className="cartao-revisao__texto">
              {paragrafo}
            </p>
          ))}
        </article>
        <ol className="linha-do-tempo">
          {pr.conversa.map((evento) => (
            <Evento key={evento.id} evento={evento} />
          ))}
        </ol>
      </div>
      <aside className="revisao-conversa__lateral" aria-label="Situação da PR">
        <section className="bloco-lateral">
          <h2 className="bloco-lateral__titulo">Aprovações</h2>
          <p className="bloco-lateral__texto">{textoDeAprovacoes(pr)}</p>
        </section>
        <section className="bloco-lateral">
          <h2 className="bloco-lateral__titulo">Checks</h2>
          <SeloDosChecks estado={pr.checks} pr={pr} />
        </section>
        <section className="bloco-lateral">
          <h2 className="bloco-lateral__titulo">Branches</h2>
          <p className="bloco-lateral__texto">
            <code>{pr.origem}</code>
          </p>
          <p className="bloco-lateral__texto">
            para <code>{pr.destino}</code>
          </p>
        </section>
      </aside>
    </div>
  );
}

export function AbaCommits({ pr }: { pr: PullRequest }) {
  return (
    <ol className="lista-revisao" aria-label="Commits da PR">
      {pr.commits.map((commit) => (
        <li key={commit.sha} className="lista-revisao__linha">
          <Autor nome={commit.autor} />
          <span className="lista-revisao__textos">
            <span className="lista-revisao__titulo">{commit.mensagem}</span>
            <span className="lista-revisao__detalhe">
              {commit.autor} · {commit.hora}
            </span>
          </span>
          <code className="lista-revisao__sha">{commit.sha}</code>
        </li>
      ))}
    </ol>
  );
}

export function AbaChecks({ pr }: { pr: PullRequest }) {
  return (
    <ul className="lista-revisao" aria-label="Checks da PR">
      {pr.verificacoes.map((verificacao) => (
        <li key={verificacao.nome} className="lista-revisao__linha" data-estado={verificacao.estado}>
          <span className="ponto-revisao" data-estado={verificacao.estado} aria-hidden="true" />
          <span className="lista-revisao__textos">
            <span className="lista-revisao__titulo">{verificacao.nome}</span>
            <span className="lista-revisao__detalhe">{verificacao.detalhe}</span>
          </span>
          <span className="lista-revisao__estado" data-estado={verificacao.estado}>
            {ROTULO_DA_VERIFICACAO[verificacao.estado]}
          </span>
          <span className="lista-revisao__detalhe">{verificacao.duracao}</span>
          {verificacao.estado === 'falhou' && (
            <button type="button" className="botao">
              Rodar de novo
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
