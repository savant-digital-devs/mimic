import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent } from 'react';
import type { AlteracaoDoGit, DetalhesDoGit } from '../../compartilhado/git/detalhes';
import { abrirArquivo } from '../editor/abrir-arquivo';
import type { ProjetoNaBarra } from '../estado/contrato';
import { useLoja } from '../estado/usar-loja';
import { mandarAoKaiser } from '../kaiser/conversas';
import { entreAspas, rodarNoTerminal, textoSeguro } from '../terminal/comando-no-terminal';
import { estadoDoGit } from './fonte-do-git';
import './painel-do-git.css';

// D-258: o menu da branch, como o controle de código do VS Code. Leitura (branches, arquivos alterados) pelo canal
// `git.detalhes`; o que escreve ou fala com a rede (puxar, enviar, buscar, trocar de branch, commit) roda à vista num terminal
// do projeto, com os ganchos e o login da pessoa.

const LETRA: Record<AlteracaoDoGit['estado'], string> = {
  modificado: 'M',
  adicionado: 'A',
  apagado: 'D',
  renomeado: 'R',
  'nao-rastreado': 'U',
  conflito: '!',
};
const NOME_DO_ESTADO: Record<AlteracaoDoGit['estado'], string> = {
  modificado: 'modificado',
  adicionado: 'adicionado',
  apagado: 'apagado',
  renomeado: 'renomeado',
  'nao-rastreado': 'novo, não rastreado',
  conflito: 'em conflito',
};

type Aba = 'acoes' | 'branches' | 'alteracoes';

function Icone({ d }: { d: readonly string[] }) {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {d.map((p) => (
        <path key={p} d={p} />
      ))}
    </svg>
  );
}
const ICONES = {
  puxar: ['M12 4v12', 'm6 10 6 6 6-6', 'M5 20h14'],
  enviar: ['M12 20V8', 'm6 14 6-6 6 6', 'M5 4h14'],
  sincronizar: ['M20 11a8 8 0 0 0-14.3-4.9L4 8', 'M4 4v4h4', 'M4 13a8 8 0 0 0 14.3 4.9L20 16', 'M20 20v-4h-4'],
  buscar: ['M12 3v10', 'm8 9 4 4 4-4', 'M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2'],
  branch: ['M6 3v12', 'M18 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', 'M6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', 'M18 9a9 9 0 0 1-9 9'],
  commit: ['M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M3 12h5', 'M16 12h5'],
} as const;

