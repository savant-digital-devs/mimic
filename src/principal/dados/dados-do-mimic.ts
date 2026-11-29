import { join } from 'node:path';
import { Armazem, type AvisoDoArmazem, type Leitura } from './armazem';
import type { ArquivoDeDados, LeiturasDosDados } from './avisos-dos-dados';
import { saneamentoNaLeitura } from './carga-de-projetos';
import {
  ConfiguracoesPadrao,
  EsquemaConfiguracoes,
  EsquemaJanela,
  EsquemaNotificacoes,
  EsquemaProjetos,
  EsquemaTerminaisGuardados,
  JanelaPadrao,
  MIGRACOES_NOTIFICACOES,
  NotificacoesPadrao,
  ProjetosPadrao,
  TerminaisGuardadosPadrao,
  VERSAO_NOTIFICACOES,
  type Configuracoes,
  type Janela,
  type Notificacoes,
  type Projetos,
  type TerminaisGuardadosDados,
} from './esquemas';
import { MIGRACOES_CONFIGURACOES, MIGRACOES_JANELA, MIGRACOES_PROJETOS, MIGRACOES_TERMINAIS, VERSAO_CONFIGURACOES, VERSAO_JANELA, VERSAO_PROJETOS, VERSAO_TERMINAIS } from './migracoes';
import { pastaDosArquivosDoProduto } from './pasta-dados';
import type { CodigoErro } from '../../compartilhado/erros';
import { registrar } from '../log/log';

export interface DadosDoMimic {
  projetos: Armazem<Projetos>;
  configuracoes: Armazem<Configuracoes>;
  janela: Armazem<Janela>;
  /** `terminais.json` (F-19): fora dos avisos da partida; falha de leitura só tira a restauração. */
  terminais: Armazem<TerminaisGuardadosDados>;
  /**
   * `notificacoes.json` (F-18): fora dos avisos da partida. Não é lido aqui: quem o lê é o `RegistroDeAvisos.carregar()`, que
   * precisa do aviso da leitura (`reiniciado` vira linha de base); nada deve alterá-lo antes disso.
   */
  notificacoes: Armazem<Notificacoes>;
  /** Valores lidos na partida; `projetos` já passou por `sanearProjetos`. */
  inicial: { projetos: Projetos; configuracoes: Configuracoes; janela: Janela; terminais: TerminaisGuardadosDados };
  /** Aviso da leitura de `terminais.json`: com `versao-mais-nova` ou `ilegivel` nada é restaurado nem gravado (R-19.9). */
  avisoDosTerminais: AvisoDoArmazem | undefined;
  /** Caminhos descartados na leitura de cada arquivo (do esquema e, em projetos, da carga saneada); só caminhos, nunca valores. */
  descartados: { projetos: string[]; configuracoes: string[]; janela: string[] };
  /** Resultado da leitura de cada arquivo (aviso, motivo do ilegível e descartados), para os avisos da partida (tarefa 15). */
  leituras: LeiturasDosDados;
  /** Grava o que estiver pendente. */
  descarregar(): Promise<void>;
  /** Algum dos três arquivos tem alteração que ainda não foi ao disco. */
  temPendente(): boolean;
}

export interface OuvintesDeDados {
  /** Chamado para cada arquivo cuja leitura não foi limpa: só o nome do arquivo, o aviso e (no ilegível) o código, nunca o conteúdo. */
  aoAvisar(arquivo: ArquivoDeDados, aviso: AvisoDoArmazem, motivo?: CodigoErro): void;
  aoFalharGravacao(arquivo: ArquivoDeDados, motivo: CodigoErro): void;
  /** Cada gravação boa de um arquivo (para o aviso de falha voltar a valer só depois dela). */
  aoGravar?(arquivo: ArquivoDeDados): void;
}

const leituraDe = (l: Leitura<object>): LeiturasDosDados[ArquivoDeDados] => ({
  ...(l.aviso ? { aviso: l.aviso } : {}),
  ...(l.motivo ? { motivo: l.motivo } : {}),
  descartados: l.descartados,
});

