import { useEffect, useRef, useSyncExternalStore } from 'react';
import { motivoDe } from '../../compartilhado/erros';
import {
  arquivoPendente,
  CANCELAR,
  ENCERRAR_E_FECHAR,
  FECHAR,
  FECHAR_O_MIMIC,
  FECHAR_SEM_SALVAR,
  fecharOProjeto,
  fecharOWorkspace,
  NEM_TUDO_FOI_SALVO,
  PENDENCIA_APAGADO_NO_DISCO,
  PENDENCIA_DESFEZ_EXTERNA,
  PENDENCIA_GRAVANDO,
  PENDENCIA_MUDOU_NO_DISCO,
  PENDENCIA_NAO_SALVO,
  PENDENCIA_RECUPERADO,
  pendenciaComFalha,
  RECRIAR,
  RECRIAR_ARQUIVO_APAGADO,
  removerOProjetoDaLista,
  SALVANDO,
  SALVAR_TUDO_E_FECHAR,
  SOBRESCREVER,
  SOBRESCREVER_COM_A_SUA_VERSAO,
  terminalPendente,
} from '../../compartilhado/textos';
import { Dialogo } from '../comum/Dialogo';
import { useLoja } from '../estado/usar-loja';
import type { AlvoDoFechamento, DialogoDeFechamento as Estado, MotivoDaPendencia } from './coordenador';
import { coordenadorDoFechamento } from './fonte-do-fechamento';
import './fechamento.css';

/** O texto do motivo de uma aba estar pendente (R-14.2, R-14.6). */
export function textoDoMotivo(motivo: MotivoDaPendencia): string {
  switch (motivo.tipo) {
    case 'conflito':
      return PENDENCIA_MUDOU_NO_DISCO;
    case 'apagado':
      return PENDENCIA_APAGADO_NO_DISCO;
    case 'desfez':
      return PENDENCIA_DESFEZ_EXTERNA;
    case 'recuperado':
      return PENDENCIA_RECUPERADO;
    case 'gravando':
      return PENDENCIA_GRAVANDO;
    case 'falha':
      return pendenciaComFalha(motivoDe(motivo.codigo));
    default:
      return PENDENCIA_NAO_SALVO;
  }
}

function tituloDe(alvo: AlvoDoFechamento, nomeDoProjeto: string): string {
  if (alvo.tipo === 'mimic') return FECHAR_O_MIMIC;
  if (alvo.tipo === 'workspace') return fecharOWorkspace(alvo.nome, alvo.projetoIds.length);
  return alvo.acao === 'fechar' ? fecharOProjeto(nomeDoProjeto) : removerOProjetoDaLista(nomeDoProjeto);
}

/**
 * O diálogo único de fechamento (R-14.2, mockup "Fechar o Mimic?"): a lista, por projeto, dos arquivos não salvos (com o
 * motivo) e dos terminais em execução, e as ações "Fechar sem salvar", "Salvar tudo e fechar" e "Cancelar"; só com terminais,
 * "Encerrar e fechar" e "Cancelar". O foco começa em "Cancelar": Enter por engano não fecha nem descarta nada. Dentro de
 * "Salvar tudo e fechar", a aba em conflito ou apagada no disco pergunta antes (R-14.3), no mesmo diálogo.
 */
export function DialogoDeFechamento() {
  const loja = useLoja();
  const coordenador = coordenadorDoFechamento(loja);
  const estado = useSyncExternalStore(coordenador.assinar, coordenador.obter);
  if (estado === null) return null;
  return <Conteudo estado={estado} />;
}

