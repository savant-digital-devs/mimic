import {
  INTERVALOS,
  NIVEIS,
  ROTULO_DO_ALARME,
  contarPorNivel,
  eventosNoIntervalo,
  formatarHorario,
  formatarIdade,
  formatarRetencao,
  formatarTamanho,
  type Alarme,
  type ExecucaoDoInsights,
  type GrupoDeLogs,
  type IdDoIntervalo,
} from './cloudwatch-dados';

export function ListaDeGrupos({ grupos, selecionado, intervalo, aoEscolher }: { grupos: readonly GrupoDeLogs[]; selecionado: string; intervalo: IdDoIntervalo; aoEscolher: (nome: string) => void }) {
  return (
    <ul className="cw-grupos" aria-label="Grupos de logs">
      {grupos.map((grupo) => {
        const erros = contarPorNivel(eventosNoIntervalo(grupo.nome, intervalo)).ERROR;
        return (
          <li key={grupo.nome}>
            <button type="button" className="cw-grupo" aria-pressed={grupo.nome === selecionado} onClick={() => aoEscolher(grupo.nome)}>
              <span className="cw-grupo__nome">{grupo.nome}</span>
              <span className="cw-grupo__meta">
                {formatarRetencao(grupo.retencaoDias)} · {formatarTamanho(grupo.armazenadoMb)}
              </span>
              {erros > 0 && (
                <span className="cw-grupo__erros" data-nivel="ERROR">
                  {erros} {erros === 1 ? 'erro' : 'erros'}
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function SeletorDeIntervalo({ valor, aoMudar, nome }: { valor: IdDoIntervalo; aoMudar: (id: IdDoIntervalo) => void; nome: string }) {
  return (
    <fieldset className="cw-intervalo">
      <legend className="cw-intervalo__legenda">Intervalo de tempo</legend>
      {INTERVALOS.map((intervalo) => (
        <label key={intervalo.id} className="cw-intervalo__opcao">
          <input type="radio" name={nome} value={intervalo.id} checked={valor === intervalo.id} onChange={() => aoMudar(intervalo.id)} />
          <span>{intervalo.rotulo}</span>
        </label>
      ))}
    </fieldset>
  );
}

export function TabelaDeResultados({ execucao, agora }: { execucao: ExecucaoDoInsights; agora: number }) {
  if (execucao.fase === 'ocioso') {
    return <p className="cw-estado">Execute a consulta para ver os eventos do grupo escolhido.</p>;
  }
  if (execucao.fase === 'carregando') {
    return (
      <p className="cw-estado" role="status">
        <span className="cw-carregando" aria-hidden="true" />
        Consultando o CloudWatch…
      </p>
    );
  }
  const { resultado } = execucao;
  if (resultado.tipo === 'erro') {
    return (
      <p className="cw-estado cw-estado--erro" role="alert">
        {resultado.mensagem}
      </p>
    );
  }
  if (resultado.tipo === 'estatisticas') {
    if (resultado.linhas.length === 0) return <p className="cw-estado">Nenhum evento para agrupar neste intervalo.</p>;
    return (
      <div className="cw-tabela" role="region" aria-label="Estatísticas do resultado" tabIndex={0}>
        <table>
          <thead>
            <tr>
              {resultado.colunas.map((coluna) => (
                <th key={coluna} scope="col">
                  {coluna}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {resultado.linhas.map((linha, i) => (
              <tr key={i}>
                {resultado.colunas.map((coluna) => (
                  <td key={coluna} data-numerico={typeof linha[coluna] === 'number'}>
                    {linha[coluna]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  if (resultado.eventos.length === 0) {
    return <p className="cw-estado">Nenhum evento encontrado neste grupo e intervalo. Tente ampliar o intervalo ou afrouxar o filtro.</p>;
  }
  return (
    <div className="cw-tabela" role="region" aria-label="Eventos de log" tabIndex={0}>
      <table>
        <thead>
          <tr>
            <th scope="col">Horário</th>
            <th scope="col">Nível</th>
            <th scope="col">Fluxo</th>
            <th scope="col">Mensagem</th>
          </tr>
        </thead>
        <tbody>
          {resultado.eventos.map((evento) => (
            <tr key={evento.id} data-nivel={evento.nivel}>
              <td className="cw-tabela__horario">{formatarHorario(agora, evento.minutosAtras)}</td>
              <td>
                <span className="cw-nivel" data-nivel={evento.nivel}>
                  {evento.nivel}
                </span>
              </td>
              <td className="cw-tabela__fluxo">{evento.fluxo}</td>
              <td className="cw-tabela__mensagem">{evento.mensagem}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ResumoDosNiveis({ execucao }: { execucao: ExecucaoDoInsights }) {
  if (execucao.fase !== 'pronto' || execucao.resultado.tipo !== 'eventos') return <p className="cw-resumo" role="status" />;
  const { eventos, varridos } = execucao.resultado;
  const contagem = contarPorNivel(eventos);
  return (
    <p className="cw-resumo" role="status">
      <span>
        {eventos.length} {eventos.length === 1 ? 'evento' : 'eventos'} de {varridos} varridos
      </span>
      {NIVEIS.map((nivel) => (
        <span key={nivel} className="cw-nivel" data-nivel={nivel}>
          {nivel} {contagem[nivel]}
        </span>
      ))}
    </p>
  );
}

export function PainelDeAlarmes({ ativos, outros, aoVerLogs }: { ativos: readonly Alarme[]; outros: readonly Alarme[]; aoVerLogs: (grupo: string) => void }) {
  return (
    <section className="cw-alarmes" aria-labelledby="cw-alarmes-titulo">
      <h2 id="cw-alarmes-titulo" className="cw-alarmes__titulo">
        Alarmes ativos <span className="cw-alarmes__contagem">{ativos.length}</span>
      </h2>
      {ativos.length === 0 ? (
        <p className="cw-estado">Nenhum alarme em estado de alarme agora.</p>
      ) : (
        <ul className="cw-alarmes__lista">
          {ativos.map((alarme) => (
            <li key={alarme.id} className="cw-alarme" data-estado={alarme.estado}>
              <div className="cw-alarme__topo">
                <span className="cw-alarme__nome">{alarme.nome}</span>
                <span className="cw-alarme__estado">{ROTULO_DO_ALARME[alarme.estado]}</span>
              </div>
              <p className="cw-alarme__metrica">{alarme.metrica}</p>
              <p className="cw-alarme__valores">
                <span>
                  Valor <strong>{alarme.valorAtual}</strong>
                </span>
                <span>Limite {alarme.limite}</span>
                <span>{formatarIdade(alarme.desdeMinutos)}</span>
              </p>
              {alarme.grupo && (
                <button type="button" className="botao cw-alarme__acao" onClick={() => aoVerLogs(alarme.grupo ?? '')}>
                  Ver logs do grupo
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {outros.length > 0 && (
        <details className="cw-alarmes__outros">
          <summary>Outros alarmes ({outros.length})</summary>
          <ul className="cw-alarmes__lista">
            {outros.map((alarme) => (
              <li key={alarme.id} className="cw-alarme cw-alarme--calmo" data-estado={alarme.estado}>
                <div className="cw-alarme__topo">
                  <span className="cw-alarme__nome">{alarme.nome}</span>
                  <span className="cw-alarme__estado">{ROTULO_DO_ALARME[alarme.estado]}</span>
                </div>
                <p className="cw-alarme__metrica">
                  {alarme.metrica} · {alarme.valorAtual}
                </p>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
