import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { CoroaDoKaiser } from '../kaiser/CoroaDoKaiser';
import { AbasDoModulo, idDaAba } from './AbasDoModulo';
import {
  AVISO_DO_AMBIENTE,
  ENV_DE_EXEMPLO,
  contarLinhas,
  criarConexao,
  descricaoDoTipo,
  ehComandoDeEscrita,
  executarConsulta,
  formularioVazio,
  lerDatabaseUrl,
  novaAba,
  sugerirConsulta,
  todasAsTabelas,
  type AbaDeConsulta,
  type Conexao,
  type EntradaDoHistorico,
  type FormularioDeConexao,
  type TipoDeBanco,
} from './banco-dados';
import { useEstaOnline } from './conectividade';
import { ArvoreDoBanco, FormularioDaConexao, GaleriaDeTipos, GradeDeResultados, HistoricoDeConsultas } from './PecasDoBanco';
import './banco.css';

const ATRASO_DA_CONSULTA_MS = 350;
const LIMITE_DO_HISTORICO = 50;

function NovaConexao({ aoConectar, aoCancelar }: { aoConectar: (formulario: FormularioDeConexao) => void; aoCancelar?: () => void }) {
  const [rascunho, setRascunho] = useState<FormularioDeConexao>(() => formularioVazio('postgresql'));
  const [avisoDoEnv, setAvisoDoEnv] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null);

  const escolherTipo = (tipo: TipoDeBanco) => {
    setAvisoDoEnv(null);
    setRascunho(formularioVazio(tipo));
  };
  const lerEnv = () => {
    const lido = lerDatabaseUrl(ENV_DE_EXEMPLO);
    if (!lido) {
      setAvisoDoEnv({ tipo: 'erro', texto: 'Não encontrei uma DATABASE_URL válida no .env do projeto.' });
      return;
    }
    setRascunho({ ...formularioVazio(lido.tipo ?? 'postgresql'), ...lido });
    setAvisoDoEnv({ tipo: 'ok', texto: 'Preenchido a partir do .env do projeto (exemplo). Confira os dados e conecte; a senha fica mascarada.' });
  };

  return (
    <div className="banco-nova">
      <div className="banco-nova__intro">
        <h2 className="banco-nova__titulo">{aoCancelar ? 'Nova conexão' : 'Nenhuma conexão ainda'}</h2>
        <p className="banco-nova__texto">Escolha o tipo de banco, local ou externo, e preencha os dados. Nada é enviado: esta é uma prévia com dados de exemplo.</p>
        <GaleriaDeTipos escolhido={rascunho.tipo} aoEscolher={escolherTipo} />
      </div>
      <FormularioDaConexao
        key={rascunho.tipo}
        valor={rascunho}
        aoMudar={(parcial) => setRascunho((atual) => ({ ...atual, ...parcial }))}
        aoConectar={() => aoConectar(rascunho)}
        aoLerEnv={lerEnv}
        avisoDoEnv={avisoDoEnv}
      />
      {aoCancelar && (
        <button type="button" className="botao banco-nova__voltar" onClick={aoCancelar}>
          Voltar às consultas
        </button>
      )}
    </div>
  );
}

