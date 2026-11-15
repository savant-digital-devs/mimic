import type { ComentarioDeRevisao, ContextoDoProjeto, EstadoDaVerificacao, MarcaDeEstado, PrDoPainel } from '../../compartilhado/contexto/contrato';
import { tempoRelativo } from '../../compartilhado/contexto/tempo';
import {
  ARQUIVO_FORA_DO_PROJETO,
  ARQUIVO_NAO_EXISTE_AQUI,
  arquivoELinha,
  ARQUIVOS_ALEM_DO_LIMITE,
  AUTENTIQUE_O_GH_ANTES,
  AUTENTIQUE_O_GH_DEPOIS,
  COMANDO_DE_LOGIN_DO_GH,
  falhaAoAtualizarPainel,
  HOST_NAO_PERMITIDO,
  INSTALE_O_GH,
  nenhumaPrNaBranch,
  NINGUEM,
  NOMES_DAS_DECISOES,
  NOMES_DAS_REVISOES,
  NOMES_DAS_VERIFICACOES,
  NOMES_DOS_ESTADOS_DA_PR,
  ORIGEM_GITHUB,
  PR_AINDA_NAO_PROCURADA,
  PR_SEM_BRANCH,
  PROJETO_SEM_GIT,
  REPOSITORIO_FORA_DO_GITHUB,
  resolvidos,
  resumoDeAlteracoes,
  ROTULO_ALTERACOES,
  ROTULO_AUTOR,
  ROTULO_REVISAO,
  ROTULO_REVISORES,
  SECAO_ARQUIVOS,
  SECAO_COMENTARIOS_DE_REVISAO,
  SECAO_CONVERSA,
  SECAO_VERIFICACOES,
  secaoComContagem,
  TENTAR_DE_NOVO,
} from '../../compartilhado/textos';
import { NomeDoItem } from '../arvore/NomeDoItem';
import { abrirArquivo } from '../editor/abrir-arquivo';
import type { ProjetoNaBarra } from '../estado/contrato';
import { useLoja } from '../estado/usar-loja';
import { motivoDaPr } from './painel';
import { Dado, Esqueleto, EstadoDaAba, FaixaDeFalha, Lotes, Marca, Secao, Terceiros } from './pecas';

/** A marca do Mimic para cada estado da PR (R-16.12): rascunho e aberta contam como abertas; mesclada, como concluída. */
const MARCA_DA_PR: Readonly<Record<PrDoPainel['estado'], MarcaDeEstado>> = { aberta: 'andamento', rascunho: 'aberto', mesclada: 'concluido', fechada: 'fechado' };

/** O sinal de cada verificação, com forma própria além da cor (R-06.2). */
const SINAL_DA_VERIFICACAO: Readonly<Record<EstadoDaVerificacao, string>> = { passou: '✓', falhou: '✕', andamento: '●', pendente: '○', pulada: '–', neutra: '–' };

function ComentarioNoArquivo({ comentario, agora }: { comentario: ComentarioDeRevisao; agora: number }) {
  return (
    <Terceiros autor={comentario.autor} origem={ORIGEM_GITHUB} quando={comentario.quando} agora={agora} detalhe={arquivoELinha(comentario.arquivo, comentario.linha)}>
      <p className="terceiros__texto">{comentario.texto}</p>
    </Terceiros>
  );
}

