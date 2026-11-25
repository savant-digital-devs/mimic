import { describe, expect, it } from 'vitest';
import {
  adicionarAoContexto,
  adicionarResponsabilidade,
  alternarFerramenta,
  classificarLinhasDoArquivo,
  avisosDoArquivo,
  caminhoDoArquivo,
  contasDoModelo,
  FERRAMENTAS,
  filtrarPersonas,
  gerarArquivoDaPersona,
  inicialDoNome,
  nomeDoArquivo,
  novaPersona,
  PERSONAS_DE_EXEMPLO,
  permissoesDaPersona,
  removerDoContexto,
  removerResponsabilidade,
  resumoDasFerramentas,
  somenteLeitura,
  trocarModelo,
  type Persona,
} from './agentes-dados';

const lagertha = PERSONAS_DE_EXEMPLO.find((p) => p.id === 'lagertha') as Persona;
const ivar = PERSONAS_DE_EXEMPLO.find((p) => p.id === 'ivar') as Persona;

describe('nome e caminho do arquivo', () => {
  it('troca acento e espaço por hífen minúsculo', () => {
    expect(nomeDoArquivo('Revisão de Back-end')).toBe('revisao-de-back-end');
    expect(nomeDoArquivo('  Ragnar ')).toBe('ragnar');
  });

  it('usa um nome padrão quando não sobra nenhum caractere válido', () => {
    expect(nomeDoArquivo('???')).toBe('persona');
  });

  it('põe a persona global na pasta do usuário e a de projeto na pasta do workspace', () => {
    expect(caminhoDoArquivo({ nome: 'Ragnar', escopo: 'global' })).toBe('~/.claude/agents/ragnar.md');
    expect(caminhoDoArquivo({ nome: 'Lagertha', escopo: 'projeto' })).toBe('.claude/agents/lagertha.md');
  });

  it('usa a inicial maiúscula como monograma', () => {
    expect(inicialDoNome('  ivar')).toBe('I');
    expect(inicialDoNome('')).toBe('?');
  });
});

describe('ferramentas', () => {
  it('liga e desliga mantendo a ordem do catálogo', () => {
    const com = alternarFerramenta({ ...lagertha, ferramentas: ['git'] }, 'ler-arquivos');
    expect(com.ferramentas).toEqual(['ler-arquivos', 'git']);
    expect(alternarFerramenta(com, 'git').ferramentas).toEqual(['ler-arquivos']);
  });

  it('não altera a persona original', () => {
    const antes = [...lagertha.ferramentas];
    alternarFerramenta(lagertha, 'playwright');
    expect(lagertha.ferramentas).toEqual(antes);
  });

  it('deixa só as ferramentas de leitura no modo somente leitura', () => {
    const lidas = somenteLeitura(ivar).ferramentas;
    expect(lidas.length).toBeGreaterThan(0);
    for (const id of lidas) expect(FERRAMENTAS.find((f) => f.id === id)?.risco).toBe('leitura');
  });

  it('conta as liberadas sobre o total do catálogo', () => {
    expect(resumoDasFerramentas({ ferramentas: ['git', 'banco'] })).toEqual({ liberadas: 2, total: FERRAMENTAS.length });
  });
});

describe('permissões do Claude Code', () => {
  it('expande leitura de arquivos em Read, Grep e Glob', () => {
    expect(permissoesDaPersona({ ferramentas: ['ler-arquivos'] })).toEqual(['Read', 'Grep', 'Glob']);
  });

  it('dispensa Bash restrito quando o terminal inteiro está liberado', () => {
    expect(permissoesDaPersona({ ferramentas: ['terminal', 'git', 'testes'] })).toEqual(['Bash']);
  });

  it('mantém Bash restrito quando o terminal não está liberado', () => {
    expect(permissoesDaPersona({ ferramentas: ['git', 'testes'] })).toEqual(['Bash(npm test:*)', 'Bash(git:*)']);
  });
});

describe('modelo e conta', () => {
  it('lista só as contas do fornecedor do modelo', () => {
    expect(contasDoModelo('opus')).toEqual(['Claude · conta 1', 'Claude · conta 2']);
    expect(contasDoModelo('codex')).toEqual(['Codex · conta 1']);
  });

  it('troca a conta quando o novo modelo é de outro fornecedor', () => {
    expect(trocarModelo(lagertha, 'codex').conta).toBe('Codex · conta 1');
  });

  it('mantém a conta quando ela continua valendo', () => {
    expect(trocarModelo({ ...lagertha, conta: 'Claude · conta 2' }, 'haiku').conta).toBe('Claude · conta 2');
  });
});

describe('contexto e responsabilidades', () => {
  it('acrescenta item limpo e ignora vazio e repetido', () => {
    const com = adicionarAoContexto(lagertha, 'skills', '  tdd ');
    expect(com.contexto.skills.at(-1)).toBe('tdd');
    expect(adicionarAoContexto(com, 'skills', 'tdd')).toBe(com);
    expect(adicionarAoContexto(com, 'skills', '   ')).toBe(com);
  });

  it('remove só o item pedido da lista pedida', () => {
    const sem = removerDoContexto(lagertha, 'workspaces', 'api-gateway');
    expect(sem.contexto.workspaces).toEqual([]);
    expect(sem.contexto.skills).toEqual(lagertha.contexto.skills);
  });

  it('acrescenta e remove responsabilidade', () => {
    const com = adicionarResponsabilidade(lagertha, 'Revisa migrações');
    expect(com.responsabilidades).toContain('Revisa migrações');
    expect(removerResponsabilidade(com, 'Revisa migrações').responsabilidades).toEqual(lagertha.responsabilidades);
  });
});