function horaAgora(): string {
  return new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function AreaDeConsultas({ conexao }: { conexao: Conexao }) {
  const primeiraTabela = todasAsTabelas(conexao.esquemas)[0];
  const sqlInicial = primeiraTabela ? `select * from ${primeiraTabela.esquema}.${primeiraTabela.tabela.nome} limit 20` : '';
  const [abas, setAbas] = useState<readonly AbaDeConsulta[]>(() => [novaAba(1, sqlInicial)]);
  const [abaAtiva, setAbaAtiva] = useState(1);
  const [historico, setHistorico] = useState<readonly EntradaDoHistorico[]>([]);
  const [painel, setPainel] = useState<'resultado' | 'historico'>('resultado');
  const [pendente, setPendente] = useState<{ abaId: number; sql: string } | null>(null);
  const [kaiserAberto, setKaiserAberto] = useState(false);
  const [pedido, setPedido] = useState('');
  const [nota, setNota] = useState<string | null>(null);
  const proximaAba = useRef(2);
  const proximoDoHistorico = useRef(1);
  const temporizadores = useRef(new Set<number>());
  const editor = useRef<HTMLTextAreaElement>(null);
  const cancelar = useRef<HTMLButtonElement>(null);
  const online = useEstaOnline();
  const idDoPainelDeConsulta = useId();
  const idDoPainelInferior = useId();
  const idDoPedido = useId();
  const idDoTitulo = useId();
  const idDaDescricao = useId();

  const ativa = abas.find((a) => a.id === abaAtiva) ?? abas[0];
  const semRede = !online && conexao.ambiente !== 'local';
  const carregando = ativa?.execucao.fase === 'carregando';

  useEffect(() => {
    const ativos = temporizadores.current;
    return () => ativos.forEach((t) => window.clearTimeout(t));
  }, []);
  useEffect(() => {
    if (pendente) cancelar.current?.focus();
  }, [pendente]);

  const atualizarAba = (id: number, parcial: Partial<AbaDeConsulta>) => setAbas((atuais) => atuais.map((a) => (a.id === id ? { ...a, ...parcial } : a)));

  const iniciar = (abaId: number, sql: string) => {
    atualizarAba(abaId, { execucao: { fase: 'carregando' } });
    setPainel('resultado');
    const temporizador = window.setTimeout(() => {
      temporizadores.current.delete(temporizador);
      const resultado = executarConsulta(sql, conexao);
      atualizarAba(abaId, { execucao: { fase: 'pronto', resultado } });
      const entrada: EntradaDoHistorico = {
        id: proximoDoHistorico.current++,
        sql,
        hora: horaAgora(),
        tempoMs: resultado.tipo === 'erro' ? 0 : resultado.tempoMs,
        linhas: contarLinhas(resultado),
        ok: resultado.tipo !== 'erro',
      };
      setHistorico((atuais) => [entrada, ...atuais].slice(0, LIMITE_DO_HISTORICO));
    }, ATRASO_DA_CONSULTA_MS);
    temporizadores.current.add(temporizador);
  };

  const executar = () => {
    if (!ativa || carregando || semRede) return;
    if (ehComandoDeEscrita(ativa.sql) && conexao.ambiente !== 'producao') {
      setPendente({ abaId: ativa.id, sql: ativa.sql });
      return;
    }
    iniciar(ativa.id, ativa.sql);
  };

  const confirmarEscrita = () => {
    if (!pendente) return;
    iniciar(pendente.abaId, pendente.sql);
    setPendente(null);
    editor.current?.focus();
  };
  const cancelarEscrita = () => {
    setPendente(null);
    editor.current?.focus();
  };

  const escreverNoEditor = (sql: string) => {
    if (!ativa) return;
    atualizarAba(ativa.id, { sql });
    setPainel('resultado');
    editor.current?.focus();
  };

  const aoTeclarNoEditor = (evento: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((evento.ctrlKey || evento.metaKey) && evento.key === 'Enter') {
      evento.preventDefault();
      executar();
    }
  };

  const adicionarAba = () => {
    const id = proximaAba.current++;
    setAbas((atuais) => [...atuais, novaAba(id)]);
    setAbaAtiva(id);
  };
  const fecharAba = (idTexto: string) => {
    const id = Number(idTexto);
    const restantes = abas.filter((a) => a.id !== id);
    if (restantes.length === 0) return;
    setAbas(restantes);
    if (id === abaAtiva) setAbaAtiva(restantes[Math.max(0, abas.findIndex((a) => a.id === id) - 1)]?.id ?? restantes[0]!.id);
  };

  const pedirAoKaiser = () => {
    const sugestao = sugerirConsulta(pedido, conexao.esquemas);
    if (!sugestao.sql) {
      setNota('Esta conexão não tem tabelas para consultar.');
      return;
    }
    escreverNoEditor(sugestao.sql);
    setNota(
      sugestao.reconhecida
        ? `O Kaiser escreveu a consulta sobre ${sugestao.tabela} (exemplo). Revise antes de executar.`
        : `O Kaiser não achou uma tabela no pedido e sugeriu ${sugestao.tabela} (exemplo). Ajuste e execute.`,
    );
  };

  const execucaoAtiva = ativa?.execucao;
  const resultadoPronto = execucaoAtiva?.fase === 'pronto' ? execucaoAtiva.resultado : null;
  const resumo =
    resultadoPronto?.tipo === 'linhas'
      ? `${resultadoPronto.linhas.length} ${resultadoPronto.linhas.length === 1 ? 'linha' : 'linhas'} · ${resultadoPronto.tempoMs} ms`
      : resultadoPronto?.tipo === 'afetadas'
        ? `${resultadoPronto.afetadas} afetadas · ${resultadoPronto.tempoMs} ms`
        : '';

  return (
    <div className="banco-area">
      <aside className="banco-lateral" aria-label="Estrutura do banco">
        <ArvoreDoBanco conexao={conexao} aoConsultar={(referencia) => escreverNoEditor(`select * from ${referencia} limit 50`)} />
      </aside>
      <div className="banco-centro">
        <div className="banco-ambiente" data-ambiente={conexao.ambiente} role="status">
          <span className="banco-ambiente__ponto" aria-hidden="true" />
          <span className="banco-ambiente__texto">{AVISO_DO_AMBIENTE[conexao.ambiente]}</span>
          <span className="banco-ambiente__detalhe">
            {descricaoDoTipo(conexao.tipo).rotulo} · {conexao.host}
            {conexao.porta ? `:${conexao.porta}` : ''}
            {conexao.banco && conexao.tipo !== 'sqlite' ? ` · ${conexao.banco}` : ''}
            {conexao.ssl ? ' · SSL' : ''}
          </span>
        </div>
        {semRede && (
          <p className="banco-offline" role="status">
            Sem conexão com a internet. Esta conexão é externa, então não dá para executar consultas agora. O texto das abas fica guardado.
          </p>
        )}

        <AbasDoModulo
          rotulo="Consultas abertas"
          itens={abas.map((a) => ({ id: String(a.id), rotulo: a.titulo }))}
          ativo={String(ativa?.id ?? '')}
          idDoPainel={idDoPainelDeConsulta}
          aoEscolher={(id) => setAbaAtiva(Number(id))}
          aoFechar={fecharAba}
          aoAdicionar={adicionarAba}
          rotuloDoAdicionar="Nova consulta"
        />
        <div className="banco-consulta" role="tabpanel" id={idDoPainelDeConsulta} aria-labelledby={ativa ? idDaAba(idDoPainelDeConsulta, String(ativa.id)) : undefined}>
          <textarea
            ref={editor}
            className="banco-editor"
            aria-label="Editor de SQL"
            aria-keyshortcuts="Control+Enter"
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            placeholder="select * from public.clientes limit 20"
            value={ativa?.sql ?? ''}
            onChange={(e) => ativa && atualizarAba(ativa.id, { sql: e.target.value })}
            onKeyDown={aoTeclarNoEditor}
          />
          <div className="banco-barra">
            <button type="button" className="botao botao--primario" aria-disabled={carregando || semRede} onClick={executar}>
              {carregando ? 'Executando…' : 'Executar'}
            </button>
            <kbd className="banco-atalho">Ctrl+Enter</kbd>
            <button type="button" className="botao banco-barra__kaiser" aria-expanded={kaiserAberto} onClick={() => setKaiserAberto((aberto) => !aberto)}>
              <CoroaDoKaiser tamanho={14} />
              Pedir ao Kaiser para escrever a consulta
            </button>
            <span className="banco-barra__dica">A prévia entende select colunas from tabela [order by coluna] [limit n].</span>
          </div>
          {kaiserAberto && (
            <form
              className="banco-kaiser"
              onSubmit={(e) => {
                e.preventDefault();
                if (pedido.trim()) pedirAoKaiser();
              }}
            >
              <label className="banco-kaiser__campo" htmlFor={idDoPedido}>
                O que você quer saber?
              </label>
              <input id={idDoPedido} className="banco-entrada" value={pedido} onChange={(e) => setPedido(e.target.value)} placeholder="Ex.: quantos clientes temos?" autoComplete="off" />
              <button type="submit" className="botao" aria-disabled={!pedido.trim()}>
                Gerar consulta
              </button>
            </form>
          )}
          <p className="banco-nota" role="status">
            {nota}
          </p>
        </div>

        {pendente && (
          <div
            className="banco-confirmacao"
            role="alertdialog"
            aria-labelledby={idDoTitulo}
            aria-describedby={idDaDescricao}
            onKeyDown={(e) => {
              if (e.key === 'Escape') cancelarEscrita();
            }}
          >
            <div className="banco-confirmacao__textos">
              <strong id={idDoTitulo}>Este comando altera dados em {conexao.nome}.</strong>
              <code id={idDaDescricao} className="banco-confirmacao__sql">
                {pendente.sql.trim()}
              </code>
            </div>
            <button type="button" className="botao" ref={cancelar} onClick={cancelarEscrita}>
              Cancelar
            </button>
            <button type="button" className="botao botao--primario banco-confirmacao__executar" onClick={confirmarEscrita}>
              Executar mesmo assim
            </button>
          </div>
        )}

        <AbasDoModulo
          rotulo="Painel inferior"
          itens={[
            { id: 'resultado', rotulo: 'Resultado' },
            { id: 'historico', rotulo: 'Histórico', contagem: historico.length },
          ]}
          ativo={painel}
          idDoPainel={idDoPainelInferior}
          aoEscolher={(id) => setPainel(id === 'historico' ? 'historico' : 'resultado')}
        />
        <div className="banco-inferior" role="tabpanel" id={idDoPainelInferior} aria-labelledby={idDaAba(idDoPainelInferior, painel)}>
          {painel === 'resultado' ? <GradeDeResultados execucao={execucaoAtiva ?? { fase: 'ocioso' }} /> : <HistoricoDeConsultas entradas={historico} aoReabrir={escreverNoEditor} />}
        </div>
        <p className="banco-rodape" role="status">
          {resumo}
        </p>
      </div>
    </div>
  );
}

export function TelaDoBanco() {
  const [conexoes, setConexoes] = useState<readonly Conexao[]>([]);
  const [ativaId, setAtivaId] = useState<string | null>(null);
  const [adicionando, setAdicionando] = useState(false);
  const proximoId = useRef(1);
  const idDaConexao = useId();
  const ativa = conexoes.find((c) => c.id === ativaId) ?? conexoes[0];

  const conectar = (formulario: FormularioDeConexao) => {
    const nova = criarConexao(formulario, `conexao-${proximoId.current++}`);
    setConexoes((atuais) => [...atuais, nova]);
    setAtivaId(nova.id);
    setAdicionando(false);
  };
  const desconectar = () => {
    if (!ativa) return;
    const restantes = conexoes.filter((c) => c.id !== ativa.id);
    setConexoes(restantes);
    setAtivaId(restantes[0]?.id ?? null);
  };

  return (
    <section className="tela-banco" aria-label="Banco de dados">
      <header className="tela-banco__cabecalho">
        <div className="tela-banco__titulos">
          <h1 className="tela-banco__titulo">Banco de dados</h1>
          <p className="tela-banco__subtitulo">Conecte a um banco local ou externo e rode consultas sem sair da IDE.</p>
        </div>
        {ativa && !adicionando && (
          <div className="tela-banco__conexao">
            <label htmlFor={idDaConexao} className="tela-banco__rotulo">
              Conexão
            </label>
            <select id={idDaConexao} className="banco-entrada" value={ativa.id} onChange={(e) => setAtivaId(e.target.value)}>
              {conexoes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>
            <button type="button" className="botao" onClick={() => setAdicionando(true)}>
              Nova conexão
            </button>
            <button type="button" className="botao" onClick={desconectar}>
              Desconectar
            </button>
          </div>
        )}
        <span className="painel-modulo__exemplo">Prévia · dados de exemplo</span>
      </header>
      {ativa && !adicionando ? <AreaDeConsultas key={ativa.id} conexao={ativa} /> : <NovaConexao aoConectar={conectar} aoCancelar={ativa ? () => setAdicionando(false) : undefined} />}
    </section>
  );
}
