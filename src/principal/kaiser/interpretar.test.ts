import { describe, expect, it } from 'vitest';
import { caminhoNaConversa, criarLeitorDeLinhas, interpretarLinha, resumoDaFerramenta } from './interpretar';

// D-264: a saída do `claude -p --output-format stream-json` vira só o que a conversa mostra.
const RAIZ = 'C:\\proj';

describe('interpretarLinha', () => {
  it('pega o id da sessão do init', () => {
    expect(interpretarLinha(JSON.stringify({ type: 'system', subtype: 'init', session_id: 'abc-1' }), RAIZ)).toEqual([{ tipo: 'sessao', id: 'abc-1' }]);
  });

  it('pega os pedaços de texto dos deltas', () => {
    const linha = JSON.stringify({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text: 'Olá' } } });
    expect(interpretarLinha(linha, RAIZ)).toEqual([{ tipo: 'texto', texto: 'Olá' }]);
  });

  it('pega as ferramentas da mensagem do assistente e ignora o texto dela (já veio pelos deltas)', () => {
    const linha = JSON.stringify({
      type: 'assistant',
      message: { content: [{ type: 'text', text: 'Vou ler' }, { type: 'tool_use', name: 'Read', input: { file_path: 'C:\\proj\\src\\a.ts' } }] },
    });
    expect(interpretarLinha(linha, RAIZ)).toEqual([{ tipo: 'ferramenta', nome: 'Read', resumo: 'src/a.ts' }]);
  });

  it('lê o resultado, com erro ou não', () => {
    expect(interpretarLinha(JSON.stringify({ type: 'result', subtype: 'success', is_error: false, result: 'ok', duration_ms: 1234.4 }), RAIZ)).toEqual([
      { tipo: 'resultado', erro: false, texto: 'ok', duracaoMs: 1234 },
    ]);
    expect(interpretarLinha(JSON.stringify({ type: 'result', subtype: 'error_max_turns', is_error: true }), RAIZ)[0]).toMatchObject({ tipo: 'resultado', erro: true });
  });

  it('ignora linha que não é JSON e tipo desconhecido', () => {
    expect(interpretarLinha('isto não é json', RAIZ)).toEqual([]);
    expect(interpretarLinha('[1,2]', RAIZ)).toEqual([]);
    expect(interpretarLinha(JSON.stringify({ type: 'user', message: {} }), RAIZ)).toEqual([]);
  });
});

describe('resumoDaFerramenta', () => {
  it('mostra o comando, a busca, o arquivo ou o endereço', () => {
    expect(resumoDaFerramenta({ command: 'npm   test' }, RAIZ)).toBe('npm test');
    expect(resumoDaFerramenta({ pattern: 'TODO', path: 'C:\\proj\\src' }, RAIZ)).toBe('TODO em src');
    expect(resumoDaFerramenta({ url: 'https://exemplo.com' }, RAIZ)).toBe('https://exemplo.com');
    expect(resumoDaFerramenta(null, RAIZ)).toBe('');
  });

  it('corta o resumo longo', () => {
    expect(resumoDaFerramenta({ command: 'x'.repeat(500) }, RAIZ).length).toBe(200);
  });
});

describe('caminhoNaConversa', () => {
  it('fica relativo ao projeto quando está dentro dele, sem diferenciar maiúsculas', () => {
    expect(caminhoNaConversa('c:\\PROJ\\src\\a.ts', RAIZ)).toBe('src/a.ts');
    expect(caminhoNaConversa('D:\\outro\\b.ts', RAIZ)).toBe('D:/outro/b.ts');
    expect(caminhoNaConversa('C:\\projeto\\c.ts', RAIZ)).toBe('C:/projeto/c.ts');
  });
});

describe('criarLeitorDeLinhas', () => {
  it('junta pedaços e entrega linhas inteiras, a última no fim', () => {
    const linhas: string[] = [];
    const leitor = criarLeitorDeLinhas((l) => linhas.push(l));
    leitor.escrever('{"a":');
    leitor.escrever('1}\n\n{"b"');
    leitor.escrever(':2}\n{"c":3}');
    expect(linhas).toEqual(['{"a":1}', '{"b":2}']);
    leitor.terminar();
    expect(linhas).toEqual(['{"a":1}', '{"b":2}', '{"c":3}']);
  });
});
