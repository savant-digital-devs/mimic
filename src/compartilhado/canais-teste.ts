// Canais que só existem no artefato de teste (__MIMIC_TESTE__): ler um arquivo do projeto pela interface (para exercitar a
// matriz de casos do contrato) e criar e encerrar terminais pela interface, o que no produto é só do principal (R-05.15).
// Só `definirCanaisDeTeste` os define, e ela só é chamada sob `if (__MIMIC_TESTE__)`: no build de uso diário a função
// fica sem uso e some, levando consigo os nomes e os esquemas.
import { z } from 'zod';
import { definirCanal } from './definir';

const identificador = z.string().min(1).max(128);

let definidos: ReturnType<typeof definir> | undefined;

function definir() {
  return {
    /** Lê um arquivo do projeto: a interface manda `projetoId` + `pastaId` + caminho relativo, nunca caminho absoluto. */
    lerRelativo: definirCanal(
      'teste.lerRelativo',
      z.strictObject({ projetoId: identificador, pastaId: identificador, relativo: z.string().max(4096) }),
      z.strictObject({ tamanho: z.number().int().min(0), texto: z.string() }),
      { casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido', 'projeto-inexistente', 'fora-do-projeto', 'recurso-inexistente'] },
    ),
    criarTerminal: definirCanal('teste.criarTerminal', z.strictObject({ args: z.array(z.string().max(4096)).max(64) }), z.strictObject({ id: identificador }), {
      casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido'],
      naoSeAplica: {
        'projeto-inexistente': 'enquanto não há cadastro de projetos, todos os terminais são do projeto provisório',
        'fora-do-projeto': 'não recebe caminho: o terminal abre na pasta de dados do Mimic',
        'recurso-inexistente': 'cria um terminal, não busca um existente',
      },
    }),
    encerrarTerminal: definirCanal('teste.encerrarTerminal', z.strictObject({ terminalId: identificador }), z.null(), {
      casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido', 'recurso-inexistente'],
      naoSeAplica: {
        'projeto-inexistente': 'enquanto não há cadastro de projetos, todos os terminais são do projeto provisório',
        'fora-do-projeto': 'não toca arquivos',
      },
    }),
    barradas: definirCanal('teste.barradas', z.strictObject({}), z.strictObject({ total: z.number().int().min(0) }), {
      casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido'],
      naoSeAplica: {
        'projeto-inexistente': 'não recebe projeto',
        'fora-do-projeto': 'não toca arquivos',
        'recurso-inexistente': 'não recebe identificador de recurso',
      },
    }),
  } as const;
}

/** Os canais de teste (sempre os mesmos objetos). */
export function definirCanaisDeTeste() {
  return (definidos ??= definir());
}
