// D-285: as contas do GitHub à mão (D-294: na barra de status, ao lado da branch): a conta ativa da pasta padrão do `gh` e as
// outras logadas nela, só para ver, e o caminho para a seção GitHub de Contas e consumo (conectar e sair por perfil). F-17: não
// há troca de conta; a conta de cada projeto é a da pasta do `gh` do perfil do workspace.
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { EstadoDasContasDoGithub } from '../../compartilhado/canais-github';
import { TEXTOS_DO_GITHUB as T } from '../../compartilhado/textos';
import './contas.css';

type Resposta<T> = { ok: true; valor: T } | { ok: false; erro: { codigo: string; mensagem: string } };

// A barra só mostra a pasta padrão do `gh`: não roda o `gh` na pasta de cada perfil a cada 30 s.
const ler = () => window.mimic.github.contas({ soPadrao: true }) as Promise<Resposta<EstadoDasContasDoGithub>>;

/** A marca do GitHub, pintada com a cor do texto (máscara sobre o SVG de marcas/github.svg). */
export function MarcaDoGithub() {
  return <span className="marca-github" aria-hidden="true" />;
}

export function SeletorDoGithub({
  projeto,
  aoGerenciar,
  local = 'titulo',
}: {
  projeto: { id: string; nome: string } | null;
  aoGerenciar: () => void;
  /** D-294: na barra de status o botão é um item da barra e a lista abre para cima. */
  local?: 'titulo' | 'status';
}) {
  const [estado, setEstado] = useState<EstadoDasContasDoGithub | null>(null);
  const [aberto, setAberto] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const idDoPopover = useId();

  const atualizar = useCallback(() => void ler().then((r) => r.ok && setEstado(r.valor)).catch(() => undefined), []);

  // A cada 30 s, ao abrir e logo depois de trocar de projeto.
  const projetoId = projeto?.id ?? null;
  useEffect(() => {
    atualizar();
    const depoisDaTroca = setTimeout(atualizar, 1_500);
    const relogio = setInterval(atualizar, 30_000);
    return () => {
      clearTimeout(depoisDaTroca);
      clearInterval(relogio);
    };
  }, [atualizar, projetoId]);
  useEffect(() => {
    if (aberto) atualizar();
  }, [aberto, atualizar]);

  useEffect(() => {
    if (!aberto) return;
    const aoApertarTecla = (evento: KeyboardEvent) => {
      if (evento.key !== 'Escape') return;
      setAberto(false);
      botao.current?.focus();
    };
    const aoClicarFora = (evento: PointerEvent) => {
      if (evento.target instanceof Node && !raiz.current?.contains(evento.target)) setAberto(false);
    };
    document.addEventListener('keydown', aoApertarTecla);
    document.addEventListener('pointerdown', aoClicarFora);
    return () => {
      document.removeEventListener('keydown', aoApertarTecla);
      document.removeEventListener('pointerdown', aoClicarFora);
    };
  }, [aberto]);

  if (estado === null || estado.gh === 'sem-gh') return null;
  // A pasta padrão do `gh` (o primeiro grupo); a conta do perfil do workspace entra com os workspaces.
  const contas = estado.perfis.find((g) => g.perfil === null)?.contas ?? [];
  const ativa = contas.find((c) => c.ativa) ?? null;
  const gerenciar = () => {
    setAberto(false);
    aoGerenciar();
  };

  return (
    <div ref={raiz} className={local === 'status' ? 'seletor-contas seletor-contas--status barra-de-status__item' : 'seletor-contas sem-arrasto'} data-item={local === 'status' ? 'conta-do-github' : undefined}>
      <button
        ref={botao}
        type="button"
        className={local === 'status' ? 'botao-github-status' : 'botao-conta botao-github'}
        aria-haspopup="dialog"
        aria-expanded={aberto}
        aria-controls={aberto ? idDoPopover : undefined}
        aria-label={ativa === null ? T.semConta : T.contaEmUso(ativa.login)}
        onClick={() => (contas.length === 0 ? aoGerenciar() : setAberto((valor) => !valor))}
      >
        <MarcaDoGithub />
        <span className="botao-conta__nome">{ativa === null ? T.conectarGithub : ativa.login}</span>
      </button>

      {aberto && (
        <div id={idDoPopover} className={local === 'status' ? 'popover-contas popover-contas--acima' : 'popover-contas'} role="dialog" aria-label={T.contasDoGithub}>
          <header className="popover-contas__topo">
            <span className="popover-contas__titulo">{T.titulo}</span>
          </header>
          <div className="popover-contas__lista">
            <ul className="popover-contas__contas">
              {contas.map((conta) => (
                <li key={conta.login} className="conta-linha" aria-current={conta.ativa ? 'true' : undefined}>
                  <MarcaDoGithub />
                  <span className="conta-linha__texto">
                    <span className="conta-linha__nome">{conta.login}</span>
                    {!conta.valida && <span className="conta-linha__estado">{T.loginVencido}</span>}
                  </span>
                  <span className="conta-linha__marca" aria-hidden="true">
                    {conta.ativa ? T.emUso : ''}
                  </span>
                </li>
              ))}
            </ul>
            {estado.erro !== null && (
              <p className="popover-github__erro" role="alert">
                {estado.erro}
              </p>
            )}
          </div>
          <footer className="popover-contas__pe">
            <button type="button" className="botao" onClick={gerenciar}>
              {T.gerenciar}
            </button>
          </footer>
        </div>
      )}
    </div>
  );
}
