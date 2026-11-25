import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { CoroaDoKaiser } from '../kaiser/CoroaDoKaiser';
import {
  ACOES_DE_SAIDA,
  alternarResponsavel,
  alternarWorkspace,
  aprovarExecucao,
  atualizarAutomacao,
  atualizarPasso,
  AUTOMACOES_DE_EXEMPLO,
  criarAutomacaoDoModelo,
  criarAutomacaoEmBranco,
  criarExecucaoManual,
  criarPasso,
  definirModoDoEscopo,
  descreverEscopo,
  descreverGatilho,
  descreverProximaExecucao,
  estimarCustoUsd,
  estimarDuracaoSegundos,
  EVENTOS,
  EXECUCOES_DE_EXEMPLO,
  execucoesDaAutomacao,
  formatarCusto,
  formatarDataEHora,
  formatarDuracao,
  formatarInicioDaExecucao,
  gatilhoPadrao,
  gerarId,
  MODELOS_DE_AUTOMACAO,
  moverPasso,
  PERSONAS,
  personaPorId,
  personasDaAutomacao,
  problemasDaAutomacao,
  proximaAutomacao,
  RECORRENCIAS,
  removerAutomacao,
  removerPasso,
  resumirExecucoes,
  ROTULO_DA_ORIGEM,
  ROTULO_DA_RECORRENCIA,
  ROTULO_DA_SAIDA,
  ROTULO_DO_ESTADO_DA_EXECUCAO,
  ROTULO_DO_EVENTO,
  WORKSPACES_DE_EXEMPLO,
  type AcaoDeSaida,
  type Automacao,
  type EstadoDaExecucao,
  type Execucao,
  type EventoId,
  type ModeloDeAutomacao,
  type Passo,
  type PersonaId,
  type Recorrencia,
  type TipoDeGatilho,
} from './automacoes-dados';
import './automacoes.css';

// Protótipo de interface: a tela de Automações na área principal, com dados de exemplo e estado só em memória. Nada é
// executado de verdade; o modelo (gatilho, escopo, passos, saída, execuções) está descrito em automacoes-dados.ts.

type AbaDoEditor = 'fluxo' | 'execucoes';
const ABAS: ReadonlyArray<{ id: AbaDoEditor; rotulo: string }> = [
  { id: 'fluxo', rotulo: 'Fluxo' },
  { id: 'execucoes', rotulo: 'Execuções' },
];
const TIPOS_DE_GATILHO: ReadonlyArray<{ id: TipoDeGatilho; rotulo: string }> = [
  { id: 'horario', rotulo: 'Em um horário' },
  { id: 'evento', rotulo: 'Quando um evento acontece' },
  { id: 'manual', rotulo: 'Manualmente' },
];

function Avatar({ id, tamanho = 'medio' }: { id: PersonaId; tamanho?: 'pequeno' | 'medio' }) {
  const persona = personaPorId(id);
  return (
    <span className="avatar-persona" data-matiz={persona.matiz} data-tamanho={tamanho} aria-hidden="true">
      {id === 'kaiser' ? <CoroaDoKaiser tamanho={tamanho === 'pequeno' ? 12 : 16} /> : persona.sigla}
    </span>
  );
}

function PilhaDeAvatares({ ids }: { ids: readonly PersonaId[] }) {
  return (
    <span className="pilha-avatares" aria-hidden="true">
      {ids.map((id) => (
        <Avatar key={id} id={id} tamanho="pequeno" />
      ))}
    </span>
  );
}

function Interruptor({ ligado, rotulo, aoAlternar }: { ligado: boolean; rotulo: string; aoAlternar: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={ligado} aria-label={rotulo} className="interruptor" onClick={aoAlternar}>
      <span className="interruptor__bolinha" aria-hidden="true" />
    </button>
  );
}

