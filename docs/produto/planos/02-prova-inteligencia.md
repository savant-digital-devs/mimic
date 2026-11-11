# Mimic — Prova da inteligência de linguagem — Plano de implementação

> **Para quem executa:** SUB-SKILL OBRIGATÓRIA: `superpowers:subagent-driven-development`. Os passos usam caixas (`- [ ]`). Este plano produz código descartável em `provas/inteligencia/`, fora de `src/`; nada dele vai para o produto sem passar pelos planos 08 a 10.

**Objetivo:** decidir, com medição nesta máquina, se CodeMirror 6 com cliente de protocolo de linguagem e a camada própria do Mimic (D-083, D-085) sustentam a qualidade que o Eduardo pediu (D-077, D-082), antes de qualquer tela do editor.

**Arquitetura:** uma janela Electron mínima com um editor CodeMirror 6, o `@codemirror/lsp-client` 6.3.0 e um intermediário no processo principal que inicia os servidores no `node.exe` embutido, responde aos pedidos dos servidores e reúne vários servidores por documento. Mede-se sobre um projeto real do Eduardo, somente leitura, em cópia temporária.

**Stack:** a do plano 01, mais `@codemirror/lsp-client` 6.3.0, `typescript-language-server` 6.0.3, `typescript` 6 e 7, `yaml-language-server` 2.0.0, `basedpyright` 1.40.2, `@tailwindcss/language-server` 0.16.0, PowerShellEditorServices 4.7.0, `node.exe` 24.22.x oficial.

**Spec:** `docs/produto/spec.md` (F-15, seção Arquitetura). Decisões: D-083, D-085, D-086, D-091.

## Restrições globais

- Código descartável: sem interface além do editor; sem persistência.
- O projeto real é copiado para uma pasta temporária (sem `.env` e sem `.git`); nada é alterado no original. A escolha do projeto é do Eduardo; sem resposta, usa-se `C:\Users\hiper\Desktop\projetos\ordena`.
- Smart App Control ligado; nada compilado; `node.exe` e demais binários com hash conferido contra o publicado pelo fornecedor.
- Cada critério de aprovação abaixo está escrito antes de rodar e não muda depois do resultado.

## Foco de revisão

1. Dois servidores no mesmo arquivo: os problemas de um não apagam os do outro.
2. Arquivo alterado por fora enquanto o servidor está ativo: os problemas mudam sem reabrir.
3. Servidor encerrado à força: o editor continua aceitando digitação.
4. Edição vinda do servidor em arquivo de fins de linha mistos: só os bytes esperados mudam.
5. Projeto não confiável com canários: nenhum dispara.

---

### Tarefa 1: Runtime dos servidores

**Arquivos:** `provas/inteligencia/runtime/baixar-node.mjs`, `provas/inteligencia/runtime/iniciar-servidor.ts`, `provas/inteligencia/runtime/runtime.test.ts`

**Interfaces:** `iniciarServidor(def: { comando: string; args: string[]; env: Record<string,string> }): { enviar(msg: object): void; aoReceber(fn: (msg: object) => void): void; encerrar(): Promise<void>; pid: number }` (caminho absoluto, sem shell, pasta neutra, ambiente sem `NODE_OPTIONS` nem variáveis do Electron, entrada e saída padrão).

- [ ] **Passo 1:** teste: o `typescript-language-server` iniciado pelo `node.exe` embutido responde a `initialize`; a árvore tem o servidor e o tsserver; o log de integridade de código não registra bloqueio; `encerrar()` não deixa processo em 3 segundos; com o processo principal encerrado à força, nenhum servidor sobra em 3 segundos.
- [ ] **Passo 2:** implementar e rodar. **Aprovação:** o teste passa com o Smart App Control ligado e com as travas do executável do plano 01 ligadas.
- [ ] **Passo 3:** repetir o `initialize` com o servidor nativo do TypeScript 7 (descobrir e registrar o comando) e com PowerShellEditorServices pelo `pwsh` da Store, sem perfil. Registrar tempo de partida e memória de cada um.

