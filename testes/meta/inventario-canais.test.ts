import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CANAIS, EVENTOS } from '../../src/compartilhado/canais';
import { definirCanaisDeTeste } from '../../src/compartilhado/canais-teste';
import { CASOS_DA_MATRIZ } from '../../src/compartilhado/definir';
import { montarInventario, renderizarInventario } from '../../src/principal/canais/inventario';
import { MensagemDaInterface, MensagemDoPrincipal, RespostaAInterface, RespostaAoPrincipal } from '../../src/terminais/mensagens';

const normalizar = (texto: string): string => texto.replaceAll('\r\n', '\n');
const canaisMd = normalizar(readFileSync(resolve('docs', 'produto', 'canais.md'), 'utf8'));
const matriz = normalizar(readFileSync(resolve('testes', 'integracao', 'canais', 'matriz.test.ts'), 'utf8'));
const inventario = montarInventario();

/** Nomes que o documento lista em "### `nome`", por seção "## ...". */
function nomesPorSecao(): Record<string, string[]> {
  const secoes: Record<string, string[]> = {};
  let atual = '';
  for (const linha of canaisMd.split('\n')) {
    const titulo = /^## (.+)$/.exec(linha);
    if (titulo) {
      atual = titulo[1]!;
      secoes[atual] = [];
      continue;
    }
    const item = /^### `([^`]+)`$/.exec(linha);
    if (item && atual) secoes[atual]!.push(item[1]!);
  }
  return secoes;
}

describe('inventário de canais e eventos', () => {
  const definidos = [...CANAIS, ...Object.values(definirCanaisDeTeste())].map((c) => c.nome).sort();

  it('os canais registrados em tempo de execução são exatamente os definidos no contrato (nenhum órfão, nenhum sem tratador)', () => {
    expect(inventario.canais.map((c) => c.nome).sort()).toEqual(definidos);
  });

  it('os eventos declarados em tempo de execução são exatamente os do contrato', () => {
    expect(inventario.eventos.map((e) => e.nome).sort()).toEqual(EVENTOS.map((e) => e.nome).sort());
  });

  it('os canais e eventos registrados, mais as mensagens das portas de terminal, são exatamente os de canais.md', () => {
    const secoes = nomesPorSecao();
    const comuns = inventario.canais.filter((c) => c.grupo !== 'teste').map((c) => c.nome);
    const deTeste = inventario.canais.filter((c) => c.grupo === 'teste').map((c) => c.nome);
    expect(secoes['Canais (interface → principal)']).toEqual(comuns);
    expect(secoes['Somente no artefato de teste']).toEqual(deTeste);
    expect(secoes['Eventos (principal → interface)']).toEqual(inventario.eventos.map((e) => e.nome));
    expect(secoes['Mensagens das portas de terminal']).toEqual(['MensagemDoPrincipal', 'RespostaAoPrincipal', 'MensagemDaInterface', 'RespostaAInterface']);
  });

  it('cada tipo de mensagem das portas de terminal aparece em canais.md', () => {
    const tipos = (uniao: { options: readonly { shape: { tipo: { value: string } } }[] }) => uniao.options.map((o) => o.shape.tipo.value);
    for (const [nome, uniao] of [
      ['MensagemDoPrincipal', MensagemDoPrincipal],
      ['RespostaAoPrincipal', RespostaAoPrincipal],
      ['MensagemDaInterface', MensagemDaInterface],
      ['RespostaAInterface', RespostaAInterface],
    ] as const) {
      const bloco = canaisMd.split('### `').find((parte) => parte.startsWith(`${nome}\``)) ?? '';
      const documentados = [...bloco.matchAll(/^- `([a-z]+)`: /gm)].map((m) => m[1]);
      expect(documentados.sort()).toEqual(tipos(uniao as never).sort());
    }
  });

  it('canais.md é exatamente o que o gerador produz do código (nada escrito à mão, nada desatualizado)', () => {
    expect(canaisMd).toBe(renderizarInventario(inventario));
  });

  it('o texto gerado é determinístico e não leva data nem hora', () => {
    expect(renderizarInventario(montarInventario())).toBe(renderizarInventario(montarInventario()));
    expect(canaisMd).not.toMatch(/\d{4}-\d{2}-\d{2}|\d{2}:\d{2}:\d{2}/);
  });
});

describe('matriz de casos', () => {
  it.each(inventario.canais.map((c) => [c.nome, c] as const))('%s: cada caso declarado tem um teste de mesmo título em matriz.test.ts', (nome, canal) => {
    for (const caso of canal.casos) {
      expect(matriz, `falta o teste "${nome}: ${caso}"`).toContain(`it('${nome}: ${caso}'`);
    }
  });

  it.each(inventario.canais.map((c) => [c.nome, c] as const))('%s: cada caso ausente tem o motivo em naoSeAplica, e nenhum caso está nos dois', (_nome, canal) => {
    for (const caso of CASOS_DA_MATRIZ) {
      if (canal.casos.includes(caso)) {
        expect(canal.naoSeAplica[caso], `${caso} está em casos e em naoSeAplica`).toBeUndefined();
      } else {
        expect(canal.naoSeAplica[caso]?.trim(), `falta o motivo de "${caso}" não se aplicar`).toBeTruthy();
      }
    }
  });

  it('matriz.test.ts não tem teste de caso que o canal não declara', () => {
    const porCanal = new Map(inventario.canais.map((c) => [c.nome, c.casos]));
    const titulos = [...matriz.matchAll(/\bit\(\s*['"`]([a-z][a-zA-Z0-9]*\.[a-z][a-zA-Z0-9]*): ([a-z-]+)['"`]/g)].map((m) => [m[1]!, m[2]!] as const);
    expect(titulos.length).toBeGreaterThan(0);
    for (const [nome, caso] of titulos) {
      expect(porCanal.get(nome), `o canal ${nome} não existe`).toBeDefined();
      expect(porCanal.get(nome), `${nome} não declara o caso ${caso}`).toContain(caso);
    }
  });
});
