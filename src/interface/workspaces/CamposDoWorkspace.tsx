import { useId, useRef, useSyncExternalStore, type KeyboardEvent } from 'react';
import { PALETA } from '../../compartilhado/estilo/tokens';
import { CORES_DE_PROJETO, type CorDeProjeto } from '../../compartilhado/projetos/cores';
import { TEMAS_DO_PROJETO, type TemaDoProjeto } from '../../compartilhado/projetos/interface-do-projeto';
import { NOMES_DOS_TIPOS_DE_ICONE, ROTULO_COR, ROTULO_ICONE, ROTULO_TEMA } from '../../compartilhado/textos';
import { ICONES_DE_WORKSPACE, type IconeDeWorkspace } from '../../compartilhado/workspaces';
import { Tooltip } from '../comum/Tooltip';
import { configuracoesDoMimic } from '../estado/configuracoes';
import { enderecoDoIcone } from '../icones/catalogo';
import { proximaCorPelaTecla } from '../projetos/menu-do-projeto';

// Os campos de ícone, cor e tema de um workspace (F-17, R-17.9, R-17.10), iguais no diálogo "Novo workspace" e nas
// configurações do workspace: grupos de opções (`radiogroup`) com uma só opção na tabulação, setas que andam e escolhem (como
// num grupo de opções, a escolha vale na hora), Home e End.

/** Setas andam numa lista de opções em linha (ícones, temas); devolve o índice novo ou `null`. */
function proximoPelaTecla(tecla: string, atual: number, total: number): number | null {
  if (tecla === 'ArrowRight' || tecla === 'ArrowDown') return (atual + 1) % total;
  if (tecla === 'ArrowLeft' || tecla === 'ArrowUp') return (atual - 1 + total) % total;
  if (tecla === 'Home') return 0;
  if (tecla === 'End') return total - 1;
  return null;
}

const comModificador = (evento: KeyboardEvent): boolean => evento.ctrlKey || evento.altKey || evento.metaKey || evento.shiftKey;

interface Campo<T> {
  valor: T;
  aoEscolher(valor: T): void;
}

/** Ícone: a grade da biblioteca embutida, com o nome acessível em cada ícone. */
export function CampoDoIcone({ valor, aoEscolher }: Campo<IconeDeWorkspace>) {
  const id = useId();
  const configuracoes = configuracoesDoMimic();
  const { icones } = useSyncExternalStore(configuracoes.assinar, configuracoes.obter);
  const botoes = useRef(new Map<IconeDeWorkspace, HTMLButtonElement>());
  const aoTeclar = (evento: KeyboardEvent<HTMLDivElement>) => {
    if (comModificador(evento)) return;
    const proximo = proximoPelaTecla(evento.key, ICONES_DE_WORKSPACE.indexOf(valor), ICONES_DE_WORKSPACE.length);
    if (proximo === null) return;
    evento.preventDefault();
    const novo = ICONES_DE_WORKSPACE[proximo]!;
    botoes.current.get(novo)?.focus();
    aoEscolher(novo);
  };
  return (
    <div className="configuracoes__campo">
      <span id={id} className="configuracoes__rotulo">
        {ROTULO_ICONE}
      </span>
      <div role="radiogroup" aria-labelledby={id} className="novo-workspace__icones" onKeyDown={aoTeclar}>
        {ICONES_DE_WORKSPACE.map((tipo) => (
          <button
            key={tipo}
            ref={(botao) => {
              if (botao) botoes.current.set(tipo, botao);
              else botoes.current.delete(tipo);
            }}
            type="button"
            role="radio"
            className="opcao-de-icone"
            data-icone={tipo}
            aria-label={NOMES_DOS_TIPOS_DE_ICONE[tipo]}
            aria-checked={tipo === valor}
            tabIndex={tipo === valor ? 0 : -1}
            onClick={() => aoEscolher(tipo)}
          >
            <img src={enderecoDoIcone(tipo, icones)} alt="" draggable={false} width={18} height={18} />
          </button>
        ))}
      </div>
    </div>
  );
}