### Tarefa 2: Intermediário e editor

**Arquivos:** `provas/inteligencia/intermediario.ts`, `provas/inteligencia/janela.ts`, `provas/inteligencia/editor.ts`, `provas/inteligencia/intermediario.test.ts`

**Interfaces:** `class Intermediario { abrirDocumento(relativo: string, texto: string): void; pedir(metodo: string, params: object): Promise<object>; aoPublicarProblemas(fn: (relativo: string, origem: string, itens: object[]) => void): void }`: responde a `workspace/configuration`, `client/registerCapability`, `window/workDoneProgress/create`; recusa `workspace/applyEdit` espontâneo e `window/showDocument`; traduz caminho relativo para endereço e de volta; funde sugestões e separa problemas por origem.

- [ ] **Passo 1:** teste com servidores de teste em memória: dois servidores para o mesmo documento devolvem sugestões fundidas e problemas com as duas origens; um pedido com `..\fora.ts` é recusado; `workspace/applyEdit` espontâneo é recusado.
- [ ] **Passo 2:** implementar; ligar ao `@codemirror/lsp-client` por um transporte que fala com o intermediário. Rodar.

### Tarefa 3: Medição no projeto real

**Arquivos:** `provas/inteligencia/medir.spec.ts`, `provas/inteligencia/RESULTADO.md`

- [ ] **Passo 1:** escrever o roteiro medido (Playwright sobre a janela da prova), 5 execuções a frio e 20 pedidos a quente por item: primeira sugestão a frio; sugestão a quente; erro de tipo aparecendo e sumindo; ir para definição em outro arquivo; referências; renomear um símbolo usado em arquivo aberto e fechado (pelo aplicador, abrindo o fechado); correção rápida com importação; ESLint e Tailwind junto com TypeScript num `.tsx`; alteração por fora de um arquivo sem aba; servidor encerrado à força; edição em arquivo CRLF e misto; projeto com os canários de CA-15.7 sem confiança; conexões da árvore de processos.
- [ ] **Passo 2:** rodar e preencher `RESULTADO.md` com os números, a memória por servidor e o número de processos, com 1 e com 5 projetos TypeScript.
- [ ] **Passo 3:** **Aprovação**, tudo abaixo:
  - primeira sugestão a frio em até 15 segundos (pior de 5); a quente em até 1 segundo (percentil 95);
  - erro de tipo em até 2 segundos; definição, referências, renomear e correção com importação corretos em 20 de 20;
  - problemas do TypeScript e do ESLint presentes ao mesmo tempo, com a origem;
  - alteração por fora refletida em até 5 segundos;
  - depois de matar o servidor, digitação sem travar e sugestões de volta em até 15 segundos;
  - arquivos CRLF e mistos com só os bytes esperados alterados;
  - nenhum canário, nenhuma conexão;
  - memória total com 5 projetos TypeScript ativos abaixo de 4 GB, e abaixo de 1,5 GB com os 4 inativos encerrados.
- [ ] **Passo 4:** registrar em `docs/produto/decisoes.md` o resultado, os tetos de memória medidos (viram os tetos de CA-15.9 e CA-D.7) e o que os servidores exigiram do intermediário.

### Tarefa 4: Decisão

- [ ] **Passo 1:** se todos os critérios passaram: registrar "D-083 e D-085 confirmadas" e seguir para o plano 03.
- [ ] **Passo 2:** se algum falhou: parar. Levar ao Eduardo o item que falhou, com o número medido, e as alternativas: ajustar o critério (decisão dele), trocar a peça que falhou (por exemplo, o cliente do marimo para correções rápidas), ou trocar o editor para Monaco com cliente de linguagem (custo e efeito no visual descritos na `visao.md`). Nenhuma tela do editor é feita antes dessa resposta.
- [ ] **Passo 3:** apagar ou arquivar `provas/inteligencia/` conforme a decisão; commit `docs(prova): resultado da prova da inteligência de linguagem`.
