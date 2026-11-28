import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { SO_ESTE_PROJETO } from '../../compartilhado/textos';
import { OrganogramaDasEquipes } from './OrganogramaDasEquipes';
import { useEstadoDaLoja } from '../estado/usar-loja';
import { CoroaDoKaiser } from '../kaiser/CoroaDoKaiser';
import {
  adicionarAoContexto,
  adicionarResponsabilidade,
  alternarFerramenta,
  avisosDoArquivo,
  caminhoDoArquivo,
  classificarLinhasDoArquivo,
  contasDoModelo,
  FERRAMENTAS,
  filtrarPersonas,
  gerarArquivoDaPersona,
  GRUPOS_DE_FERRAMENTA,
  inicialDoNome,
  MATIZES,
  modeloPorId,
  MODELOS,
  novaPersona,
  PERSONAS_DE_EXEMPLO,
  removerDoContexto,
  removerResponsabilidade,
  resumoDasFerramentas,
  ROTULO_DO_RISCO,
  somenteLeitura,
  trocarModelo,
  type EscopoDaPersona,
  type Ferramenta,
  type FiltroDeEscopo,
  type IdDoModelo,
  type ListaDoContexto,
  type Matiz,
  type Persona,
} from './agentes-dados';
import { apagarPersona, carregarPersonas, gravarPersona } from './agentes-gravar';
import { portaDosArquivos } from './arquivos-do-claude';
import './agentes.css';

/*
 * A tela "Agentes e personas" (D-271): cada persona é um arquivo .claude/agents/<nome>.md de verdade, do projeto ou global.
 * A tela lê os arquivos ao abrir e ao trocar de projeto; as mudanças ficam pendentes até "Salvar".
 *
 * Modelo mental:
 * - O Kaiser é o agente master: orquestra e distribui o trabalho entre as personas.
 * - Uma persona é um agente com nome, papel, monograma, modelo, conta usada, o que consegue fazer (ferramentas liberadas,
 *   cada uma liga e desliga), o contexto que enxerga (arquivos e pastas fixos, documentos, skills, workspaces e as
 *   instruções de sistema) e as responsabilidades que assume (por exemplo, revisar as PRs do back-end).
 * - No Claude Code, uma persona vira o arquivo .claude/agents/<nome>.md: frontmatter com name, description, tools e model,
 *   e o corpo com as instruções. O escopo decide onde ele mora: Global (~/.claude/agents, todas as pastas) ou Projeto
 *   (.claude/agents, só este projeto). A aba "Arquivo" mostra a prévia do que seria gerado.
 */

type IdDaAba = 'perfil' | 'pode-fazer' | 'contexto' | 'arquivo';

const ABAS: ReadonlyArray<{ id: IdDaAba; rotulo: string }> = [
  { id: 'perfil', rotulo: 'Perfil' },
  { id: 'pode-fazer', rotulo: 'Pode fazer' },
  { id: 'contexto', rotulo: 'Contexto' },
  { id: 'arquivo', rotulo: 'Arquivo' },
];

const FILTROS_DE_ESCOPO: ReadonlyArray<{ id: FiltroDeEscopo; rotulo: string }> = [
  { id: 'todos', rotulo: 'Todas' },
  { id: 'global', rotulo: 'Global' },
  { id: 'projeto', rotulo: 'Projeto' },
];

const ROTULO_DO_ESCOPO: Record<EscopoDaPersona, string> = { global: 'Global', projeto: 'Projeto' };

const ROTULO_DO_MATIZ: Record<Matiz, string> = {
  kaiser: 'Roxo do Kaiser',
  ceu: 'Azul',
  lilas: 'Lilás',
  menta: 'Verde',
  ambar: 'Âmbar',
  rosa: 'Rosa',
  turquesa: 'Turquesa',
  limao: 'Limão',
  cinza: 'Cinza',
};

const LISTAS_DO_CONTEXTO: ReadonlyArray<{ id: ListaDoContexto; titulo: string; dica: string; exemplo: string; vazio: string }> = [
  { id: 'arquivos', titulo: 'Arquivos e pastas fixos', dica: 'Sempre carregados no contexto da persona.', exemplo: 'src/interface/', vazio: 'Nenhum arquivo fixo. A persona procura o que precisar.' },
  { id: 'documentos', titulo: 'Documentos', dica: 'Material de referência fora do código.', exemplo: 'Guia de acessibilidade', vazio: 'Nenhum documento anexado.' },
  { id: 'skills', titulo: 'Skills', dica: 'Instruções reutilizáveis que ela carrega antes de trabalhar.', exemplo: 'code-review', vazio: 'Nenhuma skill. A persona trabalha só com as instruções.' },
  { id: 'workspaces', titulo: 'Workspaces e projetos', dica: 'Os projetos que ela enxerga.', exemplo: 'mimic', vazio: 'Nenhum workspace. Ela só enxerga o projeto aberto.' },
];

