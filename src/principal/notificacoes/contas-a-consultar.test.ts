import { describe, expect, it } from 'vitest';
import type { Perfil } from '../../compartilhado/identidade';
import type { WorkspaceNaBarra } from '../../compartilhado/projetos/visao';
import { CORES_DE_PROJETO } from '../../compartilhado/projetos/cores';
import { TEMAS_DO_PROJETO } from '../../compartilhado/projetos/interface-do-projeto';
import { ICONE_PADRAO_DO_WORKSPACE } from '../../compartilhado/workspaces';
import { contasAConsultar } from './contas-a-consultar';

const VAZIA = 'C:\\dados\\gh-vazio';

function perfil(nome: string, ghdir: string | null, owners: string[] = []): Perfil {
  return { nome, nomeDoAutor: nome, email: `${nome}@exemplo.com`, ghuser: null, ghdir, owners };
}

function perfisDe(lista: Perfil[]) {
  return {
    lista: () => lista,
    pastaVazia: () => VAZIA,
    pastaDaConta: (nome: string | null) => {
      if (nome === null) return null;
      const p = lista.find((x) => x.nome === nome);
      return p ? p.ghdir : VAZIA;
    },
  };
}

function ws(id: string, perfilDoWs: string | null): WorkspaceNaBarra {
  return {
    id,
    nome: id,
    icone: ICONE_PADRAO_DO_WORKSPACE,
    cor: CORES_DE_PROJETO[0],
    tema: TEMAS_DO_PROJETO[0],
    perfil: perfilDoWs,
    pastaRaiz: null,
    projetoIds: [],
    indicadores: { execucao: 0, indisponivel: 0, verificando: 0, alerta: 0 },
  };
}

describe('contasAConsultar', () => {
  it('CA-18.10: dois workspaces de perfis com pastas diferentes dão duas contas; mesma pasta por dois perfis dá uma, com os owners unidos', () => {
    const perfis = perfisDe([
      perfil('savant', 'C:\\gh\\savant', ['Savant-Org']),
      perfil('pessoal', 'C:\\gh\\pessoal', ['eu']),
      perfil('savant-2', 'c:\\GH\\Savant\\', ['savant-org', 'outra']),
    ]);

    expect(contasAConsultar({ workspaces: [ws('w1', 'savant'), ws('w2', 'pessoal')] }, perfis)).toEqual([
      { chave: 'C:\\gh\\savant', pasta: 'C:\\gh\\savant', perfil: 'savant', owners: ['Savant-Org'] },
      { chave: 'C:\\gh\\pessoal', pasta: 'C:\\gh\\pessoal', perfil: 'pessoal', owners: ['eu'] },
    ]);

    // Review Focus: o mesmo ghdir em dois workspaces, com perfis de nomes diferentes, é uma consulta só.
    expect(contasAConsultar({ workspaces: [ws('w1', 'savant'), ws('w2', 'savant-2'), ws('w3', 'savant')] }, perfis)).toEqual([
      { chave: 'C:\\gh\\savant', pasta: 'C:\\gh\\savant', perfil: 'savant', owners: ['Savant-Org', 'outra'] },
    ]);
  });

  it('CA-18.10: Geral com Nenhum é a conta padrão; perfil inválido não é consultado', () => {
    const perfis = perfisDe([perfil('sem-pasta', null, ['org']), perfil('filtrado', 'C:\\gh\\f', ['org'])]);

    expect(contasAConsultar({ workspaces: [ws('geral', null)] }, perfis)).toEqual([{ chave: 'padrao', pasta: null, perfil: null, owners: [] }]);

    // Perfil sumido ou inválido usa a pasta vazia do Mimic: não é consultado.
    expect(contasAConsultar({ workspaces: [ws('w1', 'sumido')] }, perfis)).toEqual([]);

    // Perfil sem ghdir é a pasta padrão; com "Nenhum" na mesma conta, nada filtra (Nenhum não filtra).
    expect(contasAConsultar({ workspaces: [ws('w1', 'sem-pasta')] }, perfis)).toEqual([{ chave: 'padrao', pasta: null, perfil: 'sem-pasta', owners: ['org'] }]);
    expect(contasAConsultar({ workspaces: [ws('w1', 'sem-pasta'), ws('geral', null), ws('w2', 'filtrado')] }, perfis)).toEqual([
      { chave: 'padrao', pasta: null, perfil: 'sem-pasta', owners: [] },
      { chave: 'C:\\gh\\f', pasta: 'C:\\gh\\f', perfil: 'filtrado', owners: ['org'] },
    ]);

    expect(contasAConsultar({ workspaces: [] }, perfis)).toEqual([]);
  });
});
