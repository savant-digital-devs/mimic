import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

// D-051 + D-139: a política de conteúdo da interface proíbe `unsafe-eval`, então nada que a interface avalia pode chamar
// `eval`/`new Function`. O zod 4 sonda `new Function("")` ao construir um objeto (a checagem do JIT): basta um esquema no
// nível de módulo para a página registrar a violação `script-src eval`. A interface importa do contrato só TIPOS e
// constantes puras; validar com zod é do principal e do preload. Este teste percorre o grafo de imports que ficam no
// bundle (os `import type` e os imports só de tipos somem) a partir da entrada da interface.

const ENTRADA = resolve('src', 'interface', 'main.tsx');
const PACOTES_PROIBIDOS = [/^zod(\/|$)/];
const EVAL = /\bnew\s+Function\s*\(|(^|[^\w.$])eval\s*\(/;

function resolverRelativo(de: string, especificador: string): string | null {
  const base = resolve(dirname(de), especificador);
  const candidatos = [base, `${base}.ts`, `${base}.tsx`, resolve(base, 'index.ts'), resolve(base, 'index.tsx')];
  return candidatos.find((c) => existsSync(c) && statSync(c).isFile() && /\.tsx?$/.test(c)) ?? null;
}

/** Especificadores que sobrevivem à compilação (import/export com algum valor, import() dinâmico, import de efeito). */
function importsEmTempoDeExecucao(arquivo: string): string[] {
  const fonte = ts.createSourceFile(arquivo, readFileSync(arquivo, 'utf8'), ts.ScriptTarget.Latest, true);
  const achados: string[] = [];
  const visitar = (no: ts.Node): void => {
    if (ts.isImportDeclaration(no) && ts.isStringLiteral(no.moduleSpecifier)) {
      const clausula = no.importClause;
      const soTipos =
        clausula !== undefined &&
        (clausula.isTypeOnly ||
          (clausula.name === undefined &&
            clausula.namedBindings !== undefined &&
            ts.isNamedImports(clausula.namedBindings) &&
            clausula.namedBindings.elements.length > 0 &&
            clausula.namedBindings.elements.every((e) => e.isTypeOnly)));
      if (!soTipos) achados.push(no.moduleSpecifier.text);
    } else if (ts.isExportDeclaration(no) && no.moduleSpecifier && ts.isStringLiteral(no.moduleSpecifier)) {
      const soTipos =
        no.isTypeOnly || (no.exportClause !== undefined && ts.isNamedExports(no.exportClause) && no.exportClause.elements.every((e) => e.isTypeOnly));
      if (!soTipos) achados.push(no.moduleSpecifier.text);
    } else if (ts.isCallExpression(no) && no.expression.kind === ts.SyntaxKind.ImportKeyword) {
      const [arg] = no.arguments;
      if (arg && ts.isStringLiteral(arg)) achados.push(arg.text);
    }
    ts.forEachChild(no, visitar);
  };
  visitar(fonte);
  return achados;
}

/** Cada módulo do código-fonte alcançável a partir da entrada, com a cadeia que o trouxe, e os pacotes importados. */
function grafoDaInterface(): { modulos: Map<string, string[]>; pacotes: { pacote: string; cadeia: string[] }[] } {
  const modulos = new Map<string, string[]>([[ENTRADA, [ENTRADA]]]);
  const pacotes: { pacote: string; cadeia: string[] }[] = [];
  const fila = [ENTRADA];
  while (fila.length > 0) {
    const atual = fila.shift() as string;
    const cadeia = modulos.get(atual) as string[];
    for (const especificador of importsEmTempoDeExecucao(atual)) {
      if (especificador.startsWith('.')) {
        const alvo = resolverRelativo(atual, especificador);
        if (alvo === null || modulos.has(alvo)) continue; // CSS, imagens, fontes
        modulos.set(alvo, [...cadeia, alvo]);
        fila.push(alvo);
      } else {
        pacotes.push({ pacote: especificador, cadeia });
      }
    }
  }
  return { modulos, pacotes };
}

const legivel = (cadeia: string[]): string => cadeia.map((c) => relative(resolve('.'), c)).join(' -> ');

describe('interface sem eval (política de conteúdo sem unsafe-eval)', () => {
  const { modulos, pacotes } = grafoDaInterface();

  it('o grafo chega aos módulos esperados (o percurso funciona)', () => {
    expect(modulos.size).toBeGreaterThan(20);
    expect([...modulos.keys()].some((m) => m.endsWith(resolve('src', 'interface', 'visoes', 'layout.ts')))).toBe(true);
  });

  it('nenhum módulo da interface importa zod em tempo de execução', () => {
    const proibidos = pacotes.filter(({ pacote }) => PACOTES_PROIBIDOS.some((p) => p.test(pacote))).map(({ pacote, cadeia }) => `${legivel(cadeia)} -> ${pacote}`);
    expect(proibidos).toEqual([]);
  });

  it('nenhum módulo da interface chama eval nem new Function', () => {
    const comEval = [...modulos.entries()].filter(([arquivo]) => EVAL.test(readFileSync(arquivo, 'utf8'))).map(([, cadeia]) => legivel(cadeia));
    expect(comEval).toEqual([]);
  });

  // O bundle de fato, quando já houver build (o grafo acima é o guarda que roda sempre).
  it.runIf(existsSync(resolve('saida', 'build-teste', 'interface', 'assets')))('o bundle construído da interface não tem new Function nem eval(', async () => {
    const { readdirSync } = await import('node:fs');
    const pasta = resolve('saida', 'build-teste', 'interface', 'assets');
    const comEval = readdirSync(pasta)
      .filter((n) => n.endsWith('.js'))
      .filter((n) => EVAL.test(readFileSync(resolve(pasta, n), 'utf8')));
    expect(comEval).toEqual([]);
  });
});
