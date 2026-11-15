// Canais do artefato de teste (grupo `teste`): o teste lê arquivos do projeto e cria e encerra terminais pela interface.
// No produto criar e encerrar terminal é só do principal (R-05.15). Este módulo só é importado sob `if (__MIMIC_TESTE__)`
// e some do build de uso diário.
import { definirCanaisDeTeste } from '../../compartilhado/canais-teste';
import { falha, ok, type Resultado } from '../../compartilhado/erros';
import { lerNoProjeto } from '../arquivos/operacoes';
import type { ControleDoSistemaDeTeste } from '../sistema/sistema-de-teste';
import { PROJETO_PROVISORIO } from '../terminais/ipc';
import type { Supervisor } from '../terminais/supervisor';
import type { ProjetosDeTeste } from './projetos-de-teste';
import type { Registro } from './registrar';

export interface DependenciasDeTeste {
  supervisor: Supervisor;
  contagemDeBarradas(): number;
  projetos: ProjetosDeTeste;
  /** O controle do Sistema de teste (seletor de pasta, chamadas); ausente fora do artefato de teste. */
  controleDoSistema?: ControleDoSistemaDeTeste | undefined;
  /** O projeto ativo e disponível, onde o terminal de teste ganha aba; `null` (ou ausente): o provisório, na pasta de dados. */
  projetoParaTerminal?: (() => string | null) | undefined;
}

export function instalarIpcDeTeste(registro: Registro, { supervisor, contagemDeBarradas, projetos, controleDoSistema, projetoParaTerminal }: DependenciasDeTeste): void {
  const canais = definirCanaisDeTeste();

  registro.registrarCanal(canais.lerRelativo, async ({ projetoId, pastaId, relativo }) => {
    // A raiz vem da tabela do principal. Nada do que veio da interface vai além de ids e do caminho relativo: nunca
    // a raiz nem os ganchos de teste das operações de arquivo.
    const raiz = projetos.get(projetoId)?.get(pastaId);
    if (raiz === undefined) return falha('NAO_ENCONTRADO', 'Projeto ou pasta não encontrado.');
    const lido = await lerNoProjeto(raiz, relativo);
    if (!lido.ok) return lido;
    const bytes = lido.valor.bytes;
    return ok({ tamanho: bytes.length, texto: Buffer.from(bytes).toString('utf8') });
  });

  registro.registrarCanal(canais.criarTerminal, async ({ args }) => {
    // Com projeto ativo, o terminal é dele (ganha aba na visão Terminal e abre na pasta do projeto); sem, é do provisório.
    // Só os argumentos do shell são do teste; o resto segue o caminho do produto, inclusive a observação de "em execução".
    const terminal = await supervisor.criar(projetoParaTerminal?.() ?? PROJETO_PROVISORIO, { args });
    supervisor.observar(terminal.id);
    return ok({ id: terminal.id });
  });

  registro.registrarCanal(canais.encerrarTerminal, async ({ terminalId }) => {
    if (!supervisor.obter(terminalId)) return falha('NAO_ENCONTRADO', 'Terminal não encontrado.');
    await supervisor.encerrar(terminalId);
    return ok(null);
  });

  // Controle do Sistema de teste: quem escolhe a pasta é o teste. Sem o controle (não deveria ocorrer no artefato de teste), falha.
  const comControle = <T>(usar: (controle: ControleDoSistemaDeTeste) => T): Resultado<T> => (controleDoSistema ? ok(usar(controleDoSistema)) : falha('INESPERADO'));
  registro.registrarCanal(canais.sistemaProximaPasta, ({ caminho }) => comControle((c) => (c.proximaPasta(caminho), null)));
  registro.registrarCanal(canais.sistemaSegurarSeletor, () => comControle((c) => (c.segurarSeletor(), null)));
  registro.registrarCanal(canais.sistemaLiberarSeletor, ({ caminho }) => comControle((c) => (c.liberarSeletor(caminho), null)));
  registro.registrarCanal(canais.sistemaChamadas, () => comControle((c) => ({ chamadas: c.chamadas() })));

  registro.registrarCanal(canais.barradas, () => ok({ total: contagemDeBarradas() }));
}
