// As ofertas de recuperação (F-13, R-13.2): o texto não salvo que ficou na pasta de dados de uma sessão que não terminou
// normalmente (queda, encerramento forçado, desligamento do Windows) ou de antes de recarregar a interface (R-06.11). São
// lidas uma vez por carga da página, antes de qualquer aba existir, e ficam na lista até a pessoa decidir, arquivo por
// arquivo: "Recuperar" reabre a aba, suja, com o texto (nada vai ao arquivo sem Ctrl+S); "Descartar" apaga a cópia.
//
// Sem React e sem `window`: a porta com o principal, o editor e os projetos são injetados.
import type { CopiaDeRecuperacao, ResumoDaCopia } from '../../compartilhado/editor/contrato';
import type { CodigoErro, Resultado } from '../../compartilhado/erros';
import type { EstadoDoEditor } from '../editor/estado-do-editor';

/** A porta com o principal: a mesma forma dos canais `recuperacao.listar`, `recuperacao.ler` e `recuperacao.descartar`. */
export interface PortaDasOfertas {
  listar(): Promise<Resultado<{ copias: ResumoDaCopia[] }>>;
  ler(e: { projetoId: string; chave: string }): Promise<Resultado<CopiaDeRecuperacao>>;
  descartar(e: { projetoId: string; chave: string }): Promise<Resultado<null>>;
}

export interface DependenciasDasOfertas {
  porta: PortaDasOfertas;
  editor: Pick<EstadoDoEditor, 'recuperar'>;
  /** Os projetos da barra: a aba recuperada abre na pasta que o projeto tem agora. */
  projetos(): ReadonlyArray<{ id: string; pastaId: string }>;
  /** A aba recuperada volta a ter a cópia dela guardada já, sem esperar os 5 segundos (o principal deixa de tratá-la como oferta). */
  guardarCopiasAgora(): Promise<void>;
}

export type ResultadoDeRecuperar = { ok: true; abaId: string } | { ok: false; codigo: CodigoErro };

export interface OfertasDeRecuperacao {
  /** As ofertas que ainda esperam decisão; a mesma lista enquanto nada muda (para `useSyncExternalStore`). */
  obter(): readonly ResumoDaCopia[];
  assinar(ouvinte: () => void): () => void;
  /** Pergunta ao principal o que ficou no disco. Uma vez por carga da página; chamar de novo não faz nada. */
  carregar(): Promise<void>;
  recuperar(oferta: ResumoDaCopia): Promise<ResultadoDeRecuperar>;
  /** Apaga a cópia: ela não é oferecida de novo (CA-13.2). */
  descartar(oferta: ResumoDaCopia): Promise<void>;
}

const mesma = (a: ResumoDaCopia, b: ResumoDaCopia): boolean => a.projetoId === b.projetoId && a.chave === b.chave;

export function criarOfertasDeRecuperacao(deps: DependenciasDasOfertas): OfertasDeRecuperacao {
  let ofertas: readonly ResumoDaCopia[] = [];
  let carregou = false;
  const ouvintes = new Set<() => void>();

  const mudar = (novas: readonly ResumoDaCopia[]): void => {
    ofertas = novas;
    for (const ouvinte of [...ouvintes]) ouvinte();
  };
  const tirar = (oferta: ResumoDaCopia): void => mudar(ofertas.filter((o) => !mesma(o, oferta)));

  return {
    obter: () => ofertas,

    assinar(ouvinte) {
      ouvintes.add(ouvinte);
      return () => {
        ouvintes.delete(ouvinte);
      };
    },

    async carregar() {
      if (carregou) return;
      carregou = true;
      const resposta = await deps.porta.listar().catch(() => null);
      // Não deu para listar: nada é oferecido agora e nada é apagado; as cópias seguem no disco para a próxima abertura.
      if (resposta?.ok && resposta.valor.copias.length > 0) mudar(resposta.valor.copias);
    },

    async recuperar(oferta) {
      const pedido = { projetoId: oferta.projetoId, chave: oferta.chave };
      const lida = await deps.porta.ler(pedido).catch((): Resultado<CopiaDeRecuperacao> => ({ ok: false, erro: { codigo: 'INESPERADO', mensagem: '' } }));
      if (!lida.ok) {
        // A cópia não existe mais: não há o que oferecer. Outra falha: a oferta fica, para tentar de novo ou descartar.
        if (lida.erro.codigo === 'NAO_ENCONTRADO') tirar(oferta);
        return { ok: false, codigo: lida.erro.codigo };
      }
      const pastaId = deps.projetos().find((p) => p.id === oferta.projetoId)?.pastaId ?? oferta.pastaId;
      const abaId = await deps.editor.recuperar({ id: oferta.projetoId, pastaId }, { ...lida.valor, pastaId });
      tirar(oferta);
      void deps.guardarCopiasAgora().catch(() => undefined);
      return { ok: true, abaId };
    },

    async descartar(oferta) {
      // Some da lista na hora; se o principal não apagou, a cópia volta a ser oferecida na próxima abertura.
      tirar(oferta);
      await deps.porta.descartar({ projetoId: oferta.projetoId, chave: oferta.chave }).catch(() => undefined);
    },
  };
}
