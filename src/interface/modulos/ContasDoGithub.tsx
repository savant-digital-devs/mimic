// D-281, F-17: as contas do GitHub na tela de Contas, por pasta do `gh`: a padrão e a de cada perfil do git com `ghdir`. Em
// cada uma, as contas logadas, conectar pelo navegador (com o código de uso único na tela) e sair. Sem troca de conta e sem
// conta por projeto: a conta de cada projeto é a da pasta do perfil do workspace. O Mimic não guarda token.
import { useCallback, useEffect, useState } from 'react';
import type { EstadoDasContasDoGithub } from '../../compartilhado/canais-github';

type Resposta<T> = { ok: true; valor: T } | { ok: false; erro: { codigo: string; mensagem: string } };
type Acao = { acao: 'sair'; perfil: string | null; login: string } | { acao: 'conectar'; perfil: string | null } | { acao: 'cancelar' };

const ler = () => window.mimic.github.contas({}) as Promise<Resposta<EstadoDasContasDoGithub>>;
const agir = (acao: Acao) => window.mimic.github.agir(acao) as Promise<Resposta<null>>;

const chaveDe = (perfil: string | null, login = '') => `${perfil ?? ''}\u0000${login}`;

/** Lê de novo a cada 2 s enquanto um login está aberto no navegador; senão, a cada 30 s. */
export function ContasDoGithub() {
  const [estado, setEstado] = useState<EstadoDasContasDoGithub | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [saindo, setSaindo] = useState<string | null>(null);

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

  return (
    <section className="bloco-consumo contas-consumo" aria-label="GitHub">
      <h2 className="bloco-consumo__titulo">GitHub</h2>
      {estado.gh === 'sem-gh' ? (
        <p className="tela-consumo__nota">O Mimic usa as contas do GitHub CLI (gh). Instale o gh para ver e conectar contas do GitHub aqui.</p>
      ) : (
        <>
          <p className="tela-consumo__nota">As contas logadas no gh, pela pasta do gh de cada perfil do git. Cada workspace usa a conta da pasta do perfil dele, sem trocar a conta dos outros.</p>
          {estado.perfis.map((grupo) => {
            const titulo = grupo.perfil === null ? 'Pasta padrão do gh' : `Perfil ${grupo.perfil}`;
            const esteConectando = estado.conectando !== null && estado.conectando.perfil === grupo.perfil ? estado.conectando : null;
            return (
              <div key={chaveDe(grupo.perfil)} className="conta-github__projetos" role="group" aria-label={titulo}>
                <h3 className="conta-github__subtitulo">{titulo}</h3>
                {grupo.contas.length === 0 ? (
                  <p className="tela-consumo__vazio">Nenhuma conta do GitHub nesta pasta ainda.</p>
                ) : (
                  <ul className="contas-consumo__lista">
                    {grupo.contas.map((conta) => (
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
                          {saindo === chaveDe(grupo.perfil, conta.login) ? (
                            <>
                              <button
                                type="button"
                                className="botao botao--perigo"
                                disabled={ocupado}
                                onClick={() => {
                                  setSaindo(null);
                                  fazer({ acao: 'sair', perfil: grupo.perfil, login: conta.login });
                                }}
                              >
                                Sair desta conta
                              </button>
                              <button type="button" className="botao" onClick={() => setSaindo(null)}>
                                Manter
                              </button>
                            </>
                          ) : (
                            <button type="button" className="botao" disabled={ocupado} onClick={() => setSaindo(chaveDe(grupo.perfil, conta.login))}>
                              Sair
                            </button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
                {esteConectando ? (
                  <div className="conta-github__login" role="status">
                    {esteConectando.codigo === '' ? (
                      <p className="tela-consumo__nota">Abrindo o login do GitHub…</p>
                    ) : (
                      <p className="tela-consumo__nota">
                        No navegador, em {esteConectando.endereco}, cole o código <strong className="conta-github__codigo">{esteConectando.codigo}</strong> e autorize. A conta aparece aqui sozinha.
                      </p>
                    )}
                    <button type="button" className="botao" onClick={() => fazer({ acao: 'cancelar' })}>
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <div className="tela-consumo__ferramentas">
                    <button type="button" className="filtro-consumo" disabled={ocupado || conectando} onClick={() => fazer({ acao: 'conectar', perfil: grupo.perfil })}>
                      + Conectar conta do GitHub
                    </button>
                  </div>
                )}
              </div>
            );
          })}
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
