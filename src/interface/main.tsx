import './seguranca/aplicar-nonce';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@xterm/xterm/css/xterm.css';
import './estilo/tokens.css';
import './estilos.css';
import { App } from './App';
import { FONTE_SEM_PROJETOS } from './estado/fonte';
import { criarLoja } from './estado/loja';
import { ContextoDaLoja } from './estado/usar-loja';
import { comAvisosDeTeste, ganchoTeste } from './terminal/gancho-teste';

// O nonce dos estilos é aplicado por './seguranca/aplicar-nonce', o primeiro import (a ordem dos imports é a da avaliação).
if (__MIMIC_TESTE__) ganchoTeste.instalar();

const raiz = document.getElementById('raiz');
if (!raiz) throw new Error('Elemento #raiz não encontrado em index.html.');

// Uma loja por carga da página. A fonte provisória vira a do principal (window.mimic) na junção com a tarefa 8.
const loja = criarLoja(__MIMIC_TESTE__ ? comAvisosDeTeste(FONTE_SEM_PROJETOS) : FONTE_SEM_PROJETOS);
void loja.iniciar();

createRoot(raiz).render(
  <StrictMode>
    <ContextoDaLoja.Provider value={loja}>
      <App />
    </ContextoDaLoja.Provider>
  </StrictMode>,
);