export function PainelDoGit({ projeto, aoFechar }: { projeto: ProjetoNaBarra; aoFechar(): void }) {
  const loja = useLoja();
  const armazem = estadoDoGit();
  const estado = useSyncExternalStore(armazem.assinar, () => armazem.retrato(projeto.id));
  const [detalhes, setDetalhes] = useState<DetalhesDoGit | null | 'lendo'>('lendo');
  const [aba, setAba] = useState<Aba>('acoes');
  const [busca, setBusca] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [aviso, setAviso] = useState<string | null>(null);
  const caixa = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let vivo = true;
    void window.mimic.git.detalhes({ projetoId: projeto.id }).then((r) => {
      if (vivo) setDetalhes(r.ok ? r.valor.detalhes : null);
    });
    return () => {
      vivo = false;
    };
  }, [projeto.id]);

  // Fecha com Esc e com clique fora; o foco entra no painel ao abrir.
  useEffect(() => {
    caixa.current?.querySelector<HTMLElement>('[data-foco-inicial]')?.focus();
    const fora = (e: MouseEvent) => {
      if (caixa.current && e.target instanceof Node && !caixa.current.contains(e.target)) aoFechar();
    };
    window.addEventListener('mousedown', fora);
    return () => window.removeEventListener('mousedown', fora);
  }, [aoFechar]);
  const aoTeclar = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      aoFechar();
    }
  };

  const rodar = (comando: string) => {
    aoFechar();
    void rodarNoTerminal(loja, projeto.id, comando).then((ok) => {
      if (!ok) loja.avisarErro('Não deu para abrir um terminal para rodar o git.');
    });
  };

  const nomeAtual = estado && 'nome' in estado ? estado.nome : detalhes !== 'lendo' && detalhes ? detalhes.atual : null;
  const aEnviar = estado?.tipo === 'branch' ? estado.aEnviar : 0;
  const aPuxar = estado?.tipo === 'branch' ? estado.aPuxar : 0;
  const soLocal = estado?.tipo === 'so-local';
  const lista = detalhes !== 'lendo' && detalhes ? detalhes : null;

  const branchesFiltradas = useMemo(() => {
    if (!lista) return { locais: [], remotas: [] };
    const termo = busca.trim().toLowerCase();
    const passa = (n: string) => !termo || n.toLowerCase().includes(termo);
    const locais = new Set(lista.locais);
    return {
      locais: lista.locais.filter((n) => n !== nomeAtual && passa(n)),
      // Do remoto, só as que ainda não têm cópia local com o mesmo nome.
      remotas: lista.remotas.filter((n) => !locais.has(n.slice(n.indexOf('/') + 1)) && passa(n)),
    };
  }, [lista, busca, nomeAtual]);

  const trocarPara = (nome: string, remota: boolean) => {
    if (!textoSeguro(nome)) return;
    // Do remoto: `git switch <nome sem o remoto>` cria a local acompanhando a do remoto.
    rodar(`git switch ${entreAspas(remota ? nome.slice(nome.indexOf('/') + 1) : nome)}`);
  };
  const criarBranch = () => {
    const nome = busca.trim();
    if (!textoSeguro(nome) || /\s/.test(nome)) {
      setAviso('Nome de branch sem espaços.');
      return;
    }
    rodar(`git switch -c ${entreAspas(nome)}`);
  };
  const fazerCommit = (enviarDepois: boolean) => {
    const texto = mensagem.trim();
    if (!textoSeguro(texto)) {
      setAviso('Escreva a mensagem do commit em uma linha.');
      return;
    }
    rodar(`git add -A; git commit -m ${entreAspas(texto)}${enviarDepois ? (soLocal ? '; git push -u origin HEAD' : '; git push') : ''}`);
  };
  const abrir = (alteracao: AlteracaoDoGit) => {
    if (alteracao.estado === 'apagado') return;
    aoFechar();
    void abrirArquivo(loja, projeto, alteracao.caminho.replace(/\//g, '\\'));
  };

  const alteracoes = lista?.alteracoes ?? [];

  return (
    <div ref={caixa} className="painel-git" role="dialog" aria-label="Controle de código" onKeyDown={aoTeclar}>
      <header className="painel-git__topo">
        <span className="painel-git__branch">
          <Icone d={ICONES.branch} />
          <b>{nomeAtual ?? '—'}</b>
        </span>
        <span className="painel-git__contagens" aria-label={`${aEnviar} para enviar, ${aPuxar} para puxar`}>
          <span data-zero={aEnviar === 0}>↑{aEnviar}</span>
          <span data-zero={aPuxar === 0}>↓{aPuxar}</span>
        </span>
      </header>

      <div className="painel-git__abas" role="tablist">
        {(
          [
            ['acoes', 'Sincronizar'],
            ['branches', 'Branches'],
            ['alteracoes', `Alterações${alteracoes.length ? ` (${alteracoes.length + (lista?.alem ?? 0)})` : ''}`],
          ] as const
        ).map(([id, rotulo]) => (
          <button key={id} type="button" role="tab" aria-selected={aba === id} className="painel-git__aba" onClick={() => setAba(id)} data-foco-inicial={aba === id || undefined}>
            {rotulo}
          </button>
        ))}
      </div>

      {aba === 'acoes' && (
        <div className="painel-git__corpo">
          <div className="painel-git__grade">
            <button type="button" className="botao-git botao-git--destaque" onClick={() => rodar(soLocal ? 'git push -u origin HEAD' : 'git pull; git push')}>
              <Icone d={ICONES.sincronizar} />
              <span>
                <b>{soLocal ? 'Publicar branch' : 'Sincronizar'}</b>
                <small>{soLocal ? 'Envia e passa a acompanhar o remoto' : `Puxa ${aPuxar} e envia ${aEnviar}`}</small>
              </span>
            </button>
            <button type="button" className="botao-git" onClick={() => rodar('git pull')} disabled={soLocal}>
              <Icone d={ICONES.puxar} />
              <span>
                <b>Puxar</b>
                <small>git pull</small>
              </span>
            </button>
            <button type="button" className="botao-git" onClick={() => rodar(soLocal ? 'git push -u origin HEAD' : 'git push')}>
              <Icone d={ICONES.enviar} />
              <span>
                <b>Enviar</b>
                <small>git push</small>
              </span>
            </button>
            <button type="button" className="botao-git" onClick={() => rodar('git fetch')}>
              <Icone d={ICONES.buscar} />
              <span>
                <b>Buscar</b>
                <small>git fetch</small>
              </span>
            </button>
          </div>
          <label className="painel-git__rotulo" htmlFor="mensagem-do-commit">
            Commit de tudo ({alteracoes.length} {alteracoes.length === 1 ? 'arquivo' : 'arquivos'})
          </label>
          <div className="painel-git__linha">
            <input
              id="mensagem-do-commit"
              className="painel-git__campo"
              placeholder="Mensagem do commit"
              value={mensagem}
              onChange={(e) => setMensagem(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') fazerCommit(e.ctrlKey);
              }}
            />
            <button type="button" className="botao" onClick={() => fazerCommit(false)} disabled={alteracoes.length === 0}>
              Commit
            </button>
            <button type="button" className="botao botao--primario" onClick={() => fazerCommit(true)} disabled={alteracoes.length === 0}>
              Commit e enviar
            </button>
          </div>
          {/* D-259, D-264: o Kaiser lê o diff, escreve a mensagem e faz o commit (mostrando antes), na conversa à direita. */}
          <button
            type="button"
            className="botao-git botao-git--kaiser"
            disabled={alteracoes.length === 0}
            onClick={() => {
              aoFechar();
              mandarAoKaiser(
                projeto.id,
                'Leia as alterações (git status e git diff), escreva uma mensagem de commit curta no padrão Conventional Commits em português, mostre a mensagem e faça o commit de tudo.',
              );
            }}
          >
            <span className="botao-git__k" aria-hidden="true">
              K
            </span>
            <span>
              <b>Kaiser faz o commit</b>
              <small>Lê o diff e escreve a mensagem para você</small>
            </span>
          </button>
          <p className="painel-git__nota">Os comandos rodam num terminal do projeto, à vista. Ctrl+Enter faz commit e envia.</p>
        </div>
      )}

      {aba === 'branches' && (
        <div className="painel-git__corpo">
          <input
            className="painel-git__campo"
            placeholder="Buscar ou criar branch"
            aria-label="Buscar ou criar branch"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return;
              const primeira = branchesFiltradas.locais[0];
              if (primeira) trocarPara(primeira, false);
              else if (busca.trim()) criarBranch();
            }}
            autoFocus
          />
          <div className="painel-git__lista">
            {busca.trim() !== '' && !lista?.locais.includes(busca.trim()) && (
              <button type="button" className="item-git item-git--criar" onClick={criarBranch}>
                <span className="item-git__marca">+</span>
                Criar branch <b>{busca.trim()}</b> a partir de {nomeAtual ?? 'HEAD'}
              </button>
            )}
            {detalhes === 'lendo' && <p className="painel-git__vazio">Lendo branches…</p>}
            {detalhes !== 'lendo' && !lista && <p className="painel-git__vazio">Sem repositório git nesta pasta.</p>}
            {branchesFiltradas.locais.length > 0 && <h3 className="painel-git__secao">Locais</h3>}
            {branchesFiltradas.locais.map((n) => (
              <button key={n} type="button" className="item-git" onClick={() => trocarPara(n, false)}>
                <Icone d={ICONES.branch} />
                <span className="item-git__nome">{n}</span>
              </button>
            ))}
            {branchesFiltradas.remotas.length > 0 && <h3 className="painel-git__secao">Do remoto</h3>}
            {branchesFiltradas.remotas.map((n) => (
              <button key={n} type="button" className="item-git" onClick={() => trocarPara(n, true)}>
                <Icone d={ICONES.buscar} />
                <span className="item-git__nome">{n}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {aba === 'alteracoes' && (
        <div className="painel-git__corpo">
          <div className="painel-git__lista">
            {detalhes === 'lendo' && <p className="painel-git__vazio">Lendo alterações…</p>}
            {lista && alteracoes.length === 0 && <p className="painel-git__vazio">Nada alterado. Tudo commitado.</p>}
            {alteracoes.map((a) => {
              const barra = a.caminho.lastIndexOf('/');
              return (
                <button key={a.caminho} type="button" className="item-git" onClick={() => abrir(a)} disabled={a.estado === 'apagado'} aria-label={`${a.caminho}, ${NOME_DO_ESTADO[a.estado]}${a.preparado ? ', preparado' : ''}`}>
                  <span className="item-git__nome">
                    {a.caminho.slice(barra + 1)}
                    <small>{barra > 0 ? a.caminho.slice(0, barra) : ''}</small>
                  </span>
                  {a.preparado && <span className="item-git__preparado">preparado</span>}
                  <span className="item-git__letra" data-estado={a.estado}>
                    {LETRA[a.estado]}
                  </span>
                </button>
              );
            })}
            {lista && lista.alem > 0 && <p className="painel-git__vazio">e mais {lista.alem} arquivos</p>}
          </div>
        </div>
      )}
      {aviso && (
        <p className="painel-git__aviso" role="alert">
          {aviso}
        </p>
      )}
    </div>
  );
}
