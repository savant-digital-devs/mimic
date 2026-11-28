import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { lerLog, tituloDaJanela } from '../../scripts/apoio/abrir-copia.mjs';
import { hashDaPasta } from '../../scripts/apoio/hash.mjs';
import { lerIco } from '../../scripts/apoio/ico.mjs';
import { distanciaDeCor, medirIconeDaJanela } from '../../scripts/apoio/icone-da-janela.mjs';
import { estadoSmartAppControl, eventosDeBloqueioDesde, eventosParaPasta } from '../../scripts/apoio/integridade.mjs';
import { instalar, lerAtalho, NOME_CONFIGURACAO_DE_TESTE } from '../../scripts/instalar.mjs';
import { artefatoEmpacotado } from '../apoio/artefato-empacotado';
import { pastaTemporaria } from '../apoio/temporaria';

const esperar = (ms: number) => new Promise((resolver) => setTimeout(resolver, ms));

/** PIDs de processos cujo executável está dentro de `pasta`. */
function pidsDaPasta(pastaInformada: string): number[] {
  // ExecutablePath vem no caminho longo: compara com a pasta canônica, senão a varredura não acha nada e passa em silêncio.
  const pasta = existsSync(pastaInformada) ? realpathSync.native(pastaInformada) : pastaInformada;
  const comando = `@(Get-CimInstance Win32_Process | Where-Object { $_.ExecutablePath -and $_.ExecutablePath.StartsWith('${pasta.replaceAll("'", "''")}', [StringComparison]::OrdinalIgnoreCase) } | ForEach-Object { $_.ProcessId }) -join ','`;
  const saida = spawnSync('pwsh', ['-NoProfile', '-NonInteractive', '-Command', comando], { encoding: 'utf8' }).stdout.trim();
  return saida === '' ? [] : saida.split(',').map(Number);
}

