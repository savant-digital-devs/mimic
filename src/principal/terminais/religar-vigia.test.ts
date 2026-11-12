import { describe, expect, it } from 'vitest';
import { mensagensDeReligar, PRAZO_DE_ORFAOS_MS } from './religar-vigia';

const AGORA = 1_000_000;

describe('mensagensDeReligar', () => {
  it('processo de terminais de pé: registra ele e os shells vivos ou encerrando, com a data original', () => {
    const mensagens = mensagensDeReligar({
      agora: AGORA,
      utilidade: { pid: 5, desde: 100 },
      shells: [
        { pid: 10, desde: 200, estado: 'vivo' },
        { pid: 11, desde: 210, estado: 'encerrando' },
        { pid: 12, desde: 220, estado: 'encerrado' },
        { desde: 230, estado: 'iniciando' },
      ],
    });
    expect(mensagens).toEqual([
      { t: 'registrar', papel: 'terminais', pid: 5, desde: 100, ate: AGORA },
      { t: 'registrar', papel: 'shell', pid: 10, desde: 200, ate: AGORA },
      { t: 'registrar', papel: 'shell', pid: 11, desde: 210, ate: AGORA },
    ]);
  });

  it('o processo de terminais caiu antes do vigia: reenvia ele (morto) e os shells que falharam pela queda', () => {
    // Sem isso o vigia novo nunca vê "terminais morreu" e os netos dos shells daquela queda vazam.
    const mensagens = mensagensDeReligar({
      agora: AGORA,
      utilidadeCaida: { pid: 5, desde: 100, em: AGORA - 300 },
      shells: [
        { pid: 10, desde: 200, estado: 'falha', caiuComUtilidadeEm: AGORA - 300 },
        { pid: 11, desde: 210, estado: 'falha' },
        { desde: 220, estado: 'falha', caiuComUtilidadeEm: AGORA - 300 },
      ],
    });
    expect(mensagens).toEqual([
      { t: 'registrar', papel: 'terminais', pid: 5, desde: 100, ate: AGORA - 300, filhosAte: AGORA - 300 },
      { t: 'registrar', papel: 'shell', pid: 10, desde: 200, ate: AGORA - 300, filhosAte: AGORA - 300 },
    ]);
  });

  it('queda antiga (além do prazo) não é reenviada: o vigia de então já cuidou dela', () => {
    const em = AGORA - PRAZO_DE_ORFAOS_MS - 1;
    const mensagens = mensagensDeReligar({
      agora: AGORA,
      utilidadeCaida: { pid: 5, desde: 100, em },
      shells: [{ pid: 10, desde: 200, estado: 'falha', caiuComUtilidadeEm: em }],
    });
    expect(mensagens).toEqual([]);
  });

  it('processo de terminais novo de pé: a queda guardada da anterior NÃO vai (o vigia novo varreria os shells em uso)', () => {
    // Sequência: terminais caem, o usuário reabre terminais (utilidade nova), o vigia cai em menos de 60 s e é religado.
    // Mandar o processo morto antigo faria o vigia novo rodar "terminais morreu" e matar os shells vivos com data conferida.
    const mensagens = mensagensDeReligar({
      agora: AGORA,
      utilidade: { pid: 6, desde: 900 },
      utilidadeCaida: { pid: 5, desde: 100, em: AGORA - 50 },
      shells: [
        { pid: 10, desde: 200, estado: 'falha', caiuComUtilidadeEm: AGORA - 50 },
        { pid: 13, desde: 950, estado: 'vivo' },
      ],
    });
    expect(mensagens).toEqual([
      { t: 'registrar', papel: 'terminais', pid: 6, desde: 900, ate: AGORA },
      { t: 'registrar', papel: 'shell', pid: 13, desde: 950, ate: AGORA },
    ]);
  });

  it('a queda vai com filhosAte = instante da queda (filho criado depois, por PID reaproveitado, fica de fora)', () => {
    const mensagens = mensagensDeReligar({
      agora: AGORA,
      utilidadeCaida: { pid: 5, desde: 100, em: AGORA - 300 },
      shells: [{ pid: 10, desde: 200, estado: 'falha', caiuComUtilidadeEm: AGORA - 300 }],
    });
    expect(mensagens.every((m) => m.filhosAte === AGORA - 300)).toBe(true);
  });
});
