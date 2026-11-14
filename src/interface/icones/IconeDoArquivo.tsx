import { memo } from 'react';
import { tipoDoArquivo } from '../../compartilhado/icones/tipos-de-arquivo';
import { enderecoDoIcone } from './catalogo';
import './icone-do-arquivo.css';

export interface PropriedadesDoIcone {
  nome: string;
  tipo: 'arquivo' | 'pasta';
  /** Só para pasta: o ícone de pasta aberta. */
  aberta?: boolean;
}

/** O ícone de um arquivo ou pasta, como imagem decorativa: o nome do item é o texto da linha. */
export const IconeDoArquivo = memo(function IconeDoArquivo({ nome, tipo, aberta = false }: PropriedadesDoIcone) {
  const tipoDeIcone = tipo === 'pasta' ? (aberta ? 'pasta-aberta' : 'pasta') : tipoDoArquivo(nome);
  return <img className="icone-do-arquivo" src={enderecoDoIcone(tipoDeIcone)} alt="" draggable={false} width={16} height={16} />;
});
