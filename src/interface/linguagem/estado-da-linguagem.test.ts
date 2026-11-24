import { describe, expect, it } from 'vitest';
import type { EstadoDoServidor } from '../../compartilhado/linguagem/contrato';
import { criarLojaDaLinguagem, problemasDoProjeto } from './estado-da-linguagem';

const servidor = (estado: EstadoDoServidor) => ({ id: 'ts', nome: 'TypeScript e JavaScript', linguagens: ['typescript'], estado, motivo: null, reiniciadoPorMemoria: false });

describe('contagem de problemas com o servidor carregando o projeto (D-256)', () => {
  it('"carregando" vale como fora de "pronto": a contagem mostra "—" até o projeto carregar', () => {
    const loja = criarLojaDaLinguagem();
    loja.definirAba('aba1', 'p1', 'typescript', { erros: 0, avisos: 0 });
    loja.definirEstado({ projetoId: 'p1', servidores: [servidor('carregando')], restrito: false });
    expect(problemasDoProjeto(loja.obter(), 'p1')?.pronta).toBe(false);
    loja.definirEstado({ projetoId: 'p1', servidores: [servidor('pronto')], restrito: false });
    expect(problemasDoProjeto(loja.obter(), 'p1')?.pronta).toBe(true);
  });
});