function ConteudoDaPr({ projeto, pr, agora }: { projeto: ProjetoNaBarra; pr: PrDoPainel; agora: number }) {
  const loja = useLoja();
  const abertos = pr.comentariosDeRevisao.filter((c) => !c.resolvido);
  const jaResolvidos = pr.comentariosDeRevisao.filter((c) => c.resolvido);
  return (
    <>
      <div className="painel__pilulas">
        <Marca marca={MARCA_DA_PR[pr.estado]} texto={NOMES_DOS_ESTADOS_DA_PR[pr.estado]} />
        <Marca marca="neutra" texto={`${pr.cabeca} → ${pr.base}`} />
      </div>
      <h2 className="painel__titulo">{pr.titulo}</h2>
      <dl className="painel__dados">
        <Dado rotulo={ROTULO_AUTOR}>{pr.autor}</Dado>
        <Dado rotulo={ROTULO_REVISAO}>{pr.decisao === null ? null : NOMES_DAS_DECISOES[pr.decisao]}</Dado>
        <Dado rotulo={ROTULO_REVISORES}>{pr.revisores.length === 0 ? NINGUEM : pr.revisores.map((r) => `${r.nome} (${NOMES_DAS_REVISOES[r.estado]})`).join(', ')}</Dado>
        <Dado rotulo={ROTULO_ALTERACOES}>{resumoDeAlteracoes(pr.totalDeArquivos, pr.adicoes, pr.remocoes)}</Dado>
      </dl>

      {pr.verificacoes.length > 0 && (
        <Secao projetoId={projeto.id} nome="pr-verificacoes" titulo={secaoComContagem(SECAO_VERIFICACOES, pr.verificacoes.length)}>
          <ul className="painel__lista">
            {pr.verificacoes.map((verificacao, indice) => (
              <li key={indice} className="painel__item" data-verificacao={verificacao.estado}>
                <span className="painel__sinal" aria-hidden="true">
                  {SINAL_DA_VERIFICACAO[verificacao.estado]}
                </span>
                <span>{verificacao.nome}</span>
                <span className="painel__detalhe">{NOMES_DAS_VERIFICACOES[verificacao.estado]}</span>
              </li>
            ))}
          </ul>
        </Secao>
      )}

      <Secao projetoId={projeto.id} nome="pr-arquivos" titulo={secaoComContagem(SECAO_ARQUIVOS, pr.totalDeArquivos)}>
        <div className="painel__lista" role="list">
          <Lotes
            projetoId={projeto.id}
            lista="pr-arquivos"
            itens={pr.arquivos}
            desenhar={(arquivo, indice) => {
              const relativo = arquivo.relativo;
              return (
                <div key={indice} role="listitem" className="painel__item painel__item--arquivo">
                  {relativo !== null ? (
                    // Clicar abre o arquivo local (R-16.4): o relativo já passou pelo confinamento no principal, e a abertura
                    // passa por ele de novo, como qualquer arquivo do editor. Estando na visão Terminal, muda para Editor.
                    <button type="button" className="painel__arquivo" data-acao="abrir-arquivo-da-pr" onClick={() => void abrirArquivo(loja, projeto, relativo)}>
                      <NomeDoItem nome={arquivo.caminho} />
                    </button>
                  ) : (
                    <span className="painel__arquivo painel__arquivo--sem-link">
                      <NomeDoItem nome={arquivo.caminho} />
                      <span className="painel__detalhe"> ({arquivo.motivo === 'fora-do-projeto' ? ARQUIVO_FORA_DO_PROJETO : ARQUIVO_NAO_EXISTE_AQUI})</span>
                    </span>
                  )}
                  <span className="painel__detalhe">
                    +{arquivo.adicoes} −{arquivo.remocoes}
                  </span>
                </div>
              );
            }}
          />
        </div>
        {pr.totalDeArquivos > pr.arquivos.length && <p className="painel__vazio">{ARQUIVOS_ALEM_DO_LIMITE}</p>}
      </Secao>

      {pr.conversa.length > 0 && (
        <Secao projetoId={projeto.id} nome="pr-conversa" titulo={secaoComContagem(SECAO_CONVERSA, pr.conversa.length)}>
          <Lotes
            projetoId={projeto.id}
            lista="pr-conversa"
            itens={pr.conversa}
            desenhar={(item, indice) => (
              <Terceiros key={indice} autor={item.autor} origem={ORIGEM_GITHUB} quando={item.quando} agora={agora} detalhe={item.estado === null ? '' : NOMES_DAS_REVISOES[item.estado]}>
                {item.texto.trim() !== '' && <p className="terceiros__texto">{item.texto}</p>}
              </Terceiros>
            )}
          />
        </Secao>
      )}

      {pr.comentariosDeRevisao.length > 0 && (
        <Secao projetoId={projeto.id} nome="pr-revisao" titulo={secaoComContagem(SECAO_COMENTARIOS_DE_REVISAO, pr.comentariosDeRevisao.length)}>
          <Lotes projetoId={projeto.id} lista="pr-revisao" itens={abertos} desenhar={(comentario, indice) => <ComentarioNoArquivo key={indice} comentario={comentario} agora={agora} />} />
          {jaResolvidos.length > 0 && (
            // Os resolvidos ficam recolhidos sob "N resolvidos" (R-16.12).
            <details className="painel__resolvidos" data-parte="resolvidos">
              <summary>{resolvidos(jaResolvidos.length)}</summary>
              <Lotes projetoId={projeto.id} lista="pr-resolvidos" itens={jaResolvidos} desenhar={(comentario, indice) => <ComentarioNoArquivo key={indice} comentario={comentario} agora={agora} />} />
            </details>
          )}
        </Secao>
      )}
    </>
  );
}

interface Propriedades {
  projeto: ProjetoNaBarra;
  contexto: ContextoDoProjeto;
  agora: number;
  aoAtualizar(): void;
}

/** A aba PR (R-16.4), com os textos de R-16.7 e os estados de R-16.9. */
export function AbaPr({ projeto, contexto, agora, aoAtualizar }: Propriedades) {
  const { pr } = contexto;
  if (!contexto.comGit) return <EstadoDaAba texto={PROJETO_SEM_GIT} />;
  const motivo = motivoDaPr(pr);
  if (pr.conteudo !== null) {
    return (
      <>
        {motivo !== null && <FaixaDeFalha texto={falhaAoAtualizarPainel(motivo, pr.atualizadoEm === null ? '' : tempoRelativo(pr.atualizadoEm, agora))} />}
        <ConteudoDaPr projeto={projeto} pr={pr.conteudo} agora={agora} />
      </>
    );
  }
  if (motivo !== null) {
    return (
      <EstadoDaAba texto={motivo}>
        <button type="button" className="botao" data-acao="tentar-de-novo" aria-disabled={pr.carregando} onClick={aoAtualizar}>
          {TENTAR_DE_NOVO}
        </button>
      </EstadoDaAba>
    );
  }
  switch (pr.situacao) {
    case null:
      return pr.carregando ? <Esqueleto ativo /> : <EstadoDaAba texto={PR_AINDA_NAO_PROCURADA} />;
    case 'sem-branch':
      return <EstadoDaAba texto={PR_SEM_BRANCH} />;
    case 'sem-remoto':
      return <EstadoDaAba texto={REPOSITORIO_FORA_DO_GITHUB} />;
    case 'host-nao-permitido':
      return <EstadoDaAba texto={HOST_NAO_PERMITIDO} />;
    case 'sem-gh':
      return <EstadoDaAba texto={INSTALE_O_GH} />;
    case 'sem-login':
      return (
        <EstadoDaAba
          texto={
            <>
              {AUTENTIQUE_O_GH_ANTES}
              <code className="painel__comando">{COMANDO_DE_LOGIN_DO_GH}</code>
              {AUTENTIQUE_O_GH_DEPOIS}
            </>
          }
        />
      );
    case 'sem-pr':
    case 'ok':
      return <EstadoDaAba texto={nenhumaPrNaBranch(contexto.nomeDaBranch ?? '')} />;
  }
}
