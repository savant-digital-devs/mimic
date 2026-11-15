import { useId, useRef, useState, useSyncExternalStore, type ClipboardEvent, type FormEvent } from 'react';
import { formatoDeTokenValido, limparToken, LIMITE_DO_TOKEN, type ResultadoDoToken } from '../../compartilhado/contexto/contrato';
import {
  CANCELAR,
  CLICKUP_DEMOROU,
  limiteDePedidosDoToken,
  MARCA_DE_OBRIGATORIO,
  RESPOSTA_INESPERADA_DO_CLICKUP,
  SALVAR,
  SEM_CONEXAO_COM_O_CLICKUP,
  TOKEN_APOIO,
  TOKEN_DO_CLICKUP,
  TOKEN_FORMATO_INVALIDO,
  TOKEN_NAO_GUARDADO,
  TOKEN_PESSOAL_DO_CLICKUP,
  TOKEN_RECUSADO_AGORA,
  TOKEN_SEM_PROTECAO,
} from '../../compartilhado/textos';
import { Dialogo } from '../comum/Dialogo';
import { useDepoisDe } from '../comum/usar-depois-de';
import { estadoDoContexto } from './fonte-do-contexto';
import '../projetos/configuracoes-do-projeto.css';

/** A mensagem de cada desfecho que não é "guardado". Nenhuma leva o token nem texto vindo do ClickUp (CA-16.13). */
function mensagemDoResultado(resultado: Exclude<ResultadoDoToken, 'guardado'>, esperaS: number | null): string {
  switch (resultado) {
    case 'formato':
      return TOKEN_FORMATO_INVALIDO;
    case 'recusado':
      return TOKEN_RECUSADO_AGORA;
    case 'sem-conexao':
      return SEM_CONEXAO_COM_O_CLICKUP;
    case 'limite':
      return limiteDePedidosDoToken(esperaS ?? 60);
    case 'demorou':
      return CLICKUP_DEMOROU;
    case 'inesperada':
      return RESPOSTA_INESPERADA_DO_CLICKUP;
    case 'sem-protecao':
      return TOKEN_SEM_PROTECAO;
    case 'falha-ao-guardar':
      return TOKEN_NAO_GUARDADO;
  }
}

/**
 * O diálogo do token do ClickUp (R-16.6; tela "Painel sem conexão e pedido do token" do mockup): o campo "Token pessoal do
 * ClickUp", do tipo senha, sem preenchimento automático, com os espaços tirados ao colar e o formato conferido antes de
 * enviar. O token vive só no estado deste componente enquanto o diálogo está aberto: vai uma vez ao principal, por um canal
 * só de escrita, e some daqui ao fechar — não entra em loja, em armazenamento do navegador nem na recuperação de F-13 (não é
 * aba). Só abre por gesto da pessoa ("Informar token", "Trocar token"): nunca sozinho (CA-16.5).
 */
function Aberto({ aoFechar }: { aoFechar(): void }) {
  const id = useId();
  const idDoApoio = useId();
  const idDoErro = useId();
  const campo = useRef<HTMLInputElement>(null);
  const origem = useRef(document.activeElement instanceof HTMLElement ? document.activeElement : null);
  const [token, setToken] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const girando = useDepoisDe(enviando, 200);

  const aoColar = (evento: ClipboardEvent<HTMLInputElement>) => {
    // Espaços e quebras de linha saem do que é colado (R-16.6); o resto entra como veio, para o formato ser conferido.
    evento.preventDefault();
    setToken(limparToken(evento.clipboardData.getData('text/plain')).slice(0, LIMITE_DO_TOKEN));
    setErro(null);
  };

  const enviar = (evento: FormEvent) => {
    evento.preventDefault();
    if (enviando) return;
    const limpo = limparToken(token);
    if (!formatoDeTokenValido(limpo)) {
      setErro(TOKEN_FORMATO_INVALIDO);
      campo.current?.focus();
      return;
    }
    setEnviando(true);
    void estadoDoContexto()
      .porta.guardarToken({ token: limpo })
      .then(
        (resposta) => {
          if (resposta.ok && resposta.valor.resultado === 'guardado') return aoFechar();
          setErro(resposta.ok ? mensagemDoResultado(resposta.valor.resultado as Exclude<ResultadoDoToken, 'guardado'>, resposta.valor.esperaS) : TOKEN_NAO_GUARDADO);
          campo.current?.focus();
        },
        () => setErro(TOKEN_NAO_GUARDADO),
      )
      .finally(() => setEnviando(false));
  };

  return (
    <Dialogo titulo={TOKEN_DO_CLICKUP} focoInicial={campo} devolverFocoA={() => origem.current} aoFechar={aoFechar}>
      <form className="dialogo-do-token" onSubmit={enviar} autoComplete="off" data-parte="dialogo-do-token">
        <div className="configuracoes__campo">
          <label htmlFor={id} className="configuracoes__rotulo">
            {TOKEN_PESSOAL_DO_CLICKUP} <span aria-hidden="true">{MARCA_DE_OBRIGATORIO}</span>
          </label>
          <span className="configuracoes__entrada" data-invalido={erro !== null || undefined}>
            <input
              ref={campo}
              id={id}
              type="password"
              className="configuracoes__texto"
              value={token}
              maxLength={LIMITE_DO_TOKEN}
              // Sem preenchimento automático nem gerenciador de senhas (R-16.6).
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              data-lpignore="true"
              data-1p-ignore="true"
              aria-required="true"
              aria-invalid={erro !== null || undefined}
              aria-describedby={`${idDoApoio} ${idDoErro}`}
              onPaste={aoColar}
              onChange={(evento) => {
                setToken(evento.target.value);
                if (erro !== null) setErro(null);
              }}
            />
          </span>
          <p id={idDoApoio} className="dialogo__motivo">
            {TOKEN_APOIO}
          </p>
          <p id={idDoErro} className="configuracoes__erro" aria-live="assertive">
            {erro}
          </p>
        </div>
        <div className="dialogo__acoes">
          <button type="button" className="botao" onClick={aoFechar}>
            {CANCELAR}
          </button>
          <button type="submit" className="botao botao--primario" aria-disabled={enviando}>
            {girando && <span className="indicador" aria-hidden="true" />}
            {SALVAR}
          </button>
        </div>
      </form>
    </Dialogo>
  );
}

/** O diálogo único do token, montado na casca: aparece quando alguém o pede ao armazém do contexto. */
export function DialogoDoToken() {
  const armazem = estadoDoContexto();
  const aberto = useSyncExternalStore(armazem.assinar, armazem.dialogoDoToken);
  return aberto ? <Aberto aoFechar={() => armazem.fecharDialogoDoToken()} /> : null;
}
