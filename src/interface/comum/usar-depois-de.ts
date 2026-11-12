import { useEffect, useState } from 'react';

/** Verdadeiro só depois de `ativo` ficar verdadeiro por `ms` (R-06.10: indicador de ação assíncrona depois de 200 ms). */
export function useDepoisDe(ativo: boolean, ms: number): boolean {
  const [passou, setPassou] = useState(false);
  useEffect(() => {
    if (!ativo) {
      setPassou(false);
      return;
    }
    const prazo = setTimeout(() => setPassou(true), ms);
    return () => clearTimeout(prazo);
  }, [ativo, ms]);
  return ativo && passou;
}
