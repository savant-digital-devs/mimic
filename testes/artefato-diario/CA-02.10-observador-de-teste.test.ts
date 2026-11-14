// CA-02.10 (D-128 (3)): o substituto do observador (`MIMIC_TESTE_OBSERVADOR=falha|mudo`) só existe no artefato de teste. No de
// uso diário o nome da variável nem entra no código; o controle positivo prova que a busca encontra o que existe.
import { describe, expect, it } from 'vitest';
import { artefatoEmpacotado } from '../apoio/artefato-empacotado';
import { codigoDoAplicativo } from '../apoio/codigo-do-aplicativo';

const NOME = 'MIMIC_TESTE_OBSERVADOR';

describe('CA-02.10: substituto do observador no artefato de uso diário', () => {
  it('controle positivo: o artefato de teste contém o nome (a busca encontra o que existe)', () => {
    expect(codigoDoAplicativo(artefatoEmpacotado('teste'))).toContain(NOME);
  });

  it('o nome MIMIC_TESTE_OBSERVADOR não aparece no asar', () => {
    expect(codigoDoAplicativo(artefatoEmpacotado('diario'))).not.toContain(NOME);
  });
});
