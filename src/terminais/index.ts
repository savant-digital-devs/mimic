// Processo utilitário de terminais (utilityProcess do Electron). É o único que fala com o node-pty.
// Duas fontes de mensagem: a porta do principal (criar, encerrar, escrever, conceder) e uma porta por
// interface concedida (só escrever, redimensionar e anexar, só para terminal concedido àquela porta).
// Nada aqui registra conteúdo de terminal nem variáveis de ambiente.
import type { MessagePortMain } from 'electron';
import { spawn } from 'node-pty';
import type { ZodError } from 'zod';
import {
  MensagemDaInterface,
  MensagemDoPrincipal,
  type RespostaAInterface,
  type RespostaAoPrincipal,
} from './mensagens';
import { TerminalPty } from './terminal';

/** Dados que chegam antes de alguma interface anexar ficam guardados até esse tamanho (o resto descarta o mais antigo). */
const LIMITE_DO_BUFFER_INICIAL = 256 * 1024;

interface Fluxo {
  anexadas: Set<PortaDaInterface>;
  /** Saída anterior ao primeiro anexo; `undefined` depois que alguma interface anexou. */
  bufferInicial: string | undefined;
}

interface Entrada {
  terminal: TerminalPty;
  fluxo: Fluxo;
}

interface PortaDaInterface {
  porta: MessagePortMain;
  terminais: Set<string>;
}

const portaPai = process.parentPort;
const entradas = new Map<string, Entrada>();
const portas = new Map<string, PortaDaInterface>();

function aoPrincipal(resposta: RespostaAoPrincipal): void {
  portaPai.postMessage(resposta);
}

function aInterface(destino: PortaDaInterface, resposta: RespostaAInterface): void {
  try {
    destino.porta.postMessage(resposta);
  } catch {
    // Porta fechada pela interface: o terminal continua e a próxima entrega descarta esta porta.
    destino.terminais.clear();
  }
}

/** Motivo da recusa sem eco do conteúdo recebido: só o tipo do problema e o campo. */
function motivoDe(erro: ZodError): string {
  const problema = erro.issues[0];
  return problema ? `mensagem inválida (${problema.code}${problema.path.length > 0 ? ` em ${problema.path.join('.')}` : ''})` : 'mensagem inválida';
}

function criar(mensagem: Extract<MensagemDoPrincipal, { tipo: 'criar' }>): void {
  const { terminalId } = mensagem;
  if (entradas.has(terminalId)) {
    aoPrincipal({ tipo: 'falhou', terminalId, motivo: 'terminal já existe' });
    return;
  }
  try {
    const pty = spawn(mensagem.caminho, mensagem.args, {
      name: 'xterm-256color',
      cols: mensagem.colunas,
      rows: mensagem.linhas,
      cwd: mensagem.pasta,
      env: mensagem.env,
    });
    const fluxo: Fluxo = { anexadas: new Set(), bufferInicial: '' };
    const terminal = new TerminalPty(
      {
        pid: pty.pid,
        write: (dados) => pty.write(dados),
        resize: (colunas, linhas) => pty.resize(colunas, linhas),
        kill: () => pty.kill(),
        onData: (ouvinte) => pty.onData(ouvinte),
        // O node-pty entrega { exitCode, signal }; o terminal só quer o código.
        onExit: (ouvinte) => pty.onExit(({ exitCode }) => ouvinte(exitCode)),
      },
      (dados) => {
        if (fluxo.anexadas.size === 0) {
          if (fluxo.bufferInicial !== undefined) fluxo.bufferInicial = (fluxo.bufferInicial + dados).slice(-LIMITE_DO_BUFFER_INICIAL);
          return;
        }
        for (const destino of fluxo.anexadas) aInterface(destino, { tipo: 'dados', terminalId, dados });
      },
      (codigo) => {
        entradas.delete(terminalId);
        for (const destino of fluxo.anexadas) {
          aInterface(destino, { tipo: 'saiu', terminalId, codigo });
          destino.terminais.delete(terminalId);
        }
        aoPrincipal({ tipo: 'saiu', terminalId, codigo });
      },
    );
    entradas.set(terminalId, { terminal, fluxo });
    aoPrincipal({ tipo: 'iniciou', terminalId, pid: pty.pid });
  } catch (erro) {
    aoPrincipal({ tipo: 'falhou', terminalId, motivo: erro instanceof Error ? erro.message.slice(0, 200) : 'falha ao criar o pseudoterminal' });
  }
}

function conceder(terminalId: string, portaId: string, recebida: MessagePortMain | undefined): void {
  let destino = portas.get(portaId);
  if (!destino) {
    if (!recebida) {
      aoPrincipal({ tipo: 'recusada', motivo: 'porta desconhecida e nenhuma porta transferida' });
      return;
    }
    const nova: PortaDaInterface = { porta: recebida, terminais: new Set() };
    recebida.on('message', (evento) => aoReceberDaInterface(nova, evento.data));
    recebida.on('close', () => {
      portas.delete(portaId);
      for (const entrada of entradas.values()) entrada.fluxo.anexadas.delete(nova);
    });
    recebida.start();
    portas.set(portaId, nova);
    destino = nova;
  } else if (recebida) {
    // Uma porta já concedida não é trocada; a transferida a mais é descartada.
    recebida.close();
  }
  destino.terminais.add(terminalId);
}

function aoReceberDaInterface(origem: PortaDaInterface, dados: unknown): void {
  const analise = MensagemDaInterface.safeParse(dados);
  if (!analise.success) {
    aInterface(origem, { tipo: 'recusada', motivo: motivoDe(analise.error) });
    return;
  }
  const mensagem = analise.data;
  if (!origem.terminais.has(mensagem.terminalId)) {
    aInterface(origem, { tipo: 'recusada', motivo: 'terminal não concedido a esta porta' });
    return;
  }
  const entrada = entradas.get(mensagem.terminalId);
  if (!entrada) {
    aInterface(origem, { tipo: 'recusada', motivo: 'terminal inexistente' });
    return;
  }
  switch (mensagem.tipo) {
    case 'escrever':
      entrada.terminal.escrever(mensagem.dados);
      break;
    case 'redimensionar':
      entrada.terminal.redimensionar(mensagem.colunas, mensagem.linhas);
      break;
    case 'anexar': {
      const { fluxo } = entrada;
      fluxo.anexadas.add(origem);
      if (fluxo.bufferInicial) aInterface(origem, { tipo: 'dados', terminalId: mensagem.terminalId, dados: fluxo.bufferInicial });
      fluxo.bufferInicial = undefined;
      break;
    }
  }
}

function aoReceberDoPrincipal(dados: unknown, portasRecebidas: MessagePortMain[]): void {
  const analise = MensagemDoPrincipal.safeParse(dados);
  if (!analise.success) {
    aoPrincipal({ tipo: 'recusada', motivo: motivoDe(analise.error) });
    return;
  }
  const mensagem = analise.data;
  switch (mensagem.tipo) {
    case 'criar':
      criar(mensagem);
      break;
    case 'encerrar':
      entradas.get(mensagem.terminalId)?.terminal.encerrar();
      break;
    case 'escrever':
      entradas.get(mensagem.terminalId)?.terminal.escrever(mensagem.dados);
      break;
    case 'conceder':
      conceder(mensagem.terminalId, mensagem.portaId, portasRecebidas[0]);
      break;
  }
}

portaPai.on('message', (evento) => aoReceberDoPrincipal(evento.data, evento.ports));
aoPrincipal({ tipo: 'pronto' });
