import { useEffect, useId, useMemo, useState, useSyncExternalStore } from 'react';
import { FONTE_MAXIMA, FONTE_MINIMA, type FamiliaDeIcones, type IconesEscolhidos } from '../../compartilhado/editor/contrato';
import { motivoDe } from '../../compartilhado/erros';
import { TIPOS_DE_ICONE, type TipoDeIcone } from '../../compartilhado/icones/tipos-de-arquivo';
import {
  ABRIR_PASTA_DE_LOGS,
  CONFIGURACOES,
  CONTINUAR_DE_ONDE_PAREI,
  CONTINUAR_DE_ONDE_PAREI_APOIO,
  DESFAZER,
  FAMILIA_MATERIAL,
  FAMILIA_SYMBOLS,
  falhaAoAbrirPastaDeLogs,
  FILTRAR_TIPOS,
  ICONES_POR_TIPO,
  LICENCA_DA_FONTE_JETBRAINS_MONO,
  LICENCA_DA_FONTE_SORA,
  LICENCA_DOS_ICONES_MATERIAL,
  LICENCA_DOS_ICONES_SYMBOLS,
  LICENCAS_DE_TERCEIROS,
  MATERIAL_PARA_TODOS,
  NENHUM_TIPO_ENCONTRADO,
  NOMES_DOS_TIPOS_DE_ICONE,
  SALVAMENTO_AUTOMATICO,
  SALVAMENTO_AUTOMATICO_APOIO,
  semIconeNaFamilia,
  SOBRE,
  SYMBOLS_PARA_TODOS,
  TAMANHO_DA_FONTE,
  TODOS_OS_TIPOS_EM_MATERIAL,
  TODOS_OS_TIPOS_EM_SYMBOLS,
} from '../../compartilhado/textos';
import { SecaoClickUp } from '../contexto/SecaoClickUp';
import { configuracoesDoMimic } from '../estado/configuracoes';
import { tamanhoDaFonte } from '../estado/tamanho-da-fonte';
import { useLoja } from '../estado/usar-loja';
import licencaJetBrainsMono from '../fontes/LICENCA-JetBrainsMono-OFL.txt?raw';
import licencaSora from '../fontes/LICENCA-Sora-OFL.txt?raw';
import { enderecoNaFamilia, FAMILIAS, familiaEmUso, todosNaFamilia } from '../icones/catalogo';
import licencaMaterial from '../icones/LICENCAS/material.txt?raw';
import licencaSymbols from '../icones/LICENCAS/symbols.txt?raw';
import { motivoDoCodigo } from '../terminal/servicos-da-sessao';
import { AtualizacaoNasConfiguracoes } from './AtualizacaoNasConfiguracoes';
import './config-mimic.css';

const NOME_DA_FAMILIA: Record<FamiliaDeIcones, string> = { symbols: FAMILIA_SYMBOLS, material: FAMILIA_MATERIAL };

/** R-09.2: os tipos de R-02.7 mais pasta fechada, pasta aberta e genérico, em ordem alfabética pelo nome mostrado. */
const TIPOS_EM_ORDEM: readonly TipoDeIcone[] = [...TIPOS_DE_ICONE].sort((a, b) => NOMES_DOS_TIPOS_DE_ICONE[a].localeCompare(NOMES_DOS_TIPOS_DE_ICONE[b], 'pt-BR'));

/** As licenças do que vem dentro do Mimic e é mostrado na tela: os textos são os arquivos copiados para o repositório. */
const LICENCAS: ReadonlyArray<{ nome: string; texto: string }> = [
  { nome: LICENCA_DOS_ICONES_SYMBOLS, texto: licencaSymbols },
  { nome: LICENCA_DOS_ICONES_MATERIAL, texto: licencaMaterial },
  { nome: LICENCA_DA_FONTE_SORA, texto: licencaSora },
  { nome: LICENCA_DA_FONTE_JETBRAINS_MONO, texto: licencaJetBrainsMono },
];

/** Sem diferença de caixa nem de acento, para o filtro achar "generico" e "genérico". */
const semAcento = (texto: string): string => texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

/**
 * As configurações do Mimic (R-08.5; tela "Configurações do Mimic" do mockup: `.cfg`, `.rowc`, `.tog`, `.opt`): salvamento
 * automático (interruptor com o texto de apoio), tamanho da fonte, ícones por tipo de arquivo (F-09) e "Sobre". Tudo vale na
 * hora e é gravado pelo principal; a falha de gravação vira o aviso de dados do Mimic (F-01). Mostrado como aba especial na
 * área do editor e, sem projeto aberto, no lugar da tela inicial.
 */
