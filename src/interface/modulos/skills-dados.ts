export const PERSONAS = ['Ragnar', 'Lagertha', 'Rollo', 'Floki', 'Bjorn', 'Ivar'] as const;
export type Persona = (typeof PERSONAS)[number];

export type OrigemDaSkill = 'global' | 'projeto' | 'mimic';
export type FiltroDeOrigem = 'todas' | OrigemDaSkill;

export interface Skill {
  nome: string;
  descricao: string;
  origem: OrigemDaSkill;
  quandoAcionada: string;
  ferramentas: readonly string[];
  personas: readonly Persona[];
  usos: number;
  conteudo: string;
}

export const ORIGENS: ReadonlyArray<{ id: FiltroDeOrigem; rotulo: string }> = [
  { id: 'todas', rotulo: 'Todas' },
  { id: 'global', rotulo: 'Global' },
  { id: 'projeto', rotulo: 'Projeto' },
  { id: 'mimic', rotulo: 'Do Mimic' },
];

const ROTULO_DA_ORIGEM: Record<OrigemDaSkill, string> = { global: 'Global', projeto: 'Projeto', mimic: 'Do Mimic' };
const PASTA_DA_ORIGEM: Record<OrigemDaSkill, string> = { global: '~/.claude/skills', projeto: '.claude/skills', mimic: 'mimic/skills' };

export const rotuloDaOrigem = (origem: OrigemDaSkill): string => ROTULO_DA_ORIGEM[origem];

export const caminhoDaSkill = (skill: Pick<Skill, 'nome' | 'origem'>): string => `${PASTA_DA_ORIGEM[skill.origem]}/${skill.nome}/SKILL.md`;

export const rotuloDeUsos = (usos: number): string => (usos === 1 ? '1 uso' : `${usos.toLocaleString('pt-BR')} usos`);

const semAcento = (texto: string): string => texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('pt-BR');

export function filtrarSkills(skills: readonly Skill[], origem: FiltroDeOrigem, busca: string): Skill[] {
  const termo = semAcento(busca.trim());
  return skills
    .filter((s) => origem === 'todas' || s.origem === origem)
    .filter((s) => termo === '' || semAcento(`${s.nome} ${s.descricao} ${s.personas.join(' ')}`).includes(termo))
    .toSorted((a, b) => b.usos - a.usos || a.nome.localeCompare(b.nome, 'pt-BR'));
}

export function contarPorOrigem(skills: readonly Skill[]): Record<FiltroDeOrigem, number> {
  const contagem: Record<FiltroDeOrigem, number> = { todas: skills.length, global: 0, projeto: 0, mimic: 0 };
  for (const skill of skills) contagem[skill.origem] += 1;
  return contagem;
}

