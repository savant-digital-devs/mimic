import { useEffect, useId, useLayoutEffect, useRef, useState, type ChangeEvent } from 'react';
import type { CorDeProjeto } from '../../compartilhado/projetos/cores';
import type { TemaDoProjeto } from '../../compartilhado/projetos/interface-do-projeto';
import { validarNome } from '../../compartilhado/projetos/regras';
import {
  apoioDoPerfil,
  CANCELAR,
  CANCELAR_A_PROCURA,
  CRIAR,
  DESCARTAR,
  DESCARTAR_O_NOVO_WORKSPACE,
  DESMARCAR_TODOS,
  falhaAoAdicionarProjeto,
  falhaAoCriarWorkspace,
  foraDeAnalise,
  MARCA_DE_OBRIGATORIO,
  MARCAR_TODOS,
  nenhumPerfilEm,
  NOME_DO_WORKSPACE_OBRIGATORIO,
  NOVO_WORKSPACE,
  pastasPuladas,
  PERFIL_NENHUM,
  procuraParouEm,
  procurandoRepositorios,
  REPOSITORIOS,
  ROTULO_NOME_DO_WORKSPACE,
  ROTULO_PERFIL_DO_GIT,
} from '../../compartilhado/textos';
import { ICONE_PADRAO_DO_WORKSPACE, type IconeDeWorkspace } from '../../compartilhado/workspaces';
import { motivoDe, type Resultado } from '../../compartilhado/erros';
import { Dialogo } from '../comum/Dialogo';
import { Tooltip } from '../comum/Tooltip';
import { useEstadoDaLoja, useLoja } from '../estado/usar-loja';
import { focarProjetoAberto } from '../foco/abrir-projeto';
import { ajustarEntrada, contadorDoCampo, textoNoLugarDaQuebra } from '../projetos/campo-do-nome';
import { CampoDaCor, CampoDoIcone, CampoDoTema } from './CamposDoWorkspace';
import { corPadraoDoWorkspace, desmarcarTodos, marcarTodos, marcasIniciais, perfilPreSelecionado, situacaoDoItem, type ItemAchado, type PerfilParaEscolha } from './novo-workspace';
import '../projetos/configuracoes-do-projeto.css';
import './dialogos.css';

interface ProcuraPronta {
  resultadoId: string;
  itens: ItemAchado[];
  foraDeAnalise: number;
  pulados: number;
  parouNoTeto: boolean;
}

type EstadoDaProcura = { tipo: 'procurando'; pastas: number } | { tipo: 'pronta'; resultado: ProcuraPronta } | { tipo: 'parada'; pastas: number };

interface PerfisLidos {
  caminho: string;
  existe: boolean;
  perfis: PerfilParaEscolha[];
}

interface Propriedades {
  /** A pasta escolhida em "Abrir pasta…" (a procura é feita nela); `null` em "+" → "Novo workspace…" (workspace vazio). */
  escolhaId: string | null;
  /**
   * F-17 (R-17.7): a pasta escolhida vira o primeiro projeto do workspace (repositório sem outros dentro, ou pasta sem
   * repositório), sem procura: o nome dela é o padrão. "Criar" cria o workspace e adiciona a pasta a ele.
   */
  pasta?: { nome: string } | null;
  aoFechar(): void;
}

/**
 * O diálogo "Novo workspace" (F-17, R-17.9): 560 px, título e rodapé fixos e só o miolo rola, com o foco inicial no nome.
 * Nome (obrigatório, regras de R-07.3; padrão: o nome da pasta), ícone (grade da biblioteca embutida, padrão "pasta"), cor (as 8
 * de D-071, padrão pela regra de R-01.6 entre os workspaces), tema (com amostra) e o perfil do git (os válidos do `perfis.conf`
 * e "Nenhum"). Com a pasta escolhida, a procura de repositórios (R-17.8): o andamento e "Cancelar"; depois, a lista com "Marcar
 * todos" e "Desmarcar todos", "Mover de Geral" e "Já está no workspace <nome>". O perfil pré-selecionado acompanha as marcas até a
 * pessoa escolher à mão. "Criar" manda só o id do resultado e os índices marcados (D-050), uma vez; Esc com algo alterado
 * pergunta "Descartar o novo workspace?".
 */
