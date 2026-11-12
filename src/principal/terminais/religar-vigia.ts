// O que o supervisor reenvia a um vigia religado. Além do processo de terminais e dos shells de pé, reenvia a queda
// recente do processo de terminais (o PID morto e os shells que falharam por ela, com as datas originais): se o vigia
// anterior morreu na mesma queda (D-116), só assim o vigia novo vê "terminais morreu" e varre os netos órfãos.
import type { EstadoTerminal } from '../../terminais/maquina-estados';

/** Até quanto tempo depois de uma queda do processo de terminais ela ainda é reenviada a um vigia religado. */
export const PRAZO_DE_ORFAOS_MS = 60_000;

export interface EntradaDeReligar {
  agora: number;
  /** Processo de terminais de pé. */
  utilidade?: { pid: number; desde: number };
  /** Última queda do processo de terminais (`em`: instante da queda). */
  utilidadeCaida?: { pid: number; desde: number; em: number };
  shells: { pid?: number; desde: number; estado: EstadoTerminal; caiuComUtilidadeEm?: number }[];
}

export type MensagemDeRegistro = { t: 'registrar'; papel: 'terminais' | 'shell'; pid: number; desde: number; ate: number };

export function mensagensDeReligar(entrada: EntradaDeReligar): MensagemDeRegistro[] {
  const { agora } = entrada;
  const recente = (em: number | undefined): em is number => em !== undefined && agora - em <= PRAZO_DE_ORFAOS_MS;
  const mensagens: MensagemDeRegistro[] = [];
  if (entrada.utilidade) mensagens.push({ t: 'registrar', papel: 'terminais', pid: entrada.utilidade.pid, desde: entrada.utilidade.desde, ate: agora });
  const caida = entrada.utilidadeCaida;
  // `ate` = instante da queda: um PID reaproveitado depois dela nunca é tomado pelo nosso.
  if (caida && recente(caida.em)) mensagens.push({ t: 'registrar', papel: 'terminais', pid: caida.pid, desde: caida.desde, ate: caida.em });
  for (const shell of entrada.shells) {
    if (shell.pid === undefined) continue;
    if (shell.estado === 'vivo' || shell.estado === 'encerrando') mensagens.push({ t: 'registrar', papel: 'shell', pid: shell.pid, desde: shell.desde, ate: agora });
    else if (shell.estado === 'falha' && recente(shell.caiuComUtilidadeEm)) mensagens.push({ t: 'registrar', papel: 'shell', pid: shell.pid, desde: shell.desde, ate: shell.caiuComUtilidadeEm });
  }
  return mensagens;
}
