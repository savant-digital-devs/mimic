import './seguranca/aplicar-nonce';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@xterm/xterm/css/xterm.css';
import './estilo/tokens.css';
import './estilos.css';
import { App } from './App';
import { ganchoTeste } from './terminal/gancho-teste';

// O nonce dos estilos é aplicado por './seguranca/aplicar-nonce', o primeiro import (a ordem dos imports é a da avaliação).
if (__MIMIC_TESTE__) ganchoTeste.instalar();

const raiz = document.getElementById('raiz');
if (!raiz) throw new Error('Elemento #raiz não encontrado em index.html.');

createRoot(raiz).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
