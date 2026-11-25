import { useMemo, useState, useSyncExternalStore } from 'react';
import { CATEGORIAS, filtroDeIntegracoes, INTEGRACOES, passaNoFiltro, type EstadoDaIntegracao, type Integracao, type TipoDeIntegracao } from './integracoes';
import { configurados, CONFIGURACAO_DA_INTEGRACAO } from './modulos';
import './integracoes.css';

// Protótipo de interface (D-253): a tela de integrações na área principal, com dados de exemplo. Os botões não conectam nada.

const ROTULO_DO_ESTADO: Record<EstadoDaIntegracao, string> = {
  conectada: 'Conectada',
  disponivel: 'Disponível',
  requer: 'Falta instalar',
  erro: 'Com problema',
};
const ACAO_DO_ESTADO: Record<EstadoDaIntegracao, string> = {
  conectada: 'Configurar',
  disponivel: 'Conectar',
  requer: 'Ver como instalar',
  erro: 'Reconectar',
};
const ROTULO_DO_TIPO: Record<TipoDeIntegracao, string> = { nativa: 'Nativa', mcp: 'MCP', kaiser: 'Kaiser' };

const ABAS: ReadonlyArray<{ id: 'todas' | TipoDeIntegracao; rotulo: string }> = [
  { id: 'todas', rotulo: 'Todas' },
  { id: 'nativa', rotulo: 'Nativas' },
  { id: 'mcp', rotulo: 'Servidores MCP' },
  { id: 'kaiser', rotulo: 'Kaiser' },
];

function Cartao({ item: original }: { item: Integracao }) {
  // Banco e CloudWatch: "Conectar" liga o módulo na barra lateral (protótipo, lembrado nesta máquina).
  const prontos = useSyncExternalStore(configurados.assinar, configurados.obter);
  const liga = CONFIGURACAO_DA_INTEGRACAO[original.id];
  const item: Integracao = liga ? { ...original, estado: prontos.has(liga) ? 'conectada' : 'disponivel' } : original;
  return (
    <article className="cartao-integracao" data-estado={item.estado}>
      <header className="cartao-integracao__topo">
        <span className="monograma" data-matiz={item.matiz} aria-hidden="true">
          {item.sigla}
        </span>
        <span className="cartao-integracao__nomes">
          <span className="cartao-integracao__nome">{item.nome}</span>
          <span className="cartao-integracao__tipo" data-tipo={item.tipo}>
            {ROTULO_DO_TIPO[item.tipo]}
          </span>
        </span>
        <span className="cartao-integracao__estado" data-estado={item.estado}>
          <span className="cartao-integracao__ponto" aria-hidden="true" />
          {ROTULO_DO_ESTADO[item.estado]}
        </span>
      </header>
      <p className="cartao-integracao__descricao">{item.descricao}</p>
      <footer className="cartao-integracao__pe">
        <span className="cartao-integracao__detalhe">
          {item.detalhe}
          {item.usadoPor && <span className="cartao-integracao__usado"> · {item.usadoPor.join(', ')}</span>}
        </span>
        <button
          type="button"
          className={item.estado === 'disponivel' ? 'botao botao--primario cartao-integracao__acao' : 'botao cartao-integracao__acao'}
          onClick={liga ? () => configurados.alternar(liga) : undefined}
        >
          {liga && item.estado === 'conectada' ? 'Desconectar' : ACAO_DO_ESTADO[item.estado]}
        </button>
      </footer>
    </article>
  );
}

/** A galeria de integrações (como a tela de extensões e conectores), no lugar do editor e do terminal. */
export function TelaDeIntegracoes() {
  const filtro = useSyncExternalStore(filtroDeIntegracoes.assinar, filtroDeIntegracoes.obter);
  const [busca, setBusca] = useState('');
  const aba = filtro === 'nativa' || filtro === 'mcp' || filtro === 'kaiser' ? filtro : 'todas';

  const visiveis = useMemo(() => {
    const termo = busca.trim().toLocaleLowerCase('pt-BR');
    return INTEGRACOES.filter((i) => passaNoFiltro(i, filtro) && (!termo || `${i.nome} ${i.descricao}`.toLocaleLowerCase('pt-BR').includes(termo)));
  }, [filtro, busca]);
  const destaques = filtro === 'todas' && !busca ? INTEGRACOES.filter((i) => i.destaque) : [];
  const conectadas = INTEGRACOES.filter((i) => i.estado === 'conectada').length;
  const comProblema = INTEGRACOES.filter((i) => i.estado === 'erro').length;

  return (
    <section className="tela-integracoes" aria-label="Integrações">
      <div className="tela-integracoes__miolo">
        <header className="tela-integracoes__cabecalho">
          <div className="tela-integracoes__titulos">
            <h1 className="tela-integracoes__titulo">Integrações</h1>
            <p className="tela-integracoes__subtitulo">
              Conecte o Mimic, os agentes e o Kaiser aos serviços que você usa. {conectadas} conectadas
              {comProblema > 0 && <span className="tela-integracoes__problema"> · {comProblema} com problema</span>}.
            </p>
          </div>
          <div className="tela-integracoes__acoes">
            <button type="button" className="botao">
              Adicionar servidor MCP
            </button>
            <span className="painel-modulo__exemplo">Prévia · dados de exemplo</span>
          </div>
        </header>

        <div className="tela-integracoes__ferramentas">
          <div className="abas-integracoes" role="tablist" aria-label="Tipo">
            {ABAS.map((a) => (
              <button key={a.id} type="button" role="tab" aria-selected={aba === a.id} className="abas-integracoes__aba" onClick={() => filtroDeIntegracoes.definir(a.id)}>
                {a.rotulo}
                <span className="abas-integracoes__contagem">{INTEGRACOES.filter((i) => a.id === 'todas' || i.tipo === a.id).length}</span>
              </button>
            ))}
          </div>
          <input className="campo tela-integracoes__busca" type="search" placeholder="Buscar integração" aria-label="Buscar integração" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </div>

        {destaques.length > 0 && (
          <section className="grupo-integracoes grupo-integracoes--destaque">
            <h2 className="grupo-integracoes__titulo">Recomendadas para o Kaiser</h2>
            <div className="grade-integracoes">
              {destaques.map((i) => (
                <Cartao key={i.id} item={i} />
              ))}
            </div>
          </section>
        )}

        {CATEGORIAS.map((categoria) => {
          const itens = visiveis.filter((i) => i.categoria === categoria.id);
          if (itens.length === 0) return null;
          return (
            <section key={categoria.id} className="grupo-integracoes">
              <h2 className="grupo-integracoes__titulo">
                {categoria.rotulo} <span className="grupo-integracoes__contagem">{itens.length}</span>
              </h2>
              <div className="grade-integracoes">
                {itens.map((i) => (
                  <Cartao key={i.id} item={i} />
                ))}
              </div>
            </section>
          );
        })}
        {visiveis.length === 0 && <p className="tela-integracoes__vazio">Nenhuma integração com esse filtro.</p>}
      </div>
    </section>
  );
}
