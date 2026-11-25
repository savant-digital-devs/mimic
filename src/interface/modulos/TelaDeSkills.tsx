import { useCallback, useEffect, useId, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useEstadoDaLoja } from '../estado/usar-loja';
import { carregarPersonas } from './agentes-gravar';
import { portaDosArquivos, type EscopoDoArquivo } from './arquivos-do-claude';
import { apagarSkill, carregarSkills, gravarSkill } from './skills-gravar';
import {
  caminhoDaSkill,
  contarPorOrigem,
  criarSkill,
  filtrarSkills,
  montarSkillMd,
  ORIGENS,
  rotuloDaOrigem,
  rotuloDeUsos,
  validarNovaSkill,
  type ErrosDaNovaSkill,
  type FiltroDeOrigem,
  type OrigemDaSkill,
  type Skill,
} from './skills-dados';
import './skills.css';

const ORIGENS_DE_CRIACAO: ReadonlyArray<{ id: EscopoDoArquivo; rotulo: string }> = [
  { id: 'global', rotulo: 'Global (~/.claude/skills)' },
  { id: 'projeto', rotulo: 'Projeto (.claude/skills)' },
];

function EtiquetaDeOrigem({ origem }: { origem: OrigemDaSkill }) {
  return (
    <span className="skill-origem" data-origem={origem}>
      {rotuloDaOrigem(origem)}
    </span>
  );
}

