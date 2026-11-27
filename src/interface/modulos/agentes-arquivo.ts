// D-271: a persona a partir do arquivo `.claude/agents/<nome>.md`. Lê o que o Mimic gravou (a chave `mimic` do frontmatter
// traz o que o Claude Code não tem: nome de exibição, papel, cor, conta e modelo) e também agentes escritos à mão. O que não se
// encaixa nos campos vai para as instruções ou fica guardado para voltar igual ao gravar.
import { contasDoModelo, FERRAMENTAS, MATIZES, MODELOS, type EquipeDaPersona, type EscopoDaPersona, type IdDaFerramenta, type IdDoModelo, type ListaDoContexto, type Matiz, type NivelNaEquipe, type Persona } from './agentes-dados';

interface MetadadosDoMimic {
  nome?: unknown;
  papel?: unknown;
  matiz?: unknown;
  conta?: unknown;
  modelo?: unknown;
  ferramentas?: unknown;
  equipe?: unknown;
  nivel?: unknown;
}

const NIVEIS: readonly NivelNaEquipe[] = ['lider', 'capitao', 'base'];

/** D-287: a equipe vem da chave `mimic` (gerada pelo Kaiser); sem id ou com nível desconhecido, a persona não tem equipe. */
function equipeDosMetadados(meta: MetadadosDoMimic): EquipeDaPersona | undefined {
  const id = typeof meta.equipe === 'string' ? meta.equipe.trim() : '';
  const nivel = NIVEIS.find((n) => n === meta.nivel);
  return id !== '' && nivel ? { id, nivel } : undefined;
}

type Secao = 'responsabilidades' | ListaDoContexto;

const SECOES_DO_CORPO: Readonly<Record<string, Secao>> = {
  Responsabilidades: 'responsabilidades',
  'Arquivos e pastas de referência': 'arquivos',
  Documentos: 'documentos',
  'Skills que você usa': 'skills',
  'Workspaces que você enxerga': 'workspaces',
};

const CHAVES_DO_MIMIC = new Set(['name', 'description', 'tools', 'model', 'mimic']);

const texto = (valor: unknown): string | undefined => (typeof valor === 'string' ? valor : undefined);

/** O valor de uma chave YAML de uma linha: entre aspas duplas (como JSON), simples ou solto. */
export function textoDoYaml(valor: string): string {
  const limpo = valor.trim();
  if (limpo.startsWith('"')) {
    try {
      return String(JSON.parse(limpo));
    } catch {
      return limpo.slice(1, limpo.endsWith('"') && limpo.length > 1 ? -1 : undefined);
    }
  }
  if (limpo.startsWith("'") && limpo.endsWith("'") && limpo.length >= 2) return limpo.slice(1, -1).replace(/''/g, "'");
  return limpo;
}

function modeloDoArquivo(valor: string | undefined, meta: MetadadosDoMimic): IdDoModelo {
  const doMimic = MODELOS.find((m) => m.id === meta.modelo);
  if (doMimic) return doMimic.id;
  const nome = (valor ?? '').toLowerCase();
  if (nome.includes('opus')) return 'opus';
  if (nome.includes('haiku')) return 'haiku';
  if (nome.includes('sonnet')) return 'sonnet';
  return 'herdar';
}

/** As ferramentas do Mimic que o campo tools libera por inteiro, e as permissões que sobram. */
export function ferramentasDoCampo(campo: string): { ferramentas: IdDaFerramenta[]; outras: string[] } {
  const permissoes = campo
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  const terminal = permissoes.includes('Bash');
  const ferramentas = FERRAMENTAS.filter((f) => f.permissoesDoClaudeCode.every((p) => permissoes.includes(p) || (terminal && p.startsWith('Bash(')))).map((f) => f.id);
  const usadas = new Set(FERRAMENTAS.filter((f) => ferramentas.includes(f.id)).flatMap((f) => f.permissoesDoClaudeCode));
  return { ferramentas, outras: permissoes.filter((p) => !usadas.has(p)) };
}

