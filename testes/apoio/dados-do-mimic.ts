import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { criarProjeto } from './projeto-de-teste';
import { pastaTemporaria } from './temporaria';

export type CenarioDeDados =
  | 'vazio'
  | '3-projetos'
  | '5-projetos'
  | '9-projetos'
  | 'pasta-inexistente'
  | 'corrompido'
  | 'janela-fora'
  | 'icone-invalido'
  | 'autosave-desligado'
  | '5-workspaces'
  | 'formato-4-com-tema'
  | 'formato-5-hostil';

/**
 * FORMATO DOS DADOS GERADOS: o formato 5 de `projetos.json` (o 4 com os workspaces de F-17: `workspaceId` por projeto e, na raiz,
 * `workspaceAtivoId`, `workspaces`, `workspacesGuardados` e `avisoDeWorkspacesPendente`). Uma mudança de formato troca SÓ este
 * número e a função `montarProjetosJson` logo abaixo; os cenários não conhecem o formato (exceto `formato-4-com-tema`, que é de
 * propósito o formato anterior, e `formato-5-hostil`, que é de propósito inválido). O meta-teste confere que o gerado passa no
 * esquema atual sem nenhum campo descartado nem preenchido.
 */
export const FORMATO_DE_PROJETOS = 5;

export interface ProjetoGerado {
  id: string;
  nomeExibicao: string;
  cor: string;
  /** Caminho absoluto da pasta do projeto. */
  pasta: string;
  /** O workspace do projeto; ausente, o primeiro de `workspaces` (ou o "Geral" padrão). */
  workspaceId?: string;
  /** D-292: o tema guardado no projeto (no formato 5 só sobra para a volta de versão). */
  tema?: string;
}

export interface WorkspaceGerado {
  id: string;
  nome: string;
  icone: string;
  cor: string;
  tema: string;
  perfil?: string | null;
  pastaRaiz?: string | null;
  ultimoProjetoAtivoId?: string | null;
}

/** O workspace dos cenários que não pedem outro: "Geral", como a migração do formato 4 o cria (R-17.19). */
const GERAL: WorkspaceGerado = { id: 'geral', nome: 'Geral', icone: 'pasta', cor: 'c1', tema: 'padrao' };

// Padrões do mockup aprovado, escritos aqui por extenso: o dado de teste não depende do código que o lê.
const interfaceGerada = (tema?: string) => ({
  visao: 'editor',
  arvore: { editor: true, terminal: false, dividir: false },
  divisoria: null,
  larguraDaArvore: null,
  painelAberto: false,
  larguraDoPainel: null,
  ...(tema === undefined ? {} : { tema }),
});

/**
 * Monta o conteúdo de `projetos.json` no formato atual (ver `FORMATO_DE_PROJETOS`). Sem `workspaces`, os projetos ficam todos em
 * "Geral" (nenhum workspace se não há projeto); o workspace ativo é o do projeto ativo, ou o primeiro.
 */
export function montarProjetosJson(projetos: ProjetoGerado[], projetoAtivoId: string | null, workspaces?: WorkspaceGerado[]): object {
  const lista = workspaces ?? (projetos.length > 0 ? [GERAL] : []);
  const workspaceDe = (p: ProjetoGerado): string | null => p.workspaceId ?? lista[0]?.id ?? null;
  const doAtivo = projetos.find((p) => p.id === projetoAtivoId);
  return {
    versaoEsquema: FORMATO_DE_PROJETOS,
    projetoAtivoId,
    projetos: projetos.map((p) => ({
      id: p.id,
      nomeExibicao: p.nomeExibicao,
      cor: p.cor,
      aberto: true,
      interface: interfaceGerada(p.tema),
      task: { modelo: 'tipo-identificador', vinculos: {} },
      pastas: [{ id: `${p.id}-pasta`, caminho: p.pasta, ultimaChave: null }],
      config: {},
      workspaceId: workspaceDe(p),
    })),
    workspaceAtivoId: (doAtivo === undefined ? null : workspaceDe(doAtivo)) ?? lista[0]?.id ?? null,
    workspaces: lista.map((w) => ({
      id: w.id,
      nome: w.nome,
      icone: w.icone,
      cor: w.cor,
      tema: w.tema,
      perfil: w.perfil ?? null,
      aberto: true,
      pastaRaiz: w.pastaRaiz ?? null,
      ultimoProjetoAtivoId: w.ultimoProjetoAtivoId === undefined ? (doAtivo !== undefined && workspaceDe(doAtivo) === w.id ? doAtivo.id : null) : w.ultimoProjetoAtivoId,
    })),
    workspacesGuardados: [],
    avisoDeWorkspacesPendente: false,
  };
}

