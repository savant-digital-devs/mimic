import { describe, expect, it } from 'vitest';
import { podeEscrever, transicao, type EstadoTerminal, type EventoTerminal } from './maquina-estados';
import { TerminalPty, type PtyMinimo } from './terminal';

const ESTADOS: EstadoTerminal[] = ['iniciando', 'vivo', 'encerrando', 'encerrado', 'falha'];
const EVENTOS: EventoTerminal[] = ['iniciou', 'falhou', 'pediu-encerrar', 'saiu'];

// Tabela completa: cada par (estado, evento) é permitido com um destino ou proibido.
const PERMITIDAS: Record<string, EstadoTerminal> = {
  'iniciando:iniciou': 'vivo',
  'iniciando:falhou': 'falha',
  'iniciando:pediu-encerrar': 'encerrando',
  'vivo:pediu-encerrar': 'encerrando',
  'vivo:saiu': 'encerrado',
  'vivo:falhou': 'falha',
  'encerrando:iniciou': 'encerrando',
  'encerrando:pediu-encerrar': 'encerrando',
  'encerrando:saiu': 'encerrado',
  'encerrando:falhou': 'falha',
};

describe('máquina de estados do terminal', () => {
  for (const estado of ESTADOS) {
    for (const evento of EVENTOS) {
      const destino = PERMITIDAS[`${estado}:${evento}`];
      if (destino) {
        it(`${estado} + ${evento} leva a ${destino}`, () => {
          expect(transicao(estado, evento)).toBe(destino);
        });
      } else {
        it(`${estado} + ${evento} é proibida e lança`, () => {
          expect(() => transicao(estado, evento)).toThrow(/proibida/);
        });
      }
    }
  }

  it('só o estado vivo aceita escrita', () => {
    expect(ESTADOS.filter(podeEscrever)).toEqual(['vivo']);
  });
});

function ptyFalso() {
  const escritas: string[] = [];
  let aoSair: (codigo: number) => void = () => undefined;
  const pty: PtyMinimo = {
    pid: 1234,
    write: (dados) => void escritas.push(dados),
    resize: () => undefined,
    kill: () => undefined,
    pause: () => undefined,
    resume: () => undefined,
    onData: () => undefined,
    onExit: (ouvinte) => void (aoSair = ouvinte),
  };
  return { pty, escritas, sair: (codigo: number) => aoSair(codigo) };
}

describe('TerminalPty', () => {
  it('escrever em terminal vivo repassa ao pseudoterminal', () => {
    const { pty, escritas } = ptyFalso();
    const terminal = new TerminalPty(pty, () => undefined, () => undefined);
    terminal.escrever('abc');
    expect(terminal.estado).toBe('vivo');
    expect(escritas).toEqual(['abc']);
  });

  it('escrever depois de pedir o encerramento ou depois de sair é ignorado, sem lançar', () => {
    const { pty, escritas, sair } = ptyFalso();
    const codigos: number[] = [];
    const terminal = new TerminalPty(pty, () => undefined, (codigo) => codigos.push(codigo));
    terminal.encerrar();
    expect(terminal.estado).toBe('encerrando');
    terminal.escrever('depois do pedido');
    sair(0);
    expect(terminal.estado).toBe('encerrado');
    terminal.escrever('depois da saída');
    expect(escritas).toEqual([]);
    expect(codigos).toEqual([0]);
  });

  it('pausar e retomar a leitura só valem para terminal vivo', () => {
    const chamadas: string[] = [];
    const { pty, sair } = ptyFalso();
    const terminal = new TerminalPty({ ...pty, pause: () => void chamadas.push('pause'), resume: () => void chamadas.push('resume') }, () => undefined, () => undefined);
    terminal.pausar();
    terminal.retomar();
    sair(0);
    terminal.pausar();
    terminal.retomar();
    expect(chamadas).toEqual(['pause', 'resume']);
  });

  it('pedir o encerramento duas vezes não lança nem mata duas vezes', () => {
    let mortes = 0;
    const { pty } = ptyFalso();
    const terminal = new TerminalPty({ ...pty, kill: () => void mortes++ }, () => undefined, () => undefined);
    terminal.encerrar();
    terminal.encerrar();
    expect(mortes).toBe(1);
  });
});
