// Loja única da interface (decisão D-120): o estado que o principal publica (projetos e avisos) mais o que só a tela
// conhece (foco por projeto, seletor aberto). Lida por `useSyncExternalStore` (usar-loja.ts); cada mudança troca o
// retrato inteiro, então o mesmo retrato é o mesmo objeto. Nada fica no armazenamento do navegador (D-049): a fonte da verdade é o
// principal, e a visão e a divisória são aplicadas aqui na hora e gravadas em segundo plano (D-108).
import type { Aviso, InterfaceDoProjeto, ParcialDaInterface, VisaoDosProjetos } from './contrato';
import { DURACAO_DO_AVISO_MS } from './contrato';
import type { FonteDaLoja } from './fonte';
import type { Regiao } from './regiao';

export type FocoDoProjeto = { regiao: Regiao; elemento: string | null };

export interface EstadoDaLoja {
  projetos: VisaoDosProjetos;
  avisos: Aviso[];
  administrador: boolean;
  focoPorProjeto: ReadonlyMap<string, FocoDoProjeto>;
  /** O seletor de pasta de "Abrir projeto" está aberto (R-06.10: o botão fica bloqueado). */
  abrindo: boolean;
  /** A primeira leitura do principal terminou (com sucesso ou não). */
  carregado: boolean;
}

export interface Loja {
  obter(): EstadoDaLoja;
  assinar(ouvinte: () => void): () => void;
  /** Liga os eventos e lê o estado atual do principal. Eventos que chegam durante a leitura valem sobre ela. */
  iniciar(): Promise<void>;
  encerrar(): void;
  /** Aplica na hora e grava em segundo plano; se a gravação falhar, volta cada campo que ainda tem o valor desta mudança. */
  mudarInterface(projetoId: string, parcial: ParcialDaInterface): Promise<void>;
  /** Um seletor por vez: chamada durante outra devolve a mesma promessa. */
  abrirProjeto(): Promise<void>;
  dispensarAviso(id: string): Promise<void>;
  guardarFoco(projetoId: string, foco: FocoDoProjeto): void;
}

type Campo = keyof InterfaceDoProjeto;

