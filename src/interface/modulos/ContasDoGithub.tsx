// D-281: as contas do GitHub na tela de Contas. São as contas logadas no `gh`: a ativa, trocar, conectar pelo navegador
// (com o código de uso único na tela), sair, e a conta de cada projeto aberto. O Mimic não guarda token.
import { useCallback, useEffect, useState } from 'react';
import type { EstadoDasContasDoGithub } from '../../compartilhado/canais-github';
import { useEstadoDaLoja } from '../estado/usar-loja';

type Resposta<T> = { ok: true; valor: T } | { ok: false; erro: { codigo: string; mensagem: string } };
type Acao = { acao: 'trocar' | 'sair'; login: string } | { acao: 'conectar' | 'cancelar' };

const ler = () => window.mimic.github.contas({}) as Promise<Resposta<EstadoDasContasDoGithub>>;
const agir = (acao: Acao) => window.mimic.github.agir(acao) as Promise<Resposta<null>>;
const escolher = (projetoId: string, login: string | null) => window.mimic.github.contaDoProjeto({ projetoId, login }) as Promise<Resposta<null>>;

/** Lê de novo a cada 2 s enquanto um login está aberto no navegador; senão, a cada 30 s. */
export function ContasDoGithub() {
  const [estado, setEstado] = useState<EstadoDasContasDoGithub | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [saindo, setSaindo] = useState<string | null>(null);
  const { projetos } = useEstadoDaLoja().projetos;

  const atualizar = useCallback(() => void ler().then((r) => r.ok && setEstado(r.valor)).catch(() => undefined), []);
  const conectando = estado?.conectando != null;
  useEffect(() => {
    atualizar();
    const relogio = setInterval(atualizar, conectando ? 2_000 : 30_000);
    return () => clearInterval(relogio);
  }, [atualizar, conectando]);

  const fazer = (acao: Acao) => {
    setOcupado(true);
    void agir(acao)
      .then(atualizar)
      .finally(() => setOcupado(false));
  };

  if (estado === null) return null;
  const contas = estado.contas;

  return (
    <section className="bloco-consumo contas-consumo" aria-label="GitHub">
      <h2 className="bloco-consumo__titulo">GitHub</h2>
      {estado.gh === 'sem-gh' ? (
        <p className="tela-consumo__nota">O Mimic usa as contas do GitHub CLI (gh). Instale o gh para ver, trocar e conectar contas do GitHub aqui.</p>
      ) : (
        <>
          <p className="tela-consumo__nota">As contas logadas no gh. A ativa é a que o gh e o git (quando usa o gh como credencial) usam agora. Escolhendo a conta de um projeto, o Mimic troca para ela quando você abre o projeto.</p>
          {contas.length === 0 ? (
            <p className="tela-consumo__vazio">Nenhuma conta do GitHub no gh ainda.</p>
          ) : (
            <ul className="contas-consumo__lista">
              {contas.map((conta) => (
                <li key={conta.login} className="conta-consumo conta-github" data-ativa={conta.ativa ? 'true' : undefined}>
                  <div className="conta-consumo__identidade">
                    <span className="conta-consumo__nomes">
                      <span className="conta-consumo__nome">
                        {conta.login}
                        {conta.ativa && <span className="conta-consumo__selo conta-consumo__selo--ativa">ativa</span>}
                        {!conta.valida && <span className="conta-consumo__selo">entre de novo</span>}
                      </span>
                    </span>
                  </div>
                  <div className="tela-consumo__botoes">
                    {!conta.ativa && (
                      <button type="button" className="botao" disabled={ocupado} onClick={() => fazer({ acao: 'trocar', login: conta.login })}>
                        Usar esta
                      </button>
                    )}
                    {saindo === conta.login ? (
                      <>
                        <button
                          type="button"
                          className="botao botao--perigo"
                          disabled={ocupado}
                          onClick={() => {
                            setSaindo(null);
                            fazer({ acao: 'sair', login: conta.login });
                          }}
                        >
                          Sair desta conta
                        </button>
                        <button type="button" className="botao" onClick={() => setSaindo(null)}>
                          Manter
                        </button>
                      </>
                    ) : (
                      <button type="button" className="botao" disabled={ocupado} onClick={() => setSaindo(conta.login)}>
                        Sair
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}

          {estado.conectando ? (
            <div className="conta-github__login" role="status">
              {estado.conectando.codigo === '' ? (
                <p className="tela-consumo__nota">Abrindo o login do GitHub…</p>
              ) : (
                <p className="tela-consumo__nota">
                  No navegador, em {estado.conectando.endereco}, cole o código <strong className="conta-github__codigo">{estado.conectando.codigo}</strong> (ele já está copiado) e autorize. A conta aparece aqui sozinha.
                </p>
              )}
              <button type="button" className="botao" onClick={() => fazer({ acao: 'cancelar' })}>
                Cancelar
              </button>
            </div>
          ) : (
            <div className="tela-consumo__ferramentas">
              <button type="button" className="filtro-consumo" disabled={ocupado} onClick={() => fazer({ acao: 'conectar' })}>
                + Conectar conta do GitHub
              </button>
            </div>
          )}

          {contas.length > 0 && projetos.length > 0 && (
            <div className="conta-github__projetos">
              <h3 className="conta-github__subtitulo">Conta de cada projeto</h3>
              <ul className="conta-github__lista">
                {projetos.map((projeto) => (
                  <li key={projeto.id} className="conta-github__projeto">
                    <label className="conta-github__rotulo" htmlFor={`github-${projeto.id}`}>
                      {projeto.nome}
                    </label>
                    <select
                      id={`github-${projeto.id}`}
                      className="conta-github__escolha"
                      value={estado.projetos[projeto.id] ?? ''}
                      onChange={(evento) => void escolher(projeto.id, evento.target.value === '' ? null : evento.target.value).then(atualizar)}
                    >
                      <option value="">A ativa no gh (não troca)</option>
                      {contas.map((conta) => (
                        <option key={conta.login} value={conta.login}>
                          {conta.login}
                        </option>
                      ))}
                    </select>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
      {estado.erro !== null && (
        <p className="tela-consumo__aviso" role="alert">
          {estado.erro}
        </p>
      )}
    </section>
  );
}
