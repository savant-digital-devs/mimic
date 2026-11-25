// D-277: as contas de IA da pessoa. A conta do sistema de cada provedor (`~/.claude`, `~/.codex`) aparece sozinha quando
// tem login; as outras o Mimic cria numa pasta própria e entra nelas pelo próprio programa (`claude auth login` com
// CLAUDE_CONFIG_DIR, `codex login` com CODEX_HOME), que abre o navegador. Plano e e-mail vêm do login guardado; os limites
// da sessão e da semana vêm do provedor, lidos no máximo a cada minuto. O Kaiser usa a conta ativa do Claude.
import type { EstadoDaConta, IdDoProvedor, SituacaoDaConta } from '../../compartilhado/contas/contrato';
import { falha, ok, type Resultado } from '../../compartilhado/erros';
import type { ArquivoDasContas, ContaSalva, LoginLido, RegistroDeContas } from '../dados/contas-salvas';
import type { PedirUso } from '../rede/uso-das-contas';
import { lerUsoDoClaude, lerUsoDoCodex, type UsoLido } from './ler-uso';

/** Uma leitura de limites vale por um minuto; "Atualizar" lê de novo, mas não mais que uma vez a cada 5 s. */
export const VALIDADE_DA_LEITURA_MS = 60_000;
export const INTERVALO_MINIMO_MS = 5_000;
/** O login aberto no navegador é encerrado depois de 10 min sem terminar. */
export const PRAZO_DO_LOGIN_MS = 10 * 60_000;
export const CONTAS_POR_PROVEDOR = 10;

export const NOME_DO_PROVEDOR: Readonly<Record<IdDoProvedor, string>> = { claude: 'Claude Code', codex: 'Codex' };
const ID_DO_SISTEMA: Readonly<Record<IdDoProvedor, string>> = { claude: 'claude-padrao', codex: 'codex-padrao' };
const APELIDO_DO_SISTEMA = 'Conta do sistema';
/** A variável que aponta o programa para a pasta da conta. */
export const VARIAVEL_DA_PASTA: Readonly<Record<IdDoProvedor, string>> = { claude: 'CLAUDE_CONFIG_DIR', codex: 'CODEX_HOME' };
const ARGUMENTOS_DO_LOGIN: Readonly<Record<IdDoProvedor, readonly string[]>> = { claude: ['auth', 'login'], codex: ['login'] };

export interface ProcessoDeLogin {
  aoTerminar(retorno: (codigo: number | null) => void): void;
  parar(): void;
}

export interface DependenciasDoServicoDeContas {
  arquivo: ArquivoDasContas;
  /** A pasta da conta do sistema (`~/.claude` ou `CODEX_HOME`/`~/.codex`). */
  pastaDoSistema(provedor: IdDoProvedor): string;
  /** O `.claude.json` da conta do sistema do Claude (na pasta pessoal). */
  perfilDoSistema: string | null;
  pastaPropria(id: string): string;
  criarPasta(id: string): Promise<string>;
  apagarPasta(id: string): Promise<void>;
  lerLogin(provedor: IdDoProvedor, pasta: string, perfil: string | null): Promise<LoginLido | null>;
  pedirUso: PedirUso;
  /** O executável do programa, ou `null` se não está instalado. */
  localizar(provedor: IdDoProvedor): Promise<string | null>;
  /** Roda o login do programa com as variáveis a mais (a pasta da conta). */
  subirLogin(programa: string, args: readonly string[], variaveis: Record<string, string>): ProcessoDeLogin;
  agora?: () => number;
}

export type AlteracaoDeConta = { id: string; acao: 'ativar' | 'entrar' | 'remover' } | { id: string; acao: 'renomear'; apelido: string };

export interface ServicoDeContas {
  listar(forcar: boolean): Promise<SituacaoDaConta[]>;
  conectar(provedor: IdDoProvedor, apelido: string): Promise<Resultado<{ id: string }>>;
  alterar(alteracao: AlteracaoDeConta): Promise<Resultado<null>>;
  /** As variáveis que levam o Kaiser à conta ativa do Claude (vazio na conta do sistema). */
  variaveisDoKaiser(): Record<string, string>;
  pararTodos(): void;
}

interface Leitura {
  lidoEm: number;
  estado: Extract<EstadoDaConta, 'conectada' | 'expirada' | 'sem-resposta'>;
  uso: UsoLido | null;
}

interface Conta extends ContaSalva {
  pasta: string;
  padrao: boolean;
}

