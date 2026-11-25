import { falha, ok, type Resultado } from '../../compartilhado/erros';
import { melhores } from '../../compartilhado/indice/casar';
import { LIMITE_DE_NOMES, RESULTADO_VAZIO_DA_PESQUISA, type OpcoesDaPesquisa, type ResultadoDaPesquisa } from '../../compartilhado/pesquisa/contrato';
import { criarCasador } from '../../compartilhado/pesquisa/ocorrencias';
import { pesquisarNoTexto as pesquisarNoTextoDoDisco } from '../arquivos/pesquisa-no-texto';
import type { IndiceDeArquivos } from './indice-de-arquivos';

export interface EntradaDaPesquisa extends OpcoesDaPesquisa {
  projetoId: string;
  pastaId: string;
  consulta: string;
}

export interface DependenciasDaPesquisa {
  indice: Pick<IndiceDeArquivos, 'listar'>;
  raizDe(projetoId: string, pastaId: string): string | null;
  pesquisarNoTexto?: typeof pesquisarNoTextoDoDisco;
}

export interface PesquisaDeArquivos {
  pesquisar(entrada: EntradaDaPesquisa): Promise<Resultado<ResultadoDaPesquisa>>;
}

/** Sem acento, maiúsculas nem pontuação: "ok.txt" casa com "oktxt" e "ok.txt". */
const semAcento = (texto: string): string => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
/** Pastas e arquivos entram só se o próprio nome contém o texto (sem maiúsculas, acento nem pontuação); a ordem é a do Ctrl+P. */
const peloNome = <T extends { caminho: string }>(consulta: string, candidatos: readonly T[]): T[] => {
  const procurado = semAcento(consulta.trim());
  return candidatos.filter((c) => semAcento(c.caminho.slice(c.caminho.lastIndexOf('\\') + 1)).includes(procurado));
};

const porCaminho = (a: { relativo: string }, b: { relativo: string }): number => a.relativo.localeCompare(b.relativo, 'pt-BR', { sensitivity: 'base', numeric: true });

export function criarPesquisaDeArquivos(deps: DependenciasDaPesquisa): PesquisaDeArquivos {
  const pesquisarNoTexto = deps.pesquisarNoTexto ?? pesquisarNoTextoDoDisco;
  const maisNova = new Map<string, number>();

  return {
    async pesquisar({ projetoId, pastaId, consulta, maiusculas, palavraInteira }) {
      const lista = deps.indice.listar(projetoId, pastaId);
      if (!lista.ok) return lista;
      const raiz = deps.raizDe(projetoId, pastaId);
      if (raiz === null) return falha('NAO_ENCONTRADO', 'Projeto ou pasta não encontrado.');
      if (lista.valor.estado === 'indexando') return ok({ ...RESULTADO_VAZIO_DA_PESQUISA, estado: 'indexando' });
      const casador = criarCasador(consulta, { maiusculas, palavraInteira });
      if (casador === null) return ok({ ...RESULTADO_VAZIO_DA_PESQUISA, limitado: lista.valor.limitado });

      const minha = (maisNova.get(projetoId) ?? 0) + 1;
      maisNova.set(projetoId, minha);
      const pastas = melhores(consulta, peloNome(consulta, lista.valor.pastas), LIMITE_DE_NOMES);
      const arquivos = melhores(consulta, peloNome(consulta, lista.valor.arquivos), LIMITE_DE_NOMES);
      const texto = await pesquisarNoTexto(
        raiz,
        lista.valor.arquivos.map((candidato) => candidato.caminho),
        casador,
        { continuar: () => maisNova.get(projetoId) === minha },
      );
      return ok({
        estado: 'pronto',
        pastas: pastas.resultados,
        totalDePastas: pastas.total,
        arquivos: arquivos.resultados,
        totalDeArquivos: arquivos.total,
        texto: texto.arquivos.sort(porCaminho),
        totalDeOcorrencias: texto.totalDeOcorrencias,
        limitado: texto.limitado || lista.valor.limitado,
      });
    },
  };
}
