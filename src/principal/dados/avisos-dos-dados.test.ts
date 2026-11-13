import { describe, expect, it } from 'vitest';
import type { Aviso } from '../../compartilhado/projetos/visao';
import {
  CONFIGURACOES_REINICIADAS,
  DADOS_DESCARTADOS,
  DADOS_VERSAO_MAIS_NOVA,
  LISTA_REINICIADA,
  dadosIlegiveis,
  falhaAoGravarDados,
} from '../../compartilhado/textos';
import { AvisosDosDados, avisosDaPartida, type LeiturasDosDados } from './avisos-dos-dados';

const limpas = (): LeiturasDosDados => ({ projetos: { descartados: [] }, configuracoes: { descartados: [] }, janela: { descartados: [] } });
const com = (parcial: Partial<LeiturasDosDados>): LeiturasDosDados => ({ ...limpas(), ...parcial });
const erro = (texto: string): Omit<Aviso, 'id'> => ({ nivel: 'erro', texto });

describe('avisosDaPartida', () => {
  it('leitura limpa dos três arquivos não avisa', () => {
    expect(avisosDaPartida(limpas())).toEqual([]);
  });

  it('projetos.json reiniciado: a lista foi reiniciada', () => {
    expect(avisosDaPartida(com({ projetos: { aviso: 'reiniciado', descartados: [] } }))).toEqual([erro(LISTA_REINICIADA)]);
  });

  it('configuracoes.json reiniciado: as configurações voltaram ao padrão', () => {
    expect(avisosDaPartida(com({ configuracoes: { aviso: 'reiniciado', descartados: [] } }))).toEqual([erro(CONFIGURACOES_REINICIADAS)]);
  });

  it('janela.json reiniciado sozinho não avisa (D-138 (5))', () => {
    expect(avisosDaPartida(com({ janela: { aviso: 'reiniciado', descartados: [] } }))).toEqual([]);
  });

  it('janela.json reiniciado com campos descartados em projetos ou configurações: o aviso de descartados continua', () => {
    expect(avisosDaPartida(com({ janela: { aviso: 'reiniciado', descartados: [] }, projetos: { descartados: ['projetos[0].cor'] } }))).toEqual([erro(DADOS_DESCARTADOS)]);
    expect(avisosDaPartida(com({ janela: { aviso: 'reiniciado', descartados: [] }, configuracoes: { descartados: ['icones'] } }))).toEqual([erro(DADOS_DESCARTADOS)]);
  });

  it('cenário "corrompido" (os três reiniciados): lista e configurações, nessa ordem, um de cada; a janela não avisa', () => {
    const r = avisosDaPartida({
      projetos: { aviso: 'reiniciado', descartados: [] },
      configuracoes: { aviso: 'reiniciado', descartados: [] },
      janela: { aviso: 'reiniciado', descartados: [] },
    });
    expect(r).toEqual([erro(LISTA_REINICIADA), erro(CONFIGURACOES_REINICIADAS)]);
  });

  it('lista corrompida sem conseguir guardar a cópia (reiniciado com motivo): só o texto de ilegível, no lugar de "lista reiniciada" (D-138 (5))', () => {
    const r = avisosDaPartida(com({ projetos: { aviso: 'reiniciado', motivo: 'EM_USO', descartados: [] } }));
    expect(r).toEqual([erro(dadosIlegiveis('arquivo em uso por outro programa'))]);
    expect(r[0]!.texto).toBe('Não foi possível ler os dados do Mimic: arquivo em uso por outro programa. Nada será gravado até reabrir');
  });

  it('configurações ou janela corrompidas sem conseguir guardar a cópia: o mesmo texto de ilegível, uma vez por motivo', () => {
    const r = avisosDaPartida({
      projetos: { aviso: 'reiniciado', motivo: 'DISCO_CHEIO', descartados: [] },
      configuracoes: { aviso: 'reiniciado', motivo: 'DISCO_CHEIO', descartados: [] },
      janela: { aviso: 'reiniciado', motivo: 'ACESSO_NEGADO', descartados: [] },
    });
    expect(r).toEqual([erro(dadosIlegiveis('disco cheio')), erro(dadosIlegiveis('acesso negado'))]);
  });

  it('recuperado do .bak não avisa', () => {
    expect(avisosDaPartida(com({ projetos: { aviso: 'recuperado', descartados: [] } }))).toEqual([]);
  });

  it('recuperado com descartados na cópia: só o aviso de descartados', () => {
    expect(avisosDaPartida(com({ projetos: { aviso: 'recuperado', descartados: ['projetos[0].cor'] } }))).toEqual([erro(DADOS_DESCARTADOS)]);
  });

  it('versão mais nova nos três arquivos: o aviso da D-104 uma vez só', () => {
    const r = avisosDaPartida({
      projetos: { aviso: 'versao-mais-nova', descartados: [] },
      configuracoes: { aviso: 'versao-mais-nova', descartados: [] },
      janela: { aviso: 'versao-mais-nova', descartados: [] },
    });
    expect(r).toEqual([erro(DADOS_VERSAO_MAIS_NOVA)]);
  });

  it('ilegível leva o motivo da spec e "Nada será gravado até reabrir"', () => {
    const r = avisosDaPartida(com({ projetos: { aviso: 'ilegivel', motivo: 'EM_USO', descartados: [] } }));
    expect(r).toEqual([erro(dadosIlegiveis('arquivo em uso por outro programa'))]);
    expect(r[0]!.texto).toBe('Não foi possível ler os dados do Mimic: arquivo em uso por outro programa. Nada será gravado até reabrir');
  });

  it('ilegível sem motivo, ou com CONFLITO_DISCO (não é motivo), vira erro inesperado', () => {
    expect(avisosDaPartida(com({ janela: { aviso: 'ilegivel', descartados: [] } }))).toEqual([erro(dadosIlegiveis('erro inesperado (detalhe no log)'))]);
    expect(avisosDaPartida(com({ janela: { aviso: 'ilegivel', motivo: 'CONFLITO_DISCO', descartados: [] } }))).toEqual([erro(dadosIlegiveis('erro inesperado (detalhe no log)'))]);
  });

  it('ilegível em dois arquivos: um aviso por motivo diferente, um só para o mesmo motivo', () => {
    const iguais = avisosDaPartida(com({ projetos: { aviso: 'ilegivel', motivo: 'ACESSO_NEGADO', descartados: [] }, janela: { aviso: 'ilegivel', motivo: 'ACESSO_NEGADO', descartados: [] } }));
    expect(iguais).toEqual([erro(dadosIlegiveis('acesso negado'))]);
    const diferentes = avisosDaPartida(com({ projetos: { aviso: 'ilegivel', motivo: 'ACESSO_NEGADO', descartados: [] }, janela: { aviso: 'ilegivel', motivo: 'EM_USO', descartados: [] } }));
    expect(diferentes).toEqual([erro(dadosIlegiveis('acesso negado')), erro(dadosIlegiveis('arquivo em uso por outro programa'))]);
  });

  it('descartados em vários arquivos dão um aviso só, depois dos outros', () => {
    const r = avisosDaPartida({
      projetos: { aviso: 'versao-mais-nova', descartados: ['projetos[1].cor'] },
      configuracoes: { descartados: ['icones'] },
      janela: { descartados: ['x', 'y'] },
    });
    expect(r).toEqual([erro(DADOS_VERSAO_MAIS_NOVA), erro(DADOS_DESCARTADOS)]);
  });

  it('usa só a presença de descartados: o caminho nunca entra no texto (D-115)', () => {
    const r = avisosDaPartida(com({ projetos: { descartados: ['projetos[7].nomeExibicao', '?'] } }));
    expect(r).toEqual([erro(DADOS_DESCARTADOS)]);
    expect(JSON.stringify(r)).not.toContain('projetos[7]');
  });
});