function Conteudo({ estado }: { estado: Estado }) {
  const loja = useLoja();
  const coordenador = coordenadorDoFechamento(loja);
  const cancelar = useRef<HTMLButtonElement>(null);
  // Para onde o foco volta se a pessoa cancelar: o que estava focado quando o diálogo abriu (R-06.9).
  const origem = useRef(document.activeElement instanceof HTMLElement ? document.activeElement : null);
  const { alvo, projetos, fase, confirmacao, naoSalvou } = estado;
  // A lista e a pergunta de sobrescrever ou recriar trocam dentro do mesmo diálogo: a cada troca o foco volta a "Cancelar".
  const passo = confirmacao?.abaId ?? 'lista';
  useEffect(() => cancelar.current?.focus(), [passo]);

  if (confirmacao !== null) {
    return (
      <Dialogo
        titulo={confirmacao.tipo === 'recriar' ? RECRIAR_ARQUIVO_APAGADO : SOBRESCREVER_COM_A_SUA_VERSAO}
        largo
        focoInicial={cancelar}
        devolverFocoA={() => origem.current}
        aoFechar={() => coordenador.confirmarAba(false)}
      >
        <p className="fechamento__arquivo">{confirmacao.nome}</p>
        <div className="dialogo__acoes">
          <button ref={cancelar} type="button" className="botao" data-acao="cancelar" onClick={() => coordenador.confirmarAba(false)}>
            {CANCELAR}
          </button>
          <button type="button" className="botao botao--primario" data-acao={confirmacao.tipo} onClick={() => coordenador.confirmarAba(true)}>
            {confirmacao.tipo === 'recriar' ? RECRIAR : SOBRESCREVER}
          </button>
        </div>
      </Dialogo>
    );
  }

  const temArquivo = projetos.some((p) => p.arquivos.length > 0);
  const temTerminal = projetos.some((p) => p.terminais.length > 0);
  const ocupado = fase !== 'perguntando';
  const nomeDoProjeto = alvo.tipo === 'projeto' ? (projetos.find((p) => p.projetoId === alvo.projetoId)?.nome ?? '') : '';
  // Ocupado, o botão continua focável (o foco não some do diálogo) e não faz nada: `aria-disabled`, como no resto da interface.
  const acao = (resposta: 'salvar-tudo' | 'sem-salvar' | 'cancelar') => () => {
    if (!ocupado) coordenador.responder(resposta);
  };

  return (
    <Dialogo titulo={tituloDe(alvo, nomeDoProjeto)} largo focoInicial={cancelar} devolverFocoA={() => origem.current} aoFechar={acao('cancelar')}>
      {/* R-14.3: a gravação que falhou aborta o fechamento; a lista abaixo mostra qual arquivo e por quê. */}
      <p className="fechamento__estado" role="status" data-parte="estado-do-fechamento">
        {fase === 'salvando' ? SALVANDO : naoSalvou ? NEM_TUDO_FOI_SALVO : ''}
      </p>
      <div className="fechamento__lista">
        {projetos.map((projeto) => (
          <section key={projeto.projetoId} className="fechamento__projeto" data-projeto={projeto.projetoId}>
            <h3 className="fechamento__nome">{projeto.nome}</h3>
            <ul className="fechamento__itens">
              {projeto.arquivos.map((arquivo) => (
                <li key={arquivo.abaId} data-pendencia="arquivo" data-motivo={arquivo.motivo.tipo}>
                  {arquivoPendente(arquivo.nome, textoDoMotivo(arquivo.motivo))}
                </li>
              ))}
              {projeto.terminais.map((terminal) => (
                <li key={terminal.id} data-pendencia="terminal">
                  {terminalPendente(terminal.nome)}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <div className="dialogo__acoes">
        {temArquivo ? (
          <>
            <button type="button" className="botao" data-acao="fechar-sem-salvar" aria-disabled={ocupado} onClick={acao('sem-salvar')}>
              {FECHAR_SEM_SALVAR}
            </button>
            <button type="button" className="botao" data-acao="salvar-tudo-e-fechar" aria-disabled={ocupado} onClick={acao('salvar-tudo')}>
              {SALVAR_TUDO_E_FECHAR}
            </button>
          </>
        ) : temTerminal ? (
          <button type="button" className="botao" data-acao="encerrar-e-fechar" aria-disabled={ocupado} onClick={acao('sem-salvar')}>
            {ENCERRAR_E_FECHAR}
          </button>
        ) : (
          // R-17.15: o workspace sem pendência também pergunta; confirmar só fecha.
          <button type="button" className="botao" data-acao="fechar" aria-disabled={ocupado} onClick={acao('sem-salvar')}>
            {FECHAR}
          </button>
        )}
        <button ref={cancelar} type="button" className="botao" data-acao="cancelar" aria-disabled={ocupado} onClick={acao('cancelar')}>
          {CANCELAR}
        </button>
      </div>
    </Dialogo>
  );
}
