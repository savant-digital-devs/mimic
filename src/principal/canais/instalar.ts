// Tudo o que o principal registra no contrato, num lugar só. O inventário (docs/produto/canais.md) chama esta mesma função
// com dependências de mentira e lê o que ficou registrado: o documento descreve o código, não uma lista paralela.
import type { Resultado } from '../../compartilhado/erros';
import type { Supervisor } from '../terminais/supervisor';
import { instalarIpcDeTerminais, type DependenciasDosCanaisDeTerminais } from '../terminais/ipc';
import { instalarIpcDoApp } from './app';
import { instalarIpcDaArvore, type DependenciasDosCanaisDaArvore } from './arvore';
import { instalarIpcDoContexto, type DependenciasDosCanaisDoContexto } from './contexto';
import { instalarIpcDoEditor, type DependenciasDosCanaisDoEditor } from './editor';
import { instalarIpcDoFechamento, type DependenciasDosCanaisDoFechamento } from './fechamento';
import { instalarIpcDoGit, type DependenciasDosCanaisDoGit } from './git';
import { instalarIpcDoIndice, type DependenciasDosCanaisDoIndice } from './indice';
import { instalarIpcDoKaiser, type DependenciasDosCanaisDoKaiser } from './kaiser';
import { instalarIpcDoClaude, type DependenciasDosCanaisDoClaude } from './claude';
import { instalarIpcDasContas, type DependenciasDosCanaisDasContas } from './contas';
import { instalarIpcDaAtualizacao, type DependenciasDosCanaisDaAtualizacao } from './atualizacao';
import { instalarIpcDoGithub, type DependenciasDosCanaisDoGithub } from './github';
import { instalarIpcDasNotificacoes, type DependenciasDosCanaisDasNotificacoes } from './notificacoes';
import { instalarIpcDaLinguagem, type DependenciasDosCanaisDaLinguagem } from './linguagem';
import { instalarIpcDeProjetos, type DependenciasDosCanaisDeProjetos } from './projetos';
import type { ProjetosDeTeste } from './projetos-de-teste';
import type { Registro } from './registrar';
import { instalarIpcDoSistema, type DependenciasDosCanaisDoSistema } from './sistema';
import type { ControleDoSistemaDeTeste } from '../sistema/sistema-de-teste';
import { instalarIpcDeTeste } from './teste';

export interface DependenciasDoPrincipal {
  versao(): string;
  /** "Abrir pasta de logs" das configurações do Mimic (R-08.5). */
  abrirPastaDeLogs(): Promise<Resultado<unknown>>;
  supervisor: Supervisor;
  /** Abas de terminal por projeto: listar, criar, fechar, reiniciar e a porta (F-05; fatia 05). */
  terminais: DependenciasDosCanaisDeTerminais;
  /** Área de transferência e links, pelo ponto único do principal (fatia 05). */
  sistema: DependenciasDosCanaisDoSistema;
  /** Projetos, árvore mínima, avisos e `app.estado` (plano 03, tarefa 8). */
  projetos: DependenciasDosCanaisDeProjetos;
  /** Árvore completa: listagem, observação, copiar caminho e Explorer por item (plano 04, tarefa 5). */
  arvore: DependenciasDosCanaisDaArvore;
  /** Branch na barra de status: o estado git de cada projeto aberto (F-10; fatia 04). */
  git: DependenciasDosCanaisDoGit;
  /** Editor: abrir, salvar e soltar arquivo, e as configurações do Mimic (F-03; fatia 06). */
  editor: DependenciasDosCanaisDoEditor;
  /** Recuperação de texto não salvo, fechamento da janela e erro inesperado da interface (F-13, F-14, R-06.11; fatia 08). */
  fechamento: DependenciasDosCanaisDoFechamento;
  /** Abrir arquivo pelo nome: a busca na lista de arquivos do projeto (F-12; fatia 09). */
  indice: DependenciasDosCanaisDoIndice;
  /** Painel de contexto: task, PR, vínculo por branch e o token do ClickUp (F-16; fatia 11). */
  contexto: DependenciasDosCanaisDoContexto;
  /** Inteligência de linguagem: o canal do protocolo, o estado dos servidores e "Reiniciar" (F-15; fatia 13). */
  linguagem: DependenciasDosCanaisDaLinguagem;
  /** A conversa com o Kaiser no painel à direita (D-264). */
  kaiser: DependenciasDosCanaisDoKaiser;
  /** Personas e skills do Claude Code, os arquivos em .claude (D-271). */
  claude: DependenciasDosCanaisDoClaude;
  /** As contas de IA, plano e limites (D-277). */
  contas: DependenciasDosCanaisDasContas;
  /** A atualização automática (D-278). */
  atualizacao: DependenciasDosCanaisDaAtualizacao;
  /** As contas do GitHub, que são as do `gh`, e a conta de cada projeto (D-281). */
  github: DependenciasDosCanaisDoGithub;
  /** O sino: avisos do agente, das PRs e da versão (F-18, D-316). */
  notificacoes: DependenciasDosCanaisDasNotificacoes;
  /** Só usadas no artefato de teste. */
  contagemDeBarradas(): number;
  projetosDeTeste: ProjetosDeTeste;
  controleDoSistema?: ControleDoSistemaDeTeste | undefined;
  /** Projeto em que `teste.criarTerminal` abre o terminal: o ativo, se está disponível; senão `null` (pasta de dados). */
  projetoParaTerminalDeTeste?: (() => string | null) | undefined;
}

export function instalarCanais(registro: Registro, dependencias: DependenciasDoPrincipal): void {
  instalarIpcDoApp(registro, { versao: dependencias.versao, abrirPastaDeLogs: dependencias.abrirPastaDeLogs });
  instalarIpcDeTerminais(registro, dependencias.terminais);
  instalarIpcDoSistema(registro, dependencias.sistema);
  instalarIpcDeProjetos(registro, dependencias.projetos);
  instalarIpcDaArvore(registro, dependencias.arvore);
  instalarIpcDoGit(registro, dependencias.git);
  instalarIpcDoEditor(registro, dependencias.editor);
  instalarIpcDoFechamento(registro, dependencias.fechamento);
  instalarIpcDoIndice(registro, dependencias.indice);
  instalarIpcDoContexto(registro, dependencias.contexto);
  instalarIpcDaLinguagem(registro, dependencias.linguagem);
  instalarIpcDoKaiser(registro, dependencias.kaiser);
  instalarIpcDoClaude(registro, dependencias.claude);
  instalarIpcDasContas(registro, dependencias.contas);
  instalarIpcDaAtualizacao(registro, dependencias.atualizacao);
  instalarIpcDoGithub(registro, dependencias.github);
  instalarIpcDasNotificacoes(registro, dependencias.notificacoes);
  if (__MIMIC_TESTE__) {
    instalarIpcDeTeste(registro, {
      supervisor: dependencias.supervisor,
      contagemDeBarradas: dependencias.contagemDeBarradas,
      projetos: dependencias.projetosDeTeste,
      controleDoSistema: dependencias.controleDoSistema,
      projetoParaTerminal: dependencias.projetoParaTerminalDeTeste,
    });
  }
}
