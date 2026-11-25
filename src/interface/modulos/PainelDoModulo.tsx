import { useState, useSyncExternalStore, type ReactNode } from 'react';
import { IconeDaAcao, type IdDaAcao } from './IconeDoModulo';
import { CATEGORIAS, filtroDeIntegracoes, INTEGRACOES, passaNoFiltro, type Filtro } from './integracoes';
import { MODULOS, type IdDoModulo } from './modulos';
import { PainelDoKaiser } from './PainelDoKaiser';

// Protótipo de interface (D-251): painéis com dados de exemplo. Nada aqui chama rede, credencial ou o principal.

function Acao({ id, rotulo }: { id: IdDaAcao; rotulo: string }) {
  return (
    <button type="button" className="painel-modulo__acao" aria-label={rotulo} title={rotulo}>
      <IconeDaAcao id={id} />
    </button>
  );
}

function Secao({ titulo, contagem, acoes, aberta: inicial = true, children }: { titulo: string; contagem?: number; acoes?: ReactNode; aberta?: boolean; children: ReactNode }) {
  const [aberta, setAberta] = useState(inicial);
  return (
    <section className="secao-modulo" data-aberta={aberta}>
      <header className="secao-modulo__topo">
        <button type="button" className="secao-modulo__alternar" aria-expanded={aberta} onClick={() => setAberta(!aberta)}>
          <span className="secao-modulo__seta">
            <IconeDaAcao id="seta" tamanho={14} />
          </span>
          <span className="secao-modulo__titulo">{titulo}</span>
          {contagem !== undefined && <span className="secao-modulo__contagem">{contagem}</span>}
        </button>
        {acoes && <span className="secao-modulo__acoes">{acoes}</span>}
      </header>
      {aberta && <div className="secao-modulo__corpo">{children}</div>}
    </section>
  );
}

type Tom = 'ok' | 'aviso' | 'erro' | 'neutro' | 'rodando';

function Estado({ tom }: { tom: Tom }) {
  return <span className="estado-modulo" data-tom={tom} aria-hidden="true" />;
}

function Item({ tom, titulo, detalhe, fim }: { tom?: Tom; titulo: string; detalhe?: string; fim?: ReactNode }) {
  return (
    // div com papel de botão: o fim pode ter um botão de ação, e botão dentro de botão não vale.
    <div role="button" tabIndex={0} className="item-modulo">
      {tom && <Estado tom={tom} />}
      <span className="item-modulo__textos">
        <span className="item-modulo__titulo">{titulo}</span>
        {detalhe && <span className="item-modulo__detalhe">{detalhe}</span>}
      </span>
      {fim && <span className="item-modulo__fim">{fim}</span>}
    </div>
  );
}

function Filtrar({ id, rotulo }: { id: Filtro; rotulo: string }) {
  const atual = useSyncExternalStore(filtroDeIntegracoes.assinar, filtroDeIntegracoes.obter);
  const quantas = INTEGRACOES.filter((i) => passaNoFiltro(i, id)).length;
  return (
    <button type="button" className="filtro-modulo" aria-pressed={atual === id} onClick={() => filtroDeIntegracoes.definir(id)}>
      <span className="filtro-modulo__rotulo">{rotulo}</span>
      <span className="filtro-modulo__contagem">{quantas}</span>
    </button>
  );
}

function Integracoes() {
  const mcps = INTEGRACOES.filter((i) => i.tipo === 'mcp');
  return (
    <>
      <Secao titulo="Mostrar">
        <Filtrar id="todas" rotulo="Todas" />
        <Filtrar id="conectadas" rotulo="Conectadas" />
        <Filtrar id="disponiveis" rotulo="Para conectar" />
        <Filtrar id="problema" rotulo="Com problema" />
      </Secao>
      <Secao titulo="Categorias">
        {CATEGORIAS.map((c) => (
          <Filtrar key={c.id} id={c.id} rotulo={c.rotulo} />
        ))}
      </Secao>
      <Secao titulo="Servidores MCP" contagem={mcps.length} acoes={<Acao id="mais" rotulo="Adicionar servidor MCP" />}>
        {mcps.map((m) => (
          <Item
            key={m.id}
            tom={m.estado === 'conectada' ? 'ok' : m.estado === 'erro' ? 'erro' : m.estado === 'requer' ? 'aviso' : 'neutro'}
            titulo={m.nome}
            detalhe={m.detalhe}
          />
        ))}
      </Secao>
    </>
  );
}

/** Os módulos com painel na barra lateral; os outros ocupam a tela inteira (MODULOS_EM_TELA_CHEIA). */
const CONTEUDO: Partial<Record<IdDoModulo, () => ReactNode>> = {
  integracoes: Integracoes,
};

/** O painel do módulo no lugar da árvore (protótipo, D-251). */
export function PainelDoModulo({ id, projetoId }: { id: Exclude<IdDoModulo, 'arquivos'>; projetoId: string }) {
  const modulo = MODULOS.find((m) => m.id === id)!;
  const Conteudo = CONTEUDO[id];
  const conteudo = id === 'kaiser' || !Conteudo ? <PainelDoKaiser projetoId={projetoId} /> : <Conteudo />;
  return (
    <div className="painel-modulo" data-modulo={id}>
      <header className="painel-modulo__topo">
        <h2 className="painel-modulo__titulo">{modulo.rotulo}</h2>
        {modulo.previa && (
          <span className="painel-modulo__exemplo" title="Protótipo: nada aqui é lido nem enviado de verdade ainda">
            Prévia · dados de exemplo
          </span>
        )}
      </header>
      <div className="painel-modulo__rolagem">
        {conteudo}
      </div>
    </div>
  );
}
