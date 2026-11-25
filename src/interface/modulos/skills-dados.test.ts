import { describe, expect, it } from 'vitest';
import { caminhoDaSkill, contarPorOrigem, criarSkill, filtrarSkills, lerFrontmatter, montarSkillMd, PERSONAS, rotuloDeUsos, SKILLS, validarNovaSkill } from './skills-dados';

describe('dados de exemplo das skills', () => {
  it('o nome de cada skill é único', () => {
    expect(new Set(SKILLS.map((s) => s.nome)).size).toBe(SKILLS.length);
  });

  it.each(SKILLS.map((s) => [s.nome, s] as const))('o frontmatter de %s bate com o nome e a descrição', (_, skill) => {
    expect(lerFrontmatter(skill.conteudo)).toEqual({ name: skill.nome, description: skill.descricao });
  });

  it('só cita personas conhecidas, sem repetir', () => {
    for (const skill of SKILLS) {
      expect(skill.personas.every((p) => (PERSONAS as readonly string[]).includes(p))).toBe(true);
      expect(new Set(skill.personas).size).toBe(skill.personas.length);
    }
  });

  it('a skill testar-fluxo é do Mimic e manda perguntar o alvo antes de rodar', () => {
    const skill = SKILLS.find((s) => s.nome === 'testar-fluxo');
    expect(skill?.origem).toBe('mimic');
    expect(skill?.descricao).toContain('SEMPRE pergunta');
    expect(skill?.conteudo).toContain('Rodar local (npm run dev) ou num link efêmero?');
    expect(skill?.conteudo.indexOf('Regra de ouro')).toBeLessThan(skill?.conteudo.indexOf('## Passos') ?? 0);
  });
});

describe('filtrarSkills', () => {
  it('sem filtro devolve todas, das mais usadas para as menos', () => {
    const lista = filtrarSkills(SKILLS, 'todas', '');
    expect(lista).toHaveLength(SKILLS.length);
    expect(lista.map((s) => s.usos)).toEqual(lista.map((s) => s.usos).toSorted((a, b) => b - a));
  });

  it('filtra pela origem', () => {
    const lista = filtrarSkills(SKILLS, 'mimic', '');
    expect(lista.length).toBeGreaterThan(0);
    expect(lista.every((s) => s.origem === 'mimic')).toBe(true);
  });

  it('busca no nome, na descrição e nas personas, sem ligar para acento nem caixa', () => {
    expect(filtrarSkills(SKILLS, 'todas', 'EFEMERO').map((s) => s.nome)).toContain('testar-fluxo');
    expect(filtrarSkills(SKILLS, 'todas', 'diagnostico').map((s) => s.nome)).toContain('diagnosing-bugs');
    expect(filtrarSkills(SKILLS, 'todas', 'ivar').length).toBeGreaterThan(1);
  });

  it('combina origem e busca e devolve vazio quando nada casa', () => {
    expect(filtrarSkills(SKILLS, 'projeto', 'playwright')).toEqual([]);
    expect(filtrarSkills(SKILLS, 'todas', 'zzzz')).toEqual([]);
  });
});

describe('contarPorOrigem', () => {
  it('as contagens por origem somam o total', () => {
    const contagem = contarPorOrigem(SKILLS);
    expect(contagem.todas).toBe(SKILLS.length);
    expect(contagem.global + contagem.projeto + contagem.mimic).toBe(SKILLS.length);
  });
});

describe('rótulos', () => {
  it('conjuga uso no singular e no plural', () => {
    expect(rotuloDeUsos(0)).toBe('0 usos');
    expect(rotuloDeUsos(1)).toBe('1 uso');
    expect(rotuloDeUsos(18)).toBe('18 usos');
  });

  it('mostra onde o SKILL.md mora, por origem', () => {
    expect(caminhoDaSkill({ nome: 'tdd', origem: 'global' })).toBe('~/.claude/skills/tdd/SKILL.md');
    expect(caminhoDaSkill({ nome: 'tdd', origem: 'projeto' })).toBe('.claude/skills/tdd/SKILL.md');
  });
});

describe('validarNovaSkill', () => {
  const existentes = [{ nome: 'tdd' }];

  it('aceita nome em minúsculas com hifens e descrição preenchida', () => {
    expect(validarNovaSkill({ nome: 'revisar-copy', descricao: 'Revisa textos de interface.' }, existentes)).toEqual({});
  });

  it('recusa nome vazio, fora do padrão, longo demais ou repetido', () => {
    expect(validarNovaSkill({ nome: '  ', descricao: 'x' }, existentes).nome).toMatch(/Informe/);
    expect(validarNovaSkill({ nome: 'Revisar Copy', descricao: 'x' }, existentes).nome).toMatch(/minúsculas/);
    expect(validarNovaSkill({ nome: '-tdd', descricao: 'x' }, existentes).nome).toMatch(/minúsculas/);
    expect(validarNovaSkill({ nome: 'a'.repeat(65), descricao: 'x' }, existentes).nome).toMatch(/64/);
    expect(validarNovaSkill({ nome: 'tdd', descricao: 'x' }, existentes).nome).toMatch(/Já existe/);
  });

  it('recusa descrição vazia ou acima de 1024 caracteres', () => {
    expect(validarNovaSkill({ nome: 'ok', descricao: ' ' }, existentes).descricao).toMatch(/Descreva/);
    expect(validarNovaSkill({ nome: 'ok', descricao: 'a'.repeat(1025) }, existentes).descricao).toMatch(/1024/);
    expect(validarNovaSkill({ nome: 'ok', descricao: 'a'.repeat(1024) }, existentes)).toEqual({});
  });
});

describe('montarSkillMd e criarSkill', () => {
  it('gera frontmatter legível e escapa aspas da descrição', () => {
    const texto = montarSkillMd({ nome: 'revisar-copy', descricao: 'Revisa o "tom" do texto: curto', instrucoes: '# Revisar\n\nPasso 1.' });
    expect(lerFrontmatter(texto)).toEqual({ name: 'revisar-copy', description: 'Revisa o "tom" do texto: curto' });
    expect(texto.endsWith('Passo 1.\n')).toBe(true);
  });

  it('sem instruções, deixa um esqueleto com o nome', () => {
    expect(montarSkillMd({ nome: 'nova', descricao: 'Faz algo.', instrucoes: '  ' })).toContain('# nova');
  });

  it('cria a skill sem uso, sem personas e com o conteúdo montado', () => {
    const skill = criarSkill({ nome: ' revisar-copy ', descricao: ' Revisa textos. ', origem: 'projeto', instrucoes: '' });
    expect(skill).toMatchObject({ nome: 'revisar-copy', descricao: 'Revisa textos.', origem: 'projeto', usos: 0, personas: [], ferramentas: [] });
    expect(lerFrontmatter(skill.conteudo).name).toBe('revisar-copy');
  });
});
