// Canais que só existem no artefato de teste (__MIMIC_TESTE__): criar e encerrar terminais pela interface, o que no
// produto é só do principal (R-05.15). Este módulo só é importado sob `if (__MIMIC_TESTE__)`.

export const CANAIS_DE_TESTE = {
  criarTerminal: 'mimic-teste:criar-terminal',
  encerrarTerminal: 'mimic-teste:encerrar-terminal',
  barradas: 'mimic-teste:barradas',
} as const;
