// D-287: as equipes do Kaiser como organograma, a vista de abertura da aba Agentes e personas. O líder de cada equipe no topo,
// os capitães abaixo dele, centralizados; a base (os Maculados) e quem não tem equipe não aparecem. O clique num cartão abre a
// persona no editor. A foto, quando houver, substitui a inicial.
import { inicialDoNome, modeloPorId, type Persona } from './agentes-dados';
import { CoroaDoKaiser } from '../kaiser/CoroaDoKaiser';
import { montarOrganograma } from './equipes';

const NOME_DA_EQUIPE: Readonly<Record<string, string>> = { qa: 'QA', produto: 'Produto e investigação', desenvolvimento: 'Desenvolvimento', vazio: 'Os Membros do Vazio' };
/** Equipes lideradas pelo próprio Kaiser, que não é um agente: o cartão do topo é o dele. */
const DO_KAISER = new Set(['desenvolvimento', 'vazio']);

/** D-287: o desenvolvimento é liderado pelo próprio Kaiser, que não é um agente: o cartão dele é fixo, com a coroa. */
function CartaoDoKaiser({ papel }: { papel: string }) {
  return (
    <div className="organograma__cartao organograma__cartao--kaiser" data-destaque="true">
      <span className="avatar-agente organograma__coroa" data-tamanho="grande" aria-hidden="true">
        <CoroaDoKaiser tamanho={28} />
      </span>
      <span className="organograma__textos">
        <span className="organograma__nome">Kaiser</span>
        <span className="organograma__papel">{papel}</span>
        <span className="organograma__modelo">A sessão principal</span>
      </span>
    </div>
  );
}

function Cartao({ persona, destaque, aoAbrir }: { persona: Persona; destaque?: boolean; aoAbrir: (persona: Persona) => void }) {
  return (
    <button type="button" className="organograma__cartao" data-destaque={destaque ? 'true' : undefined} onClick={() => aoAbrir(persona)} title={persona.descricao}>
      {persona.foto ? (
        <img className="avatar-agente avatar-agente--foto" data-tamanho={destaque ? 'grande' : undefined} src={persona.foto} alt="" draggable={false} />
      ) : (
        <span className="avatar-agente" data-matiz={persona.matiz} data-tamanho={destaque ? 'grande' : undefined} aria-hidden="true">
          {inicialDoNome(persona.nome)}
        </span>
      )}
      <span className="organograma__textos">
        <span className="organograma__nome">{persona.nome}</span>
        {persona.papel !== '' && <span className="organograma__papel">{persona.papel}</span>}
        <span className="organograma__modelo">{modeloPorId(persona.modelo).rotulo}</span>
      </span>
    </button>
  );
}

export function OrganogramaDasEquipes({ personas, aoAbrir }: { personas: readonly Persona[]; aoAbrir: (persona: Persona) => void }) {
  // Só as equipes: persona sem equipe fica no editor de personas, não no organograma.
  const { equipes } = montarOrganograma(personas);
  if (equipes.length === 0) return <p className="organograma__vazio">Nenhuma equipe ainda.</p>;
  return (
    <div className="organograma">
      {equipes.map((equipe) => (
        <section key={equipe.id} className="organograma__equipe" aria-label={`Equipe ${NOME_DA_EQUIPE[equipe.id] ?? equipe.id}`}>
          <h2 className="organograma__titulo">
            {NOME_DA_EQUIPE[equipe.id] ?? equipe.id}
            <span className="organograma__contagem">{equipe.capitaes.length + (equipe.lider || DO_KAISER.has(equipe.id) ? 1 : 0)}</span>
          </h2>
          {equipe.lider ? (
            <div className="organograma__topo">
              <Cartao persona={equipe.lider} destaque aoAbrir={aoAbrir} />
            </div>
          ) : (
            DO_KAISER.has(equipe.id) && (
              <div className="organograma__topo">
                <CartaoDoKaiser papel={equipe.id === 'vazio' ? 'Líder e membro do Vazio' : 'Líder do desenvolvimento'} />
              </div>
            )
          )}
          {equipe.capitaes.length > 0 && (
            <ul className="organograma__capitaes">
              {equipe.capitaes.map((capitao) => (
                <li key={capitao.id}>
                  <Cartao persona={capitao} aoAbrir={aoAbrir} />
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
