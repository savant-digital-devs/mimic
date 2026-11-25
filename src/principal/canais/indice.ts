// Canal de "abrir arquivo pelo nome" (F-12; fatia 09) sobre o índice de arquivos do principal. A interface só manda ids e o
// texto digitado (D-050); a raiz vem do serviço de projetos, só de projeto aberto e disponível, dentro do próprio índice. O
// que volta são caminhos relativos à pasta do projeto. O texto digitado não vai ao log.
import { arquivosBuscar, arquivosIndiceMudou } from '../../compartilhado/canais-indice';
import { arquivosPesquisar } from '../../compartilhado/canais-pesquisa';
import type { IndiceDeArquivos } from '../indice/indice-de-arquivos';
import type { PesquisaDeArquivos } from '../indice/pesquisa-de-arquivos';
import type { Registro } from './registrar';

export interface DependenciasDosCanaisDoIndice {
  indice: Pick<IndiceDeArquivos, 'buscar' | 'aoMudar'>;
  pesquisa: Pick<PesquisaDeArquivos, 'pesquisar'>;
}

export function instalarIpcDoIndice(registro: Registro, { indice, pesquisa }: DependenciasDosCanaisDoIndice): void {
  const mudou = registro.emissor(arquivosIndiceMudou);
  indice.aoMudar((mudanca) => mudou.paraTodos(mudanca));

  registro.registrarCanal(arquivosBuscar, ({ projetoId, pastaId, consulta }) => indice.buscar(projetoId, pastaId, consulta));
  registro.registrarCanal(arquivosPesquisar, (entrada) => pesquisa.pesquisar(entrada));
}