export function criarServicoDeContas(deps: DependenciasDoServicoDeContas): ServicoDeContas {
  const agora = deps.agora ?? (() => Date.now());
  const leituras = new Map<string, Leitura>();
  const entrando = new Map<string, ProcessoDeLogin>();
  const programas = new Map<IdDoProvedor, Promise<string | null>>();
  let ultimaForcada = 0;
  let emAndamento: Promise<SituacaoDaConta[]> | null = null;

  const localizar = (provedor: IdDoProvedor): Promise<string | null> => {
    let achado = programas.get(provedor);
    if (!achado) {
      achado = deps.localizar(provedor);
      programas.set(provedor, achado);
      // Quem instala o programa com o Mimic aberto não precisa reiniciar: uma busca sem achado não fica guardada.
      void achado.then((caminho) => caminho === null && programas.delete(provedor));
    }
    return achado;
  };

  const perfilDe = (conta: Conta): string | null => (conta.padrao && conta.provedor === 'claude' ? deps.perfilDoSistema : null);

  /**
 * As contas na ordem da tela: por provedor, a do sistema primeiro. A do sistema só aparece se tem login ou foi salva. Para
 * saber se há login basta a credencial: o perfil grande (`~/.claude.json`) só é lido na hora de mostrar o e-mail.
 */
  async function contas(registro: RegistroDeContas): Promise<Conta[]> {
    const lista: Conta[] = [];
    for (const provedor of ['claude', 'codex'] as const) {
      const idDoSistema = ID_DO_SISTEMA[provedor];
      const salva = registro.contas.find((c) => c.id === idDoSistema);
      const pasta = deps.pastaDoSistema(provedor);
      const comLogin = salva !== undefined || (await deps.lerLogin(provedor, pasta, null)) !== null;
      if (comLogin) lista.push({ id: idDoSistema, provedor, apelido: salva?.apelido ?? APELIDO_DO_SISTEMA, propria: false, pasta, padrao: true });
      for (const conta of registro.contas) {
        if (conta.provedor === provedor && conta.propria) lista.push({ ...conta, pasta: deps.pastaPropria(conta.id), padrao: false });
      }
    }
    return lista;
  }

  const ativaDe = (registro: RegistroDeContas, lista: readonly Conta[], provedor: IdDoProvedor): string | null =>
    registro.ativas[provedor] ?? lista.find((c) => c.provedor === provedor)?.id ?? null;

  async function lerLimites(conta: Conta, login: LoginLido, forcar: boolean): Promise<Leitura> {
    const anterior = leituras.get(conta.id);
    if (anterior && !forcar && agora() - anterior.lidoEm < VALIDADE_DA_LEITURA_MS) return anterior;
    const resposta = await deps.pedirUso({ provedor: conta.provedor, token: login.token, contaDoProvedor: login.contaDoProvedor });
    let leitura: Leitura;
    if (resposta.tipo === 'recusado') leitura = { lidoEm: agora(), estado: 'expirada', uso: null };
    else {
      const uso = resposta.tipo === 'ok' ? (conta.provedor === 'claude' ? lerUsoDoClaude(resposta.corpo) : lerUsoDoCodex(resposta.corpo, agora())) : null;
      // Sem resposta (ou resposta que não deu para ler), os últimos limites continuam na tela, com a hora em que foram lidos.
      leitura = uso === null ? { lidoEm: anterior?.lidoEm ?? 0, estado: 'sem-resposta', uso: anterior?.uso ?? null } : { lidoEm: agora(), estado: 'conectada', uso };
    }
    leituras.set(conta.id, leitura);
    return leitura;
  }

  async function situacao(conta: Conta, ativa: boolean, forcar: boolean): Promise<SituacaoDaConta> {
    const base = { id: conta.id, provedor: conta.provedor, apelido: conta.apelido, padrao: conta.padrao, ativa };
    const login = await deps.lerLogin(conta.provedor, conta.pasta, perfilDe(conta));
    const semLimites = { sessao: null, semana: null, semanaDoModelo: null, lidoEm: null };
    if (entrando.has(conta.id)) return { ...base, estado: 'conectando', email: login?.email ?? null, plano: login?.plano ?? null, ...semLimites };
    if (login === null) {
      const estado = (await localizar(conta.provedor)) === null ? 'sem-programa' : 'sem-login';
      return { ...base, estado, email: null, plano: null, ...semLimites };
    }
    const leitura = await lerLimites(conta, login, forcar);
    const uso = leitura.uso;
    return {
      ...base,
      estado: leitura.estado,
      email: login.email,
      plano: uso?.plano ?? login.plano,
      sessao: uso?.sessao ?? null,
      semana: uso?.semana ?? null,
      semanaDoModelo: uso?.semanaDoModelo ?? null,
      lidoEm: uso === null || leitura.lidoEm === 0 ? null : leitura.lidoEm,
    };
  }

  async function listarAgora(forcar: boolean): Promise<SituacaoDaConta[]> {
    const registro = deps.arquivo.ler();
    const lista = await contas(registro);
    const ativas = new Set((['claude', 'codex'] as const).map((p) => ativaDe(registro, lista, p)));
    return Promise.all(lista.map((conta) => situacao(conta, ativas.has(conta.id), forcar)));
  }

  /** Garante a conta no registro (a do sistema só entra nele quando a pessoa renomeia ou ativa). */
  function salvar(registro: RegistroDeContas, conta: Conta, mudar: (salva: ContaSalva) => void): void {
    let salva = registro.contas.find((c) => c.id === conta.id);
    if (!salva) {
      salva = { id: conta.id, provedor: conta.provedor, apelido: conta.apelido, propria: conta.propria };
      registro.contas.push(salva);
    }
    mudar(salva);
    deps.arquivo.gravar(registro);
  }

  async function entrar(conta: Conta): Promise<Resultado<null>> {
    if (entrando.has(conta.id)) return ok(null);
    const programa = await localizar(conta.provedor);
    if (programa === null) return falha('NAO_ENCONTRADO', `O ${NOME_DO_PROVEDOR[conta.provedor]} não está instalado neste computador.`);
    const variaveis: Record<string, string> = conta.padrao ? {} : { [VARIAVEL_DA_PASTA[conta.provedor]]: conta.pasta };
    let processo: ProcessoDeLogin;
    try {
      processo = deps.subirLogin(programa, ARGUMENTOS_DO_LOGIN[conta.provedor], variaveis);
    } catch {
      return falha('INESPERADO', `Não deu para abrir o login do ${NOME_DO_PROVEDOR[conta.provedor]}.`);
    }
    entrando.set(conta.id, processo);
    leituras.delete(conta.id);
    const prazo = setTimeout(() => processo.parar(), PRAZO_DO_LOGIN_MS);
    processo.aoTerminar(() => {
      clearTimeout(prazo);
      if (entrando.get(conta.id) === processo) entrando.delete(conta.id);
      leituras.delete(conta.id);
    });
    return ok(null);
  }

  return {
    listar(forcar) {
      if (forcar && agora() - ultimaForcada < INTERVALO_MINIMO_MS) forcar = false;
      if (forcar) ultimaForcada = agora();
      if (emAndamento && !forcar) return emAndamento;
      const pedido = listarAgora(forcar).finally(() => {
        if (emAndamento === pedido) emAndamento = null;
      });
      emAndamento = pedido;
      return pedido;
    },

    async conectar(provedor, apelido) {
      const registro = deps.arquivo.ler();
      const proprias = registro.contas.filter((c) => c.provedor === provedor && c.propria);
      if (proprias.length >= CONTAS_POR_PROVEDOR) return falha('ENTRADA_INVALIDA', `O limite é de ${CONTAS_POR_PROVEDOR} contas do ${NOME_DO_PROVEDOR[provedor]}.`);
      if ((await localizar(provedor)) === null) return falha('NAO_ENCONTRADO', `O ${NOME_DO_PROVEDOR[provedor]} não está instalado neste computador.`);
      let n = 1;
      while (registro.contas.some((c) => c.id === `${provedor}-${n}`)) n += 1;
      const id = `${provedor}-${n}`;
      let pasta: string;
      try {
        pasta = await deps.criarPasta(id);
      } catch {
        return falha('INESPERADO', 'Não deu para criar a pasta da conta nos dados do Mimic.');
      }
      registro.contas.push({ id, provedor, apelido, propria: true });
      deps.arquivo.gravar(registro);
      const entrada = await entrar({ id, provedor, apelido, propria: true, pasta, padrao: false });
      return entrada.ok ? ok({ id }) : entrada;
    },

    async alterar(alteracao) {
      const registro = deps.arquivo.ler();
      const conta = (await contas(registro)).find((c) => c.id === alteracao.id);
      if (!conta) return falha('NAO_ENCONTRADO', 'Essa conta não existe mais.');
      switch (alteracao.acao) {
        case 'ativar':
          salvar(registro, conta, () => (registro.ativas[conta.provedor] = conta.id));
          return ok(null);
        case 'renomear':
          salvar(registro, conta, (salva) => (salva.apelido = alteracao.apelido));
          return ok(null);
        case 'entrar':
          return entrar(conta);
        case 'remover': {
          if (conta.padrao) return falha('ENTRADA_INVALIDA', `A conta do sistema é a que o ${NOME_DO_PROVEDOR[conta.provedor]} usa fora do Mimic. Para sair dela, use o próprio programa.`);
          entrando.get(conta.id)?.parar();
          entrando.delete(conta.id);
          leituras.delete(conta.id);
          registro.contas = registro.contas.filter((c) => c.id !== conta.id);
          if (registro.ativas[conta.provedor] === conta.id) delete registro.ativas[conta.provedor];
          deps.arquivo.gravar(registro);
          try {
            await deps.apagarPasta(conta.id);
          } catch {
            return falha('EM_USO', 'A conta saiu do Mimic, mas a pasta dela não pôde ser apagada agora.');
          }
          return ok(null);
        }
      }
    },

    variaveisDoKaiser(): Record<string, string> {
      const registro = deps.arquivo.ler();
      const id = registro.ativas.claude;
      const conta = id === undefined ? undefined : registro.contas.find((c) => c.id === id);
      return conta?.propria ? { CLAUDE_CONFIG_DIR: deps.pastaPropria(conta.id) } : {};
    },

    pararTodos() {
      for (const processo of entrando.values()) processo.parar();
      entrando.clear();
    },
  };
}
