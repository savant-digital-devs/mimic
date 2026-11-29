// F-18: quais contas do GitHub o sino consulta. Uma por pasta do `gh` distinta entre os workspaces abertos (o mesmo `ghdir`
// em dois perfis de nomes diferentes é uma consulta só, Review Focus da fatia 19). Puro: sem Node além dos tipos.
import type { VisaoDosProjetos } from '../../compartilhado/projetos/visao';
import type { ServicoDePerfis } from '../identidade/perfis';

export interface ContaParaConsulta {
  /** A pasta do `gh` da conta, ou `'padrao'` para a pasta padrão do `gh`. */
  chave: string;
  /** `null` é a pasta padrão do `gh`. */
  pasta: string | null;
  /** O nome do primeiro perfil (na ordem dos workspaces) que usa a conta; `null` em "Nenhum". */
  perfil: string | null;
  /** Os `owner` unidos dos perfis da conta; vazio = sem filtro (um perfil sem `owner`, ou "Nenhum", libera a conta toda). */
  owners: string[];
}

/** Windows não diferencia caixa e a barra final não muda a pasta. */
const chaveDaPasta = (pasta: string): string => pasta.replace(/[\\/]+$/u, '').toLowerCase();

export function contasAConsultar(
  visao: Pick<VisaoDosProjetos, 'workspaces'>,
  perfis: Pick<ServicoDePerfis, 'lista' | 'pastaDaConta' | 'pastaVazia'>,
): ContaParaConsulta[] {
  const vazia = chaveDaPasta(perfis.pastaVazia());
  const lista = perfis.lista();
  const contas = new Map<string, { conta: ContaParaConsulta; semFiltro: boolean; vistos: Set<string> }>();
  for (const ws of visao.workspaces) {
    const pasta = perfis.pastaDaConta(ws.perfil);
    // Perfil inválido, sumido ou de nome desconhecido: a pasta vazia do Mimic não é consultada.
    if (pasta !== null && chaveDaPasta(pasta) === vazia) continue;
    const owners = ws.perfil === null ? [] : (lista.find((p) => p.nome === ws.perfil)?.owners ?? []);
    const id = pasta === null ? 'padrao' : `pasta:${chaveDaPasta(pasta)}`;
    let item = contas.get(id);
    if (!item) {
      item = { conta: { chave: pasta ?? 'padrao', pasta, perfil: ws.perfil, owners: [] }, semFiltro: false, vistos: new Set() };
      contas.set(id, item);
    }
    if (owners.length === 0) item.semFiltro = true;
    for (const owner of owners) {
      const chave = owner.toLowerCase();
      if (item.vistos.has(chave)) continue;
      item.vistos.add(chave);
      item.conta.owners.push(owner);
    }
  }
  return [...contas.values()].map(({ conta, semFiltro }) => (semFiltro ? { ...conta, owners: [] } : conta));
}
