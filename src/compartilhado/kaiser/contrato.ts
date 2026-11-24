// D-264: a conversa com o Kaiser no painel à direita. O principal roda o `claude` da pessoa (Claude Code) sem terminal, em
// modo não interativo com saída em linhas JSON, e manda à interface só os eventos abaixo: pedaços de texto da resposta,
// as ferramentas que o Kaiser usou (nome e um resumo curto) e o fim. A interface nunca manda caminho nem argumento: só o id
// do projeto, o id da conversa e o texto da pergunta.

/** Como o Kaiser se comporta em toda pergunta feita pelo Mimic (pedido do dono: submisso e muito eficiente). */
export const INSTRUCAO_DO_KAISER = [
  'Você é o Kaiser, o agente principal do Mimic, a IDE do usuário.',
  'Faça exatamente o que o usuário pede, sem discutir o pedido nem ampliar o escopo.',
  'Seja eficiente: vá direto ao ponto, respostas curtas, em português do Brasil, citando arquivo:linha.',
  'Se houver risco real (apagar dado, quebrar produção), avise em uma linha e siga a decisão do usuário.',
  'Antes de editar arquivos, mostre em poucas linhas o que vai mudar.',
  'Responda em Markdown simples: parágrafos, listas, `código` e blocos de código.',
].join(' ');

export const LIMITE_DA_PERGUNTA = 8_000;
export const LIMITE_DO_ID_DA_CONVERSA = 64;
export const LIMITE_DO_PEDACO = 16_000;
export const LIMITE_DO_RESUMO = 200;
export const LIMITE_DO_NOME_DA_FERRAMENTA = 64;

export const MOTIVOS_DO_ERRO_DO_KAISER = ['claude-nao-encontrado', 'falhou', 'interrompido'] as const;
export type MotivoDoErroDoKaiser = (typeof MOTIVOS_DO_ERRO_DO_KAISER)[number];

export type EventoDoKaiser =
  | { conversaId: string; tipo: 'inicio' }
  | { conversaId: string; tipo: 'texto'; texto: string }
  | { conversaId: string; tipo: 'ferramenta'; nome: string; resumo: string }
  | { conversaId: string; tipo: 'fim'; duracaoMs: number }
  | { conversaId: string; tipo: 'erro'; motivo: MotivoDoErroDoKaiser; detalhe: string };

/** O id de conversa que a interface cria: letras, dígitos e hífen. */
export const FORMATO_DO_ID_DA_CONVERSA = /^[A-Za-z0-9-]+$/;