/** Abre os três arquivos do produto em `<dados>\dados\`. */
export async function abrirDadosDoMimic(pastaDados: string, ouvintes: OuvintesDeDados): Promise<DadosDoMimic> {
  const pasta = pastaDosArquivosDoProduto(pastaDados);
  const projetos = new Armazem(join(pasta, 'projetos.json'), EsquemaProjetos, ProjetosPadrao, VERSAO_PROJETOS, MIGRACOES_PROJETOS, { sanear: saneamentoNaLeitura });
  const configuracoes = new Armazem(join(pasta, 'configuracoes.json'), EsquemaConfiguracoes, ConfiguracoesPadrao, VERSAO_CONFIGURACOES, MIGRACOES_CONFIGURACOES);
  const janela = new Armazem(join(pasta, 'janela.json'), EsquemaJanela, JanelaPadrao, VERSAO_JANELA, MIGRACOES_JANELA);

  const ligar = (nome: ArquivoDeDados, armazem: Pick<Armazem<object>, 'aoFalharGravacao' | 'aoGravar'>) => {
    armazem.aoFalharGravacao((motivo) => ouvintes.aoFalharGravacao(nome, motivo));
    armazem.aoGravar(() => ouvintes.aoGravar?.(nome));
  };
  ligar('projetos', projetos);
  ligar('configuracoes', configuracoes);
  ligar('janela', janela);

  const [p, c, j] = await Promise.all([projetos.ler(), configuracoes.ler(), janela.ler()]);
  // `projetoId` que não está em `projetos.json` é descartado (R-19.1). Com a lista de projetos ilegível ou de versão mais nova
  // ela não é a verdade: nada é descartado.
  const listaConfiavel = p.aviso !== 'ilegivel' && p.aviso !== 'versao-mais-nova';
  const conhecidos = new Set(p.valor.projetos.map((projeto) => projeto.id));
  const terminais = new Armazem(join(pasta, 'terminais.json'), EsquemaTerminaisGuardados, TerminaisGuardadosPadrao, VERSAO_TERMINAIS, MIGRACOES_TERMINAIS, {
    sanear: (valor, descartados) => {
      if (!listaConfiavel) return { valor, descartados };
      const desconhecidos = Object.keys(valor.projetos).filter((id) => !conhecidos.has(id));
      if (desconhecidos.length === 0) return { valor, descartados };
      const projetosDaLista = Object.fromEntries(Object.entries(valor.projetos).filter(([id]) => conhecidos.has(id)));
      return { valor: { ...valor, projetos: projetosDaLista }, descartados: [...descartados, ...desconhecidos.map(() => 'projetos.?')] };
    },
  });
  terminais.aoFalharGravacao((motivo) => registrar({ nivel: 'erro', origem: 'terminais', codigo: 'terminais.falha_de_gravacao', dados: { estado: motivo } }));
  const t = await terminais.ler();
  const notificacoes = new Armazem(join(pasta, 'notificacoes.json'), EsquemaNotificacoes, NotificacoesPadrao, VERSAO_NOTIFICACOES, MIGRACOES_NOTIFICACOES);
  notificacoes.aoFalharGravacao((motivo) => registrar({ nivel: 'erro', origem: 'notificacoes', codigo: 'notificacoes.falha_de_gravacao', dados: { estado: motivo } }));
  const leituras: LeiturasDosDados = { projetos: leituraDe(p), configuracoes: leituraDe(c), janela: leituraDe(j) };
  for (const arquivo of ['projetos', 'configuracoes', 'janela'] as const) {
    const { aviso, motivo } = leituras[arquivo];
    if (aviso) ouvintes.aoAvisar(arquivo, aviso, motivo);
  }

  return {
    projetos,
    configuracoes,
    janela,
    terminais,
    notificacoes,
    inicial: { projetos: p.valor, configuracoes: c.valor, janela: j.valor, terminais: t.valor },
    avisoDosTerminais: t.aviso,
    descartados: { projetos: p.descartados, configuracoes: c.descartados, janela: j.descartados },
    leituras,
    async descarregar() {
      await Promise.all([projetos.descarregar(), configuracoes.descarregar(), janela.descarregar(), terminais.descarregar(), notificacoes.descarregar()]);
    },
    temPendente: () => projetos.temPendente || configuracoes.temPendente || janela.temPendente || terminais.temPendente || notificacoes.temPendente,
  };
}