export function DialogoNovoWorkspace({ escolhaId, pasta = null, aoFechar }: Propriedades) {
  const loja = useLoja();
  const { workspaces } = useEstadoDaLoja().projetos;
  /** A procura só vale para a pasta com repositórios; a pasta que vira projeto vai direto. */
  const procuraNaEscolha = pasta === null ? escolhaId : null;
  const idDoCampo = useId();
  const idDoContador = useId();
  const idDoErro = useId();
  const idDoPerfil = useId();
  const idDoApoio = useId();
  const idDaLista = useId();
  const campo = useRef<HTMLInputElement>(null);
  const cancelarDescarte = useRef<HTMLButtonElement>(null);
  // Quem tinha o foco antes do diálogo (lido antes de o diálogo, filho, tomar o foco): recebe-o de volta ao fechar.
  const [origem] = useState<HTMLElement | null>(() => (document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null));
  /** Criou com a pasta como projeto: o foco vai à árvore dele, não à origem. */
  const focoNoProjeto = useRef(false);

  const [nome, setNome] = useState(() => (pasta === null ? '' : ajustarEntrada('', pasta.nome).valor));
  const nomeDigitado = useRef(false);
  const [erro, setErro] = useState<string | null>(null);
  const cursor = useRef<number | null>(null);
  const [ajustes, setAjustes] = useState(0);
  const [icone, setIcone] = useState<IconeDeWorkspace>(ICONE_PADRAO_DO_WORKSPACE);
  const [cor, setCor] = useState<CorDeProjeto>(() => corPadraoDoWorkspace(workspaces));
  const [tema, setTema] = useState<TemaDoProjeto>('padrao');
  const [perfis, setPerfis] = useState<PerfisLidos | null>(null);
  const [perfilAMao, setPerfilAMao] = useState<{ nome: string | null } | null>(null);
  const [procura, setProcura] = useState<EstadoDaProcura | null>(procuraNaEscolha === null ? null : { tipo: 'procurando', pastas: 0 });
  const [marcas, setMarcas] = useState<boolean[]>([]);
  const [criando, setCriando] = useState(false);
  /** O principal recusou "Criar" (ou o canal falhou): a mensagem fica no diálogo até a próxima tentativa. */
  const [falhaAoCriar, setFalhaAoCriar] = useState<string | null>(null);
  const criandoAgora = useRef(false);
  const [confirmando, setConfirmando] = useState(false);
  /** A pessoa mudou algo (nome, ícone, cor, tema, perfil ou marcas): Esc pergunta antes de descartar. */
  const alterado = useRef(false);
  /** As pastas olhadas no último andamento: "A procura parou em <n> pastas" no teto ou no "Cancelar". */
  const ultimoAndamento = useRef(0);

  // R-17.14: os perfis são relidos ao abrir o diálogo.
  useEffect(() => {
    let vivo = true;
    void window.mimic.perfis.listar({}).then(
      (resposta) => {
        if (vivo && resposta.ok) setPerfis(resposta.valor);
      },
      () => undefined,
    );
    return () => {
      vivo = false;
    };
  }, []);

  // R-17.8: a procura na pasta escolhida, com o andamento; sair da tela durante a procura a cancela.
  useEffect(() => {
    if (procuraNaEscolha === null) return;
    let vivo = true;
    let terminou = false;
    const desligar = window.mimic.aoEvento.pastas.progresso((andamento) => {
      if (!vivo || andamento.escolhaId !== procuraNaEscolha) return;
      ultimoAndamento.current = andamento.pastas;
      setProcura((atual) => (atual?.tipo === 'procurando' ? { tipo: 'procurando', pastas: andamento.pastas } : atual));
    });
    void window.mimic.pastas.procurar({ escolhaId: procuraNaEscolha }).then(
      (resposta) => {
        terminou = true;
        if (!vivo) return;
        if (!resposta.ok || resposta.valor === null) {
          setProcura((atual) => ({ tipo: 'parada', pastas: atual?.tipo === 'procurando' ? atual.pastas : 0 }));
          return;
        }
        const { nome: daPasta, ...resultado } = resposta.valor;
        setProcura({ tipo: 'pronta', resultado });
        setMarcas(marcasIniciais(resultado.itens));
        if (!nomeDigitado.current) setNome(ajustarEntrada('', daPasta).valor);
      },
      () => {
        terminou = true;
        if (vivo) setProcura({ tipo: 'parada', pastas: 0 });
      },
    );
    return () => {
      vivo = false;
      desligar();
      if (!terminou) void window.mimic.pastas.cancelarProcura({ escolhaId: procuraNaEscolha }).catch(() => undefined);
    };
  }, [procuraNaEscolha]);

  // Quebra de linha no que entra vira texto limpo (como em "Nome de exibição", R-07.3).
  useEffect(() => {
    const elemento = campo.current;
    if (!elemento) return;
    const antesDeEntrar = (evento: InputEvent) => {
      if (evento.isComposing) return;
      const limpo = textoNoLugarDaQuebra(evento.data ?? evento.dataTransfer?.getData('text/plain') ?? null);
      if (limpo === null) return;
      evento.preventDefault();
      document.execCommand('insertText', false, limpo);
    };
    elemento.addEventListener('beforeinput', antesDeEntrar);
    return () => elemento.removeEventListener('beforeinput', antesDeEntrar);
  }, []);

  useLayoutEffect(() => {
    if (cursor.current === null || !campo.current) return;
    campo.current.setSelectionRange(cursor.current, cursor.current);
    cursor.current = null;
  }, [nome, ajustes]);

  const itens = procura?.tipo === 'pronta' ? procura.resultado.itens : [];
  const listaDePerfis = perfis?.perfis ?? [];
  const perfil = perfilAMao !== null ? perfilAMao.nome : perfilPreSelecionado(itens, marcas, listaDePerfis);

  const alterar = () => {
    alterado.current = true;
  };

  const aoMudarNome = (evento: ChangeEvent<HTMLInputElement>) => {
    const bruto = evento.target.value;
    const ajustado = (evento.nativeEvent as InputEvent).isComposing ? { valor: bruto, cursor: bruto.length } : ajustarEntrada(nome, bruto);
    if (ajustado.valor !== bruto) {
      cursor.current = ajustado.cursor;
      setAjustes((n) => n + 1);
    }
    nomeDigitado.current = true;
    alterar();
    setNome(ajustado.valor);
    if (erro !== null && validarNome(ajustado.valor).ok) setErro(null);
  };

  const fechar = () => {
    if (criandoAgora.current) return;
    aoFechar();
  };

  const pedirParaFechar = () => {
    if (criandoAgora.current) return;
    if (alterado.current) setConfirmando(true);
    else fechar();
  };

  const mudarMarcas = (novas: boolean[]) => {
    alterar();
    setMarcas(novas);
  };

  const criar = () => {
    if (criandoAgora.current || procura?.tipo === 'procurando') return;
    const validado = validarNome(nome);
    if (!validado.ok) {
      setErro(validado.erro === 'vazio' ? NOME_DO_WORKSPACE_OBRIGATORIO : null);
      campo.current?.focus();
      return;
    }
    criandoAgora.current = true;
    setCriando(true);
    setFalhaAoCriar(null);
    const indices = marcas.flatMap((marcada, i) => (marcada ? [i] : []));
    const pronta = procura?.tipo === 'pronta' ? procura.resultado : null;
    const motivo = (resultado: Resultado<unknown> | null) => motivoDe(resultado === null || resultado.ok || resultado.erro.codigo === 'CONFLITO_DISCO' ? 'INESPERADO' : resultado.erro.codigo);
    void (async () => {
      let criado: Resultado<{ workspaceId: string }> | null;
      try {
        criado = await window.mimic.workspaces.criar({ nome: validado.nome, icone, cor, tema, perfil, ...(pronta ? { itens: { resultadoId: pronta.resultadoId, indices } } : {}) });
      } catch {
        criado = null;
      }
      if (criado === null || !criado.ok) {
        criandoAgora.current = false;
        setCriando(false);
        setFalhaAoCriar(falhaAoCriarWorkspace(motivo(criado)));
        return;
      }
      // R-17.7: a pasta escolhida vira o primeiro projeto do workspace novo (que o principal já ativou). Se não entrar, o
      // workspace fica vazio e o motivo aparece (a recusa de R-01.4 já saiu com o aviso do principal).
      if (pasta !== null && escolhaId !== null) {
        let adicionado: Resultado<{ projetoId: string } | null> | null;
        try {
          adicionado = await window.mimic.projetos.adicionarA({ escolhaId, workspaceId: criado.valor.workspaceId });
        } catch {
          adicionado = null;
        }
        if (adicionado === null || !adicionado.ok) loja.avisarErro(falhaAoAdicionarProjeto(motivo(adicionado)));
        else if (adicionado.valor !== null) {
          focoNoProjeto.current = true;
          focarProjetoAberto(loja, adicionado.valor.projetoId);
        }
      }
      criandoAgora.current = false;
      aoFechar();
    })();
  };

  const escolherIcone = (valor: IconeDeWorkspace) => {
    alterar();
    setIcone(valor);
  };
  const escolherCor = (valor: CorDeProjeto) => {
    alterar();
    setCor(valor);
  };
  const escolherTema = (valor: TemaDoProjeto) => {
    alterar();
    setTema(valor);
  };

  const pronta = procura?.tipo === 'pronta' ? procura.resultado : null;
  const descricaoDoCampo = erro === null ? idDoContador : `${idDoContador} ${idDoErro}`;

  return (
    <>
      <Dialogo titulo={NOVO_WORKSPACE} classe="dialogo--novo-workspace" focoInicial={campo} devolverFocoA={() => (focoNoProjeto.current ? null : origem)} aoFechar={pedirParaFechar}>
        <div className="novo-workspace__miolo">
          <div className="configuracoes__campo">
            <label htmlFor={idDoCampo} className="configuracoes__rotulo">
              {ROTULO_NOME_DO_WORKSPACE} <span aria-hidden="true">{MARCA_DE_OBRIGATORIO}</span>
            </label>
            <span className="configuracoes__entrada" data-invalido={erro !== null || undefined}>
              <input
                ref={campo}
                id={idDoCampo}
                type="text"
                className="configuracoes__texto"
                value={nome}
                spellCheck={false}
                autoComplete="off"
                aria-required="true"
                aria-invalid={erro !== null || undefined}
                aria-describedby={descricaoDoCampo}
                onChange={aoMudarNome}
                onKeyDown={(evento) => {
                  if (evento.key !== 'Enter' || evento.nativeEvent.isComposing) return;
                  evento.preventDefault();
                  criar();
                }}
              />
              <span id={idDoContador} className="configuracoes__contador">
                {contadorDoCampo(nome)}
              </span>
            </span>
            <p id={idDoErro} className="configuracoes__erro" aria-live="assertive">
              {erro}
            </p>
          </div>

          <CampoDoIcone valor={icone} aoEscolher={escolherIcone} />
          <CampoDaCor valor={cor} aoEscolher={escolherCor} />
          <CampoDoTema valor={tema} aoEscolher={escolherTema} />

          <div className="configuracoes__campo">
            <label htmlFor={idDoPerfil} className="configuracoes__rotulo">
              {ROTULO_PERFIL_DO_GIT}
            </label>
            <select
              id={idDoPerfil}
              className="novo-workspace__perfil"
              value={perfil ?? ''}
              aria-describedby={idDoApoio}
              onChange={(evento) => {
                alterar();
                setPerfilAMao({ nome: evento.target.value === '' ? null : evento.target.value });
              }}
            >
              <option value="">{PERFIL_NENHUM}</option>
              {listaDePerfis.map((p) => (
                <option key={p.nome} value={p.nome}>
                  {p.nome}
                </option>
              ))}
            </select>
            {perfis !== null && perfis.caminho !== '' && (
              <p id={idDoApoio} className="novo-workspace__apoio">
                {perfis.existe ? apoioDoPerfil(perfis.caminho) : nenhumPerfilEm(perfis.caminho)}
              </p>
            )}
          </div>

          {procura !== null && (
            <div className="configuracoes__campo" data-parte="procura">
              <span id={idDaLista} className="configuracoes__rotulo">
                {REPOSITORIOS}
              </span>
              {procura.tipo === 'procurando' && (
                <p className="novo-workspace__andamento" aria-live="polite">
                  <span className="indicador" aria-hidden="true" />
                  <span>{procurandoRepositorios(procura.pastas)}</span>
                  <button type="button" className="botao" aria-label={CANCELAR_A_PROCURA} onClick={() => {
                      if (procuraNaEscolha !== null) void window.mimic.pastas.cancelarProcura({ escolhaId: procuraNaEscolha }).catch(() => undefined);
                    }}>
                    {CANCELAR}
                  </button>
                </p>
              )}
              {procura.tipo === 'parada' && <p className="novo-workspace__apoio">{procuraParouEm(procura.pastas)}</p>}
              {pronta && (
                <>
                  {pronta.parouNoTeto && <p className="novo-workspace__apoio">{procuraParouEm(ultimoAndamento.current)}</p>}
                  <div className="novo-workspace__marcar">
                    <button type="button" className="botao" onClick={() => mudarMarcas(marcarTodos(pronta.itens))}>
                      {MARCAR_TODOS}
                    </button>
                    <button type="button" className="botao" onClick={() => mudarMarcas(desmarcarTodos(pronta.itens))}>
                      {DESMARCAR_TODOS}
                    </button>
                  </div>
                  <ul className="novo-workspace__lista" aria-labelledby={idDaLista}>
                    {pronta.itens.map((item, indice) => (
                      <ItemDaLista
                        key={`${indice}:${item.nome}`}
                        item={item}
                        situacao={situacaoDoItem(item, workspaces)}
                        marcado={marcas[indice] === true}
                        aoMudar={(marcado) => mudarMarcas(marcas.map((m, i) => (i === indice ? marcado : m)))}
                      />
                    ))}
                  </ul>
                  {pronta.foraDeAnalise > 0 && <p className="novo-workspace__apoio">{foraDeAnalise(pronta.foraDeAnalise)}</p>}
                  {pronta.pulados > 0 && <p className="novo-workspace__apoio">{pastasPuladas(pronta.pulados)}</p>}
                </>
              )}
            </div>
          )}
        </div>

        {falhaAoCriar !== null && (
          <p className="configuracoes__erro novo-workspace__falha" role="alert">
            {falhaAoCriar}
          </p>
        )}
        <div className="dialogo__acoes novo-workspace__rodape">
          {/* "Cancelar" faz o mesmo que Esc: sem alteração fecha; com alteração pergunta "Descartar o novo workspace?". */}
          <button type="button" className="botao" data-acao="cancelar" aria-disabled={criando || undefined} onClick={pedirParaFechar}>
            {CANCELAR}
          </button>
          <button
            type="button"
            className="botao botao--primario"
            aria-disabled={criando || procura?.tipo === 'procurando' || undefined}
            aria-busy={criando || undefined}
            onClick={criar}
          >
            {criando && <span className="indicador" aria-hidden="true" />}
            {CRIAR}
          </button>
        </div>
      </Dialogo>
      {confirmando && (
        <Dialogo titulo={DESCARTAR_O_NOVO_WORKSPACE} focoInicial={cancelarDescarte} devolverFocoA={() => campo.current} aoFechar={() => setConfirmando(false)}>
          <div className="dialogo__acoes">
            <button ref={cancelarDescarte} type="button" className="botao" onClick={() => setConfirmando(false)}>
              {CANCELAR}
            </button>
            <button
              type="button"
              className="botao" data-acao="descartar"
              onClick={() => {
                setConfirmando(false);
                fechar();
              }}
            >
              {DESCARTAR}
            </button>
          </div>
        </Dialogo>
      )}
    </>
  );
}

