// Canais e eventos de projetos, da árvore mínima, dos avisos e do estado do aplicativo (plano 03, tarefa 8). Entram no
// contrato por `canais.ts`. A interface nunca manda caminho (D-050): projeto só entra pelo seletor que o principal abre
// (`projetos.abrir`, `projetos.localizarPasta`), e a árvore é pedida por `projetoId` + `pastaId` + caminho relativo.
// Os esquemas de saída conferem os tipos de `projetos/visao.ts` (`satisfies`): a forma que a interface consome é uma só.
import { z } from 'zod';
import { definirCanal, definirEvento } from './definir';
import { CORES_DE_PROJETO } from './projetos/cores';
import { DIVISORIA_MAXIMA, DIVISORIA_MINIMA, type InterfaceDoProjeto } from './projetos/interface-do-projeto';
import { LIMITE_DA_ARVORE_MINIMA, type Aviso, type ProjetoNaBarra, type VisaoDosProjetos } from './projetos/visao';

const identificador = z.string().min(1).max(128);
const SemEntrada = z.strictObject({});
const ComProjeto = z.strictObject({ projetoId: identificador });

/** Caminho de exibição e textos de aviso podem levar um caminho longo do Windows (até 32.767 caracteres). */
const CAMINHO_MAXIMO = 32_767;

const EsquemaVisaoDaInterface = z.enum(['editor', 'terminal', 'dividir']);

const EsquemaInterface = z.strictObject({
  visao: EsquemaVisaoDaInterface,
  arvore: z.strictObject({ editor: z.boolean(), terminal: z.boolean(), dividir: z.boolean() }),
  divisoria: z.number().min(DIVISORIA_MINIMA).max(DIVISORIA_MAXIMA).nullable(),
}) satisfies z.ZodType<InterfaceDoProjeto>;

const EsquemaProjetoNaBarra = z.strictObject({
  id: identificador,
  pastaId: z.string().max(128),
  nome: z.string().max(2_000),
  cor: z.enum(CORES_DE_PROJETO),
  caminho: z.string().max(CAMINHO_MAXIMO),
  estado: z.enum(['verificando', 'disponivel', 'indisponivel']),
  motivo: z.string().max(200).nullable(),
  interface: EsquemaInterface,
}) satisfies z.ZodType<ProjetoNaBarra>;

export const EsquemaVisaoDosProjetos = z.strictObject({
  projetos: z.array(EsquemaProjetoNaBarra).max(10_000),
  ativoId: identificador.nullable(),
}) satisfies z.ZodType<VisaoDosProjetos>;

export const EsquemaAviso = z.strictObject({
  id: identificador,
  nivel: z.enum(['erro', 'aviso']),
  texto: z.string().max(CAMINHO_MAXIMO * 2),
}) satisfies z.ZodType<Aviso>;

const SEM_ARQUIVO = 'não toca arquivos do projeto';
const SEM_PROJETO = 'não recebe projeto';
const SEM_RECURSO = 'não recebe identificador de recurso';
/** Ações sobre um projeto aberto: o único recurso é o próprio projeto. */
const SOBRE_O_PROJETO = {
  'fora-do-projeto': 'não recebe caminho',
  'recurso-inexistente': 'o único recurso é o projeto (caso projeto-inexistente)',
} as const;
const CASOS_SOBRE_O_PROJETO = ['sucesso', 'entrada-invalida', 'campo-desconhecido', 'projeto-inexistente'] as const;

export const projetosListar = definirCanal('projetos.listar', SemEntrada, EsquemaVisaoDosProjetos, {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido'],
  naoSeAplica: { 'projeto-inexistente': SEM_PROJETO, 'fora-do-projeto': SEM_ARQUIVO, 'recurso-inexistente': SEM_RECURSO },
});

/** O principal abre o seletor; cancelar, recusa e falha de leitura devolvem `null` (as duas últimas com aviso, M-8). */
export const projetosAbrir = definirCanal('projetos.abrir', SemEntrada, z.strictObject({ projetoId: identificador }).nullable(), {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido'],
  naoSeAplica: {
    'projeto-inexistente': 'não recebe projeto: a pasta vem do seletor aberto pelo principal',
    'fora-do-projeto': 'não recebe caminho (D-050)',
    'recurso-inexistente': SEM_RECURSO,
  },
});

const acaoSobreProjeto = <N extends string>(nome: N) =>
  definirCanal(nome, ComProjeto, z.null(), { casos: [...CASOS_SOBRE_O_PROJETO], naoSeAplica: SOBRE_O_PROJETO });

