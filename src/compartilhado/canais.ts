// Nomes dos canais entre a interface (pelo preload) e o principal. Um só lugar para os dois lados.

/** Canais do uso normal. */
export const CANAIS = {
  listarTerminais: 'terminais:listar',
  pedirPorta: 'terminais:pedir-porta',
  /** Principal -> interface: o MessagePort concedido chega junto, com o `terminalId` como dado. */
  portaConcedida: 'terminais:porta-concedida',
  /** Principal -> interface: o estado de um terminal mudou. */
  terminalMudou: 'terminais:mudou',
} as const;

/** Resumo de um terminal para a interface: nunca leva caminho, comando nem ambiente. */
export interface TerminalResumido {
  id: string;
  estado: string;
}

/** Mensagem que o preload posta na janela para entregar a porta concedida (o MessagePort vai em `ports`). */
export const MARCADOR_DE_PORTA = 'mimic:porta-concedida';
