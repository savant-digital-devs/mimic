import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { criarProjeto } from './projeto-de-teste';
import { pastaTemporaria } from './temporaria';

export type CenarioDeDados = 'vazio' | '3-projetos' | '5-projetos' | '9-projetos' | 'pasta-inexistente' | 'corrompido' | 'janela-fora' | 'icone-invalido' | 'autosave-desligado';

/**
 * FORMATO DOS DADOS GERADOS: o formato 3 de `projetos.json` (aberto, interface por projeto com a largura da árvore e última chave
 * por pasta). Uma mudança de formato troca SÓ este número e a função `montarProjetosJson` logo abaixo; os cenários não conhecem
 * o formato. O meta-teste confere que o gerado passa no esquema atual sem nenhum campo descartado nem preenchido.
 */
export const FORMATO_DE_PROJETOS = 4;

export interface ProjetoGerado {
  id: string;
  nomeExibicao: string;
  cor: string;
  /** Caminho absoluto da pasta do projeto. */
  pasta: string;
}

/** Monta o conteúdo de `projetos.json` no formato atual (ver `FORMATO_DE_PROJETOS`). */
export function montarProjetosJson(projetos: ProjetoGerado[], projetoAtivoId: string | null): object {
  return {
    versaoEsquema: FORMATO_DE_PROJETOS,
    projetoAtivoId,
    projetos: projetos.map((p) => ({
      id: p.id,
      nomeExibicao: p.nomeExibicao,
      cor: p.cor,
      aberto: true,
      // Padrões do mockup aprovado, escritos aqui por extenso: o dado de teste não depende do código que o lê.
      interface: { visao: 'editor', arvore: { editor: true, terminal: false, dividir: false }, divisoria: null, larguraDaArvore: null, painelAberto: false, larguraDoPainel: null },
      task: { modelo: 'tipo-identificador', vinculos: {} },
      pastas: [{ id: `${p.id}-pasta`, caminho: p.pasta, ultimaChave: null }],
      config: {},
    })),
  };
}

const NOMES = ['Loja', 'Blog', 'Notas', 'Painel', 'API', 'Site', 'Docs', 'App', 'Lab'];
const CORES = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8'];

/** Quantos projetos cada cenário com vários projetos tem. */
const QUANTOS: Partial<Record<CenarioDeDados, number>> = { '3-projetos': 3, '5-projetos': 5, '9-projetos': 9, 'pasta-inexistente': 3, 'janela-fora': 1, 'icone-invalido': 1, 'autosave-desligado': 1 };

/**
 * Grava os arquivos do produto em `<pastaDados>\dados\` no formato atual, para o Mimic abrir com `MIMIC_PASTA_DADOS`.
 * Cada projeto aponta para uma pasta real criada por `criarProjeto('basico')`; devolve os caminhos (na ordem dos projetos,
 * inclusive a que não existe em `pasta-inexistente`) para o chamador apagar com `rm` ao fim. Nada toca `%APPDATA%\Mimic`.
 */
export async function criarDadosDoMimic(cenario: CenarioDeDados, pastaDados: string): Promise<{ pastas: string[] }> {
  const pastaDosArquivos = join(pastaDados, 'dados');
  await mkdir(pastaDosArquivos, { recursive: true });
  const gravar = (nome: string, conteudo: object | string) => writeFile(join(pastaDosArquivos, nome), typeof conteudo === 'string' ? conteudo : `${JSON.stringify(conteudo, null, 2)}\n`);

  if (cenario === 'vazio') {
    await gravar('projetos.json', montarProjetosJson([], null));
    return { pastas: [] };
  }
  if (cenario === 'corrompido') {
    await gravar('projetos.json', '{ "versaoEsquema": 1, "projetos": [ {');
    await gravar('configuracoes.json', 'isto não é JSON');
    await writeFile(join(pastaDosArquivos, 'janela.json'), Buffer.from([0x00, 0xff, 0xfe, 0x7b, 0x00]));
    return { pastas: [] };
  }

  const quantos = QUANTOS[cenario]!;
  const pastas: string[] = [];
  for (let i = 0; i < quantos; i++) {
    if (cenario === 'pasta-inexistente' && i === quantos - 1) {
      const efemera = pastaTemporaria('mimic-ausente-');
      await rm(efemera, { recursive: true, force: true });
      pastas.push(efemera);
    } else {
      pastas.push((await criarProjeto('basico')).pasta);
    }
  }
  const projetos: ProjetoGerado[] = pastas.map((pasta, i) => ({ id: `p${i + 1}`, nomeExibicao: NOMES[i]!, cor: CORES[i % CORES.length]!, pasta }));
  await gravar('projetos.json', montarProjetosJson(projetos, projetos[0]!.id));

  if (cenario === 'janela-fora') await gravar('janela.json', { versaoEsquema: 1, x: 30000, y: 30000, largura: 1280, altura: 800, maximizada: false, paineis: {} });
  // Formato 2 das configurações (fatia 07): `icones` é o mapa tipo → família. Tipo e valor desconhecidos são ignorados (CA-09.3).
  if (cenario === 'icone-invalido')
    await gravar('configuracoes.json', { versaoEsquema: 2, salvamentoAutomatico: false, tamanhoFonte: 14, icones: { typescript: 'inexistente', 'tipo-que-nao-existe': 'material', '': 42 } });
  if (cenario === 'autosave-desligado') await gravar('configuracoes.json', { versaoEsquema: 2, salvamentoAutomatico: false, tamanhoFonte: 14, icones: {} });
  return { pastas };
}
