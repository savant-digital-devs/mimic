import { useState, type FormEvent } from 'react';
import { LIMITE_DO_APELIDO } from '../../compartilhado/contas/limites';
import {
  agruparPorProvedor,
  apelidoSugerido,
  faixaDeUso,
  formatarLeitura,
  formatarReinicio,
  nomeDaConta,
  PROVEDORES,
  provedorDe,
  rotuloDaSemana,
  rotuloDaSessao,
  rotuloDoModelo,
  textoDoEstado,
  type IdDoProvedor,
  type SituacaoDaConta,
} from './contas-dados';
import { Medidor } from './Medidor';
import { LogoDoProvedor } from './LogoDoProvedor';
import { ContasDoGithub } from './ContasDoGithub';
import { moduloAtivo } from './modulos';
import { usarAgora, usarContas, type FonteDasContas } from './usar-contas';
import './contas.css';

function LinhaDoLimite({ titulo, texto, percentual, reinicio, rotulo }: { titulo: string; texto: string; percentual: number; reinicio: string; rotulo: string }) {
  return (
    <div className="conta-consumo__limite">
      <span className="conta-consumo__limite-titulo">{titulo}</span>
      <span className="conta-consumo__texto" data-faixa={faixaDeUso(percentual)}>
        {[texto, reinicio].filter(Boolean).join(' · ')}
      </span>
      <Medidor percentual={percentual} rotulo={rotulo} textoDoValor={texto} />
    </div>
  );
}