/** `5-workspaces`: um workspace por tema (e o quinto de novo no Padrão), cada um com cor e ícone próprios; o primeiro com 2 projetos. */
export const WORKSPACES_DO_CENARIO: WorkspaceGerado[] = [
  { id: 'w1', nome: 'Trabalho', icone: 'pasta', cor: 'c1', tema: 'trabalho' },
  { id: 'w2', nome: 'Free', icone: 'react', cor: 'c2', tema: 'free' },
  { id: 'w3', nome: 'Pessoal', icone: 'python', cor: 'c3', tema: 'pessoal' },
  { id: 'w4', nome: 'Estudos', icone: 'docker', cor: 'c4', tema: 'padrao' },
  { id: 'w5', nome: 'Labs', icone: 'git', cor: 'c5', tema: 'padrao' },
];
const WORKSPACE_DE_CADA_PROJETO = ['w1', 'w1', 'w2', 'w3', 'w4', 'w5'];

const NOMES = ['Loja', 'Blog', 'Notas', 'Painel', 'API', 'Site', 'Docs', 'App', 'Lab'];
const CORES = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8'];

/** Quantos projetos cada cenário com vários projetos tem. */
const QUANTOS: Partial<Record<CenarioDeDados, number>> = {
  '3-projetos': 3,
  '5-projetos': 5,
  '9-projetos': 9,
  'pasta-inexistente': 3,
  'janela-fora': 1,
  'icone-invalido': 1,
  'autosave-desligado': 1,
  '5-workspaces': 6,
  'formato-4-com-tema': 3,
  'formato-5-hostil': 4,
};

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
  if (cenario === '5-workspaces') {
    // R-01.6 por workspace: a cor do projeto é contada entre os do mesmo workspace (w1 tem c1 e c2; cada um dos outros, c1).
    const nosWorkspaces = projetos.map((p, i) => ({ ...p, workspaceId: WORKSPACE_DE_CADA_PROJETO[i]!, cor: i === 1 ? 'c2' : 'c1' }));
    await gravar('projetos.json', montarProjetosJson(nosWorkspaces, 'p1', WORKSPACES_DO_CENARIO.map((w) => ({ ...w, ultimoProjetoAtivoId: nosWorkspaces.find((p) => p.workspaceId === w.id)?.id ?? null }))));
  } else if (cenario === 'formato-4-com-tema') {
    // CA-17.13: formato 4 de propósito (como a versão anterior gravava), 3 abertos e o segundo ativo com o tema Free.
    await gravar('projetos.json', {
      versaoEsquema: 4,
      projetoAtivoId: 'p2',
      projetos: projetos.map((p, i) => ({
        id: p.id,
        nomeExibicao: p.nomeExibicao,
        cor: p.cor,
        aberto: true,
        interface: interfaceGerada(i === 1 ? 'free' : undefined),
        task: { modelo: 'tipo-identificador', vinculos: {} },
        pastas: [{ id: `${p.id}-pasta`, caminho: p.pasta, ultimaChave: null }],
        config: {},
      })),
    });
  } else if (cenario === 'formato-5-hostil') {
    // CA-17.21: ícone inexistente, tema inválido, projeto com workspaceId desconhecido, ultimoProjetoAtivoId de outro workspace e
    // workspaceAtivoId inválido. O resto é válido e tem de ficar.
    const base = montarProjetosJson(
      projetos.map((p, i) => ({ ...p, workspaceId: ['w1', 'w1', 'fantasma', 'w2'][i]!, cor: ['c1', 'c2', 'c3', 'c1'][i]! })),
      'p4',
      [
        { id: 'w1', nome: 'Trabalho', icone: 'pasta', cor: 'c1', tema: 'trabalho', ultimoProjetoAtivoId: 'p4' },
        { id: 'w2', nome: 'Casa', icone: 'react', cor: 'c2', tema: 'free', ultimoProjetoAtivoId: 'p4' },
      ],
    ) as { workspaces: Record<string, unknown>[] } & Record<string, unknown>;
    await gravar('projetos.json', {
      ...base,
      workspaceAtivoId: 'nao-existe',
      workspaces: [{ ...base.workspaces[0], icone: 'icone-que-nao-existe' }, { ...base.workspaces[1], tema: 'neon' }],
    });
  } else {
    await gravar('projetos.json', montarProjetosJson(projetos, projetos[0]!.id));
  }

  if (cenario === 'janela-fora') await gravar('janela.json', { versaoEsquema: 1, x: 30000, y: 30000, largura: 1280, altura: 800, maximizada: false, paineis: {} });
  // Formato 2 das configurações (fatia 07): `icones` é o mapa tipo → família. Tipo e valor desconhecidos são ignorados (CA-09.3).
  if (cenario === 'icone-invalido')
    await gravar('configuracoes.json', { versaoEsquema: 2, salvamentoAutomatico: false, tamanhoFonte: 14, icones: { typescript: 'inexistente', 'tipo-que-nao-existe': 'material', '': 42 } });
  if (cenario === 'autosave-desligado') await gravar('configuracoes.json', { versaoEsquema: 2, salvamentoAutomatico: false, tamanhoFonte: 14, icones: {} });
  return { pastas };
}
