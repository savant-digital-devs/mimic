import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EstadoTerminal } from '../../terminais/maquina-estados';
import { ObservacaoDosTerminais } from './observacao';

interface Falso {
  pid?: number;
  estado: EstadoTerminal;
}

describe('ObservacaoDosTerminais (lado do supervisor)', () => {
  let terminais: Map<string, Falso>;
  let enviadas: Record<string, string | number>[];
  let logs: string[];
  let avisos: [string, boolean][];
  let ligado: boolean;
  let observacao: ObservacaoDosTerminais;

  beforeEach(() => {
    vi.useFakeTimers();
    terminais = new Map<string, Falso>([
      ['a', { pid: 10, estado: 'vivo' }],
      ['b', { pid: 20, estado: 'vivo' }],
    ]);
    enviadas = [];
    logs = [];
    avisos = [];
    ligado = true;
    observacao = new ObservacaoDosTerminais({
      enviar: (mensagem) => enviadas.push(mensagem),
      vigiaLigado: () => ligado,
      terminal: (id) => terminais.get(id),
      log: (codigo) => logs.push(codigo),
      prazoDeDesobservarMs: 1000,
    });
    observacao.aoEmExecucao((id, valor) => avisos.push([id, valor]));
  });

  afterEach(() => vi.useRealTimers());

  describe('observar e avisos', () => {
    it('observar de novo o mesmo terminal não repete o pedido ao vigia', () => {
      observacao.observar('a');
      observacao.observar('a');
      expect(enviadas).toEqual([{ t: 'observar', pid: 10 }]);
    });

    it('a lista do console chega só para terminal observado e vivo, com os processos válidos', () => {
      const vistos: [string, unknown][] = [];
      observacao.aoConsole((id, processos) => vistos.push([id, processos]));
      observacao.observar('a');
      observacao.aoEvento({ t: 'console', pid: 10, processos: [{ pid: 55, criado: 9 }, { pid: 'x' }, null] });
      observacao.aoEvento({ t: 'console', pid: 20, processos: [{ pid: 56, criado: 9 }] });
      expect(vistos).toEqual([['a', [{ pid: 55, criado: 9 }]]]);
    });

    it('observar terminal vivo manda observar {pid} ao vigia', () => {
      observacao.observar('a');
      expect(enviadas).toEqual([{ t: 'observar', pid: 10 }]);
    });

    it('terminal sem PID ou fora de vivo não é observado', () => {
      terminais.set('c', { estado: 'iniciando' });
      terminais.set('d', { pid: 40, estado: 'encerrando' });
      observacao.observar('c');
      observacao.observar('d');
      observacao.observar('inexistente');
      expect(enviadas).toEqual([]);
    });

    it('em-execucao só chega ao ouvinte para terminal observado e vivo', () => {
      observacao.observar('a');
      observacao.aoEvento({ t: 'em-execucao', pid: 10, valor: true });
      observacao.aoEvento({ t: 'em-execucao', pid: 20, valor: true });
      terminais.get('a')!.estado = 'encerrando';
      observacao.aoEvento({ t: 'em-execucao', pid: 10, valor: false });
      expect(avisos).toEqual([['a', true]]);
    });

    it('evento malformado é ignorado', () => {
      observacao.observar('a');
      observacao.aoEvento({ t: 'em-execucao', pid: '10', valor: true });
      observacao.aoEvento({ t: 'em-execucao', pid: 10, valor: 'sim' });
      expect(avisos).toEqual([]);
    });
  });

  describe('handshake antes de encerrar', () => {
    it('terminal observado: manda desobservar e só resolve com a confirmação', async () => {
      observacao.observar('a');
      let pronto = false;
      const espera = observacao.antesDeEncerrar('a').then(() => (pronto = true));
      expect(enviadas.at(-1)).toEqual({ t: 'desobservar', pid: 10 });
      await vi.advanceTimersByTimeAsync(500);
      expect(pronto).toBe(false);
      observacao.aoEvento({ t: 'desobservado', pid: 10 });
      await espera;
      expect(pronto).toBe(true);
      expect(logs).toEqual([]);
    });

    it('confirmação de outro PID não libera', async () => {
      observacao.observar('a');
      let pronto = false;
      void observacao.antesDeEncerrar('a').then(() => (pronto = true));
      observacao.aoEvento({ t: 'desobservado', pid: 20 });
      await vi.advanceTimersByTimeAsync(10);
      expect(pronto).toBe(false);
      await vi.advanceTimersByTimeAsync(1000);
    });

    it('sem confirmação em 1 s: segue e registra vigia.desobservar-sem-confirmacao', async () => {
      observacao.observar('a');
      let pronto = false;
      void observacao.antesDeEncerrar('a').then(() => (pronto = true));
      await vi.advanceTimersByTimeAsync(999);
      expect(pronto).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      expect(pronto).toBe(true);
      expect(logs).toEqual(['vigia.desobservar-sem-confirmacao']);
    });

    it('o vigia cair libera quem esperava, sem log de prazo', async () => {
      observacao.observar('a');
      observacao.observar('b');
      const espera = Promise.all([observacao.antesDeEncerrar('a'), observacao.antesDeEncerrar('b')]);
      observacao.vigiaCaiu();
      await espera;
      await vi.advanceTimersByTimeAsync(2000);
      expect(logs).toEqual([]);
    });

    it('terminal não observado (ou vigia desligado) não espera nada', async () => {
      await observacao.antesDeEncerrar('a');
      observacao.observar('b');
      ligado = false;
      await observacao.antesDeEncerrar('b');
      expect(enviadas).toEqual([{ t: 'observar', pid: 20 }]);
    });

    it('depois de encerrar, o terminal deixa de ser observado (avisos atrasados não passam)', async () => {
      observacao.observar('a');
      const espera = observacao.antesDeEncerrar('a');
      observacao.aoEvento({ t: 'desobservado', pid: 10 });
      await espera;
      observacao.aoEvento({ t: 'em-execucao', pid: 10, valor: true });
      expect(avisos).toEqual([]);
    });
  });

  describe('observacao-parou', () => {
    it('terminal ainda vivo: pede observar de novo uma vez', () => {
      observacao.observar('a');
      observacao.aoEvento({ t: 'observacao-parou', pid: 10, motivo: 'consulta-falhou' });
      expect(enviadas).toEqual([
        { t: 'observar', pid: 10 },
        { t: 'observar', pid: 10 },
      ]);
      expect(avisos).toEqual([]);
    });

    it('parou de novo sem nenhum aviso no meio: desiste e limpa o indicador (false)', () => {
      observacao.observar('a');
      observacao.aoEvento({ t: 'observacao-parou', pid: 10, motivo: 'consulta-falhou' });
      observacao.aoEvento({ t: 'observacao-parou', pid: 10, motivo: 'consulta-falhou' });
      expect(enviadas).toHaveLength(2);
      expect(avisos).toEqual([['a', false]]);
      observacao.aoEvento({ t: 'em-execucao', pid: 10, valor: true });
      expect(avisos).toEqual([['a', false]]);
    });

    it('um aviso entre as paradas renova a tentativa', () => {
      observacao.observar('a');
      observacao.aoEvento({ t: 'observacao-parou', pid: 10, motivo: 'consulta-falhou' });
      observacao.aoEvento({ t: 'em-execucao', pid: 10, valor: true });
      observacao.aoEvento({ t: 'observacao-parou', pid: 10, motivo: 'consulta-falhou' });
      expect(enviadas).toHaveLength(3);
      expect(avisos).toEqual([['a', true]]);
    });

    it('terminal que já não está vivo: limpa o indicador sem pedir de novo', () => {
      observacao.observar('a');
      terminais.get('a')!.estado = 'encerrando';
      observacao.aoEvento({ t: 'observacao-parou', pid: 10, motivo: 'consulta-falhou' });
      expect(enviadas).toHaveLength(1);
      expect(avisos).toEqual([['a', false]]);
    });

    it('de PID que ninguém observa: ignorado', () => {
      observacao.aoEvento({ t: 'observacao-parou', pid: 10, motivo: 'consulta-falhou' });
      expect(enviadas).toEqual([]);
      expect(avisos).toEqual([]);
    });
  });

  describe('observacao-parou com nao-conferido (C2: nova tentativa com atraso)', () => {
    const naoConferido = { t: 'observacao-parou', pid: 10, motivo: 'nao-conferido' };

    it('não pede de novo na hora: pede observar 500 ms depois', async () => {
      observacao.observar('a');
      observacao.aoEvento(naoConferido);
      expect(enviadas).toEqual([{ t: 'observar', pid: 10 }]);
      await vi.advanceTimersByTimeAsync(499);
      expect(enviadas).toHaveLength(1);
      await vi.advanceTimersByTimeAsync(1);
      expect(enviadas).toEqual([
        { t: 'observar', pid: 10 },
        { t: 'observar', pid: 10 },
      ]);
      expect(avisos).toEqual([]);
      expect(vi.getTimerCount()).toBe(0);
    });

    it('a segunda recusa depois da nova tentativa limpa o indicador e não pede de novo', async () => {
      observacao.observar('a');
      observacao.aoEvento(naoConferido);
      await vi.advanceTimersByTimeAsync(500);
      observacao.aoEvento(naoConferido);
      await vi.advanceTimersByTimeAsync(2000);
      expect(enviadas).toHaveLength(2);
      expect(avisos).toEqual([['a', false]]);
      // Já não é observado: aviso atrasado não passa.
      observacao.aoEvento({ t: 'em-execucao', pid: 10, valor: true });
      expect(avisos).toEqual([['a', false]]);
    });

    it('a recusa seguida de em-execucao renova a tentativa: a recusa seguinte agenda outra', async () => {
      observacao.observar('a');
      observacao.aoEvento(naoConferido);
      await vi.advanceTimersByTimeAsync(500);
      observacao.aoEvento({ t: 'em-execucao', pid: 10, valor: true });
      observacao.aoEvento(naoConferido);
      expect(enviadas).toHaveLength(2);
      await vi.advanceTimersByTimeAsync(500);
      expect(enviadas).toHaveLength(3);
      expect(avisos).toEqual([['a', true]]);
    });

    it('antesDeEncerrar durante a espera cancela a nova tentativa: depois dos 500 ms só saiu o desobservar', async () => {
      observacao.observar('a');
      observacao.aoEvento(naoConferido);
      const espera = observacao.antesDeEncerrar('a');
      observacao.aoEvento({ t: 'desobservado', pid: 10 });
      await espera;
      await vi.advanceTimersByTimeAsync(1000);
      expect(enviadas).toEqual([
        { t: 'observar', pid: 10 },
        { t: 'desobservar', pid: 10 },
      ]);
      expect(avisos).toEqual([]);
    });

    it('aoTerminalSair e esquecerTudo durante a espera cancelam a nova tentativa', async () => {
      observacao.observar('a');
      observacao.observar('b');
      observacao.aoEvento(naoConferido);
      observacao.aoEvento({ t: 'observacao-parou', pid: 20, motivo: 'nao-conferido' });
      expect(vi.getTimerCount()).toBe(2);
      observacao.aoTerminalSair('a');
      expect(vi.getTimerCount()).toBe(1);
      observacao.esquecerTudo();
      expect(vi.getTimerCount()).toBe(0);
      await vi.advanceTimersByTimeAsync(1000);
      expect(enviadas).toHaveLength(2);
      expect(avisos).toEqual([]);
    });

    it('terminal que saiu de vivo ou trocou de PID durante a espera: no disparo, limpa o indicador sem pedir', async () => {
      observacao.observar('a');
      observacao.observar('b');
      observacao.aoEvento(naoConferido);
      observacao.aoEvento({ t: 'observacao-parou', pid: 20, motivo: 'nao-conferido' });
      terminais.get('a')!.estado = 'encerrando';
      terminais.get('b')!.pid = 21;
      await vi.advanceTimersByTimeAsync(500);
      expect(enviadas).toHaveLength(2);
      expect(avisos).toEqual([
        ['a', false],
        ['b', false],
      ]);
      // Não são mais observados.
      enviadas.length = 0;
      observacao.reenviar();
      expect(enviadas).toEqual([]);
    });

    it('observar explícito durante a espera pede na hora e cancela o agendado', async () => {
      observacao.observar('a');
      observacao.aoEvento(naoConferido);
      observacao.observar('a');
      expect(enviadas).toHaveLength(2);
      expect(vi.getTimerCount()).toBe(0);
      await vi.advanceTimersByTimeAsync(1000);
      expect(enviadas).toHaveLength(2);
      // A tentativa foi zerada pelo observar explícito: a recusa seguinte agenda de novo.
      observacao.aoEvento(naoConferido);
      await vi.advanceTimersByTimeAsync(500);
      expect(enviadas).toHaveLength(3);
      expect(avisos).toEqual([]);
    });

    it('motivo desconhecido ou ausente mantém a nova tentativa imediata', () => {
      observacao.observar('a');
      observacao.observar('b');
      observacao.aoEvento({ t: 'observacao-parou', pid: 10, motivo: 'outro' });
      observacao.aoEvento({ t: 'observacao-parou', pid: 20 });
      expect(enviadas).toEqual([
        { t: 'observar', pid: 10 },
        { t: 'observar', pid: 20 },
        { t: 'observar', pid: 10 },
        { t: 'observar', pid: 20 },
      ]);
      expect(vi.getTimerCount()).toBe(0);
    });

    it('atrasoDeNovaTentativaMs é respeitado', async () => {
      const enviadasComAtraso: Record<string, string | number>[] = [];
      const comAtraso = new ObservacaoDosTerminais({
        enviar: (mensagem) => enviadasComAtraso.push(mensagem),
        vigiaLigado: () => true,
        terminal: (id) => terminais.get(id),
        log: () => undefined,
        atrasoDeNovaTentativaMs: 1200,
      });
      comAtraso.observar('a');
      comAtraso.aoEvento(naoConferido);
      await vi.advanceTimersByTimeAsync(1199);
      expect(enviadasComAtraso).toHaveLength(1);
      await vi.advanceTimersByTimeAsync(1);
      expect(enviadasComAtraso).toHaveLength(2);
    });
  });

  describe('ciclo de vida', () => {
    it('reenviar (vigia religado) pede observar de novo só dos observados vivos', () => {
      observacao.observar('a');
      observacao.observar('b');
      terminais.get('b')!.estado = 'encerrando';
      enviadas.length = 0;
      observacao.reenviar();
      expect(enviadas).toEqual([{ t: 'observar', pid: 10 }]);
    });

    it('terminal que saiu e queda do processo de terminais esquecem os observados', () => {
      observacao.observar('a');
      observacao.observar('b');
      observacao.aoTerminalSair('a');
      observacao.aoEvento({ t: 'em-execucao', pid: 10, valor: true });
      observacao.esquecerTudo();
      observacao.aoEvento({ t: 'em-execucao', pid: 20, valor: true });
      enviadas.length = 0;
      observacao.reenviar();
      expect(avisos).toEqual([]);
      expect(enviadas).toEqual([]);
    });
  });
});
