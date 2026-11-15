import { Component, type ReactNode } from 'react';
import { ABRIR_PASTA_DE_LOGS, ALGO_DEU_ERRADO, ALGO_DEU_ERRADO_APOIO, RECARREGAR_A_INTERFACE } from '../../compartilhado/textos';
import './tela-inicial.css';

interface Propriedades {
  children: ReactNode;
}

/** O nome da classe do erro, que é só o que vai ao log (a mensagem pode ter texto de arquivo). */
function nomeDoErro(erro: unknown): string {
  return erro instanceof Error ? erro.name.slice(0, 64) : 'Error';
}

/**
 * Erro inesperado da interface (R-06.11, CA-C.15): um erro ao desenhar a janela troca a casca pela tela "Algo deu errado",
 * com "Recarregar a interface" e "Abrir pasta de logs". Recarregar não perde os terminais (seguem vivos no processo deles e
 * voltam com a saída recente) e o texto não salvo é oferecido pelo diálogo de recuperação (F-13): as cópias de até 5 segundos
 * atrás estão na pasta de dados. É classe porque só componente de classe pega erro de desenho no React.
 */
export class LimiteDeErro extends Component<Propriedades, { quebrou: boolean }> {
  override state = { quebrou: false };

  static getDerivedStateFromError(): { quebrou: boolean } {
    return { quebrou: true };
  }

  override componentDidCatch(erro: unknown): void {
    // Só o nome da classe do erro: o principal o grava no log. Se nem o canal responde, não há mais o que fazer daqui.
    void window.mimic.app.erroNaInterface({ nome: nomeDoErro(erro) }).catch(() => undefined);
  }

  override render(): ReactNode {
    if (!this.state.quebrou) return this.props.children;
    return (
      <main className="tela-inicial tela-inicial--inteira" role="alert" data-parte="algo-deu-errado">
        <h1 className="tela-inicial__titulo">{ALGO_DEU_ERRADO}</h1>
        <p>{ALGO_DEU_ERRADO_APOIO}</p>
        <div className="tela-inicial__acoes">
          <button type="button" className="botao botao--primario" data-acao="recarregar-a-interface" autoFocus onClick={() => window.location.reload()}>
            {RECARREGAR_A_INTERFACE}
          </button>
          <button type="button" className="botao" data-acao="abrir-pasta-de-logs" onClick={() => void window.mimic.app.abrirPastaDeLogs({}).catch(() => undefined)}>
            {ABRIR_PASTA_DE_LOGS}
          </button>
        </div>
      </main>
    );
  }
}
