import { describe, expect, it } from 'vitest';
import { ferramentasDoCampo, lerArquivoDaPersona, textoDoYaml } from './agentes-arquivo';
import { alternarFerramenta, FERRAMENTAS, gerarArquivoDaPersona, PERSONAS_DE_EXEMPLO } from './agentes-dados';

// D-271: o arquivo .claude/agents/<nome>.md vira persona e volta igual.

describe('lerArquivoDaPersona', () => {
  it('ida e volta: o que o Mimic grava ele lê de novo sem perder nada', () => {
    for (const exemplo of PERSONAS_DE_EXEMPLO) {
      const texto = gerarArquivoDaPersona(exemplo);
      const lida = lerArquivoDaPersona('arquivo', exemplo.escopo, texto);
      expect(lida).toMatchObject({
        nome: exemplo.nome,
        papel: exemplo.papel,
        descricao: exemplo.descricao,
        matiz: exemplo.matiz,
        modelo: exemplo.modelo,
        conta: exemplo.conta,
        ferramentas: exemplo.ferramentas,
        instrucoes: exemplo.instrucoes,
        responsabilidades: exemplo.responsabilidades,
        contexto: exemplo.contexto,
        arquivo: { escopo: exemplo.escopo, nome: 'arquivo' },
        herdaFerramentas: false,
      });
      expect(gerarArquivoDaPersona(lida)).toBe(texto);
    }
  });

  it('agente escrito à mão: sem tools herda tudo, campos desconhecidos voltam iguais', () => {
    const texto = [
      '---',
      'name: produto-analista',
      "description: 'Analista de produto, it''s ok'",
      'model: sonnet',
      'permissionMode: plan',
      'mcpServers:',
      '  - github',
      '---',
      '',
      '# Papel',
      '',
      'Pesquise o domínio.',
      '',
      '## Saída',
      '- Um relatório',
      '',
    ].join('\r\n');
    const lida = lerArquivoDaPersona('produto-analista', 'global', texto);
    expect(lida).toMatchObject({ id: 'global/produto-analista', nome: 'produto-analista', descricao: "Analista de produto, it's ok", modelo: 'sonnet', herdaFerramentas: true, matiz: 'cinza' });
    expect(lida.ferramentas).toHaveLength(FERRAMENTAS.length);
    expect(lida.instrucoes).toBe('# Papel\n\nPesquise o domínio.\n\n## Saída\n- Um relatório');
    expect(lida.extras).toEqual(['permissionMode: plan', 'mcpServers:', '  - github']);
    const regravado = gerarArquivoDaPersona(lida);
    expect(regravado).not.toContain('tools:');
    expect(regravado).toContain('permissionMode: plan\nmcpServers:\n  - github\n');
    expect(gerarArquivoDaPersona(alternarFerramenta(lida, 'playwright'))).toContain('tools: ');
  });

  it('sem frontmatter: o nome vem do arquivo e tudo vira instrução', () => {
    const lida = lerArquivoDaPersona('solto', 'projeto', 'Só texto.');
    expect(lida).toMatchObject({ nome: 'solto', instrucoes: 'Só texto.', modelo: 'herdar' });
  });

  it('chave mimic quebrada não derruba a leitura', () => {
    const lida = lerArquivoDaPersona('x', 'projeto', '---\nname: x\nmimic: {quebrado\n---\nOi');
    expect(lida).toMatchObject({ nome: 'x', instrucoes: 'Oi', matiz: 'cinza' });
  });
});

describe('ferramentasDoCampo', () => {
  it('liga a ferramenta só com todas as permissões dela e guarda o que sobra', () => {
    expect(ferramentasDoCampo('Read, Grep, Glob, Edit, WebSearch')).toEqual({ ferramentas: ['ler-arquivos'], outras: ['Edit', 'WebSearch'] });
  });
  it('Bash solto cobre os Bash(...) de testes e git', () => {
    expect(ferramentasDoCampo('Bash').ferramentas).toEqual(['terminal', 'testes', 'git']);
  });
});

describe('textoDoYaml', () => {
  it('aspas duplas, simples e solto', () => {
    expect(textoDoYaml(' "a \\"b\\"" ')).toBe('a "b"');
    expect(textoDoYaml("'it''s'")).toBe("it's");
    expect(textoDoYaml(' solto ')).toBe('solto');
  });
});
