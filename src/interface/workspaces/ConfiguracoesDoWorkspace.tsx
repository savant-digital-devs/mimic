import { useEffect, useId, useLayoutEffect, useRef, useState, type ChangeEvent } from 'react';
import { motivoDe, type Resultado } from '../../compartilhado/erros';
import type { CorDeProjeto } from '../../compartilhado/projetos/cores';
import type { TemaDoProjeto } from '../../compartilhado/projetos/interface-do-projeto';
import { validarNome } from '../../compartilhado/projetos/regras';
import type { WorkspaceNaBarra } from '../../compartilhado/projetos/visao';
import {
  ADICIONAR_PASTA,
  apoioDoPerfil,
  CONFIGURACOES_DO_WORKSPACE,
  FECHAR,
  FECHAR_PROJETO,
  falhaAoAdicionarProjeto,
  falhaAoConfigurarWorkspace,
  falhaAoMoverProjeto,
  MARCA_DE_OBRIGATORIO,
  MOVER_PARA,
  NENHUM_PROJETO_NO_WORKSPACE,
  nenhumPerfilEm,
  NOME_DO_WORKSPACE_OBRIGATORIO,
  PERFIL_NENHUM,
  perfilNaoEncontrado,
  perfisNaoLidos,
  PROJETOS_DO_WORKSPACE,
  ROTULO_NOME_DO_WORKSPACE,
  ROTULO_PERFIL_DO_GIT,
} from '../../compartilhado/textos';
import type { IconeDeWorkspace } from '../../compartilhado/workspaces';
import { Dialogo } from '../comum/Dialogo';
import { useEstadoDaLoja, useLoja } from '../estado/usar-loja';
import { useAcoesDoProjeto } from '../projetos/acoes-do-projeto';
import { ajustarEntrada, contadorDoCampo, textoNoLugarDaQuebra } from '../projetos/campo-do-nome';
import { CampoDaCor, CampoDoIcone, CampoDoTema } from './CamposDoWorkspace';
import type { PerfilParaEscolha } from './novo-workspace';
import '../projetos/configuracoes-do-projeto.css';
import './dialogos.css';

interface PerfisLidos {
  caminho: string;
  existe: boolean;
  perfis: PerfilParaEscolha[];
}

interface Propriedades {
  workspace: WorkspaceNaBarra;
  /** Para onde o foco volta ao fechar (o botão do workspace, se ainda estiver na tela). */
  devolverFocoA(): HTMLElement | null;
  aoFechar(): void;
}

const motivoDoResultado = (resultado: Resultado<unknown> | null): string =>
  motivoDe(resultado === null || resultado.ok || resultado.erro.codigo === 'CONFLITO_DISCO' ? 'INESPERADO' : resultado.erro.codigo);

/** Chama o canal e devolve o resultado; canal que rejeita vira `null` (falha sem motivo do principal). */
async function chamar<T>(chamada: () => Promise<Resultado<T>>): Promise<Resultado<T> | null> {
  try {
    return await chamada();
  } catch {
    return null;
  }
}

/**
 * As configurações do workspace (F-17, R-17.10, CA-17.26), abertas pelo menu do botão do workspace: nome, ícone, cor e tema
 * valem na hora (cada mudança vai ao principal, que publica a visão nova; a coluna muda junto); o perfil do git (os válidos do
 * `perfis.conf`, relidos ao abrir; o do workspace que sumiu aparece como "Perfil <nome> não encontrado"); os projetos do workspace
 * com "Mover para…" (os outros workspaces) e "Fechar projeto" (pelas regras de fechamento de F-14); e "Adicionar pasta…", que
 * escolhe uma pasta e a adiciona a este workspace. Toda falha do principal aparece no diálogo.
 *
 * A confirmação do perfil de R-17.11 (gravar a identidade nos repositórios) está fora desta parte (D-313): o perfil escolhido
 * vale para a conta do `gh` dos terminais e do painel, como no "Novo workspace".
 */
