// O segredo das chaves dos avisos (F-18, R-18.6): 32 bytes aleatórios, cifrados pela proteção de dados do Windows (a mesma
// `Cifra` do cofre do ClickUp) e guardados em `segredos\notificacoes.bin`. Com ele o registro calcula as chaves HMAC dos
// eventos vistos e a `contaChave`, para `notificacoes.json` nunca ter o login. Sem cifra disponível, ou com o arquivo ausente,
// ilegível ou cifrado por outra conta do Windows, nasce um segredo novo (gravado quando há cifra) e `novo: true`: o registro
// recomeça todas as contas pela linha de base, sem repetir avisos antigos. Nada do segredo vai ao log.
import { randomBytes } from 'node:crypto';
import type { Cifra } from '../contexto/cofre-do-clickup';
import type { ArquivoDeSegredo } from '../dados/arquivo-de-segredo';

const TAMANHO_DO_SEGREDO = 32;

export interface SegredoDosAvisos {
  /** Nunca rejeita. Lê (ou cria) o segredo uma vez; as chamadas seguintes devolvem o mesmo. */
  carregar(): Promise<{ segredo: Buffer; novo: boolean }>;
}

export function segredoDosAvisos(arquivo: ArquivoDeSegredo, cifra: Cifra): SegredoDosAvisos {
  let carregado: Promise<{ segredo: Buffer; novo: boolean }> | null = null;

  const disponivel = (): boolean => {
    try {
      return cifra.disponivel();
    } catch {
      return false;
    }
  };

  const lerGuardado = async (): Promise<Buffer | null> => {
    try {
      const bytes = await arquivo.ler();
      if (bytes === null || !disponivel()) return null;
      const texto = cifra.decifrar(bytes);
      if (!/^[A-Za-z0-9_-]{43}$/.test(texto)) return null;
      const segredo = Buffer.from(texto, 'base64url');
      return segredo.length === TAMANHO_DO_SEGREDO ? segredo : null;
    } catch {
      // Cifrado por outra conta do Windows, cortado ou adulterado: vale como não haver segredo.
      return null;
    }
  };

  const carregar = async (): Promise<{ segredo: Buffer; novo: boolean }> => {
    const guardado = await lerGuardado();
    if (guardado !== null) return { segredo: guardado, novo: false };
    const segredo = randomBytes(TAMANHO_DO_SEGREDO);
    if (disponivel()) {
      try {
        await arquivo.gravar(cifra.cifrar(segredo.toString('base64url')));
      } catch {
        // Sem gravar, a próxima partida nasce com outro segredo e recomeça pela linha de base: nada se repete.
      }
    }
    return { segredo, novo: true };
  };

  return {
    carregar() {
      carregado ??= carregar();
      return carregado;
    },
  };
}
