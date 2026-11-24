import { useState, useSyncExternalStore, type ReactNode } from 'react';
import { IconeDaAcao, type IdDaAcao } from './IconeDoModulo';
import { CATEGORIAS, filtroDeIntegracoes, INTEGRACOES, passaNoFiltro, type Filtro } from './integracoes';
import { MODULOS, type IdDoModulo } from './modulos';
import { PainelDoKaiser } from './PainelDoKaiser';
import { prEscolhida, totaisDaPr, type GrupoDePr, type PullRequest } from './revisao';
import { PULL_REQUESTS } from './revisao-dados';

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

function Pilula({ tom, children }: { tom: Tom; children: ReactNode }) {
  return (
    <span className="pilula-modulo" data-tom={tom}>
      {children}
    </span>
  );
}

function Seletor({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <button type="button" className="seletor-modulo">
      <span className="seletor-modulo__rotulo">{rotulo}</span>
      <span className="seletor-modulo__valor">{valor}</span>
      <span className="seletor-modulo__seta">⌄</span>
    </button>
  );
}

function Agentes() {
  return (
    <>
      <div className="painel-modulo__barra">
        <button type="button" className="botao botao--primario painel-modulo__principal">
          Nova sessão
        </button>
      </div>
      <Secao titulo="Em execução" contagem={2}>
        <Item tom="rodando" titulo="Kaiser · refatorar auth" detalhe="Claude Code · api · 12 min" fim={<Pilula tom="neutro">editando</Pilula>} />
        <Item tom="aviso" titulo="Kaiser · revisor" detalhe="Pede aprovação para rodar migração" fim={<Pilula tom="aviso">aguarda você</Pilula>} />
      </Secao>
      <Secao titulo="Recentes" contagem={3}>
        <Item tom="ok" titulo="Codex · testes do extrato" detalhe="api · há 1 h · 14 arquivos" />
        <Item tom="ok" titulo="Kaiser · refinamento TASK-2231" detalhe="docs · ontem" />
        <Item tom="erro" titulo="Claude Code · bump do Nest" detalhe="api · ontem · falhou no build" />
      </Secao>
      <Secao titulo="Agentes do Kaiser" contagem={4} aberta={false}>
        <Item titulo="arquiteto" detalhe="Plano e ADR" />
        <Item titulo="revisor" detalhe="Review em duas passadas" />
        <Item titulo="qa" detalhe="Cenários e testes" />
        <Item titulo="banco" detalhe="Consultas e migrações" />
      </Secao>
    </>
  );
}

function Automacoes() {
  return (
    <>
      <Secao titulo="Ativas" contagem={3} acoes={<Acao id="mais" rotulo="Nova automação" />}>
        <Item tom="ok" titulo="Testes ao fazer push" detalhe="Gatilho: git push · última há 20 min" fim={<Pilula tom="ok">passou</Pilula>} />
        <Item tom="ok" titulo="Resumo diário do ClickUp" detalhe="Todo dia às 09:00 · Kaiser" fim={<Pilula tom="neutro">09:00</Pilula>} />
        <Item tom="erro" titulo="Lint da branch" detalhe="Ao trocar de branch · 3 erros" fim={<Pilula tom="erro">falhou</Pilula>} />
      </Secao>
      <Secao titulo="Pausadas" contagem={1}>
        <Item tom="neutro" titulo="Backup do banco de homolog" detalhe="Domingo às 02:00" />
      </Secao>
      <Secao titulo="Últimas execuções" contagem={5} aberta={false}>
        <Item titulo="Testes ao fazer push" detalhe="20:31 · 42 s" fim={<Pilula tom="ok">ok</Pilula>} />
        <Item titulo="Lint da branch" detalhe="19:58 · 8 s" fim={<Pilula tom="erro">erro</Pilula>} />
      </Secao>
    </>
  );
}

const TOM_DOS_CHECKS: Record<PullRequest['checks'], Tom> = { ok: 'ok', falhou: 'erro', rodando: 'rodando' };
const PILULA_DA_PR: Record<PullRequest['checks'], string> = { ok: 'checks ok', falhou: 'check falhou', rodando: 'rodando' };

function ItemDePr({ pr }: { pr: PullRequest }) {
  const escolhida = useSyncExternalStore(prEscolhida.assinar, prEscolhida.obter) === pr.numero;
  const { adicoes, remocoes } = totaisDaPr(pr);
  const escolher = () => prEscolhida.definir(pr.numero);
  return (
    <div
      role="button"
      tabIndex={0}
      className="item-modulo item-modulo--pr"
      aria-pressed={escolhida}
      data-escolhido={escolhida}
      onClick={escolher}
      onKeyDown={(evento) => {
        if (evento.key !== 'Enter' && evento.key !== ' ') return;
        evento.preventDefault();
        escolher();
      }}
    >
      <Estado tom={TOM_DOS_CHECKS[pr.checks]} />
      <span className="item-modulo__textos">
        <span className="item-modulo__titulo">
          #{pr.numero} {pr.titulo}
        </span>
        <span className="item-modulo__detalhe">
          {pr.repositorio} · {pr.autor} · +{adicoes} −{remocoes}
        </span>
      </span>
      <span className="item-modulo__fim">
        <Pilula tom={TOM_DOS_CHECKS[pr.checks]}>{PILULA_DA_PR[pr.checks]}</Pilula>
      </span>
    </div>
  );
}

function GrupoDePrs({ titulo, grupo, aberto = true }: { titulo: string; grupo: GrupoDePr; aberto?: boolean }) {
  const prs = PULL_REQUESTS.filter((pr) => pr.grupo === grupo);
  return (
    <Secao titulo={titulo} contagem={prs.length} aberta={aberto}>
      {prs.map((pr) => (
        <ItemDePr key={pr.numero} pr={pr} />
      ))}
    </Secao>
  );
}

