import { describe, expect, it } from 'vitest';
import { escolherAtualizacao, lerLancamentos, meuLancamento } from './lancamentos';

const zip = (commit: string, digest = `sha256:${'a'.repeat(64)}`) => ({ name: `Mimic-0.1.0-${commit}-windows-x64.zip`, digest, size: 200 });
const resposta = [
  { tag_name: 'v0.17.0-alpha.1', published_at: '2026-11-25T05:12:20Z', draft: false, prerelease: true, assets: [zip('f6bf420')] },
  { tag_name: 'v0.17.0-alpha.2', published_at: '2026-11-25T11:22:33Z', draft: false, prerelease: true, assets: [{ name: 'notas.txt', size: 1 }, zip('622fdc1', `sha256:${'B'.repeat(64)}`)] },
  { tag_name: 'v0.2.0-alpha.1', published_at: '2026-11-13T13:04:18Z', assets: [] },
  { tag_name: 'v0.18.0', published_at: '2026-12-01T00:00:00Z', draft: true, assets: [zip('aaaaaaa')] },
  { tag_name: 'v0.19.0', published_at: '2026-12-02T00:00:00Z', assets: [zip('bbbbbbb', 'md5:x')] },
  { tag_name: '../v1', published_at: '2026-12-03T00:00:00Z', assets: [zip('ccccccc')] },
];

describe('lerLancamentos', () => {
  it('só os lançamentos com o zip do Windows e SHA-256, do mais novo ao mais antigo, sem rascunho', () => {
    const lista = lerLancamentos(resposta);
    expect(lista.map((l) => [l.versao, l.commit, l.arquivo])).toEqual([
      ['0.17.0-alpha.2', '622fdc1', 'Mimic-0.1.0-622fdc1-windows-x64.zip'],
      ['0.17.0-alpha.1', 'f6bf420', 'Mimic-0.1.0-f6bf420-windows-x64.zip'],
    ]);
    expect(lista[0]!.sha256).toBe('b'.repeat(64));
  });
  it('corpo que não é lista é lista vazia', () => {
    expect(lerLancamentos({ message: 'Not Found' })).toEqual([]);
  });
});

describe('escolherAtualizacao', () => {
  const lista = lerLancamentos(resposta);
  it('um lançamento antigo recebe o mais novo', () => {
    expect(escolherAtualizacao(lista, 'f6bf4207e0c1d2')?.versao).toBe('0.17.0-alpha.2');
    expect(meuLancamento(lista, 'f6bf4207e0c1d2')?.versao).toBe('0.17.0-alpha.1');
  });
  it('o mais novo, um build sem lançamento e um commit vazio não recebem nada', () => {
    expect(escolherAtualizacao(lista, '622fdc1999')).toBeNull();
    expect(escolherAtualizacao(lista, '7a999de0000')).toBeNull();
    expect(escolherAtualizacao(lista, '')).toBeNull();
  });
});
