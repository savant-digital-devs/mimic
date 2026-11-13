// Sonda de pastas (D-106): processo utilitário descartável que só confere se as pastas de projeto existem. Uma pasta de
// rede inalcançável prende a chamada de disco aqui, nunca no principal; quem decide o prazo e descarta o processo preso é o
// principal (src/principal/projetos/sonda.ts). Sobe com UV_THREADPOOL_SIZE=16, dado pelo principal.
// Nada aqui registra caminho: a resposta leva só o resultado da verificação.
import type { ZodError } from 'zod';
import { verificarPasta } from '../principal/arquivos/verificar-pasta';
import { MensagemASonda, type RespostaDaSonda } from './mensagens';
import { lerPastasLentas } from './pastas-lentas';

const portaPai = process.parentPort;

/** No artefato de teste, caminhos que "nunca respondem" (simulação de pasta de rede muda). Fora dele, sempre vazio. */
function pastasMudas(): Set<string> {
  if (!__MIMIC_TESTE__) return new Set();
  try {
    const lista: unknown = JSON.parse(process.env.MIMIC_TESTE_PASTAS_MUDAS ?? '[]');
    return new Set(Array.isArray(lista) ? lista.filter((item): item is string => typeof item === 'string') : []);
  } catch {
    return new Set();
  }
}

const mudas = pastasMudas();

/** No artefato de teste, caminhos que demoram o tempo pedido para responder (D-128). Fora dele, sempre vazio. */
function pastasLentas(): Map<string, number> {
  if (!__MIMIC_TESTE__) return new Map();
  return lerPastasLentas(process.env.MIMIC_TESTE_PASTAS_LENTAS);
}

const lentas = pastasLentas();

function responder(resposta: RespostaDaSonda): void {
  portaPai.postMessage(resposta);
}

/** Motivo da recusa sem eco do conteúdo recebido: só o tipo do problema e o campo. */
function motivoDe(erro: ZodError): string {
  const problema = erro.issues[0];
  return problema ? `mensagem inválida (${problema.code}${problema.path.length > 0 ? ` em ${problema.path.join('.')}` : ''})` : 'mensagem inválida';
}

portaPai.on('message', (evento) => {
  const analise = MensagemASonda.safeParse(evento.data);
  if (!analise.success) {
    responder({ tipo: 'recusada', motivo: motivoDe(analise.error) });
    return;
  }
  const mensagem = analise.data;
  if (mensagem.tipo === 'diagnostico') {
    if (!__MIMIC_TESTE__) {
      responder({ tipo: 'recusada', motivo: 'diagnóstico só no artefato de teste' });
      return;
    }
    responder({ tipo: 'diagnostico', path: process.env.PATH ?? '', threadpool: process.env.UV_THREADPOOL_SIZE ?? '' });
    return;
  }
  if (mudas.has(mensagem.caminho)) return;
  const verificar = () => void verificarPasta(mensagem.caminho).then((resultado) => responder({ tipo: 'resultado', id: mensagem.id, resultado }));
  const demora = lentas.get(mensagem.caminho);
  if (demora === undefined) verificar();
  else setTimeout(verificar, demora);
});

responder({ tipo: 'pronto' });