export function PainelDeConfiguracoes() {
  const loja = useLoja();
  const configuracoes = configuracoesDoMimic();
  const { salvamentoAutomatico, continuar, icones } = useSyncExternalStore(configuracoes.assinar, configuracoes.obter);
  const fonte = tamanhoDaFonte();
  const tamanho = useSyncExternalStore(fonte.assinar, fonte.obter);
  const idDoApoio = useId();
  const idDoApoioContinuar = useId();
  const idDaFonte = useId();
  const idDosIcones = useId();
  const idDoSobre = useId();

  // O campo aceita o que a pessoa digita; só um inteiro dentro da faixa vale (na hora). Ao sair, volta a mostrar o valor em vigor.
  const [digitado, setDigitado] = useState(String(tamanho));
  useEffect(() => setDigitado(String(tamanho)), [tamanho]);
  const aoDigitarFonte = (texto: string) => {
    setDigitado(texto);
    const valor = Number(texto);
    if (/^\d+$/.test(texto.trim()) && valor >= FONTE_MINIMA && valor <= FONTE_MAXIMA) fonte.definir(valor);
  };

  const [filtro, setFiltro] = useState('');
  const tipos = useMemo(() => {
    const procurado = semAcento(filtro.trim());
    return procurado === '' ? TIPOS_EM_ORDEM : TIPOS_EM_ORDEM.filter((tipo) => semAcento(NOMES_DOS_TIPOS_DE_ICONE[tipo]).includes(procurado) || tipo.includes(procurado));
  }, [filtro]);

  const escolher = (tipo: TipoDeIcone, familia: FamiliaDeIcones) => {
    if (familiaEmUso(tipo, icones) === familia) return;
    const novo: IconesEscolhidos = { ...icones };
    // R-09.4: grava-se só o que difere do padrão.
    if (familia === 'material') novo[tipo] = 'material';
    else delete novo[tipo];
    configuracoes.mudarIcones(novo);
  };

  /** R-09.3: a ação em massa vale para todos os tipos (não só os filtrados) e é seguida do aviso com "Desfazer" (CA-09.2). */
  const paraTodos = (familia: FamiliaDeIcones) => {
    const anterior = icones;
    configuracoes.mudarIcones(todosNaFamilia(TIPOS_DE_ICONE, familia));
    loja.avisar(familia === 'material' ? TODOS_OS_TIPOS_EM_MATERIAL : TODOS_OS_TIPOS_EM_SYMBOLS, { rotulo: DESFAZER, executar: () => configuracoes.mudarIcones(anterior) });
  };

  const [versao, setVersao] = useState<string | null>(null);
  useEffect(() => {
    let vivo = true;
    void window.mimic.app.versao({}).then(
      (resposta) => {
        if (vivo && resposta.ok) setVersao(resposta.valor.versao);
      },
      () => undefined,
    );
    return () => {
      vivo = false;
    };
  }, []);

  const abrirPastaDeLogs = () =>
    void window.mimic.app.abrirPastaDeLogs({}).then(
      (resposta) => {
        if (!resposta.ok) loja.avisarErro(falhaAoAbrirPastaDeLogs(motivoDoCodigo(resposta.erro.codigo)));
      },
      () => loja.avisarErro(falhaAoAbrirPastaDeLogs(motivoDe('INESPERADO'))),
    );

  return (
    <div className="config-mimic" role="group" aria-label={CONFIGURACOES}>
      <div className="config-mimic__linha">
        <button
          type="button"
          role="switch"
          className="interruptor"
          aria-checked={salvamentoAutomatico}
          aria-label={SALVAMENTO_AUTOMATICO}
          aria-describedby={idDoApoio}
          data-foco="salvamento-automatico"
          data-foco-inicial
          onClick={() => configuracoes.mudarSalvamentoAutomatico(!salvamentoAutomatico)}
        >
          <span className="interruptor__botao" aria-hidden="true" />
        </button>
        <span className="config-mimic__texto">
          <span className="config-mimic__nome" aria-hidden="true">
            {SALVAMENTO_AUTOMATICO}
          </span>
          <span id={idDoApoio} className="config-mimic__apoio">
            {SALVAMENTO_AUTOMATICO_APOIO}
          </span>
        </span>
      </div>

      <div className="config-mimic__linha">
        <button
          type="button"
          role="switch"
          className="interruptor"
          aria-checked={continuar}
          aria-label={CONTINUAR_DE_ONDE_PAREI}
          aria-describedby={idDoApoioContinuar}
          data-foco="continuar-de-onde-parei"
          onClick={() => configuracoes.mudarContinuar(!continuar)}
        >
          <span className="interruptor__botao" aria-hidden="true" />
        </button>
        <span className="config-mimic__texto">
          <span className="config-mimic__nome" aria-hidden="true">
            {CONTINUAR_DE_ONDE_PAREI}
          </span>
          <span id={idDoApoioContinuar} className="config-mimic__apoio">
            {CONTINUAR_DE_ONDE_PAREI_APOIO}
          </span>
        </span>
      </div>

      <div className="config-mimic__linha">
        <label className="config-mimic__rotulo" htmlFor={idDaFonte}>
          {TAMANHO_DA_FONTE}
        </label>
        <input
          id={idDaFonte}
          className="config-mimic__campo config-mimic__numero"
          type="number"
          inputMode="numeric"
          min={FONTE_MINIMA}
          max={FONTE_MAXIMA}
          step={1}
          value={digitado}
          data-foco="tamanho-da-fonte"
          onChange={(evento) => aoDigitarFonte(evento.target.value)}
          onBlur={() => setDigitado(String(tamanho))}
        />
      </div>

      <h3 id={idDosIcones} className="config-mimic__titulo">
        {ICONES_POR_TIPO}
      </h3>
      <div className="config-mimic__acoes">
        <input
          className="config-mimic__campo config-mimic__filtro"
          type="search"
          placeholder={FILTRAR_TIPOS}
          aria-label={FILTRAR_TIPOS}
          value={filtro}
          data-foco="filtro-de-tipos"
          onChange={(evento) => setFiltro(evento.target.value)}
        />
        <button type="button" className="botao" data-acao="symbols-para-todos" onClick={() => paraTodos('symbols')}>
          {SYMBOLS_PARA_TODOS}
        </button>
        <button type="button" className="botao" data-acao="material-para-todos" onClick={() => paraTodos('material')}>
          {MATERIAL_PARA_TODOS}
        </button>
      </div>
      <div className="config-mimic__tipos" role="group" aria-labelledby={idDosIcones}>
        {tipos.length === 0 && <p className="config-mimic__apoio">{NENHUM_TIPO_ENCONTRADO}</p>}
        {tipos.map((tipo) => {
          const emUso = familiaEmUso(tipo, icones);
          return (
            // Cada linha é um grupo de duas opções (R-09.2): os dois ícones visíveis e rotulados; só uma marcada.
            <div key={tipo} className="config-mimic__linha" role="radiogroup" aria-label={NOMES_DOS_TIPOS_DE_ICONE[tipo]} data-tipo={tipo}>
              <span className="config-mimic__rotulo" aria-hidden="true">
                {NOMES_DOS_TIPOS_DE_ICONE[tipo]}
              </span>
              {FAMILIAS.map((familia) => {
                const endereco = enderecoNaFamilia(tipo, familia);
                return (
                  <button
                    key={familia}
                    type="button"
                    role="radio"
                    className="opcao"
                    aria-checked={emUso === familia}
                    // Família sem ícone para o tipo: a opção fica desabilitada e o tipo usa o da outra (R-09.2).
                    disabled={endereco === null}
                    aria-description={endereco === null ? semIconeNaFamilia(NOME_DA_FAMILIA[familia]) : undefined}
                    data-familia={familia}
                    onClick={() => escolher(tipo, familia)}
                  >
                    {endereco !== null && <img className="icone-do-arquivo" src={endereco} alt="" draggable={false} width={16} height={16} />}
                    {NOME_DA_FAMILIA[familia]}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>

      {/* R-08.5 e R-16.6: o token do ClickUp do painel de contexto. */}
      <SecaoClickUp />

      <h3 id={idDoSobre} className="config-mimic__titulo">
        {SOBRE}
      </h3>
      <div className="config-mimic__sobre" role="group" aria-labelledby={idDoSobre}>
        {/* D-288: versão instalada e atualização manual. */}
        <AtualizacaoNasConfiguracoes versaoDoPacote={versao} />
        <div className="config-mimic__linha">
          <span className="config-mimic__rotulo">Logs</span>
          <button type="button" className="botao" data-acao="abrir-pasta-de-logs" onClick={abrirPastaDeLogs}>
            {ABRIR_PASTA_DE_LOGS}
          </button>
        </div>
        <p className="config-mimic__nome">{LICENCAS_DE_TERCEIROS}</p>
        {LICENCAS.map(({ nome, texto }) => (
          <details key={nome} className="config-mimic__licenca">
            <summary>{nome}</summary>
            {/* O texto da licença entra como texto, nunca como HTML. */}
            <pre className="config-mimic__licenca-texto">{texto}</pre>
          </details>
        ))}
      </div>
    </div>
  );
}
