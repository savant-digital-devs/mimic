import { useMemo, useState } from 'react';
import {
  agruparPorProvedor,
  CONTAS,
  DIAS,
  faixaDeUso,
  filtrarPorProvedor,
  formatarCusto,
  formatarReinicio,
  formatarTokens,
  nomeDaConta,
  ordenarPorTokens,
  percentualDoMaximo,
  PROVEDORES,
  provedorDe,
  REGISTROS_DE_EXEMPLO,
  rotuloDaJanela,
  rotuloDaSemana,
  somarPor,
  totaisPorDia,
  totalGeral,
  type IdDoProvedor,
  type Total,
} from './contas-dados';
import { Medidor } from './Medidor';
import './contas.css';

type FiltroDeProvedor = IdDoProvedor | 'todos';

const FILTROS: ReadonlyArray<{ id: FiltroDeProvedor; rotulo: string }> = [{ id: 'todos', rotulo: 'Todos' }, ...PROVEDORES.map((p) => ({ id: p.id, rotulo: p.nome.split(' ')[0] ?? p.nome }))];

function Indicador({ rotulo, valor, detalhe }: { rotulo: string; valor: string; detalhe: string }) {
  return (
    <div className="indicador-consumo">
      <dt className="indicador-consumo__rotulo">{rotulo}</dt>
      <dd className="indicador-consumo__valor">{valor}</dd>
      <dd className="indicador-consumo__detalhe">{detalhe}</dd>
    </div>
  );
}

function GraficoPorDia({ totais }: { totais: readonly Total[] }) {
  const maximo = Math.max(...totais.map((t) => t.tokens));
  return (
    <ol className="consumo-dias" aria-label="Tokens por dia">
      {totais.map((total, indice) => {
        const dia = DIAS[indice] ?? total.chave;
        return (
          <li key={total.chave} className="consumo-dias__dia">
            <span className="consumo-dias__valor">{formatarTokens(total.tokens)}</span>
            <Medidor orientacao="vertical" faixa="neutra" percentual={percentualDoMaximo(total.tokens, maximo)} rotulo={`${dia}: ${formatarTokens(total.tokens)} tokens, ${formatarCusto(total.custo)}`} />
            <span className="consumo-dias__rotulo">{dia}</span>
          </li>
        );
      })}
    </ol>
  );
}

