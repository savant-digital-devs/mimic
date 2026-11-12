import { describe, expect, it, vi } from 'vitest';

vi.mock('../log/log', () => ({
  registrar: vi.fn(() => {
    throw new Error('EACCES: não foi possível criar a pasta de logs');
  }),
  registrarErro: vi.fn(() => {
    throw new Error('EACCES: não foi possível criar a pasta de logs');
  }),
}));

import { registrar } from '../log/log';
import { testeDeFumacaDosNativos } from './teste-de-fumaca';

describe('teste de fumaça dos nativos', () => {
  it('não lança quando o registro no log falha (a janela precisa abrir mesmo assim)', () => {
    expect(() => testeDeFumacaDosNativos()).not.toThrow();
    expect(registrar).toHaveBeenCalled();
  });
});