function lerFrontmatter(normalizado: string): { campos: Record<string, string>; extras: string[]; tamanho: number } {
  const bloco = /^---\n([\s\S]*?)\n---(?:\n|$)/.exec(normalizado);
  const campos: Record<string, string> = {};
  const extras: string[] = [];
  let ultima = '';
  for (const linha of (bloco?.[1] ?? '').split('\n')) {
    const par = /^([A-Za-z][\w-]*):(.*)$/.exec(linha);
    if (par) {
      ultima = par[1] ?? '';
      if (CHAVES_DO_MIMIC.has(ultima)) campos[ultima] = par[2] ?? '';
      else extras.push(linha);
    } else if (linha.trim() !== '' && !CHAVES_DO_MIMIC.has(ultima)) {
      extras.push(linha);
    }
  }
  return { campos, extras, tamanho: bloco?.[0].length ?? 0 };
}

function lerMetadados(valor: string | undefined): MetadadosDoMimic {
  try {
    const lido = JSON.parse(valor ?? '{}') as unknown;
    return typeof lido === 'object' && lido !== null && !Array.isArray(lido) ? (lido as MetadadosDoMimic) : {};
  } catch {
    return {};
  }
}

function lerCorpo(corpo: string, nome: string): { instrucoes: string; listas: Record<Secao, string[]> } {
  const listas: Record<Secao, string[]> = { responsabilidades: [], arquivos: [], documentos: [], skills: [], workspaces: [] };
  const instrucoes: string[] = [];
  let secao: Secao | null = null;
  let primeiraLinha = true;
  for (const linha of corpo.split('\n')) {
    const titulo = /^## (.+)$/.exec(linha);
    if (titulo) {
      secao = SECOES_DO_CORPO[(titulo[1] ?? '').trim()] ?? null;
      if (secao === null) instrucoes.push(linha);
      continue;
    }
    if (secao !== null) {
      const item = /^- (.+)$/.exec(linha);
      if (item) listas[secao].push((item[1] ?? '').trim().replace(/^`(.*)`$/, '$1'));
      else if (linha.trim() !== '') {
        secao = null;
        instrucoes.push(linha);
      }
      continue;
    }
    if (primeiraLinha && linha.trim() !== '') {
      primeiraLinha = false;
      if (linha.startsWith(`Você é ${nome}`)) continue;
    }
    instrucoes.push(linha);
  }
  return { instrucoes: instrucoes.join('\n').trim(), listas };
}

export function lerArquivoDaPersona(nomeDoArquivo: string, escopo: EscopoDaPersona, conteudo: string): Persona {
  const normalizado = conteudo.replace(/\r\n/g, '\n');
  const { campos, extras, tamanho } = lerFrontmatter(normalizado);
  const meta = lerMetadados(campos['mimic']);
  const nome = texto(meta.nome)?.trim() || textoDoYaml(campos['name'] ?? '') || nomeDoArquivo;
  const temTools = campos['tools'] !== undefined;
  const doCampo = temTools ? ferramentasDoCampo(textoDoYaml(campos['tools'] ?? '')) : { ferramentas: FERRAMENTAS.map((f) => f.id), outras: [] };
  // O Mimic guarda a escolha exata: com o terminal liberado, o campo tools não diz se "Rodar testes" estava ligada.
  const escolhidas = Array.isArray(meta.ferramentas) ? (meta.ferramentas as unknown[]).filter((id): id is IdDaFerramenta => FERRAMENTAS.some((f) => f.id === id)) : null;
  const ferramentas = temTools && escolhidas !== null ? escolhidas : doCampo.ferramentas;
  const outras = doCampo.outras;
  const { instrucoes, listas } = lerCorpo(normalizado.slice(tamanho), nome);
  const modelo = modeloDoArquivo(campos['model'], meta);
  const matiz = MATIZES.find((m) => m === meta.matiz) ?? ('cinza' satisfies Matiz);
  return {
    id: `${escopo}/${nomeDoArquivo}`,
    nome,
    papel: texto(meta.papel) ?? '',
    descricao: textoDoYaml(campos['description'] ?? ''),
    matiz,
    modelo,
    conta: texto(meta.conta) || (contasDoModelo(modelo)[0] ?? ''),
    escopo,
    ferramentas,
    contexto: { arquivos: listas.arquivos, documentos: listas.documentos, skills: listas.skills, workspaces: listas.workspaces },
    instrucoes,
    responsabilidades: listas.responsabilidades,
    arquivo: { escopo, nome: nomeDoArquivo },
    extras,
    outrasPermissoes: outras,
    herdaFerramentas: !temTools,
    equipe: equipeDosMetadados(meta),
  };
}
