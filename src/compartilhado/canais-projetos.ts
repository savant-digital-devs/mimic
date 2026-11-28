// Canais e eventos de projetos, dos avisos e do estado do aplicativo (plano 03, tarefa 8). Entram no
// contrato por `canais.ts`. A interface nunca manda caminho (D-050): projeto só entra pelo seletor que o principal abre
// (`pastas.abrir`, `projetos.localizarPasta`). Os canais da árvore ficam em `canais-arvore.ts`.
// Os esquemas de saída conferem os tipos de `projetos/visao.ts` (`satisfies`): a forma que a interface consome é uma só.
import { z } from 'zod';
import { LARGURA_MAXIMA_DO_PAINEL, LARGURA_MINIMA_DO_PAINEL } from './contexto/contrato';
import { definirCanal, definirEvento } from './definir';
import { CORES_DE_PROJETO } from './projetos/cores';
import { DIVISORIA_MAXIMA, DIVISORIA_MINIMA, LARGURA_MAXIMA_DA_ARVORE, LARGURA_MINIMA_DA_ARVORE, TEMAS_DO_PROJETO, type InterfaceDoProjeto } from './projetos/interface-do-projeto';
import { type Aviso, type ProjetoNaBarra, type VisaoDosProjetos, type WorkspaceNaBarra } from './projetos/visao';
import { ICONES_DE_WORKSPACE } from './workspaces';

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
  larguraDaArvore: z.number().int().min(LARGURA_MINIMA_DA_ARVORE).max(LARGURA_MAXIMA_DA_ARVORE).nullable(),
  painelAberto: z.boolean(),
  larguraDoPainel: z.number().int().min(LARGURA_MINIMA_DO_PAINEL).max(LARGURA_MAXIMA_DO_PAINEL).nullable(),
  tema: z.enum(TEMAS_DO_PROJETO).optional(),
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
  confiavelDesde: z.string().max(40).nullable().optional(),
  manterRestrito: z.boolean().optional(),
  workspaceId: identificador,
}) satisfies z.ZodType<ProjetoNaBarra>;

const contagem = z.number().int().min(0).max(10_000);

const EsquemaWorkspaceNaBarra = z.strictObject({
  id: identificador,
  nome: z.string().max(2_000),
  icone: z.enum(ICONES_DE_WORKSPACE),
  cor: z.enum(CORES_DE_PROJETO),
  tema: z.enum(TEMAS_DO_PROJETO),
  perfil: z.string().max(200).nullable(),
  pastaRaiz: z.string().max(CAMINHO_MAXIMO).nullable(),
  projetoIds: z.array(identificador).max(10_000),
  indicadores: z.strictObject({ execucao: contagem, indisponivel: contagem, verificando: contagem, alerta: contagem }),
}) satisfies z.ZodType<WorkspaceNaBarra>;

