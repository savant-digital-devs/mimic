// Canais do painel de contexto (F-16; fatia 11) sobre o gerente de contexto, o cofre do token e o módulo de rede. A
// interface só manda o id do projeto, o texto colado em "Vincular task" e, uma vez, o token: o token entra por
// `clickup.guardarToken` e não sai por canal nenhum (D-086) — nem na resposta, nem em mensagem de erro, nem no log. Os
// endereços de "Abrir no ClickUp" e "Abrir no GitHub" são montados no principal e abertos pelo ponto único (`Sistema.abrirLink`).
import {
  clickupEstado,
  clickupGuardarToken,
  clickupMudou,
  clickupRemoverToken,
  contextoAbrirFora,
  contextoAtualizar,
  contextoDefinirModelo,
  contextoDesvincular,
  contextoEstado,
  contextoMudou,
  contextoVincular,
} from '../../compartilhado/canais-contexto';
import { formatoDeTokenValido, limparToken, type ResultadoDoToken } from '../../compartilhado/contexto/contrato';
import { falha, ok } from '../../compartilhado/erros';
import type { CofreDoClickUp } from '../contexto/cofre-do-clickup';
import type { GerenteDeContexto } from '../contexto/gerente-de-contexto';
import { contaDaResposta } from '../contexto/task-do-clickup';
import type { ServicoDeProjetos } from '../projetos/servico';
import { novoOrcamento, type ClienteDoClickUp } from '../rede/clickup';
import type { Sistema } from '../sistema/sistema';
import type { Registro } from './registrar';

export interface DependenciasDosCanaisDoContexto {
  servico: Pick<ServicoDeProjetos, 'visao'>;
  gerente: Pick<GerenteDeContexto, 'contexto' | 'aoMudar' | 'atualizar' | 'vincular' | 'desvincular' | 'definirModelo' | 'enderecoDe'>;
  cofre: Pick<CofreDoClickUp, 'carregar' | 'estado' | 'guardar' | 'remover' | 'aoMudar'>;
  clickup: Pick<ClienteDoClickUp, 'pedir'>;
  sistema: Pick<Sistema, 'abrirLink'>;
}

export function instalarIpcDoContexto(registro: Registro, deps: DependenciasDosCanaisDoContexto): void {
  const { servico, gerente, cofre, clickup, sistema } = deps;

  const mudou = registro.emissor(contextoMudou);
  gerente.aoMudar((m) => mudou.paraTodos(m));
  const tokenMudou = registro.emissor(clickupMudou);
  cofre.aoMudar((estado) => tokenMudou.paraTodos(estado));

  // Só projeto aberto: o fechado e o id desconhecido não dizem nem se existem.
  const aberto = (projetoId: string): boolean => servico.visao().projetos.some((p) => p.id === projetoId);

  registro.registrarCanal(contextoEstado, ({ projetoId }) => (aberto(projetoId) ? ok({ contexto: gerente.contexto(projetoId) }) : falha('NAO_ENCONTRADO')));

  registro.registrarCanal(contextoAtualizar, ({ projetoId, forcar }) => {
    if (!aberto(projetoId)) return falha('NAO_ENCONTRADO');
    gerente.atualizar(projetoId, forcar);
    return ok(null);
  });

  registro.registrarCanal(contextoVincular, ({ projetoId, colado }) => (aberto(projetoId) ? ok({ aceito: gerente.vincular(projetoId, colado) }) : falha('NAO_ENCONTRADO')));

  registro.registrarCanal(contextoDesvincular, ({ projetoId }) => {
    if (!aberto(projetoId)) return falha('NAO_ENCONTRADO');
    gerente.desvincular(projetoId);
    return ok(null);
  });

  registro.registrarCanal(contextoDefinirModelo, ({ projetoId, modelo }) => {
    if (!aberto(projetoId)) return falha('NAO_ENCONTRADO');
    gerente.definirModelo(projetoId, modelo);
    return ok(null);
  });

  registro.registrarCanal(contextoAbrirFora, async ({ projetoId, destino }) => {
    if (!aberto(projetoId)) return falha('NAO_ENCONTRADO');
    const endereco = gerente.enderecoDe(projetoId, destino);
    if (endereco === null) return ok({ aberto: false });
    return ok({ aberto: (await sistema.abrirLink(endereco)).ok });
  });

  registro.registrarCanal(clickupEstado, async () => {
    await cofre.carregar();
    return ok(cofre.estado());
  });

  // Uma validação por vez: dois "Salvar" seguidos não mandam o token duas vezes.
  let validando: Promise<{ resultado: ResultadoDoToken; conta: string | null; esperaS: number | null }> | null = null;
  registro.registrarCanal(clickupGuardarToken, async ({ token: colado }) => {
    const nada = (resultado: ResultadoDoToken, esperaS: number | null = null) => ({ resultado, conta: null, esperaS });
    const token = limparToken(colado);
    // Formato conferido antes de qualquer pedido (R-16.6): o que não parece token não sai do computador.
    if (!formatoDeTokenValido(token)) return ok(nada('formato'));
    validando ??= (async () => {
      const resposta = await clickup.pedir({ operacao: 'usuario' }, token, novoOrcamento());
      if (resposta.tipo === 'falha') {
        if (resposta.motivo === 'limite') return nada('limite', resposta.esperaS ?? null);
        if (resposta.motivo === 'token-recusado' || resposta.motivo === 'nao-encontrada') return nada('recusado');
        return nada(resposta.motivo);
      }
      const conta = contaDaResposta(resposta.corpo);
      if (conta === null) return nada('inesperada');
      const guardado = await cofre.guardar(token, conta.nome);
      return { resultado: guardado, conta: guardado === 'guardado' ? conta.nome : null, esperaS: null };
    })().finally(() => {
      validando = null;
    });
    return ok(await validando);
  });

  registro.registrarCanal(clickupRemoverToken, async () => ok({ removido: await cofre.remover() }));
}
