import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type ChangeEvent, type KeyboardEvent } from 'react';
import { identificadorNaBranch, MODELO_PADRAO, MODELOS_DE_TASK, type ModeloDeTask } from '../../compartilhado/contexto/contrato';
import { PALETA } from '../../compartilhado/estilo/tokens';
import { CORES_DE_PROJETO, type CorDeProjeto } from '../../compartilhado/projetos/cores';
import { validarNome } from '../../compartilhado/projetos/regras';
import type { ProjetoNaBarra } from '../../compartilhado/projetos/visao';
import {
  CONFIGURACOES_DO_PROJETO,
  FECHAR,
  MARCA_DE_OBRIGATORIO,
  MODELO_NENHUM,
  MODELO_TIPO_IDENTIFICADOR,
  naBranchAtual,
  NENHUMA_TASK_NA_BRANCH_ATUAL,
  ROTULO_COR,
  ROTULO_NOME_DE_EXIBICAO,
  ROTULO_PASTA,
  TASK_NA_BRANCH,
} from '../../compartilhado/textos';
import { Dialogo } from '../comum/Dialogo';
import { Tooltip } from '../comum/Tooltip';
import { InterruptorDeConfianca } from '../linguagem/Confianca';
import { estadoDoContexto } from '../contexto/fonte-do-contexto';
import type { AcoesDoProjeto } from './acoes-do-projeto';
import { ajustarEntrada, confirmarNome, contadorDoCampo, mensagemDoErro, textoNoLugarDaQuebra } from './campo-do-nome';
import { proximaCorPelaTecla } from './menu-do-projeto';
import { TemaDoProjeto } from './TemaDoProjeto';
import './configuracoes-do-projeto.css';

const NOME_DO_MODELO: Readonly<Record<ModeloDeTask, string>> = { 'tipo-identificador': MODELO_TIPO_IDENTIFICADOR, nenhum: MODELO_NENHUM };

/**
 * "Task na branch" (R-07.3, R-16.1, D-090): o modelo pronto pelo qual o Mimic acha a task no nome da branch —
 * "tipo/identificador" ou "nenhum" (só vínculo manual) —, com a prova ao vivo na branch atual. Vale na hora. A prova usa a
 * mesma regra do principal (`identificadorNaBranch`), só com o nome da branch: nada sai para a rede.
 */
function TaskNaBranch({ projetoId }: { projetoId: string }) {
  const id = useId();
  const armazem = estadoDoContexto();
  const contexto = useSyncExternalStore(armazem.assinar, () => armazem.retrato(projetoId));
  useEffect(() => armazem.pedir(projetoId), [armazem, projetoId]);
  // A escolha aparece na hora; o principal confirma pelo evento do contexto.
  const [escolhido, setEscolhido] = useState<ModeloDeTask | null>(null);
  const modelo = escolhido ?? contexto?.modelo ?? MODELO_PADRAO;
  const achada = identificadorNaBranch(contexto?.branch ?? null, modelo);

  const escolher = (novo: ModeloDeTask) => {
    if (novo === modelo) return;
    setEscolhido(novo);
    void armazem.porta.definirModelo({ projetoId, modelo: novo }).then(
      (resposta) => {
        if (!resposta.ok) setEscolhido(null);
      },
      () => setEscolhido(null),
    );
  };

  return (
    <div className="configuracoes__campo" data-parte="task-na-branch">
      <span id={id} className="configuracoes__rotulo">
        {TASK_NA_BRANCH}
      </span>
      <div role="radiogroup" aria-labelledby={id} className="configuracoes__modelos">
        {MODELOS_DE_TASK.map((opcao) => (
          <button key={opcao} type="button" role="radio" className="opcao" aria-checked={modelo === opcao} data-modelo={opcao} onClick={() => escolher(opcao)}>
            {NOME_DO_MODELO[opcao]}
          </button>
        ))}
      </div>
      <p className="configuracoes__prova" aria-live="polite" data-parte="prova-da-task">
        {achada === null ? NENHUMA_TASK_NA_BRANCH_ATUAL : naBranchAtual(achada)}
      </p>
    </div>
  );
}

interface Propriedades {
  projeto: ProjetoNaBarra;
  /** Cores dos outros projetos abertos: a opção ganha o ponto de "em uso" (tokens.md, "opção de cor"), e continua permitida. */
  coresEmUso: ReadonlySet<CorDeProjeto>;
  acoes: AcoesDoProjeto;
  devolverFocoA(): HTMLElement | null;
  aoFechar(): void;
}

/**
 * Configurações do projeto (R-07.3; a tela "Menu e configurações do projeto" do mockup): a pasta (só leitura), "Nome de
 * exibição *" com o contador e o foco inicial, e a cor como grupo de 8 opções. A cor vale na hora; o nome vale ao sair do
 * campo ou com Enter, depois de `validarNome`. Vazio ou só espaços: "Informe um nome para o projeto", o digitado fica, o foco
 * volta ao campo e o nome anterior continua. O campo limpa o que entra e não passa de 40 caracteres visíveis (D-109). Esc
 * fecha sem gravar o nome em edição. Nada aqui muda a tela por conta própria: nome e cor chegam pela `projetos.mudou`.
 * "Task na branch" (fatia 11) vem depois da cor; "Confiar nesta pasta" (fatia 16, R-15.8) vem por último.
 */
