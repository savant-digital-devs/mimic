import { useEffect, useRef, useState } from 'react';
import type { TerminalResumido } from '../../compartilhado/canais';
import { ABAS_DE_TERMINAIS, abaDeTerminalProvisoria, NOVO_TERMINAL_SEM_TERMINAL } from '../../compartilhado/textos';
import { ganchoTeste } from './gancho-teste';
import { VisaoTerminal } from './VisaoTerminal';
import './area-de-terminais.css';

interface Propriedades {
  /** A visão Terminal (ou o lado do terminal em Dividir) está na tela. Escondida, nenhum terminal é redimensionado (R-06.13). */
  visivel: boolean;
  /** A ponte de teste pediu um terminal (`mimicTeste.mostrarTerminal(id)`): quem chama põe a visão em Terminal antes. */
  aoPedirTerminal(): void;
}

/**
 * A área de terminais da fundação, agora dentro da visão Terminal (D-074: editor ou terminal; os dois só em Dividir). Uma
 * aba por terminal criado pela ponte de teste e o terminal escolhido; sem terminal, "Novo terminal (Ctrl+Shift+')" como
 * texto (R-05.1, D-104). Os terminais por projeto e o botão de novo terminal são da fatia 05.
 */
export function AreaDeTerminaisProvisoria({ visivel, aoPedirTerminal }: Propriedades) {
  const [terminais, setTerminais] = useState<TerminalResumido[]>([]);
  const [escolha, setEscolha] = useState<string | null | undefined>(undefined);
  const pedir = useRef(aoPedirTerminal);
  pedir.current = aoPedirTerminal;

  useEffect(() => {
    let ativo = true;
    const desligar = window.mimic.aoEvento.terminais.mudou((terminal) =>
      setTerminais((atuais) => (atuais.some((t) => t.id === terminal.id) ? atuais.map((t) => (t.id === terminal.id ? terminal : t)) : [...atuais, terminal])),
    );
    void window.mimic.terminais.listar({}).then((resposta) => {
      if (!ativo || !resposta.ok) return;
      const lista = resposta.valor;
      setTerminais((atuais) => [...atuais, ...lista.filter((t) => !atuais.some((a) => a.id === t.id))]);
    });
    return () => {
      ativo = false;
      desligar();
    };
  }, []);

  useEffect(() => {
    if (!__MIMIC_TESTE__) return;
    ganchoTeste.registrarTela((terminalId) => {
      if (terminalId !== null) pedir.current();
      setEscolha(terminalId);
    });
  }, []);

  // Sem escolha explícita, o primeiro terminal aparece; no artefato de teste a escolha é sempre explícita (começa sem nenhum).
  const escolhido = escolha === undefined ? (__MIMIC_TESTE__ ? null : (terminais[0]?.id ?? null)) : escolha;

  if (terminais.length === 0) {
    return (
      <div className="terminais-provisorios terminais-provisorios--vazio">
        <p className="terminais-provisorios__vazio" tabIndex={0} data-foco="sem-terminal" data-foco-inicial>
          {NOVO_TERMINAL_SEM_TERMINAL}
        </p>
      </div>
    );
  }

  return (
    <div className="terminais-provisorios">
      <nav className="terminais-provisorios__abas" aria-label={ABAS_DE_TERMINAIS}>
        {terminais.map((terminal, indice) => (
          <button
            key={terminal.id}
            type="button"
            className={terminal.id === escolhido ? 'aba-provisoria ativo' : 'aba-provisoria'}
            aria-current={terminal.id === escolhido || undefined}
            onClick={() => setEscolha(terminal.id)}
          >
            {abaDeTerminalProvisoria(indice + 1)}
          </button>
        ))}
      </nav>
      <div className="area-de-terminais" data-foco-inicial>
        {terminais.map((terminal) => (
          <VisaoTerminal key={terminal.id} terminalId={terminal.id} visivel={visivel && terminal.id === escolhido} />
        ))}
      </div>
    </div>
  );
}
