import { useEffect, useSyncExternalStore } from 'react';
import { cortarEm, LIMITE_DO_CHIP, type ContextoDoProjeto } from '../../compartilhado/contexto/contrato';
import { abaDaPr, ATALHO_DO_PAINEL, chipFalado, TASK_E_PR, VINCULAR_TASK } from '../../compartilhado/textos';
import { Tooltip } from '../comum/Tooltip';
import type { ProjetoNaBarra } from '../estado/contrato';
import { useLoja } from '../estado/usar-loja';
import { estadoDoContexto } from './fonte-do-contexto';
import { alternarPainel, motivoDaPr, motivoDaTask } from './painel';
import './contexto.css';

/** R-06.12: sem espaço na barra, o chip mostra só a task; depois, só um ícone. */
export type CorteDoChip = 'inteiro' | 'so-task' | 'so-icone';

/** O texto do chip (R-16.2, R-16.11): o que existir, task e PR, com no máximo 24 caracteres; sem nenhum, "Vincular task". */
export function textoDoChip(contexto: ContextoDoProjeto, corte: CorteDoChip): string {
  const task = contexto.task.id;
  const pr = contexto.pr.numero === null ? null : abaDaPr(contexto.pr.numero);
  if (task === null && pr === null) return VINCULAR_TASK;
  const partes = corte === 'inteiro' ? [task, pr] : [task ?? pr];
  return cortarEm(partes.filter((parte) => parte !== null).join(' · '), LIMITE_DO_CHIP);
}

interface Propriedades {
  projeto: ProjetoNaBarra;
  corte: CorteDoChip;
}

/**
 * O chip de contexto da barra de título (R-16.2, R-16.11; `.chip` do mockup): um botão que abre e fecha o painel, com o
 * identificador da task e o número da PR. Painel aberto: aparência pressionada, com o ponto virando anel (o segundo sinal).
 * Com problema (token recusado, erro), ganha a exclamação, com o motivo na dica. Projeto sem git não tem chip. Todo texto
 * vindo de fora entra como texto puro, já validado pelo principal (o identificador é de lista fechada e o número é número).
 */
export function ChipDeContexto({ projeto, corte }: Propriedades) {
  const loja = useLoja();
  const armazem = estadoDoContexto();
  const contexto = useSyncExternalStore(armazem.assinar, () => armazem.retrato(projeto.id));

  useEffect(() => armazem.pedir(projeto.id), [armazem, projeto.id]);

  if (contexto === null || !contexto.comGit) return null;

  const aberto = projeto.interface.painelAberto;
  const inteiro = textoDoChip(contexto, 'inteiro');
  const texto = textoDoChip(contexto, corte);
  const semVinculo = contexto.task.id === null && contexto.pr.numero === null;
  // A contagem do limite de pedidos não é problema a marcar: passa sozinha.
  const problema = (contexto.task.erro !== null && contexto.task.erro !== 'limite' ? motivoDaTask(contexto.task, Date.now()) : null) ?? motivoDaPr(contexto.pr);
  const carregando = contexto.task.carregando || contexto.pr.carregando;

  return (
    <Tooltip texto={inteiro === VINCULAR_TASK ? VINCULAR_TASK : `${TASK_E_PR}: ${inteiro}`} detalhes={problema === null ? [] : [problema]} atalho={ATALHO_DO_PAINEL} lado="abaixo-fim" descricao="">
      <button
        type="button"
        className="chip sem-arrasto"
        data-parte="chip"
        data-foco="chip"
        data-sem-vinculo={semVinculo || undefined}
        data-corte={corte}
        aria-pressed={aberto}
        aria-keyshortcuts="Control+Shift+K"
        aria-label={chipFalado(inteiro, problema)}
        onClick={() => alternarPainel(loja, projeto.id)}
      >
        {carregando ? <span className="indicador chip__indicador" aria-hidden="true" /> : <span className="chip__ponto" aria-hidden="true" />}
        {corte !== 'so-icone' && <span className="chip__texto">{texto}</span>}
        {problema !== null && (
          <span className="chip__alerta" aria-hidden="true">
            !
          </span>
        )}
      </button>
    </Tooltip>
  );
}
