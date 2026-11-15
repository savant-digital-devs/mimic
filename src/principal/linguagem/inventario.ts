// Inventário dos servidores de linguagem do Mimic (R-15.4, D-085): a lista fechada do que pode ser iniciado, com o comando
// de cada um. Nada aqui vem da interface nem de arquivo da pasta do projeto: um servidor só existe se está nesta lista, e a
// linha de comando é montada só com caminhos dos arquivos que acompanham o Mimic (já com o hash conferido).
//
// Para registrar um servidor novo, veja `docs/produto/planos/12-inteligencia-contrato.md`.
import type { ArquivosDaLinguagem } from '../arquivos/servidores-de-linguagem';

const MIB = 1_048_576;

export interface ContextoDoComando {
  arquivos: ArquivosDaLinguagem;
  /** Pasta real do projeto, para servidor de escopo `projeto`; `null` no compartilhado. */
  raizDoProjeto: string | null;
}

export interface DefinicaoDeServidor {
  /** Identificador fixo: é o que a interface manda em `linguagem.reiniciar`. */
  id: string;
  /** Nome mostrado na lista de servidores do arquivo (R-15.6). */
  nome: string;
  /** A origem dos problemas que o servidor publica sem dizer de onde vêm (R-15.16). */
  origem: string;
  /** Os ids de linguagem do protocolo que este servidor atende. */
  linguagens: readonly string[];
  /** `compartilhado`: um processo para todos os projetos (não depende de projeto). `projeto`: um por projeto aberto. */
  escopo: 'compartilhado' | 'projeto';
  /** Só inicia em pasta confiável (R-15.8). Nenhum servidor desta fatia exige: a confiança chega na fatia 16. */
  exigeConfianca: boolean;
  /** Caracteres que abrem a lista de sugestões (o cliente os recebe antes de o servidor iniciar). */
  gatilhosDeSugestao: readonly string[];
  /** Teto de memória da árvore de processos (R-15.5): o pico medido vezes 1,5 (D-094, item 9). */
  tetoDeMemoriaBytes: number;
  /**
   * Maior documento, em unidades UTF-16, que o servidor recebe em cada linguagem, quando é menor que o limite geral de
   * R-15.11 (D-218): acima dele o documento não é aberto neste servidor, para um arquivo grande não derrubar o processo que
   * atende todos os projetos. Sem a linguagem aqui, vale só o limite geral.
   */
  limitePorLinguagem?: Readonly<Record<string, number>>;
  /** A linha de comando. Sempre caminho absoluto de arquivo do Mimic; nunca nada da pasta do projeto em modo restrito. */
  comando(contexto: ContextoDoComando): { executavel: string; args: string[]; ambiente?: Record<string, string> };
  /** `initializationOptions` do protocolo. */
  opcoesDeInicio?: unknown;
  /**
   * Resposta a `workspace/configuration` (R-15.8): lista fechada do Mimic, por seção. O Mimic nunca lê configuração de
   * servidor de arquivo da pasta (`.vscode` e semelhantes). Seção que não está na lista responde `null`.
   */
  configuracao(secao: string | undefined): unknown;
}

/**
 * CSS, SCSS, LESS, HTML e JSON: o servidor próprio do Mimic sobre as bibliotecas de linguagem do VS Code
 * (`src/servidores/web`), num processo compartilhado entre os projetos. Roda sob o modelo de permissões do Node: sem
 * escrita em disco, sem processo filho, e lendo só a pasta dos próprios servidores.
 *
 * Números da prova sem janela (D-218): parado com um arquivo de cada linguagem, 45 MiB; pico de 299 MiB com um CSS de 1 MiB
 * (30 pedidos de sugestão e informação), 273 MiB com um JSON de 4,9 MiB e 127 MiB com um HTML de 1 MiB. Teto: 299 × 1,5.
 * CSS acima de 1 MiB não vai ao servidor: com 3 MiB o processo passava do limite do V8 e caía em laço até "erro".
 */
const WEB: DefinicaoDeServidor = {
  id: 'web',
  nome: 'CSS, HTML e JSON',
  origem: 'web',
  linguagens: ['css', 'scss', 'less', 'html', 'json', 'jsonc'],
  escopo: 'compartilhado',
  exigeConfianca: false,
  gatilhosDeSugestao: ['.', ':', '<', '"', "'", '=', '/', '-', '@', '#', ' '],
  tetoDeMemoriaBytes: 448 * MIB,
  limitePorLinguagem: { css: MIB, scss: MIB, less: MIB },
  comando: ({ arquivos }) => ({
    executavel: arquivos.node,
    // O teto do V8 faz o coletor trabalhar antes de o processo crescer: sem ele, um arquivo grande levava a árvore a 700 MiB.
    args: ['--max-old-space-size=256', '--permission', `--allow-fs-read=${arquivos.pasta}\\*`, arquivos.servidores.web ?? '', '--stdio'],
  }),
  configuracao: () => null,
};

export const SERVIDORES: readonly DefinicaoDeServidor[] = [WEB];
