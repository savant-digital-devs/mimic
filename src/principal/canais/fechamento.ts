// Canais da recuperação de texto não salvo (F-13) e do fechamento (F-14), e o registro do erro inesperado da interface
// (R-06.11). A interface manda só ids, o relativo e o texto (D-050); onde a cópia fica na pasta de dados é daqui para dentro.
// Nada do texto vai ao log, e a falha de guardar volta só como código do contrato.
import {
  appErroNaInterface,
  fechamentoCancelar,
  fechamentoConfirmar,
  fechamentoPedido,
  fechamentoRecebido,
  fechamentoSessaoEncerrando,
  recuperacaoDescartar,
  recuperacaoGuardar,
  recuperacaoLer,
  recuperacaoListar,
} from '../../compartilhado/canais-fechamento';
import { falha, ok } from '../../compartilhado/erros';
import { validarRelativo } from '../arquivos/confinar';
import type { CopiasDeRecuperacao } from '../dados/copias-de-recuperacao';
import type { Fechamento } from '../janela/fechamento';
import type { ServicoDeProjetos } from '../projetos/servico';
import type { Registro } from './registrar';

export interface DependenciasDosCanaisDoFechamento {
  servico: Pick<ServicoDeProjetos, 'visao' | 'aoMudar'>;
  copias: CopiasDeRecuperacao;
  /** O fechamento da janela; ele nasce depois dos canais (precisa da janela), por isso é perguntado a cada chamada. */
  fechamento(): Fechamento | null;
  /** Recebe quem manda os dois eventos à interface (`fechamento.pedido` e `fechamento.sessaoEncerrando`). */
  aoInstalar?(emissores: { pedir(): void; sessaoEncerrando(): void }): void;
  /** Erro inesperado da interface: só o nome da classe do erro, já limpo. */
  registrarErroDaInterface(nome: string): void;
}

const semProjeto = <T>() => falha<T>('NAO_ENCONTRADO', 'Projeto ou pasta não encontrado.');

/** O nome da classe de um erro, como texto de log: só letras, dígitos, `_` e `$`; o resto some. */
export function nomeDeErroLimpo(nome: string): string {
  return nome.replace(/[^A-Za-z0-9_$]/g, '').slice(0, 64) || 'Error';
}

export function instalarIpcDoFechamento(registro: Registro, deps: DependenciasDosCanaisDoFechamento): void {
  const { servico, copias } = deps;

  const pedido = registro.emissor(fechamentoPedido);
  const sessao = registro.emissor(fechamentoSessaoEncerrando);
  deps.aoInstalar?.({ pedir: () => pedido.paraTodos({}), sessaoEncerrando: () => sessao.paraTodos({}) });

  // Projeto que saiu da barra (fechado ou removido da lista) já passou pelo diálogo de F-14: as cópias dele somem.
  let conhecidos = new Set<string>();
  servico.aoMudar((visao) => {
    const atuais = new Set(visao.projetos.map((p) => p.id));
    for (const projetoId of conhecidos) if (!atuais.has(projetoId)) void copias.esquecerProjeto(projetoId);
    conhecidos = atuais;
  });

  const naBarra = (projetoId: string, pastaId?: string): boolean => servico.visao().projetos.some((p) => p.id === projetoId && (pastaId === undefined || p.pastaId === pastaId));

  registro.registrarCanal(recuperacaoListar, async () => ok({ copias: await copias.listar(new Set(servico.visao().projetos.map((p) => p.id))) }));

  registro.registrarCanal(recuperacaoLer, async ({ projetoId, chave }) => {
    if (!naBarra(projetoId)) return semProjeto();
    const copia = await copias.ler(projetoId, chave);
    return copia === null ? falha('NAO_ENCONTRADO', 'Cópia não encontrada.') : ok(copia);
  });

  registro.registrarCanal(recuperacaoGuardar, async (copia) => {
    // O relativo e a chave só entram no conteúdo da cópia (o nome do arquivo é um hash), mas voltam à interface em
    // "Recuperar" e de lá a `editor.abrir`: o que não é relativo válido não é guardado.
    const relativo = validarRelativo(copia.relativo);
    if (!relativo.ok) return relativo;
    const chave = validarRelativo(copia.chave);
    if (!chave.ok) return chave;
    // Vale para projeto indisponível também (a aba mantém o texto, R-01.12): basta estar na barra, com a mesma pasta.
    if (!naBarra(copia.projetoId, copia.pastaId)) return semProjeto();
    return copias.guardar(copia);
  });

  registro.registrarCanal(recuperacaoDescartar, async ({ projetoId, chave }) => {
    await copias.descartar(projetoId, chave);
    return ok(null);
  });

  registro.registrarCanal(fechamentoRecebido, () => {
    deps.fechamento()?.recebido();
    return ok(null);
  });
  registro.registrarCanal(fechamentoConfirmar, () => {
    deps.fechamento()?.confirmar();
    return ok(null);
  });
  registro.registrarCanal(fechamentoCancelar, () => {
    deps.fechamento()?.cancelar();
    return ok(null);
  });

  registro.registrarCanal(appErroNaInterface, ({ nome }) => {
    deps.registrarErroDaInterface(nomeDeErroLimpo(nome));
    return ok(null);
  });
}
