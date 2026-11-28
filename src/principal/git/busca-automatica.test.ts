import { describe, expect, it } from 'vitest';
import { ARGUMENTOS_DA_BUSCA, BUSCA_RECENTE_MS, criarBuscaAutomatica, INTERVALO_DA_BUSCA_MS, seguirOAtivo, type ProjetoParaBuscar } from './busca-automatica';

function montar(projetos: ProjetoParaBuscar[], ativo: string | null = projetos[0]?.id ?? null) {
  const buscas: string[] = [];
  const agendadas: Array<{ tarefa: () => void; ms: number }> = [];
  let relogio = 0;
  const busca = criarBuscaAutomatica({
    projetos: () => projetos,
    ativo: () => ativo,
    localizarGit: () => Promise.resolve('C:\\Git\\cmd\\git.exe'),
    buscar: (_git, raiz) => {
      buscas.push(raiz);
      return Promise.resolve(0);
    },
    agora: () => relogio,
    agendar: (tarefa, ms) => {
      agendadas.push({ tarefa, ms });
      return () => undefined;
    },
  });
  return { busca, buscas, agendadas, avancar: (ms: number) => (relogio += ms) };
}

const esperar = () => new Promise((r) => setTimeout(r, 0));

describe('busca automática do git (D-283)', () => {
  it('sem pergunta de credencial, sem ganchos, sem manutenção nem submódulos', () => {
    expect(ARGUMENTOS_DA_BUSCA).toEqual(expect.arrayContaining(['core.hooksPath=NUL', 'gc.auto=0', 'maintenance.auto=false', 'credential.interactive=never', 'fetch', '--no-recurse-submodules']));
  });

  it('busca todos os projetos passados (os confiáveis) e repete a cada 5 min', async () => {
    const t = montar([
      { id: 'a', raiz: 'C:\\back' },
      { id: 'b', raiz: 'C:\\front' },
    ]);
    t.busca.iniciar();
    t.agendadas[0]!.tarefa();
    await esperar();
    await esperar();
    expect(t.buscas).toEqual(['C:\\back', 'C:\\front']);
    expect(t.agendadas.at(-1)!.ms).toBe(INTERVALO_DA_BUSCA_MS);
  });

  it('ao virar o ativo busca já, mas não de novo antes de 1 min', async () => {
    const t = montar([{ id: 'a', raiz: 'C:\\back' }]);
    t.busca.ativoMudou();
    await esperar();
    t.busca.ativoMudou();
    await esperar();
    expect(t.buscas).toEqual(['C:\\back']);
    t.avancar(BUSCA_RECENTE_MS + 1);
    t.busca.ativoMudou();
    await esperar();
    await esperar();
    expect(t.buscas).toEqual(['C:\\back', 'C:\\back']);
  });

  it('projeto em modo restrito não entra na lista: nada é buscado', async () => {
    const t = montar([], 'a');
    t.busca.ativoMudou();
    await esperar();
    expect(t.buscas).toEqual([]);
  });
});

describe('busca automática e o projeto ativo (F-17)', () => {
  it('trocar o projeto ativo dispara a busca automática', () => {
    const ouvintes: Array<(visao: { ativoId: string | null }) => void> = [];
    let disparos = 0;
    seguirOAtivo((fn) => ouvintes.push(fn), { ativoMudou: () => (disparos += 1) });
    const avisar = (ativoId: string | null) => ouvintes.forEach((fn) => fn({ ativoId }));
    avisar('a');
    avisar('a');
    avisar('b');
    expect(disparos).toBe(2);
  });
});