/** Cor: as 8 de D-071, com o nome de cada uma na dica e no nome falado. */
export function CampoDaCor({ valor, aoEscolher }: Campo<CorDeProjeto>) {
  const id = useId();
  const botoes = useRef(new Map<CorDeProjeto, HTMLButtonElement>());
  const aoTeclar = (evento: KeyboardEvent<HTMLDivElement>) => {
    if (comModificador(evento)) return;
    const proxima = proximaCorPelaTecla(evento.key, valor);
    if (!proxima) return;
    evento.preventDefault();
    botoes.current.get(proxima)?.focus();
    aoEscolher(proxima);
  };
  return (
    <div className="configuracoes__campo">
      <span id={id} className="configuracoes__rotulo">
        {ROTULO_COR}
      </span>
      <div role="radiogroup" aria-labelledby={id} className="configuracoes__cores" onKeyDown={aoTeclar}>
        {CORES_DE_PROJETO.map((opcao) => {
          const escolhida = opcao === valor;
          return (
            <Tooltip key={opcao} texto={PALETA[opcao].nome} descricao="">
              <button
                ref={(botao) => {
                  if (botao) botoes.current.set(opcao, botao);
                  else botoes.current.delete(opcao);
                }}
                type="button"
                role="radio"
                className="opcao-de-cor"
                data-cor={opcao}
                aria-label={PALETA[opcao].nome}
                aria-checked={escolhida}
                tabIndex={escolhida ? 0 : -1}
                onClick={() => aoEscolher(opcao)}
              >
                {escolhida && <span aria-hidden="true">✓</span>}
              </button>
            </Tooltip>
          );
        })}
      </div>
    </div>
  );
}

/** D-292: o nome e o texto de apoio de cada tema, nas amostras do campo. */
export const NOME_DO_TEMA: Record<TemaDoProjeto, { nome: string; apoio: string }> = {
  padrao: { nome: 'Padrão', apoio: 'O Mimic de sempre' },
  trabalho: { nome: 'Trabalho', apoio: 'Sóbrio, frio, cantos retos' },
  free: { nome: 'Free', apoio: 'Violeta, brilho, criativo' },
  pessoal: { nome: 'Pessoal', apoio: 'Quente e acolhedor' },
};

/** Tema: Padrão, Trabalho, Free e Pessoal, com a amostra. */
export function CampoDoTema({ valor, aoEscolher }: Campo<TemaDoProjeto>) {
  const id = useId();
  const botoes = useRef(new Map<TemaDoProjeto, HTMLButtonElement>());
  const aoTeclar = (evento: KeyboardEvent<HTMLDivElement>) => {
    if (comModificador(evento)) return;
    const proximo = proximoPelaTecla(evento.key, TEMAS_DO_PROJETO.indexOf(valor), TEMAS_DO_PROJETO.length);
    if (proximo === null) return;
    evento.preventDefault();
    const novo = TEMAS_DO_PROJETO[proximo]!;
    botoes.current.get(novo)?.focus();
    aoEscolher(novo);
  };
  return (
    <div className="configuracoes__campo">
      <span id={id} className="configuracoes__rotulo">
        {ROTULO_TEMA}
      </span>
      <div role="radiogroup" aria-labelledby={id} className="configuracoes__temas" onKeyDown={aoTeclar}>
        {TEMAS_DO_PROJETO.map((opcao) => (
          <button
            key={opcao}
            ref={(botao) => {
              if (botao) botoes.current.set(opcao, botao);
              else botoes.current.delete(opcao);
            }}
            type="button"
            role="radio"
            className="amostra-de-tema"
            data-tema-amostra={opcao}
            aria-checked={valor === opcao}
            aria-label={`${NOME_DO_TEMA[opcao].nome}: ${NOME_DO_TEMA[opcao].apoio}`}
            tabIndex={valor === opcao ? 0 : -1}
            onClick={() => aoEscolher(opcao)}
          >
            <span className="amostra-de-tema__janela" aria-hidden="true">
              <span className="amostra-de-tema__barra" />
              <span className="amostra-de-tema__linha amostra-de-tema__linha--destaque" />
              <span className="amostra-de-tema__linha" />
              <span className="amostra-de-tema__linha amostra-de-tema__linha--curta" />
            </span>
            <span className="amostra-de-tema__nome">{NOME_DO_TEMA[opcao].nome}</span>
            <span className="amostra-de-tema__apoio">{NOME_DO_TEMA[opcao].apoio}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