function Revisao() {
  return (
    <>
      <GrupoDePrs titulo="Aguardando você" grupo="aguardando" />
      <GrupoDePrs titulo="Suas PRs" grupo="suas" />
      <GrupoDePrs titulo="Revisadas recentemente" grupo="recentes" />
    </>
  );
}

function Gcp() {
  return (
    <>
      <div className="painel-modulo__barra">
        <Seletor rotulo="Projeto" valor="app-homolog" />
      </div>
      <Secao titulo="Cloud SQL" contagem={2} acoes={<Acao id="atualizar" rotulo="Atualizar" />}>
        <Item tom="ok" titulo="pg-core · homolog" detalhe="PostgreSQL 15 · southamerica-east1" fim={<Pilula tom="neutro">leitura</Pilula>} />
        <Item tom="ok" titulo="pg-relatorios · homolog" detalhe="PostgreSQL 15 · réplica" fim={<Pilula tom="neutro">leitura</Pilula>} />
      </Secao>
      <Secao titulo="Consultas salvas" contagem={3} acoes={<Acao id="mais" rotulo="Nova consulta" />}>
        <Item titulo="Contas criadas hoje" detalhe="pg-core · 0,2 s" fim={<Acao id="play" rotulo="Rodar" />} />
        <Item titulo="Transações por status" detalhe="pg-core · 1,4 s" fim={<Acao id="play" rotulo="Rodar" />} />
        <Item titulo="Webhooks com erro (24 h)" detalhe="pg-relatorios · 0,6 s" fim={<Acao id="play" rotulo="Rodar" />} />
      </Secao>
      <Secao titulo="Links efêmeros" contagem={2} acoes={<Acao id="link" rotulo="Gerar link" />}>
        <Item tom="ok" titulo="relatorio-novembro.csv" detalhe="gs://app-exports · expira em 42 min" fim={<Acao id="copiar" rotulo="Copiar link" />} />
        <Item tom="aviso" titulo="preview · pr-482" detalhe="Cloud Run · expira em 3 min" fim={<Acao id="copiar" rotulo="Copiar link" />} />
      </Secao>
    </>
  );
}

function Aws() {
  return (
    <>
      <div className="painel-modulo__barra painel-modulo__barra--dupla">
        <Seletor rotulo="Perfil" valor="hb-dev" />
        <Seletor rotulo="Região" valor="sa-east-1" />
      </div>
      <Secao titulo="Alarmes" contagem={3}>
        <Item tom="erro" titulo="api-5xx-alto" detalhe="Em alarme há 6 min · > 2%" fim={<Pilula tom="erro">ALARM</Pilula>} />
        <Item tom="ok" titulo="fila-webhooks-atraso" detalhe="OK há 2 h" fim={<Pilula tom="ok">OK</Pilula>} />
        <Item tom="ok" titulo="lambda-extrato-erros" detalhe="OK há 1 dia" fim={<Pilula tom="ok">OK</Pilula>} />
      </Secao>
      <Secao titulo="Grupos de log" contagem={4} acoes={<Acao id="filtro" rotulo="Filtrar" />}>
        <Item titulo="/ecs/api-homolog" detalhe="Ao vivo · 38 eventos/min" fim={<Acao id="play" rotulo="Acompanhar" />} />
        <Item titulo="/aws/lambda/extrato" detalhe="12 eventos/min" fim={<Acao id="play" rotulo="Acompanhar" />} />
        <Item titulo="/aws/lambda/webhooks" detalhe="3 eventos/min" fim={<Acao id="play" rotulo="Acompanhar" />} />
        <Item titulo="/ecs/worker" detalhe="sem eventos há 9 min" fim={<Acao id="play" rotulo="Acompanhar" />} />
      </Secao>
      <Secao titulo="Logs Insights salvas" contagem={2} acoes={<Acao id="mais" rotulo="Nova consulta" />}>
        <Item titulo="Erros por rota (1 h)" detalhe="/ecs/api-homolog · ~120 MB varridos" fim={<Acao id="play" rotulo="Rodar" />} />
        <Item titulo="Latência p95 por rota" detalhe="/ecs/api-homolog · ~340 MB varridos" fim={<Acao id="play" rotulo="Rodar" />} />
      </Secao>
    </>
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

const CONTEUDO: Record<Exclude<IdDoModulo, 'arquivos' | 'kaiser'>, () => ReactNode> = {
  agentes: Agentes,
  automacoes: Automacoes,
  revisao: Revisao,
  gcp: Gcp,
  aws: Aws,
  integracoes: Integracoes,
};

/** O painel do módulo no lugar da árvore (protótipo, D-251). */
export function PainelDoModulo({ id, projetoId }: { id: Exclude<IdDoModulo, 'arquivos'>; projetoId: string }) {
  const modulo = MODULOS.find((m) => m.id === id)!;
  const Conteudo = id === 'kaiser' ? null : CONTEUDO[id];
  const conteudo = Conteudo ? <Conteudo /> : <PainelDoKaiser projetoId={projetoId} />;
  return (
    <div className="painel-modulo" data-modulo={id}>
      <header className="painel-modulo__topo">
        <h2 className="painel-modulo__titulo">{modulo.rotulo}</h2>
        <span className="painel-modulo__exemplo" title="Dados de exemplo: protótipo de interface">exemplo</span>
      </header>
      <div className="painel-modulo__rolagem">
        {conteudo}
      </div>
    </div>
  );
}
