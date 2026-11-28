import { describe, expect, it } from 'vitest';
import type { Perfil } from '../../compartilhado/identidade';
import { contaDoPerfil } from './conta-do-perfil';

const perfil = (nome: string, ghuser: string | null): Perfil => ({ nome, nomeDoAutor: nome, email: `${nome}@exemplo.com`, ghuser, ghdir: null, owners: [] });
const vazio = 'C:\\dados\\gh-vazio';
const perfis = {
  lista: () => [perfil('a', 'conta-a')],
  pastaDaConta: (nome: string | null) => (nome === null ? null : nome === 'a' ? 'C:\\u\\gh-a' : vazio),
};

describe('conta do perfil', () => {
  it('Nenhum usa a pasta padrão e nenhum login esperado', () => {
    expect(contaDoPerfil(perfis, null)).toEqual({ pasta: null, ghuser: null, perfilAusente: false });
  });

  it('perfil válido leva a pasta e o login esperado; sumido cai na pasta vazia', () => {
    expect(contaDoPerfil(perfis, 'a')).toEqual({ pasta: 'C:\\u\\gh-a', ghuser: 'conta-a', perfilAusente: false });
    expect(contaDoPerfil(perfis, 'sumiu')).toEqual({ pasta: vazio, ghuser: null, perfilAusente: true });
  });
});