function Avatar({ nome, matiz, tamanho = 'normal' }: { nome: string; matiz: Matiz; tamanho?: 'normal' | 'grande' }) {
  return (
    <span className="avatar-agente" data-matiz={matiz} data-tamanho={tamanho} aria-hidden="true">
      {inicialDoNome(nome)}
    </span>
  );
}

function Selo({ children, tom }: { children: string; tom?: 'kaiser' | 'projeto' }) {
  return (
    <span className="selo-agente" data-tom={tom}>
      {children}
    </span>
  );
}

function CartaoDoKaiser({ totalDePersonas }: { totalDePersonas: number }) {
  return (
    <div className="cartao-kaiser-agentes">
      <span className="cartao-kaiser-agentes__coroa">
        <CoroaDoKaiser tamanho={20} />
      </span>
      <span className="cartao-kaiser-agentes__textos">
        <span className="cartao-kaiser-agentes__nome">
          Kaiser <Selo tom="kaiser">agente master</Selo>
        </span>
        <span className="cartao-kaiser-agentes__detalhe">
          Orquestra e distribui o trabalho entre {totalDePersonas} {totalDePersonas === 1 ? 'persona' : 'personas'}.
        </span>
      </span>
    </div>
  );
}

function ItemDaLista({ persona, escolhida, aoEscolher }: { persona: Persona; escolhida: boolean; aoEscolher: () => void }) {
  const { liberadas, total } = resumoDasFerramentas(persona);
  return (
    <li>
      <button type="button" className="item-agente" aria-current={escolhida ? 'true' : undefined} onClick={aoEscolher}>
        <Avatar nome={persona.nome} matiz={persona.matiz} />
        <span className="item-agente__textos">
          <span className="item-agente__nome">{persona.nome}</span>
          <span className="item-agente__papel">{persona.papel || 'Sem papel definido'}</span>
        </span>
        <span className="item-agente__meta">
          <span className="item-agente__escopo" data-escopo={persona.escopo}>
            {ROTULO_DO_ESCOPO[persona.escopo]}
          </span>
          <span className="item-agente__contagem" title={`${liberadas} de ${total} ferramentas liberadas`}>
            {liberadas}/{total}
          </span>
        </span>
      </button>
    </li>
  );
}

function ListaDePersonas({
  personas,
  totalDePersonas,
  idEscolhido,
  busca,
  escopo,
  aoBuscar,
  aoFiltrar,
  aoEscolher,
  aoCriar,
}: {
  personas: readonly Persona[];
  totalDePersonas: number;
  idEscolhido: string | null;
  busca: string;
  escopo: FiltroDeEscopo;
  aoBuscar: (busca: string) => void;
  aoFiltrar: (escopo: FiltroDeEscopo) => void;
  aoEscolher: (id: string) => void;
  aoCriar: () => void;
}) {
  return (
    <aside className="lista-agentes" aria-label="Personas">
      <div className="lista-agentes__topo">
        <input
          className="tela-agentes__campo"
          type="search"
          placeholder="Buscar persona"
          aria-label="Buscar persona"
          value={busca}
          onChange={(evento) => aoBuscar(evento.target.value)}
        />
        <div className="segmentos-agentes" role="group" aria-label="Escopo">
          {FILTROS_DE_ESCOPO.map((filtro) => (
            <button key={filtro.id} type="button" className="segmentos-agentes__botao" aria-pressed={escopo === filtro.id} onClick={() => aoFiltrar(filtro.id)}>
              {filtro.rotulo}
            </button>
          ))}
        </div>
        <button type="button" className="botao botao--primario lista-agentes__nova" onClick={aoCriar}>
          Nova persona
        </button>
      </div>
      <div className="lista-agentes__rolagem">
        <CartaoDoKaiser totalDePersonas={totalDePersonas} />
        {personas.length > 0 ? (
          <ul className="lista-agentes__itens">
            {personas.map((persona) => (
              <ItemDaLista key={persona.id} persona={persona} escolhida={persona.id === idEscolhido} aoEscolher={() => aoEscolher(persona.id)} />
            ))}
          </ul>
        ) : (
          <p className="lista-agentes__vazio" role="status">
            {totalDePersonas === 0 ? 'Nenhuma persona ainda. Crie a primeira em "Nova persona".' : 'Nenhuma persona com esse filtro.'}
          </p>
        )}
      </div>
    </aside>
  );
}