export function ConfiguracoesDoWorkspace({ workspace, devolverFocoA, aoFechar }: Propriedades) {
  const loja = useLoja();
  const { projetos, workspaces } = useEstadoDaLoja().projetos;
  const acoes = useAcoesDoProjeto();
  const idDoCampo = useId();
  const idDoContador = useId();
  const idDoErro = useId();
  const idDoPerfil = useId();
  const idDoApoio = useId();
  const idDosProjetos = useId();
  const campo = useRef<HTMLInputElement>(null);
  const cursor = useRef<number | null>(null);
  const [ajustes, setAjustes] = useState(0);
  const [nome, setNome] = useState(workspace.nome);
  const [erroDoNome, setErroDoNome] = useState<string | null>(null);
  const [falha, setFalha] = useState<string | null>(null);
  const [perfis, setPerfis] = useState<PerfisLidos | null>(null);
  /** `perfis.listar` falhou: o motivo fica sob o campo (R-17.14), e o perfil atual continua escolhido. */
  const [falhaDosPerfis, setFalhaDosPerfis] = useState<string | null>(null);
  const [adicionando, setAdicionando] = useState(false);
  const adicionandoAgora = useRef(false);

  const doWorkspace = workspace.projetoIds.flatMap((id) => projetos.find((p) => p.id === id) ?? []);
  const outros = workspaces.filter((w) => w.id !== workspace.id);

  // R-17.14: os perfis são relidos ao abrir o diálogo de perfil.
  useEffect(() => {
    let vivo = true;
    void window.mimic.perfis.listar({}).then(
      (resposta) => {
        if (!vivo) return;
        if (resposta.ok) setPerfis(resposta.valor);
        else setFalhaDosPerfis(perfisNaoLidos(motivoDe(resposta.erro.codigo === 'CONFLITO_DISCO' ? 'INESPERADO' : resposta.erro.codigo)));
      },
      () => {
        if (vivo) setFalhaDosPerfis(perfisNaoLidos(motivoDe('INESPERADO')));
      },
    );
    return () => {
      vivo = false;
    };
  }, []);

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

  /** Uma mudança de nome, ícone, cor ou tema: vale na hora pelo principal; a falha fica à vista no diálogo. */
  const configurar = (parcial: { nome?: string; icone?: IconeDeWorkspace; cor?: CorDeProjeto; tema?: TemaDoProjeto }) => {
    setFalha(null);
    void chamar(() => window.mimic.workspaces.configurar({ workspaceId: workspace.id, ...parcial })).then((resposta) => {
      if (resposta === null || !resposta.ok) setFalha(falhaAoConfigurarWorkspace(motivoDoResultado(resposta)));
    });
  };

  const aoMudarNome = (evento: ChangeEvent<HTMLInputElement>) => {
    const bruto = evento.target.value;
    const ajustado = (evento.nativeEvent as InputEvent).isComposing ? { valor: bruto, cursor: bruto.length } : ajustarEntrada(nome, bruto);
    if (ajustado.valor !== bruto) {
      cursor.current = ajustado.cursor;
      setAjustes((n) => n + 1);
    }
    setNome(ajustado.valor);
    const validado = validarNome(ajustado.valor);
    if (!validado.ok) {
      setErroDoNome(validado.erro === 'vazio' ? NOME_DO_WORKSPACE_OBRIGATORIO : null);
      return;
    }
    setErroDoNome(null);
    if (validado.nome !== workspace.nome) configurar({ nome: validado.nome });
  };

  const mudarPerfil = (perfil: string | null) => {
    setFalha(null);
    void chamar(() => window.mimic.workspaces.definirPerfil({ workspaceId: workspace.id, perfil })).then((resposta) => {
      if (resposta === null || !resposta.ok) setFalha(falhaAoConfigurarWorkspace(motivoDoResultado(resposta)));
    });
  };

  // "Adicionar pasta…": a pasta escolhida entra neste workspace. A que contém repositórios vai ao "Novo workspace" com a procura
  // (o principal ainda não acrescenta o resultado de uma procura a um workspace existente); a raiz de um workspace aberto o ativa.
  const adicionarPasta = () => {
    if (adicionandoAgora.current) return;
    adicionandoAgora.current = true;
    setAdicionando(true);
    setFalha(null);
    void (async () => {
      try {
        const escolhida = await chamar(() => window.mimic.pastas.abrir({}));
        if (escolhida === null || !escolhida.ok) {
          setFalha(falhaAoAdicionarProjeto(motivoDoResultado(escolhida)));
          return;
        }
        const pasta = escolhida.valor;
        if (pasta === null || pasta.tipo === 'recusa') return;
        if (pasta.tipo === 'procura') {
          aoFechar();
          loja.abrirNovoWorkspace(pasta.escolhaId);
          return;
        }
        if (pasta.tipo === 'raiz-aberta') {
          aoFechar();
          await loja.ativarWorkspace(pasta.workspaceId);
          return;
        }
        const adicionado = await chamar(() => window.mimic.projetos.adicionarA({ escolhaId: pasta.escolhaId, workspaceId: workspace.id }));
        if (adicionado === null || !adicionado.ok) setFalha(falhaAoAdicionarProjeto(motivoDoResultado(adicionado)));
      } finally {
        adicionandoAgora.current = false;
        setAdicionando(false);
      }
    })();
  };

  const listaDePerfis = perfis?.perfis ?? [];
  const perfilSumiu = workspace.perfil !== null && perfis !== null && !listaDePerfis.some((p) => p.nome === workspace.perfil);
  const descricaoDoPerfil = [idDoApoio, perfilSumiu ? `${idDoApoio}-sumiu` : null].filter(Boolean).join(' ');

  return (
    <Dialogo titulo={CONFIGURACOES_DO_WORKSPACE} classe="dialogo--novo-workspace" focoInicial={campo} devolverFocoA={devolverFocoA} aoFechar={aoFechar}>
      <div className="novo-workspace__miolo" data-workspace-id={workspace.id}>
        <div className="configuracoes__campo">
          <label htmlFor={idDoCampo} className="configuracoes__rotulo">
            {ROTULO_NOME_DO_WORKSPACE} <span aria-hidden="true">{MARCA_DE_OBRIGATORIO}</span>
          </label>
          <span className="configuracoes__entrada" data-invalido={erroDoNome !== null || undefined}>
            <input
              ref={campo}
              id={idDoCampo}
              type="text"
              className="configuracoes__texto"
              value={nome}
              spellCheck={false}
              autoComplete="off"
              aria-required="true"
              aria-invalid={erroDoNome !== null || undefined}
              aria-describedby={erroDoNome === null ? idDoContador : `${idDoContador} ${idDoErro}`}
              onChange={aoMudarNome}
              onBlur={() => {
                // Vazio não vale: ao sair do campo, volta o nome que o workspace tem.
                if (!validarNome(nome).ok) {
                  setNome(workspace.nome);
                  setErroDoNome(null);
                }
              }}
            />
            <span id={idDoContador} className="configuracoes__contador">
              {contadorDoCampo(nome)}
            </span>
          </span>
          <p id={idDoErro} className="configuracoes__erro" aria-live="assertive">
            {erroDoNome}
          </p>
        </div>

        <CampoDoIcone valor={workspace.icone} aoEscolher={(icone) => icone !== workspace.icone && configurar({ icone })} />
        <CampoDaCor valor={workspace.cor} aoEscolher={(cor) => cor !== workspace.cor && configurar({ cor })} />
        <CampoDoTema valor={workspace.tema} aoEscolher={(tema) => tema !== workspace.tema && configurar({ tema })} />

        <div className="configuracoes__campo">
          <label htmlFor={idDoPerfil} className="configuracoes__rotulo">
            {ROTULO_PERFIL_DO_GIT}
          </label>
          <select id={idDoPerfil} className="novo-workspace__perfil" value={workspace.perfil ?? ''} aria-describedby={descricaoDoPerfil} onChange={(evento) => mudarPerfil(evento.target.value === '' ? null : evento.target.value)}>
            <option value="">{PERFIL_NENHUM}</option>
            {perfilSumiu && workspace.perfil !== null && (
              <option value={workspace.perfil} disabled>
                {workspace.perfil}
              </option>
            )}
            {/* Enquanto a lista não chega (ou se a leitura falhou), o perfil atual continua o escolhido, nunca "Nenhum". */}
            {perfis === null && workspace.perfil !== null && <option value={workspace.perfil}>{workspace.perfil}</option>}
            {listaDePerfis.map((p) => (
              <option key={p.nome} value={p.nome}>
                {p.nome}
              </option>
            ))}
          </select>
          {perfilSumiu && workspace.perfil !== null && (
            <p id={`${idDoApoio}-sumiu`} className="configuracoes__erro">
              {perfilNaoEncontrado(workspace.perfil)}
            </p>
          )}
          {falhaDosPerfis !== null && (
            <p className="configuracoes__erro" role="alert">
              {falhaDosPerfis}
            </p>
          )}
          {perfis !== null && perfis.caminho !== '' && (
            <p id={idDoApoio} className="novo-workspace__apoio">
              {perfis.existe ? apoioDoPerfil(perfis.caminho) : nenhumPerfilEm(perfis.caminho)}
            </p>
          )}
        </div>

        <div className="configuracoes__campo">
          <span id={idDosProjetos} className="configuracoes__rotulo">
            {PROJETOS_DO_WORKSPACE}
          </span>
          {doWorkspace.length === 0 ? (
            <p className="novo-workspace__apoio">{NENHUM_PROJETO_NO_WORKSPACE}</p>
          ) : (
            <ul className="configuracoes-do-workspace__projetos" aria-labelledby={idDosProjetos}>
              {doWorkspace.map((projeto) => (
                <li key={projeto.id} className="configuracoes-do-workspace__projeto" data-projeto-id={projeto.id} data-cor={projeto.cor}>
                  <span className="adicionar-a__marca" aria-hidden="true" />
                  <span className="configuracoes-do-workspace__nome">{projeto.nome}</span>
                  {outros.length > 0 && (
                    // Dentro do diálogo modal o menu desenhado (fora do <dialog>) ficaria inerte: a lista dos outros workspaces é
                    // uma caixa de escolha, com "Mover para…" como rótulo e primeira opção.
                    <select
                      className="novo-workspace__perfil"
                      aria-label={`${MOVER_PARA} ${projeto.nome}`}
                      value=""
                      onChange={(evento) => {
                        const destino = evento.target.value;
                        if (destino === '') return;
                        setFalha(null);
                        void chamar(() => window.mimic.projetos.moverPara({ projetoId: projeto.id, workspaceId: destino })).then((resposta) => {
                          if (resposta === null || !resposta.ok) setFalha(falhaAoMoverProjeto(motivoDoResultado(resposta)));
                        });
                      }}
                    >
                      <option value="">{MOVER_PARA}</option>
                      {outros.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.nome}
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    type="button"
                    className="botao"
                    aria-label={`${FECHAR_PROJETO} ${projeto.nome}`}
                    onClick={() => {
                      // As regras de F-14 (aba suja, terminal em execução) perguntam antes; a falha do principal vira aviso no
                      // coordenador do fechamento (fonte-do-fechamento.ts).
                      void acoes.fechar(projeto.id);
                    }}
                  >
                    {FECHAR_PROJETO}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div>
            <button type="button" className="botao" data-acao="adicionar-pasta" aria-disabled={adicionando || undefined} aria-busy={adicionando || undefined} onClick={adicionarPasta}>
              {adicionando && <span className="indicador" aria-hidden="true" />}
              {ADICIONAR_PASTA}
            </button>
          </div>
        </div>
      </div>
      {falha !== null && (
        <p className="configuracoes__erro novo-workspace__falha" role="alert">
          {falha}
        </p>
      )}
      <div className="dialogo__acoes novo-workspace__rodape">
        <button type="button" className="botao botao--primario" data-acao="fechar" onClick={aoFechar}>
          {FECHAR}
        </button>
      </div>
    </Dialogo>
  );
}
