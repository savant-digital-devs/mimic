// Cópias de recuperação na interface (F-13, R-13.1): a cada 5 segundos, o texto de cada aba suja que mudou desde a última
// cópia vai para a pasta de dados do Mimic (pelo principal, que é quem toca o disco). A cópia é apagada quando a aba é salva,
// fechada ou descartada. Só entra texto de aba de arquivo, com o projeto, o relativo e a base do disco: nada de terminal, de
// campo de busca nem de configurações.
//
// Não trava a digitação: nada acontece a cada tecla; o texto só vira `string` no relógio, e só o das abas sujas que mudaram
// (a comparação é pela identidade do documento do CodeMirror, que é imutável). Uma rodada por vez: se o disco está lento, a
// próxima espera. Sem React e sem `window`: o armazém, a porta e o relógio são injetados.
import type { Text } from '@codemirror/state';
import { INTERVALO_DA_COPIA_DE_RECUPERACAO_MS, LIMITE_DO_TEXTO_A_SALVAR, type CopiaDeRecuperacao } from '../../compartilhado/editor/contrato';
import type { CodigoErro, Resultado } from '../../compartilhado/erros';
import type { EstadoDoEditor } from './estado-do-editor';
import type { RelogioDaInterface } from './salvamento-automatico';

/** A porta por onde as cópias vão ao principal: a mesma forma dos canais `recuperacao.guardar` e `recuperacao.descartar`. */
export interface PortaDasCopias {
  guardar(copia: CopiaDeRecuperacao): Promise<Resultado<null>>;
  descartar(e: { projetoId: string; chave: string }): Promise<Resultado<null>>;
}

export interface CopiasNaInterface {
  /** Guarda já a cópia de toda aba suja que mudou (R-13.3: a sessão do Windows está terminando). Resolve no fim da rodada. */
  guardarAgora(): Promise<void>;
  /** Para o relógio e não guarda mais nada (o fechamento normal foi confirmado). */
  encerrar(): void;
}

export interface DependenciasDasCopias {
  armazem: Pick<EstadoDoEditor, 'obter' | 'aba' | 'estadoDe' | 'baseDe' | 'assinar'>;
  porta: PortaDasCopias;
  relogio?: RelogioDaInterface;
  intervaloMs?: number;
  /** A cópia não pôde ser guardada: o código do motivo, uma vez por sequência de falhas (some depois de uma cópia boa). */
  aoFalhar?(codigo: CodigoErro): void;
}

const RELOGIO_REAL: RelogioDaInterface = {
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (alca) => clearTimeout(alca as ReturnType<typeof setTimeout>),
};

export function criarCopiasNaInterface(deps: DependenciasDasCopias): CopiasNaInterface {
  const { armazem, porta } = deps;
  const relogio = deps.relogio ?? RELOGIO_REAL;
  const intervaloMs = deps.intervaloMs ?? INTERVALO_DA_COPIA_DE_RECUPERACAO_MS;
  /** O que já foi guardado de cada aba: o documento copiado e a identidade do arquivo (para apagar depois de a aba sumir). */
  const guardadas = new Map<string, { doc: Text; projetoId: string; chave: string }>();
  let rodada: Promise<void> | null = null;
  let alca: unknown;
  let encerrado = false;
  let falhando = false;

  const descartar = (abaId: string): void => {
    const guardada = guardadas.get(abaId);
    if (!guardada) return;
    guardadas.delete(abaId);
    void porta.descartar({ projetoId: guardada.projetoId, chave: guardada.chave }).catch(() => undefined);
  };

  const guardarUma = async (abaId: string): Promise<void> => {
    const aba = armazem.aba(abaId);
    const estado = armazem.estadoDe(abaId);
    const base = armazem.baseDe(abaId);
    // Só aba de arquivo, de texto e suja: as configurações, o binário e a aba limpa nunca são copiados.
    if (!aba || !estado || !base || aba.tipo !== 'texto' || !aba.suja) return;
    const doc = estado.doc;
    if (guardadas.get(abaId)?.doc === doc) return;
    // Texto que `editor.salvar` também recusaria: não é copiado (D-188).
    if (doc.length > LIMITE_DO_TEXTO_A_SALVAR) return;
    let resposta: Resultado<null>;
    try {
      resposta = await porta.guardar({ projetoId: aba.projetoId, pastaId: aba.pastaId, relativo: aba.relativo, chave: aba.chave, texto: doc.toString(), base });
    } catch {
      resposta = { ok: false, erro: { codigo: 'INESPERADO', mensagem: '' } };
    }
    if (!resposta.ok) {
      if (!falhando) deps.aoFalhar?.(resposta.erro.codigo);
      falhando = true;
      return;
    }
    falhando = false;
    guardadas.set(abaId, { doc, projetoId: aba.projetoId, chave: aba.chave });
    // A aba foi salva ou fechada enquanto a cópia era gravada: a cópia não pode sobrar.
    const agora = armazem.aba(abaId);
    if (!agora || !agora.suja) descartar(abaId);
  };

  const rodar = (): Promise<void> => {
    rodada ??= (async () => {
      const abas = [...armazem.obter().porProjeto.values()].flatMap(({ abas: lista }) => lista).filter((a) => a.tipo === 'texto' && a.suja);
      // Uma de cada vez: várias abas grandes não viram várias mensagens grandes ao mesmo tempo.
      for (const aba of abas) await guardarUma(aba.id);
    })().finally(() => {
      rodada = null;
    });
    return rodada;
  };

  const armar = (): void => {
    if (encerrado) return;
    alca = relogio.setTimeout(() => {
      void rodar().finally(armar);
    }, intervaloMs);
  };
  armar();

  // R-13.1: a aba foi salva, fechada ou descartada (ou o projeto saiu da barra): a cópia dela é apagada na hora.
  const pararRetrato = armazem.assinar(() => {
    for (const abaId of [...guardadas.keys()]) {
      const aba = armazem.aba(abaId);
      if (!aba || !aba.suja) descartar(abaId);
    }
  });

  return {
    guardarAgora: () => (encerrado ? Promise.resolve() : rodar()),

    encerrar() {
      encerrado = true;
      pararRetrato();
      if (alca !== undefined) relogio.clearTimeout(alca);
    },
  };
}
