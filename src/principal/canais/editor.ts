// Canais do editor (fatia 06; F-03) sobre o serviço do editor e o armazém de configurações. A interface só manda ids, relativo
// e o texto (D-050): a raiz vem de `servico.raizDe`, só de projeto aberto e disponível, e todo relativo passa por
// `validarRelativo` antes de qualquer pergunta ao disco. Nenhuma resposta leva caminho absoluto, e nada do conteúdo vai ao log.
// Estes canais não publicam aviso: quem mostra "Não foi possível abrir <arquivo>: <motivo>" e a faixa de falha ao salvar é a
// interface, com o código que volta aqui (`motivoDe`).
import { configuracoesGuardar, configuracoesLer, editorAbrir, editorFechar, editorSalvar } from '../../compartilhado/canais-editor';
import { tamanhoDeFonteValido, type ConfiguracoesDoMimic } from '../../compartilhado/editor/contrato';
import { falha, ok } from '../../compartilhado/erros';
import { validarRelativo } from '../arquivos/confinar';
import { comPrazo } from '../arquivos/prazo';
import type { Configuracoes } from '../dados/esquemas';
import type { ServicoDoEditor } from '../editor/servico-do-editor';
import type { ServicoDeProjetos } from '../projetos/servico';
import type { Registro } from './registrar';

/**
 * Prazo de abrir um arquivo. Maior que os 2 s das pastas (D-105) porque lê até 50 MiB; estourou, a interface recebe "tempo
 * esgotado" e a leitura para no próximo pedaço.
 */
export const PRAZO_DE_ABERTURA_MS = 10_000;

export interface DependenciasDosCanaisDoEditor {
  servico: Pick<ServicoDeProjetos, 'raizDe' | 'visao' | 'aoMudar'>;
  editor: ServicoDoEditor;
  /** As configurações lidas na partida e a gravação delas (o armazém funde as alterações e avisa a falha, F-01). */
  configuracoes: {
    inicial: Pick<Configuracoes, 'tamanhoFonte'>;
    alterar(fn: (atual: Configuracoes) => Configuracoes): void;
  };
  prazoDeAberturaMs?: number;
}

const semProjeto = <T>() => falha<T>('NAO_ENCONTRADO', 'Projeto ou pasta não encontrado.');

export function instalarIpcDoEditor(registro: Registro, deps: DependenciasDosCanaisDoEditor): void {
  const { servico, editor, configuracoes } = deps;
  const prazoMs = deps.prazoDeAberturaMs ?? PRAZO_DE_ABERTURA_MS;

  // Projeto que saiu da barra perde as abas: o principal deixa de acompanhar os arquivos dele.
  let conhecidos = new Set<string>();
  servico.aoMudar((visao) => {
    const atuais = new Set(visao.projetos.map((p) => p.id));
    for (const projetoId of conhecidos) if (!atuais.has(projetoId)) editor.esquecerProjeto(projetoId);
    conhecidos = atuais;
  });

  registro.registrarCanal(editorAbrir, async ({ projetoId, pastaId, relativo }) => {
    // O texto do relativo é validado antes de tudo: nada inválido chega a perguntar a raiz nem ao disco (como na árvore).
    const valido = validarRelativo(relativo);
    if (!valido.ok) return valido;
    const raiz = servico.raizDe(projetoId, pastaId);
    if (raiz === null) return semProjeto();
    return comPrazo((sinal) => editor.abrir({ projetoId, raiz, relativo: valido.valor }, sinal), prazoMs);
  });

  registro.registrarCanal(editorSalvar, async ({ projetoId, pastaId, relativo, texto, base }) => {
    const valido = validarRelativo(relativo);
    if (!valido.ok) return valido;
    const raiz = servico.raizDe(projetoId, pastaId);
    if (raiz === null) return semProjeto();
    // Sem prazo: uma escrita abandonada no meio poderia terminar depois, sem a aba saber (ver `arquivos/prazo.ts`).
    return editor.salvar({ projetoId, raiz, relativo: valido.valor }, texto, base);
  });

  registro.registrarCanal(editorFechar, ({ projetoId, pastaId, relativo }) => {
    const valido = validarRelativo(relativo);
    if (!valido.ok) return valido;
    // Vale para projeto indisponível também (a aba fecha mesmo sem a pasta): basta estar na barra, com a mesma pasta.
    if (!servico.visao().projetos.some((p) => p.id === projetoId && p.pastaId === pastaId)) return semProjeto();
    editor.fechar(projetoId, valido.valor);
    return ok(null);
  });

  // O arquivo de configurações aceita o que versões antigas gravaram; a interface só recebe o que está na faixa de R-03.4.
  let atual: ConfiguracoesDoMimic = { tamanhoDaFonte: tamanhoDeFonteValido(configuracoes.inicial.tamanhoFonte) };

  registro.registrarCanal(configuracoesLer, () => ok(atual));

  registro.registrarCanal(configuracoesGuardar, ({ tamanhoDaFonte }) => {
    if (tamanhoDaFonte !== undefined && tamanhoDaFonte !== atual.tamanhoDaFonte) {
      atual = { ...atual, tamanhoDaFonte };
      configuracoes.alterar((gravado) => ({ ...gravado, tamanhoFonte: tamanhoDaFonte }));
    }
    return ok(atual);
  });
}
