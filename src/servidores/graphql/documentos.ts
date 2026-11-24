// Os documentos GraphQL do projeto e o esquema que eles formam (D-265). O esquema vem das definições de tipo (`type`,
// `interface`, `enum`, `input`, `scalar`, `union`, `directive` e as `extend`) de todos os documentos: os lidos da pasta do
// projeto e os abertos nas abas, em que o texto da aba vence o do disco do mesmo arquivo. Sem nenhuma definição de tipo, ou com
// referência a um tipo que ninguém define, não há esquema: o servidor então só confere a sintaxe, para nunca marcar como erro
// o que é só um tipo que o Mimic não achou.
import { fileURLToPath } from 'node:url';
import {
  buildASTSchema,
  extendSchema,
  isTypeSystemDefinitionNode,
  isTypeSystemExtensionNode,
  Kind,
  parse,
  type DefinitionNode,
  type FragmentDefinitionNode,
  type GraphQLSchema,
} from 'graphql';

export interface DocumentoDeTexto {
  endereco: string;
  texto: string;
}

interface DocumentoLido {
  endereco: string;
  texto: string;
  definicoes: readonly DefinitionNode[];
}

const OPCOES_DO_ESQUEMA = { assumeValidSDL: true } as const;

/** O mesmo arquivo tem endereços diferentes para o editor e para o disco (`c%3A` e `C:`): a comparação é pelo caminho. */
function chaveDoEndereco(endereco: string): string {
  try {
    return fileURLToPath(endereco).toLowerCase();
  } catch {
    return endereco;
  }
}

function ler(endereco: string, texto: string): DocumentoLido | null {
  try {
    return { endereco, texto, definicoes: parse(texto, { noLocation: true }).definitions };
  } catch {
    return null;
  }
}

export class DocumentosGraphQL {
  private doDisco = new Map<string, DocumentoLido>();
  private readonly abertos = new Map<string, DocumentoLido | null>();
  private esquemaGuardado: GraphQLSchema | null | undefined;

  trocarDoDisco(documentos: readonly DocumentoDeTexto[]): void {
    this.doDisco = new Map();
    for (const { endereco, texto } of documentos) {
      const lido = ler(endereco, texto);
      if (lido !== null) this.doDisco.set(chaveDoEndereco(endereco), lido);
    }
    this.esquemaGuardado = undefined;
  }

  abrirOuAlterar(endereco: string, texto: string): void {
    this.abertos.set(chaveDoEndereco(endereco), ler(endereco, texto));
    this.esquemaGuardado = undefined;
  }

  fechar(endereco: string): void {
    this.abertos.delete(chaveDoEndereco(endereco));
    this.esquemaGuardado = undefined;
  }

  esquema(): GraphQLSchema | null {
    this.esquemaGuardado ??= montar([...this.vigentes()].map(([, lido]) => lido));
    return this.esquemaGuardado;
  }

  fragmentosDeOutros(endereco: string): FragmentDefinitionNode[] {
    const propria = chaveDoEndereco(endereco);
    const nomes = new Set<string>();
    const fragmentos: FragmentDefinitionNode[] = [];
    for (const [chave, lido] of this.vigentes()) {
      if (chave === propria) continue;
      for (const definicao of lido.definicoes) {
        if (definicao.kind === Kind.FRAGMENT_DEFINITION && !nomes.has(definicao.name.value)) {
          nomes.add(definicao.name.value);
          fragmentos.push(definicao);
        }
      }
    }
    return fragmentos;
  }

  /** O texto vigente de cada arquivo: o da aba quando aberta (documento aberto com erro de sintaxe não conta), senão o do disco. */
  private vigentes(): Map<string, DocumentoLido> {
    const vigentes = new Map(this.doDisco);
    for (const [chave, aberto] of this.abertos) {
      if (aberto === null) vigentes.delete(chave);
      else vigentes.set(chave, aberto);
    }
    return vigentes;
  }
}

function montar(documentos: readonly DocumentoLido[]): GraphQLSchema | null {
  const definicoes = documentos.flatMap((documento) => documento.definicoes.filter(isTypeSystemDefinitionNode));
  if (definicoes.length === 0) return null;
  const extensoes = documentos.flatMap((documento) => documento.definicoes.filter(isTypeSystemExtensionNode));
  try {
    const base = buildASTSchema({ kind: Kind.DOCUMENT, definitions: definicoes }, OPCOES_DO_ESQUEMA);
    return extensoes.length === 0 ? base : extendSchema(base, { kind: Kind.DOCUMENT, definitions: extensoes }, OPCOES_DO_ESQUEMA);
  } catch {
    return null;
  }
}
