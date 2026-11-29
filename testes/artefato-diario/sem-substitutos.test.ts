import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { artefatoEmpacotado, type ArtefatoEmpacotado } from '../apoio/artefato-empacotado';

/** Texto de todo o código do aplicativo (o asar é uma concatenação sem compressão; a variante D é uma pasta). */
function codigoDoAplicativo(artefato: ArtefatoEmpacotado): string {
  if (artefato.conteudo.tipo === 'asar') return readFileSync(artefato.conteudo.arquivo, 'latin1');
  const partes: string[] = [];
  const andar = (pasta: string): void => {
    for (const nome of readdirSync(pasta)) {
      const caminho = join(pasta, nome);
      if (statSync(caminho).isDirectory()) andar(caminho);
      else partes.push(readFileSync(caminho, 'latin1'));
    }
  };
  andar(artefato.conteudo.pasta);
  return partes.join('\n');
}

// O bundle não guarda nome de arquivo: a marca é o texto que o substituto de teste grava como origem das suas chamadas
// (ORIGEM_DO_SUBSTITUTO em src/principal/sistema/sistema-de-teste.ts).
const MARCA = 'sistema-de-teste';

describe('os substitutos do sistema não existem no artefato de uso diário', () => {
  it('controle positivo: o artefato de teste contém a marca do substituto (a busca encontra o que existe)', () => {
    expect(codigoDoAplicativo(artefatoEmpacotado('teste'))).toContain(MARCA);
  });

  it('o asar de uso diário não contém sistema-de-teste', () => {
    expect(codigoDoAplicativo(artefatoEmpacotado('diario'))).not.toContain(MARCA);
  });
});

// O PATH dos terminais com o substituto do Claude à frente (pathParaProgramas em src/principal/index.ts) e os ganchos do
// principal que os testes chamam por `app.evaluate` (globalThis.mimicTeste) só existem com __MIMIC_TESTE__.
// O substituto do `gh` (MIMIC_TESTE_GH e o script que o executor roda) segue a mesma regra. MIMIC_TESTE_PERFIS (o caminho do
// `perfis.conf` de teste) só entra no principal com o leitor de perfis (tarefa 3 do plano 18a): até lá vale só a ausência.
const MARCAS_DO_PRINCIPAL = ['MIMIC_TESTE_PATH_EXTRA', 'encerrarSessaoDoWindows', 'reiniciarSemRelancar', 'MIMIC_TESTE_GH', 'gh-substituto'];
const MARCAS_QUE_ENTRAM_DEPOIS = ['MIMIC_TESTE_PERFIS'];

describe('o PATH de teste e os ganchos do principal não existem no artefato de uso diário', () => {
  it.each(MARCAS_DO_PRINCIPAL)('controle positivo: o artefato de teste contém "%s"', (marca) => {
    expect(codigoDoAplicativo(artefatoEmpacotado('teste'))).toContain(marca);
  });

  it('a cópia de uso diário não tem MIMIC_TESTE_PATH_EXTRA nem os ganchos de teste', () => {
    const codigo = codigoDoAplicativo(artefatoEmpacotado('diario'));
    expect(MARCAS_DO_PRINCIPAL.filter((marca) => codigo.includes(marca))).toEqual([]);
  });

  it('a cópia de uso diário ignora MIMIC_TESTE_GH, MIMIC_TESTE_PERFIS e não tem o PATH do substituto', () => {
    const codigo = codigoDoAplicativo(artefatoEmpacotado('diario'));
    // Nenhuma das três variáveis é lida, nem o PATH extra que leva o `gh.cmd` aos terminais, nem o script do substituto.
    expect(['MIMIC_TESTE_GH', 'MIMIC_TESTE_GH_REGISTRO', 'MIMIC_TESTE_PERFIS', 'MIMIC_TESTE_PATH_EXTRA', 'gh-substituto'].filter((marca) => codigo.includes(marca))).toEqual([]);
    expect(MARCAS_QUE_ENTRAM_DEPOIS.filter((marca) => codigo.includes(marca))).toEqual([]);
  });
});

// F-18: os ganchos do sino (`consultarAvisosAgora` e `avisarVersao`) só existem no artefato de teste. O registro dos avisos tem
// um método `avisarVersao(` de uso diário: a marca do gancho é a chave do objeto dos ganchos (`avisarVersao:`).
const MARCAS_DO_SINO = ['consultarAvisosAgora', 'avisarVersao:'];

describe('os ganchos de teste do sino não existem no artefato de uso diário', () => {
  it.each(MARCAS_DO_SINO)('controle positivo: o artefato de teste contém "%s"', (marca) => {
    expect(codigoDoAplicativo(artefatoEmpacotado('teste'))).toContain(marca);
  });

  it('a cópia de uso diário não tem consultarAvisosAgora nem avisarVersao', () => {
    const codigo = codigoDoAplicativo(artefatoEmpacotado('diario'));
    expect(MARCAS_DO_SINO.filter((marca) => codigo.includes(marca))).toEqual([]);
  });
});
