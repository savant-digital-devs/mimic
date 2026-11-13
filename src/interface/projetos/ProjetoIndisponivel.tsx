import { useId, useState } from 'react';
import type { ProjetoNaBarra } from '../../compartilhado/projetos/visao';
import { useDepoisDe } from '../comum/usar-depois-de';
import type { AcoesDoProjeto } from './acoes-do-projeto';
import { conteudoDoIndisponivel, type AcaoDoIndisponivel } from './indisponivel';
import './projeto-indisponivel.css';

interface Propriedades {
  projeto: ProjetoNaBarra;
  acoes: AcoesDoProjeto;
}

/**
 * A área principal do projeto ativo indisponível (R-01.11, CA-01.5; mockup "Projeto indisponível"): a mensagem "A pasta
 * <caminho> não está disponível: <motivo>" como título de uma região, e "Tentar de novo", "Localizar pasta" e "Remover da
 * lista". Sem árvore, sem visões e sem seletor (R-06.12). Ocupa a região do editor (destino de F6, foco inicial em "Tentar
 * de novo"). As ações vão ao principal sem otimismo (D-134 (3)): a área some quando chega a `projetos.mudou` com o projeto
 * verificando, disponível ou fora da barra; erros e recusas de "Localizar pasta" chegam pela lista de avisos (R-01.4).
 * Cada ação fica bloqueada enquanto corre, com o indicador só depois de 200 ms (R-06.10).
 */
export function ProjetoIndisponivel({ projeto, acoes }: Propriedades) {
  const titulo = useId();
  const [correndo, setCorrendo] = useState<AcaoDoIndisponivel | null>(null);
  const indicador = useDepoisDe(correndo !== null, 200);
  const { mensagem, acoes: botoes } = conteudoDoIndisponivel(projeto);

  const executar = (acao: AcaoDoIndisponivel) => {
    if (correndo !== null) return;
    setCorrendo(acao);
    const pedido = acao === 'tentar' ? acoes.tentarDeNovo(projeto.id) : acao === 'localizar' ? acoes.localizarPasta(projeto.id) : acoes.removerDaLista(projeto.id);
    void pedido.finally(() => setCorrendo(null));
  };

  return (
    <section className="indisponivel" aria-labelledby={titulo} data-regiao="editor">
      <h1 id={titulo} className="indisponivel__mensagem">
        {mensagem}
      </h1>
      <div className="indisponivel__acoes">
        {botoes.map(({ acao, rotulo, principal }) => (
          <button
            key={acao}
            type="button"
            className={principal ? 'botao botao--primario' : 'botao'}
            data-foco={`indisponivel:${acao}`}
            data-foco-inicial={principal || undefined}
            aria-disabled={correndo !== null || undefined}
            aria-busy={(indicador && correndo === acao) || undefined}
            onClick={() => executar(acao)}
          >
            {indicador && correndo === acao && <span className="indicador" aria-hidden="true" />}
            {rotulo}
          </button>
        ))}
      </div>
    </section>
  );
}