describe('nova persona', () => {
  it('nasce de projeto, com leitura de arquivos e sem contexto', () => {
    const nova = novaPersona([]);
    expect(nova).toMatchObject({ id: 'nova-persona', escopo: 'projeto', ferramentas: ['ler-arquivos'] });
    expect(nova.contexto.arquivos).toEqual([]);
  });

  it('gera um id novo quando o padrão já existe', () => {
    expect(novaPersona(['nova-persona']).id).toBe('nova-persona-2');
    expect(novaPersona(['nova-persona', 'nova-persona-2']).nome).toBe('Nova persona 3');
  });
});

describe('filtrarPersonas', () => {
  it('devolve todas sem busca e sem escopo', () => {
    expect(filtrarPersonas(PERSONAS_DE_EXEMPLO, '', 'todos')).toHaveLength(PERSONAS_DE_EXEMPLO.length);
  });

  it('busca por nome, papel e responsabilidade, ignorando acento e caixa', () => {
    expect(filtrarPersonas(PERSONAS_DE_EXEMPLO, 'revisao', 'todos').map((p) => p.id)).toEqual(['lagertha', 'rollo']);
    expect(filtrarPersonas(PERSONAS_DE_EXEMPLO, 'RAGNAR', 'todos').map((p) => p.id)).toEqual(['ragnar']);
    expect(filtrarPersonas(PERSONAS_DE_EXEMPLO, 'alarmes', 'todos').map((p) => p.id)).toEqual(['ivar']);
  });

  it('separa por escopo', () => {
    const globais = filtrarPersonas(PERSONAS_DE_EXEMPLO, '', 'global').map((p) => p.id);
    expect(globais).toEqual(['ragnar', 'ivar']);
  });

  it('devolve vazio quando nada casa', () => {
    expect(filtrarPersonas(PERSONAS_DE_EXEMPLO, 'inexistente', 'todos')).toEqual([]);
  });
});

describe('gerarArquivoDaPersona', () => {
  const texto = gerarArquivoDaPersona(lagertha);

  it('abre com o frontmatter name, description, tools e model', () => {
    const linhas = texto.split('\n');
    expect(linhas[0]).toBe('---');
    expect(linhas[1]).toBe('name: lagertha');
    expect(linhas[2]).toMatch(/^description: ".*"$/);
    expect(linhas[3]).toBe('tools: Read, Grep, Glob, Bash(npm test:*), Bash(git:*), mcp__github__add_issue_comment, mcp__banco');
    expect(linhas[4]).toBe('model: opus');
    expect(linhas[5]).toMatch(/^mimic: {/);
    expect(linhas[6]).toBe('---');
  });

  it('escapa aspas da descrição para o YAML continuar válido', () => {
    const arquivo = gerarArquivoDaPersona({ ...lagertha, descricao: 'Revisa "tudo": sem erro' });
    expect(arquivo).toContain('description: "Revisa \\"tudo\\": sem erro"');
  });

  it('leva instruções, responsabilidades e contexto para o corpo', () => {
    expect(texto).toContain('Você é Lagertha, revisão de back-end e segurança.');
    expect(texto).toContain(lagertha.instrucoes);
    expect(texto).toContain('## Responsabilidades\n- Revisa PRs do back-end');
    expect(texto).toContain('## Skills que você usa\n- `security-review`');
    expect(texto).toContain('## Workspaces que você enxerga\n- `api-gateway`');
  });

  it('omite as seções de contexto vazias e termina com quebra de linha', () => {
    const arquivo = gerarArquivoDaPersona(novaPersona([]));
    expect(arquivo).not.toContain('## ');
    expect(arquivo.endsWith('\n')).toBe(true);
  });

  it('usa model: inherit para modelo que não é do Claude Code', () => {
    expect(gerarArquivoDaPersona(ivar)).toContain('model: inherit');
  });

  it('omite tools quando nenhuma ferramenta está liberada', () => {
    expect(gerarArquivoDaPersona({ ...lagertha, ferramentas: [] })).not.toContain('tools:');
  });
});

describe('avisosDoArquivo', () => {
  it('não avisa nada para uma persona completa com modelo Claude', () => {
    expect(avisosDoArquivo(lagertha)).toEqual([]);
  });

  it('avisa de modelo fora do Claude Code, de descrição vazia e de ausência de ferramentas', () => {
    expect(avisosDoArquivo(ivar)).toHaveLength(1);
    expect(avisosDoArquivo({ ...lagertha, descricao: ' ', ferramentas: [] })).toHaveLength(2);
  });
});

describe('classificarLinhasDoArquivo', () => {
  const linhas = classificarLinhasDoArquivo(gerarArquivoDaPersona(lagertha));

  it('marca os dois delimitadores e as chaves do frontmatter', () => {
    expect(linhas.filter((l) => l.tipo === 'delimitador').map((l) => l.numero)).toEqual([1, 7]);
    expect(linhas.filter((l) => l.tipo === 'chave').map((l) => l.chave)).toEqual(['name', 'description', 'tools', 'model', 'mimic']);
    expect(linhas[4]).toMatchObject({ chave: 'model', texto: 'opus' });
  });

  it('não trata dois-pontos do corpo como chave e reconhece títulos', () => {
    const corpo = classificarLinhasDoArquivo(gerarArquivoDaPersona({ ...lagertha, instrucoes: 'Regra: sempre revise.' }));
    expect(corpo.find((l) => l.texto === 'Regra: sempre revise.')?.tipo).toBe('corpo');
    expect(corpo.find((l) => l.texto === '## Responsabilidades')?.tipo).toBe('titulo');
  });

  it('numera a partir de 1 e ignora a quebra de linha final', () => {
    expect(linhas[0]?.numero).toBe(1);
    expect(linhas.at(-1)?.texto).not.toBe('');
  });
});
