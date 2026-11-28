// De onde o fechamento (F-14) e as cópias de recuperação (F-13) falam com o principal: o coordenador e as cópias da página,
// um de cada, ligados às funções fixas de `window.mimic` (nunca um canal pelo nome), ao armazém do editor, ao salvamento
// automático, aos terminais e à loja (os nomes dos projetos e os avisos).
import type { ApiMimic } from '../../compartilhado/canais';
import { motivoDe, type Resultado } from '../../compartilhado/erros';
import { falhaAoFecharProjeto, falhaAoFecharWorkspace, falhaAoGuardarCopia } from '../../compartilhado/textos';
import { criarCopiasNaInterface, type CopiasNaInterface } from '../editor/copias-de-recuperacao';
import { estadoDoEditor, salvamentoDoEditor } from '../editor/fonte-do-editor';
import type { Loja } from '../estado/loja';
import { motivoDoCodigo } from '../terminal/servicos-da-sessao';
import { estadoDosTerminais } from '../terminal/fonte-dos-terminais';
import { criarCoordenadorDoFechamento, type AlvoDoFechamento, type CoordenadorDoFechamento } from './coordenador';

let coordenador: CoordenadorDoFechamento | null = null;
let copias: CopiasNaInterface | null = null;

/** `true` quando o principal respondeu `ok`; erro e canal que rejeita são `false`. */
const feito = (chamada: Promise<{ ok: boolean }>): Promise<boolean> =>
  chamada.then(
    (resposta) => resposta.ok,
    () => false,
  );

/**
 * Fechar o workspace ou um projeto que o principal recusou: o aviso de erro na interface, com o motivo (a gravação que falhou
 * não fecha nada, CA-17.31). `NAO_ENCONTRADO` é corrida com outro fechamento (já saiu da barra): sem aviso.
 */
function avisandoFalha(loja: Loja, chamada: Promise<Resultado<unknown>>, texto: (motivo: string) => string): Promise<boolean> {
  return chamada.then(
    (resposta) => {
      if (!resposta.ok && resposta.erro.codigo !== 'NAO_ENCONTRADO') loja.avisarErro(texto(motivoDe(resposta.erro.codigo === 'CONFLITO_DISCO' ? 'INESPERADO' : resposta.erro.codigo)));
      return resposta.ok;
    },
    () => {
      loja.avisarErro(texto(motivoDe('INESPERADO')));
      return false;
    },
  );
}

function executarNoPrincipal(api: ApiMimic, loja: Loja): (alvo: AlvoDoFechamento) => Promise<boolean> {
  return (alvo) => {
    // O principal apaga as cópias de recuperação e fecha a janela; encerrar os terminais e gravar os dados é dele (R-14.4).
    if (alvo.tipo === 'mimic') return feito(api.fechamento.confirmar({}));
    // F-17 (R-17.15): uma gravação fecha o workspace e os projetos dele; os terminais encerram depois, no principal.
    if (alvo.tipo === 'workspace') return avisandoFalha(loja, api.workspaces.fechar({ workspaceId: alvo.workspaceId }), falhaAoFecharWorkspace);
    if (alvo.acao === 'fechar') return avisandoFalha(loja, api.projetos.fechar({ projetoId: alvo.projetoId }), (motivo) => `${falhaAoFecharProjeto}: ${motivo}`);
    // O resultado chega pela `projetos.mudou`; a recusa do "Remover da lista", pela lista de avisos do principal (D-134).
    return feito(api.projetos.removerDaLista({ projetoId: alvo.projetoId }));
  };
}

/** O coordenador do fechamento da página: um só, criado na primeira chamada. */
export function coordenadorDoFechamento(loja: Loja): CoordenadorDoFechamento {
  coordenador ??= criarCoordenadorDoFechamento({
    editor: estadoDoEditor(),
    automatico: salvamentoDoEditor(),
    terminais: () => estadoDosTerminais().obter(),
    projetos: () => loja.obter().projetos.projetos,
    executar: executarNoPrincipal(window.mimic, loja),
  });
  return coordenador;
}

/** As cópias de recuperação da página (R-13.1): uma instância só, com o relógio de 5 segundos. */
export function copiasDeRecuperacao(loja: Loja): CopiasNaInterface {
  copias ??= criarCopiasNaInterface({
    armazem: estadoDoEditor(),
    porta: { guardar: (copia) => window.mimic.recuperacao.guardar(copia), descartar: (e) => window.mimic.recuperacao.descartar(e) },
    // Uma vez por sequência de falhas: disco cheio não vira um aviso a cada 5 segundos.
    aoFalhar: (codigo) => loja.avisarErro(falhaAoGuardarCopia(motivoDoCodigo(codigo))),
  });
  return copias;
}

/**
 * Liga a página aos dois avisos do principal: a pessoa pediu para fechar a janela (R-14.4) e a sessão do Windows está
 * terminando (R-13.3). Devolve quem desliga. As cópias de recuperação começam a rodar aqui.
 */
export function ligarFechamento(loja: Loja): () => void {
  const api = window.mimic;
  const doFechamento = coordenadorDoFechamento(loja);
  const dasCopias = copiasDeRecuperacao(loja);
  const pararPedido = api.aoEvento.fechamento.pedido(() => {
    // Primeiro o "recebi": daqui em diante o principal espera a decisão sem prazo (D-190).
    void api.fechamento.recebido({}).catch(() => undefined);
    void doFechamento.pedir({ tipo: 'mimic' }).then((fechou) => {
      // Cancelado, abortado, ou já havia outro fechamento na tela (o de um projeto): a janela continua aberta.
      if (!fechou) void api.fechamento.cancelar({}).catch(() => undefined);
    });
  });
  const pararSessao = api.aoEvento.fechamento.sessaoEncerrando(() => {
    // Sem diálogo: as cópias vão já ao disco e, se o salvamento automático está ligado, as abas que ele grava também.
    void dasCopias.guardarAgora();
    void salvamentoDoEditor().gravarTodas();
  });
  return () => {
    pararPedido();
    pararSessao();
  };
}
