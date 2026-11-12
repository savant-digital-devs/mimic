// Tudo o que o principal registra no contrato, num lugar só. O inventário (docs/produto/canais.md) chama esta mesma função
// com dependências de mentira e lê o que ficou registrado: o documento descreve o código, não uma lista paralela.
import type { Supervisor } from '../terminais/supervisor';
import { instalarIpcDeTerminais } from '../terminais/ipc';
import { instalarIpcDoApp } from './app';
import type { ProjetosDeTeste } from './projetos-de-teste';
import type { Registro } from './registrar';
import type { ControleDoSistemaDeTeste } from '../sistema/sistema-de-teste';
import { instalarIpcDeTeste } from './teste';

export interface DependenciasDoPrincipal {
  versao(): string;
  supervisor: Supervisor;
  /** Só usadas no artefato de teste. */
  contagemDeBarradas(): number;
  projetosDeTeste: ProjetosDeTeste;
  controleDoSistema?: ControleDoSistemaDeTeste | undefined;
}

export function instalarCanais(registro: Registro, dependencias: DependenciasDoPrincipal): void {
  instalarIpcDoApp(registro, dependencias.versao);
  instalarIpcDeTerminais(registro, dependencias.supervisor);
  if (__MIMIC_TESTE__) {
    instalarIpcDeTeste(registro, { supervisor: dependencias.supervisor, contagemDeBarradas: dependencias.contagemDeBarradas, projetos: dependencias.projetosDeTeste, controleDoSistema: dependencias.controleDoSistema });
  }
}
