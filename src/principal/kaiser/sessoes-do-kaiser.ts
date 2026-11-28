// D-264: as conversas com o Kaiser. Cada pergunta roda um `claude -p` (Claude Code, da pessoa, com a conta e o limite dela)
// na raiz do projeto, sem shell e sem janela, com a pergunta pela entrada padrão (nunca como argumento: não vira opção nem é
// interpretada). A conversa continua pela sessão do Claude Code (`--resume`). Permissão: `acceptEdits` (o Kaiser edita
// arquivos do projeto sem perguntar, como pedido); comandos de terminal só os que a pessoa já liberou nas configurações do
// Claude Code dela. O log leva só códigos.
import { execFile, spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { join } from 'node:path';
import { INSTRUCAO_DO_KAISER, LIMITE_DO_PEDACO, LIMITE_DO_RESUMO, type EventoDoKaiser } from '../../compartilhado/kaiser/contrato';
import { registrar } from '../log/log';
import { NOMES_DO_GH, type ContaDoTerminal } from '../terminais/ambiente';
import { criarLeitorDeLinhas, interpretarLinha } from './interpretar';

/** Quantas sessões (conversa → sessão do Claude Code) ficam lembradas; as mais antigas saem primeiro. */
export const SESSOES_LEMBRADAS = 300;

/** O id de sessão que o Claude Code dá (um UUID): começa por letra ou dígito, então nunca vira opção. */
const ID_DA_SESSAO = /^[A-Za-z0-9][A-Za-z0-9-]{0,99}$/;
const ID_DA_CONVERSA = /^[A-Za-z0-9][A-Za-z0-9-]{0,63}$/;

export type SubirClaude = (arquivo: string, args: string[], opcoes: { cwd: string; env: NodeJS.ProcessEnv }) => ChildProcessWithoutNullStreams;

export interface OpcoesDoKaiser {
  /** O `claude.exe`, ou `null` se não está instalado. */
  localizar(): Promise<string | null>;
  emitir(evento: EventoDoKaiser): void;
  ambiente?: () => NodeJS.ProcessEnv;
  subir?: SubirClaude;
  matar?: (filho: ChildProcessWithoutNullStreams) => void;
  /** D-267: onde as sessões (conversa → sessão do Claude Code) ficam guardadas, para continuar depois de reiniciar. */
  memoria?: MemoriaDeSessoes;
}

export interface MemoriaDeSessoes {
  ler(): Record<string, string>;
  gravar(sessoes: Record<string, string>): void;
}

export type ResultadoDoEnvio = 'iniciado' | 'claude-nao-encontrado' | 'ocupado';

export interface Kaiser {
  /** `conta`: a pasta do `gh` do perfil do workspace do projeto (R-17.12), como nos terminais; sem ela, nenhuma é definida. */
  enviar(conversaId: string, raiz: string, texto: string, conta?: ContaDoTerminal): Promise<ResultadoDoEnvio>;
  parar(conversaId: string): void;
  pararTodas(): void;
}

/** Os argumentos do `claude`: fixos, mais a sessão a continuar (um id que o próprio Claude Code deu). */
export function argumentosDoClaude(sessao: string | undefined): string[] {
  const args = ['-p', '--output-format', 'stream-json', '--verbose', '--include-partial-messages', '--permission-mode', 'acceptEdits', '--append-system-prompt', INSTRUCAO_DO_KAISER];
  if (sessao && ID_DA_SESSAO.test(sessao)) args.push('--resume', sessao);
  return args;
}

/**
 * O ambiente do `claude`: o da pessoa (ele precisa do PATH para rodar git, node e os testes, e do perfil para a conta), sem
 * as variáveis do Electron e sem as que marcam "rodando dentro do Claude Code" (o Mimic pode ter sido aberto por um).
 * R-17.12: o `claude` roda `gh` no projeto, então as cinco variáveis do `gh` herdadas do Mimic saem, e `GH_CONFIG_DIR` é a
 * pasta da conta do perfil do workspace do projeto (nula: não é definida), como no terminal.
 */
export function ambienteDoClaude(base: NodeJS.ProcessEnv, conta: ContaDoTerminal = { pasta: null }): NodeJS.ProcessEnv {
  const ambiente: NodeJS.ProcessEnv = {};
  for (const [nome, valor] of Object.entries(base)) {
    const maiusculo = nome.toUpperCase();
    if (valor === undefined || maiusculo.startsWith('ELECTRON_') || maiusculo === 'CLAUDECODE' || maiusculo.startsWith('CLAUDE_CODE_') || NOMES_DO_GH.includes(maiusculo)) continue;
    ambiente[nome] = valor;
  }
  if (conta.pasta !== null) ambiente.GH_CONFIG_DIR = conta.pasta;
  return ambiente;
}

const subirDeVerdade: SubirClaude = (arquivo, args, opcoes) => spawn(arquivo, args, { ...opcoes, shell: false, windowsHide: true, stdio: 'pipe' });

const matarDeVerdade = (filho: ChildProcessWithoutNullStreams): void => {
  if (filho.pid === undefined) return;
  const taskkill = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'taskkill.exe');
  execFile(taskkill, ['/PID', String(filho.pid), '/T', '/F'], { shell: false, windowsHide: true, timeout: 3_000 }, (erro) => {
    if (erro) filho.kill();
  });
};

