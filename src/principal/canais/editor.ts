// Canais do editor (fatias 06 e 07; F-03, F-08, F-09) sobre o serviço do editor, o vigia dos arquivos abertos e o armazém de
// configurações. A interface só manda ids, relativo e o texto (D-050): a raiz vem de `servico.raizDe`, só de projeto aberto e
// disponível, e todo relativo passa por `validarRelativo` antes de qualquer pergunta ao disco. Nenhuma resposta leva caminho
// absoluto, e nada do conteúdo vai ao log. Estes canais não publicam aviso: quem mostra "Não foi possível abrir <arquivo>:
// <motivo>" e as faixas da aba é a interface, com o código que volta aqui (`motivoDe`).
import { configuracoesGuardar, configuracoesLer, editorAbrir, editorFechar, editorMudouNoDisco, editorRecarregar, editorSalvar } from '../../compartilhado/canais-editor';
import { tamanhoDeFonteValido, type ConfiguracoesDoMimic, type IconesEscolhidos, type MudancaNoDisco } from '../../compartilhado/editor/contrato';
import { falha, ok } from '../../compartilhado/erros';
import type { TipoDeIcone } from '../../compartilhado/icones/tipos-de-arquivo';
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
  /** Quem avisa que um arquivo aberto mudou no disco por fora (R-03.8, R-03.9). */
  vigia: { aoMudar(ouvinte: (m: MudancaNoDisco) => void): () => void };
  /** As configurações lidas na partida e a gravação delas (o armazém funde as alterações e avisa a falha, F-01). */
  configuracoes: {
    inicial: Pick<Configuracoes, 'tamanhoFonte' | 'salvamentoAutomatico' | 'continuar' | 'icones'>;
    alterar(fn: (atual: Configuracoes) => Configuracoes): void;
    /** "Continuar de onde parei" mudou (R-19.8): desligar esvazia `terminais.json`, ligar grava na hora. */
    aoMudarContinuar?(ligado: boolean): void;
  };
  prazoDeAberturaMs?: number;
}

const semProjeto = <T>() => falha<T>('NAO_ENCONTRADO', 'Projeto ou pasta não encontrado.');

/** R-09.4: grava-se só o que difere do padrão (Symbols). */
function soOsDiferentes(icones: IconesEscolhidos): IconesEscolhidos {
  const diferentes: IconesEscolhidos = {};
  for (const [tipo, familia] of Object.entries(icones)) if (familia === 'material') diferentes[tipo as TipoDeIcone] = 'material';
  return diferentes;
}

export function instalarIpcDoEditor(registro: Registro, deps: DependenciasDosCanaisDoEditor): void {
  const { servico, editor, configuracoes } = deps;
  const prazoMs = deps.prazoDeAberturaMs ?? PRAZO_DE_ABERTURA_MS;

  const mudouNoDisco = registro.emissor(editorMudouNoDisco);
  deps.vigia.aoMudar((m) => mudouNoDisco.paraTodos(m));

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

  registro.registrarCanal(editorRecarregar, async ({ projetoId, pastaId, relativo }) => {
    const valido = validarRelativo(relativo);
    if (!valido.ok) return valido;
    const raiz = servico.raizDe(projetoId, pastaId);
    if (raiz === null) return semProjeto();
    return comPrazo((sinal) => editor.recarregar({ projetoId, raiz, relativo: valido.valor }, sinal), prazoMs);
  });

  registro.registrarCanal(editorSalvar, async ({ projetoId, pastaId, relativo, texto, base, modo, atributos }) => {
    const valido = validarRelativo(relativo);
    if (!valido.ok) return valido;
    const raiz = servico.raizDe(projetoId, pastaId);
    if (raiz === null) return semProjeto();
    // Sem prazo: uma escrita abandonada no meio poderia terminar depois, sem a aba saber (ver `arquivos/prazo.ts`).
    return editor.salvar({ projetoId, raiz, relativo: valido.valor }, texto, base, { modo, atributos });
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
  let atual: ConfiguracoesDoMimic = {
    tamanhoDaFonte: tamanhoDeFonteValido(configuracoes.inicial.tamanhoFonte),
    salvamentoAutomatico: configuracoes.inicial.salvamentoAutomatico,
    continuar: configuracoes.inicial.continuar,
    icones: soOsDiferentes(configuracoes.inicial.icones),
  };

  registro.registrarCanal(configuracoesLer, () => ok(atual));

  registro.registrarCanal(configuracoesGuardar, ({ tamanhoDaFonte, salvamentoAutomatico, continuar, icones }) => {
    const novo: ConfiguracoesDoMimic = {
      tamanhoDaFonte: tamanhoDaFonte ?? atual.tamanhoDaFonte,
      salvamentoAutomatico: salvamentoAutomatico ?? atual.salvamentoAutomatico,
      continuar: continuar ?? atual.continuar,
      icones: icones === undefined ? atual.icones : soOsDiferentes(icones),
    };
    if (novo.tamanhoDaFonte !== atual.tamanhoDaFonte || novo.salvamentoAutomatico !== atual.salvamentoAutomatico || novo.continuar !== atual.continuar || icones !== undefined) {
      const mudouContinuar = novo.continuar !== atual.continuar;
      atual = novo;
      configuracoes.alterar((gravado) => ({ ...gravado, tamanhoFonte: novo.tamanhoDaFonte, salvamentoAutomatico: novo.salvamentoAutomatico, continuar: novo.continuar, icones: novo.icones }));
      if (mudouContinuar) configuracoes.aoMudarContinuar?.(novo.continuar);
    }
    return ok(atual);
  });
}
