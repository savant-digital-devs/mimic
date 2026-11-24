import { Fragment, useMemo } from 'react';
import { Autor } from './PecasDaRevisao';
import { alinharLadoALado, contarLinhas, lerDiff, linhasDaArvore, type LinhaDeDiff } from './diff';
import type { ArquivoAlterado, ComentarioNaLinha, StatusDoArquivo } from './revisao';

export type ModoDoDiff = 'unificado' | 'lado';

const SIGLA_DO_STATUS: Record<StatusDoArquivo, string> = { novo: 'A', modificado: 'M', removido: 'D' };
const ROTULO_DO_STATUS: Record<StatusDoArquivo, string> = { novo: 'Novo', modificado: 'Modificado', removido: 'Removido' };
const SINAL: Record<LinhaDeDiff['tipo'], string> = { adicao: '+', remocao: '−', contexto: ' ', trecho: '' };

interface PropriedadesDaAba {
  arquivos: readonly ArquivoAlterado[];
  caminhoAberto: string;
  vistos: ReadonlySet<string>;
  modo: ModoDoDiff;
  aoAbrir: (caminho: string) => void;
  aoAlternarVisto: (caminho: string) => void;
  aoMudarModo: (modo: ModoDoDiff) => void;
}

function Contagem({ adicoes, remocoes }: { adicoes: number; remocoes: number }) {
  return (
    <span className="contagem-diff">
      <span className="contagem-diff__mais">+{adicoes}</span>
      <span className="contagem-diff__menos">−{remocoes}</span>
    </span>
  );
}

