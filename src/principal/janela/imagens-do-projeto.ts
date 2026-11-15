// O que o esquema `mimic-projeto://` responde (R-11.5, D-051): só imagem do preview de Markdown, de projeto aberto e
// disponível, de dentro da pasta dele, de tipo fechado e até 5 MiB. Sem Electron aqui (o registro do esquema fica em
// `protocolo-app.ts`), para a regra ser testada com dependências de mentira. Toda recusa é o mesmo 404 sem corpo: quem pede
// não fica sabendo se o arquivo existe, se é grande demais ou se está fora do projeto. Nada do endereço nem do conteúdo vai ao log.
import { caminhoEscondido } from '../../compartilhado/arvore/escondidos';
import { falha, type Resultado } from '../../compartilhado/erros';
import { lerEnderecoDaImagem, LIMITE_DA_IMAGEM_BYTES, tipoDaImagem } from '../../compartilhado/imagens-do-projeto';
import { validarRelativo } from '../arquivos/confinar';
import { lerImagemNoProjeto } from '../arquivos/imagem-do-projeto';
import { comPrazo, PRAZO_PADRAO_MS } from '../arquivos/prazo';
import type { ServicoDeProjetos } from '../projetos/servico';

export interface DependenciasDasImagens {
  /** A raiz real do projeto aberto e disponível, ou `null` (o mesmo `raizDe` dos canais). */
  servico: Pick<ServicoDeProjetos, 'raizDe'>;
  /** A leitura confinada e com teto (padrão: `lerImagemNoProjeto`). Os testes trocam a borda. */
  ler?: (raizReal: string, relativo: string, limiteBytes: number) => Promise<Resultado<Uint8Array>>;
  prazoMs?: number;
}

export type RespostaDeImagem = { status: 200; tipo: string; bytes: Uint8Array } | { status: 404 | 405 };

/**
 * A política de conteúdo da própria resposta, para o caso de ela ser aberta como documento (a navegação até aqui já é
 * barrada): nada de script, de rede nem de quadro, e em caixa de areia. Estilo em linha e imagem e fonte embutidas ficam,
 * porque um SVG comum os usa e, como imagem, não executa nem busca nada.
 */
export const POLITICA_DA_IMAGEM = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; sandbox";

/** Os cabeçalhos de toda resposta do esquema: o tipo vem da extensão (nunca do conteúdo) e não é adivinhado pelo navegador. */
export function cabecalhosDaImagem(tipo: string): Record<string, string> {
  return {
    'content-type': tipo,
    'x-content-type-options': 'nosniff',
    'content-security-policy': POLITICA_DA_IMAGEM,
    // O arquivo pode mudar no disco a qualquer momento: nada fica guardado.
    'cache-control': 'no-store',
  };
}

export function criarRespostaDeImagens(deps: DependenciasDasImagens): (metodo: string, endereco: string) => Promise<RespostaDeImagem> {
  const ler = deps.ler ?? lerImagemNoProjeto;
  const prazoMs = deps.prazoMs ?? PRAZO_PADRAO_MS;
  return async (metodo, endereco) => {
    if (metodo !== 'GET') return { status: 405 };
    const pedida = lerEnderecoDaImagem(endereco);
    if (pedida === null) return { status: 404 };
    // O tipo é decidido pela extensão antes de qualquer pergunta ao disco: o que não é imagem aceita nem é procurado.
    const tipo = tipoDaImagem(pedida.relativo);
    if (tipo === null) return { status: 404 };
    const valido = validarRelativo(pedida.relativo);
    // O que a árvore esconde (`.git`, o temporário de gravação) também não é servido.
    if (!valido.ok || valido.valor === '' || caminhoEscondido(valido.valor)) return { status: 404 };
    const raiz = deps.servico.raizDe(pedida.projetoId, pedida.pastaId);
    if (raiz === null) return { status: 404 };
    const lida = await comPrazo(() => ler(raiz, valido.valor, LIMITE_DA_IMAGEM_BYTES), prazoMs).catch((): Resultado<Uint8Array> => falha('INESPERADO'));
    return lida.ok ? { status: 200, tipo, bytes: lida.valor } : { status: 404 };
  };
}
