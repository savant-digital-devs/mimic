import { describe, expect, it } from 'vitest';
import { LIMITE_DE_ALTERACOES } from '../../compartilhado/git/detalhes';
import { criarLeitorDeDetalhes, estadoDaEntrada, lerReferencias, lerStatus } from './detalhes';
import { criarExecutorDoGit, type PedidoAoGit } from './executor';

// D-258: os detalhes git do menu da branch (branches e arquivos alterados).

describe('estadoDaEntrada', () => {
  it('lê índice e pasta de trabalho do porcelain v1', () => {
    expect(estadoDaEntrada(' ', 'M')).toEqual({ estado: 'modificado', preparado: false });
    expect(estadoDaEntrada('M', ' ')).toEqual({ estado: 'modificado', preparado: true });
    expect(estadoDaEntrada('A', ' ')).toEqual({ estado: 'adicionado', preparado: true });
    expect(estadoDaEntrada(' ', 'D')).toEqual({ estado: 'apagado', preparado: false });
    expect(estadoDaEntrada('R', ' ')).toEqual({ estado: 'renomeado', preparado: true });
    expect(estadoDaEntrada('?', '?')).toEqual({ estado: 'nao-rastreado', preparado: false });
    expect(estadoDaEntrada('U', 'U')).toEqual({ estado: 'conflito', preparado: false });
    expect(estadoDaEntrada('A', 'A')).toEqual({ estado: 'conflito', preparado: false });
    expect(estadoDaEntrada('!', '!')).toBeNull();
  });
});

describe('lerStatus', () => {
  it('separa por \\0, pula o nome antigo do renomeado e ignora entrada curta', () => {
    const saida = [' M src/a.ts', 'R  novo.ts', 'velho.ts', '?? pasta/b.ts', 'x', ''].join('\0');
    expect(lerStatus(saida)).toEqual({
      alteracoes: [
        { caminho: 'src/a.ts', estado: 'modificado', preparado: false },
        { caminho: 'novo.ts', estado: 'renomeado', preparado: true },
        { caminho: 'pasta/b.ts', estado: 'nao-rastreado', preparado: false },
      ],
      alem: 0,
    });
  });

  it('acima do teto, o resto vira contagem', () => {
    const saida = Array.from({ length: LIMITE_DE_ALTERACOES + 3 }, (_, i) => ` M f${i}.ts`).join('\0');
    const lido = lerStatus(saida);
    expect(lido.alteracoes).toHaveLength(LIMITE_DE_ALTERACOES);
    expect(lido.alem).toBe(3);
  });
});

describe('lerReferencias', () => {
  it('separa locais e do remoto, sem o HEAD simbólico', () => {
    const saida = 'refs/heads/main\r\nrefs/heads/feat/x\nrefs/remotes/origin/HEAD\nrefs/remotes/origin/main\nrefs/tags/v1\n';
    expect(lerReferencias(saida)).toEqual({ locais: ['main', 'feat/x'], remotas: ['origin/main'] });
  });
});

describe('criarLeitorDeDetalhes', () => {
  it('junta as três leituras e devolve null sem git ou sem repositório', async () => {
    const pedidos: PedidoAoGit[] = [];
    const leitor = criarLeitorDeDetalhes({
      resolver: () => Promise.resolve('C:\\git\\git.exe'),
      executar: (pedido) => {
        pedidos.push(pedido);
        const sub = pedido.args[0];
        if (sub === 'for-each-ref') return Promise.resolve({ tipo: 'saiu', codigo: 0, saida: 'refs/heads/main\n', erro: '' });
        if (sub === 'status') return Promise.resolve({ tipo: 'saiu', codigo: 0, saida: ' M a.ts\0', erro: '' });
        return Promise.resolve({ tipo: 'saiu', codigo: 0, saida: 'main\n', erro: '' });
      },
    });
    expect(await leitor.ler('C:\\p', [])).toEqual({ atual: 'main', locais: ['main'], remotas: [], alteracoes: [{ caminho: 'a.ts', estado: 'modificado', preparado: false }], alem: 0 });
    expect(pedidos.every((p) => p.pasta === 'C:\\p')).toBe(true);

    const semGit = criarLeitorDeDetalhes({ resolver: () => Promise.resolve(null) });
    expect(await semGit.ler('C:\\p', [])).toBeNull();
    const semRepositorio = criarLeitorDeDetalhes({
      resolver: () => Promise.resolve('C:\\git\\git.exe'),
      executar: () => Promise.resolve({ tipo: 'saiu', codigo: 128, saida: '', erro: 'fatal' }),
    });
    expect(await semRepositorio.ler('C:\\p', [])).toBeNull();
  });
});

describe('executor: status só na forma de máquina', () => {
  it('recusa status com outros argumentos sem subir processo', async () => {
    let subiu = 0;
    const executar = criarExecutorDoGit({
      subir: (_a, _b, _c, fim) => {
        subiu++;
        fim(null, '', '');
        return { pid: undefined, kill: () => true };
      },
    });
    expect(await executar({ git: 'g', pasta: 'p', args: ['status'] })).toEqual({ tipo: 'falhou' });
    expect(await executar({ git: 'g', pasta: 'p', args: ['status', '--porcelain=v1', '-z', '--untracked-files=all', '--ignored'] })).toEqual({ tipo: 'falhou' });
    expect(subiu).toBe(0);
    expect(await executar({ git: 'g', pasta: 'p', args: ['status', '--porcelain=v1', '-z', '--untracked-files=all'] })).toEqual({ tipo: 'saiu', codigo: 0, saida: '', erro: '' });
    expect(subiu).toBe(1);
  });
});
