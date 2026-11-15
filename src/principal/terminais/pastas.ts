// De onde o supervisor tira a pasta de trabalho de um terminal e as pastas em que nunca procura o shell (R-05.1, R-05.2,
// R-05.15): tudo do cadastro de projetos, nada da interface. Puro sobre o que recebe, para testar sem Electron.
import { PROJETO_PROVISORIO } from './ipc';

export interface FonteDasPastas {
  /** Os projetos abertos, como o serviço de projetos os publica. */
  projetos(): ReadonlyArray<{ id: string; pastaId: string; caminho: string }>;
  /** O caminho real da pasta, só de projeto aberto e disponível (`ServicoDeProjetos.raizDe`). */
  raizDe(projetoId: string, pastaId: string): string | null;
  /** Pasta dos terminais sem projeto, que só o artefato de teste cria; `null` no uso diário. */
  pastaProvisoria: string | null;
}

export interface PastasDosTerminais {
  /** Lança se o projeto não está aberto ou a pasta não está disponível: o terminal falha ao iniciar, com o motivo. */
  pastaDoProjeto(projetoId: string): string;
  pastasDeProjeto(): string[];
}

export function criarPastasDosTerminais(fonte: FonteDasPastas): PastasDosTerminais {
  return {
    pastaDoProjeto(projetoId) {
      const projeto = fonte.projetos().find((p) => p.id === projetoId);
      const raiz = projeto ? fonte.raizDe(projetoId, projeto.pastaId) : null;
      if (raiz !== null) return raiz;
      if (projetoId === PROJETO_PROVISORIO && fonte.pastaProvisoria !== null) return fonte.pastaProvisoria;
      throw new Error('a pasta do projeto não está disponível');
    },
    // O caminho real e o de exibição de cada projeto aberto (o indisponível só tem o de exibição): um `pwsh.exe` plantado
    // em qualquer um deles nunca é o shell (CA-05.16).
    pastasDeProjeto() {
      const pastas = new Set<string>();
      for (const projeto of fonte.projetos()) {
        pastas.add(projeto.caminho);
        const raiz = fonte.raizDe(projeto.id, projeto.pastaId);
        if (raiz !== null) pastas.add(raiz);
      }
      return [...pastas];
    },
  };
}
