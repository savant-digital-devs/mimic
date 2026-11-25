import { useEffect, useId, useRef, useState } from 'react';
import {
  agruparPorProvedor,
  contaDaBarra,
  faixaDeUso,
  formatarReinicio,
  limitarPercentual,
  nomeDaConta,
  provedorDe,
  rotuloDaSemana,
  rotuloDaSessao,
  textoDoEstado,
  type SituacaoDaConta,
} from './contas-dados';
import { Medidor } from './Medidor';
import { usarAgora, usarContas } from './usar-contas';
import './contas.css';

interface PropsDoSeletorDeContas {
  aoGerenciarContas?: () => void;
}

function Sigla({ conta }: { conta: Pick<SituacaoDaConta, 'provedor'> }) {
  const provedor = provedorDe(conta);
  return (
    <span className="conta-sigla" data-matiz={provedor.matiz} aria-hidden="true">
      {provedor.sigla}
    </span>
  );
}

function LinhaDaConta({ conta, agora, aoEscolher }: { conta: SituacaoDaConta; agora: number; aoEscolher: (conta: SituacaoDaConta) => void }) {
  const estado = textoDoEstado(conta);
  return (
    <li>
      <button type="button" className="conta-linha" aria-current={conta.ativa ? 'true' : undefined} onClick={() => aoEscolher(conta)}>
        <Sigla conta={conta} />
        <span className="conta-linha__texto">
          <span className="conta-linha__nome">
            {conta.apelido}
            {conta.plano !== null && <span className="conta-linha__plano">{conta.plano}</span>}
          </span>
          {conta.email !== null && <span className="conta-linha__email">{conta.email}</span>}
          {conta.sessao !== null && (
            <>
              <span className="conta-linha__uso" data-faixa={faixaDeUso(conta.sessao.percentual)}>
                {[rotuloDaSessao(conta.sessao), formatarReinicio(conta.sessao.reiniciaEm, agora)].filter(Boolean).join(' · ')}
              </span>
              <Medidor percentual={conta.sessao.percentual} rotulo={`Sessão atual de ${nomeDaConta(conta)}`} textoDoValor={rotuloDaSessao(conta.sessao)} />
            </>
          )}
          {conta.semana !== null && (
            <>
              <span className="conta-linha__semana" data-faixa={faixaDeUso(conta.semana.percentual)}>
                {[rotuloDaSemana(conta.semana), formatarReinicio(conta.semana.reiniciaEm, agora)].filter(Boolean).join(' · ')}
              </span>
              <Medidor percentual={conta.semana.percentual} rotulo={`Limite semanal de ${nomeDaConta(conta)}`} textoDoValor={rotuloDaSemana(conta.semana)} />
            </>
          )}
          {estado !== '' && <span className="conta-linha__estado">{estado}</span>}
        </span>
        <span className="conta-linha__marca" aria-hidden="true">
          {conta.ativa ? 'Em uso' : ''}
        </span>
      </button>
    </li>
  );
}

export function SeletorDeContas({ aoGerenciarContas }: PropsDoSeletorDeContas = {}) {
  const { contas, carregando, atualizando, fonte } = usarContas();
  const agora = usarAgora();
  const [aberto, setAberto] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const idDoPopover = useId();
  const principal = contaDaBarra(contas);
  const percentual = principal?.sessao ? limitarPercentual(principal.sessao.percentual) : null;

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

  const escolher = (conta: SituacaoDaConta) => {
    if (!conta.ativa) void fonte.alterar({ id: conta.id, acao: 'ativar' });
    setAberto(false);
    botao.current?.focus();
  };
  const gerenciar = () => {
    setAberto(false);
    aoGerenciarContas?.();
  };

  if (carregando) return null;

  return (
    <div ref={raiz} className="seletor-contas sem-arrasto">
      <button
        ref={botao}
        type="button"
        className="botao-conta"
        data-faixa={percentual === null ? 'ok' : faixaDeUso(percentual)}
        aria-haspopup="dialog"
        aria-expanded={aberto}
        aria-controls={aberto ? idDoPopover : undefined}
        aria-label={principal === null ? 'Contas de IA: nenhuma conectada' : `Conta em uso: ${nomeDaConta(principal)}${principal.sessao ? `, ${rotuloDaSessao(principal.sessao)}` : ''}`}
        onClick={() => (principal === null ? aoGerenciarContas?.() : setAberto((valor) => !valor))}
      >
        {principal === null ? (
          <span className="botao-conta__nome">Conectar conta de IA</span>
        ) : (
          <>
            <Sigla conta={principal} />
            <span className="botao-conta__nome">
              {provedorDe(principal).nome} · {principal.apelido}
            </span>
            {percentual !== null && (
              <span className="botao-conta__medidor">
                <Medidor percentual={percentual} rotulo="Uso da sessão atual" />
                <span className="botao-conta__percentual">{percentual}%</span>
              </span>
            )}
          </>
        )}
      </button>

      {aberto && (
        <div id={idDoPopover} className="popover-contas" role="dialog" aria-label="Contas de IA">
          <header className="popover-contas__topo">
            <span className="popover-contas__titulo">Contas</span>
            <button type="button" className="botao botao--compacto" disabled={atualizando} onClick={() => void fonte.atualizar()}>
              {atualizando ? 'Atualizando…' : 'Atualizar'}
            </button>
          </header>
          <div className="popover-contas__lista">
            {agruparPorProvedor(contas).map(({ provedor, contas: doProvedor }) => (
              <section key={provedor.id} className="popover-contas__grupo" aria-label={provedor.nome}>
                <h2 className="popover-contas__provedor">{provedor.nome}</h2>
                <ul className="popover-contas__contas">
                  {doProvedor.map((conta) => (
                    <LinhaDaConta key={conta.id} conta={conta} agora={agora} aoEscolher={escolher} />
                  ))}
                </ul>
              </section>
            ))}
          </div>
          <footer className="popover-contas__pe">
            <span className="popover-contas__dica">Clique numa conta para o Kaiser usar.</span>
            <button type="button" className="botao" onClick={gerenciar}>
              Gerenciar contas…
            </button>
          </footer>
        </div>
      )}
    </div>
  );
}
