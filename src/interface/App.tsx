import { useEffect, useState } from 'react';
import type { TerminalResumido } from '../compartilhado/canais';
import { ganchoTeste } from './terminal/gancho-teste';
import { VisaoTerminal } from './terminal/VisaoTerminal';

/**
 * Tela mínima para exercitar o terminal: uma fila de botões (um por terminal) e a área do terminal visível. A casca
 * definitiva da janela (projetos, abas, painéis) é de outra fatia. No artefato de teste há também uma caixa de texto,
 * usada para medir o atraso das teclas enquanto os terminais trabalham.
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

  return (
    <div className="tela">
      <header className="barra">
        <strong>Mimic</strong>
        <nav aria-label="Terminais">
          {terminais.map((terminal, indice) => (
            <button key={terminal.id} type="button" className={terminal.id === visivel ? 'ativo' : ''} onClick={() => setEscolha(terminal.id)}>
              Terminal {indice + 1}
            </button>
          ))}
        </nav>
      </header>
      <main className="area-de-terminais">
        {terminais.map((terminal) => (
          <VisaoTerminal key={terminal.id} terminalId={terminal.id} visivel={terminal.id === visivel} />
        ))}
        {terminais.length === 0 && <p className="vazio">Nenhum terminal aberto.</p>}
      </main>
      {__MIMIC_TESTE__ && (
        <textarea
          className="caixa-de-teste"
          aria-label="Caixa de texto de teste"
          rows={1}
          onKeyDown={(evento) => ganchoTeste.aoTeclaNaCaixa(evento.nativeEvent)}
          onInput={() => ganchoTeste.aoEntradaNaCaixa()}
        />
      )}
    </div>
  );
}
