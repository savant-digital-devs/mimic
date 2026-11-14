// CA-02.3 (D-140): o observador de disco não segura o processo na saída. A cópia de uso diário abre com dois projetos (um
// observador recursivo por projeto), recebe o pedido comum de fechar a janela (sem força) e o processo inteiro, com os
// descendentes, termina sozinho dentro do limite de 5 s. Uma linha de execução do observador pendurada manteria o processo vivo.
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { abrirCopia, arvoreDeProcessos, lerLog } from '../../scripts/apoio/abrir-copia.mjs';
import { artefatoEmpacotado } from '../apoio/artefato-empacotado';
import { montarProjetosJson } from '../apoio/dados-do-mimic';
import { criarProjeto } from '../apoio/projeto-de-teste';
import { pastaTemporaria } from '../apoio/temporaria';

const LIMITE_DE_SAIDA_MS = 5_000;
/** A ligação da observação tem dois prazos de 2 s (tipo da unidade e assinatura): depois disso ela está ligada ou falhou. */
const ESPERA_DA_OBSERVACAO_MS = 4_500;

const pastas: string[] = [];
afterEach(() => {
  while (pastas.length > 0) rmSync(pastas.pop() as string, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

const esperar = (ms: number): Promise<void> => new Promise((pronto) => setTimeout(pronto, ms));

function vivo(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function esperarNoLog(pastaDados: string, codigo: string, limiteMs = 30_000): Promise<boolean> {
  const inicio = Date.now();
  while (Date.now() - inicio < limiteMs) {
    if (lerLog(pastaDados).some((l: { codigo?: string }) => l.codigo === codigo)) return true;
    await esperar(250);
  }
  return false;
}

describe('CA-02.3: saída do artefato de uso diário', () => {
  it('fechar o Mimic com projetos abertos termina o processo dentro do limite de 5 s, sem linha do observador pendurada', async () => {
    const pastaDados = pastaTemporaria('mimic-saida-observador-');
    pastas.push(pastaDados);
    const um = await criarProjeto('basico');
    const dois = await criarProjeto('basico');
    pastas.push(um.pasta, dois.pasta);
    mkdirSync(join(pastaDados, 'dados'), { recursive: true });
    const projetos = montarProjetosJson(
      [
        { id: 'p1', nomeExibicao: 'Loja', cor: 'c1', pasta: um.pasta },
        { id: 'p2', nomeExibicao: 'Painel', cor: 'c2', pasta: dois.pasta },
      ],
      'p1',
    );
    writeFileSync(join(pastaDados, 'dados', 'projetos.json'), `${JSON.stringify(projetos, null, 2)}\n`);

    const artefato = artefatoEmpacotado('diario');
    const copia = await abrirCopia({ executavel: artefato.executavel, argumentos: artefato.argumentos, pastaDados, configuracao: true, limiteMs: 15_000 });
    try {
      expect(copia.erroDeInicio).toBeUndefined();
      expect(copia.pid).toBeDefined();
      const pid = copia.pid as number;
      expect(await esperarNoLog(pastaDados, 'projetos.partida')).toBe(true);
      await esperar(ESPERA_DA_OBSERVACAO_MS);
      // A observação ligou de verdade: se tivesse falhado, o log teria `arvore.observacao` com estado `falhou`.
      expect(lerLog(pastaDados).filter((l: { codigo?: string }) => l.codigo === 'arvore.observacao')).toEqual([]);
      // Mudança no disco com a observação ligada, para a saída acontecer com o observador em uso.
      writeFileSync(join(um.pasta, 'novo-antes-de-sair.txt'), 'x');
      await esperar(500);

      const processos = arvoreDeProcessos(pid);
      expect(vivo(pid)).toBe(true);
      const inicio = Date.now();
      // Pedido comum de fechar (WM_CLOSE), sem /F: o processo tem de sair por conta própria.
      spawnSync('taskkill', ['/PID', String(pid)]);
      while (processos.some(vivo) && Date.now() - inicio < LIMITE_DE_SAIDA_MS + 3_000) await esperar(50);
      const levou = Date.now() - inicio;

      expect(processos.filter(vivo)).toEqual([]);
      expect(levou).toBeLessThanOrEqual(LIMITE_DE_SAIDA_MS);
      // Saiu pelo caminho normal: nada de saída forçada pelo limite de gravação (D-140).
      expect(lerLog(pastaDados).filter((l: { codigo?: string }) => l.codigo === 'dados.saida_sem_gravar')).toEqual([]);
    } finally {
      await copia.fechar();
    }
  });
});
