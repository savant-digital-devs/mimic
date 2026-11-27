import './seguranca/aplicar-nonce';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@xterm/xterm/css/xterm.css';
import './estilo/tokens.css';
import './estilo/temas.css';
import './estilos.css';
import { App } from './App';
import { LimiteDeErro } from './casca/LimiteDeErro';
import { fonteDoPrincipal } from './estado/fonte';
import { criarLoja } from './estado/loja';
import { ContextoDaLoja } from './estado/usar-loja';
import { comAvisosDeTeste, ganchoTeste } from './terminal/gancho-teste';

// O nonce dos estilos é aplicado por './seguranca/aplicar-nonce', o primeiro import (a ordem dos imports é a da avaliação).
if (__MIMIC_TESTE__) ganchoTeste.instalar();

const raiz = document.getElementById('raiz');
if (!raiz) throw new Error('Elemento #raiz não encontrado em index.html.');

// Uma loja por carga da página, alimentada pelo principal pela API gerada (window.mimic).
const fonte = fonteDoPrincipal(window.mimic);
const loja = criarLoja(__MIMIC_TESTE__ ? comAvisosDeTeste(fonte) : fonte);
void loja.iniciar();

createRoot(raiz).render(
  <StrictMode>
    {/* R-06.11: erro ao desenhar a janela mostra "Algo deu errado", com "Recarregar a interface". */}
    <LimiteDeErro>
      <ContextoDaLoja.Provider value={loja}>
        <App />
      </ContextoDaLoja.Provider>
    </LimiteDeErro>
  </StrictMode>,
);
