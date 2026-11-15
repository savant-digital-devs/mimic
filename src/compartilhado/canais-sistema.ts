// Canais da área de transferência e dos links (fatia 05; R-05.6 e R-05.7). Entram no contrato por `canais.ts`; só o
// principal e o preload importam este módulo (D-139). A interface não tem `navigator.clipboard` (toda permissão é negada,
// D-051) nem abre endereço nenhum: o principal lê e escreve a área de transferência e é o ponto único que abre `http` e
// `https` no navegador padrão (D-163, D-164).
import { z } from 'zod';
import { definirCanal } from './definir';
import { TAMANHO_MAXIMO_DO_LINK_RECEBIDO } from './links';

/** Maior texto que atravessa os canais da área de transferência, em caracteres (o canal ainda limita a mensagem a 4 MiB). */
export const LIMITE_DA_AREA_DE_TRANSFERENCIA = 1_000_000;
const LIMITE_DA_MENSAGEM = 4 * 1_048_576;

const SEM_PROJETO_NEM_ARQUIVO = {
  'projeto-inexistente': 'não recebe projeto',
  'fora-do-projeto': 'não toca arquivos',
  'recurso-inexistente': 'não recebe identificador de recurso',
} as const;

/** O texto da área de transferência (vazio se não há texto), para colar no terminal (R-05.6). */
export const areaDeTransferenciaLer = definirCanal('areaDeTransferencia.ler', z.strictObject({}), z.strictObject({ texto: z.string().max(LIMITE_DA_AREA_DE_TRANSFERENCIA) }), {
  limiteBytes: LIMITE_DA_MENSAGEM,
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido'],
  naoSeAplica: SEM_PROJETO_NEM_ARQUIVO,
});

/** Escreve o texto selecionado no terminal na área de transferência (R-05.6). */
export const areaDeTransferenciaEscrever = definirCanal('areaDeTransferencia.escrever', z.strictObject({ texto: z.string().min(1).max(LIMITE_DA_AREA_DE_TRANSFERENCIA) }), z.null(), {
  limiteBytes: LIMITE_DA_MENSAGEM,
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido'],
  naoSeAplica: SEM_PROJETO_NEM_ARQUIVO,
});

/**
 * Pede para abrir um link da saída do terminal (R-05.7). O principal abre só `http` e `https`; qualquer outro esquema (e
 * endereço que o ponto único recusa) vira o aviso "Link bloqueado: <esquema>" e a resposta diz `aberto: false`.
 */
export const linksAbrir = definirCanal('links.abrir', z.strictObject({ url: z.string().min(1).max(TAMANHO_MAXIMO_DO_LINK_RECEBIDO) }), z.strictObject({ aberto: z.boolean() }), {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido'],
  naoSeAplica: SEM_PROJETO_NEM_ARQUIVO,
});

export const CANAIS_DO_SISTEMA = [areaDeTransferenciaLer, areaDeTransferenciaEscrever, linksAbrir] as const;