function RankingDeConsumo({ titulo, totais, nomear }: { titulo: string; totais: readonly Total[]; nomear?: (chave: string) => string }) {
  const ordenados = ordenarPorTokens(totais);
  const maximo = ordenados[0]?.tokens ?? 0;
  return (
    <section className="bloco-consumo" aria-label={titulo}>
      <h2 className="bloco-consumo__titulo">{titulo}</h2>
      {ordenados.length === 0 ? (
        <p className="bloco-consumo__vazio">Sem consumo no período.</p>
      ) : (
        <ul className="ranking-consumo">
          {ordenados.map((total) => {
            const nome = nomear?.(total.chave) ?? total.chave;
            return (
              <li key={total.chave} className="ranking-consumo__linha">
                <span className="ranking-consumo__nome">{nome}</span>
                <Medidor faixa="neutra" percentual={percentualDoMaximo(total.tokens, maximo)} rotulo={`${nome}: ${formatarTokens(total.tokens)} tokens`} />
                <span className="ranking-consumo__tokens">{formatarTokens(total.tokens)}</span>
                <span className="ranking-consumo__custo">{formatarCusto(total.custo)}</span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function TelaDeConsumo() {
  const [provedor, setProvedor] = useState<FiltroDeProvedor>('todos');
  const registros = useMemo(() => filtrarPorProvedor(REGISTROS_DE_EXEMPLO, CONTAS, provedor), [provedor]);
  const total = totalGeral(registros);
  const porDia = useMemo(() => totaisPorDia(registros), [registros]);
  const diaMaisPesado = porDia.reduce((maior, atual) => (atual.tokens > maior.tokens ? atual : maior), porDia[0] ?? { chave: '0', tokens: 0, custo: 0 });
  const contasVisiveis = CONTAS.filter((c) => provedor === 'todos' || c.provedor === provedor);
  const porConta = somarPor(registros, (r) => r.contaId);

  return (
    <section className="tela-consumo" aria-label="Consumo">
      <div className="tela-consumo__miolo">
        <header className="tela-consumo__cabecalho">
          <div className="tela-consumo__titulos">
            <h1 className="tela-consumo__titulo">Consumo</h1>
            <p className="tela-consumo__subtitulo">Últimos 7 dias, de {DIAS[0]} a {DIAS[DIAS.length - 1]}. O custo é estimado pelo preço de API e não é cobrado a mais nos planos de assinatura.</p>
          </div>
          <span className="painel-modulo__exemplo">exemplo</span>
        </header>

        <div className="tela-consumo__ferramentas" role="group" aria-label="Provedor">
          {FILTROS.map((filtro) => (
            <button key={filtro.id} type="button" className="filtro-consumo" aria-pressed={provedor === filtro.id} onClick={() => setProvedor(filtro.id)}>
              {filtro.rotulo}
            </button>
          ))}
        </div>

        {registros.length === 0 ? (
          <p className="tela-consumo__vazio">Nenhum consumo registrado para este provedor nos últimos 7 dias.</p>
        ) : (
          <>
            <dl className="indicadores-consumo">
              <Indicador rotulo="Custo estimado" valor={formatarCusto(total.custo)} detalhe={`${formatarCusto(total.custo / DIAS.length)} por dia em média`} />
              <Indicador rotulo="Tokens" valor={formatarTokens(total.tokens)} detalhe={`${registros.length} lançamentos`} />
              <Indicador rotulo="Dia mais pesado" valor={DIAS[Number(diaMaisPesado.chave)] ?? '-'} detalhe={`${formatarTokens(diaMaisPesado.tokens)} tokens`} />
            </dl>

            <section className="bloco-consumo" aria-label="Por dia">
              <h2 className="bloco-consumo__titulo">Por dia</h2>
              <GraficoPorDia totais={porDia} />
            </section>
          </>
        )}

        <section className="bloco-consumo" aria-label="Por conta">
          <h2 className="bloco-consumo__titulo">Por conta</h2>
          {agruparPorProvedor(contasVisiveis).map(({ provedor: grupo, contas }) => (
            <div key={grupo.id} className="contas-consumo">
              <h3 className="contas-consumo__provedor">{grupo.nome}</h3>
              <ul className="contas-consumo__lista">
                {contas.map((conta) => {
                  const consumo = porConta.find((t) => t.chave === conta.id);
                  return (
                    <li key={conta.id} className="conta-consumo">
                      <div className="conta-consumo__identidade">
                        <span className="conta-sigla" data-matiz={provedorDe(conta).matiz} aria-hidden="true">
                          {provedorDe(conta).sigla}
                        </span>
                        <span className="conta-consumo__nomes">
                          <span className="conta-consumo__nome">{nomeDaConta(conta)}</span>
                          <span className="conta-consumo__plano">
                            {conta.plano} · {conta.email}
                          </span>
                        </span>
                      </div>
                      <div className="conta-consumo__limite">
                        <span className="conta-consumo__texto" data-faixa={faixaDeUso(conta.janelaPercentual)}>
                          {rotuloDaJanela(conta)} · {formatarReinicio(conta.janelaReiniciaEmMin)}
                        </span>
                        <Medidor percentual={conta.janelaPercentual} rotulo={`Janela atual de ${nomeDaConta(conta)}`} textoDoValor={rotuloDaJanela(conta)} />
                      </div>
                      <div className="conta-consumo__limite">
                        <span className="conta-consumo__texto" data-faixa={faixaDeUso(conta.semanaPercentual)}>
                          {rotuloDaSemana(conta)} · {formatarReinicio(conta.semanaReiniciaEmMin)}
                        </span>
                        <Medidor percentual={conta.semanaPercentual} rotulo={`Limite semanal de ${nomeDaConta(conta)}`} textoDoValor={rotuloDaSemana(conta)} />
                      </div>
                      <div className="conta-consumo__totais">
                        <span className="conta-consumo__tokens">{formatarTokens(consumo?.tokens ?? 0)} tokens</span>
                        <span className="conta-consumo__custo">{formatarCusto(consumo?.custo ?? 0)}</span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </section>

        {registros.length > 0 && (
          <div className="consumo-colunas">
            <RankingDeConsumo titulo="Por projeto" totais={somarPor(registros, (r) => r.projeto)} />
            <RankingDeConsumo titulo="Por persona" totais={somarPor(registros, (r) => r.autor)} nomear={(chave) => (chave === 'Kaiser' ? 'Kaiser (orquestrador)' : chave)} />
          </div>
        )}

        <p className="tela-consumo__nota">Valores de exemplo, sem ligação com as contas reais.</p>
      </div>
    </section>
  );
}
