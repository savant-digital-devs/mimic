// Servidor de YAML do Mimic (R-15.3, R-15.8, R-15.9, D-239): o `yaml-language-server` 2.0.0 montado num arquivo só
// (`linguagem/yaml.cjs`, scripts/build-servidores.mjs), compartilhado entre os projetos. Este arquivo faz o que o
// `server.js` do pacote faz, com três trocas:
// - nenhum esquema é buscado: o pedido de esquema (remoto, de arquivo da pasta ou do editor) é sempre recusado, e o serviço
//   mostra o motivo como aviso na linha do `$schema` ou do comentário `yaml-language-server: $schema=`;
// - o `request-light` do pacote (o cliente HTTP do catálogo de esquemas e do armazém do Kubernetes) é trocado no build por
//   `sem-rede.ts`, que recusa tudo: mesmo que a configuração ligasse o catálogo, nada sai da máquina;
// - sem telemetria e sem traduções lidas do disco (as mensagens ficam em inglês, como as do TypeScript, D-089 item 6).
// Roda com o modelo de permissões do Node, como o "web": sem escrita, sem processo filho, lendo só a pasta `linguagem/`.
import { createConnection, ProposedFeatures } from 'vscode-languageserver/node';
import { YAMLServerInit } from 'yaml-language-server/out/src/yamlServerInit.js';
import { SettingsState } from 'yaml-language-server/out/src/yamlSettings.js';

const conexao = createConnection(ProposedFeatures.all);

/** R-15.9: esquema nenhum é carregado; o texto vira o aviso do serviço ("Unable to load schema from '<endereço>': …"). */
const recusarEsquema = (): Promise<string> => Promise.reject(new Error('o Mimic não acessa a rede nem lê esquemas; esquema ignorado'));

/** O mesmo do pacote (`workspaceContext`), sem importar o módulo que traz o cliente HTTP. */
const contextoDoEspacoDeTrabalho = {
  resolveRelativePath: (relativo: string, recurso: string): string => new URL(relativo, recurso).toString(),
};

/** Telemetria desligada (R-15.9): nada é mandado ao cliente. */
const semTelemetria = { send: (): void => undefined, sendError: (): void => undefined, sendTrack: (): void => undefined };

new YAMLServerInit(conexao, new SettingsState(), contextoDoEspacoDeTrabalho, recusarEsquema, semTelemetria, () => Promise.resolve()).start();
