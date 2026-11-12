// Liga a loja ao React: um contexto com a loja e um gancho que lê o retrato atual por useSyncExternalStore.
import { createContext, useContext, useSyncExternalStore } from 'react';
import type { EstadoDaLoja, Loja } from './loja';

export const ContextoDaLoja = createContext<Loja | null>(null);

export function useLoja(): Loja {
  const loja = useContext(ContextoDaLoja);
  if (!loja) throw new Error('useLoja fora de <ContextoDaLoja.Provider>.');
  return loja;
}

/** O retrato atual da loja; o componente redesenha a cada mudança. */
export function useEstadoDaLoja(): EstadoDaLoja {
  const loja = useLoja();
  return useSyncExternalStore(loja.assinar, loja.obter);
}