function ItemDaLista({
  automacao,
  agora,
  ultimaExecucao,
  selecionada,
  aoSelecionar,
  aoAlternar,
}: {
  automacao: Automacao;
  agora: Date;
  ultimaExecucao: Execucao | undefined;
  selecionada: boolean;
  aoSelecionar: () => void;
  aoAlternar: () => void;
}) {
  return (
    <li className="item-automacao" data-selecionada={selecionada} data-ativa={automacao.ativa}>
      <button type="button" className="item-automacao__principal" aria-current={selecionada ? 'true' : undefined} onClick={aoSelecionar}>
        <span className="item-automacao__nome">{automacao.nome}</span>
        <span className="item-automacao__gatilho">{descreverGatilho(automacao.gatilho)}</span>
        <span className="item-automacao__rodape">
          <PilhaDeAvatares ids={personasDaAutomacao(automacao)} />
          <span className="item-automacao__proxima">{descreverProximaExecucao(automacao, agora)}</span>
          {ultimaExecucao && (
            <span className="item-automacao__ultima" data-estado={ultimaExecucao.estado}>
              <span className="ponto-estado" aria-hidden="true" />
              <span className="so-leitor">Última execução: {ROTULO_DO_ESTADO_DA_EXECUCAO[ultimaExecucao.estado]}</span>
            </span>
          )}
        </span>
      </button>
      <Interruptor ligado={automacao.ativa} rotulo={`${automacao.ativa ? 'Desligar' : 'Ligar'} ${automacao.nome}`} aoAlternar={aoAlternar} />
    </li>
  );
}