function FormularioDoApelido({ inicial, rotuloDoBotao, aoConfirmar, aoCancelar }: { inicial: string; rotuloDoBotao: string; aoConfirmar: (apelido: string) => void; aoCancelar: () => void }) {
  const [apelido, setApelido] = useState(inicial);
  const valido = apelido.trim().length > 0;
  const enviar = (evento: FormEvent) => {
    evento.preventDefault();
    if (valido) aoConfirmar(apelido.trim());
  };
  return (
    <form className="formulario-conta" onSubmit={enviar}>
      <label className="formulario-conta__rotulo">
        Apelido
        <input className="formulario-conta__campo" value={apelido} maxLength={LIMITE_DO_APELIDO} autoFocus onChange={(e) => setApelido(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && aoCancelar()} />
      </label>
      <button type="submit" className="botao botao--primario" disabled={!valido}>
        {rotuloDoBotao}
      </button>
      <button type="button" className="botao" onClick={aoCancelar}>
        Cancelar
      </button>
    </form>
  );
}

function CartaoDaConta({ conta, agora, fonte }: { conta: SituacaoDaConta; agora: number; fonte: FonteDasContas }) {
  const [renomeando, setRenomeando] = useState(false);
  const [confirmandoRemocao, setConfirmandoRemocao] = useState(false);
  const provedor = provedorDe(conta);
  const estado = textoDoEstado(conta);
  const leitura = formatarLeitura(conta.lidoEm, agora);
  const podeEntrar = conta.estado === 'sem-login' || conta.estado === 'expirada';

  return (
    <li className="conta-consumo" data-ativa={conta.ativa ? 'true' : undefined}>
      <div className="conta-consumo__identidade">
        <LogoDoProvedor provedor={provedor.id} />
        <span className="conta-consumo__nomes">
          <span className="conta-consumo__nome">
            {conta.apelido}
            {conta.plano !== null && <span className="conta-linha__plano">{conta.plano}</span>}
            {conta.padrao && <span className="conta-consumo__selo">do sistema</span>}
            {conta.ativa && <span className="conta-consumo__selo conta-consumo__selo--ativa">em uso pelo Kaiser</span>}
          </span>
          <span className="conta-consumo__plano">{conta.email ?? (conta.estado === 'conectando' ? 'entrando…' : 'sem e-mail')}</span>
        </span>
      </div>

      {estado !== '' && (
        <p className="conta-consumo__estado" data-estado={conta.estado}>
          {estado}
        </p>
      )}

      {(conta.sessao !== null || conta.semana !== null) && (
        <div className="conta-consumo__limites">
          {conta.sessao !== null && (
            <LinhaDoLimite titulo="Sessão atual" texto={rotuloDaSessao(conta.sessao)} percentual={conta.sessao.percentual} reinicio={formatarReinicio(conta.sessao.reiniciaEm, agora)} rotulo={`Sessão atual de ${nomeDaConta(conta)}`} />
          )}
          {conta.semana !== null && (
            <LinhaDoLimite titulo="Semana" texto={rotuloDaSemana(conta.semana)} percentual={conta.semana.percentual} reinicio={formatarReinicio(conta.semana.reiniciaEm, agora)} rotulo={`Limite semanal de ${nomeDaConta(conta)}`} />
          )}
          {conta.semanaDoModelo !== null && (
            <LinhaDoLimite
              titulo={`Semana · ${conta.semanaDoModelo.modelo}`}
              texto={rotuloDoModelo(conta.semanaDoModelo)}
              percentual={conta.semanaDoModelo.percentual}
              reinicio={formatarReinicio(conta.semanaDoModelo.reiniciaEm, agora)}
              rotulo={`Limite semanal do ${conta.semanaDoModelo.modelo} de ${nomeDaConta(conta)}`}
            />
          )}
        </div>
      )}

      {renomeando ? (
        <FormularioDoApelido
          inicial={conta.apelido}
          rotuloDoBotao="Salvar"
          aoCancelar={() => setRenomeando(false)}
          aoConfirmar={(apelido) => {
            setRenomeando(false);
            void fonte.alterar({ id: conta.id, acao: 'renomear', apelido });
          }}
        />
      ) : (
        <div className="conta-consumo__acoes">
          {leitura !== '' && <span className="conta-consumo__leitura">{leitura}</span>}
          {!conta.ativa && (
            <button type="button" className="botao" onClick={() => void fonte.alterar({ id: conta.id, acao: 'ativar' })}>
              Usar no Kaiser
            </button>
          )}
          {podeEntrar && (
            <button type="button" className="botao botao--primario" onClick={() => void fonte.alterar({ id: conta.id, acao: 'entrar' })}>
              {conta.estado === 'expirada' ? 'Entrar de novo' : 'Entrar'}
            </button>
          )}
          <button type="button" className="botao" onClick={() => setRenomeando(true)}>
            Renomear
          </button>
          {!conta.padrao &&
            (confirmandoRemocao ? (
              <>
                <button type="button" className="botao botao--perigo" onClick={() => void fonte.alterar({ id: conta.id, acao: 'remover' })}>
                  {conta.estado === 'conectando' ? 'Cancelar o login e remover' : 'Remover e sair da conta'}
                </button>
                <button type="button" className="botao" onClick={() => setConfirmandoRemocao(false)}>
                  Manter
                </button>
              </>
            ) : (
              <button type="button" className="botao" onClick={() => setConfirmandoRemocao(true)}>
                Remover
              </button>
            ))}
        </div>
      )}
    </li>
  );
}

export function TelaDeConsumo() {
  const { contas, carregando, atualizando, aviso, fonte } = usarContas();
  const agora = usarAgora();
  const [conectando, setConectando] = useState<IdDoProvedor | null>(null);

  return (
    <section className="tela-consumo" aria-label="Contas e consumo">
      <div className="tela-consumo__miolo">
        <header className="tela-consumo__cabecalho">
          <div className="tela-consumo__titulos">
            <h1 className="tela-consumo__titulo">Contas e consumo</h1>
            <p className="tela-consumo__subtitulo">O plano e os limites de uso de cada conta do Claude Code e do Codex, lidos do próprio provedor. O Kaiser usa a conta marcada como em uso.</p>
          </div>
          <div className="tela-consumo__botoes">
            <button type="button" className="botao" disabled={atualizando || carregando} onClick={() => void fonte.atualizar()}>
              {atualizando ? 'Atualizando…' : 'Atualizar'}
            </button>
            <button type="button" className="botao" onClick={() => moduloAtivo.definir('arquivos')}>
              Fechar
            </button>
          </div>
        </header>

        <div className="tela-consumo__ferramentas" role="group" aria-label="Conectar conta">
          {PROVEDORES.map((provedor) => (
            <button key={provedor.id} type="button" className="filtro-consumo" aria-pressed={conectando === provedor.id} onClick={() => setConectando((atual) => (atual === provedor.id ? null : provedor.id))}>
              + Conectar conta do {provedor.nome}
            </button>
          ))}
        </div>

        {conectando !== null && (
          <div className="bloco-consumo">
            <p className="tela-consumo__nota">
              O Mimic cria uma pasta só para esta conta e abre o login do {provedorDe({ provedor: conectando }).programa} no navegador. Entre com a conta que quiser; a conta do sistema não muda.
            </p>
            <FormularioDoApelido
              key={conectando}
              inicial={apelidoSugerido(contas, conectando)}
              rotuloDoBotao="Abrir o login"
              aoCancelar={() => setConectando(null)}
              aoConfirmar={(apelido) => {
                const provedor = conectando;
                setConectando(null);
                void fonte.conectar(provedor, apelido);
              }}
            />
          </div>
        )}

        {aviso !== null && (
          <p className="tela-consumo__aviso" role="alert">
            {aviso}
          </p>
        )}

        {carregando ? (
          <p className="tela-consumo__vazio">Lendo as contas…</p>
        ) : contas.length === 0 ? (
          <p className="tela-consumo__vazio">Nenhuma conta ainda. Entre no Claude Code ou no Codex pelo terminal, ou conecte uma conta aqui.</p>
        ) : (
          agruparPorProvedor(contas).map(({ provedor, contas: doProvedor }) => (
            <section key={provedor.id} className="bloco-consumo contas-consumo" aria-label={provedor.nome}>
              <h2 className="bloco-consumo__titulo">{provedor.nome}</h2>
              <ul className="contas-consumo__lista">
                {doProvedor.map((conta) => (
                  <CartaoDaConta key={conta.id} conta={conta} agora={agora} fonte={fonte} />
                ))}
              </ul>
            </section>
          ))
        )}

        <ContasDoGithub />

        <p className="tela-consumo__nota">Os limites são os mesmos que o /usage do Claude Code e o /status do Codex mostram, lidos no máximo uma vez por minuto. Nenhum token sai do computador para outro lugar.</p>
      </div>
    </section>
  );
}
