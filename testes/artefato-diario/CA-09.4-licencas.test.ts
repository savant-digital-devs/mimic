// CA-09.4 (D-150): a licença MIT das duas famílias de ícones exige o aviso junto das cópias. O build leva os dois textos para
// recursos/licencas-de-icones/, e o pacote de uso diário (que copia o build inteiro) os carrega junto.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { artefatoEmpacotado } from '../apoio/artefato-empacotado';
import { codigoDoAplicativo } from '../apoio/codigo-do-aplicativo';

const ORIGEM = resolve('src', 'interface', 'icones', 'LICENCAS');
const NO_BUILD = resolve('saida', 'build-diario', 'recursos', 'licencas-de-icones');
const ARQUIVOS = ['material.txt', 'symbols.txt'];

describe('CA-09.4: licenças dos ícones no artefato de uso diário', () => {
  it('o build desempacotado contém recursos/licencas-de-icones/ com as duas licenças', () => {
    expect(existsSync(NO_BUILD)).toBe(true);
    expect(readdirSync(NO_BUILD).sort()).toEqual(ARQUIVOS);
    for (const arquivo of ARQUIVOS) {
      const texto = readFileSync(join(NO_BUILD, arquivo), 'utf8');
      expect(texto).toBe(readFileSync(join(ORIGEM, arquivo), 'utf8'));
      expect(texto).toMatch(/MIT License/);
      expect(texto).toMatch(/Permission is hereby granted, free of charge/);
    }
  });

  it('o pacote de uso diário carrega os dois textos inteiros', () => {
    const pacote = codigoDoAplicativo(artefatoEmpacotado('diario'));
    for (const arquivo of ARQUIVOS) {
      // O pacote é lido byte a byte (latin1): a comparação usa a mesma leitura do texto de origem.
      expect(pacote).toContain(readFileSync(join(ORIGEM, arquivo), 'latin1'));
    }
  });
});
