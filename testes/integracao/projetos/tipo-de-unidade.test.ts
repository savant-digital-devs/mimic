// Tipo da unidade (D-110) com o powershell.exe de verdade. As regras com executor falso (mapa do DriveType, prazo, falha)
// estão em src/principal/projetos/tipo-de-unidade.test.ts; aqui ficam o processo real, o cache e a medida de tempo.
import { execFile } from 'node:child_process';
import { describe, expect, it, vi } from 'vitest';
import { criarTipoDeUnidade, type Executor } from '../../../src/principal/projetos/tipo-de-unidade';

/** Executor real, contado: cada chamada é um processo criado. */
function executorContado(): { executar: Executor; vezes: () => number } {
  let vezes = 0;
  const executar: Executor = (arquivo, args, sinal) => {
    vezes++;
    return new Promise((resolver, rejeitar) => {
      execFile(arquivo, args, { shell: false, windowsHide: true, signal: sinal, encoding: 'utf8' }, (erro, saida) => (erro ? rejeitar(erro) : resolver(saida)));
    });
  };
  return { executar, vezes: () => vezes };
}

describe('tipo de unidade com powershell.exe (D-110)', () => {
  it('C: é fixa; a segunda consulta da mesma letra não cria processo; o tempo real vai à evidência', async () => {
    const { executar, vezes } = executorContado();
    // Prazo folgado só para a medida: a primeira execução pode passar pelo Smart App Control.
    const tipo = criarTipoDeUnidade({ executar, limiteMs: 20_000 });
    const inicio = performance.now();
    expect(await tipo('c:\\windows')).toBe('fixa');
    const primeira = performance.now() - inicio;
    const meio = performance.now();
    expect(await tipo('C:\\Users')).toBe('fixa');
    const segunda = performance.now() - meio;
    console.info(`tipo de unidade: powershell.exe ${Math.round(primeira)} ms; consulta em cache ${Math.round(segunda)} ms`);
    expect(vezes()).toBe(1);
  }, 60_000);

  it('executor falso de 3 s com relógio falso dá desconhecida aos 2 s', async () => {
    vi.useFakeTimers();
    try {
      const tipo = criarTipoDeUnidade({ executar: () => new Promise((resolver) => setTimeout(() => resolver('Fixed'), 3000)) });
      let resultado: string | undefined;
      void tipo('c:\\x').then((r) => (resultado = r));
      await vi.advanceTimersByTimeAsync(2000);
      expect(resultado).toBe('desconhecida');
      await vi.advanceTimersByTimeAsync(1000);
    } finally {
      vi.useRealTimers();
    }
  });

  it('chave UNC é rede sem executor', async () => {
    const { executar, vezes } = executorContado();
    expect(await criarTipoDeUnidade({ executar })('\\\\servidor\\pasta\\proj')).toBe('rede');
    expect(vezes()).toBe(0);
  });
});
