// Canais da área de transferência e dos links (fatia 05; R-05.6, R-05.7) sobre o `Sistema`, o ponto único do principal para
// o que sai da janela. A interface não tem área de transferência própria (toda permissão é negada, D-051) e não abre
// endereço nenhum: aqui só `http` e `https` passam, e qualquer outro esquema vira o aviso "Link bloqueado: <esquema>".
import { areaDeTransferenciaEscrever, areaDeTransferenciaLer, linksAbrir, LIMITE_DA_AREA_DE_TRANSFERENCIA } from '../../compartilhado/canais-sistema';
import { falha, ok } from '../../compartilhado/erros';
import { ESQUEMA_DESCONHECIDO, esquemaDoLink, esquemaPermitido } from '../../compartilhado/links';
import { linkBloqueado } from '../../compartilhado/textos';
import type { ListaDeAvisos } from '../projetos/avisos';
import type { Sistema } from '../sistema/sistema';
import type { Registro } from './registrar';

export interface DependenciasDosCanaisDoSistema {
  sistema: Pick<Sistema, 'abrirLink' | 'copiarTexto' | 'lerTexto'>;
  avisos: Pick<ListaDeAvisos, 'acrescentar'>;
}

export function instalarIpcDoSistema(registro: Registro, { sistema, avisos }: DependenciasDosCanaisDoSistema): void {
  registro.registrarCanal(areaDeTransferenciaLer, async () => {
    const lido = await sistema.lerTexto(LIMITE_DA_AREA_DE_TRANSFERENCIA);
    return lido.ok ? ok({ texto: lido.valor }) : lido;
  });

  registro.registrarCanal(areaDeTransferenciaEscrever, ({ texto }) => {
    const copiado = sistema.copiarTexto(texto, LIMITE_DA_AREA_DE_TRANSFERENCIA);
    return copiado.ok ? ok(null) : copiado;
  });

  registro.registrarCanal(linksAbrir, async ({ url }) => {
    // O endereço vem da saída de um programa (não confiável): o esquema decide antes de qualquer tentativa de abrir, e o
    // aviso mostra só o esquema (letras, dígitos, `+`, `.` e `-`), nunca o endereço.
    const esquema = esquemaDoLink(url);
    const bloquear = () => {
      avisos.acrescentar({ nivel: 'aviso', texto: linkBloqueado(esquema ?? ESQUEMA_DESCONHECIDO) });
      return ok({ aberto: false });
    };
    if (!esquemaPermitido(esquema)) return bloquear();
    const aberto = await sistema.abrirLink(url);
    if (aberto.ok) return ok({ aberto: true });
    // `http` que o ponto único recusa (credencial no endereço, longo demais, malformado) também é link bloqueado.
    return aberto.erro.codigo === 'ENTRADA_INVALIDA' ? bloquear() : falha(aberto.erro.codigo);
  });
}
