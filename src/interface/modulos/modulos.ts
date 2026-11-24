// Protótipo de interface (D-251): os módulos da barra lateral, só com dados de exemplo e só em `npm run dev`.
// Nenhuma integração, credencial ou chamada de rede.

export type IdDoModulo = 'kaiser' | 'arquivos' | 'agentes' | 'automacoes' | 'revisao' | 'gcp' | 'aws' | 'integracoes';

export interface Modulo {
  id: IdDoModulo;
  rotulo: string;
  /** Linha extra da dica. */
  detalhe: string;
  /** Número no selo (0: sem selo). */
  selo: number;
  /** Ponto de atividade (algo rodando), sem número. */
  ativo?: boolean;
}

export const MODULOS: readonly Modulo[] = [
  { id: 'kaiser', rotulo: 'Kaiser', detalhe: 'O agente master do Mimic: sugestões e perguntas', selo: 4 },
  { id: 'arquivos', rotulo: 'Arquivos', detalhe: 'Árvore do projeto', selo: 0 },
  { id: 'agentes', rotulo: 'Agentes', detalhe: 'Sessões do Kaiser, Claude Code e Codex', selo: 0, ativo: true },
  { id: 'automacoes', rotulo: 'Automações', detalhe: 'Gatilhos, agendas e execuções', selo: 0 },
  { id: 'revisao', rotulo: 'Code review', detalhe: 'Tela cheia de revisão de PRs', selo: 2 },
  { id: 'gcp', rotulo: 'Google Cloud', detalhe: 'Consultas no banco e links efêmeros', selo: 0 },
  { id: 'aws', rotulo: 'AWS', detalhe: 'CloudWatch: logs e alarmes', selo: 1 },
  { id: 'integracoes', rotulo: 'Integrações', detalhe: 'Serviços nativos, servidores MCP e Kaiser', selo: 0 },
];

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