export const EsquemaVisaoDosProjetos = z.strictObject({
  projetos: z.array(EsquemaProjetoNaBarra).max(10_000),
  ativoId: identificador.nullable(),
  workspaces: z.array(EsquemaWorkspaceNaBarra).max(10_000),
  workspaceAtivoId: identificador.nullable(),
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

/**
 * F-17 (R-17.7): "Abrir pasta…". O principal abre o seletor e devolve o que fazer com a pasta, sem o caminho (D-050): `projeto`
 * ("Adicionar a", com `projetos.adicionarA`), `procura` (R-17.8), `raiz-aberta` (o workspace aberto daquela raiz) ou `recusa`
 * (R-01.4, com o aviso). `escolhaId` é a pasta guardada no principal. Cancelar, outro seletor aberto e pasta ilegível (com o
 * aviso de F-01) devolvem `null`.
 */
export const pastasAbrir = definirCanal(
  'pastas.abrir',
  SemEntrada,
  z
    .discriminatedUnion('tipo', [
      // `nome`: o nome da pasta (o padrão do nome do workspace quando vai ao "Novo workspace", R-17.7); o caminho não vem (D-050).
      z.strictObject({ tipo: z.literal('projeto'), escolhaId: identificador, nome: z.string().max(2_000) }),
      z.strictObject({ tipo: z.literal('procura'), escolhaId: identificador }),
      z.strictObject({ tipo: z.literal('raiz-aberta'), escolhaId: identificador, workspaceId: identificador }),
      z.strictObject({ tipo: z.literal('recusa'), motivo: z.string().max(CAMINHO_MAXIMO) }),
    ])
    .nullable(),
  {
    casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido'],
    naoSeAplica: {
      'projeto-inexistente': 'não recebe projeto: a pasta vem do seletor aberto pelo principal',
      'fora-do-projeto': 'não recebe caminho (D-050)',
      'recurso-inexistente': SEM_RECURSO,
    },
  },
);

/**
 * F-17 (R-17.8): procura de repositórios na pasta escolhida em `pastas.abrir` (`procura` ou `raiz-aberta`), pelo id da escolha;
 * a interface nunca manda caminho (D-050). O principal guarda o resultado e devolve o id dele com os itens (nome, `dono/repo`
 * do `origin` e a situação), as contagens e se parou no teto (2.000 pastas ou 3 s). Cancelada, devolve `null`. Escolha
 * desconhecida: `NAO_ENCONTRADO`. O andamento sai em `pastas.progresso`.
 */
export const pastasProcurar = definirCanal(
  'pastas.procurar',
  z.strictObject({ escolhaId: identificador }),
  z
    .strictObject({
      resultadoId: identificador,
      /** O nome da pasta escolhida (o padrão do nome do workspace, R-17.9); o caminho não vem (D-050). */
      nome: z.string().max(2_000),
      itens: z
        .array(
          z.strictObject({
            nome: z.string().max(2_000),
            repositorio: z.string().max(300).nullable(),
            situacao: z.enum(['livre', 'em-geral', 'em-outro']),
            workspace: z.strictObject({ nome: z.string().max(2_000), pastaRaiz: z.string().max(CAMINHO_MAXIMO).nullable() }).optional(),
          }),
        )
        .max(10_000),
      foraDeAnalise: contagem,
      pulados: contagem,
      parouNoTeto: z.boolean(),
    })
    .nullable(),
  {
    casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido', 'recurso-inexistente'],
    naoSeAplica: { 'projeto-inexistente': SEM_PROJETO, 'fora-do-projeto': 'não recebe caminho: só o id da escolha (D-050)' },
  },
);

/** F-17 (R-17.8): "Cancelar" da procura em andamento daquela escolha; sem procura em andamento, responde `null` também. */
export const pastasCancelarProcura = definirCanal('pastas.cancelarProcura', z.strictObject({ escolhaId: identificador }), z.null(), {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido', 'recurso-inexistente'],
  naoSeAplica: { 'projeto-inexistente': SEM_PROJETO, 'fora-do-projeto': 'não recebe caminho: só o id da escolha (D-050)' },
});

/**
 * F-17 (R-17.7): "Adicionar a". Abre como projeto a pasta escolhida em `pastas.abrir` (uso único) no workspace pedido, ou no
 * ativo com `workspaceId` nulo. Recusa e pasta ilegível devolvem `null` com o aviso; a pasta de um projeto já aberto ativa o
 * existente (R-01.3). Escolha ou workspace desconhecidos: `NAO_ENCONTRADO`.
 */
export const projetosAdicionarA = definirCanal('projetos.adicionarA', z.strictObject({ escolhaId: identificador, workspaceId: identificador.nullable() }), z.strictObject({ projetoId: identificador }).nullable(), {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido', 'recurso-inexistente'],
  naoSeAplica: { 'projeto-inexistente': SEM_PROJETO, 'fora-do-projeto': 'não recebe caminho: só o id da escolha (D-050)' },
});

const acaoSobreProjeto = <N extends string>(nome: N) =>
  definirCanal(nome, ComProjeto, z.null(), { casos: [...CASOS_SOBRE_O_PROJETO], naoSeAplica: SOBRE_O_PROJETO });

export const projetosAtivar = acaoSobreProjeto('projetos.ativar');
export const projetosFechar = acaoSobreProjeto('projetos.fechar');
export const projetosRemoverDaLista = acaoSobreProjeto('projetos.removerDaLista');
export const projetosTentarDeNovo = acaoSobreProjeto('projetos.tentarDeNovo');
/**
 * R-15.8 (D-243): "Confiar" do diálogo de confirmar, depois do gesto da pessoa. Guarda a pasta real de agora; projeto
 * indisponível é recusado (`NAO_ENCONTRADO`). Iniciado como administrador, guarda, mas o projeto continua restrito.
 */
export const projetosConfiar = acaoSobreProjeto('projetos.confiar');
/** Revogar a confiança (barra de status e configurações do projeto): os servidores do projeto encerram na hora. */
export const projetosRevogarConfianca = acaoSobreProjeto('projetos.revogarConfianca');
/** "Manter restrito" da faixa (CA-D.5): lembrado no projeto; a faixa não volta. */
export const projetosManterRestrito = acaoSobreProjeto('projetos.manterRestrito');
/** Abre o seletor para a nova pasta do projeto; cancelar não muda nada. */
export const projetosLocalizarPasta = acaoSobreProjeto('projetos.localizarPasta');
/** R-07.4: só pasta local; pasta de rede ou projeto indisponível dão o aviso de pasta indisponível. */
export const projetosMostrarNoExplorer = acaoSobreProjeto('projetos.mostrarNoExplorer');

/** F-17 (R-17.10): "Mover para…". O projeto leva abas, terminais e estado; uma gravação. Projeto ou workspace desconhecido: `NAO_ENCONTRADO`. */
export const projetosMoverPara = definirCanal('projetos.moverPara', z.strictObject({ projetoId: identificador, workspaceId: identificador }), z.null(), {
  casos: [...CASOS_SOBRE_O_PROJETO, 'recurso-inexistente'],
  naoSeAplica: { 'fora-do-projeto': 'não recebe caminho' },
});

/** F-17 (R-17.5): ativa o workspace e, nele, o último projeto ativo. Workspace desconhecido ou fechado: `NAO_ENCONTRADO`. */
export const workspacesAtivar = definirCanal('workspaces.ativar', z.strictObject({ workspaceId: identificador }), z.null(), {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido', 'recurso-inexistente'],
  naoSeAplica: { 'projeto-inexistente': SEM_PROJETO, 'fora-do-projeto': 'não recebe caminho' },
});

/** F-17 (R-17.10): nome (1 a 40 caracteres visíveis), ícone, cor e tema, que valem na hora. O perfil tem confirmação própria. */
export const workspacesConfigurar = definirCanal(
  'workspaces.configurar',
  z.strictObject({
    workspaceId: identificador,
    nome: z.string().max(400).optional(),
    icone: z.enum(ICONES_DE_WORKSPACE).optional(),
    cor: z.enum(CORES_DE_PROJETO).optional(),
    tema: z.enum(TEMAS_DO_PROJETO).optional(),
  }),
  z.null(),
  { casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido', 'recurso-inexistente'], naoSeAplica: { 'projeto-inexistente': SEM_PROJETO, 'fora-do-projeto': 'não recebe caminho' } },
);

/**
 * F-17 (R-17.9): "Criar" do diálogo "Novo workspace". As pastas vêm do resultado da procura guardado no principal, por id e
 * índices (nunca caminho, D-050); sem `itens`, o workspace nasce vazio e sem pasta-raiz. O principal confere cada pasta de novo
 * e cria tudo numa gravação; `pulados` conta as marcadas que não entraram. Resultado desconhecido ou já usado: `NAO_ENCONTRADO`.
 * Com `{ escolhaId }` (a pasta de "Abrir pasta…" que vira projeto, R-17.7), o workspace e o projeto nascem na mesma gravação,
 * com a pasta como raiz; se a pasta não entra, nada é gravado e a escolha continua valendo (gasta só no sucesso).
 */
export const workspacesCriar = definirCanal(
  'workspaces.criar',
  z.strictObject({
    nome: z.string().max(400),
    icone: z.enum(ICONES_DE_WORKSPACE).optional(),
    cor: z.enum(CORES_DE_PROJETO).optional(),
    tema: z.enum(TEMAS_DO_PROJETO).optional(),
    perfil: z.string().max(200).nullable().optional(),
    itens: z
      .union([z.strictObject({ resultadoId: identificador, indices: z.array(z.number().int().min(0).max(10_000)).max(10_000) }), z.strictObject({ escolhaId: identificador })])
      .optional(),
  }),
  z.strictObject({ workspaceId: identificador, pulados: contagem }),
  { casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido', 'recurso-inexistente'], naoSeAplica: { 'projeto-inexistente': SEM_PROJETO, 'fora-do-projeto': 'não recebe caminho: só o id do resultado e índices (D-050)' } },
);

/** F-17 (R-17.10, R-17.11): o perfil do workspace, depois da confirmação; `null` é "Nenhum". Uma gravação. */
export const workspacesDefinirPerfil = definirCanal('workspaces.definirPerfil', z.strictObject({ workspaceId: identificador, perfil: z.string().max(200).nullable() }), z.null(), {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido', 'recurso-inexistente'],
  naoSeAplica: { 'projeto-inexistente': SEM_PROJETO, 'fora-do-projeto': 'não recebe caminho' },
});

/** F-17 (R-17.15): fecha o workspace e todos os projetos dele numa gravação, depois da confirmação única da interface. */
export const workspacesFechar = definirCanal('workspaces.fechar', z.strictObject({ workspaceId: identificador }), z.null(), {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido', 'recurso-inexistente'],
  naoSeAplica: { 'projeto-inexistente': SEM_PROJETO, 'fora-do-projeto': 'não recebe caminho' },
});

/**
 * F-17 (R-17.9, R-17.14): os perfis válidos do `perfis.conf` para o campo "Perfil do git" (só o nome e os `owner`, para a
 * pré-seleção; nunca e-mail, `ghdir` nem login), o caminho do arquivo (o texto de apoio) e se ele existe. O principal relê o
 * arquivo a cada pedido (ao abrir os diálogos de perfil).
 */
/** Quantos perfis e quantos owners por perfil `perfis.listar` leva (o principal corta na ordem do arquivo). */
export const MAXIMO_DE_PERFIS_NA_LISTA = 256;
export const MAXIMO_DE_OWNERS_POR_PERFIL = 200;

export const perfisListar = definirCanal(
  'perfis.listar',
  SemEntrada,
  z.strictObject({
    caminho: z.string().max(CAMINHO_MAXIMO),
    existe: z.boolean(),
    perfis: z.array(z.strictObject({ nome: z.string().min(1).max(200), owners: z.array(z.string().max(200)).max(MAXIMO_DE_OWNERS_POR_PERFIL) })).max(MAXIMO_DE_PERFIS_NA_LISTA),
  }),
  {
    casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido'],
    naoSeAplica: { 'projeto-inexistente': SEM_PROJETO, 'fora-do-projeto': 'não recebe caminho', 'recurso-inexistente': SEM_RECURSO },
  },
);

export const projetosRenomear = definirCanal('projetos.renomear', z.strictObject({ projetoId: identificador, nome: z.string().max(400) }), z.null(), {
  casos: [...CASOS_SOBRE_O_PROJETO],
  naoSeAplica: SOBRE_O_PROJETO,
});

export const projetosMudarCor = definirCanal('projetos.mudarCor', z.strictObject({ projetoId: identificador, cor: z.enum(CORES_DE_PROJETO) }), z.null(), {
  casos: [...CASOS_SOBRE_O_PROJETO],
  naoSeAplica: SOBRE_O_PROJETO,
});

/** Visão, árvore por visão, divisória e largura da árvore, gravadas sem eco: não gera `projetos.mudou` (D-108). */
export const projetosGuardarInterface = definirCanal(
  'projetos.guardarInterface',
  z.strictObject({
    projetoId: identificador,
    visao: EsquemaVisaoDaInterface.optional(),
    arvore: z.strictObject({ editor: z.boolean().optional(), terminal: z.boolean().optional(), dividir: z.boolean().optional() }).optional(),
    divisoria: z.number().min(DIVISORIA_MINIMA).max(DIVISORIA_MAXIMA).nullable().optional(),
    larguraDaArvore: z.number().int().min(LARGURA_MINIMA_DA_ARVORE).max(LARGURA_MAXIMA_DA_ARVORE).nullable().optional(),
    painelAberto: z.boolean().optional(),
    larguraDoPainel: z.number().int().min(LARGURA_MINIMA_DO_PAINEL).max(LARGURA_MAXIMA_DO_PAINEL).nullable().optional(),
    tema: z.enum(TEMAS_DO_PROJETO).optional(),
  }),
  z.null(),
  { casos: [...CASOS_SOBRE_O_PROJETO], naoSeAplica: SOBRE_O_PROJETO },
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
  pastasAbrir,
  pastasProcurar,
  pastasCancelarProcura,
  projetosAdicionarA,
  projetosAtivar,
  projetosFechar,
  projetosRemoverDaLista,
  projetosTentarDeNovo,
  projetosLocalizarPasta,
  projetosMostrarNoExplorer,
  projetosRenomear,
  projetosMudarCor,
  projetosMoverPara,
  workspacesAtivar,
  workspacesConfigurar,
  workspacesCriar,
  workspacesDefinirPerfil,
  workspacesFechar,
  perfisListar,
  projetosGuardarInterface,
  projetosConfiar,
  projetosRevogarConfianca,
  projetosManterRestrito,
  avisosListar,
  avisosDispensar,
] as const;

/** A visão dos projetos mudou (abrir, ativar, fechar, verificação). `guardarInterface` não a emite (D-108). */
export const projetosMudou = definirEvento('projetos.mudou', EsquemaVisaoDosProjetos);
/** Um aviso novo entrou na lista do principal. */
export const avisosNovo = definirEvento('avisos.novo', EsquemaAviso);

/** F-17 (R-17.8): quantas pastas a procura daquela escolha já olhou ("Procurando repositórios… <n> pastas"). */
export const pastasProgresso = definirEvento('pastas.progresso', z.strictObject({ escolhaId: identificador, pastas: contagem }));

export const EVENTOS_DE_PROJETOS = [projetosMudou, avisosNovo, pastasProgresso] as const;
