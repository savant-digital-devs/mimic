import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { abrirCopia } from '../../scripts/apoio/abrir-copia.mjs';
import { artefatoEmpacotado } from '../apoio/artefato-empacotado';
import { servidorContador } from '../apoio/servidor-contador';

// A metade "teste" desta prova fica em testes/e2e/gerais/CA-G.7.spec.ts. A metade de uso diário mora aqui porque o
// artefato de uso diário ignora MIMIC_PASTA_DADOS: só a cópia empacotada com mimic.teste.json (pasta temporária) o abre
// sem tocar %APPDATA%\Mimic (CA-G.10).
describe('CA-G.7: o artefato de uso diário ignora ELECTRON_RENDERER_URL', () => {
  it('com ELECTRON_RENDERER_URL apontando para um servidor local, a janela abre pelo app:// e o servidor não recebe pedido', async () => {
    const destino = await servidorContador();
    const diario = artefatoEmpacotado('diario');
    const pastaDados = mkdtempSync(join(tmpdir(), 'mimic-ca-g7-diario-'));
    try {
      const copia = await abrirCopia({
        executavel: diario.executavel,
        argumentos: diario.argumentos,
        pastaDados,
        env: { ELECTRON_RENDERER_URL: destino.url },
      });
      try {
        expect(copia.abriu).toBe(true);
        expect(copia.titulo).toBe('Mimic');
        // Janela aberta e nativos carregados: tempo de sobra para qualquer pedido à URL de desenvolvimento chegar.
        await new Promise((ok) => setTimeout(ok, 1_000));
        expect(destino.pedidos()).toBe(0);
      } finally {
        await copia.fechar();
      }
    } finally {
      await destino.fechar();
      rmSync(pastaDados, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    }
  });
});
