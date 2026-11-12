import { win32 } from 'node:path';
import { z } from 'zod';

// Esquemas dos arquivos do Mimic. Dados vindos do disco são hostis até prova em contrário: cada campo inválido volta ao seu
// padrão (`.catch`) e os demais ficam; elementos de lista sem conserto são descartados. Campo desconhecido é preservado
// (`looseObject`), para que uma versão mais nova do Mimic não perca o que a antiga não entende.

export const CORES_DE_PROJETO = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8'] as const;
export type CorDeProjeto = (typeof CORES_DE_PROJETO)[number];

/** Lista que descarta o elemento inválido em vez de reprovar a lista inteira. */
function listaTolerante<S extends z.ZodType>(item: S) {
  return z
    .array(z.unknown())
    .catch([])
    .transform((lista) =>
      lista.flatMap((elemento) => {
        const lido = item.safeParse(elemento);
        return lido.success ? [lido.data as z.output<S>] : [];
      }),
    );
}

const identificador = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);

/** Caminho absoluto do Windows que não seja a raiz de uma unidade (`C:\`, `\\servidor\compartilhamento\`). */
const caminhoDePasta = z
  .string()
  .min(1)
  .max(4096)
  .refine((caminho) => {
    if (caminho.includes('\0') || !win32.isAbsolute(caminho)) return false;
    const normalizado = win32.normalize(caminho);
    return win32.parse(normalizado).root !== normalizado;
  });

const Pasta = z.looseObject({ id: identificador, caminho: caminhoDePasta });

const Projeto = z.looseObject({
  id: identificador,
  nomeExibicao: z.string().min(1).max(200).catch('Projeto'),
  cor: z.enum(CORES_DE_PROJETO).catch('c1'),
  pastas: listaTolerante(Pasta),
  config: z.record(z.string(), z.unknown()).catch({}),
});

export const EsquemaProjetos = z.looseObject({
  versaoEsquema: z.number().int(),
  projetoAtivoId: identificador.nullable().catch(null),
  projetos: listaTolerante(Projeto),
});
export type Projetos = z.infer<typeof EsquemaProjetos>;
export const ProjetosPadrao: Projetos = { versaoEsquema: 1, projetoAtivoId: null, projetos: [] };

export const EsquemaConfiguracoes = z.looseObject({
  versaoEsquema: z.number().int(),
  salvamentoAutomatico: z.boolean().catch(false),
  tamanhoFonte: z.number().int().min(8).max(40).catch(14),
  icones: z.boolean().catch(true),
});
export type Configuracoes = z.infer<typeof EsquemaConfiguracoes>;
export const ConfiguracoesPadrao: Configuracoes = { versaoEsquema: 1, salvamentoAutomatico: false, tamanhoFonte: 14, icones: true };

const coordenada = z.number().int().min(-32000).max(32000).nullable();

export const EsquemaJanela = z.looseObject({
  versaoEsquema: z.number().int(),
  /** `null` deixa o sistema escolher a posição. */
  x: coordenada.catch(null),
  y: coordenada.catch(null),
  largura: z.number().int().min(800).max(20000).catch(1280),
  altura: z.number().int().min(500).max(20000).catch(800),
  maximizada: z.boolean().catch(false),
  paineis: z.record(z.string(), z.unknown()).catch({}),
});
export type Janela = z.infer<typeof EsquemaJanela>;
export const JanelaPadrao: Janela = { versaoEsquema: 1, x: null, y: null, largura: 1280, altura: 800, maximizada: false, paineis: {} };