describe('CA-G.11: entrega pelo atalho com o Smart App Control ligado', () => {
  const area = pastaTemporaria('mimic-ca-g11-');
  const destino = join(area, 'destino');
  const atalhos = join(area, 'atalhos');
  const dados = join(area, 'dados');
  let instalada: ReturnType<typeof instalar>;

  beforeAll(() => {
    const diario = artefatoEmpacotado('diario');
    // verificado.json e manifesto temporários, do commit atual e do hash atual do artefato: o teste roda antes da
    // verificação gravar o verdadeiro; a instalação confere os dois do mesmo jeito.
    const saida = join(area, 'saida');
    mkdirSync(saida, { recursive: true });
    const commit = spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim();
    writeFileSync(join(saida, 'verificado.json'), JSON.stringify({ commit, arvoreLimpa: true, hashArtefatoDiario: hashDaPasta(diario.pasta) }));
    writeFileSync(join(saida, 'diario.json'), JSON.stringify({ variante: diario.variante }));
    instalada = instalar({ destino, pastaAtalho: atalhos, saida, origem: diario.pasta });
    // A cópia sob teste recebe o arquivo de configuração ao lado do executável (só ela o tem).
    writeFileSync(join(instalada.pasta, NOME_CONFIGURACAO_DE_TESTE), JSON.stringify({ pastaDados: dados }));
  }, 300_000);

  afterAll(() => {
    for (const pid of pidsDaPasta(destino)) spawnSync('taskkill', ['/PID', String(pid), '/T', '/F']);
    rmSync(area, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
  });

  it('o Smart App Control está ligado (sem isso, "sem bloqueio no log" não prova nada)', () => {
    expect(estadoSmartAppControl()).toBe(1);
  });

  it('o atalho aponta para a versão instalada e para o ícone', () => {
    const atalho = lerAtalho(join(atalhos, 'Mimic.lnk'));
    expect(atalho.destino.toLowerCase()).toBe(instalada.executavel.toLowerCase());
    expect(existsSync(atalho.destino)).toBe(true);
    const icone = atalho.icone.replace(/,\d+$/, '');
    expect(icone.toLowerCase()).toBe(join(destino, 'mimic.ico').toLowerCase());
    expect(existsSync(icone)).toBe(true);
  });

  it('o .ico tem 16, 32, 48 e 256 px, com 32 bits', () => {
    for (const arquivo of [resolve('recursos', 'icone', 'mimic.ico'), join(destino, 'mimic.ico')]) {
      const quadros = lerIco(readFileSync(arquivo));
      expect(quadros.map((quadro) => quadro.largura).sort((a, b) => a - b)).toEqual([16, 32, 48, 256]);
      expect(quadros.every((quadro) => quadro.altura === quadro.largura && quadro.bits === 32)).toBe(true);
    }
  });

  it('controle do leitor do log: enxerga eventos reais e filtra por pasta', () => {
    // Há eventos de bloqueio de terceiros (antivírus) no log desta máquina: a consulta precisa achá-los.
    const trintaDias = new Date(Date.now() - 30 * 24 * 3600 * 1000);
    expect(eventosDeBloqueioDesde(trintaDias).length).toBeGreaterThan(0);
    const sintetico = [
      { id: 3077, hora: '', mensagem: String.raw`attempted to load \Device\HarddiskVolume3\Users\x\Temp\mimic-ca-g11-abc\destino\Mimic.exe that did not meet` },
      { id: 3033, hora: '', mensagem: String.raw`attempted to load \Device\HarddiskVolume3\Outra\coisa.dll` },
    ];
    expect(eventosParaPasta(sintetico, String.raw`C:\Users\x\Temp\mimic-ca-g11-abc\destino`)).toHaveLength(1);
  });

  it('abre pelo .lnk: janela com título "Mimic" lido pelo sistema, nativos carregados e nenhum bloqueio no log de integridade', async () => {
    const inicio = new Date();
    spawn('cmd.exe', ['/c', 'start', '""', join(atalhos, 'Mimic.lnk')], { stdio: 'ignore', windowsHide: true }).unref();

    let titulo: string | undefined;
    let nativos: Record<string, unknown> | undefined;
    const limite = Date.now() + 90_000;
    while (Date.now() < limite && !(titulo && nativos)) {
      await esperar(500);
      titulo ??= pidsDaPasta(destino).map((pid) => tituloDaJanela(pid)).find((t) => t === 'Mimic Labs');
      nativos ??= lerLog(dados).find((linha) => linha.codigo === 'nativos.carregados');
    }
    expect(titulo).toBe('Mimic Labs');
    expect(nativos).toMatchObject({ codigo: 'nativos.carregados' });
    // As duas versões vão juntas em `versao` (a única chave do log que cabe uma versão): "node-pty X; @parcel/watcher Y".
    expect(nativos?.versao).toMatch(/^node-pty \S+; @parcel\/watcher \S+$/);
    expect(lerLog(dados).filter((linha) => linha.nivel === 'erro')).toEqual([]);

    // Ícone da janela (o que o Windows associa a ela): é o do Mimic e não o do executável (o do Electron).
    const arquivoIco = join(destino, 'mimic.ico');
    let medidas: ReturnType<typeof medirIconeDaJanela> | undefined;
    for (let tentativa = 0; tentativa < 20 && !medidas?.grande; tentativa += 1) {
      medidas = pidsDaPasta(destino).map((pid) => medirIconeDaJanela(pid, arquivoIco, instalada.executavel)).find((m) => m.janela);
      if (!medidas?.grande) await esperar(1000);
    }
    expect(medidas?.grande, 'a janela precisa ter ícone grande definido').toBeTruthy();
    const doMimic = distanciaDeCor(medidas?.grande as number[], medidas?.mimic as number[]);
    const doExecutavel = distanciaDeCor(medidas?.grande as number[], medidas?.executavel as number[]);
    expect(doMimic).toBeLessThan(4);
    expect(doMimic).toBeLessThan(doExecutavel / 2);

    for (const pid of pidsDaPasta(destino)) spawnSync('taskkill', ['/PID', String(pid), '/T']);
    await esperar(4000);
    const doArtefato = eventosParaPasta(eventosDeBloqueioDesde(inicio), destino);
    expect(doArtefato.map((evento) => `${evento.id} ${evento.mensagem.slice(0, 200)}`)).toEqual([]);
  }, 180_000);
});
