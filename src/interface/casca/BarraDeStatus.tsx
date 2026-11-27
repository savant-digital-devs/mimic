import { useCallback, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import type { EditorState } from '@codemirror/state';
import {
  abrirListaDeProblemas,
  arquivosNaoSalvos,
  CODIFICACAO_UTF8,
  CODIFICACAO_UTF8_COM_BOM,
  CONTAGEM_INDISPONIVEL_FALADA,
  FIM_DE_LINHA_MISTO,
  INDENTACAO_TABULACAO,
  indentacaoEmEspacos,
  linhaEColuna,
  REGIAO_BARRA_DE_STATUS,
  SOMENTE_LEITURA,
} from '../../compartilhado/textos';
import { nomeCompletoDaAba, nomeDaAba } from '../../compartilhado/terminais/aba';
import { Tooltip } from '../comum/Tooltip';
import { podeVisualizar } from '../editor/estado-do-editor';
import { estadoDoEditor } from '../editor/fonte-do-editor';
import { nomeDaLinguagem } from '../editor/linguagens';
import type { ProjetoNaBarra } from '../estado/contrato';
import { useLoja } from '../estado/usar-loja';
import { BranchNaBarra } from '../git/BranchNaBarra';
import { abrirProblemas } from '../linguagem/abrir-problemas';
import { ConfiancaNaBarra } from '../linguagem/Confianca';
import { EstadoDaInteligencia } from '../linguagem/EstadoDaInteligencia';
import { useInteligencia } from '../linguagem/usar-inteligencia';
import { estadoDoTerminalEmTexto } from '../visoes/marcas';
import { PainelDoGit } from '../git/PainelDoGit';
import { ExtrasDeExemplo } from '../modulos/ExtrasDaBarraDeStatus';
import { moduloAtivo } from '../modulos/modulos';
import { SeletorDoGithub } from '../modulos/SeletorDoGithub';
import { AtualizacaoNaBarra } from './AtualizacaoNaBarra';
import { useItemAtivo } from './item-ativo';

/**
 * R-03.13: em janela estreita os itens da direita somem nesta ordem, um nível por item: codificação, fim de linha,
 * indentação, linha e coluna, linguagem. No último nível a branch passa a poder encolher (até 12 caracteres). "N arquivos
 * não salvos" e "Somente leitura" nunca somem.
 */
const ORDEM_DE_SAIDA = ['codificacao', 'fim-de-linha', 'indentacao', 'posicao', 'linguagem'] as const;
// A contagem de problemas e "Modo restrito" ficam à esquerda e não entram na ordem: nunca somem (R-03.13).
type Item = (typeof ORDEM_DE_SAIDA)[number];
const NIVEL_MAXIMO = ORDEM_DE_SAIDA.length;

/** Acima disto a coluna é contada em unidades do texto, sem separar os caracteres visíveis (linha de até 1 MiB). */
const LIMITE_DA_COLUNA_EXATA = 20_000;
const separador = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

/** Linha e coluna do cursor, a partir de 1. A coluna conta caracteres visíveis: tabulação e emoji contam 1 (R-03.13). */
export function posicaoDoCursor(estado: EditorState): { linha: number; coluna: number } {
  const cabeca = estado.selection.main.head;
  const linha = estado.doc.lineAt(cabeca);
  const antes = cabeca - linha.from;
  if (antes > LIMITE_DA_COLUNA_EXATA) return { linha: linha.number, coluna: antes + 1 };
  let coluna = 1;
  const caracteres = separador.segment(linha.text.slice(0, antes))[Symbol.iterator]();
  while (!caracteres.next().done) coluna++;
  return { linha: linha.number, coluna };
}

/**
 * A barra de status (.st do mockup, 26 px; R-03.13). À esquerda, o estado git do projeto ativo (F-10) e "N arquivos não
 * salvos" (oculto em zero). À direita, com uma aba de texto ativa e o editor na tela: "Lin X, Col Y", indentação, fim de
 * linha, codificação, linguagem e "Somente leitura". Na visão Terminal, e em Dividir com o foco no lado do terminal, a
 * direita mostra o terminal ativo e o estado dele; em janela estreita o estado sai antes do nome, depois de tudo o que é do
 * editor. A inteligência de linguagem (F-15) acrescenta "N erros, M avisos" à esquerda e, fora de "pronto", o estado dos
 * servidores do arquivo ao lado da linguagem: é o único item com ação (abre a lista de servidores, R-15.6). Só existe com
 * projeto ativo: na tela inicial a casca não a monta.
 */
export function BarraDeStatus({ ativo, seletor }: { ativo: ProjetoNaBarra; seletor?: ReactNode }) {
  const loja = useLoja();
  const armazem = estadoDoEditor();
  const retrato = useSyncExternalStore(armazem.assinar, armazem.obter);
  const { abas } = retrato.porProjeto.get(ativo.id) ?? armazem.doProjeto(ativo.id);
  const naoSalvos = abas.filter((a) => a.suja).length;
  // Na visão Terminal a direita é do terminal ativo; em Dividir, segue o lado com foco (o último lembrado).
  const item = useItemAtivo(ativo);
  const aba = item.aba?.tipo === 'texto' ? item.aba : null;
  const terminal = item.terminal;
  const estadoDoTerminal = terminal ? estadoDoTerminalEmTexto(terminal) : '';
  const nomeCortado = terminal !== null && nomeDaAba(terminal, terminal.titulo) !== nomeCompletoDaAba(terminal, terminal.titulo);
  // R-11.2: com a aba na visualização de Markdown (somente leitura, sem cursor), a direita mostra só a linguagem.
  const emPrevia = podeVisualizar(aba) && aba.previa;
  // F-15: a contagem de problemas do projeto ativo e o estado dos servidores do arquivo (R-15.6, R-15.16).
  const inteligencia = useInteligencia(ativo.id, aba?.nome ?? null, aba?.somenteLeitura !== null);

  const barra = useRef<HTMLElement>(null);
  const [painelDoGit, setPainelDoGit] = useState(false);
  const fecharPainelDoGit = useCallback(() => setPainelDoGit(false), []);
  const [nivel, setNivel] = useState(0);
  const [largura, setLargura] = useState(0);

  // A largura da barra e o que ela mostra decidem quantos itens cabem: a cada mudança, a conta recomeça com todos.
  useLayoutEffect(() => {
    const elemento = barra.current;
    if (!elemento) return;
    const observador = new ResizeObserver(() => setLargura(elemento.clientWidth));
    observador.observe(elemento);
    return () => observador.disconnect();
  }, []);
  const conteudo = `${largura}|${ativo.id}|${naoSalvos}|${aba?.id ?? ''}|${aba?.somenteLeitura ?? ''}|${emPrevia}|${terminal?.id ?? ''}|${terminal?.titulo ?? ''}|${estadoDoTerminal}|${inteligencia.contagem ?? ''}|${inteligencia.estado ?? ''}|${inteligencia.restrito}|${ativo.confiavelDesde ?? ''}`;
  const medido = useRef(conteudo);
  useLayoutEffect(() => {
    const elemento = barra.current;
    if (!elemento) return;
    if (medido.current !== conteudo) {
      medido.current = conteudo;
      if (nivel !== 0) {
        setNivel(0);
        return;
      }
    }
    if (nivel >= NIVEL_MAXIMO) return;
    // Mede os itens, e não a rolagem da barra: a dica da branch abre para fora dela e não pode contar como falta de espaço.
    const limite = elemento.getBoundingClientRect().right - Number.parseFloat(getComputedStyle(elemento).paddingRight);
    const itens = elemento.querySelectorAll(':scope > .tooltip-ancora, :scope > .barra-de-status__item, :scope > .barra-de-status__direita');
    const fim = Math.max(0, ...[...itens].map((item) => item.getBoundingClientRect().right));
    // Não coube: sai mais um item (ou, no fim, a branch encolhe) e a medição se repete antes de a tela ser pintada.
    if (fim > limite + 0.5) setNivel(nivel + 1);
  });

  const some = (item: Item): boolean => (emPrevia && item !== 'linguagem') || ORDEM_DE_SAIDA.indexOf(item) < nivel;

  return (
    <footer ref={barra} className="barra-de-status" aria-label={REGIAO_BARRA_DE_STATUS} data-regiao="barra-de-status" data-nivel={nivel}>
      <BranchNaBarra projetoId={ativo.id} buscaAutomatica={ativo.confiavelDesde !== undefined} aoAbrir={ativo.estado === 'disponivel' ? () => setPainelDoGit((aberto) => !aberto) : undefined} />
      {painelDoGit && <PainelDoGit projeto={ativo} aoFechar={fecharPainelDoGit} />}
      {/* D-294: a conta do GitHub em uso, ao lado da branch e das mudanças (saiu da barra de título). */}
      {ativo.estado === 'disponivel' && <SeletorDoGithub local="status" projeto={{ id: ativo.id, nome: ativo.nome }} aoGerenciar={() => moduloAtivo.definir('consumo')} />}
      {naoSalvos > 0 && (
        <span className="barra-de-status__item" data-item="nao-salvos">
          {arquivosNaoSalvos(naoSalvos)}
        </span>
      )}
      {/*
        R-15.16: os problemas das abas abertas do projeto ativo; "—" com servidor fora de "pronto" (R-15.6). Nunca some.
        R-15.2: clicar abre a lista "Problemas" numa aba.
      */}
      {inteligencia.contagem !== null && (
        <button
          type="button"
          className="barra-de-status__item contagem-de-problemas"
          data-item="problemas"
          aria-label={abrirListaDeProblemas(inteligencia.indisponivel ? CONTAGEM_INDISPONIVEL_FALADA : inteligencia.contagem)}
          onClick={() => abrirProblemas(loja, ativo)}
        >
          {inteligencia.contagem}
        </button>
      )}
      {/*
        R-15.6, R-15.8 e R-03.13: o estado da confiança é do projeto, mostrado à parte, e nunca some: "Modo restrito" com
        "Confiar nesta pasta", ou "Pasta confiável" com "Revogar confiança" (D-243).
      */}
      <ConfiancaNaBarra projeto={ativo} restrito={inteligencia.restrito} />
      <AtualizacaoNaBarra />
      {__MIMIC_DEV__ && <ExtrasDeExemplo />}
      {terminal && (
        <div className="barra-de-status__direita">
          {!some('linguagem') && (
            // O nome é cortado em 32 caracteres, como na aba: cortado, mostra o inteiro na dica, com o mouse e com o foco
            // (CA-06.6), e só então entra na tabulação.
            <Tooltip texto={nomeCompletoDaAba(terminal, terminal.titulo)} lado="acima-fim" ativa={nomeCortado}>
              <span className="barra-de-status__item" data-item="terminal" tabIndex={nomeCortado ? 0 : undefined}>
                {nomeDaAba(terminal, terminal.titulo)}
              </span>
            </Tooltip>
          )}
          {!some('posicao') && (
            <span className="barra-de-status__item" data-item="estado-do-terminal">
              {estadoDoTerminal}
            </span>
          )}
        </div>
      )}
      {aba && (
        <div className="barra-de-status__direita">
          {!some('posicao') && <PosicaoDoCursor abaId={aba.id} />}
          {!some('indentacao') && (
            <span className="barra-de-status__item" data-item="indentacao">
              {aba.indentacao.tipo === 'tabulacao' ? INDENTACAO_TABULACAO : indentacaoEmEspacos(aba.indentacao.n)}
            </span>
          )}
          {!some('fim-de-linha') && (
            <span className="barra-de-status__item" data-item="fim-de-linha">
              {aba.misto ? FIM_DE_LINHA_MISTO : aba.fimDeLinha}
            </span>
          )}
          {/* A spec só dá texto para UTF-8; a aba de codificação não suportada já diz o motivo na faixa (D-178). */}
          {!some('codificacao') && aba.codificacao === 'utf-8' && (
            <span className="barra-de-status__item" data-item="codificacao">
              {aba.bom ? CODIFICACAO_UTF8_COM_BOM : CODIFICACAO_UTF8}
            </span>
          )}
          {!some('linguagem') && (
            <span className="barra-de-status__item" data-item="linguagem">
              {nomeDaLinguagem(aba.linguagem)}
            </span>
          )}
          {/* R-15.6: fora de "pronto", o pior estado dos servidores do arquivo, junto da linguagem (sai com ela). */}
          {!some('linguagem') && !emPrevia && (
            <EstadoDaInteligencia projetoId={ativo.id} linguagem={nomeDaLinguagem(aba.linguagem)} servidores={inteligencia.servidores} estado={inteligencia.estado} />
          )}
          {aba.somenteLeitura !== null && !emPrevia && (
            <span className="barra-de-status__item barra-de-status__item--fixo" data-item="somente-leitura">
              {SOMENTE_LEITURA}
            </span>
          )}
        </div>
      )}
      {/* D-254: o seletor de visão no fim da barra (o sino foi para a barra de título, D-266). */}
      {seletor && (
        <div className="barra-de-status__fim">
          {seletor}
        </div>
      )}
    </footer>
  );
}

/** "Lin X, Col Y" da aba: assina o texto do editor, que muda a cada tecla, sem redesenhar o resto da barra. */
function PosicaoDoCursor({ abaId }: { abaId: string }) {
  const armazem = estadoDoEditor();
  const estado = useSyncExternalStore(armazem.assinarTexto, () => armazem.estadoDe(abaId));
  if (!estado) return null;
  const { linha, coluna } = posicaoDoCursor(estado);
  return (
    <span className="barra-de-status__item" data-item="posicao">
      {linhaEColuna(linha, coluna)}
    </span>
  );
}
