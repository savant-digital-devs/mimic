import { describe, expect, it } from 'vitest';
import { PERSONAS_DE_EXEMPLO } from './agentes-dados';
import type { ArquivoLido, PortaDosArquivos } from './arquivos-do-claude';
import { apagarSkill, carregarSkills, gravarSkill, SKILLS_DO_MIMIC, skillDoArquivo } from './skills-gravar';

// D-271: as skills lidas e gravadas como .claude/skills/<nome>/SKILL.md.

function disco(falha?: string) {
  const arquivos = new Map<string, ArquivoLido>();
  const porta: PortaDosArquivos = {
    listar: () => Promise.resolve({ ok: true, valor: { itens: [...arquivos.values()] } }),
    gravar: ({ escopo, nome, texto }) => {
      if (falha) return Promise.resolve({ ok: false, erro: { codigo: falha, mensagem: '' } });
      arquivos.set(`${escopo}/${nome}`, { escopo, nome, texto });
      return Promise.resolve({ ok: true, valor: null });
    },
    apagar: ({ escopo, nome }) => Promise.resolve(arquivos.delete(`${escopo}/${nome}`) ? { ok: true, valor: null } : { ok: false, erro: { codigo: 'NAO_ENCONTRADO', mensagem: '' } }),
  };
  return { porta, arquivos };
}

describe('skillDoArquivo', () => {
  it('lê descrição e allowed-tools e liga às personas que citam a skill', () => {
    const skill = skillDoArquivo({ escopo: 'global', nome: 'security-review', texto: '---\nname: security-review\ndescription: "Revisa segurança"\nallowed-tools: Read, Grep\n---\nCorpo' }, PERSONAS_DE_EXEMPLO);
    expect(skill).toMatchObject({ nome: 'security-review', origem: 'global', descricao: 'Revisa segurança', ferramentas: ['Read', 'Grep'], personas: ['Lagertha'] });
  });
});

describe('carregarSkills', () => {
  it('lista as instaladas e as do Mimic que faltam; instalada some da lista do Mimic', async () => {
    const { porta } = disco();
    const antes = await carregarSkills(porta, 'proj', []);
    expect(antes?.map((s) => s.origem)).toEqual(SKILLS_DO_MIMIC.map(() => 'mimic'));
    const testarFluxo = SKILLS_DO_MIMIC.find((s) => s.nome === 'testar-fluxo');
    expect(testarFluxo).toBeDefined();
    expect(await gravarSkill(porta, 'proj', 'testar-fluxo', 'projeto', testarFluxo?.conteudo ?? '')).toEqual({ ok: true });
    const depois = await carregarSkills(porta, 'proj', []);
    expect(depois?.filter((s) => s.nome === 'testar-fluxo').map((s) => s.origem)).toEqual(['projeto']);
  });
});

describe('gravar e apagar', () => {
  it('projeto não confiável explica; apagar a do Mimic recusa; apagar a instalada funciona', async () => {
    expect(await gravarSkill(disco('ACESSO_NEGADO').porta, 'proj', 'x', 'projeto', 't')).toMatchObject({ ok: false, motivo: expect.stringContaining('não é confiável') });
    const { porta, arquivos } = disco();
    await gravarSkill(porta, null, 'minha', 'global', '---\nname: minha\n---');
    const [minha] = (await carregarSkills(porta, null, [])) ?? [];
    expect(minha?.nome).toBe('minha');
    if (!minha) return;
    expect(await apagarSkill(porta, null, minha)).toEqual({ ok: true });
    expect(arquivos.size).toBe(0);
    expect(await apagarSkill(porta, null, SKILLS_DO_MIMIC[0]!)).toMatchObject({ ok: false });
  });
});