/** Um repositório achado: a caixa (nome falado: o nome da pasta), o `dono/repositório` e a situação, cortados com a dica inteira. */
function ItemDaLista({ item, situacao, marcado, aoMudar }: { item: ItemAchado; situacao: string | null; marcado: boolean; aoMudar(marcado: boolean): void }) {
  const idDoNome = useId();
  const idDoDetalhe = useId();
  const bloqueado = item.situacao === 'em-outro';
  const detalhes = [item.repositorio, situacao].filter((d): d is string => d !== null);
  return (
    <li className="novo-workspace__item" data-situacao={item.situacao}>
      <input type="checkbox" checked={marcado} disabled={bloqueado} aria-labelledby={idDoNome} aria-describedby={detalhes.length > 0 ? idDoDetalhe : undefined} onChange={(evento) => aoMudar(evento.target.checked)} />
      <Tooltip texto={item.nome} detalhes={detalhes} descricao="">
        <span className="novo-workspace__textos">
          <span id={idDoNome} className="novo-workspace__nome">
            {item.nome}
          </span>
          {detalhes.length > 0 && (
            <span id={idDoDetalhe} className="novo-workspace__detalhe">
              {detalhes.join(' · ')}
            </span>
          )}
        </span>
      </Tooltip>
    </li>
  );
}