export function criarLoja(fonte: FonteDaLoja): Loja {
  let estado: EstadoDaLoja = {
    projetos: { projetos: [], ativoId: null },
    avisos: [],
    administrador: false,
    focoPorProjeto: new Map(),
    abrindo: false,
    carregado: false,
  };
  const ouvintes = new Set<() => void>();
  const desligar: Array<() => void> = [];
  const prazos = new Map<string, ReturnType<typeof setTimeout>>();
  const dispensados = new Set<string>();
  /** Quantas vezes `projetos.mudou` chegou: a resposta de `projetos.listar` só vale se nenhum chegou depois do pedido. */
  let mudancasDaVisao = 0;
  /** Versão de cada campo da interface, por projeto, para a falha de uma gravação antiga não desfazer uma mudança nova. */
  const versoes = new Map<string, number>();
  let abertura: Promise<void> | null = null;

  const mudar = (parcial: Partial<EstadoDaLoja>): void => {
    estado = { ...estado, ...parcial };
    for (const ouvinte of [...ouvintes]) ouvinte();
  };

  const tirarAviso = (id: string): void => {
    const prazo = prazos.get(id);
    if (prazo !== undefined) clearTimeout(prazo);
    prazos.delete(id);
    if (estado.avisos.some((a) => a.id === id)) mudar({ avisos: estado.avisos.filter((a) => a.id !== id) });
  };

  /** Aviso de nível "aviso" sai sozinho; erro fica até ser dispensado. */
  const contarPrazo = (aviso: Aviso): void => {
    if (aviso.nivel === 'aviso' && !prazos.has(aviso.id)) prazos.set(aviso.id, setTimeout(() => tirarAviso(aviso.id), DURACAO_DO_AVISO_MS));
  };

  const acrescentarAviso = (aviso: Aviso): void => {
    if (dispensados.has(aviso.id) || estado.avisos.some((a) => a.id === aviso.id)) return;
    contarPrazo(aviso);
    mudar({ avisos: [...estado.avisos, aviso] });
  };

  const trocarInterface = (projetoId: string, troca: (atual: InterfaceDoProjeto) => InterfaceDoProjeto): boolean => {
    const projetos = estado.projetos.projetos;
    const indice = projetos.findIndex((p) => p.id === projetoId);
    const atual = projetos[indice];
    if (!atual) return false;
    const lista = [...projetos];
    lista[indice] = { ...atual, interface: troca(atual.interface) };
    mudar({ projetos: { ...estado.projetos, projetos: lista } });
    return true;
  };

  const interfaceDe = (projetoId: string): InterfaceDoProjeto | undefined => estado.projetos.projetos.find((p) => p.id === projetoId)?.interface;

  return {
    obter: () => estado,

    assinar(ouvinte) {
      ouvintes.add(ouvinte);
      return () => ouvintes.delete(ouvinte);
    },

    async iniciar() {
      desligar.push(
        fonte.aoMudarProjetos((visao) => {
          mudancasDaVisao++;
          mudar({ projetos: visao });
        }),
        fonte.aoNovoAviso(acrescentarAviso),
      );
      const mudancasAntes = mudancasDaVisao;
      const [projetos, avisos, app] = await Promise.all([fonte.listarProjetos(), fonte.listarAvisos(), fonte.estadoDoApp()]);
      if (projetos.ok && mudancasDaVisao === mudancasAntes) mudar({ projetos: projetos.valor });
      if (app.ok) mudar({ administrador: app.valor.administrador });
      if (avisos.ok) {
        // Os da lista vêm antes dos que chegaram pelo evento durante a leitura (são mais antigos), sem repetir.
        const daLista = avisos.valor.filter((a) => !dispensados.has(a.id));
        const idsDaLista = new Set(daLista.map((a) => a.id));
        const soDoEvento = estado.avisos.filter((a) => !idsDaLista.has(a.id));
        daLista.forEach(contarPrazo);
        mudar({ avisos: [...daLista, ...soDoEvento] });
      }
      mudar({ carregado: true });
    },

    encerrar() {
      for (const desfazer of desligar.splice(0)) desfazer();
      for (const prazo of prazos.values()) clearTimeout(prazo);
      prazos.clear();
    },

    async mudarInterface(projetoId, parcial) {
      const anterior = interfaceDe(projetoId);
      if (!anterior) return;
      const campos = Object.keys(parcial) as Campo[];
      if (campos.length === 0) return;
      const minhas = new Map<Campo, number>();
      for (const campo of campos) {
        const chave = `${projetoId}\u0000${campo}`;
        const versao = (versoes.get(chave) ?? 0) + 1;
        versoes.set(chave, versao);
        minhas.set(campo, versao);
      }
      trocarInterface(projetoId, (atual) => ({ ...atual, ...parcial }));

      // Canal que rejeita conta como falha de gravação.
      const gravou = await fonte.guardarInterface({ projetoId, ...parcial }).then(
        (resultado) => resultado.ok,
        () => false,
      );
      if (gravou) return;
      // Volta só os campos que ninguém mudou depois desta chamada.
      const voltar = campos.filter((campo) => versoes.get(`${projetoId}\u0000${campo}`) === minhas.get(campo));
      if (voltar.length === 0) return;
      trocarInterface(projetoId, (atual) => {
        const restaurado = { ...atual };
        for (const campo of voltar) (restaurado as Record<Campo, unknown>)[campo] = anterior[campo];
        return restaurado;
      });
    },

    abrirProjeto() {
      if (abertura) return abertura;
      mudar({ abrindo: true });
      abertura = (async () => {
        try {
          // O resultado chega à tela por `projetos.mudou`; cancelar, recusa e falha de leitura não mudam nada aqui.
          await fonte.abrirProjeto();
        } catch {
          // Canal que falha não pode deixar o botão bloqueado para sempre.
        } finally {
          abertura = null;
          mudar({ abrindo: false });
        }
      })();
      return abertura;
    },

    async dispensarAviso(id) {
      dispensados.add(id);
      tirarAviso(id);
      try {
        await fonte.dispensarAviso({ id });
      } catch {
        // Já saiu da tela; o principal tira da lista dele na próxima leitura.
      }
    },

    guardarFoco(projetoId, foco) {
      const anterior = estado.focoPorProjeto.get(projetoId);
      if (anterior?.regiao === foco.regiao && anterior.elemento === foco.elemento) return;
      const mapa = new Map(estado.focoPorProjeto);
      mapa.set(projetoId, foco);
      mudar({ focoPorProjeto: mapa });
    },
  };
}
