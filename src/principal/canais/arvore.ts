// Canais da árvore de arquivos completa (plano 04, tarefa 5; fatia 03) sobre as peças da onda 1: a listagem confinada
// (`listarNoProjeto` + `montarListagem`), o gerente da observação de disco, a conferência do item para o Explorer e o
// `Sistema` (área de transferência e Explorer). A interface só manda ids e relativo (D-050), e nenhum canal devolve caminho
// absoluto: copiar e Explorer respondem `null` (D-152). Todo relativo passa por `validarRelativo` antes de `raizDe`.
import { win32 } from 'node:path';
import { falha, motivoDe, ok, type CodigoComMotivo, type CodigoErro, type Resultado } from '../../compartilhado/erros';
import {
  arvoreAtualizar,
  arvoreCopiarCaminho,
  arvoreEstadoDaObservacao,
  arvoreListarPasta,
  arvoreMostrarNoExplorer,
  arvoreMudou,
} from '../../compartilhado/canais-arvore';
import { falhaAoAtualizarArvore, falhaAoCopiarCaminho, pastaIndisponivel, semLeitura } from '../../compartilhado/textos';
import { conferirItemLocal } from '../arquivos/conferir-item-local';
import { validarRelativo } from '../arquivos/confinar';
import { listarNoProjeto, type EntradaDeListagem } from '../arquivos/operacoes';
import { comPrazo, PRAZO_PADRAO_MS } from '../arquivos/prazo';
import type { GerenteDeObservacao } from '../arvore/gerente-de-observacao';
import { montarListagem } from '../arvore/listagem';
import { registrarErro } from '../log/log';
import type { ListaDeAvisos } from '../projetos/avisos';
import type { ServicoDeProjetos } from '../projetos/servico';
import type { Sonda } from '../projetos/sonda';
import type { TipoDeUnidade } from '../projetos/tipo-de-unidade';
import type { Sistema } from '../sistema/sistema';
import type { Registro } from './registrar';

export interface DependenciasDosCanaisDaArvore {
  servico: Pick<ServicoDeProjetos, 'raizDe' | 'visao' | 'marcarIndisponivel'>;
  gerente: GerenteDeObservacao;
  sistema: Pick<Sistema, 'selecionarNoExplorer' | 'copiarTexto'>;
  avisos: Pick<ListaDeAvisos, 'acrescentar'>;
  /** Confere a raiz fora do principal quando uma subpasta estoura o prazo (D-148). */
  sonda: Pick<Sonda, 'verificar'>;
  /** Tipo da unidade da raiz (o mesmo do serviço e do gerente): letra de rede não vai ao Explorer (R-07.4). */
  tipoDeUnidade: (chave: string) => Promise<TipoDeUnidade>;
  /** A listagem confinada à pasta do projeto (padrão: `listarNoProjeto`). Os testes trocam a borda. */
  listar?: (raizReal: string, relativo: string) => Promise<Resultado<EntradaDeListagem[]>>;
  /** Prazo da leitura de uma pasta (padrão: 2 s, D-105). */
  prazoMs?: number;
}

const nulo = (resultado: Resultado<unknown>): Resultado<null> => (resultado.ok ? ok(null) : resultado);

/** Caminho de rede ou de dispositivo: o Explorer não o recebe (R-07.4, D-125 (2)). */
const deRede = (caminho: string): boolean => /^[\\/]{2}/.test(caminho);

/** `CONFLITO_DISCO` é estado de aba e não vira `<motivo>`. */
const comMotivo = (codigo: CodigoErro): CodigoComMotivo => (codigo === 'CONFLITO_DISCO' ? 'INESPERADO' : codigo);

/** Resultados da sonda que dizem algo da pasta e marcam o projeto (D-148); INESPERADO é falha da própria sonda. */
const CODIGOS_QUE_MARCAM: ReadonlySet<CodigoErro> = new Set<CodigoErro>(['TEMPO_ESGOTADO', 'NAO_ENCONTRADO', 'UNIDADE_INDISPONIVEL']);

