// Preload da interface (sandbox, isolamento de contexto). Expõe `window.mimic`, gerado do inventário do contrato
// (src/compartilhado/canais.ts) por src/preload/api.ts. O `ipcRenderer` nunca é exposto, e criar ou encerrar terminal
// não existe aqui: é só do principal (R-05.15).
import { contextBridge, ipcRenderer } from 'electron';
import { eventosDoArtefato } from '../compartilhado/canais';
import { MARCADOR_DE_PORTA } from '../compartilhado/porta';
import { construirApi } from './api';
import { instalarPonteDeTeste } from './ponte-teste';

const api = construirApi({
  invoke: (canal, entrada) => ipcRenderer.invoke(canal, entrada),
  on: (canal, ouvinte) => {
    const tratar = (_evento: unknown, dados: unknown) => ouvinte(dados);
    ipcRenderer.on(canal, tratar);
    return () => void ipcRenderer.removeListener(canal, tratar);
  },
});
contextBridge.exposeInMainWorld('mimic', api);

// O MessagePort não atravessa o contextBridge: para cada evento com porta, o preload o entrega à página por uma mensagem
// da própria janela (o marcador identifica a mensagem; `dados` já foi conferido pelo principal contra o esquema do evento).
for (const evento of eventosDoArtefato()) {
  if (!evento.comPorta) continue;
  ipcRenderer.on(evento.nome, (ocorrencia, dados: unknown) => {
    if (typeof dados !== 'object' || dados === null) return;
    window.postMessage({ ...dados, marcador: MARCADOR_DE_PORTA }, window.location.origin, [...ocorrencia.ports]);
  });
}

if (__MIMIC_TESTE__) instalarPonteDeTeste(api);
