// Os módulos da barra lateral (D-251, D-279). Kaiser, Agentes e personas, Skills e Consumo são reais; os marcados com
// `previa` ainda são protótipo com dados de exemplo e aparecem no executável com o selo "Prévia · dados de exemplo".

export type IdDoModulo = 'arquivos' | 'kaiser' | 'agentes' | 'automacoes' | 'revisao' | 'skills' | 'banco' | 'aws' | 'integracoes' | 'consumo';

/** O que o módulo precisa ter configurado para aparecer na barra (pedido de 2026-11-24: banco e AWS só se configurados). */
export type Configuracao = 'banco' | 'aws';

export interface Modulo {
  id: IdDoModulo;
  rotulo: string;
  /** Linha extra da dica. */
  detalhe: string;
  /** Número no selo (0: sem selo). */
  selo: number;
  /** Ponto de atividade (algo rodando), sem número. */
  ativo?: boolean;
  /** Só aparece na barra depois de configurado (em Integrações). */
  requer?: Configuracao;
  /** Não tem ícone na barra: abre por outro lugar (o consumo, pelo seletor de contas). */
  oculto?: boolean;
  /** Protótipo com dados de exemplo (D-279): nada é lido nem enviado de verdade. */
  previa?: boolean;
}

/** Ordem pedida em 2026-11-24: arquivos, Kaiser, agentes, automações; depois o resto. */
export const MODULOS: readonly Modulo[] = [
  { id: 'arquivos', rotulo: 'Arquivos', detalhe: 'Árvore do projeto', selo: 0 },
  { id: 'kaiser', rotulo: 'Kaiser', detalhe: 'O agente master: sessões, sugestões e perguntas', selo: 4 },
  { id: 'agentes', rotulo: 'Agentes e personas', detalhe: 'O time do Kaiser: o que cada um faz e o que sabe', selo: 0, ativo: true },
  { id: 'automacoes', rotulo: 'Automações', detalhe: 'Gatilhos, agendas e execuções (ex.: code review às 8h)', selo: 0, previa: true },
  { id: 'revisao', rotulo: 'Code review', detalhe: 'PRs para revisar, respostas e achados', selo: 2, previa: true },
  { id: 'skills', rotulo: 'Skills', detalhe: 'Receitas que o Kaiser e as personas usam', selo: 0 },
  { id: 'banco', rotulo: 'Banco de dados', detalhe: 'Conexões e consultas direto da IDE', selo: 0, requer: 'banco', previa: true },
  { id: 'aws', rotulo: 'AWS CloudWatch', detalhe: 'Logs, Logs Insights e alarmes', selo: 1, requer: 'aws', previa: true },
  { id: 'integracoes', rotulo: 'Integrações', detalhe: 'Serviços nativos, servidores MCP e Kaiser', selo: 0, previa: true },
  { id: 'consumo', rotulo: 'Consumo', detalhe: 'Uso das contas de IA', selo: 0, oculto: true },
];

/** Módulos que ocupam a tela inteira (a barra lateral de arquivos sai da frente). */
export const MODULOS_EM_TELA_CHEIA: ReadonlySet<IdDoModulo> = new Set(['revisao', 'agentes', 'automacoes', 'skills', 'banco', 'aws', 'consumo']);

/** O que já foi configurado (protótipo: "Conectar" em Integrações liga; lembrado nesta máquina). */
function criarConfiguracoes() {
  const CHAVE = 'mimic.modulos.configurados';
  let atual: ReadonlySet<Configuracao> = new Set();
  try {
    const lido = JSON.parse(globalThis.localStorage?.getItem(CHAVE) ?? '[]') as unknown;
    if (Array.isArray(lido)) atual = new Set(lido.filter((x): x is Configuracao => x === 'banco' || x === 'aws'));
  } catch {
    // Sem armazenamento local: começa sem nada configurado.
  }
  const ouvintes = new Set<() => void>();
  const gravar = () => {
    try {
      globalThis.localStorage?.setItem(CHAVE, JSON.stringify([...atual]));
    } catch {
      // Vale até fechar o Mimic.
    }
    ouvintes.forEach((o) => o());
  };
  return {
    obter: (): ReadonlySet<Configuracao> => atual,
    assinar: (ouvinte: () => void) => {
      ouvintes.add(ouvinte);
      return () => {
        ouvintes.delete(ouvinte);
      };
    },
    alternar: (qual: Configuracao) => {
      const novo = new Set(atual);
      if (novo.has(qual)) novo.delete(qual);
      else novo.add(qual);
      atual = novo;
      gravar();
    },
  };
}

export const configurados = criarConfiguracoes();

/** As integrações que, conectadas, ligam um módulo. */
export const CONFIGURACAO_DA_INTEGRACAO: Readonly<Record<string, Configuracao>> = {
  postgres: 'banco',
  mysql: 'banco',
  mongodb: 'banco',
  'cloud-sql': 'banco',
  cloudwatch: 'aws',
  aws: 'aws',
};

/** O módulo aberto na barra lateral, para a janela inteira (armazém mínimo para useSyncExternalStore). */
function criarModuloAtivo() {
  let atual: IdDoModulo = 'arquivos';
  const ouvintes = new Set<() => void>();
  return {
    obter: (): IdDoModulo => atual,
    assinar: (ouvinte: () => void) => {
      ouvintes.add(ouvinte);
      return () => ouvintes.delete(ouvinte);
    },
    definir: (novo: IdDoModulo) => {
      if (novo === atual) return;
      atual = novo;
      ouvintes.forEach((o) => o());
    },
  };
}

export const moduloAtivo = criarModuloAtivo();
