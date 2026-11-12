export type EstadoTerminal = 'iniciando' | 'vivo' | 'encerrando' | 'encerrado' | 'falha';
export type EventoTerminal = 'iniciou' | 'falhou' | 'pediu-encerrar' | 'saiu';

// Só as transições listadas existem; qualquer outra é um erro de programação e lança.
// `encerrando + iniciou` fica em `encerrando`: o pedido de encerrar pode chegar antes da confirmação de início.
const TABELA: Record<EstadoTerminal, Partial<Record<EventoTerminal, EstadoTerminal>>> = {
  iniciando: { iniciou: 'vivo', falhou: 'falha', 'pediu-encerrar': 'encerrando' },
  vivo: { 'pediu-encerrar': 'encerrando', saiu: 'encerrado', falhou: 'falha' },
  encerrando: { iniciou: 'encerrando', 'pediu-encerrar': 'encerrando', saiu: 'encerrado', falhou: 'falha' },
  encerrado: {},
  falha: {},
};

export function transicao(estado: EstadoTerminal, evento: EventoTerminal): EstadoTerminal {
  const proximo = TABELA[estado][evento];
  if (proximo === undefined) throw new Error(`transição proibida: "${evento}" no estado "${estado}"`);
  return proximo;
}

/** Só um terminal vivo recebe escrita; nos demais estados ela é ignorada. */
export function podeEscrever(estado: EstadoTerminal): boolean {
  return estado === 'vivo';
}
