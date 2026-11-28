import { useId, useRef, useState } from 'react';
import { motivoDe, type Resultado } from '../../compartilhado/erros';
import { ADICIONAR, ADICIONAR_A, CANCELAR, falhaAoAdicionarProjeto, NOVO_WORKSPACE_NO_MENU } from '../../compartilhado/textos';
import { Dialogo } from '../comum/Dialogo';
import { useEstadoDaLoja, useLoja } from '../estado/usar-loja';
import { focarProjetoAberto } from '../foco/abrir-projeto';
import './dialogos.css';

/** O valor da opção "Novo workspace…" (os ids de workspace nunca são vazios). */
const NOVO = '';

interface Propriedades {
  /** A pasta escolhida em "Abrir pasta…", guardada no principal (D-050). */
  escolhaId: string;
  aoFechar(): void;
}

/**
 * "Adicionar a" (F-17, R-17.7, CA-17.25): a pasta que vira projeto (repositório sem outros dentro, ou pasta sem repositório)
 * pergunta em que workspace entra: os abertos, na ordem da coluna, com o ativo pré-selecionado, e "Novo workspace…" (o diálogo
 * "Novo workspace" com a mesma pasta). "Adicionar" manda só a escolha e o workspace; a recusa de R-01.4 sai com o aviso do
 * principal, e a falha do canal fica no diálogo. Esc e "Cancelar" fecham sem adicionar.
 */
export function DialogoAdicionarA({ escolhaId, aoFechar }: Propriedades) {
  const loja = useLoja();
  const { workspaces, workspaceAtivoId, projetos } = useEstadoDaLoja().projetos;
  // O nome com a pasta-raiz (ou a pasta do primeiro projeto) quando dois workspaces têm o mesmo nome, como na dica da coluna.
  const chave = (nome: string) => nome.trim().toLocaleLowerCase('pt-BR');
  const caminhoDe = new Map(projetos.map((p) => [p.id, p.caminho]));
  const nomeDe = (w: (typeof workspaces)[number]): string => {
    const repetido = workspaces.filter((outro) => chave(outro.nome) === chave(w.nome)).length > 1;
    const pasta = repetido ? (w.pastaRaiz ?? caminhoDe.get(w.projetoIds[0] ?? '') ?? null) : null;
    return pasta === null ? w.nome : `${w.nome} · ${pasta}`;
  };
  const idDoGrupo = useId();
  const [escolhido, setEscolhido] = useState<string>(() => workspaceAtivoId ?? workspaces[0]?.id ?? NOVO);
  const [adicionando, setAdicionando] = useState(false);
  const adicionandoAgora = useRef(false);
  const [falha, setFalha] = useState<string | null>(null);
  const [origem] = useState<HTMLElement | null>(() => (document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null));
  const focoNoProjeto = useRef(false);

  const fechar = () => {
    if (!adicionandoAgora.current) aoFechar();
  };

  const adicionar = () => {
    if (adicionandoAgora.current) return;
    if (escolhido === NOVO) {
      loja.trocarAdicionarPorNovoWorkspace();
      return;
    }
    adicionandoAgora.current = true;
    setAdicionando(true);
    setFalha(null);
    void (async () => {
      let resposta: Resultado<{ projetoId: string } | null> | null;
      try {
        resposta = await window.mimic.projetos.adicionarA({ escolhaId, workspaceId: escolhido });
      } catch {
        resposta = null;
      }
      adicionandoAgora.current = false;
      if (resposta === null || !resposta.ok) {
        setAdicionando(false);
        setFalha(falhaAoAdicionarProjeto(motivoDe(resposta === null || resposta.erro.codigo === 'CONFLITO_DISCO' ? 'INESPERADO' : resposta.erro.codigo)));
        return;
      }
      // Recusa (R-01.4) ou pasta ilegível: o aviso já veio do principal; a pergunta sai da tela.
      if (resposta.valor !== null) {
        focoNoProjeto.current = true;
        focarProjetoAberto(loja, resposta.valor.projetoId);
      }
      aoFechar();
    })();
  };

  // O ativo pré-selecionado recebe o foco inicial (como num grupo de opções: Tab entra na escolhida).
  const focoInicial = useRef<HTMLInputElement>(null);

  return (
    <Dialogo titulo={ADICIONAR_A} focoInicial={focoInicial} devolverFocoA={() => (focoNoProjeto.current ? null : origem)} aoFechar={fechar}>
      <form
        className="adicionar-a"
        onSubmit={(evento) => {
          evento.preventDefault();
          adicionar();
        }}
      >
        <fieldset className="adicionar-a__opcoes" aria-labelledby={idDoGrupo}>
          <legend id={idDoGrupo} className="adicionar-a__legenda">
            {ADICIONAR_A}
          </legend>
          {workspaces.map((workspace) => (
            <label key={workspace.id} className="adicionar-a__opcao" data-cor={workspace.cor}>
              <input
                ref={workspace.id === escolhido ? focoInicial : undefined}
                type="radio"
                name={idDoGrupo}
                value={workspace.id}
                checked={escolhido === workspace.id}
                onChange={() => setEscolhido(workspace.id)}
              />
              <span className="adicionar-a__marca" aria-hidden="true" />
              <span className="adicionar-a__nome">{nomeDe(workspace)}</span>
            </label>
          ))}
          <label className="adicionar-a__opcao">
            <input ref={escolhido === NOVO ? focoInicial : undefined} type="radio" name={idDoGrupo} value={NOVO} checked={escolhido === NOVO} onChange={() => setEscolhido(NOVO)} />
            <span className="adicionar-a__nome">{NOVO_WORKSPACE_NO_MENU}</span>
          </label>
        </fieldset>
        {falha !== null && (
          <p className="configuracoes__erro" role="alert">
            {falha}
          </p>
        )}
        <div className="dialogo__acoes">
          <button type="button" className="botao" data-acao="cancelar" aria-disabled={adicionando || undefined} onClick={fechar}>
            {CANCELAR}
          </button>
          <button type="submit" className="botao botao--primario" data-acao="adicionar" aria-disabled={adicionando || undefined} aria-busy={adicionando || undefined}>
            {adicionando && <span className="indicador" aria-hidden="true" />}
            {ADICIONAR}
          </button>
        </div>
      </form>
    </Dialogo>
  );
}