export function lerFrontmatter(conteudo: string): { name?: string; description?: string } {
  const bloco = /^---\r?\n([\s\S]*?)\r?\n---/.exec(conteudo);
  if (!bloco) return {};
  const campos: Record<string, string> = {};
  for (const linha of (bloco[1] ?? '').split(/\r?\n/)) {
    const par = /^([a-z-]+):\s*(.*)$/.exec(linha);
    if (par) campos[par[1] ?? ''] = (par[2] ?? '').trim().replace(/^"(.*)"$/, '$1').replace(/\\(["\\])/g, '$1');
  }
  return { name: campos['name'], description: campos['description'] };
}

export interface EntradaDeNovaSkill {
  nome: string;
  descricao: string;
  origem: OrigemDaSkill;
  instrucoes: string;
}
export type ErrosDaNovaSkill = Partial<Record<'nome' | 'descricao', string>>;

const LIMITE_DO_NOME = 64;
const LIMITE_DA_DESCRICAO = 1024;
const NOME_VALIDO = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export function validarNovaSkill(entrada: Pick<EntradaDeNovaSkill, 'nome' | 'descricao'>, existentes: readonly Pick<Skill, 'nome'>[]): ErrosDaNovaSkill {
  const erros: ErrosDaNovaSkill = {};
  const nome = entrada.nome.trim();
  const descricao = entrada.descricao.trim();
  if (nome === '') erros.nome = 'Informe o nome da skill.';
  else if (nome.length > LIMITE_DO_NOME) erros.nome = `O nome pode ter no máximo ${LIMITE_DO_NOME} caracteres.`;
  else if (!NOME_VALIDO.test(nome)) erros.nome = 'Use só letras minúsculas, números e hifens, como em code-review.';
  else if (existentes.some((s) => s.nome === nome)) erros.nome = 'Já existe uma skill com esse nome.';
  if (descricao === '') erros.descricao = 'Descreva o que a skill faz e quando ela deve ser acionada.';
  else if (descricao.length > LIMITE_DA_DESCRICAO) erros.descricao = `A descrição pode ter no máximo ${LIMITE_DA_DESCRICAO} caracteres.`;
  return erros;
}

const escaparAspas = (texto: string): string => texto.replace(/\\/g, '\\\\').replace(/"/g, '\\"');

export function montarSkillMd({ nome, descricao, instrucoes }: Pick<EntradaDeNovaSkill, 'nome' | 'descricao' | 'instrucoes'>): string {
  const corpo = instrucoes.trim() === '' ? `# ${nome}\n\nEscreva aqui o passo a passo que o agente deve seguir.` : instrucoes.trim();
  return `---\nname: ${nome}\ndescription: "${escaparAspas(descricao.trim())}"\n---\n\n${corpo}\n`;
}

export function criarSkill(entrada: EntradaDeNovaSkill): Skill {
  const nome = entrada.nome.trim();
  const descricao = entrada.descricao.trim();
  return {
    nome,
    descricao,
    origem: entrada.origem,
    quandoAcionada: descricao,
    ferramentas: [],
    personas: [],
    usos: 0,
    conteudo: montarSkillMd({ nome, descricao, instrucoes: entrada.instrucoes }),
  };
}

const juntar = (...linhas: string[]): string => linhas.join('\n');

const CONTEUDO_TESTAR_FLUXO = juntar(
  '---',
  'name: testar-fluxo',
  'description: "Testa um fluxo de front com Playwright. Antes de rodar, SEMPRE pergunta: rodar local (npm run dev) ou num link efêmero? Escreve o roteiro, roda, mostra prints e o resultado."',
  '---',
  '',
  '# Testar fluxo',
  '',
  'Passa por um fluxo de interface do começo ao fim com Playwright e devolve evidência:',
  'o roteiro, os prints de cada passo e o resultado.',
  '',
  '## Quando usar',
  '',
  '- O dono pede para testar, percorrer ou "clicar em tudo" de um fluxo (abrir projeto, login, cadastro, pagamento).',
  '- Uma tela mudou e a tarefa só fica pronta depois de ver o fluxo funcionando.',
  '- Um bug de interface precisa de passos exatos para ser reproduzido.',
  '',
  '## Regra de ouro: pergunte o alvo antes de rodar',
  '',
  'Antes de qualquer comando, faça esta pergunta, uma só, e espere a resposta:',
  '',
  '> Rodar local (npm run dev) ou num link efêmero?',
  '',
  '- Local: suba o servidor de desenvolvimento do projeto (npm run dev), espere a porta responder',
  '  e teste em http://localhost:<porta>. Se foi esta skill que subiu o servidor, encerre-o no fim.',
  '  Se o servidor já estiver no ar, use-o e NÃO o reinicie.',
  '- Link efêmero: use o link de preview que o dono informar. Não suba nada. Confira que o link',
  '  responde antes de testar e nunca grave esse link em arquivo versionado.',
  '',
  'Sem resposta, não rode. Não presuma o alvo, nem "para ganhar tempo".',
  '',
  '## Passos',
  '',
  '1. Entenda o fluxo: ponto de partida, ação do usuário em cada passo e o que ele deve ver ao final.',
  '   Se algo estiver ambíguo e mudar o resultado, pergunte junto com a pergunta do alvo.',
  '2. Pergunte o alvo (regra de ouro acima).',
  '3. Escreva o roteiro em testes/fluxos/<nome-do-fluxo>.spec.ts, um test.step por passo:',
  '   - localize por papel e rótulo (getByRole, getByLabel, getByText), nunca por seletor CSS frágil;',
  '   - nada de espera fixa (waitForTimeout); use expect, que espera sozinho;',
  '   - dados de exemplo apenas, nunca credencial real; autenticação por storageState;',
  '   - confira o que o usuário vê (título, mensagem, foco, estado vazio e de erro), não detalhe interno.',
  '4. Rode:',
  '',
  '   npx playwright test testes/fluxos/<nome-do-fluxo>.spec.ts --trace on',
  '',
  '   Tamanho de janela: o do projeto (desktop) e, se o fluxo for responsivo, o menor suportado.',
  '5. Tire um print por passo importante (page.screenshot em test-results/<nome-do-fluxo>/) e',
  '   um extra na falha.',
  '6. Mostre o resultado. Formato:',
  '',
  '   Alvo: local (http://localhost:5173) | link efêmero (<link>)',
  '   Resultado: passou | falhou no passo N',
  '   | Passo | O que o usuário faz | Esperado | Resultado | Print |',
  '',
  '   Na falha, acrescente: o trecho do erro, a causa provável e o caminho do trace',
  '   (npx playwright show-trace <arquivo>).',
  '7. Limpe: feche o navegador, encerre o servidor que a skill subiu e apague dados de teste criados.',
  '',
  '## Exemplo de roteiro',
  '',
  "import { test, expect } from '@playwright/test';",
  '',
  "test('abrir projeto e ver a árvore de arquivos', async ({ page }) => {",
  "  await test.step('abrir o app', async () => {",
  "    await page.goto(process.env.ALVO_URL ?? 'http://localhost:5173');",
  "    await expect(page.getByRole('heading', { name: 'Mimic' })).toBeVisible();",
  "    await page.screenshot({ path: 'test-results/abrir-projeto/01-inicio.png' });",
  '  });',
  "  await test.step('escolher o projeto', async () => {",
  "    await page.getByRole('button', { name: 'Abrir projeto' }).click();",
  "    await expect(page.getByRole('tree', { name: 'Arquivos' })).toBeVisible();",
  "    await page.screenshot({ path: 'test-results/abrir-projeto/02-arvore.png' });",
  '  });',
  '});',
  '',
  '## O que nunca fazer',
  '',
  '- Rodar sem ter perguntado o alvo.',
  '- Apontar o teste para produção ou para dados reais.',
  '- Consertar o app dentro do teste para ele passar: relate a falha primeiro.',
  '- Parar ou reiniciar o servidor de desenvolvimento que o dono já deixou aberto.',
  '- Dar o fluxo como testado sem mostrar os prints e o resultado.',
  '',
);

const conteudoCurto = (nome: string, descricao: string, ...corpo: string[]): string => juntar('---', `name: ${nome}`, `description: "${escaparAspas(descricao)}"`, '---', '', ...corpo, '');

export const SKILLS: readonly Skill[] = [
  {
    nome: 'testar-fluxo',
    descricao: 'Testa um fluxo de front com Playwright. Antes de rodar, SEMPRE pergunta: rodar local (npm run dev) ou num link efêmero? Escreve o roteiro, roda, mostra prints e o resultado.',
    origem: 'mimic',
    quandoAcionada: 'Quando o dono pede para testar, percorrer ou reproduzir um fluxo de interface, ou quando uma tela mudou e precisa ser vista funcionando antes de a tarefa ser dada como pronta.',
    ferramentas: ['Bash', 'Read', 'Write', 'Playwright'],
    personas: ['Floki', 'Lagertha', 'Ivar'],
    usos: 18,
    conteudo: CONTEUDO_TESTAR_FLUXO,
  },
  {
    nome: 'code-review',
    descricao: 'Revisa as mudanças desde um ponto fixo em dois eixos: padrões do repositório e aderência à especificação. Relata os dois lado a lado.',
    origem: 'global',
    quandoAcionada: 'Quando pedem para revisar um branch, uma PR ou trabalho em andamento, ou algo como "revise desde a main".',
    ferramentas: ['Bash', 'Read', 'Grep', 'Glob'],
    personas: ['Rollo', 'Ragnar', 'Ivar'],
    usos: 64,
    conteudo: conteudoCurto(
      'code-review',
      'Revisa as mudanças desde um ponto fixo em dois eixos: padrões do repositório e aderência à especificação. Relata os dois lado a lado.',
      '# Code review',
      '',
      '1. Descubra o ponto fixo (commit, branch ou merge-base) e leia o diff desde ele.',
      '2. Eixo Padrões: confira o diff contra as regras documentadas do repositório.',
      '3. Eixo Especificação: confira o diff contra o que a tarefa de origem pediu.',
      '4. Relate os dois eixos lado a lado, cada achado com arquivo:linha e gravidade.',
    ),
  },
  {
    nome: 'construir-produto',
    descricao: 'Conduz o desenvolvimento de um produto, sistema ou funcionalidade nova em projeto pessoal ou de cliente, da ideia à entrega.',
    origem: 'global',
    quandoAcionada: 'Quando o dono quer desenvolver um produto, módulo ou funcionalidade nova ("vamos construir", "adiciona esse módulo"), mesmo com pressa.',
    ferramentas: ['Read', 'Write', 'Edit', 'Bash', 'Grep'],
    personas: ['Ragnar', 'Lagertha', 'Bjorn'],
    usos: 41,
    conteudo: conteudoCurto(
      'construir-produto',
      'Conduz o desenvolvimento de um produto, sistema ou funcionalidade nova em projeto pessoal ou de cliente, da ideia à entrega.',
      '# Construir produto',
      '',
      '1. Entenda o objetivo e o público; pergunte só o que muda o resultado.',
      '2. Escreva a especificação curta e confirme com o dono.',
      '3. Quebre em fatias pequenas, cada uma com critério de pronto.',
      '4. Implemente uma fatia por vez, com teste, e mostre o resultado antes da próxima.',
    ),
  },
  {
    nome: 'diagnosing-bugs',
    descricao: 'Ciclo de diagnóstico para bugs difíceis e regressões de desempenho: reproduzir, isolar, formular hipótese, provar e corrigir.',
    origem: 'global',
    quandoAcionada: 'Quando alguém reporta algo quebrado, lançando erro, falhando ou lento, ou pede para diagnosticar ou depurar.',
    ferramentas: ['Bash', 'Read', 'Grep', 'Edit'],
    personas: ['Bjorn', 'Ivar', 'Floki'],
    usos: 37,
    conteudo: conteudoCurto(
      'diagnosing-bugs',
      'Ciclo de diagnóstico para bugs difíceis e regressões de desempenho: reproduzir, isolar, formular hipótese, provar e corrigir.',
      '# Diagnosticar bugs',
      '',
      '1. Reproduza o problema com passos exatos e um teste que falhe.',
      '2. Isole: reduza até o menor caso que ainda falha.',
      '3. Formule uma hipótese por vez e prove com evidência, não com palpite.',
      '4. Corrija a causa, rode o teste e confirme que nada ao redor quebrou.',
    ),
  },
  {
    nome: 'tdd',
    descricao: 'Desenvolvimento guiado por testes: escreve o teste que falha, faz passar com o mínimo e só então refatora.',
    origem: 'global',
    quandoAcionada: 'Quando uma funcionalidade ou correção deve nascer com testes, ou o dono pede "faz com tdd" ou "teste primeiro".',
    ferramentas: ['Read', 'Edit', 'Write', 'Bash'],
    personas: ['Bjorn', 'Rollo', 'Lagertha'],
    usos: 29,
    conteudo: conteudoCurto(
      'tdd',
      'Desenvolvimento guiado por testes: escreve o teste que falha, faz passar com o mínimo e só então refatora.',
      '# TDD',
      '',
      '1. Escreva um teste do comportamento esperado e veja-o falhar pelo motivo certo.',
      '2. Escreva o mínimo de código para ele passar.',
      '3. Refatore com os testes passando.',
      '4. Repita, um comportamento por vez.',
    ),
  },
  {
    nome: 'playwright-best-practices',
    descricao: 'Boas práticas para escrever, depurar e estabilizar testes de ponta a ponta com Playwright, inclusive em CI e em apps Electron.',
    origem: 'global',
    quandoAcionada: 'Quando se escreve ou corrige um teste Playwright, se investiga um teste instável ou se configura Playwright no CI.',
    ferramentas: ['Read', 'Edit', 'Bash', 'Playwright'],
    personas: ['Floki', 'Ivar'],
    usos: 22,
    conteudo: conteudoCurto(
      'playwright-best-practices',
      'Boas práticas para escrever, depurar e estabilizar testes de ponta a ponta com Playwright, inclusive em CI e em apps Electron.',
      '# Playwright: boas práticas',
      '',
      '- Localize por papel e rótulo; evite seletor CSS frágil.',
      '- Confie nas esperas automáticas do expect; evite espera fixa.',
      '- Isole cada teste: estado próprio, sem depender da ordem.',
      '- Em CI, guarde trace, vídeo e print das falhas.',
    ),
  },
  {
    nome: 'frontend-design',
    descricao: 'Cria interfaces de front com identidade visual cuidada, evitando o visual genérico: tipografia, cor, espaçamento e movimento com intenção.',
    origem: 'global',
    quandoAcionada: 'Quando se constrói ou redesenha uma tela, componente ou página e o resultado precisa ter acabamento de produção.',
    ferramentas: ['Read', 'Write', 'Edit', 'Bash'],
    personas: ['Lagertha', 'Ragnar'],
    usos: 19,
    conteudo: conteudoCurto(
      'frontend-design',
      'Cria interfaces de front com identidade visual cuidada, evitando o visual genérico: tipografia, cor, espaçamento e movimento com intenção.',
      '# Frontend design',
      '',
      '1. Defina o propósito da tela e quem a usa.',
      '2. Escolha uma direção visual e use só os tokens do projeto.',
      '3. Projete todos os estados: vazio, carregando, erro e sucesso.',
      '4. Confira teclado, foco, contraste e movimento reduzido.',
    ),
  },
  {
    nome: 'nestjs-best-practices',
    descricao: 'Padrões de arquitetura, módulos, injeção de dependência, validação e testes para backends NestJS.',
    origem: 'projeto',
    quandoAcionada: 'Quando se escreve, revisa ou refatora código NestJS: módulos, controllers, providers, guards, pipes e testes.',
    ferramentas: ['Read', 'Edit', 'Grep', 'Bash'],
    personas: ['Bjorn', 'Rollo'],
    usos: 15,
    conteudo: conteudoCurto(
      'nestjs-best-practices',
      'Padrões de arquitetura, módulos, injeção de dependência, validação e testes para backends NestJS.',
      '# NestJS: boas práticas',
      '',
      '- Um módulo por contexto do domínio, com fronteiras claras.',
      '- Controller só traduz HTTP; a regra mora no serviço de domínio.',
      '- Valide toda entrada na borda com pipes e DTOs.',
      '- Teste o serviço sem subir o framework.',
    ),
  },
  {
    nome: 'security-review',
    descricao: 'Revisão de segurança das mudanças pendentes: injeção, autenticação, segredos, dependências e superfícies expostas.',
    origem: 'global',
    quandoAcionada: 'Quando pedem uma revisão de segurança, antes de publicar uma mudança sensível ou ao mexer em autenticação, entrada de dados e segredos.',
    ferramentas: ['Read', 'Grep', 'Bash', 'WebFetch'],
    personas: ['Rollo', 'Ragnar'],
    usos: 12,
    conteudo: conteudoCurto(
      'security-review',
      'Revisão de segurança das mudanças pendentes: injeção, autenticação, segredos, dependências e superfícies expostas.',
      '# Revisão de segurança',
      '',
      '1. Liste o que a mudança expõe: entradas, rotas, arquivos e segredos.',
      '2. Procure injeção, falha de autenticação ou autorização e vazamento de segredo.',
      '3. Confira dependências novas e suas versões.',
      '4. Relate cada achado com gravidade, arquivo:linha e correção sugerida.',
    ),
  },
  {
    nome: 'convencoes-do-mimic',
    descricao: 'Convenções deste repositório: telas em src/interface, CSS ao lado do componente, só tokens de cor, sem estilo inline e sem comentários.',
    origem: 'projeto',
    quandoAcionada: 'Quando se cria ou altera código em src/interface do Mimic, para seguir os padrões de estilo, tokens e testes do projeto.',
    ferramentas: ['Read', 'Edit', 'Write', 'Grep'],
    personas: ['Lagertha', 'Ragnar', 'Floki'],
    usos: 33,
    conteudo: conteudoCurto(
      'convencoes-do-mimic',
      'Convenções deste repositório: telas em src/interface, CSS ao lado do componente, só tokens de cor, sem estilo inline e sem comentários.',
      '# Convenções do Mimic',
      '',
      '- Cada componente tem o CSS ao lado; cor só por variável de tokens.css ou color-mix.',
      '- Valor dinâmico por variável CSS, nunca por estilo inline.',
      '- Regra e formatação em módulos puros com teste; o componente só liga estado à tela.',
      '- Texto de interface em português do Brasil.',
    ),
  },
  {
    nome: 'publicar-versao',
    descricao: 'Prepara e publica uma versão do Mimic: confere testes, atualiza versão e changelog e gera os instaladores.',
    origem: 'mimic',
    quandoAcionada: 'Quando o dono pede para fechar, empacotar ou publicar uma nova versão do Mimic.',
    ferramentas: ['Bash', 'Read', 'Edit'],
    personas: ['Ragnar', 'Rollo'],
    usos: 6,
    conteudo: conteudoCurto(
      'publicar-versao',
      'Prepara e publica uma versão do Mimic: confere testes, atualiza versão e changelog e gera os instaladores.',
      '# Publicar versão',
      '',
      '1. Confirme com o dono a versão e o que entra nela.',
      '2. Rode tipos, lint e testes; pare se algo falhar.',
      '3. Atualize a versão e o changelog.',
      '4. Gere os instaladores e mostre os arquivos criados antes de publicar.',
    ),
  },
];
