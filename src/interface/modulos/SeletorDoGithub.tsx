// D-285: as contas do GitHub à mão (D-294: na barra de status, ao lado da branch): a conta ativa do `gh`, trocar por um clique,
// a conta do projeto aberto e o caminho para a seção GitHub de Contas e consumo (conectar, sair, a conta de cada projeto).
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { EstadoDasContasDoGithub } from '../../compartilhado/canais-github';
import './contas.css';

type Resposta<T> = { ok: true; valor: T } | { ok: false; erro: { codigo: string; mensagem: string } };

const ler = () => window.mimic.github.contas({}) as Promise<Resposta<EstadoDasContasDoGithub>>;
const trocar = (login: string) => window.mimic.github.agir({ acao: 'trocar', login }) as Promise<Resposta<null>>;
const escolher = (projetoId: string, login: string | null) => window.mimic.github.contaDoProjeto({ projetoId, login }) as Promise<Resposta<null>>;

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
  const [ocupado, setOcupado] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const idDoPopover = useId();

  const atualizar = useCallback(() => void ler().then((r) => r.ok && setEstado(r.valor)).catch(() => undefined), []);

  // A cada 30 s, ao abrir e logo depois de trocar de projeto (o Mimic pode ter trocado a conta ativa pela do projeto).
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
  const ativa = estado.contas.find((c) => c.ativa) ?? null;
  const doProjeto = projetoId === null ? undefined : estado.projetos[projetoId];

  const usar = (login: string) => {
    setOcupado(true);
    void trocar(login)
      .then(atualizar)
      .finally(() => setOcupado(false));
  };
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
        aria-label={ativa === null ? 'GitHub: nenhuma conta conectada' : `Conta do GitHub em uso: ${ativa.login}`}
        onClick={() => (estado.contas.length === 0 ? aoGerenciar() : setAberto((valor) => !valor))}
      >
        <MarcaDoGithub />
        <span className="botao-conta__nome">{ativa === null ? 'Conectar GitHub' : ativa.login}</span>
      </button>

      {aberto && (
        <div id={idDoPopover} className={local === 'status' ? 'popover-contas popover-contas--acima' : 'popover-contas'} role="dialog" aria-label="Contas do GitHub">
          <header className="popover-contas__topo">
            <span className="popover-contas__titulo">GitHub</span>
          </header>
          <div className="popover-contas__lista">
            <ul className="popover-contas__contas">
              {estado.contas.map((conta) => (
                <li key={conta.login}>
                  <button type="button" className="conta-linha" aria-current={conta.ativa ? 'true' : undefined} disabled={ocupado} onClick={() => !conta.ativa && usar(conta.login)}>
                    <MarcaDoGithub />
                    <span className="conta-linha__texto">
                      <span className="conta-linha__nome">{conta.login}</span>
                      {!conta.valida && <span className="conta-linha__estado">Login vencido: entre de novo em Gerenciar contas</span>}
                    </span>
                    <span className="conta-linha__marca" aria-hidden="true">
                      {conta.ativa ? 'Em uso' : ''}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {projeto !== null && (
              <label className="popover-github__projeto">
                <span className="popover-github__rotulo">Conta do projeto {projeto.nome}</span>
                <select
                  className="conta-github__escolha"
                  value={doProjeto ?? ''}
                  onChange={(evento) => {
                    const login = evento.target.value === '' ? null : evento.target.value;
                    void escolher(projeto.id, login).then(() => (login !== null && login !== ativa?.login ? usar(login) : atualizar()));
                  }}
                >
                  <option value="">Não trocar (usa a ativa)</option>
                  {estado.contas.map((conta) => (
                    <option key={conta.login} value={conta.login}>
                      {conta.login}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {estado.erro !== null && (
              <p className="popover-github__erro" role="alert">
                {estado.erro}
              </p>
            )}
          </div>
          <footer className="popover-contas__pe">
            <span className="popover-contas__dica">Clique numa conta para usar.</span>
            <button type="button" className="botao" onClick={gerenciar}>
              Gerenciar contas…
            </button>
          </footer>
        </div>
      )}
    </div>
  );
}