function emPedacos(texto: string): string[] {
  const pedacos: string[] = [];
  for (let i = 0; i < texto.length; i += LIMITE_DO_PEDACO) pedacos.push(texto.slice(i, i + LIMITE_DO_PEDACO));
  return pedacos;
}

export function criarKaiser(opcoes: OpcoesDoKaiser): Kaiser {
  const ambiente = opcoes.ambiente ?? (() => process.env);
  const subir = opcoes.subir ?? subirDeVerdade;
  const matar = opcoes.matar ?? matarDeVerdade;
  const sessoes = new Map<string, string>();
  for (const [conversa, sessao] of Object.entries(opcoes.memoria?.ler() ?? {})) {
    if (ID_DA_CONVERSA.test(conversa) && ID_DA_SESSAO.test(sessao)) sessoes.set(conversa, sessao);
  }
  const rodando = new Map<string, { filho: ChildProcessWithoutNullStreams; parado: boolean }>();

  const lembrar = (conversaId: string, sessao: string): void => {
    sessoes.delete(conversaId);
    sessoes.set(conversaId, sessao);
    while (sessoes.size > SESSOES_LEMBRADAS) sessoes.delete(sessoes.keys().next().value as string);
    opcoes.memoria?.gravar(Object.fromEntries(sessoes));
  };

  return {
    async enviar(conversaId, raiz, texto, conta = { pasta: null }) {
      if (rodando.has(conversaId)) return 'ocupado';
      const claude = await opcoes.localizar();
      if (claude === null) return 'claude-nao-encontrado';
      if (rodando.has(conversaId)) return 'ocupado';

      const emitir = (evento: EventoDoKaiser): void => opcoes.emitir(evento);
      let filho: ChildProcessWithoutNullStreams;
      try {
        filho = subir(claude, argumentosDoClaude(sessoes.get(conversaId)), { cwd: raiz, env: ambienteDoClaude(ambiente(), conta) });
      } catch {
        registrar({ nivel: 'aviso', origem: 'kaiser', codigo: 'kaiser.nao_subiu' });
        return 'claude-nao-encontrado';
      }
      const execucao = { filho, parado: false };
      rodando.set(conversaId, execucao);
      emitir({ conversaId, tipo: 'inicio' });

      let recebeuTexto = false;
      let resultado: { erro: boolean; texto: string; duracaoMs: number } | null = null;
      let terminou = false;
      const inicio = Date.now();
      const leitor = criarLeitorDeLinhas((linha) => {
        for (const leitura of interpretarLinha(linha, raiz)) {
          if (leitura.tipo === 'sessao') lembrar(conversaId, leitura.id);
          else if (leitura.tipo === 'texto') {
            recebeuTexto = true;
            emitir({ conversaId, tipo: 'texto', texto: leitura.texto });
          } else if (leitura.tipo === 'ferramenta') emitir({ conversaId, tipo: 'ferramenta', nome: leitura.nome, resumo: leitura.resumo });
          else resultado = leitura;
        }
      });
      const terminar = (codigo: number | null, falhaAoSubir: boolean): void => {
        if (terminou) return;
        terminou = true;
        leitor.terminar();
        rodando.delete(conversaId);
        const final = resultado as { erro: boolean; texto: string; duracaoMs: number } | null;
        if (execucao.parado) {
          emitir({ conversaId, tipo: 'erro', motivo: 'interrompido', detalhe: 'Interrompido.' });
          return;
        }
        if (falhaAoSubir) {
          emitir({ conversaId, tipo: 'erro', motivo: 'claude-nao-encontrado', detalhe: 'Não deu para abrir o Claude Code.' });
          return;
        }
        if (final && !final.erro) {
          if (!recebeuTexto && final.texto) for (const pedaco of emPedacos(final.texto)) emitir({ conversaId, tipo: 'texto', texto: pedaco });
          emitir({ conversaId, tipo: 'fim', duracaoMs: final.duracaoMs || Date.now() - inicio });
          return;
        }
        registrar({ nivel: 'aviso', origem: 'kaiser', codigo: 'kaiser.falhou', dados: { estado: codigo ?? -1, operacao: final === null ? 'sem-resultado' : 'resultado-com-erro' } });
        const detalhe = final?.texto ? final.texto.slice(0, LIMITE_DO_RESUMO) : `O Claude Code saiu com o código ${codigo ?? '?'}.`;
        emitir({ conversaId, tipo: 'erro', motivo: 'falhou', detalhe });
      };

      filho.stdout.setEncoding('utf8');
      filho.stdout.on('data', (pedaco: string) => leitor.escrever(pedaco));
      // A saída de erro do Claude Code só é lida para não travar o processo; ela não vai à interface nem ao log.
      filho.stderr.on('data', () => undefined);
      filho.on('error', () => terminar(null, true));
      filho.on('close', (codigo) => terminar(codigo, false));
      filho.stdin.on('error', () => undefined);
      filho.stdin.end(texto, 'utf8');
      return 'iniciado';
    },

    parar(conversaId) {
      const execucao = rodando.get(conversaId);
      if (!execucao) return;
      execucao.parado = true;
      matar(execucao.filho);
    },

    pararTodas() {
      for (const execucao of rodando.values()) {
        execucao.parado = true;
        matar(execucao.filho);
      }
    },
  };
}
