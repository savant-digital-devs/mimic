import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// Plano 03, tarefa 11: os estados do ícone de projeto de docs/produto/tokens.md ("Estados por componente", linha "ícone de
// projeto") e o .rail/.pj do mockup, conferidos no próprio CSS: cada estado usa o token da tabela. A cor real calculada
// na janela é conferida no e2e (barra-de-projetos.spec.ts).

const CSS = readFileSync(fileURLToPath(new URL('./barra-de-projetos.css', import.meta.url)), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

/** Declarações da regra com exatamente este seletor (lista de seletores conta se algum for igual). */
function regra(seletor: string): string {
  for (const bloco of CSS.split('}')) {
    const [cabeca, corpo] = bloco.split('{');
    if (corpo === undefined) continue;
    const seletores = cabeca!.split(',').map((s) => s.trim().replace(/\s+/g, ' '));
    if (seletores.includes(seletor)) return corpo.replace(/\s+/g, ' ');
  }
  throw new Error(`Regra "${seletor}" não encontrada em barra-de-projetos.css`);
}

describe('barra-de-projetos.css: estado → token (tokens.md)', () => {
  it('repouso (inativo): fundo --projeto-inativo-fundo, sigla --texto; 36 px com raio 10 px', () => {
    const r = regra('.icone-projeto');
    expect(r).toContain('background: var(--projeto-inativo-fundo)');
    expect(r).toContain('color: var(--texto)');
    expect(r).toContain('width: var(--icone-projeto)');
    expect(r).toContain('height: var(--icone-projeto)');
    expect(r).toContain('border-radius: var(--raio-grande)');
  });

  it('sobre: contorno de 1 px --borda-controle', () => {
    expect(regra('.icone-projeto:hover')).toMatch(/inset 0 0 0 1px var\(--borda-controle\)/);
  });

  it('pressionado: desce 1 px', () => {
    expect(regra('.icone-projeto:active')).toContain('transform: translateY(1px)');
  });

  it('ativo: fundo --pc, sigla --sobre-cor e o anel de 2 px --pc afastado 2 px (segundo sinal)', () => {
    const r = regra(".icone-projeto[aria-current='true']");
    expect(r).toContain('background: var(--pc)');
    expect(r).toContain('color: var(--sobre-cor)');
    expect(r).toContain('box-shadow: 0 0 0 2px var(--painel), 0 0 0 4px var(--pc)');
  });

  it('foco no ativo: o anel duplo vai por fora do anel do ativo (os dois sinais ficam)', () => {
    const r = regra(".icone-projeto[aria-current='true']:focus-visible");
    expect(r).toContain('var(--foco-interno)');
    expect(r).toContain('var(--pc)');
    expect(r).toMatch(/outline-offset: 6px/);
  });

  it('indisponível: fundo de inativo e sigla --texto mesmo ativo; traço diagonal --esmaecido; exclamação --aviso com sinal --marca-texto', () => {
    const r = regra(".icone-projeto[data-estado='indisponivel']");
    expect(r).toContain('background: var(--projeto-inativo-fundo)');
    expect(r).toContain('color: var(--texto)');
    expect(regra(".icone-projeto[data-estado='indisponivel']::after")).toContain('background: var(--esmaecido)');
    const alerta = regra('.icone-projeto__alerta');
    expect(alerta).toContain('background: var(--aviso)');
    expect(alerta).toContain('color: var(--marca-texto)');
  });

  it('verificando (carregando, depois de 200 ms): anel tracejado --esmaecido girando; parado com movimento reduzido', () => {
    const r = regra(".icone-projeto[aria-busy='true']::before");
    expect(r).toContain('border: 2px dashed var(--esmaecido)');
    expect(r).toMatch(/animation: girar /);
    expect(CSS).toMatch(/@media \(prefers-reduced-motion: reduce\)\s*\{\s*\.icone-projeto\[aria-busy='true'\]::before\s*\{\s*animation: none;/);
  });

  it('barra: 54 px no --painel; a lista rola e o pé fica fixo (R-01.13)', () => {
    expect(regra('.barra-de-projetos')).toContain('width: var(--largura-barra-projetos)');
    expect(regra('.barra-de-projetos')).toContain('background: var(--painel)');
    expect(regra('.barra-de-projetos__lista')).toContain('overflow-y: auto');
    expect(regra('.barra-de-projetos__pe')).toContain('flex: none');
  });
});
