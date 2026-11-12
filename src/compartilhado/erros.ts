// Erros que atravessam a fronteira entre o principal e a interface: um código fixo e uma mensagem que nunca leva o
// valor recebido, caminho absoluto nem o texto de exceção. O detalhe vai para o log (<dados>\logs\mimic.log).

export const CODIGOS_DE_ERRO = [
  'ACESSO_NEGADO',
  'NAO_ENCONTRADO',
  'EM_USO',
  'DISCO_CHEIO',
  'CAMINHO_LONGO',
  'UNIDADE_INDISPONIVEL',
  'FORA_DO_PROJETO',
  'TEMPO_ESGOTADO',
  'CONFLITO_DISCO',
  'ENTRADA_INVALIDA',
  'INESPERADO',
] as const;

export type CodigoErro = (typeof CODIGOS_DE_ERRO)[number];

export type Resultado<T> = { ok: true; valor: T } | { ok: false; erro: { codigo: CodigoErro; mensagem: string } };

export function ok<T>(valor: T): Resultado<T> {
  return { ok: true, valor };
}

export function falha<T = never>(codigo: CodigoErro, mensagem: string = mensagemPadrao(codigo)): Resultado<T> {
  return { ok: false, erro: { codigo, mensagem } };
}

/** Códigos que podem virar o `<motivo>` de um aviso. CONFLITO_DISCO é estado de aba e não entra. */
export type CodigoComMotivo = Exclude<CodigoErro, 'CONFLITO_DISCO'>;

const INESPERADO = 'erro inesperado (detalhe no log)';

// Lista de motivos da spec (docs/produto/spec.md). ENTRADA_INVALIDA aparece como erro inesperado.
const MOTIVOS: Record<CodigoComMotivo, string> = {
  ACESSO_NEGADO: 'acesso negado',
  NAO_ENCONTRADO: 'arquivo não encontrado',
  EM_USO: 'arquivo em uso por outro programa',
  DISCO_CHEIO: 'disco cheio',
  CAMINHO_LONGO: 'caminho longo demais',
  UNIDADE_INDISPONIVEL: 'unidade indisponível',
  FORA_DO_PROJETO: 'fora das pastas do projeto',
  TEMPO_ESGOTADO: 'tempo esgotado',
  ENTRADA_INVALIDA: INESPERADO,
  INESPERADO,
};

/** O texto do `<motivo>` da spec para o código. */
export function motivoDe(codigo: CodigoComMotivo): string {
  if ((codigo as CodigoErro) === 'CONFLITO_DISCO') throw new Error('CONFLITO_DISCO é estado de aba e nunca vira <motivo>.');
  return MOTIVOS[codigo];
}

const MENSAGENS: Record<CodigoErro, string> = {
  ACESSO_NEGADO: 'Acesso negado.',
  NAO_ENCONTRADO: 'Não encontrado.',
  EM_USO: 'Arquivo em uso por outro programa.',
  DISCO_CHEIO: 'Disco cheio.',
  CAMINHO_LONGO: 'Caminho longo demais.',
  UNIDADE_INDISPONIVEL: 'Unidade indisponível.',
  FORA_DO_PROJETO: 'O caminho está fora das pastas do projeto.',
  TEMPO_ESGOTADO: 'Tempo esgotado.',
  CONFLITO_DISCO: 'O arquivo mudou no disco.',
  ENTRADA_INVALIDA: 'Entrada inválida.',
  INESPERADO: 'Erro inesperado (detalhe no log).',
};

/** Mensagem fixa do código: não carrega valor recebido, caminho nem texto de exceção. */
export function mensagemPadrao(codigo: CodigoErro): string {
  return MENSAGENS[codigo];
}