function ArvoreDeArquivos({ arquivos, caminhoAberto, vistos, aoAbrir, aoAlternarVisto }: Omit<PropriedadesDaAba, 'modo' | 'aoMudarModo'>) {
  const linhas = useMemo(() => linhasDaArvore(arquivos.map((a) => a.caminho)), [arquivos]);
  const porCaminho = useMemo(() => new Map(arquivos.map((a) => [a.caminho, a])), [arquivos]);
  return (
    <nav className="arvore-revisao" aria-label="Arquivos alterados">
      <p className="arvore-revisao__progresso" role="status">
        {vistos.size} de {arquivos.length} vistos
      </p>
      <ul className="arvore-revisao__lista">
        {linhas.map((linha) => {
          if (linha.tipo === 'pasta') {
            return (
              <li key={`pasta:${linha.nivel}:${linha.nome}`} className="arvore-revisao__pasta" data-nivel={linha.nivel}>
                {linha.nome}/
              </li>
            );
          }
          const arquivo = porCaminho.get(linha.caminho)!;
          const { adicoes, remocoes } = contarLinhas(lerDiff(arquivo.diff));
          const visto = vistos.has(linha.caminho);
          return (
            <li key={linha.caminho} className="arvore-revisao__arquivo" data-nivel={linha.nivel} data-escolhido={linha.caminho === caminhoAberto} data-visto={visto}>
              <button type="button" className="arvore-revisao__abrir" aria-current={linha.caminho === caminhoAberto ? 'true' : undefined} onClick={() => aoAbrir(linha.caminho)}>
                <span className="status-arquivo" data-status={arquivo.status} title={ROTULO_DO_STATUS[arquivo.status]}>
                  {SIGLA_DO_STATUS[arquivo.status]}
                  <span className="status-arquivo__texto">{ROTULO_DO_STATUS[arquivo.status]}</span>
                </span>
                <span className="arvore-revisao__nome">{linha.nome}</span>
                <Contagem adicoes={adicoes} remocoes={remocoes} />
              </button>
              <input type="checkbox" className="arvore-revisao__visto" checked={visto} aria-label={`Marcar ${linha.nome} como visto`} onChange={() => aoAlternarVisto(linha.caminho)} />
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function Comentarios({ comentarios, colunas }: { comentarios: readonly ComentarioNaLinha[]; colunas: number }) {
  return (
    <tr className="diff__comentarios">
      <td colSpan={colunas}>
        <ul className="comentarios-diff">
          {comentarios.map((comentario) => (
            <li key={comentario.id} className="comentarios-diff__item">
              <Autor nome={comentario.autor} />
              <div className="comentarios-diff__corpo">
                <p className="comentarios-diff__topo">
                  <strong>{comentario.autor}</strong> <span className="cartao-revisao__hora">{comentario.hora}</span>
                </p>
                <p className="comentarios-diff__texto">{comentario.texto}</p>
              </div>
            </li>
          ))}
          <li className="comentarios-diff__responder">
            <button type="button" className="botao">
              Responder
            </button>
            <button type="button" className="botao">
              Resolver conversa
            </button>
          </li>
        </ul>
      </td>
    </tr>
  );
}

function comentariosDaLinha(linha: LinhaDeDiff | null, porLinha: ReadonlyMap<number, readonly ComentarioNaLinha[]>): readonly ComentarioNaLinha[] | undefined {
  if (!linha || linha.tipo === 'remocao' || linha.nova === null) return undefined;
  return porLinha.get(linha.nova);
}

function DiffUnificado({ linhas, porLinha }: { linhas: readonly LinhaDeDiff[]; porLinha: ReadonlyMap<number, readonly ComentarioNaLinha[]> }) {
  return (
    <tbody>
      {linhas.map((linha, indice) => {
        if (linha.tipo === 'trecho') {
          return (
            <tr key={indice} className="diff__trecho">
              <td colSpan={3}>{linha.texto}</td>
            </tr>
          );
        }
        const comentarios = comentariosDaLinha(linha, porLinha);
        return (
          <Fragment key={indice}>
            <tr className="diff__linha" data-tipo={linha.tipo}>
              <td className="diff__numero">{linha.antiga}</td>
              <td className="diff__numero">{linha.nova}</td>
              <td className="diff__codigo">
                <span className="diff__sinal" aria-hidden="true">
                  {SINAL[linha.tipo]}
                </span>
                {linha.texto || ' '}
              </td>
            </tr>
            {comentarios && <Comentarios comentarios={comentarios} colunas={3} />}
          </Fragment>
        );
      })}
    </tbody>
  );
}

function CelulasDoLado({ linha, lado }: { linha: LinhaDeDiff | null; lado: 'antiga' | 'nova' }) {
  return (
    <>
      <td className="diff__numero" data-tipo={linha?.tipo ?? 'vazio'}>
        {linha?.[lado]}
      </td>
      <td className="diff__codigo" data-tipo={linha?.tipo ?? 'vazio'}>
        {linha && (
          <span className="diff__sinal" aria-hidden="true">
            {SINAL[linha.tipo]}
          </span>
        )}
        {linha?.texto || ' '}
      </td>
    </>
  );
}

function DiffLadoALado({ linhas, porLinha }: { linhas: readonly LinhaDeDiff[]; porLinha: ReadonlyMap<number, readonly ComentarioNaLinha[]> }) {
  const pares = useMemo(() => alinharLadoALado(linhas), [linhas]);
  return (
    <tbody>
      {pares.map((par) => {
        if (par.esquerda?.tipo === 'trecho') {
          return (
            <tr key={par.chave} className="diff__trecho">
              <td colSpan={4}>{par.esquerda.texto}</td>
            </tr>
          );
        }
        const comentarios = comentariosDaLinha(par.direita, porLinha);
        return (
          <Fragment key={par.chave}>
            <tr className="diff__linha diff__linha--dupla">
              <CelulasDoLado linha={par.esquerda} lado="antiga" />
              <CelulasDoLado linha={par.direita} lado="nova" />
            </tr>
            {comentarios && <Comentarios comentarios={comentarios} colunas={4} />}
          </Fragment>
        );
      })}
    </tbody>
  );
}

function PainelDoDiff({ arquivo, visto, modo, aoAlternarVisto, aoMudarModo }: { arquivo: ArquivoAlterado; visto: boolean; modo: ModoDoDiff; aoAlternarVisto: () => void; aoMudarModo: (modo: ModoDoDiff) => void }) {
  const linhas = useMemo(() => lerDiff(arquivo.diff), [arquivo.diff]);
  const { adicoes, remocoes } = useMemo(() => contarLinhas(linhas), [linhas]);
  const porLinha = useMemo(() => {
    const mapa = new Map<number, ComentarioNaLinha[]>();
    for (const comentario of arquivo.comentarios) mapa.set(comentario.linha, [...(mapa.get(comentario.linha) ?? []), comentario]);
    return mapa;
  }, [arquivo.comentarios]);

  return (
    <section className="diff-painel" aria-label={`Alterações em ${arquivo.caminho}`}>
      <header className="diff-painel__topo">
        <h2 className="diff-painel__caminho">{arquivo.caminho}</h2>
        <Contagem adicoes={adicoes} remocoes={remocoes} />
        <div className="alternador" role="group" aria-label="Forma de exibir o diff">
          <button type="button" className="alternador__opcao" aria-pressed={modo === 'unificado'} onClick={() => aoMudarModo('unificado')}>
            Unificado
          </button>
          <button type="button" className="alternador__opcao" aria-pressed={modo === 'lado'} onClick={() => aoMudarModo('lado')}>
            Lado a lado
          </button>
        </div>
        <label className="diff-painel__visto">
          <input type="checkbox" checked={visto} onChange={aoAlternarVisto} />
          Visto
        </label>
      </header>
      <div className="diff-painel__rolagem" tabIndex={0} role="region" aria-label={`Código de ${arquivo.caminho}`}>
        <table className="diff" data-modo={modo}>
          {modo === 'unificado' ? <DiffUnificado linhas={linhas} porLinha={porLinha} /> : <DiffLadoALado linhas={linhas} porLinha={porLinha} />}
        </table>
      </div>
    </section>
  );
}

export function AbaArquivos({ arquivos, caminhoAberto, vistos, modo, aoAbrir, aoAlternarVisto, aoMudarModo }: PropriedadesDaAba) {
  const arquivo = arquivos.find((a) => a.caminho === caminhoAberto) ?? arquivos[0];
  return (
    <div className="revisao-arquivos">
      <ArvoreDeArquivos arquivos={arquivos} caminhoAberto={arquivo?.caminho ?? ''} vistos={vistos} aoAbrir={aoAbrir} aoAlternarVisto={aoAlternarVisto} />
      {arquivo ? (
        <PainelDoDiff arquivo={arquivo} visto={vistos.has(arquivo.caminho)} modo={modo} aoAlternarVisto={() => aoAlternarVisto(arquivo.caminho)} aoMudarModo={aoMudarModo} />
      ) : (
        <p className="revisao-vazio-interno">Esta PR não altera nenhum arquivo.</p>
      )}
    </div>
  );
}
