// I14 (plano 03, tarefa 8): as variáveis de teste `MIMIC_TESTE_PASTAS_MUDAS` (a sonda finge que a pasta nunca responde) e
// `MIMIC_TESTE_ADMINISTRADOR` (força "Administrador") só existem no artefato de teste. A prova é dupla: o código de uso diário
// não contém os nomes, e a cópia de uso diário iniciada com as duas não muda nada (o projeto fica disponível e a detecção de
// administrador é a real). O que o aplicativo concluiu é lido do log (só contagens e "sim"/"nao", nunca nome nem caminho).
import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { abrirCopia, lerLog, tituloDaJanela } from '../../scripts/apoio/abrir-copia.mjs';
import { artefatoEmpacotado, type ArtefatoEmpacotado } from '../apoio/artefato-empacotado';
import { montarProjetosJson } from '../apoio/dados-do-mimic';
import { criarProjeto } from '../apoio/projeto-de-teste';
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

// `MIMIC_TESTE_PASTAS_LENTAS` (D-128, a sonda demora a responder e o principal espera o mesmo tanto) entra só na busca pelo
// nome: o comportamento é o mesmo guarda de `MIMIC_TESTE_PASTAS_MUDAS` (`if (__MIMIC_TESTE__)` na sonda e no principal).
const FLAGS = ['MIMIC_TESTE_PASTAS_MUDAS', 'MIMIC_TESTE_ADMINISTRADOR', 'MIMIC_TESTE_PASTAS_LENTAS'];

const pastas: string[] = [];
afterEach(() => {
  while (pastas.length > 0) rmSync(pastas.pop() as string, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

/** A detecção real, pelo mesmo critério do Mimic (nível de integridade alto no token). */
function elevadoDeVerdade(): boolean {
  const saida = spawnSync(join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'whoami.exe'), ['/groups'], { encoding: 'utf8' }).stdout ?? '';
  return /(^|\s)S-1-16-12288(\s|$)/.test(saida);
}

/** Grava um projeto aberto e ativo ("Loja") numa pasta real e devolve a pasta. */
async function dadosComUmProjeto(pastaDados: string): Promise<string> {
  const projeto = await criarProjeto('basico');
  pastas.push(projeto.pasta);
  mkdirSync(join(pastaDados, 'dados'), { recursive: true });
  writeFileSync(join(pastaDados, 'dados', 'projetos.json'), `${JSON.stringify(montarProjetosJson([{ id: 'p1', nomeExibicao: 'Loja', cor: 'c1', pasta: projeto.pasta }], 'p1'), null, 2)}\n`);
  return projeto.pasta;
}

/** Espera o log ter o evento e devolve o `estado` dele. */
async function estadoNoLog(pastaDados: string, codigo: string, limiteMs = 30_000): Promise<string | undefined> {
  const inicio = Date.now();
  while (Date.now() - inicio < limiteMs) {
    // A linha do log é plana (`src/principal/log/log.ts`): os dados permitidos ficam no topo, ao lado de `codigo`.
    const linha = lerLog(pastaDados).find((l) => l.codigo === codigo) as { estado?: string } | undefined;
    if (linha) return linha.estado;
    await new Promise((pronto) => setTimeout(pronto, 250));
  }
  return undefined;
}

/**
 * O título da janela depois de a interface pôr o projeto ativo nele. Os eventos do log saem do principal antes de a
 * interface receber a lista e trocar "Mimic" por "<projeto> — Mimic" (medido: o título lido logo depois do log ainda era
 * "Mimic" e, na leitura seguinte, já o do projeto); então espera sair de "Mimic" por até `limiteMs` e devolve o último lido.
 */
async function tituloComProjeto(pid: number | undefined, limiteMs = 5_000): Promise<string | undefined> {
  if (pid === undefined) return undefined;
  const inicio = Date.now();
  let titulo = tituloDaJanela(pid);
  while (titulo === 'Mimic' && Date.now() - inicio < limiteMs) {
    await new Promise((pronto) => setTimeout(pronto, 100));
    titulo = tituloDaJanela(pid);
  }
  return titulo;
}

/** Abre a cópia com as duas variáveis e devolve o que o aplicativo concluiu. */
async function abrirComAsFlags(artefato: ArtefatoEmpacotado, pastaDados: string, pastaDoProjeto: string, configuracao: boolean) {
  const env: Record<string, string> = { MIMIC_TESTE_PASTAS_MUDAS: JSON.stringify([pastaDoProjeto]), MIMIC_TESTE_ADMINISTRADOR: '1' };
  if (!configuracao) env.MIMIC_PASTA_DADOS = pastaDados;
  // Com um projeto ativo o título deixa de ser só "Mimic": a espera do apoio é curta e a prova vem do log e do título.
  const copia = await abrirCopia({ executavel: artefato.executavel, argumentos: artefato.argumentos, pastaDados, configuracao, env, limiteMs: 15_000 });
  try {
    expect(copia.erroDeInicio).toBeUndefined();
    const partida = await estadoNoLog(pastaDados, 'projetos.partida');
    const administrador = await estadoNoLog(pastaDados, 'app.administrador');
    const titulo = await tituloComProjeto(copia.pid);
    return { partida, administrador, titulo };
  } finally {
    await copia.fechar();
  }
}

describe('flags de teste fora do artefato de uso diário (I14)', () => {
  it.each(FLAGS)('controle positivo: o artefato de teste contém "%s" (a busca encontra o que existe)', (flag) => {
    expect(codigoDoAplicativo(artefatoEmpacotado('teste'))).toContain(flag);
  });

  it.each(FLAGS)('o asar de uso diário não contém "%s"', (flag) => {
    expect(codigoDoAplicativo(artefatoEmpacotado('diario'))).not.toContain(flag);
  });

  it('a cópia de uso diário iniciada com as duas variáveis mostra o projeto disponível e sem "Administrador"', async () => {
    const pastaDados = pastaTemporaria('mimic-flags-diario-');
    pastas.push(pastaDados);
    const pastaDoProjeto = await dadosComUmProjeto(pastaDados);
    const visto = await abrirComAsFlags(artefatoEmpacotado('diario'), pastaDados, pastaDoProjeto, true);
    // A pasta "muda" respondeu (a sonda de uso diário ignora a lista) e a detecção é a do Windows, não a da variável.
    expect(visto.partida).toBe('disponiveis=1 indisponiveis=0');
    expect(visto.administrador).toBe(elevadoDeVerdade() ? 'sim' : 'nao');
    expect(visto.titulo).toContain('Loja');
  });

  it('controle positivo: o artefato de teste honra as duas variáveis (por isso o diário ignorá-las é uma prova)', async () => {
    const pastaDados = pastaTemporaria('mimic-flags-teste-');
    pastas.push(pastaDados);
    const pastaDoProjeto = await dadosComUmProjeto(pastaDados);
    const visto = await abrirComAsFlags(artefatoEmpacotado('teste'), pastaDados, pastaDoProjeto, false);
    expect(visto.partida).toBe('disponiveis=0 indisponiveis=1');
    expect(visto.administrador).toBe('sim');
  });
});
