// Canais da inteligência de linguagem (F-15; fatia 13) sobre o intermediário. A interface manda só o id do projeto e a
// mensagem do protocolo (R-15.15): o esquema do canal limita o tamanho, e o intermediário confere método, endereço e taxa.
// Nenhuma resposta leva caminho absoluto, PID nem linha de comando; o conteúdo das mensagens nunca vai para o log.
import { linguagemEnviar, linguagemEstado, linguagemEstadoMudou, linguagemMensagem, linguagemReiniciar } from '../../compartilhado/canais-linguagem';
import type { EstadoDaLinguagem } from '../../compartilhado/linguagem/contrato';
import { falha, ok, type Resultado } from '../../compartilhado/erros';
import type { ServicoDeProjetos } from '../projetos/servico';
import type { Registro } from './registrar';

/** O que os canais usam do intermediário; a ligação com os eventos é feita aqui. */
export interface IntermediarioDosCanais {
  receber(projetoId: string, mensagem: string): Resultado<null>;
  estado(projetoId: string): EstadoDaLinguagem;
  reiniciar(projetoId: string, servidorId: string): boolean;
  projetoFechou(projetoId: string): void;
  projetoAtivo(projetoId: string | null): void;
}

export interface DependenciasDosCanaisDaLinguagem {
  servico: Pick<ServicoDeProjetos, 'visao' | 'aoMudar'>;
  /** Cria o intermediário com as duas saídas para a interface (os eventos `linguagem.mensagem` e `linguagem.estadoMudou`). */
  criar(saidas: { enviar(projetoId: string, mensagem: string): void; estadoMudou(estado: EstadoDaLinguagem): void }): IntermediarioDosCanais;
}

export function instalarIpcDaLinguagem(registro: Registro, deps: DependenciasDosCanaisDaLinguagem): void {
  const mensagem = registro.emissor(linguagemMensagem);
  const estadoMudou = registro.emissor(linguagemEstadoMudou);
  const intermediario = deps.criar({
    enviar: (projetoId, texto) => mensagem.paraTodos({ projetoId, mensagem: texto }),
    estadoMudou: (estado) => estadoMudou.paraTodos(estado),
  });
  // Projeto que saiu da barra perde a sessão e os servidores dele; o ativo decide quem conta tempo de inatividade (R-15.4).
  let conhecidos = new Set<string>();
  deps.servico.aoMudar((visao) => {
    const atuais = new Set(visao.projetos.map((p) => p.id));
    for (const projetoId of conhecidos) if (!atuais.has(projetoId)) intermediario.projetoFechou(projetoId);
    conhecidos = atuais;
    intermediario.projetoAtivo(visao.ativoId);
  });

  // Só projeto aberto: o fechado e o id desconhecido não dizem nem se existem.
  const aberto = (projetoId: string): boolean => deps.servico.visao().projetos.some((p) => p.id === projetoId);

  registro.registrarCanal(linguagemEnviar, ({ projetoId, mensagem: texto }) => (aberto(projetoId) ? intermediario.receber(projetoId, texto) : falha('NAO_ENCONTRADO')));

  registro.registrarCanal(linguagemEstado, ({ projetoId }) => (aberto(projetoId) ? ok(intermediario.estado(projetoId)) : falha('NAO_ENCONTRADO')));

  registro.registrarCanal(linguagemReiniciar, ({ projetoId, servidor }) => {
    if (!aberto(projetoId)) return falha('NAO_ENCONTRADO', 'Projeto não encontrado.');
    return intermediario.reiniciar(projetoId, servidor) ? ok(null) : falha('NAO_ENCONTRADO', 'Servidor não encontrado.');
  });
}
