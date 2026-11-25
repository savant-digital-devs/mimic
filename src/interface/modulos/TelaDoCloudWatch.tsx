import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { CoroaDoKaiser } from '../kaiser/CoroaDoKaiser';
import {
  ALARMES_DE_EXEMPLO,
  CONSULTA_PADRAO,
  GRUPOS_DE_LOGS,
  alarmesAtivos,
  eventosNoIntervalo,
  executarInsights,
  intervaloPorId,
  montarPedidoDeInvestigacao,
  type ExecucaoDoInsights,
  type IdDoIntervalo,
} from './cloudwatch-dados';
import { useEstaOnline } from './conectividade';
import { ListaDeGrupos, PainelDeAlarmes, ResumoDosNiveis, SeletorDeIntervalo, TabelaDeResultados } from './PecasDoCloudWatch';
import './cloudwatch.css';

const ATRASO_DA_CONSULTA_MS = 400;
const INTERVALO_INICIAL: IdDoIntervalo = '1h';
const GRUPO_INICIAL = GRUPOS_DE_LOGS[0]?.nome ?? '';

function consultar(consulta: string, grupo: string, intervalo: IdDoIntervalo): ExecucaoDoInsights {
  return { fase: 'pronto', resultado: executarInsights(consulta, eventosNoIntervalo(grupo, intervalo)) };
}

export function TelaDoCloudWatch() {
  const [grupo, setGrupo] = useState(GRUPO_INICIAL);
  const [intervalo, setIntervalo] = useState<IdDoIntervalo>(INTERVALO_INICIAL);
  const [consulta, setConsulta] = useState(CONSULTA_PADRAO);
  const [execucao, setExecucao] = useState<ExecucaoDoInsights>(() => consultar(CONSULTA_PADRAO, GRUPO_INICIAL, INTERVALO_INICIAL));
  const [pedidoAoKaiser, setPedidoAoKaiser] = useState<string | null>(null);
  const [agora] = useState(() => Date.now());
  const temporizador = useRef<number | undefined>(undefined);
  const online = useEstaOnline();
  const idDaConsulta = useId();
  const nomeDoIntervalo = useId();

  useEffect(() => () => window.clearTimeout(temporizador.current), []);

  const ativos = alarmesAtivos(ALARMES_DE_EXEMPLO);
  const outros = ALARMES_DE_EXEMPLO.filter((a) => a.estado !== 'ALARM');
  const carregando = execucao.fase === 'carregando';

  const executar = (texto: string, grupoAlvo: string, intervaloAlvo: IdDoIntervalo) => {
    if (!online) return;
    window.clearTimeout(temporizador.current);
    setExecucao({ fase: 'carregando' });
    temporizador.current = window.setTimeout(() => setExecucao(consultar(texto, grupoAlvo, intervaloAlvo)), ATRASO_DA_CONSULTA_MS);
  };

  const escolherGrupo = (nome: string) => {
    setGrupo(nome);
    setPedidoAoKaiser(null);
    executar(consulta, nome, intervalo);
  };
  const escolherIntervalo = (id: IdDoIntervalo) => {
    setIntervalo(id);
    executar(consulta, grupo, id);
  };
  const aoTeclar = (evento: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((evento.ctrlKey || evento.metaKey) && evento.key === 'Enter') {
      evento.preventDefault();
      if (!carregando) executar(consulta, grupo, intervalo);
    }
  };
  const investigar = () => {
    setPedidoAoKaiser(montarPedidoDeInvestigacao(grupo, intervaloPorId(intervalo), eventosNoIntervalo(grupo, intervalo), ALARMES_DE_EXEMPLO));
  };

  return (
    <section className="tela-cloudwatch" aria-label="CloudWatch">
      <header className="tela-cloudwatch__cabecalho">
        <div className="tela-cloudwatch__titulos">
          <h1 className="tela-cloudwatch__titulo">CloudWatch</h1>
          <p className="tela-cloudwatch__subtitulo">
            Logs e alarmes da AWS num lugar só. {ativos.length} {ativos.length === 1 ? 'alarme ativo' : 'alarmes ativos'}.
          </p>
        </div>
        <span className="painel-modulo__exemplo">Prévia · dados de exemplo</span>
      </header>
      {!online && (
        <p className="cw-offline" role="status">
          Sem conexão com a internet. Os logs abaixo são os últimos carregados e não é possível consultar o CloudWatch agora.
        </p>
      )}

      <div className="cw-corpo">
        <aside className="cw-lateral" aria-label="Grupos de logs">
          <h2 className="cw-secao">Grupos de logs</h2>
          <ListaDeGrupos grupos={GRUPOS_DE_LOGS} selecionado={grupo} intervalo={intervalo} aoEscolher={escolherGrupo} />
        </aside>

        <div className="cw-principal" role="region" aria-label="Consulta e resultados">
          <div className="cw-consulta">
            <label className="cw-secao" htmlFor={idDaConsulta}>
              Consulta Logs Insights em <span className="cw-consulta__grupo">{grupo}</span>
            </label>
            <textarea
              id={idDaConsulta}
              className="cw-editor"
              aria-keyshortcuts="Control+Enter"
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              value={consulta}
              onChange={(e) => setConsulta(e.target.value)}
              onKeyDown={aoTeclar}
            />
            <div className="cw-barra">
              <SeletorDeIntervalo valor={intervalo} aoMudar={escolherIntervalo} nome={nomeDoIntervalo} />
              <button type="button" className="botao botao--primario" aria-disabled={carregando || !online} onClick={() => !carregando && executar(consulta, grupo, intervalo)}>
                {carregando ? 'Consultando…' : 'Executar consulta'}
              </button>
              <button type="button" className="botao cw-barra__kaiser" onClick={investigar}>
                <CoroaDoKaiser tamanho={14} />
                Pedir ao Kaiser para investigar
              </button>
              <span className="cw-barra__dica">Entende fields, filter, sort, limit e stats count(*) by nivel.</span>
            </div>
          </div>

          {pedidoAoKaiser !== null && (
            <div className="cw-kaiser" role="status">
              <div className="cw-kaiser__textos">
                <strong>Pedido enviado ao Kaiser (exemplo)</strong>
                <p className="cw-kaiser__pedido">{pedidoAoKaiser}</p>
              </div>
              <button type="button" className="botao" onClick={() => setPedidoAoKaiser(null)}>
                Dispensar
              </button>
            </div>
          )}

          <ResumoDosNiveis execucao={execucao} />
          <TabelaDeResultados execucao={execucao} agora={agora} />
        </div>

        <aside className="cw-direita" aria-label="Alarmes">
          <PainelDeAlarmes ativos={ativos} outros={outros} aoVerLogs={escolherGrupo} />
        </aside>
      </div>
    </section>
  );
}