export const projetosAtivar = acaoSobreProjeto('projetos.ativar');
export const projetosFechar = acaoSobreProjeto('projetos.fechar');
export const projetosRemoverDaLista = acaoSobreProjeto('projetos.removerDaLista');
export const projetosTentarDeNovo = acaoSobreProjeto('projetos.tentarDeNovo');
/** Abre o seletor para a nova pasta do projeto; cancelar não muda nada. */
export const projetosLocalizarPasta = acaoSobreProjeto('projetos.localizarPasta');
/** R-07.4: só pasta local; pasta de rede ou projeto indisponível dão o aviso de pasta indisponível. */
export const projetosMostrarNoExplorer = acaoSobreProjeto('projetos.mostrarNoExplorer');

export const projetosRenomear = definirCanal('projetos.renomear', z.strictObject({ projetoId: identificador, nome: z.string().max(400) }), z.null(), {
  casos: [...CASOS_SOBRE_O_PROJETO],
  naoSeAplica: SOBRE_O_PROJETO,
});

export const projetosMudarCor = definirCanal('projetos.mudarCor', z.strictObject({ projetoId: identificador, cor: z.enum(CORES_DE_PROJETO) }), z.null(), {
  casos: [...CASOS_SOBRE_O_PROJETO],
  naoSeAplica: SOBRE_O_PROJETO,
});

/** Visão, árvore por visão e divisória, gravadas sem eco: não gera `projetos.mudou` (D-108). */
export const projetosGuardarInterface = definirCanal(
  'projetos.guardarInterface',
  z.strictObject({
    projetoId: identificador,
    visao: EsquemaVisaoDaInterface.optional(),
    arvore: z.strictObject({ editor: z.boolean().optional(), terminal: z.boolean().optional(), dividir: z.boolean().optional() }).optional(),
    divisoria: z.number().min(DIVISORIA_MINIMA).max(DIVISORIA_MAXIMA).nullable().optional(),
  }),
  z.null(),
  { casos: [...CASOS_SOBRE_O_PROJETO], naoSeAplica: SOBRE_O_PROJETO },
);

const EsquemaItemDaArvore = z.strictObject({ nome: z.string().max(1_024), tipo: z.enum(['arquivo', 'pasta', 'outro']) });

/** Primeiro nível de uma pasta do projeto (árvore mínima, D-113): até 2.000 itens; `total` conta todos. */
export const arvoreListar = definirCanal(
  'arvore.listar',
  z.strictObject({ projetoId: identificador, pastaId: identificador, relativo: z.string().max(4_096) }),
  z.strictObject({ itens: z.array(EsquemaItemDaArvore).max(LIMITE_DA_ARVORE_MINIMA), total: z.number().int().min(0) }),
  { casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido', 'projeto-inexistente', 'fora-do-projeto', 'recurso-inexistente'] },
);

export const avisosListar = definirCanal('avisos.listar', SemEntrada, z.array(EsquemaAviso).max(1_000), {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido'],
  naoSeAplica: { 'projeto-inexistente': SEM_PROJETO, 'fora-do-projeto': SEM_ARQUIVO, 'recurso-inexistente': SEM_RECURSO },
});

/** Dispensar um aviso que já saiu (prazo de 8 s, outra janela) não é erro: responde `null`. */
export const avisosDispensar = definirCanal('avisos.dispensar', z.strictObject({ id: identificador }), z.null(), {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido', 'recurso-inexistente'],
  naoSeAplica: { 'projeto-inexistente': SEM_PROJETO, 'fora-do-projeto': SEM_ARQUIVO },
});

/** RG-5: o Mimic roda como administrador (token elevado)? */
export const appEstado = definirCanal('app.estado', SemEntrada, z.strictObject({ administrador: z.boolean() }), {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido'],
  naoSeAplica: { 'projeto-inexistente': SEM_PROJETO, 'fora-do-projeto': SEM_ARQUIVO, 'recurso-inexistente': SEM_RECURSO },
});

export const CANAIS_DE_PROJETOS = [
  appEstado,
  projetosListar,
  projetosAbrir,
  projetosAtivar,
  projetosFechar,
  projetosRemoverDaLista,
  projetosTentarDeNovo,
  projetosLocalizarPasta,
  projetosMostrarNoExplorer,
  projetosRenomear,
  projetosMudarCor,
  projetosGuardarInterface,
  arvoreListar,
  avisosListar,
  avisosDispensar,
] as const;

/** A visão dos projetos mudou (abrir, ativar, fechar, verificação). `guardarInterface` não a emite (D-108). */
export const projetosMudou = definirEvento('projetos.mudou', EsquemaVisaoDosProjetos);
/** Um aviso novo entrou na lista do principal. */
export const avisosNovo = definirEvento('avisos.novo', EsquemaAviso);

export const EVENTOS_DE_PROJETOS = [projetosMudou, avisosNovo] as const;
