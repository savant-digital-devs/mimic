// Rodar um comando num terminal novo do projeto (D-258, D-259): git que escreve ou fala com a rede (puxar, enviar, trocar de
// branch, commit) e as perguntas ao Kaiser rodam à vista, num terminal do projeto, como se a pessoa tivesse digitado. Assim
// o Mimic não ganha rede nem execução própria (RG-1): é o shell da pessoa, com os ganchos e o login dela.
import type { Loja } from '../estado/loja';
import { deixarComandoPendente } from './comandos-pendentes';
import { estadoDosTerminais } from './fonte-dos-terminais';

/**
 * Texto entre aspas simples do PowerShell (pwsh e o do Windows): nada dentro é interpretado. Cada aspa dobra — inclusive as
 * tipográficas ‘ ’ ‚ ‛, que o PowerShell também lê como aspa simples e que, sem dobrar, fechariam a string.
 */
export function entreAspas(texto: string): string {
  return `'${texto.replace(/['‘’‚‛]/g, '$&$&')}'`;
}

/** Recusa texto com quebra de linha ou caractere de controle: viraria mais de um comando no shell. */
export function textoSeguro(texto: string): boolean {
  // eslint-disable-next-line no-control-regex
  return texto.length > 0 && texto.length <= 4_096 && !/[\u0000-\u001f\u007f]/.test(texto);
}

/**
 * Cria um terminal no projeto, leva a área principal para a visão Terminal (em Dividir, fica) e deixa o comando pendente
 * para a sessão escrever ao se anexar. Devolve falso se o terminal não pôde ser criado.
 */
export async function rodarNoTerminal(loja: Loja, projetoId: string, comando: string): Promise<boolean> {
  const projeto = loja.obter().projetos.projetos.find((p) => p.id === projetoId);
  if (!projeto || projeto.estado !== 'disponivel') return false;
  if (projeto.interface.visao === 'editor') await loja.mudarInterface(projetoId, { visao: 'terminal' });
  const criado = await estadoDosTerminais().criar(projetoId);
  if (!criado.ok) return false;
  deixarComandoPendente(criado.terminalId, comando);
  return true;
}
