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
import { pastaIndisponivel, semLeitura } from '../../compartilhado/textos';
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
import type { Sistema } from '../sistema/sistema';
import type { Registro } from './registrar';

export interface DependenciasDosCanaisDaArvore {
  servico: Pick<ServicoDeProjetos, 'raizDe' | 'visao' | 'marcarIndisponivel'>;
  gerente: GerenteDeObservacao;
  sistema: Pick<Sistema, 'selecionarNoExplorer' | 'copiarTexto'>;
  avisos: Pick<ListaDeAvisos, 'acrescentar'>;
  /** Confere a raiz fora do principal quando uma subpasta estoura o prazo (D-148). */
  sonda: Pick<Sonda, 'verificar'>;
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

/** O relativo está direto na raiz (a pasta-mãe dele é a própria raiz)? */
const naRaiz = (relativo: string): boolean => !relativo.includes('\\');

export function instalarIpcDaArvore(registro: Registro, deps: DependenciasDosCanaisDaArvore): void {
  const { servico, gerente, sistema, avisos, sonda } = deps;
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
  const conferindo = new Map<string, Promise<void>>();
  const conferirRaiz = (projetoId: string, pastaId: string, raiz: string): void => {
    if (conferindo.has(projetoId)) return;
    const conferencia = (async () => {
      try {
        const verificado = await sonda.verificar(raiz);
        // Enquanto a sonda conferia, o projeto pode ter fechado, mudado de pasta ou já ter ficado indisponível.
        if (verificado.estado === 'indisponivel' && servico.raizDe(projetoId, pastaId) === raiz) {
          await servico.marcarIndisponivel(projetoId, verificado.codigo);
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
    if (daRaiz) await servico.marcarIndisponivel(projetoId, 'TEMPO_ESGOTADO');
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
      else if (codigo === 'NAO_ENCONTRADO' && daRaiz) await servico.marcarIndisponivel(projetoId, codigo);
      return lido;
    }
    return ok(montarListagem(lido.valor));
  });

  registro.registrarCanal(arvoreAtualizar, async ({ projetoId, pastaId }) => {
    if (!projetoNaVisao(projetoId, pastaId)) return falha('NAO_ENCONTRADO');
    await gerente.atualizar(projetoId);
    return ok(null);
  });

  registro.registrarCanal(arvoreEstadoDaObservacao, ({ projetoId, pastaId }) => {
    if (!projetoNaVisao(projetoId, pastaId)) return falha('NAO_ENCONTRADO');
    return ok({ estado: gerente.estado(projetoId) });
  });

  registro.registrarCanal(arvoreCopiarCaminho, ({ projetoId, pastaId, relativo, forma }) => {
    const valido = validarRelativo(relativo);
    if (!valido.ok) return valido;
    // A raiz não tem menu de item.
    if (valido.valor === '') return falha('ENTRADA_INVALIDA', 'Caminho inválido: é a própria raiz.');
    const projeto = projetoNaVisao(projetoId, pastaId);
    if (!projeto || servico.raizDe(projetoId, pastaId) === null) return falha('NAO_ENCONTRADO');
    // O absoluto parte do caminho de exibição (o mesmo da dica e do diálogo); o relativo vai com `\` (pergunta 1). Não toca o disco.
    const texto = forma === 'absoluto' ? win32.join(projeto.caminho, valido.valor) : valido.valor;
    return nulo(sistema.copiarTexto(texto));
  });

  registro.registrarCanal(arvoreMostrarNoExplorer, async ({ projetoId, pastaId, relativo }) => {
    const valido = validarRelativo(relativo);
    if (!valido.ok) return valido;
    if (valido.valor === '') return falha('ENTRADA_INVALIDA', 'Caminho inválido: é a própria raiz.');
    const projeto = projetoNaVisao(projetoId, pastaId);
    const raiz = servico.raizDe(projetoId, pastaId);
    if (!projeto || raiz === null) return falha('NAO_ENCONTRADO');
    // R-07.4 e D-125 (2): pasta que não é local não vai ao Explorer. UNC pelo texto; letra de rede pelo estado da observação
    // (o gerente põe em `consulta` o que `tipoDeUnidade` dá como rede, D-145).
    if (deRede(raiz) || gerente.estado(projetoId) === 'consulta') {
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
