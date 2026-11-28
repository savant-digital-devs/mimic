// Cenário dos testes do serviço de projetos com a sonda de verdade: roda DENTRO do processo principal do Electron (aberto por
// comElectron). Armazém, terminais e tipo de unidade são falsos (o tipo de unidade tem teste próprio); a sonda é a real, porque
// a "mesma pasta" depende da chave que ela resolve no disco.
import { ServicoDeProjetos } from '../../src/principal/projetos/servico';
import { Sonda } from '../../src/principal/projetos/sonda';
import { ProjetosPadrao } from '../../src/principal/dados/esquemas';
import type { Aviso, VisaoDosProjetos } from '../../src/compartilhado/projetos/visao';
import type { Resultado } from '../../src/compartilhado/erros';

let servico: ServicoDeProjetos | undefined;
let sonda: Sonda | undefined;
const avisos: Omit<Aviso, 'id'>[] = [];

function atual(): ServicoDeProjetos {
  if (!servico) throw new Error('chame iniciar() antes');
  return servico;
}

export async function iniciar(opcoes: { chaveDaPastaDeDados: string }): Promise<void> {
  sonda = new Sonda({ caminhoSonda: process.env.MIMIC_SONDA_CJS });
  let contador = 0;
  servico = new ServicoDeProjetos({
    armazem: { alterar: () => undefined },
    inicial: ProjetosPadrao,
    descartados: [],
    somenteMemoria: false,
    sonda,
    tipoDeUnidade: () => Promise.resolve('fixa'),
    chaveDaPastaDeDados: opcoes.chaveDaPastaDeDados,
    terminais: { listar: () => [], encerrar: () => Promise.resolve() },
    avisar: (aviso) => avisos.push(aviso),
    novoId: () => `p${++contador}`,
  });
  await servico.iniciar();
}

export function abrir(caminho: string): Promise<Resultado<{ projetoId: string } | null>> {
  return atual().abrirCaminho(caminho);
}

export function visao(): VisaoDosProjetos {
  return atual().visao();
}

export function avisosRecebidos(): Omit<Aviso, 'id'>[] {
  return [...avisos];
}

export function limpar(): void {
  sonda?.encerrar();
}
