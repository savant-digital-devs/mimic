import { forwardRef, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import {
  ATALHO_DIFERENCIAR_MAIUSCULAS,
  ATALHO_FECHAR_LOCALIZAR,
  ATALHO_LOCALIZAR_ANTERIOR,
  ATALHO_LOCALIZAR_PROXIMA,
  contadorDeOcorrencias,
  DIFERENCIAR_MAIUSCULAS,
  FECHAR,
  IR_PARA_A_LINHA,
  linhaDeUmAte,
  LOCALIZAR,
  LOCALIZAR_ANTERIOR,
  LOCALIZAR_PROXIMA,
  MARCA_DE_MAIUSCULAS,
  NENHUM_RESULTADO,
} from '../../compartilhado/textos';
import { Tooltip } from '../comum/Tooltip';
import { TETO_DA_CONTAGEM, type EstadoDeLocalizar } from './localizar';

interface Propriedades {
  estado: EstadoDeLocalizar;
  aoMudarConsulta(consulta: string): void;
  aoDiferenciar(ligado: boolean): void;
  aoIr(sentido: 1 | -1): void;
  aoFechar(): void;
}

/** R-04.3: "n de total", "999+" acima de 999, "Nenhum resultado", e nada com a consulta vazia. */
function textoDoContador({ consulta, total, indice }: EstadoDeLocalizar): string {
  if (consulta === '') return '';
  if (total === 0) return NENHUM_RESULTADO;
  return contadorDeOcorrencias(indice, total >= TETO_DA_CONTAGEM ? TETO_DA_CONTAGEM : total);
}

/**
 * A barra de localizar (F-04), no canto superior direito do editor: o campo, o contador (anunciado a leitor de tela,
 * R-04.3), a alternância "Diferenciar maiúsculas" (Alt+C, R-04.4) e os botões "Anterior", "Próxima" e "Fechar", cada um com
 * a dica e o atalho (R-04.2). Enter vai à próxima e Shift+Enter à anterior; Esc fecha. F3, Shift+F3 e Ctrl+F são atalhos da
 * região do editor (`AreaDoEditor`). O estado é o da aba (`localizar.ts`); aqui só a tela. A referência é a do campo.
 */
export const BarraDeLocalizar = forwardRef<HTMLInputElement, Propriedades>(function BarraDeLocalizar({ estado, aoMudarConsulta, aoDiferenciar, aoIr, aoFechar }, campo) {
  const aoTeclar = (evento: KeyboardEvent<HTMLDivElement>) => {
    if (evento.key === 'Escape') aoFechar();
    else if (evento.key === 'Enter' && evento.target instanceof HTMLInputElement && !evento.ctrlKey && !evento.altKey) aoIr(evento.shiftKey ? -1 : 1);
    else return;
    evento.preventDefault();
    evento.stopPropagation();
  };

  return (
    <div className="barra-do-editor" role="search" aria-label={LOCALIZAR} data-barra="localizar" onKeyDown={aoTeclar}>
      <input
        ref={campo}
        type="text"
        className="barra-do-editor__campo"
        aria-label={LOCALIZAR}
        placeholder={LOCALIZAR}
        spellCheck={false}
        autoComplete="off"
        data-foco="localizar"
        value={estado.consulta}
        onChange={(evento) => aoMudarConsulta(evento.target.value)}
      />
      <span className="barra-do-editor__contador" role="status" aria-live="polite" data-parte="contador">
        {textoDoContador(estado)}
      </span>
      <Tooltip texto={DIFERENCIAR_MAIUSCULAS} atalho={ATALHO_DIFERENCIAR_MAIUSCULAS} descricao="">
        <button
          type="button"
          className="barra-do-editor__botao barra-do-editor__alternar"
          aria-label={DIFERENCIAR_MAIUSCULAS}
          aria-pressed={estado.sensivel}
          aria-keyshortcuts="Alt+C"
          data-acao="diferenciar"
          onClick={() => aoDiferenciar(!estado.sensivel)}
        >
          {MARCA_DE_MAIUSCULAS}
          {/* O segundo sinal além da cor (R-06.2; tokens.md, "botão", selecionado). */}
          {estado.sensivel && <span aria-hidden="true">✓</span>}
        </button>
      </Tooltip>
      <Tooltip texto={LOCALIZAR_ANTERIOR} atalho={ATALHO_LOCALIZAR_ANTERIOR} descricao="">
        <button type="button" className="barra-do-editor__botao" aria-label={LOCALIZAR_ANTERIOR} aria-keyshortcuts="Shift+Enter Shift+F3" data-acao="anterior" onClick={() => aoIr(-1)}>
          ↑
        </button>
      </Tooltip>
      <Tooltip texto={LOCALIZAR_PROXIMA} atalho={ATALHO_LOCALIZAR_PROXIMA} lado="abaixo-fim" descricao="">
        <button type="button" className="barra-do-editor__botao" aria-label={LOCALIZAR_PROXIMA} aria-keyshortcuts="Enter F3" data-acao="proxima" onClick={() => aoIr(1)}>
          ↓
        </button>
      </Tooltip>
      <Tooltip texto={FECHAR} atalho={ATALHO_FECHAR_LOCALIZAR} lado="abaixo-fim" descricao="">
        <button type="button" className="barra-do-editor__botao" aria-label={FECHAR} aria-keyshortcuts="Escape" data-acao="fechar" onClick={aoFechar}>
          ×
        </button>
      </Tooltip>
    </div>
  );
});

/**
 * Ir para linha (Ctrl+G, R-03.3): um campo no mesmo lugar e desenho da barra de localizar. Enter leva o cursor à linha
 * (limitada às que existem) e devolve o foco ao editor; Esc e perder o foco fecham sem mover.
 */
export function BarraIrParaLinha({ linhas, aoIr, aoFechar }: { linhas: number; aoIr(linha: number): void; aoFechar(): void }) {
  const campo = useRef<HTMLInputElement>(null);
  const [valor, setValor] = useState('');
  useEffect(() => campo.current?.focus(), []);

  const aoTeclar = (evento: KeyboardEvent<HTMLDivElement>) => {
    if (evento.key === 'Escape') aoFechar();
    else if (evento.key === 'Enter') {
      const linha = Number.parseInt(valor, 10);
      if (Number.isFinite(linha)) aoIr(Math.min(linhas, Math.max(1, linha)));
      else aoFechar();
    } else return;
    evento.preventDefault();
    evento.stopPropagation();
  };

  return (
    <div className="barra-do-editor" role="group" aria-label={IR_PARA_A_LINHA} data-barra="ir-para-linha" onKeyDown={aoTeclar}>
      <input
        ref={campo}
        type="text"
        inputMode="numeric"
        className="barra-do-editor__campo"
        aria-label={IR_PARA_A_LINHA}
        placeholder={IR_PARA_A_LINHA}
        autoComplete="off"
        value={valor}
        onChange={(evento) => setValor(evento.target.value.replace(/\D/g, ''))}
        onBlur={aoFechar}
      />
      <span className="barra-do-editor__contador">{linhaDeUmAte(linhas)}</span>
    </div>
  );
}
