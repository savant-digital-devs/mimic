import { Autor } from './PecasDaRevisao';
import { contarAchados, ROTULO_DA_GRAVIDADE, type Achado, type GravidadeDoAchado, type PullRequest } from './revisao';

export type DecisaoDoAchado = 'aplicada' | 'ignorada';
export type DecisoesDosAchados = Readonly<Record<string, DecisaoDoAchado | undefined>>;

interface PropriedadesDaAba {
  pr: PullRequest;
  decisoes: DecisoesDosAchados;
  aoDecidir: (id: string, decisao: DecisaoDoAchado | null) => void;
  aoAbrirArquivo: (caminho: string) => void;
}

const ROTULO_NO_SINGULAR: Record<GravidadeDoAchado, string> = { bloqueante: 'bloqueante', importante: 'importante', sugestao: 'sugestão' };
const ROTULO_NO_PLURAL: Record<GravidadeDoAchado, string> = { bloqueante: 'bloqueantes', importante: 'importantes', sugestao: 'sugestões' };
const ORDEM_DA_GRAVIDADE: readonly GravidadeDoAchado[] = ['bloqueante', 'importante', 'sugestao'];

function tipoDaLinhaDeSugestao(linha: string): 'adicao' | 'remocao' | 'contexto' {
  if (linha.startsWith('+')) return 'adicao';
  if (linha.startsWith('-')) return 'remocao';
  return 'contexto';
}

function BlocoDeSugestao({ sugestao }: { sugestao: string }) {
  return (
    <figure className="sugestao-kaiser">
      <figcaption className="sugestao-kaiser__titulo">Correção proposta</figcaption>
      <pre className="sugestao-kaiser__codigo" tabIndex={0} aria-label="Código da correção proposta">
        <code>
          {sugestao.split('\n').map((linha, indice) => (
            <span key={indice} className="sugestao-kaiser__linha" data-tipo={tipoDaLinhaDeSugestao(linha)}>
              {linha || ' '}
            </span>
          ))}
        </code>
      </pre>
    </figure>
  );
}

function CartaoDoAchado({ achado, decisao, aoDecidir, aoAbrirArquivo }: { achado: Achado; decisao: DecisaoDoAchado | undefined; aoDecidir: PropriedadesDaAba['aoDecidir']; aoAbrirArquivo: PropriedadesDaAba['aoAbrirArquivo'] }) {
  return (
    <li>
      <article className="achado" data-gravidade={achado.gravidade} data-decisao={decisao}>
        <header className="achado__topo">
          <span className="achado__gravidade" data-gravidade={achado.gravidade}>
            {ROTULO_DA_GRAVIDADE[achado.gravidade]}
          </span>
          <h3 className="achado__titulo">{achado.titulo}</h3>
          <button type="button" className="achado__local" onClick={() => aoAbrirArquivo(achado.arquivo)} title="Abrir o arquivo no diff">
            {achado.arquivo}:{achado.linha}
          </button>
        </header>
        <p className="achado__explicacao">{achado.explicacao}</p>
        {achado.sugestao && <BlocoDeSugestao sugestao={achado.sugestao} />}
        <footer className="achado__acoes">
          {decisao ? (
            <>
              <p className="achado__situacao" role="status">
                {decisao === 'aplicada' ? 'Apliquei a correção. Confira o commit antes de enviar.' : 'Ignorado. Não volto a apontar este ponto nesta PR.'}
              </p>
              <button type="button" className="botao" onClick={() => aoDecidir(achado.id, null)}>
                Desfazer
              </button>
            </>
          ) : (
            <>
              {achado.sugestao ? (
                <button type="button" className="botao botao--primario" onClick={() => aoDecidir(achado.id, 'aplicada')}>
                  Aplicar sugestão
                </button>
              ) : (
                <p className="achado__situacao">Não tenho uma correção segura para este ponto. A decisão é do senhor.</p>
              )}
              <button type="button" className="botao" onClick={() => aoDecidir(achado.id, 'ignorada')}>
                Ignorar
              </button>
            </>
          )}
        </footer>
      </article>
    </li>
  );
}

function textoDoResumo(pr: PullRequest, decisoes: DecisoesDosAchados): string {
  const pendentes = pr.achados.filter((a) => !decisoes[a.id]).length;
  const decididos = pr.achados.length - pendentes;
  if (decididos === 0 || pr.achados.length === 0) return pr.resumoDoKaiser;
  if (pendentes === 0) return 'Tratei todos os pontos. Posso revisar a PR de novo para confirmar?';
  const plural = pendentes === 1 ? 'ponto' : 'pontos';
  return `Restam ${pendentes} ${plural}. Posso corrigir o próximo?`;
}

export function AbaKaiser({ pr, decisoes, aoDecidir, aoAbrirArquivo }: PropriedadesDaAba) {
  const contagem = contarAchados(pr.achados);
  const proximo = pr.achados.find((a) => a.sugestao && !decisoes[a.id]);
  return (
    <div className="revisao-kaiser">
      <section className="resumo-kaiser" aria-label="Resumo do Kaiser">
        <Autor nome="Kaiser" />
        <div className="resumo-kaiser__corpo">
          <h2 className="resumo-kaiser__titulo">Revisão do Kaiser</h2>
          <p className="resumo-kaiser__texto" role="status">
            {textoDoResumo(pr, decisoes)}
          </p>
          <ul className="resumo-kaiser__contagens" aria-label="Pontos por gravidade">
            {ORDEM_DA_GRAVIDADE.map((gravidade) => (
              <li key={gravidade} className="resumo-kaiser__contagem" data-gravidade={gravidade}>
                <span className="resumo-kaiser__numero">{contagem[gravidade]}</span> {contagem[gravidade] === 1 ? ROTULO_NO_SINGULAR[gravidade] : ROTULO_NO_PLURAL[gravidade]}
              </li>
            ))}
          </ul>
        </div>
        <div className="resumo-kaiser__acoes">
          {proximo && (
            <button type="button" className="botao botao--primario" onClick={() => aoDecidir(proximo.id, 'aplicada')}>
              Corrigir o primeiro
            </button>
          )}
          <button type="button" className="botao">
            Revisar de novo
          </button>
        </div>
      </section>
      {pr.achados.length === 0 ? (
        <p className="revisao-vazio-interno">Sem achados por aqui.</p>
      ) : (
        <ol className="achados" aria-label="Achados do Kaiser">
          {pr.achados.map((achado) => (
            <CartaoDoAchado key={achado.id} achado={achado} decisao={decisoes[achado.id]} aoDecidir={aoDecidir} aoAbrirArquivo={aoAbrirArquivo} />
          ))}
        </ol>
      )}
    </div>
  );
}
