import { describe, expect, it } from 'vitest';
import type { Perfil } from '../../compartilhado/identidade';
import { contaDoPerfil, pastasDoGh } from './conta-do-perfil';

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

  it('pastas do gh: a padrão primeiro, só ghdir válido agora, sem repetir pasta', () => {
    const comPasta = (nome: string, ghdir: string): Perfil => ({ ...perfil(nome, null), ghdir });
    const lista = [perfil('sem', null), comPasta('b', 'C:\\u\\gh-b'), comPasta('c', 'C:\\u\\gh-b'), comPasta('d', 'C:\\u\\gh-d')];
    const pastaDaConta = (nome: string | null) => (nome === 'd' ? vazio : (lista.find((p) => p.nome === nome)?.ghdir ?? null));
    expect(pastasDoGh({ lista: () => lista, pastaDaConta })).toEqual([
      { perfil: null, pasta: null },
      { perfil: 'b', pasta: 'C:\\u\\gh-b' },
    ]);
  });
});
