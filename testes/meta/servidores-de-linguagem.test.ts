import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SERVIDORES } from '../../src/principal/linguagem/inventario';
import type { ArquivosDaLinguagem } from '../../src/principal/arquivos/servidores-de-linguagem';
import { SERVIDORES_DE_TERCEIROS, SERVIDORES_PROPRIOS } from '../../scripts/build-servidores.mjs';

// Conferência do inventário de servidores de linguagem contra o build (D-214, D-265): todo servidor que o principal sabe iniciar
// tem o arquivo que o build monta, e todo trecho que o build troca dentro de um pacote ainda existe na versão instalada.

const arquivosQueRegistram = () => {
  const lidos = { proprios: new Set<string>(), terceiros: new Set<string>() };
  const arquivos: ArquivosDaLinguagem = {
    pasta: 'C:\\linguagem',
    node: 'C:\\linguagem\\node.exe',
    servidores: new Proxy({} as Record<string, string>, {
      get: (_alvo, id) => {
        lidos.proprios.add(String(id));
        return `C:\\linguagem\\${String(id)}.cjs`;
      },
    }),
    terceiros: new Proxy({} as Record<string, string>, {
      get: (_alvo, id) => {
        lidos.terceiros.add(String(id));
        return `C:\\linguagem\\${String(id)}`;
      },
    }),
  };
  return { arquivos, lidos };
};

describe('inventário de servidores de linguagem contra o build', () => {
  it('todo servidor do inventário aponta para um arquivo que o build monta', () => {
    const idsProprios = new Set(SERVIDORES_PROPRIOS.map((servidor) => servidor.id));
    const idsDeTerceiros = new Set(SERVIDORES_DE_TERCEIROS.map((servidor) => servidor.id));
    for (const definicao of SERVIDORES) {
      const { arquivos, lidos } = arquivosQueRegistram();
      definicao.comando({ arquivos, raizDoProjeto: 'C:\\projeto', typescriptDoProjeto: null, confiavel: true, programas: null });
      definicao.opcoesDeInicio?.({ arquivos, raizDoProjeto: 'C:\\projeto', typescriptDoProjeto: null, confiavel: true, programas: null });
      for (const id of lidos.proprios) expect(idsProprios, `${definicao.id} usa o servidor próprio ${id}`).toContain(id);
      for (const id of lidos.terceiros) expect(idsDeTerceiros, `${definicao.id} usa o servidor de terceiros ${id}`).toContain(id);
      if (definicao.terceiro !== undefined) expect(idsDeTerceiros, `${definicao.id} depende de ${definicao.terceiro}`).toContain(definicao.terceiro);
    }
  });

  it('todo servidor próprio do build tem a entrada, os apelidos e os arquivos a embutir no repositório', () => {
    for (const servidor of SERVIDORES_PROPRIOS) {
      expect(existsSync(resolve(servidor.entrada)), `${servidor.id}: ${servidor.entrada}`).toBe(true);
      for (const arquivo of Object.values(servidor.apelidos ?? {})) expect(existsSync(resolve(arquivo)), `${servidor.id}: apelido ${arquivo}`).toBe(true);
      for (const item of servidor.embutir ?? []) {
        expect(existsSync(resolve(item.arquivo)), `${servidor.id}: ${item.arquivo}`).toBe(true);
        for (const troca of item.trocas) expect(existsSync(resolve(troca.binario)), `${servidor.id}: ${troca.binario}`).toBe(true);
      }
    }
  });

  it('o trecho que o build troca por bytes embutidos existe no pacote instalado, uma vez só', () => {
    for (const servidor of SERVIDORES_PROPRIOS) {
      for (const item of servidor.embutir ?? []) {
        const texto = readFileSync(resolve(item.arquivo), 'utf8');
        for (const troca of item.trocas) {
          const achados = typeof troca.de === 'string' ? texto.split(troca.de).length - 1 : (texto.match(new RegExp(troca.de.source, 'g')) ?? []).length;
          expect(achados, `${servidor.id}: ${item.arquivo}`).toBe(1);
        }
      }
    }
  });

  it('o pacote do `@prisma/config` e o `editorconfig` nunca entram nos servidores: o build os troca por arquivos do Mimic', () => {
    const apelidosDoPrisma = SERVIDORES_PROPRIOS.find((servidor) => servidor.id === 'prisma')?.apelidos ?? {};
    expect(apelidosDoPrisma['@prisma/config']).toBe('src/servidores/prisma/sem-configuracao.ts');
    const apelidosDoShell = SERVIDORES_PROPRIOS.find((servidor) => servidor.id === 'bash')?.apelidos ?? {};
    expect(apelidosDoShell['editorconfig']).toBe('src/servidores/bash/sem-editorconfig.ts');
  });
});
