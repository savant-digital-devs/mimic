import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@xterm/xterm/css/xterm.css';
import './estilos.css';
import { App } from './App';
import { aplicarNonceNosEstilos } from './seguranca/nonce-de-estilos';
import { ganchoTeste } from './terminal/gancho-teste';

// Antes de qualquer biblioteca: todo <style> criado em tempo de execução (o xterm cria alguns) leva o nonce desta carga.
aplicarNonceNosEstilos();
if (__MIMIC_TESTE__) ganchoTeste.instalar();

const raiz = document.getElementById('raiz');
if (!raiz) throw new Error('Elemento #raiz não encontrado em index.html.');

createRoot(raiz).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
