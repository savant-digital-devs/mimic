import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent } from 'react';
import { REGIAO_PROJETOS } from '../../compartilhado/textos';
import { registrarAtalho } from '../atalhos/atalhos';
import { BotaoAbrirProjeto } from '../casca/BotaoAbrirProjeto';
import { BotaoConfiguracoes } from '../configuracoes/BotaoConfiguracoes';
import { abaEmAlerta } from '../editor/estado-do-editor';
import { estadoDoEditor } from '../editor/fonte-do-editor';
import { useEstadoDaLoja, useLoja } from '../estado/usar-loja';
import { reservaDaBarra } from '../foco/precedencia';
import { estadoDosTerminais } from '../terminal/fonte-dos-terminais';
import { BarraDeModulos } from '../modulos/BarraDeModulos';
import { useAcoesDoProjeto } from './acoes-do-projeto';
import { registrarAtalhosDosProjetos } from './atalhos-dos-projetos';
import { descreverIcone, indiceDaTecla, indiceTabulavel } from './barra';
import { ConfiguracoesDoProjeto } from './ConfiguracoesDoProjeto';
import { focoDeVolta } from './foco-de-volta';
import { IconeDeProjeto } from './IconeDeProjeto';
import { MenuDoProjeto } from './MenuDoProjeto';
import './barra-de-projetos.css';

/**
 * A barra de projetos (F-01, o .rail do mockup): `nav` "Projetos" de 54 px com um botão por projeto aberto, na ordem, e
 * "Abrir projeto" e "Configurações" fixos no pé (R-07.1). A lista rola quando não cabe (R-01.13); o projeto
 * ativado ou focado fora da área visível rola para a vista. Clique, Enter e Espaço ativam; Ctrl+1 a Ctrl+9 ativam pela
 * posição, contando indisponíveis (R-06.8). Teclado: um só ícone na tabulação; setas e Home/End andam entre eles. Botão
 * direito, tecla de menu e Shift+F10 no ícone abrem o menu do projeto, de onde saem as configurações (R-07.2, R-07.3).
 */
