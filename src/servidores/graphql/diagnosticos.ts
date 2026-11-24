// Os problemas de um documento GraphQL (D-265): erro de sintaxe sempre; com esquema, a consulta, a mutação, a assinatura e os
// fragmentos são conferidos contra ele. Documento só de definições de tipo não é conferido como consulta (a regra de
// "definições executáveis" marcaria cada `type`).
import { isExecutableDefinitionNode, parse, type FragmentDefinitionNode, type GraphQLSchema } from 'graphql';
import { getDiagnostics, type Diagnostic } from 'graphql-language-service';

export function diagnosticosDoDocumento(texto: string, esquema: GraphQLSchema | null, fragmentosDeOutros: readonly FragmentDefinitionNode[]): Diagnostic[] {
  let executavel: boolean;
  try {
    executavel = parse(texto, { noLocation: true }).definitions.some(isExecutableDefinitionNode);
  } catch {
    return getDiagnostics(texto);
  }
  if (!executavel || esquema === null) return [];
  return getDiagnostics(texto, esquema, undefined, false, [...fragmentosDeOutros]);
}
