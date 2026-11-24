import { useSyncExternalStore } from 'react';
import { prEscolhida, totaisDaPr, type EstadoDosChecks, type GrupoDePr, type PullRequest } from './revisao';
import { PULL_REQUESTS } from './revisao-dados';

const GRUPOS: ReadonlyArray<{ id: GrupoDePr; titulo: string }> = [
  { id: 'aguardando', titulo: 'Aguardando você' },
  { id: 'suas', titulo: 'Suas PRs' },
  { id: 'recentes', titulo: 'Revisadas recentemente' },
];

const ROTULO_DA_PILULA: Record<EstadoDosChecks, string> = { ok: 'checks ok', falhou: 'check falhou', rodando: 'rodando' };

function ItemDaNavegacao({ pr }: { pr: PullRequest }) {
  const escolhida = useSyncExternalStore(prEscolhida.assinar, prEscolhida.obter) === pr.numero;
  const { adicoes, remocoes } = totaisDaPr(pr);
  return (
    <button type="button" className="nav-pr__item" aria-pressed={escolhida} onClick={() => prEscolhida.definir(pr.numero)}>
      <span className="ponto-revisao" data-estado={pr.checks} aria-hidden="true" />
      <span className="nav-pr__textos">
        <span className="nav-pr__titulo">
          #{pr.numero} {pr.titulo}
        </span>
        <span className="nav-pr__detalhe">
          {pr.autor} · +{adicoes} −{remocoes} · {ROTULO_DA_PILULA[pr.checks]}
        </span>
      </span>
    </button>
  );
}

export function NavegacaoDePrs({ aoRecolher }: { aoRecolher: () => void }) {
  return (
    <aside className="nav-pr" aria-label="Pull requests">
      <header className="nav-pr__topo">
        <h2 className="nav-pr__nome">Pull requests</h2>
        <button type="button" className="nav-pr__recolher" aria-label="Recolher a lista de PRs" title="Recolher a lista de PRs" aria-expanded="true" onClick={aoRecolher}>
          ‹
        </button>
      </header>
      <div className="nav-pr__rolagem">
        {GRUPOS.map((grupo) => {
          const prs = PULL_REQUESTS.filter((pr) => pr.grupo === grupo.id);
          return (
            <section key={grupo.id} className="nav-pr__grupo" aria-label={grupo.titulo}>
              <h3 className="nav-pr__grupo-titulo">
                {grupo.titulo} <span className="nav-pr__contagem">{prs.length}</span>
              </h3>
              {prs.map((pr) => (
                <ItemDaNavegacao key={pr.numero} pr={pr} />
              ))}
            </section>
          );
        })}
      </div>
    </aside>
  );
}