function MenuDeModelos({ aoEscolher }: { aoEscolher: (modelo: ModeloDeAutomacao | null) => void }) {
  const [aberto, setAberto] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const idDoMenu = useId();

  useEffect(() => {
    if (!aberto) return;
    const fecharFora = (evento: PointerEvent) => {
      if (raiz.current && evento.target instanceof Node && !raiz.current.contains(evento.target)) setAberto(false);
    };
    document.addEventListener('pointerdown', fecharFora);
    return () => document.removeEventListener('pointerdown', fecharFora);
  }, [aberto]);

  const aoTeclar = (evento: KeyboardEvent<HTMLDivElement>) => {
    if (evento.key === 'Escape' && aberto) {
      evento.stopPropagation();
      setAberto(false);
      botao.current?.focus();
    }
  };

  const escolher = (modelo: ModeloDeAutomacao | null) => {
    setAberto(false);
    aoEscolher(modelo);
  };

  return (
    <div className="menu-modelos" ref={raiz} onKeyDown={aoTeclar}>
      <button ref={botao} type="button" className="botao botao--primario" aria-expanded={aberto} aria-controls={idDoMenu} onClick={() => setAberto((a) => !a)}>
        <span aria-hidden="true">+</span> Nova automação
      </button>
      {aberto && (
        <div className="menu-modelos__painel" id={idDoMenu} role="group" aria-label="Modelos de automação">
          <p className="menu-modelos__titulo">Comece por um modelo</p>
          <ul className="menu-modelos__lista">
            {MODELOS_DE_AUTOMACAO.map((modelo) => (
              <li key={modelo.id}>
                <button type="button" className="menu-modelos__modelo" onClick={() => escolher(modelo)} autoFocus={modelo === MODELOS_DE_AUTOMACAO[0]}>
                  <PilhaDeAvatares ids={personasDaAutomacao(criarAutomacaoDoModelo(modelo, modelo.id))} />
                  <span className="menu-modelos__nome">{modelo.nome}</span>
                  <span className="menu-modelos__descricao">{modelo.descricao}</span>
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="menu-modelos__branco" onClick={() => escolher(null)}>
            Começar em branco
          </button>
        </div>
      )}
    </div>
  );
}

function CartaoDoGatilho({ automacao, agora, aoAlterar }: { automacao: Automacao; agora: Date; aoAlterar: (a: Partial<Omit<Automacao, 'id'>>) => void }) {
  const { gatilho } = automacao;
  return (
    <article className="cartao-fluxo" data-tipo="gatilho" aria-label={`Gatilho: ${descreverGatilho(gatilho)}`}>
      <header className="cartao-fluxo__topo">
        <span className="cartao-fluxo__etiqueta">Quando</span>
        <strong className="cartao-fluxo__titulo">{descreverGatilho(gatilho)}</strong>
      </header>
      <div className="cartao-fluxo__campos">
        <label className="campo-rotulado">
          <span className="campo-rotulado__texto">Gatilho</span>
          <select className="campo" value={gatilho.tipo} onChange={(e) => aoAlterar({ gatilho: gatilhoPadrao(e.target.value as TipoDeGatilho) })}>
            {TIPOS_DE_GATILHO.map((t) => (
              <option key={t.id} value={t.id}>
                {t.rotulo}
              </option>
            ))}
          </select>
        </label>
        {gatilho.tipo === 'horario' && (
          <>
            <label className="campo-rotulado">
              <span className="campo-rotulado__texto">Dias</span>
              <select className="campo" value={gatilho.recorrencia} onChange={(e) => aoAlterar({ gatilho: { ...gatilho, recorrencia: e.target.value as Recorrencia } })}>
                {RECORRENCIAS.map((r) => (
                  <option key={r} value={r}>
                    {ROTULO_DA_RECORRENCIA[r]}
                  </option>
                ))}
              </select>
            </label>
            <label className="campo-rotulado">
              <span className="campo-rotulado__texto">Horário</span>
              <input className="campo" type="time" value={gatilho.hora} onChange={(e) => aoAlterar({ gatilho: { ...gatilho, hora: e.target.value } })} />
            </label>
          </>
        )}
        {gatilho.tipo === 'evento' && (
          <label className="campo-rotulado campo-rotulado--largo">
            <span className="campo-rotulado__texto">Evento</span>
            <select className="campo" value={gatilho.evento} onChange={(e) => aoAlterar({ gatilho: { ...gatilho, evento: e.target.value as EventoId } })}>
              {EVENTOS.map((ev) => (
                <option key={ev} value={ev}>
                  {ROTULO_DO_EVENTO[ev]}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <footer className="cartao-fluxo__pe">Próxima execução: {descreverProximaExecucao(automacao, agora)}</footer>
    </article>
  );
}

function CartaoDoEscopo({ automacao, aoAlterar }: { automacao: Automacao; aoAlterar: (a: Partial<Omit<Automacao, 'id'>>) => void }) {
  const { escopo } = automacao;
  const nomeDoGrupo = useId();
  return (
    <article className="cartao-fluxo" data-tipo="escopo" aria-label={`Escopo: ${descreverEscopo(escopo)}`}>
      <header className="cartao-fluxo__topo">
        <span className="cartao-fluxo__etiqueta">Onde</span>
        <strong className="cartao-fluxo__titulo">{descreverEscopo(escopo)}</strong>
      </header>
      <fieldset className="grupo-opcoes">
        <legend className="so-leitor">Quantos workspaces</legend>
        {(
          [
            { modo: 'um', rotulo: 'Um workspace' },
            { modo: 'varios', rotulo: 'Vários (modo compartilhado)' },
          ] as const
        ).map((opcao) => (
          <label key={opcao.modo} className="opcao-simples">
            <input type="radio" name={nomeDoGrupo} checked={escopo.modo === opcao.modo} onChange={() => aoAlterar({ escopo: definirModoDoEscopo(escopo, opcao.modo) })} />
            {opcao.rotulo}
          </label>
        ))}
      </fieldset>
      <ul className="fichas" aria-label="Workspaces do escopo">
        {WORKSPACES_DE_EXEMPLO.map((nome) => (
          <li key={nome}>
            <button type="button" className="ficha" aria-pressed={escopo.workspaces.includes(nome)} onClick={() => aoAlterar({ escopo: alternarWorkspace(escopo, nome) })}>
              {nome}
            </button>
          </li>
        ))}
      </ul>
    </article>
  );
}

function CartaoDoPasso({
  passo,
  numero,
  total,
  aoAlterar,
  aoMover,
  aoRemover,
}: {
  passo: Passo;
  numero: number;
  total: number;
  aoAlterar: (alteracoes: Partial<Omit<Passo, 'id'>>) => void;
  aoMover: (direcao: -1 | 1) => void;
  aoRemover: () => void;
}) {
  const emParalelo = passo.paralelo && passo.responsaveis.length > 1;
  return (
    <article className="cartao-fluxo" data-tipo="passo" data-paralelo={emParalelo} aria-label={`Passo ${numero}: ${passo.titulo}`}>
      <header className="cartao-fluxo__topo">
        <span className="cartao-fluxo__numero" aria-hidden="true">
          {numero}
        </span>
        <input className="cartao-fluxo__campo-titulo" value={passo.titulo} aria-label={`Título do passo ${numero}`} onChange={(e) => aoAlterar({ titulo: e.target.value })} />
        {emParalelo && <span className="selo-paralelo">em paralelo</span>}
        <PilhaDeAvatares ids={passo.responsaveis} />
        <span className="cartao-fluxo__ferramentas">
          <button type="button" className="botao-icone" aria-label={`Subir o passo ${numero}`} disabled={numero === 1} onClick={() => aoMover(-1)}>
            <span aria-hidden="true">↑</span>
          </button>
          <button type="button" className="botao-icone" aria-label={`Descer o passo ${numero}`} disabled={numero === total} onClick={() => aoMover(1)}>
            <span aria-hidden="true">↓</span>
          </button>
          <button type="button" className="botao-icone botao-icone--perigo" aria-label={`Remover o passo ${numero}`} onClick={aoRemover}>
            <span aria-hidden="true">✕</span>
          </button>
        </span>
      </header>
      <input className="cartao-fluxo__campo-detalhe" value={passo.detalhe} placeholder="O que acontece neste passo" aria-label={`Descrição do passo ${numero}`} onChange={(e) => aoAlterar({ detalhe: e.target.value })} />
      <ul className="fichas" aria-label={`Personas do passo ${numero}`}>
        {PERSONAS.map((persona) => (
          <li key={persona.id}>
            <button
              type="button"
              className="ficha ficha--persona"
              aria-pressed={passo.responsaveis.includes(persona.id)}
              aria-label={`${persona.nome}, ${persona.papel}`}
              title={persona.papel}
              onClick={() => aoAlterar(alternarResponsavel(passo, persona.id))}
            >
              <Avatar id={persona.id} tamanho="pequeno" />
              {persona.nome}
            </button>
          </li>
        ))}
      </ul>
      {passo.responsaveis.length > 1 && (
        <label className="opcao-simples">
          <input type="checkbox" checked={passo.paralelo} onChange={(e) => aoAlterar({ paralelo: e.target.checked })} />
          Cada persona trabalha ao mesmo tempo
        </label>
      )}
    </article>
  );
}

function CartaoDaSaida({ automacao, aoAlterar }: { automacao: Automacao; aoAlterar: (a: Partial<Omit<Automacao, 'id'>>) => void }) {
  const { saida } = automacao;
  const nomeDoGrupo = useId();
  return (
    <article className="cartao-fluxo" data-tipo="saida" aria-label={`Saída: ${ROTULO_DA_SAIDA[saida.acao].titulo}`}>
      <header className="cartao-fluxo__topo">
        <span className="cartao-fluxo__etiqueta">Resultado</span>
        <strong className="cartao-fluxo__titulo">{ROTULO_DA_SAIDA[saida.acao].titulo}</strong>
      </header>
      <fieldset className="grupo-opcoes grupo-opcoes--coluna">
        <legend className="so-leitor">O que fazer com o resultado</legend>
        {ACOES_DE_SAIDA.map((acao: AcaoDeSaida) => (
          <label key={acao} className="opcao-cartao" data-marcada={saida.acao === acao}>
            <input type="radio" name={nomeDoGrupo} checked={saida.acao === acao} onChange={() => aoAlterar({ saida: { ...saida, acao } })} />
            <span className="opcao-cartao__texto">
              <span className="opcao-cartao__titulo">{ROTULO_DA_SAIDA[acao].titulo}</span>
              <span className="opcao-cartao__detalhe">{ROTULO_DA_SAIDA[acao].detalhe}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <label className="opcao-simples">
        <input type="checkbox" checked={saida.notificarNoMimic} onChange={(e) => aoAlterar({ saida: { ...saida, notificarNoMimic: e.target.checked } })} />
        Avisar no Mimic quando terminar
      </label>
    </article>
  );
}

function FluxoDaAutomacao({ automacao, agora, aoAlterar }: { automacao: Automacao; agora: Date; aoAlterar: (a: Partial<Omit<Automacao, 'id'>>) => void }) {
  const alterarPassos = (passos: Passo[]) => aoAlterar({ passos });
  return (
    <ol className="fluxo">
      <li className="fluxo__item">
        <CartaoDoGatilho automacao={automacao} agora={agora} aoAlterar={aoAlterar} />
      </li>
      <li className="fluxo__item">
        <CartaoDoEscopo automacao={automacao} aoAlterar={aoAlterar} />
      </li>
      {automacao.passos.map((passo, indice) => (
        <li key={passo.id} className="fluxo__item">
          <CartaoDoPasso
            passo={passo}
            numero={indice + 1}
            total={automacao.passos.length}
            aoAlterar={(alteracoes) => alterarPassos(atualizarPasso(automacao.passos, passo.id, alteracoes))}
            aoMover={(direcao) => alterarPassos(moverPasso(automacao.passos, passo.id, direcao))}
            aoRemover={() => alterarPassos(removerPasso(automacao.passos, passo.id))}
          />
        </li>
      ))}
      <li className="fluxo__item fluxo__item--acao">
        <button type="button" className="botao botao--tracejado" onClick={() => alterarPassos([...automacao.passos, criarPasso(automacao.passos)])}>
          <span aria-hidden="true">+</span> Adicionar passo
        </button>
      </li>
      <li className="fluxo__item">
        <CartaoDaSaida automacao={automacao} aoAlterar={aoAlterar} />
      </li>
    </ol>
  );
}

function PontoDeEstado({ estado }: { estado: EstadoDaExecucao }) {
  return (
    <span className="estado-execucao" data-estado={estado}>
      <span className="ponto-estado" aria-hidden="true" />
      {ROTULO_DO_ESTADO_DA_EXECUCAO[estado]}
    </span>
  );
}

function HistoricoDeExecucoes({
  execucoes,
  aoAprovar,
  aoAbrirSessao,
}: {
  execucoes: readonly Execucao[];
  aoAprovar: (id: string) => void;
  aoAbrirSessao: (execucao: Execucao) => void;
}) {
  const resumo = resumirExecucoes(execucoes);
  if (execucoes.length === 0) {
    return (
      <div className="estado-vazio" role="status">
        <p className="estado-vazio__titulo">Nenhuma execução ainda</p>
        <p className="estado-vazio__texto">Quando o gatilho disparar, ou quando você usar Executar agora, o histórico aparece aqui.</p>
      </div>
    );
  }
  return (
    <>
      <dl className="resumo-execucoes">
        <div>
          <dt>Execuções</dt>
          <dd>{resumo.total}</dd>
        </div>
        <div>
          <dt>Concluídas</dt>
          <dd data-tom="ok">{resumo.ok}</dd>
        </div>
        <div>
          <dt>Falharam</dt>
          <dd data-tom={resumo.falhou > 0 ? 'erro' : undefined}>{resumo.falhou}</dd>
        </div>
        <div>
          <dt>Aguardando você</dt>
          <dd data-tom={resumo.aguardando > 0 ? 'aviso' : undefined}>{resumo.aguardando}</dd>
        </div>
        <div>
          <dt>Duração média</dt>
          <dd>{formatarDuracao(resumo.duracaoMediaSegundos)}</dd>
        </div>
        <div>
          <dt>Custo estimado</dt>
          <dd>{formatarCusto(resumo.custoUsd)}</dd>
        </div>
      </dl>
      <div className="tabela-execucoes__rolagem" role="region" aria-label="Histórico de execuções" tabIndex={0}>
        <table className="tabela-execucoes">
          <thead>
            <tr>
              <th scope="col">Início</th>
              <th scope="col">Estado</th>
              <th scope="col">Duração</th>
              <th scope="col">Custo</th>
              <th scope="col">Resultado</th>
              <th scope="col">
                <span className="so-leitor">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {execucoes.map((e) => (
              <tr key={e.id} data-estado={e.estado}>
                <td>
                  <span className="tabela-execucoes__inicio">{formatarInicioDaExecucao(e.inicio)}</span>
                  <span className="tabela-execucoes__origem">{ROTULO_DA_ORIGEM[e.origem]}</span>
                </td>
                <td>
                  <PontoDeEstado estado={e.estado} />
                </td>
                <td className="tabela-execucoes__numero">{formatarDuracao(e.duracaoSegundos)}</td>
                <td className="tabela-execucoes__numero">{formatarCusto(e.custoUsd)}</td>
                <td className="tabela-execucoes__resumo">{e.resumo}</td>
                <td>
                  <span className="tabela-execucoes__acoes">
                    {e.estado === 'aguardando' && (
                      <button type="button" className="botao botao--primario botao--compacto" onClick={() => aoAprovar(e.id)}>
                        Aprovar
                      </button>
                    )}
                    <button type="button" className="botao botao--compacto" aria-label={`Abrir a ${e.sessao}`} onClick={() => aoAbrirSessao(e)}>
                      Abrir sessão
                    </button>
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function EditorDaAutomacao({
  automacao,
  agora,
  execucoes,
  aba,
  aoMudarAba,
  aoAlterar,
  aoAlternarAtiva,
  aoExecutar,
  aoExcluir,
  aoAprovar,
  aoAbrirSessao,
}: {
  automacao: Automacao;
  agora: Date;
  execucoes: readonly Execucao[];
  aba: AbaDoEditor;
  aoMudarAba: (aba: AbaDoEditor) => void;
  aoAlterar: (alteracoes: Partial<Omit<Automacao, 'id'>>) => void;
  aoAlternarAtiva: () => void;
  aoExecutar: () => void;
  aoExcluir: () => void;
  aoAprovar: (id: string) => void;
  aoAbrirSessao: (execucao: Execucao) => void;
}) {
  const [confirmandoExclusao, setConfirmandoExclusao] = useState(false);
  const idDoPainel = useId();
  const abasRef = useRef<Record<AbaDoEditor, HTMLButtonElement | null>>({ fluxo: null, execucoes: null });
  const problemas = problemasDaAutomacao(automacao);

  useEffect(() => setConfirmandoExclusao(false), [automacao.id]);

  const aoTeclarNasAbas = (evento: KeyboardEvent<HTMLDivElement>) => {
    const indice = ABAS.findIndex((a) => a.id === aba);
    const destinos: Record<string, number> = {
      ArrowRight: (indice + 1) % ABAS.length,
      ArrowLeft: (indice - 1 + ABAS.length) % ABAS.length,
      Home: 0,
      End: ABAS.length - 1,
    };
    const destino = destinos[evento.key];
    if (destino === undefined) return;
    evento.preventDefault();
    const proxima = ABAS[destino]!.id;
    aoMudarAba(proxima);
    abasRef.current[proxima]?.focus();
  };

  return (
    <div className="editor-automacao">
      <header className="editor-automacao__cabecalho">
        <div className="editor-automacao__identidade">
          <input className="editor-automacao__nome" value={automacao.nome} placeholder="Nome da automação" aria-label="Nome da automação" onChange={(e) => aoAlterar({ nome: e.target.value })} />
          <input
            className="editor-automacao__descricao"
            value={automacao.descricao}
            placeholder="Para que serve esta automação"
            aria-label="Descrição da automação"
            onChange={(e) => aoAlterar({ descricao: e.target.value })}
          />
          <p className="editor-automacao__estimativa">
            <PilhaDeAvatares ids={personasDaAutomacao(automacao)} />
            Uma execução leva cerca de {formatarDuracao(estimarDuracaoSegundos(automacao.passos))} e custa perto de {formatarCusto(estimarCustoUsd(automacao.passos))}.
          </p>
        </div>
        <div className="editor-automacao__acoes">
          <label className="editor-automacao__ligada">
            <Interruptor ligado={automacao.ativa} rotulo={automacao.ativa ? 'Desligar a automação' : 'Ligar a automação'} aoAlternar={aoAlternarAtiva} />
            {automacao.ativa ? 'Ligada' : 'Desligada'}
          </label>
          <button type="button" className="botao botao--primario" disabled={problemas.length > 0} onClick={aoExecutar}>
            Executar agora
          </button>
          {confirmandoExclusao ? (
            <span className="editor-automacao__confirmacao">
              <button type="button" className="botao botao--perigo" onClick={aoExcluir}>
                Confirmar exclusão
              </button>
              <button type="button" className="botao" onClick={() => setConfirmandoExclusao(false)}>
                Cancelar
              </button>
            </span>
          ) : (
            <button type="button" className="botao" onClick={() => setConfirmandoExclusao(true)}>
              Excluir
            </button>
          )}
        </div>
      </header>

      {problemas.length > 0 && (
        <ul className="pendencias" role="status" aria-label="Pendências da automação">
          {problemas.map((problema) => (
            <li key={problema}>{problema}</li>
          ))}
        </ul>
      )}
      {!automacao.ativa && problemas.length === 0 && <p className="aviso-desligada">Esta automação está desligada: o gatilho não dispara até você ligar.</p>}

      <div className="abas-editor" role="tablist" aria-label="Parte da automação" onKeyDown={aoTeclarNasAbas}>
        {ABAS.map((a) => (
          <button
            key={a.id}
            ref={(elemento) => {
              abasRef.current[a.id] = elemento;
            }}
            type="button"
            role="tab"
            id={`${idDoPainel}-aba-${a.id}`}
            aria-selected={aba === a.id}
            aria-controls={`${idDoPainel}-painel`}
            tabIndex={aba === a.id ? 0 : -1}
            className="abas-editor__aba"
            onClick={() => aoMudarAba(a.id)}
          >
            {a.rotulo}
            {a.id === 'execucoes' && <span className="abas-editor__contagem">{execucoes.length}</span>}
          </button>
        ))}
      </div>

      <div className="editor-automacao__painel" role="tabpanel" id={`${idDoPainel}-painel`} aria-labelledby={`${idDoPainel}-aba-${aba}`}>
        {aba === 'fluxo' ? (
          <FluxoDaAutomacao automacao={automacao} agora={agora} aoAlterar={aoAlterar} />
        ) : (
          <HistoricoDeExecucoes execucoes={execucoes} aoAprovar={aoAprovar} aoAbrirSessao={aoAbrirSessao} />
        )}
      </div>
    </div>
  );
}

function ListaVazia({ aoEscolher }: { aoEscolher: (modelo: ModeloDeAutomacao | null) => void }) {
  return (
    <div className="estado-vazio estado-vazio--grande">
      <p className="estado-vazio__titulo">Nenhuma automação ainda</p>
      <p className="estado-vazio__texto">Escolha um modelo para começar. Você ajusta gatilho, passos e saída depois.</p>
      <ul className="modelos-grade">
        {MODELOS_DE_AUTOMACAO.map((modelo) => (
          <li key={modelo.id}>
            <button type="button" className="menu-modelos__modelo" onClick={() => aoEscolher(modelo)}>
              <PilhaDeAvatares ids={personasDaAutomacao(criarAutomacaoDoModelo(modelo, modelo.id))} />
              <span className="menu-modelos__nome">{modelo.nome}</span>
              <span className="menu-modelos__descricao">{modelo.descricao}</span>
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="botao" onClick={() => aoEscolher(null)}>
        Começar em branco
      </button>
    </div>
  );
}

/** A tela de automações (tela cheia): lista à esquerda, fluxo e execuções da automação escolhida à direita. */
export function TelaDeAutomacoes() {
  const [agora] = useState(() => new Date());
  const [automacoes, setAutomacoes] = useState<Automacao[]>(() => [...AUTOMACOES_DE_EXEMPLO]);
  const [execucoes, setExecucoes] = useState<Execucao[]>(() => [...EXECUCOES_DE_EXEMPLO]);
  const [selecionadaId, setSelecionadaId] = useState<string | null>(AUTOMACOES_DE_EXEMPLO[0]?.id ?? null);
  const [aba, setAba] = useState<AbaDoEditor>('fluxo');
  const [aviso, setAviso] = useState('');

  const selecionada = automacoes.find((a) => a.id === selecionadaId) ?? null;
  const ligadas = automacoes.filter((a) => a.ativa).length;
  const proxima = useMemo(() => proximaAutomacao(automacoes, agora), [automacoes, agora]);
  const ultimaPorAutomacao = useMemo(() => {
    const mapa = new Map<string, Execucao>();
    for (const automacao of automacoes) {
      const ultima = execucoesDaAutomacao(execucoes, automacao.id)[0];
      if (ultima) mapa.set(automacao.id, ultima);
    }
    return mapa;
  }, [automacoes, execucoes]);

  const alterar = (id: string, alteracoes: Partial<Omit<Automacao, 'id'>>) => setAutomacoes((lista) => atualizarAutomacao(lista, id, alteracoes));

  const criar = (modelo: ModeloDeAutomacao | null) => {
    const id = gerarId(automacoes.map((a) => a.id), 'auto');
    const nova = modelo ? criarAutomacaoDoModelo(modelo, id) : criarAutomacaoEmBranco(id);
    setAutomacoes((lista) => [...lista, nova]);
    setSelecionadaId(id);
    setAba('fluxo');
    setAviso(`Automação "${nova.nome}" criada, desligada. Ajuste o fluxo e ligue quando estiver pronta.`);
  };

  const excluir = (id: string) => {
    const restantes = removerAutomacao(automacoes, id);
    setAutomacoes(restantes);
    setSelecionadaId(restantes[0]?.id ?? null);
    setAviso('Automação excluída.');
  };

  const alternarAtiva = (automacao: Automacao) => {
    alterar(automacao.id, { ativa: !automacao.ativa });
    setAviso(`${automacao.nome}: ${automacao.ativa ? 'desligada' : 'ligada'}.`);
  };

  const executarAgora = (automacao: Automacao) => {
    const nova = criarExecucaoManual(automacao, execucoes, new Date());
    setExecucoes((lista) => [...lista, nova]);
    setAba('execucoes');
    setAviso(nova.estado === 'aguardando' ? 'Execução manual criada; ela espera a sua aprovação.' : 'Execução manual concluída.');
  };

  return (
    <section className="tela-automacoes" aria-label="Automações">
      <header className="tela-automacoes__cabecalho">
        <div className="tela-automacoes__titulos">
          <h1 className="tela-automacoes__titulo">Automações</h1>
          <p className="tela-automacoes__subtitulo">
            Fluxos que o Kaiser e as personas executam sozinhos. {ligadas} de {automacoes.length} ligadas
            {proxima && (
              <>
                {' '}
                · próxima: {proxima.automacao.nome}, {formatarDataEHora(proxima.quando)}
              </>
            )}
            .
          </p>
        </div>
        <div className="tela-automacoes__acoes">
          <MenuDeModelos aoEscolher={criar} />
          <span className="painel-modulo__exemplo">Prévia · dados de exemplo</span>
        </div>
      </header>

      <p className="so-leitor" role="status" aria-live="polite">
        {aviso}
      </p>

      <div className="tela-automacoes__corpo">
        <nav className="lista-automacoes" aria-label="Lista de automações">
          {automacoes.length === 0 ? (
            <p className="lista-automacoes__vazio">Nenhuma automação.</p>
          ) : (
            <ul className="lista-automacoes__itens">
              {automacoes.map((automacao) => (
                <ItemDaLista
                  key={automacao.id}
                  automacao={automacao}
                  agora={agora}
                  ultimaExecucao={ultimaPorAutomacao.get(automacao.id)}
                  selecionada={automacao.id === selecionadaId}
                  aoSelecionar={() => setSelecionadaId(automacao.id)}
                  aoAlternar={() => alternarAtiva(automacao)}
                />
              ))}
            </ul>
          )}
        </nav>

        <div className="tela-automacoes__detalhe">
          {selecionada ? (
            <EditorDaAutomacao
              automacao={selecionada}
              agora={agora}
              execucoes={execucoesDaAutomacao(execucoes, selecionada.id)}
              aba={aba}
              aoMudarAba={setAba}
              aoAlterar={(alteracoes) => alterar(selecionada.id, alteracoes)}
              aoAlternarAtiva={() => alternarAtiva(selecionada)}
              aoExecutar={() => executarAgora(selecionada)}
              aoExcluir={() => excluir(selecionada.id)}
              aoAprovar={(id) => {
                setExecucoes((lista) => aprovarExecucao(lista, id));
                setAviso('Execução aprovada e publicada.');
              }}
              aoAbrirSessao={(execucao) => setAviso(`No Mimic de verdade, abriria a ${execucao.sessao}. Aqui é só um exemplo.`)}
            />
          ) : (
            <ListaVazia aoEscolher={criar} />
          )}
        </div>
      </div>
    </section>
  );
}
