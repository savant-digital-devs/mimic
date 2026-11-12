import { join } from 'node:path';
import { Armazem, type AvisoDoArmazem } from './armazem';
import { saneamentoNaLeitura } from './carga-de-projetos';
import { ConfiguracoesPadrao, EsquemaConfiguracoes, EsquemaJanela, EsquemaProjetos, JanelaPadrao, ProjetosPadrao, type Configuracoes, type Janela, type Projetos } from './esquemas';
import { MIGRACOES_CONFIGURACOES, MIGRACOES_JANELA, MIGRACOES_PROJETOS, VERSAO_CONFIGURACOES, VERSAO_JANELA, VERSAO_PROJETOS } from './migracoes';
import { pastaDosArquivosDoProduto } from './pasta-dados';
import type { CodigoErro } from '../../compartilhado/erros';

export interface DadosDoMimic {
  projetos: Armazem<Projetos>;
  configuracoes: Armazem<Configuracoes>;
  janela: Armazem<Janela>;
  /** Valores lidos na partida; `projetos` já passou por `sanearProjetos`. */
  inicial: { projetos: Projetos; configuracoes: Configuracoes; janela: Janela };
  /** Caminhos descartados na leitura de cada arquivo (do esquema e, em projetos, da carga saneada); só caminhos, nunca valores. */
  descartados: { projetos: string[]; configuracoes: string[]; janela: string[] };
  /** Grava o que estiver pendente. */
  descarregar(): Promise<void>;
}

export interface OuvintesDeDados {
  /** Chamado para cada arquivo cuja leitura não foi limpa: só o nome do arquivo e o aviso, nunca o conteúdo. */
  aoAvisar(arquivo: string, aviso: AvisoDoArmazem): void;
  aoFalharGravacao(arquivo: string, motivo: CodigoErro): void;
}

/** Abre os três arquivos do produto em `<dados>\dados\`. */
export async function abrirDadosDoMimic(pastaDados: string, ouvintes: OuvintesDeDados): Promise<DadosDoMimic> {
  const pasta = pastaDosArquivosDoProduto(pastaDados);
  const projetos = new Armazem(join(pasta, 'projetos.json'), EsquemaProjetos, ProjetosPadrao, VERSAO_PROJETOS, MIGRACOES_PROJETOS, { sanear: saneamentoNaLeitura });
  const configuracoes = new Armazem(join(pasta, 'configuracoes.json'), EsquemaConfiguracoes, ConfiguracoesPadrao, VERSAO_CONFIGURACOES, MIGRACOES_CONFIGURACOES);
  const janela = new Armazem(join(pasta, 'janela.json'), EsquemaJanela, JanelaPadrao, VERSAO_JANELA, MIGRACOES_JANELA);

  const lidos = [] as { arquivo: string; aviso?: AvisoDoArmazem }[];
  const ligar = (nome: string, armazem: { aoFalharGravacao(fn: (motivo: CodigoErro) => void): void }) =>
    armazem.aoFalharGravacao((motivo) => ouvintes.aoFalharGravacao(nome, motivo));
  ligar('projetos', projetos);
  ligar('configuracoes', configuracoes);
  ligar('janela', janela);

  const [p, c, j] = await Promise.all([projetos.ler(), configuracoes.ler(), janela.ler()]);
  lidos.push({ arquivo: 'projetos', ...(p.aviso ? { aviso: p.aviso } : {}) }, { arquivo: 'configuracoes', ...(c.aviso ? { aviso: c.aviso } : {}) }, { arquivo: 'janela', ...(j.aviso ? { aviso: j.aviso } : {}) });
  for (const { arquivo, aviso } of lidos) if (aviso) ouvintes.aoAvisar(arquivo, aviso);

  return {
    projetos,
    configuracoes,
    janela,
    inicial: { projetos: p.valor, configuracoes: c.valor, janela: j.valor },
    descartados: { projetos: p.descartados, configuracoes: c.descartados, janela: j.descartados },
    async descarregar() {
      await Promise.all([projetos.descarregar(), configuracoes.descarregar(), janela.descarregar()]);
    },
  };
}