export function ConfiguracoesDoProjeto({ projeto, coresEmUso, acoes, devolverFocoA, aoFechar }: Propriedades) {
  const idDoCampo = useId();
  const idDoContador = useId();
  const idDoErro = useId();
  const idDaCor = useId();
  const campo = useRef<HTMLInputElement>(null);
  const [digitado, setDigitado] = useState(projeto.nome);
  const [erro, setErro] = useState<string | null>(null);
  /** O campo tem texto que ainda não valeu (digitado depois da última confirmação). */
  const sujo = useRef(false);
  /** Esc ou "Fechar" já pediram para fechar: sair do campo agora não confirma o nome (Esc no meio da edição). */
  const fechando = useRef(false);
  const cursor = useRef<number | null>(null);
  /**
   * Conta cada ajuste da entrada. Com a entrada recusada (41º no meio, só controle), o valor não muda e `digitado` sozinho não
   * redesenharia: o React devolveria o valor ao campo e o cursor iria para o fim. A versão força o efeito do cursor.
   */
  const [ajustes, setAjustes] = useState(0);
  const antesDaComposicao = useRef<string | null>(null);
  const nomeAtual = useRef(projeto.nome);
  nomeAtual.current = projeto.nome;
  const botoesDeCor = useRef(new Map<CorDeProjeto, HTMLButtonElement>());

  // O nome publicado mudou (gravado aqui ou por outro caminho): o campo acompanha, se não estiver em edição.
  useEffect(() => {
    if (!sujo.current) setDigitado(projeto.nome);
  }, [projeto.nome]);

  // Ao abrir, o cursor fica no fim do nome (o Dialogo, filho, já pôs o foco no campo).
  useLayoutEffect(() => {
    const fim = campo.current?.value.length ?? 0;
    campo.current?.setSelectionRange(fim, fim);
  }, []);

  // Quebra de linha no que entra: o Chromium a trocaria por espaço antes do `input` (e o espaço ficaria no nome). A inserção é
  // refeita já limpa, pelo próprio editor do campo (mantém desfazer e passa pelo `input` e por `ajustarEntrada` como sempre).
  // O `beforeinput` nativo: o `onBeforeInput` do React não traz colagem nem arrasto.
  useEffect(() => {
    const elemento = campo.current;
    if (!elemento) return;
    const antesDeEntrar = (evento: InputEvent) => {
      if (evento.isComposing) return;
      const limpo = textoNoLugarDaQuebra(evento.data ?? evento.dataTransfer?.getData('text/plain') ?? null);
      if (limpo === null) return;
      evento.preventDefault();
      // `execCommand` é o único jeito de inserir no campo mantendo o desfazer.
      document.execCommand('insertText', false, limpo);
    };
    elemento.addEventListener('beforeinput', antesDeEntrar);
    return () => elemento.removeEventListener('beforeinput', antesDeEntrar);
  }, []);

  // O valor ajustado (controle tirado, 41º recusado, colagem cortada) não pode jogar o cursor para o fim.
  useLayoutEffect(() => {
    if (cursor.current === null || !campo.current) return;
    campo.current.setSelectionRange(cursor.current, cursor.current);
    cursor.current = null;
  }, [digitado, ajustes]);

  const fechar = () => {
    fechando.current = true;
    aoFechar();
  };

  const mudarDigitado = (valor: string) => {
    sujo.current = true;
    setDigitado(valor);
    // Validação ao vivo: o erro mostrado some assim que o texto volta a valer.
    if (erro !== null && validarNome(valor).ok) setErro(null);
  };

  const aoMudar = (evento: ChangeEvent<HTMLInputElement>) => {
    const bruto = evento.target.value;
    // Durante a composição (IME), o texto ainda não é o final: ajusta quando ela termina.
    if ((evento.nativeEvent as InputEvent).isComposing || antesDaComposicao.current !== null) {
      mudarDigitado(bruto);
      return;
    }
    const ajustado = ajustarEntrada(digitado, bruto);
    if (ajustado.valor !== bruto) {
      cursor.current = ajustado.cursor;
      setAjustes((n) => n + 1);
    }
    mudarDigitado(ajustado.valor);
  };

  const confirmar = () => {
    const resultado = confirmarNome(digitado, nomeAtual.current);
    if (resultado.tipo === 'erro') {
      setErro(mensagemDoErro(resultado.erro));
      // R-07.3 e CA-07.3: o foco volta ao campo (depois da saída que o tirou de lá terminar).
      setTimeout(() => {
        if (!fechando.current && campo.current?.isConnected) campo.current.focus();
      }, 0);
      return;
    }
    sujo.current = false;
    setErro(null);
    setDigitado(resultado.nome);
    if (resultado.tipo === 'igual') return;
    void acoes.renomear(projeto.id, resultado.nome).then((gravou) => {
      // Recusado pelo principal: o campo volta ao nome que continua em uso, se ninguém digitou depois.
      if (!gravou && !sujo.current) setDigitado(nomeAtual.current);
    });
  };

  const aoTeclarNoCampo = (evento: KeyboardEvent<HTMLInputElement>) => {
    if (evento.key !== 'Enter' || evento.nativeEvent.isComposing) return;
    evento.preventDefault();
    confirmar();
  };

  const escolherCor = (cor: CorDeProjeto) => {
    if (cor !== projeto.cor) void acoes.mudarCor(projeto.id, cor);
  };

  const aoTeclarNasCores = (evento: KeyboardEvent<HTMLDivElement>) => {
    if (evento.ctrlKey || evento.altKey || evento.metaKey || evento.shiftKey) return;
    const atual = (evento.target as HTMLElement).dataset['cor'] as CorDeProjeto | undefined;
    if (!atual) return;
    const proxima = proximaCorPelaTecla(evento.key, atual);
    if (!proxima) return;
    evento.preventDefault();
    botoesDeCor.current.get(proxima)?.focus();
    escolherCor(proxima);
  };

  const descricaoDoCampo = erro === null ? idDoContador : `${idDoContador} ${idDoErro}`;

  return (
    <Dialogo titulo={CONFIGURACOES_DO_PROJETO} focoInicial={campo} devolverFocoA={devolverFocoA} aoFechar={fechar}>
      {/* Só leitura: texto, não campo (o mockup mostra o caminho em --esmaecido); o leitor de tela lê "Pasta" e o caminho. */}
      <p className="configuracoes__campo configuracoes__pasta">
        <span className="configuracoes__rotulo">{ROTULO_PASTA}</span>
        <span className="configuracoes__caminho">{projeto.caminho}</span>
      </p>

      <div className="configuracoes__campo">
        <label htmlFor={idDoCampo} className="configuracoes__rotulo">
          {ROTULO_NOME_DE_EXIBICAO} <span aria-hidden="true">{MARCA_DE_OBRIGATORIO}</span>
        </label>
        <span className="configuracoes__entrada" data-invalido={erro !== null || undefined}>
          <input
            ref={campo}
            id={idDoCampo}
            type="text"
            className="configuracoes__texto"
            value={digitado}
            spellCheck={false}
            autoComplete="off"
            aria-required="true"
            aria-invalid={erro !== null || undefined}
            aria-describedby={descricaoDoCampo}
            onChange={aoMudar}
            onCompositionStart={() => (antesDaComposicao.current = digitado)}
            onCompositionEnd={(evento) => {
              const base = antesDaComposicao.current ?? '';
              antesDaComposicao.current = null;
              const ajustado = ajustarEntrada(base, evento.currentTarget.value);
              if (ajustado.valor !== evento.currentTarget.value) {
                cursor.current = ajustado.cursor;
                setAjustes((n) => n + 1);
              }
              mudarDigitado(ajustado.valor);
            }}
            onKeyDown={aoTeclarNoCampo}
            onBlur={() => {
              if (!fechando.current) confirmar();
            }}
          />
          <span id={idDoContador} className="configuracoes__contador">
            {contadorDoCampo(digitado)}
          </span>
        </span>
        {/* Região viva: o erro é anunciado quando aparece (e o campo o tem na descrição). */}
        <p id={idDoErro} className="configuracoes__erro" aria-live="assertive">
          {erro}
        </p>
      </div>

      <div className="configuracoes__campo">
        <span id={idDaCor} className="configuracoes__rotulo">
          {ROTULO_COR}
        </span>
        <div role="radiogroup" aria-labelledby={idDaCor} className="configuracoes__cores" onKeyDown={aoTeclarNasCores}>
          {CORES_DE_PROJETO.map((cor) => {
            const escolhida = cor === projeto.cor;
            return (
              <Tooltip key={cor} texto={PALETA[cor].nome} descricao="">
                <button
                  ref={(botao) => {
                    if (botao) botoesDeCor.current.set(cor, botao);
                    else botoesDeCor.current.delete(cor);
                  }}
                  type="button"
                  role="radio"
                  className="opcao-de-cor"
                  data-cor={cor}
                  data-em-uso={(!escolhida && coresEmUso.has(cor)) || undefined}
                  aria-label={PALETA[cor].nome}
                  aria-checked={escolhida}
                  tabIndex={escolhida ? 0 : -1}
                  onClick={() => escolherCor(cor)}
                >
                  {escolhida && <span aria-hidden="true">✓</span>}
                </button>
              </Tooltip>
            );
          })}
        </div>
      </div>

      <TemaDoProjeto projeto={projeto} />

      <TaskNaBranch projetoId={projeto.id} />

      <InterruptorDeConfianca projeto={projeto} />

      <div className="dialogo__acoes">
        <button type="button" className="botao" onClick={fechar}>
          {FECHAR}
        </button>
      </div>
    </Dialogo>
  );
}
