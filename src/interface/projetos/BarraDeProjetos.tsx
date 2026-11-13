import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { REGIAO_PROJETOS } from '../../compartilhado/textos';
import { registrarAtalho } from '../atalhos/atalhos';
import { BotaoAbrirProjeto } from '../casca/BotaoAbrirProjeto';
import { useEstadoDaLoja, useLoja } from '../estado/usar-loja';
import { registrarAtalhosDosProjetos } from './atalhos-dos-projetos';
import { descreverIcone, indiceDaTecla, indiceTabulavel } from './barra';
import { IconeDeProjeto } from './IconeDeProjeto';
import './barra-de-projetos.css';

/**
 * A barra de projetos (F-01, o .rail do mockup): `nav` "Projetos" de 54 px com um botão por projeto aberto, na ordem, e
 * "Abrir projeto" fixo no pé ("Configurações" entra na fatia 07, D-104). A lista rola quando não cabe (R-01.13); o projeto
 * ativado ou focado fora da área visível rola para a vista. Clique, Enter e Espaço ativam; Ctrl+1 a Ctrl+9 ativam pela
 * posição, contando indisponíveis (R-06.8). Teclado: um só ícone na tabulação; setas e Home/End andam entre eles.
 */
export function BarraDeProjetos() {
  const loja = useLoja();
  const { projetos, ativoId } = useEstadoDaLoja().projetos;
  const [focadoId, setFocadoId] = useState<string | null>(null);
  const botoes = useRef(new Map<string, HTMLButtonElement>());

  const quantos = projetos.length;
  useEffect(
    () =>
      registrarAtalhosDosProjetos(registrarAtalho, quantos, (posicao) => {
        // A barra da hora da tecla, não a do registro.
        const alvo = loja.obter().projetos.projetos[posicao];
        if (alvo) void loja.ativar(alvo.id);
      }),
    [loja, quantos],
  );

  useEffect(() => {
    if (ativoId) botoes.current.get(ativoId)?.scrollIntoView({ block: 'nearest' });
  }, [ativoId]);

  const ids = projetos.map((p) => p.id);
  const tabulavel = indiceTabulavel(ids, ativoId, focadoId);

  const aoTeclar = (evento: KeyboardEvent<HTMLUListElement>) => {
    if (evento.ctrlKey || evento.altKey || evento.metaKey || evento.shiftKey) return;
    const atual = evento.target instanceof HTMLElement ? ids.indexOf(evento.target.dataset['projetoId'] ?? '') : -1;
    if (atual < 0) return;
    const proximo = indiceDaTecla(evento.key, atual, ids.length);
    if (proximo === null) return;
    evento.preventDefault();
    botoes.current.get(ids[proximo]!)?.focus();
  };

  return (
    <nav className="barra-de-projetos" aria-label={REGIAO_PROJETOS} data-regiao="barra-de-projetos">
      {/* A lista não leva papel além de lista: os itens são botões; as setas andam entre eles (um só na tabulação). */}
      <ul className="barra-de-projetos__lista" onKeyDown={aoTeclar}>
        {projetos.map((projeto, posicao) => (
          <li key={projeto.id} className="barra-de-projetos__item">
            <IconeDeProjeto
              ref={(botao) => {
                if (botao) botoes.current.set(projeto.id, botao);
                else botoes.current.delete(projeto.id);
              }}
              icone={descreverIcone(projeto, posicao, ativoId)}
              tabulavel={posicao === tabulavel}
              aoAtivar={() => void loja.ativar(projeto.id)}
              aoFocar={() => {
                setFocadoId(projeto.id);
                botoes.current.get(projeto.id)?.scrollIntoView({ block: 'nearest' });
              }}
            />
          </li>
        ))}
      </ul>
      <div className="barra-de-projetos__pe">
        <BotaoAbrirProjeto variante="icone" />
      </div>
    </nav>
  );
}
