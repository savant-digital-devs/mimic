import { useEffect, useState } from 'react';
import type { TerminalResumido } from '../compartilhado/canais';
import { Casca } from './casca/Casca';
import { ganchoTeste } from './terminal/gancho-teste';
import { VisaoTerminal } from './terminal/VisaoTerminal';

/**
 * A janela: a casca (casca/Casca.tsx) e, dentro da área principal, a área de terminais da fundação, provisória até a
 * tarefa 12 (uma aba por terminal criado pela ponte de teste e o terminal visível). No artefato de teste há também uma
 * caixa de texto, usada para medir o atraso das teclas enquanto os terminais trabalham.
 */
export function App() {
  const [terminais, setTerminais] = useState<TerminalResumido[]>([]);
  const [escolha, setEscolha] = useState<string | null | undefined>(undefined);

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
    if (__MIMIC_TESTE__) ganchoTeste.registrarTela(setEscolha);
  }, []);

  // Sem escolha explícita, o primeiro terminal aparece; no artefato de teste a escolha é sempre explícita (começa sem nenhum).
  const visivel = escolha === undefined ? (__MIMIC_TESTE__ ? null : (terminais[0]?.id ?? null)) : escolha;

  const terminaisProvisorios =
    terminais.length === 0 ? null : (
      <div className="terminais-provisorios">
        <nav className="terminais-provisorios__abas" aria-label="Terminais">
          {terminais.map((terminal, indice) => (
            <button
              key={terminal.id}
              type="button"
              className={terminal.id === visivel ? 'aba-provisoria ativo' : 'aba-provisoria'}
              aria-current={terminal.id === visivel || undefined}
              onClick={() => setEscolha(terminal.id)}
            >
              Terminal {indice + 1}
            </button>
          ))}
        </nav>
        <div className="area-de-terminais">
          {terminais.map((terminal) => (
            <VisaoTerminal key={terminal.id} terminalId={terminal.id} visivel={terminal.id === visivel} />
          ))}
        </div>
      </div>
    );

  return (
    <Casca
      terminaisProvisorios={terminaisProvisorios}
      caixaDeTeste={
        __MIMIC_TESTE__ && (
          <textarea
            className="caixa-de-teste"
            aria-label="Caixa de texto de teste"
            rows={1}
            onKeyDown={(evento) => ganchoTeste.aoTeclaNaCaixa(evento.nativeEvent)}
            onInput={() => ganchoTeste.aoEntradaNaCaixa()}
          />
        )
      }
    />
  );
}
