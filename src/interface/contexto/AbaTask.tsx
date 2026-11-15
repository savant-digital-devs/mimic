import { useId, useState, type FormEvent } from 'react';
import { identificadorDoColado, LIMITE_DO_VINCULO_COLADO, type ContextoDoProjeto, type TaskDoPainel } from '../../compartilhado/contexto/contrato';
import { dataEHora, tempoRelativo } from '../../compartilhado/contexto/tempo';
import { motivoDe } from '../../compartilhado/erros';
import {
  CAMPO_DE_VINCULAR,
  CANCELAR,
  DESVINCULAR_DESTA_BRANCH,
  falhaAoAtualizarPainel,
  falhaAoVincular,
  imagemNoClickUp,
  INFORMAR_TOKEN,
  INFORME_O_TOKEN,
  ITEM_FEITO,
  ITEM_PENDENTE,
  MAIS_COMENTARIOS_NO_CLICKUP,
  nenhumaTaskNaBranch,
  NINGUEM,
  NOMES_DAS_MARCAS,
  NOMES_DAS_PRIORIDADES,
  ORIGEM_CLICKUP,
  PRAZO_VENCIDO,
  PROJETO_SEM_GIT,
  ROTULO_ATUALIZADA,
  ROTULO_BRANCH,
  ROTULO_CRIADA,
  ROTULO_FECHADA,
  ROTULO_INICIO,
  ROTULO_LISTA,
  ROTULO_PRAZO,
  ROTULO_PRIORIDADE,
  ROTULO_RESPONSAVEIS,
  ROTULO_SPRINT,
  ROTULO_WORKSPACE,
  SECAO_ANEXOS,
  SECAO_CAMPOS,
  SECAO_COMENTARIOS,
  SECAO_DESCRICAO,
  SECAO_LISTAS,
  SECAO_SUBTAREFAS,
  secaoComContagem,
  SEM_DESCRICAO,
  tamanhoDoAnexo,
  TENTAR_DE_NOVO,
  TROCAR_TASK,
  TROCAR_TOKEN,
  VINCULAR,
  VINCULO_INVALIDO,
} from '../../compartilhado/textos';
import { MarkdownExterno } from '../previa/Previa';
import { estadoDoContexto } from './fonte-do-contexto';
import { motivoDaTask } from './painel';
import { Dado, Esqueleto, EstadoDaAba, FaixaDeFalha, Lotes, Marca, Secao, Terceiros } from './pecas';

/**
 * O campo de "Vincular task" e de "Trocar task" (R-16.1): aceita o endereço da task em `app.clickup.com` ou o identificador.
 * A conferência daqui é só para a mensagem aparecer na hora; quem valida de verdade e grava o vínculo é o principal.
 */
function CampoDeVincular({ projetoId, aoTerminar }: { projetoId: string; aoTerminar?: () => void }) {
  const id = useId();
  const idDoErro = useId();
  const [colado, setColado] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const enviar = (evento: FormEvent) => {
    evento.preventDefault();
    if (enviando) return;
    if (identificadorDoColado(colado) === null) return setErro(VINCULO_INVALIDO);
    setEnviando(true);
    void estadoDoContexto()
      .porta.vincular({ projetoId, colado: colado.trim() })
      .then(
        (resposta) => {
          if (resposta.ok && resposta.valor.aceito) {
            setColado('');
            setErro(null);
            aoTerminar?.();
          } else setErro(resposta.ok ? VINCULO_INVALIDO : falhaAoVincular(motivoDe(resposta.erro.codigo === 'CONFLITO_DISCO' ? 'INESPERADO' : resposta.erro.codigo)));
        },
        () => setErro(falhaAoVincular(motivoDe('INESPERADO'))),
      )
      .finally(() => setEnviando(false));
  };

  return (
    <form className="painel__vincular" onSubmit={enviar} data-parte="vincular-task">
      <label htmlFor={id} className="painel__rotulo">
        {CAMPO_DE_VINCULAR}
      </label>
      <div className="painel__linha-do-campo">
        <input
          id={id}
          type="text"
          className="painel__campo"
          value={colado}
          maxLength={LIMITE_DO_VINCULO_COLADO}
          spellCheck={false}
          autoComplete="off"
          data-foco="vincular-task"
          aria-invalid={erro !== null || undefined}
          aria-describedby={idDoErro}
          onChange={(evento) => {
            setColado(evento.target.value);
            if (erro !== null) setErro(null);
          }}
        />
        <button type="submit" className="botao" aria-disabled={enviando}>
          {VINCULAR}
        </button>
        {aoTerminar && (
          <button type="button" className="botao" onClick={aoTerminar}>
            {CANCELAR}
          </button>
        )}
      </div>
      <p id={idDoErro} className="painel__erro-do-campo" aria-live="assertive">
        {erro}
      </p>
    </form>
  );
}

