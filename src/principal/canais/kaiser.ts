// Canais da conversa com o Kaiser (D-264) sobre as sessões do principal. A interface só manda o id do projeto, o id da
// conversa e a pergunta: a raiz vem do serviço de projetos, e só pasta confiável roda o Kaiser (ele lê e edita arquivos).
import { falha, ok } from '../../compartilhado/erros';
import { kaiserEnviar, kaiserEvento, kaiserParar } from '../../compartilhado/canais-kaiser';
import type { EventoDoKaiser } from '../../compartilhado/kaiser/contrato';
import type { Kaiser } from '../kaiser/sessoes-do-kaiser';
import type { Registro } from './registrar';

export interface DependenciasDosCanaisDoKaiser {
  /** A raiz do projeto aberto, ou `null` se o projeto não existe ou está indisponível. */
  raizDe(projetoId: string): string | null;
  existe(projetoId: string): boolean;
  confiavel(projetoId: string): boolean;
  /** Cria as sessões com o emissor do evento (o emissor só existe depois do registro). */
  criar(emitir: (evento: EventoDoKaiser) => void): Kaiser;
}

export function instalarIpcDoKaiser(registro: Registro, deps: DependenciasDosCanaisDoKaiser): Kaiser {
  const evento = registro.emissor(kaiserEvento);
  const kaiser = deps.criar((e) => evento.paraTodos(e));

  registro.registrarCanal(kaiserEnviar, async ({ projetoId, conversaId, texto }) => {
    if (!deps.existe(projetoId)) return falha('NAO_ENCONTRADO');
    const raiz = deps.raizDe(projetoId);
    if (raiz === null) return falha('UNIDADE_INDISPONIVEL');
    if (!deps.confiavel(projetoId)) return falha('ACESSO_NEGADO');
    const estado = await kaiser.enviar(conversaId, raiz, texto);
    if (estado === 'ocupado') return falha('EM_USO');
    return ok({ estado });
  });

  registro.registrarCanal(kaiserParar, ({ conversaId }) => {
    kaiser.parar(conversaId);
    return ok(null);
  });

  return kaiser;
}