/** O relativo está direto na raiz (a pasta-mãe dele é a própria raiz)? */
const naRaiz = (relativo: string): boolean => !relativo.includes('\\');

export function instalarIpcDaArvore(registro: Registro, deps: DependenciasDosCanaisDaArvore): void {
  const { servico, gerente, sistema, avisos, sonda, tipoDeUnidade } = deps;
  const tipoDaRaiz = (raiz: string): Promise<TipoDeUnidade> => tipoDeUnidade(raiz).catch((): TipoDeUnidade => 'desconhecida');
  const listar = deps.listar ?? ((raiz: string, relativo: string) => listarNoProjeto(raiz, relativo));
  const prazoMs = deps.prazoMs ?? PRAZO_PADRAO_MS;

  const mudou = registro.emissor(arvoreMudou);
  gerente.aoMudar((m) => mudou.paraTodos(m));

  /** Projeto aberto, com a mesma pasta pedida pela interface. */
  const projetoNaVisao = (projetoId: string, pastaId: string) => servico.visao().projetos.find((p) => p.id === projetoId && p.pastaId === pastaId);

  /**
   * D-148: subpasta que estoura o prazo pede à sonda (processo descartável, D-106) a conferência da raiz, sem a resposta
   * esperar por ela; só a raiz indisponível marca o projeto. Uma conferência por projeto por vez: o pedido seguinte pega carona.
   */
  /**
   * Marca o projeto indisponível só se ele ainda está aberto, disponível e na mesma raiz que foi lida: depois da espera, ele
   * pode ter fechado, mudado de pasta, ficado indisponível por outro caminho ou estar sendo revalidado.
   */
  const marcarSeAindaNaRaiz = async (projetoId: string, pastaId: string, raiz: string, codigo: CodigoErro): Promise<void> => {
    if (servico.raizDe(projetoId, pastaId) !== raiz) return;
    await servico.marcarIndisponivel(projetoId, codigo);
  };

  const conferindo = new Map<string, Promise<void>>();
  const conferirRaiz = (projetoId: string, pastaId: string, raiz: string): void => {
    if (conferindo.has(projetoId)) return;
    const conferencia = (async () => {
      try {
        const verificado = await sonda.verificar(raiz);
        // INESPERADO (a sonda não subiu, caiu ou foi encerrada) não diz nada da pasta: não marca.
        if (verificado.estado === 'indisponivel' && CODIGOS_QUE_MARCAM.has(verificado.codigo)) {
          await marcarSeAindaNaRaiz(projetoId, pastaId, raiz, verificado.codigo);
        }
      } catch (erro) {
        registrarErro('arvore', 'arvore.conferir_raiz', erro);
      } finally {
        conferindo.delete(projetoId);
      }
    })();
    conferindo.set(projetoId, conferencia);
  };

  /** Tempo esgotado: na raiz, o projeto fica indisponível na hora (D-125 (1)); em subpasta, a sonda decide (D-148). */
  const tratarTempoEsgotado = async (projetoId: string, pastaId: string, raiz: string, daRaiz: boolean): Promise<void> => {
    if (daRaiz) await marcarSeAindaNaRaiz(projetoId, pastaId, raiz, 'TEMPO_ESGOTADO');
    else conferirRaiz(projetoId, pastaId, raiz);
  };

  registro.registrarCanal(arvoreListarPasta, async ({ projetoId, pastaId, relativo }) => {
    // O texto do relativo é validado antes de tudo (D-125 (1)): nada inválido chega a perguntar a raiz nem ao disco.
    const valido = validarRelativo(relativo);
    if (!valido.ok) return valido;
    const raiz = servico.raizDe(projetoId, pastaId);
    if (raiz === null) return falha('NAO_ENCONTRADO', 'Projeto ou pasta não encontrado.');
    const lido = await comPrazo(() => listar(raiz, valido.valor), prazoMs);
    if (!lido.ok) {
      const { codigo } = lido.erro;
      const daRaiz = valido.valor === '';
      if (codigo === 'TEMPO_ESGOTADO') await tratarTempoEsgotado(projetoId, pastaId, raiz, daRaiz);
      // "Não encontrado" só derruba o projeto quando é a própria raiz que sumiu (D-125).
      else if (codigo === 'NAO_ENCONTRADO' && daRaiz) await marcarSeAindaNaRaiz(projetoId, pastaId, raiz, codigo);
      return lido;
    }
    return ok(montarListagem(lido.valor));
  });

  /** Recusa de uma ação do menu da árvore: vira aviso de erro na tela (como o Explorer), sem caminho no texto. */
  const recusar = <T>(recusa: Resultado<T>, texto: (motivo: string) => string): Resultado<T> => {
    if (!recusa.ok) avisos.acrescentar({ nivel: 'erro', texto: texto(motivoDe(comMotivo(recusa.erro.codigo))) });
    return recusa;
  };

  registro.registrarCanal(arvoreAtualizar, async ({ projetoId, pastaId }) => {
    if (!projetoNaVisao(projetoId, pastaId)) return recusar(falha('NAO_ENCONTRADO'), falhaAoAtualizarArvore);
    await gerente.atualizar(projetoId);
    return ok(null);
  });

  registro.registrarCanal(arvoreEstadoDaObservacao, ({ projetoId, pastaId }) => {
    if (!projetoNaVisao(projetoId, pastaId)) return falha('NAO_ENCONTRADO');
    return ok({ estado: gerente.estado(projetoId) });
  });

  registro.registrarCanal(arvoreCopiarCaminho, ({ projetoId, pastaId, relativo, forma }) => {
    const copiar = (): Resultado<null> => {
      const valido = validarRelativo(relativo);
      if (!valido.ok) return valido;
      // A raiz não tem menu de item.
      if (valido.valor === '') return falha('ENTRADA_INVALIDA', 'Caminho inválido: é a própria raiz.');
      const projeto = projetoNaVisao(projetoId, pastaId);
      if (!projeto || servico.raizDe(projetoId, pastaId) === null) return falha('NAO_ENCONTRADO');
      // O absoluto parte do caminho de exibição (o mesmo da dica e do diálogo); o relativo vai com `\` (pergunta 1). Não toca o disco.
      const texto = forma === 'absoluto' ? win32.join(projeto.caminho, valido.valor) : valido.valor;
      return nulo(sistema.copiarTexto(texto));
    };
    return recusar(copiar(), falhaAoCopiarCaminho);
  });

  registro.registrarCanal(arvoreMostrarNoExplorer, async ({ projetoId, pastaId, relativo }) => {
    const valido = validarRelativo(relativo);
    if (!valido.ok) return valido;
    if (valido.valor === '') return falha('ENTRADA_INVALIDA', 'Caminho inválido: é a própria raiz.');
    const projeto = projetoNaVisao(projetoId, pastaId);
    const raiz = servico.raizDe(projetoId, pastaId);
    if (!projeto || raiz === null) return falha('NAO_ENCONTRADO');
    // R-07.4 e D-125 (2): pasta que não é local não vai ao Explorer. UNC pelo texto; letra de rede perguntando o tipo da raiz
    // (o mesmo `tipoDeUnidade`, com cache por letra, D-110), sem depender do estado da observação. Falha na consulta não recusa.
    if (deRede(raiz) || (await tipoDaRaiz(raiz)) === 'rede') {
      avisos.acrescentar({ nivel: 'erro', texto: pastaIndisponivel(projeto.caminho, motivoDe('UNIDADE_INDISPONIVEL')) });
      return ok(null);
    }
    const conferido = await conferirItemLocal(raiz, valido.valor);
    if (!conferido.ok) {
      const { codigo } = conferido.erro;
      avisos.acrescentar({ nivel: 'erro', texto: semLeitura(win32.join(projeto.caminho, valido.valor), motivoDe(comMotivo(codigo))) });
      if (codigo === 'TEMPO_ESGOTADO') await tratarTempoEsgotado(projetoId, pastaId, raiz, naRaiz(valido.valor));
      return conferido;
    }
    return nulo(await sistema.selecionarNoExplorer(conferido.valor));
  });
}
