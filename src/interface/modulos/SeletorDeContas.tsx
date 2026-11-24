import { useEffect, useId, useRef, useState } from 'react';
import { agruparPorProvedor, CONTA_ATIVA_INICIAL, CONTAS, contaPorId, faixaDeUso, formatarReinicio, nomeDaConta, provedorDe, rotuloDaJanela, rotuloDaSemana, type Conta } from './contas-dados';
import { Medidor } from './Medidor';
import './contas.css';

interface PropsDoSeletorDeContas {
  aoGerenciarContas?: () => void;
  aoVerConsumo?: () => void;
}

function Sigla({ conta }: { conta: Conta }) {
  const provedor = provedorDe(conta);
  return (
    <span className="conta-sigla" data-matiz={provedor.matiz} aria-hidden="true">
      {provedor.sigla}
    </span>
  );
}

function LinhaDaConta({ conta, ativa, aoEscolher }: { conta: Conta; ativa: boolean; aoEscolher: (id: string) => void }) {
  return (
    <li>
      <button type="button" className="conta-linha" aria-current={ativa ? 'true' : undefined} onClick={() => aoEscolher(conta.id)}>
        <Sigla conta={conta} />
        <span className="conta-linha__texto">
          <span className="conta-linha__nome">
            {conta.apelido}
            <span className="conta-linha__plano">{conta.plano}</span>
          </span>
          <span className="conta-linha__uso" data-faixa={faixaDeUso(conta.janelaPercentual)}>
            {rotuloDaJanela(conta)} · {formatarReinicio(conta.janelaReiniciaEmMin)}
          </span>
          <Medidor percentual={conta.janelaPercentual} rotulo={`Janela atual de ${nomeDaConta(conta)}`} textoDoValor={rotuloDaJanela(conta)} />
          <span className="conta-linha__semana" data-faixa={faixaDeUso(conta.semanaPercentual)}>
            {rotuloDaSemana(conta)} · {formatarReinicio(conta.semanaReiniciaEmMin)}
          </span>
          <Medidor percentual={conta.semanaPercentual} rotulo={`Limite semanal de ${nomeDaConta(conta)}`} textoDoValor={rotuloDaSemana(conta)} />
        </span>
        <span className="conta-linha__marca" aria-hidden="true">
          {ativa ? 'Ativa' : ''}
        </span>
      </button>
    </li>
  );
}

export function SeletorDeContas({ aoGerenciarContas, aoVerConsumo }: PropsDoSeletorDeContas = {}) {
  const [ativaId, setAtivaId] = useState(CONTA_ATIVA_INICIAL);
  const [aberto, setAberto] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const idDoPopover = useId();
  const ativa = contaPorId(CONTAS, ativaId);
  const faixa = faixaDeUso(ativa.janelaPercentual);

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

  const escolher = (id: string) => {
    setAtivaId(id);
    setAberto(false);
    botao.current?.focus();
  };
  const acionar = (acao?: () => void) => {
    setAberto(false);
    acao?.();
  };

  return (
    <div ref={raiz} className="seletor-contas sem-arrasto">
      <button
        ref={botao}
        type="button"
        className="botao-conta"
        data-faixa={faixa}
        aria-haspopup="dialog"
        aria-expanded={aberto}
        aria-controls={aberto ? idDoPopover : undefined}
        aria-label={`Conta ativa: ${nomeDaConta(ativa)}, ${rotuloDaJanela(ativa)}`}
        onClick={() => setAberto((valor) => !valor)}
      >
        <Sigla conta={ativa} />
        <span className="botao-conta__nome">
          {provedorDe(ativa).nome.split(' ')[0]} · {ativa.apelido}
        </span>
        <span className="botao-conta__medidor">
          <Medidor percentual={ativa.janelaPercentual} rotulo="Uso da janela atual" />
          <span className="botao-conta__percentual">{ativa.janelaPercentual}%</span>
        </span>
      </button>

      {aberto && (
        <div id={idDoPopover} className="popover-contas" role="dialog" aria-label="Contas e consumo">
          <header className="popover-contas__topo">
            <span className="popover-contas__titulo">Contas</span>
            <span className="painel-modulo__exemplo">exemplo</span>
          </header>
          <div className="popover-contas__lista">
            {agruparPorProvedor(CONTAS).map(({ provedor, contas }) => (
              <section key={provedor.id} className="popover-contas__grupo" aria-label={provedor.nome}>
                <h2 className="popover-contas__provedor">{provedor.nome}</h2>
                <ul className="popover-contas__contas">
                  {contas.map((conta) => (
                    <LinhaDaConta key={conta.id} conta={conta} ativa={conta.id === ativaId} aoEscolher={escolher} />
                  ))}
                </ul>
              </section>
            ))}
          </div>
          <footer className="popover-contas__pe">
            <button type="button" className="botao" onClick={() => acionar(aoGerenciarContas)}>
              Gerenciar contas…
            </button>
            <button type="button" className="botao" onClick={() => acionar(aoVerConsumo)}>
              Ver consumo
            </button>
          </footer>
        </div>
      )}
    </div>
  );
}
