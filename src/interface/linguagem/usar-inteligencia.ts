// O que a barra de status mostra da inteligência de linguagem (R-15.6, R-15.16), num gancho só: a contagem de problemas do
// projeto ativo e o estado dos servidores do arquivo da aba ativa. Também avisa, uma vez, quando um servidor é reiniciado
// por uso de memória (R-15.5).
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { linguagemDoProtocolo, piorEstado, type EstadoDoServidor, type ServidorDeLinguagem } from '../../compartilhado/linguagem/contrato';
import { CONTAGEM_INDISPONIVEL, contagemDeProblemas, servidorReiniciadoPorMemoria } from '../../compartilhado/textos';
import { useLoja } from '../estado/usar-loja';
import { gerenteDeLinguagem } from './fonte-da-linguagem';
import { problemasDoProjeto, servidoresDaLinguagem } from './estado-da-linguagem';

/** Estados que a barra mostra ao lado da linguagem: os de fora de "pronto" que a spec nomeia (R-15.6), e "carregando" (D-256). */
const VISIVEIS: ReadonlySet<EstadoDoServidor> = new Set(['iniciando', 'carregando', 'reiniciando', 'erro', 'parado-por-memoria', 'indisponivel']);

export interface InteligenciaNaBarra {
  /** "N erros, M avisos" ou "—"; `null` sem aba com inteligência no projeto. */
  contagem: string | null;
  /** A contagem mostra "—" porque algum servidor das abas não está pronto. */
  indisponivel: boolean;
  /** Os servidores do arquivo da aba ativa (vazio sem inteligência). */
  servidores: readonly ServidorDeLinguagem[];
  /** O pior estado entre eles, quando é um dos que a barra mostra. */
  estado: EstadoDoServidor | null;
  /** O projeto está em modo restrito (R-15.6, R-15.8); `false` enquanto o estado não chegou. */
  restrito: boolean;
}

export function useInteligencia(projetoId: string, nomeDoArquivo: string | null, somenteLeitura: boolean): InteligenciaNaBarra {
  const gerente = gerenteDeLinguagem();
  const retrato = useSyncExternalStore(gerente.loja.assinar, gerente.loja.obter);
  const loja = useLoja();

  // R-15.5: o aviso de memória aparece quando a marca liga, uma vez por reinício.
  const avisados = useRef(new Set<string>());
  useEffect(() => {
    for (const estado of retrato.porProjeto.values()) {
      for (const servidor of estado.servidores) {
        const chave = `${estado.projetoId}|${servidor.id}`;
        if (servidor.reiniciadoPorMemoria && !avisados.current.has(chave)) {
          avisados.current.add(chave);
          loja.avisar(servidorReiniciadoPorMemoria(servidor.nome));
        } else if (!servidor.reiniciadoPorMemoria) avisados.current.delete(chave);
      }
    }
  }, [retrato, loja]);

  // O modo restrito é do projeto, não do arquivo: o estado é pedido mesmo sem aba com inteligência.
  useEffect(() => gerente.conhecer(projetoId), [gerente, projetoId]);

  const problemas = problemasDoProjeto(retrato, projetoId);
  const linguagem = nomeDoArquivo === null || somenteLeitura ? null : linguagemDoProtocolo(nomeDoArquivo);
  const servidores = linguagem === null ? [] : servidoresDaLinguagem(retrato, projetoId, linguagem);
  const pior = piorEstado(servidores.map((s) => s.estado));
  return {
    contagem: problemas === null ? null : problemas.pronta ? contagemDeProblemas(problemas.contagem.erros, problemas.contagem.avisos) : CONTAGEM_INDISPONIVEL,
    indisponivel: problemas !== null && !problemas.pronta,
    servidores,
    estado: pior !== null && VISIVEIS.has(pior) ? pior : null,
    restrito: retrato.porProjeto.get(projetoId)?.restrito ?? false,
  };
}