function ListaDeSkills({ skills, selecionada, aoSelecionar }: { skills: readonly Skill[]; selecionada?: string; aoSelecionar: (nome: string) => void }) {
  if (skills.length === 0) {
    return (
      <div className="skills-vazio" role="status">
        <p className="skills-vazio__titulo">Nenhuma skill encontrada</p>
        <p className="skills-vazio__texto">Ajuste a busca ou o filtro de origem, ou crie uma skill nova.</p>
      </div>
    );
  }
  return (
    <ul className="skills-lista" aria-label="Skills">
      {skills.map((skill) => (
        <li key={skill.nome}>
          <button type="button" className="skill-item" aria-current={skill.nome === selecionada ? 'true' : undefined} onClick={() => aoSelecionar(skill.nome)}>
            <span className="skill-item__topo">
              <span className="skill-item__nome">{skill.nome}</span>
              <EtiquetaDeOrigem origem={skill.origem} />
            </span>
            <span className="skill-item__descricao">{skill.descricao}</span>
            <span className="skill-item__pe">
              <span className="skill-item__personas">{skill.personas.length > 0 ? skill.personas.join(' · ') : 'Nenhuma persona ainda'}</span>
              {skill.usos > 0 && <span className="skill-item__usos">{rotuloDeUsos(skill.usos)}</span>}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function DetalheDaSkill({ skill, ocupado, aoInstalar, aoApagar }: { skill: Skill; ocupado: boolean; aoInstalar: (escopo: EscopoDoArquivo) => void; aoApagar: () => void }) {
  const [confirmando, setConfirmando] = useState(false);
  return (
    <article className="skill-detalhe" aria-label={`Skill ${skill.nome}`}>
      <header className="skill-detalhe__topo">
        <h2 className="skill-detalhe__nome">{skill.nome}</h2>
        <EtiquetaDeOrigem origem={skill.origem} />
        {skill.usos > 0 && <span className="skill-detalhe__usos">{rotuloDeUsos(skill.usos)}</span>}
      </header>
      <p className="skill-detalhe__caminho">{skill.origem === 'mimic' ? 'Vem com o Mimic, ainda não instalada.' : caminhoDaSkill(skill)}</p>
      <div className="skill-formulario__acoes">
        {skill.origem === 'mimic' ? (
          <>
            <button type="button" className="botao botao--primario" disabled={ocupado} onClick={() => aoInstalar('projeto')}>
              Instalar neste projeto
            </button>
            <button type="button" className="botao" disabled={ocupado} onClick={() => aoInstalar('global')}>
              Instalar global
            </button>
          </>
        ) : confirmando ? (
          <>
            <button type="button" className="botao botao--perigo" disabled={ocupado} onClick={aoApagar}>
              Confirmar exclusão
            </button>
            <button type="button" className="botao" onClick={() => setConfirmando(false)}>
              Cancelar
            </button>
          </>
        ) : (
          <button type="button" className="botao" onClick={() => setConfirmando(true)}>
            Excluir
          </button>
        )}
      </div>

      <section className="skill-detalhe__secao">
        <h3 className="skill-detalhe__titulo">Descrição</h3>
        <p className="skill-detalhe__texto">{skill.descricao}</p>
      </section>
      <section className="skill-detalhe__secao">
        <h3 className="skill-detalhe__titulo">Quando é acionada</h3>
        <p className="skill-detalhe__texto">{skill.quandoAcionada}</p>
      </section>
      <div className="skill-detalhe__duplo">
        <section className="skill-detalhe__secao">
          <h3 className="skill-detalhe__titulo">Ferramentas que usa</h3>
          {skill.ferramentas.length > 0 ? (
            <ul className="skill-chips">
              {skill.ferramentas.map((ferramenta) => (
                <li key={ferramenta} className="skill-chip skill-chip--codigo">
                  {ferramenta}
                </li>
              ))}
            </ul>
          ) : (
            <p className="skill-detalhe__fraco">Nenhuma ferramenta declarada.</p>
          )}
        </section>
        <section className="skill-detalhe__secao">
          <h3 className="skill-detalhe__titulo">Personas que usam</h3>
          {skill.personas.length > 0 ? (
            <ul className="skill-chips">
              {skill.personas.map((persona) => (
                <li key={persona} className="skill-chip">
                  {persona}
                </li>
              ))}
            </ul>
          ) : (
            <p className="skill-detalhe__fraco">Nenhuma persona usa esta skill ainda.</p>
          )}
        </section>
      </div>
      <section className="skill-detalhe__secao">
        <h3 className="skill-detalhe__titulo">SKILL.md</h3>
        <pre className="skill-conteudo" tabIndex={0} aria-label={`Conteúdo de ${skill.nome}/SKILL.md`}>
          {skill.conteudo}
        </pre>
      </section>
    </article>
  );
}

function CampoDoFormulario({ id, rotulo, erro, dica, children }: { id: string; rotulo: string; erro?: string; dica?: string; children: ReactNode }) {
  return (
    <div className="skill-campo">
      <label className="skill-campo__rotulo" htmlFor={id}>
        {rotulo}
      </label>
      {children}
      {dica && !erro && (
        <p id={`${id}-dica`} className="skill-campo__dica">
          {dica}
        </p>
      )}
      {erro && (
        <p id={`${id}-erro`} className="skill-campo__erro" role="alert">
          {erro}
        </p>
      )}
    </div>
  );
}

function FormularioDeNovaSkill({ existentes, aoCriar, aoCancelar }: { existentes: readonly Skill[]; aoCriar: (skill: Skill, escopo: EscopoDoArquivo) => void; aoCancelar: () => void }) {
  const base = useId();
  const [nome, setNome] = useState('');
  const [descricao, setDescricao] = useState('');
  const [origem, setOrigem] = useState<EscopoDoArquivo>('projeto');
  const [instrucoes, setInstrucoes] = useState('');
  const [erros, setErros] = useState<ErrosDaNovaSkill>({});
  const campoDoNome = useRef<HTMLInputElement>(null);
  const campoDaDescricao = useRef<HTMLTextAreaElement>(null);

  const previa = useMemo(() => montarSkillMd({ nome: nome.trim() || 'nome-da-skill', descricao: descricao || 'Descreva a skill.', instrucoes }), [nome, descricao, instrucoes]);

  const enviar = (evento: FormEvent) => {
    evento.preventDefault();
    const encontrados = validarNovaSkill({ nome, descricao }, existentes);
    setErros(encontrados);
    if (encontrados.nome) campoDoNome.current?.focus();
    else if (encontrados.descricao) campoDaDescricao.current?.focus();
    else aoCriar(criarSkill({ nome, descricao, origem, instrucoes }), origem);
  };

  return (
    <form className="skill-formulario" onSubmit={enviar} noValidate aria-label="Nova skill">
      <h2 className="skill-formulario__titulo">Nova skill</h2>
      <p className="skill-formulario__texto">A skill vira o arquivo SKILL.md na pasta escolhida, e o Claude Code passa a enxergá-la.</p>

      <CampoDoFormulario id={`${base}-nome`} rotulo="Nome" erro={erros.nome} dica="Minúsculas, números e hifens, como em code-review.">
        <input
          ref={campoDoNome}
          id={`${base}-nome`}
          className="campo skill-campo__entrada"
          value={nome}
          autoComplete="off"
          spellCheck={false}
          aria-invalid={erros.nome ? true : undefined}
          aria-describedby={erros.nome ? `${base}-nome-erro` : `${base}-nome-dica`}
          onChange={(e) => setNome(e.target.value)}
        />
      </CampoDoFormulario>

      <CampoDoFormulario id={`${base}-descricao`} rotulo="Descrição" erro={erros.descricao} dica="O que a skill faz e quando deve ser acionada. É o que o agente lê para decidir usá-la.">
        <textarea
          ref={campoDaDescricao}
          id={`${base}-descricao`}
          className="campo skill-campo__entrada skill-campo__area"
          rows={3}
          value={descricao}
          aria-invalid={erros.descricao ? true : undefined}
          aria-describedby={erros.descricao ? `${base}-descricao-erro` : `${base}-descricao-dica`}
          onChange={(e) => setDescricao(e.target.value)}
        />
      </CampoDoFormulario>

      <CampoDoFormulario id={`${base}-origem`} rotulo="Onde guardar">
        <select id={`${base}-origem`} className="campo skill-campo__entrada" value={origem} onChange={(e) => setOrigem(e.target.value as EscopoDoArquivo)}>
          {ORIGENS_DE_CRIACAO.map((opcao) => (
            <option key={opcao.id} value={opcao.id}>
              {opcao.rotulo}
            </option>
          ))}
        </select>
      </CampoDoFormulario>

      <CampoDoFormulario id={`${base}-instrucoes`} rotulo="Instruções (opcional)" dica="O corpo do SKILL.md, em Markdown. Em branco, o Mimic deixa um esqueleto.">
        <textarea id={`${base}-instrucoes`} className="campo skill-campo__entrada skill-campo__area skill-campo__area--codigo" rows={6} value={instrucoes} aria-describedby={`${base}-instrucoes-dica`} onChange={(e) => setInstrucoes(e.target.value)} />
      </CampoDoFormulario>

      <section className="skill-detalhe__secao">
        <h3 className="skill-detalhe__titulo">Prévia do SKILL.md</h3>
        <pre className="skill-conteudo skill-conteudo--previa" tabIndex={0} aria-label="Prévia do SKILL.md">
          {previa}
        </pre>
      </section>

      <div className="skill-formulario__acoes">
        <button type="submit" className="botao botao--primario">
          Criar skill
        </button>
        <button type="button" className="botao" onClick={aoCancelar}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

export function TelaDeSkills() {
  const { projetos } = useEstadoDaLoja();
  const projetoId = projetos.ativoId;
  const porta = useMemo(() => portaDosArquivos(), []);
  const [skills, setSkills] = useState<readonly Skill[]>([]);
  const [estado, setEstado] = useState<'carregando' | 'pronto' | 'falhou'>('carregando');
  const [origem, setOrigem] = useState<FiltroDeOrigem>('todas');
  const [busca, setBusca] = useState('');
  const [escolhida, setEscolhida] = useState<string>();
  const [criando, setCriando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState('');

  const carregar = useCallback(async () => {
    const personas = (await carregarPersonas(porta, projetoId)) ?? [];
    const lidas = await carregarSkills(porta, projetoId, personas);
    if (lidas === null) {
      setEstado('falhou');
      return;
    }
    setSkills(lidas);
    setEstado('pronto');
  }, [porta, projetoId]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const visiveis = useMemo(() => filtrarSkills(skills, origem, busca), [skills, origem, busca]);
  const contagem = useMemo(() => contarPorOrigem(skills), [skills]);
  const selecionada = visiveis.find((s) => s.nome === escolhida && (s.origem !== 'mimic' || !visiveis.some((o) => o.nome === s.nome && o.origem !== 'mimic'))) ?? visiveis[0];
  const instaladas = skills.filter((s) => s.origem !== 'mimic').length;

  const selecionar = (nome: string) => {
    setEscolhida(nome);
    setCriando(false);
  };

  const gravar = async (nome: string, escopo: EscopoDoArquivo, texto: string, sucesso: string) => {
    setOcupado(true);
    const resultado = await gravarSkill(porta, projetoId, nome, escopo, texto);
    setOcupado(false);
    if (!resultado.ok) {
      setAviso(resultado.motivo);
      return;
    }
    setAviso(sucesso);
    setCriando(false);
    setEscolhida(nome);
    await carregar();
  };

  const criar = (skill: Skill, escopo: EscopoDoArquivo) => {
    setOrigem('todas');
    setBusca('');
    void gravar(skill.nome, escopo, skill.conteudo, `Skill ${skill.nome} criada. O Claude Code já enxerga esta skill.`);
  };

  const instalar = (skill: Skill, escopo: EscopoDoArquivo) =>
    void gravar(skill.nome, escopo, skill.conteudo, `Skill ${skill.nome} instalada ${escopo === 'global' ? 'para todas as pastas' : 'neste projeto'}. O Kaiser já pode usá-la.`);

  const apagar = async (skill: Skill) => {
    setOcupado(true);
    const resultado = await apagarSkill(porta, projetoId, skill);
    setOcupado(false);
    setAviso(resultado.ok ? `Skill ${skill.nome} excluída.` : resultado.motivo);
    if (resultado.ok) await carregar();
  };

  return (
    <section className="tela-skills" aria-label="Skills">
      <div className="tela-skills__miolo">
        <header className="tela-skills__cabecalho">
          <div className="tela-skills__titulos">
            <h1 className="tela-skills__titulo">Skills</h1>
            <p className="tela-skills__subtitulo">
              Receitas que o Kaiser e as personas seguem em cada tipo de tarefa.{' '}
              {estado === 'carregando' ? 'Lendo as skills…' : `${instaladas} instaladas, ${skills.length - instaladas} do Mimic para instalar.`}
            </p>
          </div>
          <div className="tela-skills__acoes">
            <button
              type="button"
              className="botao botao--primario"
              onClick={() => {
                setCriando(true);
                setAviso('');
              }}
            >
              Nova skill
            </button>
            <button type="button" className="botao" onClick={() => void carregar()} title="Ler de novo as pastas .claude/skills">
              Recarregar
            </button>
          </div>
        </header>

        <div className="tela-skills__ferramentas">
          <div className="skills-origens" role="group" aria-label="Origem">
            {ORIGENS.map((opcao) => (
              <button key={opcao.id} type="button" className="skills-origens__opcao" aria-pressed={origem === opcao.id} onClick={() => setOrigem(opcao.id)}>
                {opcao.rotulo}
                <span className="skills-origens__contagem">{contagem[opcao.id]}</span>
              </button>
            ))}
          </div>
          <input className="campo tela-skills__busca" type="search" placeholder="Buscar skill ou persona" aria-label="Buscar skill ou persona" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </div>

        <p className="tela-skills__aviso" role="status">
          {estado === 'falhou' ? 'Não deu para ler as skills.' : aviso}
        </p>

        <div className="tela-skills__corpo">
          <div className="tela-skills__coluna tela-skills__coluna--lista">
            <ListaDeSkills skills={visiveis} selecionada={criando ? undefined : selecionada?.nome} aoSelecionar={selecionar} />
          </div>
          <div className="tela-skills__coluna tela-skills__coluna--detalhe">
            {criando ? (
              <FormularioDeNovaSkill existentes={skills.filter((s) => s.origem !== 'mimic')} aoCriar={criar} aoCancelar={() => setCriando(false)} />
            ) : selecionada ? (
              <DetalheDaSkill key={`${selecionada.origem}/${selecionada.nome}`} skill={selecionada} ocupado={ocupado} aoInstalar={(escopo) => instalar(selecionada, escopo)} aoApagar={() => void apagar(selecionada)} />
            ) : (
              <div className="skills-vazio">
                <p className="skills-vazio__titulo">Nenhuma skill selecionada</p>
                <p className="skills-vazio__texto">Escolha uma skill na lista para ver a descrição, as ferramentas e o SKILL.md.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