/** "Trocar task" do estado "não encontrada ou sem acesso" (R-16.9): o botão abre o campo de vincular. */
function TrocarTask({ projetoId }: { projetoId: string }) {
  const [trocando, setTrocando] = useState(false);
  if (trocando) return <CampoDeVincular projetoId={projetoId} aoTerminar={() => setTrocando(false)} />;
  return (
    <button type="button" className="botao" data-acao="trocar-task" onClick={() => setTrocando(true)}>
      {TROCAR_TASK}
    </button>
  );
}

const imagemDaTask = (nome: string): string => imagemNoClickUp(nome);

function ConteudoDaTask({ projetoId, contexto, task, agora }: { projetoId: string; contexto: ContextoDoProjeto; task: TaskDoPainel; agora: number }) {
  const [trocando, setTrocando] = useState(false);
  return (
    <>
      <div className="painel__pilulas">
        <Marca marca={task.estado.marca} texto={task.estado.nome === '' ? NOMES_DAS_MARCAS[task.estado.marca] : task.estado.nome} />
        <Marca marca="neutra" texto={task.id} />
        {task.prioridade !== null && <Marca marca="neutra" texto={NOMES_DAS_PRIORIDADES[task.prioridade]} />}
      </div>
      <h2 className="painel__titulo">{task.titulo}</h2>
      <dl className="painel__dados">
        <Dado rotulo={ROTULO_RESPONSAVEIS}>{task.responsaveis.length === 0 ? NINGUEM : task.responsaveis.join(', ')}</Dado>
        <Dado rotulo={ROTULO_PRIORIDADE}>{task.prioridade === null ? null : NOMES_DAS_PRIORIDADES[task.prioridade]}</Dado>
        <Dado rotulo={ROTULO_PRAZO}>
          {task.prazo !== null && (
            <>
              {dataEHora(task.prazo)}
              {task.vencida && <span className="painel__vencida"> {PRAZO_VENCIDO}</span>}
            </>
          )}
        </Dado>
        <Dado rotulo={ROTULO_INICIO}>{task.inicio !== null && dataEHora(task.inicio)}</Dado>
        <Dado rotulo={ROTULO_CRIADA}>{task.criadaEm !== null && dataEHora(task.criadaEm)}</Dado>
        <Dado rotulo={ROTULO_ATUALIZADA}>{task.atualizadaEm !== null && dataEHora(task.atualizadaEm)}</Dado>
        <Dado rotulo={ROTULO_FECHADA}>{task.fechadaEm !== null && dataEHora(task.fechadaEm)}</Dado>
        <Dado rotulo={ROTULO_BRANCH}>{contexto.nomeDaBranch}</Dado>
        <Dado rotulo={ROTULO_WORKSPACE}>{task.workspace}</Dado>
        <Dado rotulo={ROTULO_LISTA}>{task.lista}</Dado>
        <Dado rotulo={ROTULO_SPRINT}>{task.sprint}</Dado>
      </dl>

      {/* Ações do Mimic sobre o vínculo: fora de qualquer área de conteúdo de terceiros (R-16.8). */}
      {contexto.branch !== null &&
        (trocando ? (
          <CampoDeVincular projetoId={projetoId} aoTerminar={() => setTrocando(false)} />
        ) : (
          <div className="painel__acoes-do-vinculo">
            <button type="button" className="botao" data-acao="trocar-task" onClick={() => setTrocando(true)}>
              {TROCAR_TASK}
            </button>
            <button type="button" className="botao" data-acao="desvincular" onClick={() => void estadoDoContexto().porta.desvincular({ projetoId }).catch(() => undefined)}>
              {DESVINCULAR_DESTA_BRANCH}
            </button>
          </div>
        ))}

      <Secao projetoId={projetoId} nome="task-descricao" titulo={SECAO_DESCRICAO}>
        {task.descricao.trim() === '' ? (
          <p className="painel__vazio">{SEM_DESCRICAO}</p>
        ) : (
          <Terceiros autor="" origem={ORIGEM_CLICKUP} agora={agora}>
            <MarkdownExterno texto={task.descricao} imagem={imagemDaTask} />
          </Terceiros>
        )}
      </Secao>

      {task.listasDeVerificacao.length > 0 && (
        <Secao projetoId={projetoId} nome="task-listas" titulo={secaoComContagem(SECAO_LISTAS, task.listasDeVerificacao.length)}>
          {task.listasDeVerificacao.map((lista, indice) => (
            <div key={indice} className="painel__lista-de-verificacao">
              {lista.nome !== '' && <p className="painel__subtitulo">{lista.nome}</p>}
              <ul className="painel__lista">
                {lista.itens.map((item, posicao) => (
                  <li key={posicao} className="painel__item">
                    <span role="img" aria-label={item.feito ? ITEM_FEITO : ITEM_PENDENTE}>
                      {item.feito ? '☑' : '☐'}
                    </span>
                    <span>{item.nome}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </Secao>
      )}

      {task.subtarefas.length > 0 && (
        <Secao projetoId={projetoId} nome="task-subtarefas" titulo={secaoComContagem(SECAO_SUBTAREFAS, task.subtarefas.length)}>
          <ul className="painel__lista">
            {task.subtarefas.map((sub) => (
              <li key={sub.id} className="painel__item">
                <Marca marca={sub.estado.marca} texto={sub.estado.nome === '' ? NOMES_DAS_MARCAS[sub.estado.marca] : sub.estado.nome} />
                <span>{sub.titulo}</span>
              </li>
            ))}
          </ul>
        </Secao>
      )}

      {task.campos.length > 0 && (
        <Secao projetoId={projetoId} nome="task-campos" titulo={secaoComContagem(SECAO_CAMPOS, task.campos.length)}>
          <dl className="painel__dados">
            {task.campos.map((campo, indice) => (
              <Dado key={indice} rotulo={campo.nome}>
                {campo.data !== null ? dataEHora(campo.data) : campo.valor}
              </Dado>
            ))}
          </dl>
        </Secao>
      )}

      {task.anexos.length > 0 && (
        <Secao projetoId={projetoId} nome="task-anexos" titulo={secaoComContagem(SECAO_ANEXOS, task.anexos.length)}>
          {/* Só nome e tamanho (R-16.12): o anexo não é baixado nem aberto daqui. */}
          <ul className="painel__lista">
            {task.anexos.map((anexo, indice) => (
              <li key={indice} className="painel__item">
                <span className="painel__nome-do-anexo">{anexo.nome}</span>
                {anexo.tamanho !== null && <span className="painel__detalhe">{tamanhoDoAnexo(anexo.tamanho)}</span>}
              </li>
            ))}
          </ul>
        </Secao>
      )}

      <Secao projetoId={projetoId} nome="task-comentarios" titulo={secaoComContagem(SECAO_COMENTARIOS, task.comentarios.length)}>
        <Lotes
          projetoId={projetoId}
          lista="task-comentarios"
          itens={task.comentarios}
          desenhar={(comentario, indice) => (
            <Terceiros key={indice} autor={comentario.autor} origem={ORIGEM_CLICKUP} quando={comentario.quando} agora={agora}>
              <p className="terceiros__texto">{comentario.texto}</p>
            </Terceiros>
          )}
        />
        {task.maisComentarios && <p className="painel__vazio">{MAIS_COMENTARIOS_NO_CLICKUP}</p>}
      </Secao>
    </>
  );
}

interface Propriedades {
  projetoId: string;
  contexto: ContextoDoProjeto;
  agora: number;
  aoAtualizar(): void;
}

/** A aba Task (R-16.3), com cada estado de R-16.9. */
export function AbaTask({ projetoId, contexto, agora, aoAtualizar }: Propriedades) {
  const { task } = contexto;
  const armazem = estadoDoContexto();
  if (!contexto.comGit) return <EstadoDaAba texto={PROJETO_SEM_GIT} />;
  if (task.id === null) {
    return (
      <EstadoDaAba texto={nenhumaTaskNaBranch(contexto.nomeDaBranch ?? '')}>{contexto.branch !== null && <CampoDeVincular projetoId={projetoId} />}</EstadoDaAba>
    );
  }
  if (task.semToken) {
    return (
      <EstadoDaAba texto={INFORME_O_TOKEN}>
        <button type="button" className="botao botao--primario" data-acao="informar-token" onClick={() => armazem.abrirDialogoDoToken()}>
          {INFORMAR_TOKEN}
        </button>
      </EstadoDaAba>
    );
  }
  const motivo = motivoDaTask(task, agora);
  const esperando = task.esperarAte !== null && task.esperarAte > agora;
  if (task.conteudo === null) {
    if (motivo === null) return <Esqueleto ativo={task.carregando} />;
    return (
      <EstadoDaAba texto={motivo}>
        {/* Com o limite de pedidos em contagem, os botões ficam desabilitados (R-16.5). */}
        {/* Depois de um 401 o botão continua, mas o principal não manda pedido até o token ser trocado (CA-16.5). */}
        <button type="button" className="botao" data-acao="tentar-de-novo" disabled={esperando} aria-disabled={task.carregando} onClick={aoAtualizar}>
          {TENTAR_DE_NOVO}
        </button>
        {task.erro === 'token-recusado' && (
          <button type="button" className="botao" data-acao="trocar-token" onClick={() => armazem.abrirDialogoDoToken()}>
            {TROCAR_TOKEN}
          </button>
        )}
        {task.erro === 'nao-encontrada' && contexto.branch !== null && <TrocarTask projetoId={projetoId} />}
      </EstadoDaAba>
    );
  }
  return (
    <>
      {motivo !== null && <FaixaDeFalha texto={falhaAoAtualizarPainel(motivo, task.atualizadoEm === null ? '' : tempoRelativo(task.atualizadoEm, agora))} />}
      {task.erro === 'token-recusado' && (
        <div className="painel__estado-acoes">
          <button type="button" className="botao" data-acao="trocar-token" onClick={() => armazem.abrirDialogoDoToken()}>
            {TROCAR_TOKEN}
          </button>
        </div>
      )}
      <ConteudoDaTask projetoId={projetoId} contexto={contexto} task={task.conteudo} agora={agora} />
    </>
  );
}
