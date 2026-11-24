import { useLayoutEffect, useRef } from 'react';
import { faixaDeUso, limitarPercentual, type FaixaDeUso } from './contas-dados';
import './contas.css';

interface PropsDoMedidor {
  percentual: number;
  rotulo: string;
  orientacao?: 'horizontal' | 'vertical';
  faixa?: FaixaDeUso | 'neutra';
  textoDoValor?: string;
}

export function Medidor({ percentual, rotulo, orientacao = 'horizontal', faixa, textoDoValor }: PropsDoMedidor) {
  const preenchimento = useRef<HTMLSpanElement>(null);
  const valor = limitarPercentual(percentual);

  useLayoutEffect(() => {
    preenchimento.current?.style.setProperty('--preenchimento', `${valor}%`);
  }, [valor]);

  return (
    <div className="medidor" role="meter" aria-label={rotulo} aria-valuemin={0} aria-valuemax={100} aria-valuenow={valor} aria-valuetext={textoDoValor} data-orientacao={orientacao} data-faixa={faixa ?? faixaDeUso(valor)}>
      <span ref={preenchimento} className="medidor__preenchimento" />
    </div>
  );
}