function Campo({ rotulo, dica, children }: { rotulo: string; dica?: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className="campo-agente">
      <label className="campo-agente__rotulo" htmlFor={id}>
        {rotulo}
      </label>
      {children(id)}
      {dica && <p className="campo-agente__dica">{dica}</p>}
    </div>
  );
}

function ListaEditavel({
  titulo,
  dica,
  exemplo,
  vazio,
  itens,
  aoAdicionar,
  aoRemover,
}: {
  titulo: string;
  dica: string;
  exemplo: string;
  vazio: string;
  itens: readonly string[];
  aoAdicionar: (valor: string) => void;
  aoRemover: (valor: string) => void;
}) {
  const [rascunho, setRascunho] = useState('');
  const idDoTitulo = useId();
  const adicionar = () => {
    if (!rascunho.trim()) return;
    aoAdicionar(rascunho);
    setRascunho('');
  };
  return (
    <section className="lista-editavel" aria-labelledby={idDoTitulo}>
      <header className="lista-editavel__topo">
        <h3 className="lista-editavel__titulo" id={idDoTitulo}>
          {titulo}
          <span className="lista-editavel__contagem">{itens.length}</span>
        </h3>
        <p className="lista-editavel__dica">{dica}</p>
      </header>
      {itens.length > 0 ? (
        <ul className="lista-editavel__itens">
          {itens.map((item) => (
            <li key={item} className="lista-editavel__item">
              <span className="lista-editavel__texto">{item}</span>
              <button type="button" className="lista-editavel__remover" aria-label={`Remover ${item} de ${titulo}`} title="Remover" onClick={() => aoRemover(item)}>
                ×
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="lista-editavel__vazio">{vazio}</p>
      )}
      <form
        className="lista-editavel__novo"
        onSubmit={(evento) => {
          evento.preventDefault();
          adicionar();
        }}
      >
        <input className="tela-agentes__campo" placeholder={`Ex.: ${exemplo}`} aria-label={`Adicionar em ${titulo}`} value={rascunho} onChange={(evento) => setRascunho(evento.target.value)} />
        <button type="submit" className="botao" disabled={!rascunho.trim()}>
          Adicionar
        </button>
      </form>
    </section>
  );
}

function AbaPerfil({ persona, aoMudar }: { persona: Persona; aoMudar: (persona: Persona) => void }) {
  const contas = contasDoModelo(persona.modelo);
  const nomeDoGrupo = useId();
  return (
    <div className="aba-agente">
      <div className="aba-agente__grade">
        <Campo rotulo="Nome">
          {(id) => <input id={id} className="tela-agentes__campo" value={persona.nome} onChange={(evento) => aoMudar({ ...persona, nome: evento.target.value })} />}
        </Campo>
        <Campo rotulo="Papel" dica="Uma frase: o que ela é no time.">
          {(id) => <input id={id} className="tela-agentes__campo" value={persona.papel} placeholder="Ex.: Revisão de back-end" onChange={(evento) => aoMudar({ ...persona, papel: evento.target.value })} />}
        </Campo>
      </div>

      <Campo rotulo="Quando o Kaiser deve acioná-la" dica="Vira o campo description do arquivo. É com ele que o agente é escolhido para uma tarefa.">
        {(id) => <textarea id={id} className="tela-agentes__campo tela-agentes__campo--area" rows={3} value={persona.descricao} onChange={(evento) => aoMudar({ ...persona, descricao: evento.target.value })} />}
      </Campo>

      <div className="aba-agente__grade">
        <Campo rotulo="Modelo">
          {(id) => (
            <select id={id} className="tela-agentes__campo" value={persona.modelo} onChange={(evento) => aoMudar(trocarModelo(persona, evento.target.value as IdDoModelo))}>
              {MODELOS.map((modelo) => (
                <option key={modelo.id} value={modelo.id}>
                  {modelo.rotulo}
                </option>
              ))}
            </select>
          )}
        </Campo>
        <Campo rotulo="Conta usada" dica="Só aparecem as contas do mesmo fornecedor do modelo.">
          {(id) => (
            <select id={id} className="tela-agentes__campo" value={persona.conta} onChange={(evento) => aoMudar({ ...persona, conta: evento.target.value })}>
              {contas.map((conta) => (
                <option key={conta} value={conta}>
                  {conta}
                </option>
              ))}
            </select>
          )}
        </Campo>
      </div>

      <fieldset className="grupo-escopo">
        <legend className="campo-agente__rotulo">Escopo</legend>
        <div className="grupo-escopo__opcoes">
          {(['global', 'projeto'] as const).map((escopo) => (
            <label key={escopo} className="opcao-escopo" data-marcada={persona.escopo === escopo}>
              <input type="radio" name={nomeDoGrupo} value={escopo} checked={persona.escopo === escopo} onChange={() => aoMudar({ ...persona, escopo })} />
              <span className="opcao-escopo__textos">
                <span className="opcao-escopo__titulo">{ROTULO_DO_ESCOPO[escopo]}</span>
                <span className="opcao-escopo__detalhe">{escopo === 'global' ? 'Todas as pastas do computador.' : `${SO_ESTE_PROJETO}.`}</span>
                <code className="opcao-escopo__caminho">{escopo === 'global' ? '~/.claude/agents' : '.claude/agents'}</code>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="grupo-cor">
        <legend className="campo-agente__rotulo">Cor do monograma</legend>
        <div className="grupo-cor__opcoes">
          {MATIZES.map((matiz) => (
            <button
              key={matiz}
              type="button"
              className="amostra-agente"
              data-matiz={matiz}
              aria-pressed={persona.matiz === matiz}
              aria-label={ROTULO_DO_MATIZ[matiz]}
              title={ROTULO_DO_MATIZ[matiz]}
              onClick={() => aoMudar({ ...persona, matiz })}
            />
          ))}
        </div>
      </fieldset>

      <ListaEditavel
        titulo="Responsabilidades"
        dica="O que ela assume sozinha, sem o Kaiser precisar pedir."
        exemplo="Revisa PRs do back-end"
        vazio="Nenhuma responsabilidade. O Kaiser a aciona só por pedido."
        itens={persona.responsabilidades}
        aoAdicionar={(valor) => aoMudar(adicionarResponsabilidade(persona, valor))}
        aoRemover={(valor) => aoMudar(removerResponsabilidade(persona, valor))}
      />
    </div>
  );
}

function LinhaDeFerramenta({ ferramenta, liberada, aoAlternar }: { ferramenta: Ferramenta; liberada: boolean; aoAlternar: () => void }) {
  const idDoRotulo = useId();
  const idDaDescricao = useId();
  return (
    <li className="ferramenta-agente" data-liberada={liberada}>
      <span className="ferramenta-agente__textos">
        <span className="ferramenta-agente__nome" id={idDoRotulo}>
          {ferramenta.rotulo}
        </span>
        <span className="ferramenta-agente__descricao" id={idDaDescricao}>
          {ferramenta.descricao}
        </span>
      </span>
      <span className="ferramenta-agente__risco" data-risco={ferramenta.risco}>
        {ROTULO_DO_RISCO[ferramenta.risco]}
      </span>
      <button type="button" role="switch" aria-checked={liberada} aria-labelledby={idDoRotulo} aria-describedby={idDaDescricao} className="interruptor-agente" onClick={aoAlternar}>
        <span className="interruptor-agente__bolinha" />
      </button>
    </li>
  );
}

function AbaPodeFazer({ persona, aoMudar }: { persona: Persona; aoMudar: (persona: Persona) => void }) {
  const { liberadas, total } = resumoDasFerramentas(persona);
  return (
    <div className="aba-agente">
      <div className="resumo-ferramentas">
        <p className="resumo-ferramentas__texto" role="status">
          <strong>{liberadas}</strong> de {total} ferramentas liberadas para {persona.nome.trim() || 'esta persona'}.
        </p>
        <div className="resumo-ferramentas__acoes">
          <button type="button" className="botao" onClick={() => aoMudar(somenteLeitura(persona))}>
            Só leitura
          </button>
          <button type="button" className="botao" onClick={() => aoMudar({ ...persona, ferramentas: [] })} disabled={liberadas === 0}>
            Desligar tudo
          </button>
        </div>
      </div>
      {GRUPOS_DE_FERRAMENTA.map((grupo) => (
        <section key={grupo.id} className="grupo-ferramentas" aria-label={grupo.rotulo}>
          <h3 className="grupo-ferramentas__titulo">{grupo.rotulo}</h3>
          <ul className="grupo-ferramentas__itens">
            {FERRAMENTAS.filter((ferramenta) => ferramenta.grupo === grupo.id).map((ferramenta) => (
              <LinhaDeFerramenta key={ferramenta.id} ferramenta={ferramenta} liberada={persona.ferramentas.includes(ferramenta.id)} aoAlternar={() => aoMudar(alternarFerramenta(persona, ferramenta.id))} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function AbaContexto({ persona, aoMudar }: { persona: Persona; aoMudar: (persona: Persona) => void }) {
  return (
    <div className="aba-agente">
      <Campo rotulo="Instruções (prompt de sistema)" dica="O que a persona lê antes de cada tarefa. Vira o corpo do arquivo.">
        {(id) => <textarea id={id} className="tela-agentes__campo tela-agentes__campo--area tela-agentes__campo--codigo" rows={8} value={persona.instrucoes} onChange={(evento) => aoMudar({ ...persona, instrucoes: evento.target.value })} />}
      </Campo>
      {LISTAS_DO_CONTEXTO.map((lista) => (
        <ListaEditavel
          key={lista.id}
          titulo={lista.titulo}
          dica={lista.dica}
          exemplo={lista.exemplo}
          vazio={lista.vazio}
          itens={persona.contexto[lista.id]}
          aoAdicionar={(valor) => aoMudar(adicionarAoContexto(persona, lista.id, valor))}
          aoRemover={(valor) => aoMudar(removerDoContexto(persona, lista.id, valor))}
        />
      ))}
    </div>
  );
}

function AbaArquivo({ persona }: { persona: Persona }) {
  const [copiado, setCopiado] = useState(false);
  const temporizador = useRef<number | null>(null);
  const arquivo = useMemo(() => gerarArquivoDaPersona(persona), [persona]);
  const linhas = useMemo(() => classificarLinhasDoArquivo(arquivo), [arquivo]);
  const avisos = avisosDoArquivo(persona);

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(arquivo);
      setCopiado(true);
    } catch {
      setCopiado(false);
      return;
    }
    if (temporizador.current !== null) window.clearTimeout(temporizador.current);
    temporizador.current = window.setTimeout(() => setCopiado(false), 1800);
  };

  return (
    <div className="aba-agente">
      <div className="arquivo-agente__topo">
        <div className="arquivo-agente__caminho">
          <span className="arquivo-agente__rotulo">{persona.arquivo ? 'Gravado em' : 'Será gravado em'}</span>
          <code className="arquivo-agente__valor">{caminhoDoArquivo(persona)}</code>
        </div>
        <Selo tom={persona.escopo === 'projeto' ? 'projeto' : undefined}>{ROTULO_DO_ESCOPO[persona.escopo]}</Selo>
        <button type="button" className="botao" onClick={copiar}>
          {copiado ? 'Copiado' : 'Copiar'}
        </button>
        <span className="arquivo-agente__aviso-de-copia" role="status">
          {copiado ? 'Arquivo copiado para a área de transferência.' : ''}
        </span>
      </div>
      {avisos.length > 0 && (
        <ul className="avisos-agente" aria-label="Avisos sobre o arquivo">
          {avisos.map((aviso) => (
            <li key={aviso} className="avisos-agente__item">
              {aviso}
            </li>
          ))}
        </ul>
      )}
      <pre className="codigo-agente" tabIndex={0} aria-label={`Prévia de ${caminhoDoArquivo(persona)}`}>
        <code>
          {linhas.map((linha) => (
            <span key={linha.numero} className="codigo-agente__linha" data-tipo={linha.tipo}>
              <span className="codigo-agente__numero" aria-hidden="true">
                {linha.numero}
              </span>
              {linha.tipo === 'chave' ? (
                <span className="codigo-agente__texto">
                  <span className="codigo-agente__chave">{linha.chave}</span>
                  <span className="codigo-agente__separador">: </span>
                  <span className="codigo-agente__valor">{linha.texto}</span>
                </span>
              ) : (
                <span className="codigo-agente__texto">{linha.texto || ' '}</span>
              )}
            </span>
          ))}
        </code>
      </pre>
      <p className="arquivo-agente__rodape">
        {persona.arquivo ? 'O Claude Code já enxerga esta persona. As mudanças valem depois de Salvar.' : 'Ainda não salva: ao Salvar, o Claude Code passa a enxergar a persona.'}
      </p>
    </div>
  );
}

interface AcoesDoArquivo {
  sujo: boolean;
  salvando: boolean;
  aoSalvar: () => void;
  aoDescartar: () => void;
}

function DetalheDaPersona({ persona, aoMudar, aoExcluir, arquivo }: { persona: Persona; aoMudar: (persona: Persona) => void; aoExcluir: () => void; arquivo: AcoesDoArquivo }) {
  const [aba, setAba] = useState<IdDaAba>('perfil');
  const [confirmandoExclusao, setConfirmandoExclusao] = useState(false);
  const idBase = useId();
  const idDaAba = (id: IdDaAba) => `${idBase}-aba-${id}`;
  const idDoPainel = (id: IdDaAba) => `${idBase}-painel-${id}`;
  const modelo = modeloPorId(persona.modelo);

  const moverEntreAbas = (evento: KeyboardEvent<HTMLButtonElement>) => {
    const indice = ABAS.findIndex((a) => a.id === aba);
    const destino =
      evento.key === 'ArrowRight' ? (indice + 1) % ABAS.length : evento.key === 'ArrowLeft' ? (indice - 1 + ABAS.length) % ABAS.length : evento.key === 'Home' ? 0 : evento.key === 'End' ? ABAS.length - 1 : -1;
    const alvo = ABAS[destino];
    if (!alvo) return;
    evento.preventDefault();
    setAba(alvo.id);
    document.getElementById(idDaAba(alvo.id))?.focus();
  };

  return (
    <section className="detalhe-agente" aria-label={`Persona ${persona.nome}`}>
      <header className="detalhe-agente__cabecalho">
        <Avatar nome={persona.nome} matiz={persona.matiz} tamanho="grande" />
        <div className="detalhe-agente__titulos">
          <h2 className="detalhe-agente__nome">{persona.nome.trim() || 'Sem nome'}</h2>
          <p className="detalhe-agente__papel">{persona.papel || 'Sem papel definido'}</p>
          <div className="detalhe-agente__selos">
            <Selo>{modelo.rotulo}</Selo>
            <Selo>{persona.conta}</Selo>
            <Selo tom={persona.escopo === 'projeto' ? 'projeto' : undefined}>{ROTULO_DO_ESCOPO[persona.escopo]}</Selo>
          </div>
        </div>
        <div className="detalhe-agente__acoes">
          {arquivo.sujo && (
            <button type="button" className="botao botao--primario" onClick={arquivo.aoSalvar} disabled={arquivo.salvando}>
              {arquivo.salvando ? 'Salvando…' : 'Salvar'}
            </button>
          )}
          {arquivo.sujo && persona.arquivo && (
            <button type="button" className="botao" onClick={arquivo.aoDescartar} disabled={arquivo.salvando}>
              Descartar
            </button>
          )}
          {confirmandoExclusao ? (
            <>
              <button type="button" className="botao botao--perigo" onClick={aoExcluir}>
                Confirmar exclusão
              </button>
              <button type="button" className="botao" onClick={() => setConfirmandoExclusao(false)}>
                Cancelar
              </button>
            </>
          ) : (
            <button type="button" className="botao" onClick={() => setConfirmandoExclusao(true)}>
              Excluir
            </button>
          )}
        </div>
      </header>

      <div className="abas-agente" role="tablist" aria-label="Seções da persona">
        {ABAS.map((a) => (
          <button
            key={a.id}
            id={idDaAba(a.id)}
            type="button"
            role="tab"
            className="abas-agente__aba"
            aria-selected={aba === a.id}
            aria-controls={idDoPainel(a.id)}
            tabIndex={aba === a.id ? 0 : -1}
            onClick={() => setAba(a.id)}
            onKeyDown={moverEntreAbas}
          >
            {a.rotulo}
          </button>
        ))}
      </div>

      <div className="detalhe-agente__painel" role="tabpanel" id={idDoPainel(aba)} aria-labelledby={idDaAba(aba)}>
        {aba === 'perfil' && <AbaPerfil persona={persona} aoMudar={aoMudar} />}
        {aba === 'pode-fazer' && <AbaPodeFazer persona={persona} aoMudar={aoMudar} />}
        {aba === 'contexto' && <AbaContexto persona={persona} aoMudar={aoMudar} />}
        {aba === 'arquivo' && <AbaArquivo persona={persona} />}
      </div>
    </section>
  );
}

function SemPersonaEscolhida({ aoCriar, aoCriarTime, salvando }: { aoCriar: () => void; aoCriarTime?: (() => void) | undefined; salvando: boolean }) {
  return (
    <section className="detalhe-agente detalhe-agente--vazio" aria-label="Nenhuma persona escolhida">
      <CoroaDoKaiser tamanho={36} />
      <h2 className="detalhe-agente__vazio-titulo">Escolha uma persona</h2>
      <p className="detalhe-agente__vazio-texto">Escolha uma persona na lista para ver o que ela pode fazer e o que ela enxerga, ou crie uma nova.</p>
      <div className="detalhe-agente__acoes">
        {aoCriarTime && (
          <button type="button" className="botao botao--primario" onClick={aoCriarTime} disabled={salvando}>
            {salvando ? 'Criando…' : 'Criar o time (Ragnar, Lagertha, Rollo, Floki, Bjorn e Ivar)'}
          </button>
        )}
        <button type="button" className={aoCriarTime ? 'botao' : 'botao botao--primario'} onClick={aoCriar}>
          Nova persona
        </button>
      </div>
    </section>
  );
}

/** A tela de agentes e personas (o time do Kaiser) na área principal, no lugar do editor e do terminal. */
export function TelaDeAgentes() {
  const { projetos } = useEstadoDaLoja();
  const projetoId = projetos.ativoId;
  const porta = useMemo(() => portaDosArquivos(), []);
  const [personas, setPersonas] = useState<readonly Persona[]>([]);
  const [originais, setOriginais] = useState<ReadonlyMap<string, Persona>>(new Map());
  const [estado, setEstado] = useState<'carregando' | 'pronto' | 'falhou'>('carregando');
  const [idEscolhido, setIdEscolhido] = useState<string | null>(null);
  const [busca, setBusca] = useState('');
  const [escopo, setEscopo] = useState<FiltroDeEscopo>('todos');
  const [salvando, setSalvando] = useState(false);
  const [mensagem, setMensagem] = useState<{ tom: 'erro' | 'ok'; texto: string } | null>(null);
  // D-287: a aba abre no organograma das equipes; o editor de personas fica a um clique.
  const [visao, setVisao] = useState<'equipes' | 'personas'>('equipes');

  const carregar = useCallback(
    async (escolher?: string | null) => {
      const lidas = await carregarPersonas(porta, projetoId);
      if (lidas === null) {
        setEstado('falhou');
        return;
      }
      setPersonas(lidas);
      setOriginais(new Map(lidas.map((p) => [p.id, p])));
      setEstado('pronto');
      setIdEscolhido((atual) => {
        const alvo = escolher === undefined ? atual : escolher;
        return lidas.some((p) => p.id === alvo) ? alvo : (lidas[0]?.id ?? null);
      });
    },
    [porta, projetoId],
  );

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const visiveis = useMemo(() => filtrarPersonas(personas, busca, escopo), [personas, busca, escopo]);
  const escolhida = personas.find((persona) => persona.id === idEscolhido) ?? null;
  const globais = personas.filter((persona) => persona.escopo === 'global').length;
  const sujo = (persona: Persona) => !persona.arquivo || originais.get(persona.id) !== persona;

  const criar = () => {
    const nova = novaPersona(personas.map((persona) => persona.id));
    setPersonas([...personas, { ...nova, escopo: projetoId === null ? 'global' : nova.escopo }]);
    setBusca('');
    setEscopo('todos');
    setIdEscolhido(nova.id);
    setMensagem(null);
  };
  const atualizar = (persona: Persona) => setPersonas((atuais) => atuais.map((atual) => (atual.id === persona.id ? persona : atual)));

  const salvar = async (persona: Persona) => {
    setSalvando(true);
    const resultado = await gravarPersona(porta, projetoId, persona, personas);
    setSalvando(false);
    if (!resultado.ok) {
      setMensagem({ tom: 'erro', texto: resultado.motivo });
      return;
    }
    setMensagem({ tom: 'ok', texto: `${resultado.persona.nome} salva. O Claude Code já enxerga esta persona.` });
    const pendentes = personas.filter((p) => p.id !== persona.id && sujo(p));
    await carregar(resultado.persona.id);
    // O que ainda não foi salvo (outras personas novas ou editadas) continua pendente depois de reler o disco.
    if (pendentes.length > 0) setPersonas((lidas) => [...lidas.map((l) => pendentes.find((p) => p.id === l.id) ?? l), ...pendentes.filter((p) => !p.arquivo)]);
  };

  const descartar = (persona: Persona) => {
    const original = originais.get(persona.id);
    if (original) atualizar(original);
    setMensagem(null);
  };

  const excluir = async (persona: Persona) => {
    const resultado = await apagarPersona(porta, projetoId, persona);
    if (!resultado.ok) {
      setMensagem({ tom: 'erro', texto: resultado.motivo });
      return;
    }
    const restantes = personas.filter((p) => p.id !== persona.id);
    setPersonas(restantes);
    setIdEscolhido(restantes[0]?.id ?? null);
    setMensagem({ tom: 'ok', texto: `${persona.nome.trim() || 'Persona'} excluída.` });
  };

  /** Grava o time de exemplo (Ragnar, Lagertha, Rollo, Floki, Bjorn e Ivar) como arquivos de verdade. */
  const criarTime = async () => {
    setSalvando(true);
    const falhas: string[] = [];
    for (const exemplo of PERSONAS_DE_EXEMPLO) {
      const alvo: Persona = projetoId === null ? { ...exemplo, escopo: 'global' } : exemplo;
      const resultado = await gravarPersona(porta, projetoId, alvo, []);
      if (!resultado.ok) falhas.push(`${exemplo.nome}: ${resultado.motivo}`);
    }
    setSalvando(false);
    setMensagem(falhas.length === 0 ? { tom: 'ok', texto: `Time criado: ${PERSONAS_DE_EXEMPLO.length} personas gravadas.` } : { tom: 'erro', texto: falhas.join(' ') });
    await carregar(null);
  };

  const resumo =
    estado === 'carregando'
      ? 'Lendo as personas…'
      : `${personas.length} ${personas.length === 1 ? 'persona' : 'personas'}: ${globais} ${globais === 1 ? 'global' : 'globais'}, ${personas.length - globais} deste projeto.`;

  return (
    <section className="tela-agentes" aria-label="Agentes e personas">
      <header className="tela-agentes__cabecalho">
        <div className="tela-agentes__titulos">
          <h1 className="tela-agentes__titulo">Agentes e personas</h1>
          <p className="tela-agentes__subtitulo">Defina o que cada persona do Kaiser consegue fazer e o que ela enxerga. {resumo}</p>
        </div>
        <div className="tela-agentes__visoes" role="group" aria-label="Visão">
          <button type="button" className="tela-agentes__visao" aria-pressed={visao === 'equipes'} onClick={() => setVisao('equipes')}>
            Equipes
          </button>
          <button type="button" className="tela-agentes__visao" aria-pressed={visao === 'personas'} onClick={() => setVisao('personas')}>
            Editar personas
          </button>
        </div>
        <button type="button" className="botao" onClick={() => void carregar()} title="Ler de novo os arquivos .claude/agents">
          Recarregar
        </button>
      </header>
      {mensagem && (
        <p className="tela-agentes__mensagem" data-tom={mensagem.tom} role={mensagem.tom === 'erro' ? 'alert' : 'status'}>
          {mensagem.texto}
        </p>
      )}
      {estado === 'falhou' && (
        <p className="tela-agentes__mensagem" data-tom="erro" role="alert">
          Não deu para ler as personas.
        </p>
      )}
      {visao === 'equipes' && estado === 'pronto' && (
        <OrganogramaDasEquipes
          personas={personas}
          aoAbrir={(persona) => {
            setIdEscolhido(persona.id);
            setBusca('');
            setEscopo('todos');
            setVisao('personas');
          }}
        />
      )}
      <div className="tela-agentes__corpo" hidden={visao !== 'personas'}>
        <ListaDePersonas
          personas={visiveis}
          totalDePersonas={personas.length}
          idEscolhido={idEscolhido}
          busca={busca}
          escopo={escopo}
          aoBuscar={setBusca}
          aoFiltrar={setEscopo}
          aoEscolher={setIdEscolhido}
          aoCriar={criar}
        />
        {escolhida ? (
          <DetalheDaPersona
            key={escolhida.id}
            persona={escolhida}
            aoMudar={atualizar}
            aoExcluir={() => void excluir(escolhida)}
            arquivo={{ sujo: sujo(escolhida), salvando, aoSalvar: () => void salvar(escolhida), aoDescartar: () => descartar(escolhida) }}
          />
        ) : (
          <SemPersonaEscolhida aoCriar={criar} aoCriarTime={estado === 'pronto' && personas.length === 0 ? () => void criarTime() : undefined} salvando={salvando} />
        )}
      </div>
    </section>
  );
}
