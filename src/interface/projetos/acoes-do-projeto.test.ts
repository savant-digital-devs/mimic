import { describe, expect, it, vi } from 'vitest';
import type { ApiMimic } from '../../compartilhado/canais';
import { falha, motivoDe, ok } from '../../compartilhado/erros';
import { falhaAoMoverProjeto } from '../../compartilhado/textos';
import { acoesDoPrincipal } from './acoes-do-projeto';

// F-17 (R-17.10, CA-17.31): "Mover para…" pelo menu do projeto que o principal recusa (a gravação que falhou) mostra o aviso de
// erro com o motivo, como as configurações do workspace fazem; NAO_ENCONTRADO é corrida com outro fechamento: sem aviso.

function api(moverPara: ReturnType<typeof vi.fn>): ApiMimic {
  return { projetos: { moverPara } } as unknown as ApiMimic;
}

describe('acoesDoPrincipal.moverPara', () => {
  it('aceito: true e nenhum aviso', async () => {
    const avisarErro = vi.fn();
    const acoes = acoesDoPrincipal(api(vi.fn(async () => ok(null))), avisarErro);
    expect(await acoes.moverPara('p1', 'w2')).toBe(true);
    expect(avisarErro).not.toHaveBeenCalled();
  });

  it('recusado pelo principal ou canal que rejeita: false e o aviso com o motivo', async () => {
    const avisarErro = vi.fn();
    const mover = vi.fn();
    mover.mockResolvedValueOnce(falha('DISCO_CHEIO')).mockRejectedValueOnce(new Error('canal caiu')).mockResolvedValueOnce(falha('NAO_ENCONTRADO'));
    const acoes = acoesDoPrincipal(api(mover), avisarErro);
    expect(await acoes.moverPara('p1', 'w2')).toBe(false);
    expect(await acoes.moverPara('p1', 'w2')).toBe(false);
    expect(await acoes.moverPara('p1', 'w2')).toBe(false);
    expect(avisarErro.mock.calls).toEqual([[falhaAoMoverProjeto(motivoDe('DISCO_CHEIO'))], [falhaAoMoverProjeto(motivoDe('INESPERADO'))]]);
  });
});
