// D-292: o tema do projeto nas configurações dele. Cada opção é uma amostra com as superfícies, a fonte e os raios do
// próprio tema (o `data-tema` na amostra aplica o tema só nela) e vale na hora, gravado na interface do projeto.
import { useId } from 'react';
import { TEMAS_DO_PROJETO, type TemaDoProjeto } from '../../compartilhado/projetos/interface-do-projeto';
import type { ProjetoNaBarra } from '../../compartilhado/projetos/visao';
import { useLoja } from '../estado/usar-loja';

export const NOME_DO_TEMA: Record<TemaDoProjeto, { nome: string; apoio: string }> = {
  padrao: { nome: 'Padrão', apoio: 'O Mimic de sempre' },
  trabalho: { nome: 'Trabalho', apoio: 'Sóbrio, frio, cantos retos' },
  free: { nome: 'Free', apoio: 'Violeta, brilho, criativo' },
  pessoal: { nome: 'Pessoal', apoio: 'Quente e acolhedor' },
};

export function TemaDoProjeto({ projeto }: { projeto: ProjetoNaBarra }) {
  const loja = useLoja();
  const id = useId();
  const atual = projeto.interface.tema ?? 'padrao';
  return (
    <div className="configuracoes__campo">
      <span id={id} className="configuracoes__rotulo">
        Tema
      </span>
      <div role="radiogroup" aria-labelledby={id} className="configuracoes__temas">
        {TEMAS_DO_PROJETO.map((tema) => (
          <button
            key={tema}
            type="button"
            role="radio"
            className="amostra-de-tema"
            data-tema-amostra={tema}
            aria-checked={atual === tema}
            aria-label={`${NOME_DO_TEMA[tema].nome}: ${NOME_DO_TEMA[tema].apoio}`}
            onClick={() => {
              if (tema !== atual) void loja.mudarInterface(projeto.id, { tema });
            }}
          >
            <span className="amostra-de-tema__janela" aria-hidden="true">
              <span className="amostra-de-tema__barra" />
              <span className="amostra-de-tema__linha amostra-de-tema__linha--destaque" />
              <span className="amostra-de-tema__linha" />
              <span className="amostra-de-tema__linha amostra-de-tema__linha--curta" />
            </span>
            <span className="amostra-de-tema__nome">{NOME_DO_TEMA[tema].nome}</span>
            <span className="amostra-de-tema__apoio">{NOME_DO_TEMA[tema].apoio}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
