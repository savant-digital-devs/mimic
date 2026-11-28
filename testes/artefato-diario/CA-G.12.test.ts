import { existsSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { abrirCopia, lerLog } from '../../scripts/apoio/abrir-copia.mjs';
import { artefatoEmpacotado, type ArtefatoEmpacotado } from '../apoio/artefato-empacotado';
import { pastaTemporaria } from '../apoio/temporaria';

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

// Marcas que só existem com __MIMIC_TESTE__. Toda marca daqui precisa de controle positivo no artefato de teste
// (o primeiro teste abaixo): uma marca que não existe em lugar nenhum tornaria a ausência no diário uma asserção vazia.
// Quem criar outro módulo de teste (substituto, canal) acrescenta aqui a própria marca. `mimicTeste` é a ponte do preload;
// `teste.lerRelativo` e `teste.criarTerminal` são canais do contrato só de teste (no principal e na API gerada do preload) e
// `lerRelativo` é o nome da função na API; `MIMIC_PROJETOS_DE_TESTE` é a tabela de projetos de teste do principal;
// `atraso-tecla` é o gancho da interface (caixa de texto de teste); `MIMIC_TESTE_PASTAS_LENTAS` é a pasta lenta da sonda e do
// principal (D-128); `segurarArvore` é a comporta da árvore mínima na ponte de teste (D-132); `MIMIC_TESTE_PATH_EXTRA` são as
// pastas que vão à frente do PATH dos terminais (o substituto do Claude, plano 20).
const MARCAS_DE_TESTE = ['__mimicBloqueios', 'mimicTeste', 'teste.lerRelativo', 'teste.criarTerminal', 'lerRelativo', 'MIMIC_PROJETOS_DE_TESTE', 'atraso-tecla', 'teste.sistemaProximaPasta', 'sistemaChamadas', 'simularAvisoNovo', 'MIMIC_TESTE_PASTAS_LENTAS', 'segurarArvore', 'MIMIC_TESTE_PATH_EXTRA', 'MIMIC_TESTE_GH'];

const pastas: string[] = [];
afterEach(() => {
  while (pastas.length > 0) rmSync(pastas.pop() as string, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});
const pasta = (prefixo: string): string => {
  const criada = pastaTemporaria(prefixo);
  pastas.push(criada);
  return criada;
};

describe('CA-G.12: a ponte de teste não existe no artefato de uso diário', () => {
  it.each(MARCAS_DE_TESTE)('controle positivo: o artefato de teste contém "%s" (a busca encontra o que existe)', (marca) => {
    expect(codigoDoAplicativo(artefatoEmpacotado('teste'))).toContain(marca);
  });

  it.each(MARCAS_DE_TESTE)('o aplicativo de uso diário não contém "%s"', (marca) => {
    expect(codigoDoAplicativo(artefatoEmpacotado('diario'))).not.toContain(marca);
  });

  it('iniciado com MIMIC_TESTE=1 e MIMIC_PASTA_DADOS, o comportamento não muda: a pasta de dados vem só do arquivo ao lado do executável', async () => {
    const diario = artefatoEmpacotado('diario');
    const daVariavel = pasta('mimic-ca-g12-variavel-');
    const doArquivo = pasta('mimic-ca-g12-arquivo-');
    const copia = await abrirCopia({
      executavel: diario.executavel,
      argumentos: diario.argumentos,
      pastaDados: doArquivo,
      env: { MIMIC_TESTE: '1', MIMIC_PASTA_DADOS: daVariavel },
    });
    try {
      expect(copia.abriu).toBe(true);
      expect(copia.titulo).toBe('Mimic Labs');
      expect(lerLog(doArquivo).some((linha) => linha.codigo === 'nativos.carregados')).toBe(true);
    } finally {
      await copia.fechar();
    }
    // Nada foi gravado na pasta que a variável apontava: a variável foi ignorada.
    // (O controle de que a variável valeria no artefato de teste está no teste seguinte.)
    expect(existsSync(join(daVariavel, 'logs'))).toBe(false);
    expect(readdirSync(daVariavel)).toEqual([]);
  });

  it('controle positivo: o artefato de teste honra MIMIC_PASTA_DADOS (por isso o diário ignorá-la é uma prova)', async () => {
    const teste = artefatoEmpacotado('teste');
    const daVariavel = pasta('mimic-ca-g12-controle-');
    const copia = await abrirCopia({ executavel: teste.executavel, argumentos: teste.argumentos, pastaDados: daVariavel, configuracao: false, env: { MIMIC_PASTA_DADOS: daVariavel } });
    try {
      expect(copia.abriu).toBe(true);
    } finally {
      await copia.fechar();
    }
    expect(existsSync(join(daVariavel, 'logs', 'mimic.log'))).toBe(true);
  });
});