describe('AvisosDosDados', () => {
  function montar() {
    const dados: Omit<Aviso, 'id'>[] = [];
    return { dados, avisos: new AvisosDosDados((a) => dados.push(a)) };
  }

  it('partida acrescenta os avisos da leitura', () => {
    const { dados, avisos } = montar();
    avisos.partida(com({ projetos: { aviso: 'reiniciado', descartados: [] } }));
    expect(dados).toEqual([erro(LISTA_REINICIADA)]);
  });

  it('descartados acusados pelo serviço na partida: avisa se a leitura ainda não avisou', () => {
    const { dados, avisos } = montar();
    avisos.partida(limpas());
    avisos.descartadosDoServico([]);
    expect(dados).toEqual([]);
    avisos.descartadosDoServico(['projetos[0].aberto']);
    expect(dados).toEqual([erro(DADOS_DESCARTADOS)]);
  });

  it('descartados do serviço depois da leitura que já avisou: não repete', () => {
    const { dados, avisos } = montar();
    avisos.partida(com({ projetos: { descartados: ['projetos[0].cor'] } }));
    avisos.descartadosDoServico(['projetos[0].cor', 'projetos[1].aberto']);
    expect(dados).toEqual([erro(DADOS_DESCARTADOS)]);
  });

  it('falha de gravação avisa uma vez até a próxima gravação boa do arquivo', () => {
    const { dados, avisos } = montar();
    avisos.falhaAoGravar('projetos', 'EM_USO');
    avisos.falhaAoGravar('projetos', 'EM_USO');
    avisos.falhaAoGravar('projetos', 'DISCO_CHEIO');
    expect(dados).toEqual([erro(falhaAoGravarDados('arquivo em uso por outro programa'))]);
    avisos.gravou('projetos');
    avisos.falhaAoGravar('projetos', 'DISCO_CHEIO');
    expect(dados).toEqual([erro(falhaAoGravarDados('arquivo em uso por outro programa')), erro(falhaAoGravarDados('disco cheio'))]);
  });

  it('gravação boa de outro arquivo não libera o aviso do que falhou', () => {
    const { dados, avisos } = montar();
    avisos.falhaAoGravar('janela', 'ACESSO_NEGADO');
    avisos.gravou('projetos');
    avisos.falhaAoGravar('janela', 'ACESSO_NEGADO');
    expect(dados).toHaveLength(1);
  });

  it('dois arquivos falhando pelo mesmo motivo ao mesmo tempo: um aviso só; motivo diferente avisa de novo', () => {
    const { dados, avisos } = montar();
    avisos.falhaAoGravar('projetos', 'DISCO_CHEIO');
    avisos.falhaAoGravar('janela', 'DISCO_CHEIO');
    expect(dados).toEqual([erro(falhaAoGravarDados('disco cheio'))]);
    avisos.falhaAoGravar('configuracoes', 'ACESSO_NEGADO');
    expect(dados).toEqual([erro(falhaAoGravarDados('disco cheio')), erro(falhaAoGravarDados('acesso negado'))]);
  });

  it('falha com CONFLITO_DISCO (não é motivo) vira erro inesperado', () => {
    const { dados, avisos } = montar();
    avisos.falhaAoGravar('projetos', 'CONFLITO_DISCO');
    expect(dados).toEqual([erro(falhaAoGravarDados('erro inesperado (detalhe no log)'))]);
  });
});
