// As gramáticas do realce de sintaxe (R-03.2) e os grupos de marcas que viram as cinco cores fixas (D-063). Um lugar só para
// o editor (`extensoes.ts`) e para os blocos de código do preview de Markdown (`previa/realce-de-codigo.ts`, R-11.1): as
// duas telas realçam o mesmo código do mesmo jeito.
import { css } from '@codemirror/lang-css';
import { html } from '@codemirror/lang-html';
import { javascript } from '@codemirror/lang-javascript';
import { json } from '@codemirror/lang-json';
import { markdown } from '@codemirror/lang-markdown';
import { python } from '@codemirror/lang-python';
import { sql } from '@codemirror/lang-sql';
import { yaml } from '@codemirror/lang-yaml';
import { StreamLanguage, type Language, type LanguageSupport } from '@codemirror/language';
import { dockerFile } from '@codemirror/legacy-modes/mode/dockerfile';
import { powerShell } from '@codemirror/legacy-modes/mode/powershell';
import { shell } from '@codemirror/legacy-modes/mode/shell';
import { tags as t } from '@lezer/highlight';
import { graphqlEmFluxo, prismaEmFluxo } from './gramaticas-de-esquema';
import type { IdDeLinguagem } from './linguagens';

/** A extensão de linguagem do CodeMirror para cada linguagem da spec; `null` em "Texto simples". */
export function suporteDaLinguagem(id: IdDeLinguagem): LanguageSupport | Language | null {
  switch (id) {
    case 'typescript':
      return javascript({ typescript: true });
    case 'tsx':
      return javascript({ typescript: true, jsx: true });
    case 'javascript':
      return javascript();
    case 'jsx':
      return javascript({ jsx: true });
    case 'json':
      return json();
    case 'html':
      return html();
    case 'css':
      return css();
    case 'markdown':
      return markdown();
    case 'sql':
      return sql();
    case 'yaml':
      return yaml();
    case 'python':
      return python();
    case 'shell':
      return StreamLanguage.define(shell);
    case 'powershell':
      return StreamLanguage.define(powerShell);
    case 'dockerfile':
      return StreamLanguage.define(dockerFile);
    case 'prisma':
      return StreamLanguage.define(prismaEmFluxo);
    case 'graphql':
      return StreamLanguage.define(graphqlEmFluxo);
    case 'texto':
      return null;
  }
}

/** As marcas de cada uma das cinco cores do realce (tokens.md, "Realce de sintaxe"); o que não entra aqui fica em `--texto`. */
export const GRUPOS_DO_REALCE = {
  palavra: [t.keyword, t.operatorKeyword, t.modifier, t.self, t.attributeName, t.heading, t.processingInstruction],
  texto: [t.string, t.special(t.string), t.regexp, t.attributeValue, t.character, t.url, t.link],
  comentario: [t.comment, t.meta, t.documentMeta],
  numero: [t.number, t.bool, t.null, t.atom, t.unit, t.color, t.escape, t.monospace],
  tipo: [t.typeName, t.className, t.namespace, t.tagName, t.standard(t.name)],
} as const;

export type GrupoDoRealce = keyof typeof GRUPOS_DO_REALCE;
