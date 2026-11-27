// D-288: o que a seção "Atualização" das Configurações mostra para cada fase da atualização (D-278). Puro, para teste.
import type { EstadoDaAtualizacao } from '../../compartilhado/canais-atualizacao';
import { formatarMegas } from '../casca/AtualizacaoNaBarra';

export type AcaoDaAtualizacao = 'verificar' | 'baixar' | 'reiniciar';

export interface DescricaoDaAtualizacao {
  /** A versão instalada para mostrar: a do lançamento, ou a do pacote quando o build não saiu de um lançamento. */
  versao: string;
  /** A situação em uma frase. */
  situacao: string;
  /** A ação principal oferecida além de "Procurar atualização", se houver. */
  principal: { acao: Exclude<AcaoDaAtualizacao, 'verificar'>; rotulo: string } | null;
  /** "Procurar atualização" pode ser clicado agora. */
  podeProcurar: boolean;
}

export function descreverAtualizacao(estado: EstadoDaAtualizacao | null, versaoDoPacote: string | null): DescricaoDaAtualizacao {
  const nova = estado?.nova ?? '';
  const versao = estado?.atual ?? (versaoDoPacote === null ? '…' : `${versaoDoPacote} (build local, fora dos lançamentos)`);
  if (estado === null) return { versao, situacao: 'Consultando…', principal: null, podeProcurar: false };
  const base = { versao, principal: null, podeProcurar: true };
  switch (estado.fase) {
    case 'desligada':
      return { ...base, situacao: 'Este build não se atualiza sozinho (desenvolvimento ou teste).', podeProcurar: false };
    case 'verificando':
      return { ...base, situacao: 'Procurando versão nova…', podeProcurar: false };
    case 'em-dia':
      return { ...base, situacao: 'Você está na versão mais nova publicada.' };
    case 'disponivel':
      return { ...base, situacao: `Versão ${nova} disponível (${formatarMegas(estado.tamanho)}).`, principal: { acao: 'baixar', rotulo: `Baixar e instalar ${nova}` } };
    case 'baixando':
      return { ...base, situacao: `Baixando a ${nova}…`, podeProcurar: false };
    case 'instalando':
      return { ...base, situacao: `Instalando a ${nova}…`, podeProcurar: false };
    case 'pronta':
      return { ...base, situacao: `Versão ${nova} instalada. Vale ao reiniciar.`, principal: { acao: 'reiniciar', rotulo: 'Reiniciar agora' }, podeProcurar: false };
    case 'sem-gh':
      return { ...base, situacao: 'O GitHub CLI (gh) não está instalado neste computador. Instale-o para receber atualizações.' };
    case 'sem-login':
      return { ...base, situacao: 'O gh não tem conta logada. Rode "gh auth login" num terminal e procure de novo.' };
    case 'sem-acesso':
      return { ...base, situacao: 'Nenhuma conta logada no gh enxerga o repositório do Mimic. Entre com a conta que tem acesso (tela Contas) e procure de novo.' };
    case 'falhou':
      return {
        ...base,
        situacao: estado.mensagem ?? 'A atualização falhou.',
        principal: estado.nova ? { acao: 'baixar', rotulo: `Tentar baixar ${estado.nova} de novo` } : null,
      };
  }
}
