// Cenário do observador de disco num processo Node próprio (testes/integracao/arvore/observador-real.test.ts): prova que, depois
// de `encerrar` (gerente) ou `cancelar` (assinatura), nenhuma linha do `@parcel/watcher` segura o processo. Uso:
// node cenario-observador.cjs <raiz> <encerrar|cancelar|nada>. Assina a raiz, cria um arquivo, espera o evento chegar, solta (ou
// não, em `nada`, o controle positivo) e escreve PRONTO. Nunca chama `process.exit`: quem testa mede se o processo sai sozinho.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { MudancaDoProjeto } from '../../src/compartilhado/arvore/contrato';
import { caminhoEscondido } from '../../src/compartilhado/arvore/escondidos';
import type { VisaoDosProjetos } from '../../src/compartilhado/projetos/visao';
import { criarObservador } from '../../src/principal/arquivos/observador';
import { criarGerenteDeObservacao } from '../../src/principal/arvore/gerente-de-observacao';

const [raiz, modo] = process.argv.slice(2) as [string, 'encerrar' | 'cancelar' | 'nada'];

const visao: VisaoDosProjetos = {
  ativoId: 'p',
  workspaces: [],
  workspaceAtivoId: null,
  projetos: [
    {
      id: 'p',
      pastaId: 'p-pasta',
      nome: 'p',
      cor: 'c1',
      caminho: raiz,
      estado: 'disponivel',
      motivo: null,
      interface: { visao: 'editor', arvore: { editor: true, terminal: false, dividir: false }, divisoria: null, larguraDaArvore: null, painelAberto: false, larguraDoPainel: null },
      workspaceId: 'w1',
    },
  ],
};

function esperar(condicao: () => boolean, ms: number): Promise<void> {
  const limite = Date.now() + ms;
  return new Promise((resolver, rejeitar) => {
    const conferir = (): void => {
      if (condicao()) resolver();
      else if (Date.now() > limite) rejeitar(new Error('o evento não chegou'));
      else setTimeout(conferir, 20);
    };
    conferir();
  });
}

async function comGerente(soltar: boolean): Promise<void> {
  const mudancas: MudancaDoProjeto[] = [];
  const gerente = criarGerenteDeObservacao({
    servico: { visao: () => visao, aoMudar: () => () => undefined, raizDe: () => raiz },
    observador: criarObservador(),
    tipoDeUnidade: () => Promise.resolve('fixa'),
    filtro: (r) => !caminhoEscondido(r),
  });
  gerente.aoMudar((m) => mudancas.push(m));
  gerente.iniciar();
  await esperar(() => gerente.estado('p') === 'ativa', 5_000);
  writeFileSync(join(raiz, 'novo.txt'), 'x');
  await esperar(() => mudancas.some((m) => m.mudanca.tipo === 'pastas' && m.mudanca.pastas.includes('')), 5_000);
  if (soltar) await gerente.encerrar();
}

async function comAssinatura(): Promise<void> {
  let eventos = 0;
  const assinada = await criarObservador().assinar(
    raiz,
    (lote) => (eventos += lote.length),
    () => undefined,
  );
  if (!assinada.ok) throw new Error(`a assinatura falhou: ${assinada.erro.codigo}`);
  writeFileSync(join(raiz, 'novo.txt'), 'x');
  await esperar(() => eventos > 0, 5_000);
  await assinada.valor.cancelar();
}

const executar = modo === 'cancelar' ? comAssinatura() : comGerente(modo === 'encerrar');
executar.then(
  () => process.stdout.write('PRONTO\n'),
  (erro: unknown) => {
    process.stdout.write(`FALHOU ${erro instanceof Error ? erro.message : String(erro)}\n`);
    process.exitCode = 1;
  },
);
