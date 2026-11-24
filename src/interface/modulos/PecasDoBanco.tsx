import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import {
  AMBIENTES,
  TIPOS_DE_BANCO,
  descricaoDoTipo,
  formatarValor,
  resumirSql,
  rotuloDaTabela,
  validarFormulario,
  type Conexao,
  type EntradaDoHistorico,
  type ErrosDoFormulario,
  type Execucao,
  type FormularioDeConexao,
  type TipoDeBanco,
  type Valor,
} from './banco-dados';

export function GaleriaDeTipos({ escolhido, aoEscolher }: { escolhido: TipoDeBanco; aoEscolher: (tipo: TipoDeBanco) => void }) {
  return (
    <ul className="banco-tipos" aria-label="Tipo de banco">
      {TIPOS_DE_BANCO.map((tipo) => (
        <li key={tipo.id}>
          <button type="button" className="banco-tipo" aria-pressed={tipo.id === escolhido} onClick={() => aoEscolher(tipo.id)}>
            <span className="banco-sigla" data-matiz={tipo.matiz} aria-hidden="true">
              {tipo.sigla}
            </span>
            <span className="banco-tipo__textos">
              <span className="banco-tipo__nome">Nova conexão · {tipo.rotulo}</span>
              <span className="banco-tipo__descricao">{tipo.descricao}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

interface PropriedadesDoCampo {
  rotulo: string;
  valor: string;
  aoMudar: (valor: string) => void;
  erro?: string;
  tipo?: 'text' | 'password';
  placeholder?: string;
  autoComplete?: string;
  inputMode?: 'numeric';
  opcional?: boolean;
}

function Campo({ rotulo, valor, aoMudar, erro, tipo = 'text', placeholder, autoComplete = 'off', inputMode, opcional }: PropriedadesDoCampo) {
  const idDoErro = useId();
  return (
    <label className="banco-campo">
      <span className="banco-campo__rotulo">
        {rotulo}
        {opcional && <span className="banco-campo__opcional"> (opcional)</span>}
      </span>
      <input
        className="banco-entrada"
        type={tipo}
        value={valor}
        placeholder={placeholder}
        autoComplete={autoComplete}
        inputMode={inputMode}
        spellCheck={false}
        aria-invalid={erro ? true : undefined}
        aria-describedby={erro ? idDoErro : undefined}
        onChange={(e) => aoMudar(e.target.value)}
      />
      {erro && (
        <span id={idDoErro} className="banco-campo__erro" role="alert">
          {erro}
        </span>
      )}
    </label>
  );
}

interface PropriedadesDoFormulario {
  valor: FormularioDeConexao;
  aoMudar: (parcial: Partial<FormularioDeConexao>) => void;
  aoConectar: () => void;
  aoLerEnv: () => void;
  avisoDoEnv: { tipo: 'ok' | 'erro'; texto: string } | null;
}

export function FormularioDaConexao({ valor, aoMudar, aoConectar, aoLerEnv, avisoDoEnv }: PropriedadesDoFormulario) {
  const [erros, setErros] = useState<ErrosDoFormulario>({});
  const [teste, setTeste] = useState<'ocioso' | 'testando' | 'ok'>('ocioso');
  const temporizador = useRef<number | undefined>(undefined);
  const idDoAmbiente = useId();
  const tipo = descricaoDoTipo(valor.tipo);
  const arquivo = valor.tipo === 'sqlite';

  useEffect(() => () => window.clearTimeout(temporizador.current), []);

  const mudar = (parcial: Partial<FormularioDeConexao>) => {
    window.clearTimeout(temporizador.current);
    setTeste('ocioso');
    aoMudar(parcial);
  };
  const validar = (): boolean => {
    const encontrados = validarFormulario(valor);
    setErros(encontrados);
    return Object.keys(encontrados).length === 0;
  };
  const testar = () => {
    if (!validar()) return;
    setTeste('testando');
    temporizador.current = window.setTimeout(() => setTeste('ok'), 700);
  };

  return (
    <form
      className="banco-formulario"
      aria-label={`Nova conexão ${tipo.rotulo}`}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (validar()) aoConectar();
      }}
    >
      <div className="banco-formulario__topo">
        <h2 className="banco-formulario__titulo">{tipo.rotulo}</h2>
        <button type="button" className="botao" onClick={aoLerEnv}>
          Ler do .env do projeto (DATABASE_URL)
        </button>
      </div>
      {avisoDoEnv && (
        <p className="banco-formulario__aviso" data-tipo={avisoDoEnv.tipo} role={avisoDoEnv.tipo === 'erro' ? 'alert' : 'status'}>
          {avisoDoEnv.texto}
        </p>
      )}
      <div className="banco-formulario__grade">
        <Campo rotulo="Nome da conexão" opcional valor={valor.nome} aoMudar={(nome) => mudar({ nome })} placeholder="Ex.: Loja (homologação)" />
        <label className="banco-campo">
          <span className="banco-campo__rotulo">Ambiente</span>
          <select
            className="banco-entrada"
            value={valor.ambiente}
            aria-describedby={valor.ambiente === 'producao' ? idDoAmbiente : undefined}
            onChange={(e) => mudar({ ambiente: AMBIENTES.find((a) => a.id === e.target.value)?.id ?? 'local' })}
          >
            {AMBIENTES.map((a) => (
              <option key={a.id} value={a.id}>
                {a.rotulo}
              </option>
            ))}
          </select>
        </label>
        <Campo rotulo={arquivo ? 'Arquivo do banco' : 'Host'} valor={valor.host} aoMudar={(host) => mudar({ host })} erro={erros.host} placeholder={arquivo ? './dados/loja.db' : 'localhost'} />
        {!arquivo && <Campo rotulo="Porta" valor={valor.porta} aoMudar={(porta) => mudar({ porta })} erro={erros.porta} inputMode="numeric" />}
        {!arquivo && <Campo rotulo="Banco" valor={valor.banco} aoMudar={(banco) => mudar({ banco })} erro={erros.banco} placeholder="loja" />}
        {!arquivo && <Campo rotulo="Usuário" valor={valor.usuario} aoMudar={(usuario) => mudar({ usuario })} erro={erros.usuario} autoComplete="username" />}
        {!arquivo && <Campo rotulo="Senha" tipo="password" valor={valor.senha} aoMudar={(senha) => mudar({ senha })} autoComplete="new-password" />}
      </div>
      {valor.ambiente === 'producao' && (
        <p id={idDoAmbiente} className="banco-formulario__aviso" data-tipo="erro">
          Conexões de produção abrem em modo somente leitura.
        </p>
      )}
      {!arquivo && (
        <label className="banco-marcar">
          <input type="checkbox" checked={valor.ssl} onChange={(e) => mudar({ ssl: e.target.checked })} />
          <span>Usar SSL/TLS na conexão</span>
        </label>
      )}
      <div className="banco-formulario__rodape">
        <button type="button" className="botao" aria-disabled={teste === 'testando'} onClick={() => teste !== 'testando' && testar()}>
          {teste === 'testando' ? 'Testando…' : 'Testar conexão'}
        </button>
        <button type="submit" className="botao botao--primario">
          Conectar
        </button>
        <p className="banco-formulario__teste" role="status">
          {teste === 'ok' && `Conexão com ${valor.host.trim()} testada com sucesso: respondeu em 38 ms (simulado, nada foi enviado).`}
        </p>
      </div>
    </form>
  );
}

function Seta({ aberto }: { aberto: boolean }) {
  return (
    <svg className="banco-seta" data-aberto={aberto} width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" focusable="false">
      <path d="M3 1.5 7 5 3 8.5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Ramo({ nivel, rotulo, detalhe, aberto, aoAlternar, acao, children }: { nivel: number; rotulo: string; detalhe?: string; aberto: boolean; aoAlternar: () => void; acao?: ReactNode; children: ReactNode }) {
  return (
    <li className="arvore-banco__item">
      <div className="arvore-banco__linha" data-nivel={nivel}>
        <button type="button" className="arvore-banco__alternar" aria-expanded={aberto} onClick={aoAlternar}>
          <Seta aberto={aberto} />
          <span className="arvore-banco__nome">{rotulo}</span>
          {detalhe && <span className="arvore-banco__detalhe">{detalhe}</span>}
        </button>
        {acao}
      </div>
      {aberto && <ul className="arvore-banco__lista">{children}</ul>}
    </li>
  );
}

export function ArvoreDoBanco({ conexao, aoConsultar }: { conexao: Conexao; aoConsultar: (referencia: string) => void }) {
  const primeiro = conexao.esquemas[0]?.nome;
  const [abertos, setAbertos] = useState<ReadonlySet<string>>(() => new Set(['conexao', ...(primeiro ? [`e:${primeiro}`] : [])]));
  const alternar = (id: string) =>
    setAbertos((atuais) => {
      const proximos = new Set(atuais);
      if (!proximos.delete(id)) proximos.add(id);
      return proximos;
    });
  const rotuloDeTabela = rotuloDaTabela(conexao.tipo, false);

  return (
    <nav className="arvore-banco" aria-label={`Estrutura de ${conexao.nome}`}>
      <ul className="arvore-banco__lista arvore-banco__lista--raiz">
        <Ramo nivel={0} rotulo={conexao.nome} aberto={abertos.has('conexao')} aoAlternar={() => alternar('conexao')}>
          {conexao.esquemas.map((esquema) => (
            <Ramo key={esquema.nome} nivel={1} rotulo={esquema.nome} detalhe={String(esquema.tabelas.length)} aberto={abertos.has(`e:${esquema.nome}`)} aoAlternar={() => alternar(`e:${esquema.nome}`)}>
              {esquema.tabelas.map((tabela) => {
                const referencia = `${esquema.nome}.${tabela.nome}`;
                return (
                  <Ramo
                    key={referencia}
                    nivel={2}
                    rotulo={tabela.nome}
                    detalhe={String(tabela.linhas.length)}
                    aberto={abertos.has(`t:${referencia}`)}
                    aoAlternar={() => alternar(`t:${referencia}`)}
                    acao={
                      <button type="button" className="arvore-banco__consultar" aria-label={`Consultar ${rotuloDeTabela} ${referencia}`} onClick={() => aoConsultar(referencia)}>
                        ver
                      </button>
                    }
                  >
                    {tabela.colunas.map((coluna) => (
                      <li key={coluna.nome} className="arvore-banco__linha arvore-banco__linha--folha" data-nivel={3}>
                        <span className="arvore-banco__nome">{coluna.nome}</span>
                        {coluna.chave && <span className="arvore-banco__chave">PK</span>}
                        <span className="arvore-banco__tipo">{coluna.tipo}</span>
                      </li>
                    ))}
                  </Ramo>
                );
              })}
            </Ramo>
          ))}
        </Ramo>
      </ul>
    </nav>
  );
}

function tipoDaCelula(valor: Valor): 'nulo' | 'numero' | 'booleano' | 'texto' {
  if (valor === null) return 'nulo';
  if (typeof valor === 'number') return 'numero';
  if (typeof valor === 'boolean') return 'booleano';
  return 'texto';
}

export function GradeDeResultados({ execucao }: { execucao: Execucao }) {
  if (execucao.fase === 'ocioso') {
    return <p className="banco-estado">Execute uma consulta (Ctrl+Enter) para ver o resultado aqui.</p>;
  }
  if (execucao.fase === 'carregando') {
    return (
      <p className="banco-estado banco-estado--carregando" role="status">
        <span className="banco-carregando" aria-hidden="true" />
        Executando a consulta…
      </p>
    );
  }
  const { resultado } = execucao;
  if (resultado.tipo === 'erro') {
    return (
      <p className="banco-estado banco-estado--erro" role="alert">
        {resultado.mensagem}
      </p>
    );
  }
  if (resultado.tipo === 'afetadas') {
    return (
      <p className="banco-estado" role="status">
        Comando executado: {resultado.afetadas} {resultado.afetadas === 1 ? 'linha afetada' : 'linhas afetadas'} em {resultado.tempoMs} ms (simulado: os dados de exemplo não mudam).
      </p>
    );
  }
  if (resultado.linhas.length === 0) {
    return <p className="banco-estado">A consulta rodou, mas não retornou nenhuma linha.</p>;
  }
  return (
    <div className="banco-grade" role="region" aria-label="Linhas do resultado" tabIndex={0}>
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
              {resultado.colunas.map((coluna) => {
                const valor = linha[coluna] ?? null;
                return (
                  <td key={coluna} data-tipo={tipoDaCelula(valor)}>
                    {formatarValor(valor)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function HistoricoDeConsultas({ entradas, aoReabrir }: { entradas: readonly EntradaDoHistorico[]; aoReabrir: (sql: string) => void }) {
  if (entradas.length === 0) return <p className="banco-estado">Nenhuma consulta executada ainda nesta conexão.</p>;
  return (
    <ul className="banco-historico" aria-label="Consultas já executadas">
      {entradas.map((entrada) => (
        <li key={entrada.id}>
          <button type="button" className="banco-historico__item" data-ok={entrada.ok} onClick={() => aoReabrir(entrada.sql)}>
            <code className="banco-historico__sql">{resumirSql(entrada.sql)}</code>
            <span className="banco-historico__meta">
              {entrada.hora} · {entrada.ok ? `${entrada.linhas} ${entrada.linhas === 1 ? 'linha' : 'linhas'} · ${entrada.tempoMs} ms` : 'com erro'}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
