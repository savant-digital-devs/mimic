import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';
import { abrirMimic } from '../../apoio/abrir-mimic';
import { abrirPaginaAvulsa } from '../../apoio/pagina-avulsa';
import { alvoDoMimic, rastrear, type Achado } from '../../apoio/rastreador';

// O rastreador de telas (00-indice.md, "Fechamento de cada fatia", passo 2) aciona cada elemento interativo de cada estado em
// 800 × 500, 1280 × 800 e 1920 × 1080 e acusa controle sem efeito, sem nome, sem resposta ao foco ou ao mouse, violação do axe,
// rolagem horizontal, texto cortado sem reticências, erro de console e violação da política de conteúdo.

const resumo = (achados: Achado[]) => achados.map((a) => `${a.largura} ${a.tipo} ${a.alvo}`).sort();

test('rastreador: na página com defeitos acusa os seis em 800 px e, em 1280 px, os mesmos sem a rolagem horizontal', async () => {
  test.setTimeout(180_000);
  const pagina = await abrirPaginaAvulsa(resolve('testes', 'apoio', 'pagina-com-defeitos.html'));
  try {
    let montagens = 0;
    const achados = await rastrear(pagina.alvo, [{ nome: 'defeitos', preparar: async () => void (montagens += 1) }], [800, 1280]);
    const esperados = (largura: number) => [
      `${largura} axe list: #lista-errada`,
      `${largura} erro-de-console defeito plantado: erro de console`,
      `${largura} sem-efeito button#morto "Não faz nada"`,
      // Só mexe no aria-live que já pulsava na linha de base: não é efeito. O "Avisar" (aviso novo em role=status) é, e não aparece.
      `${largura} sem-efeito button#pulsar "Pulsar"`,
      `${largura} sem-nome input#sem-rotulo`,
      `${largura} texto-cortado p#cortado "Um texto comprido demais para caber aqui"`,
    ];
    expect(resumo(achados)).toEqual([...esperados(800), '800 rolagem-horizontal documento', ...esperados(1280)].sort());
    expect(achados.every((a) => a.estado === 'defeitos')).toBe(true);
    // Uma montagem por largura e outra depois de cada acionamento que mudou o estado (o botão que conta, o que avisa em
    // role=status e os dois campos).
    expect(montagens).toBe(2 * (1 + 4));
  } finally {
    await pagina.fechar();
  }
});

test('rastreador: a janela da fundação em 800, 1280 e 1920 de largura não tem achado', async () => {
  test.setTimeout(240_000);
  const alvo = alvoDoMimic(await abrirMimic());
  try {
    const achados = await rastrear(alvo, [{ nome: 'fundacao', preparar: async (janela) => void (await janela.waitForLoadState('load')) }], [800, 1280, 1920]);
    expect(resumo(achados)).toEqual([]);
    expect(alvo.atual().violacoesDePolitica()).toEqual([]);
  } finally {
    await alvo.atual().fechar();
  }
});