export function BarraDeProjetos() {
  const loja = useLoja();
  const { projetos, ativoId } = useEstadoDaLoja().projetos;
  // R-01.9: o ícone de quem não é o ativo mostra se algum terminal dele está em execução (o armazém ouve todos os projetos).
  const terminais = useSyncExternalStore(estadoDosTerminais().assinar, estadoDosTerminais().obter);
  const comTerminalEmExecucao = (projetoId: string): boolean => terminais.porProjeto.get(projetoId)?.abas.some((aba) => aba.emExecucao) ?? false;
  // R-03.7: o ícone do projeto ganha o selo de alerta quando uma aba dele está com falha ao salvar, em conflito ou apagada no disco.
  const editor = useSyncExternalStore(estadoDoEditor().assinar, estadoDoEditor().obter);
  const comAbaEmAlerta = (projetoId: string): boolean => editor.porProjeto.get(projetoId)?.abas.some(abaEmAlerta) ?? false;
  const [focadoId, setFocadoId] = useState<string | null>(null);
  const botoes = useRef(new Map<string, HTMLButtonElement>());
  const navegacao = useRef<HTMLElement>(null);
  const acoes = useAcoesDoProjeto();
  const [menuDe, setMenuDe] = useState<string | null>(null);
  const [configurando, setConfigurando] = useState<string | null>(null);
  /** "Fechar projeto" ou "Remover da lista" pelo menu: quando o ícone sair, o foco vai a quem ficou (não ao corpo). */
  const focoAoSair = useRef(false);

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

  // A lista que encolhe (janela mais baixa) não deixa o ativo fora da vista: rola até ele de novo (CA-01.12, D-141). Só na
  // mudança de tamanho; a rolagem feita pela pessoa fica como está.
  const lista = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const elemento = lista.current;
    if (!elemento) return;
    const observador = new ResizeObserver(() => {
      const ativo = loja.obter().projetos.ativoId;
      if (ativo) botoes.current.get(ativo)?.scrollIntoView({ block: 'nearest' });
    });
    observador.observe(elemento);
    return () => observador.disconnect();
  }, [loja]);

  const ids = projetos.map((p) => p.id);
  const tabulavel = indiceTabulavel(ids, ativoId, focadoId);
  const projetoDoMenu = menuDe === null ? undefined : projetos.find((p) => p.id === menuDe);
  const ancoraDoMenu = menuDe === null ? undefined : botoes.current.get(menuDe);
  const projetoConfigurado = configurando === null ? undefined : projetos.find((p) => p.id === configurando);

  // Projeto que saiu da barra por outro caminho leva junto o menu e as configurações dele.
  useEffect(() => {
    if (menuDe !== null && !projetoDoMenu) setMenuDe(null);
    if (configurando !== null && !projetoConfigurado) setConfigurando(null);
  }, [menuDe, projetoDoMenu, configurando, projetoConfigurado]);

  // R-06.9: o menu devolve o foco ao ícone, mas o ícone fechado ou removido sai da tela. O foco vai ao ícone do ativo (o
  // principal já escolheu o seguinte, D-104) ou, sem nenhum, a "Abrir projeto" do pé. A tarefa 14 confere o caminho todo.
  // A mesma regra vale para as configurações de um projeto que saiu da barra por outro caminho com o diálogo aberto.
  // D-135: o foco posto aqui no ícone do novo ativo vence a volta à região lembrada dele (a área principal consome a marca).
  const focoDeReserva = (): HTMLElement | null => {
    const ativo = loja.obter().projetos.ativoId;
    const icone = ativo ? botoes.current.get(ativo) : undefined;
    reservaDaBarra.registrar(icone ? ativo : null);
    return icone ?? navegacao.current?.querySelector<HTMLElement>('.barra-de-projetos__pe button') ?? null;
  };
  const chaveDosIds = ids.join(' ');
  useLayoutEffect(() => {
    if (!focoAoSair.current) return;
    const foco = document.activeElement;
    if (foco && foco !== document.body && foco.isConnected) return;
    focoAoSair.current = false;
    focoDeReserva()?.focus();
    // focoDeReserva lê a barra da hora (refs e loja), não a do render.
  }, [chaveDosIds, ativoId]);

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
    <nav ref={navegacao} className="barra-de-projetos" aria-label={REGIAO_PROJETOS} data-regiao="barra-de-projetos">
      {/* A lista não leva papel além de lista: os itens são botões; as setas andam entre eles (um só na tabulação). */}
      <ul ref={lista} className="barra-de-projetos__lista" onKeyDown={aoTeclar}>
        {projetos.map((projeto, posicao) => (
          <li key={projeto.id} className="barra-de-projetos__item">
            <IconeDeProjeto
              ref={(botao) => {
                if (botao) botoes.current.set(projeto.id, botao);
                else botoes.current.delete(projeto.id);
              }}
              icone={descreverIcone(projeto, posicao, ativoId, comTerminalEmExecucao(projeto.id), comAbaEmAlerta(projeto.id))}
              tabulavel={posicao === tabulavel}
              aoAtivar={() => void loja.ativar(projeto.id)}
              aoFocar={() => {
                setFocadoId(projeto.id);
                botoes.current.get(projeto.id)?.scrollIntoView({ block: 'nearest' });
              }}
              menuAberto={menuDe === projeto.id}
              aoPedirMenu={() => setMenuDe(projeto.id)}
            />
          </li>
        ))}
      </ul>
      {/* Protótipo de interface (D-251): os módulos, só em `npm run dev`. */}
      {__MIMIC_DEV__ && <BarraDeModulos />}
      <div className="barra-de-projetos__pe">
        <BotaoAbrirProjeto variante="icone" />
        <BotaoConfiguracoes />
      </div>
      {projetoDoMenu && ancoraDoMenu && (
        <MenuDoProjeto
          projeto={projetoDoMenu}
          ancora={ancoraDoMenu}
          acoes={acoes}
          aoAbrirConfiguracoes={() => setConfigurando(projetoDoMenu.id)}
          aoSairDaBarra={(pedido) => {
            focoAoSair.current = true;
            void pedido.then((aceito) => {
              if (!aceito) focoAoSair.current = false;
            });
          }}
          aoFechar={() => setMenuDe(null)}
        />
      )}
      {projetoConfigurado && (
        <ConfiguracoesDoProjeto
          projeto={projetoConfigurado}
          coresEmUso={new Set(projetos.filter((p) => p.id !== projetoConfigurado.id).map((p) => p.cor))}
          acoes={acoes}
          devolverFocoA={() =>
            focoDeVolta(
              projetoConfigurado.id,
              loja.obter().projetos.projetos.map((p) => p.id),
              botoes.current.get(projetoConfigurado.id),
              focoDeReserva,
            )
          }
          aoFechar={() => setConfigurando(null)}
        />
      )}
    </nav>
  );
}
