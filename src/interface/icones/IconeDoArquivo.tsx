import { memo, useSyncExternalStore } from 'react';
import { tipoDoArquivo } from '../../compartilhado/icones/tipos-de-arquivo';
import { configuracoesDoMimic } from '../estado/configuracoes';
import { enderecoDoIcone } from './catalogo';
import './icone-do-arquivo.css';

export interface PropriedadesDoIcone {
  nome: string;
  tipo: 'arquivo' | 'pasta';
  /** Só para pasta: o ícone de pasta aberta. */
  aberta?: boolean;
}

/**
 * O ícone de um arquivo ou pasta, como imagem decorativa: o nome do item é o texto da linha. A família de cada tipo vem das
 * configurações do Mimic (F-09) e vale na hora, na árvore e nas abas de todos os projetos (R-09.4): cada ícone assina o armazém.
 */
export const IconeDoArquivo = memo(function IconeDoArquivo({ nome, tipo, aberta = false }: PropriedadesDoIcone) {
  const configuracoes = configuracoesDoMimic();
  const { icones } = useSyncExternalStore(configuracoes.assinar, configuracoes.obter);
  const tipoDeIcone = tipo === 'pasta' ? (aberta ? 'pasta-aberta' : 'pasta') : tipoDoArquivo(nome);
  return <img className="icone-do-arquivo" src={enderecoDoIcone(tipoDeIcone, icones)} alt="" draggable={false} width={16} height={16} />;
});
