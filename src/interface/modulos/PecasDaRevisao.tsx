import { ROTULO_DOS_CHECKS, type EstadoDosChecks, type PullRequest } from './revisao';

const MATIZES = ['rosa', 'ceu', 'lilas', 'menta', 'ambar'] as const;

function matizDoAutor(nome: string): (typeof MATIZES)[number] {
  let soma = 0;
  for (const letra of nome) soma += letra.charCodeAt(0);
  return MATIZES[soma % MATIZES.length]!;
}

export function Autor({ nome }: { nome: string }) {
  const ehKaiser = nome === 'Kaiser';
  return (
    <span className="avatar-revisao" data-matiz={ehKaiser ? 'kaiser' : matizDoAutor(nome)} aria-hidden="true">
      {nome.charAt(0).toLocaleUpperCase('pt-BR')}
    </span>
  );
}

export function SeloDosChecks({ estado, pr }: { estado: EstadoDosChecks; pr: PullRequest }) {
  const passaram = pr.verificacoes.filter((v) => v.estado === 'ok').length;
  return (
    <span className="selo-checks" data-estado={estado}>
      <span className="selo-checks__ponto" aria-hidden="true" />
      {ROTULO_DOS_CHECKS[estado]}
      <span className="selo-checks__contagem">
        {passaram} de {pr.verificacoes.length}
      </span>
    </span>
  );
}
