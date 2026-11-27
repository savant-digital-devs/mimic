import { describe, expect, it } from 'vitest';
import { gerarArquivoDaPersona, novaPersona, type Persona } from './agentes-dados';
import { lerArquivoDaPersona } from './agentes-arquivo';
import { montarOrganograma } from './equipes';

const persona = (nome: string, equipe?: Persona['equipe']): Persona => ({ ...novaPersona([]), id: `global/${nome}`, nome, equipe });

describe('organograma das equipes (D-287)', () => {
  it('na ordem do fluxo (produto, desenvolvimento, QA), líder no topo, capitães em ordem, a base fora e quem não tem equipe à parte', () => {
    const o = montarOrganograma([
      persona('Yura', { id: 'qa', nivel: 'capitao' }),
      persona('Maculado', { id: 'qa', nivel: 'base' }),
      persona('Radahn', { id: 'qa', nivel: 'lider' }),
      persona('Blaidd', { id: 'qa', nivel: 'capitao' }),
      persona('Rennala', { id: 'produto', nivel: 'lider' }),
      persona('Radagon', { id: 'desenvolvimento', nivel: 'capitao' }),
      persona('Avulsa'),
    ]);
    expect(o.equipes.map((e) => [e.id, e.lider?.nome ?? null, e.capitaes.map((c) => c.nome)])).toEqual([
      ['produto', 'Rennala', []],
      ['desenvolvimento', null, ['Radagon']],
      ['qa', 'Radahn', ['Blaidd', 'Yura']],
    ]);
    expect(o.semEquipe.map((p) => p.nome)).toEqual(['Avulsa']);
  });

  it('equipe só de base não aparece', () => {
    expect(montarOrganograma([persona('Maculado', { id: 'qa', nivel: 'base' })]).equipes).toEqual([]);
  });

  it('a equipe passa pela chave mimic e volta igual ao gravar pelo Mimic', () => {
    const arquivo = '---\nname: radahn\ndescription: "Líder de QA"\nmodel: opus\nmimic: {"nome":"Radahn","papel":"Líder de QA","matiz":"rosa","equipe":"qa","nivel":"lider"}\n---\n\nCorpo.\n';
    const lida = lerArquivoDaPersona('radahn', 'global', arquivo);
    expect(lida.equipe).toEqual({ id: 'qa', nivel: 'lider' });
    expect(lerArquivoDaPersona('radahn', 'global', gerarArquivoDaPersona(lida)).equipe).toEqual({ id: 'qa', nivel: 'lider' });
  });

  it('nível desconhecido ou sem id: sem equipe', () => {
    const semNivel = lerArquivoDaPersona('x', 'global', '---\nname: x\nmimic: {"equipe":"qa","nivel":"general"}\n---\n');
    const semId = lerArquivoDaPersona('y', 'global', '---\nname: y\nmimic: {"nivel":"lider"}\n---\n');
    expect([semNivel.equipe, semId.equipe]).toEqual([undefined, undefined]);
  });
});
