import { lstat } from 'node:fs/promises';
import { isAbsolute, normalize } from 'node:path';
import { falha, ok, type Resultado } from '../../compartilhado/erros';
import { resultadoDeErroDeDisco } from './erro-de-disco';
import { comPrazo } from './prazo';

/**
 * Confere que `caminho` é uma pasta local de verdade, antes de entregá-la ao Windows (Explorer, seletor, cadastro).
 * Recusa só pelo texto, sem tocar o disco, o que é de rede (`\\servidor`, `//servidor`) ou de dispositivo (`\\?\`, `\\.\`)
 * e o que não é absoluto com unidade. Depois, `lstat` sem seguir link: só pasta de verdade serve (arquivo, link simbólico
 * e junção são `NAO_ENCONTRADO`). Devolve o caminho normalizado com barra final: a barra faz o Windows recusar o caminho se
 * ele virar arquivo depois da conferência, em vez de procurar `nome.cmd` e executá-lo. Com `comPrazo` (D-105).
 */
export async function conferirPastaLocal(caminho: string): Promise<Resultado<string>> {
  if (typeof caminho !== 'string' || caminho === '') return falha('ENTRADA_INVALIDA');
  if (/^[\\/]{2}/.test(caminho)) return falha('ENTRADA_INVALIDA', 'Caminho de rede ou de dispositivo não é aceito.');
  if (!/^[a-z]:[\\/]/i.test(caminho) || !isAbsolute(caminho)) return falha('ENTRADA_INVALIDA', 'O caminho precisa ser absoluto, com unidade.');
  const limpo = normalize(caminho).replace(/[\\/]+$/, '');
  // `C:\` normaliza para `C:`, que no Windows quer dizer "pasta atual da unidade": a raiz volta com a barra.
  const alvo = /^[a-z]:$/i.test(limpo) ? `${limpo}\\` : limpo;
  return comPrazo<string>(async () => {
    try {
      const info = await lstat(alvo);
      if (!info.isDirectory() || info.isSymbolicLink()) return falha('NAO_ENCONTRADO');
      return ok(alvo.endsWith('\\') ? alvo : `${alvo}\\`);
    } catch (erro) {
      return resultadoDeErroDeDisco<string>(erro);
    }
  });
}
