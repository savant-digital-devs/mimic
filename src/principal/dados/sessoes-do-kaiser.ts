// D-267: as sessões do Kaiser (id da conversa → id da sessão do Claude Code) num arquivo JSON na pasta de dados do Mimic,
// para a conversa continuar depois de fechar o Mimic ou desligar o computador. Gravação atômica (arquivo temporário e
// renomeação); arquivo ilegível vale como vazio. O log leva só códigos.
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { registrar } from '../log/log';
import type { MemoriaDeSessoes } from '../kaiser/sessoes-do-kaiser';

export const ARQUIVO_DAS_SESSOES = 'kaiser-sessoes.json';

export function criarMemoriaDeSessoes(pasta: string): MemoriaDeSessoes {
  const arquivo = join(pasta, ARQUIVO_DAS_SESSOES);
  return {
    ler() {
      try {
        const dados = JSON.parse(readFileSync(arquivo, 'utf8')) as unknown;
        if (typeof dados !== 'object' || dados === null || Array.isArray(dados)) return {};
        return Object.fromEntries(Object.entries(dados).filter((par): par is [string, string] => typeof par[1] === 'string'));
      } catch {
        return {};
      }
    },
    gravar(sessoes) {
      try {
        const temporario = `${arquivo}.tmp`;
        writeFileSync(temporario, JSON.stringify(sessoes), 'utf8');
        renameSync(temporario, arquivo);
      } catch {
        registrar({ nivel: 'aviso', origem: 'kaiser', codigo: 'kaiser.sessoes_nao_gravadas' });
      }
    },
  };
}
