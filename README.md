# Mimic

IDE desktop pessoal para Windows 11, feita em Electron, React e TypeScript. Spec, decisões e planos ficam em `docs/produto/`.

## Requisitos

Node 24.22.x (`.nvmrc`), npm 11, git e PowerShell 7 (`pwsh`) no PATH. O Smart App Control do Windows fica ligado; nada é compilado na máquina (D-044).

## Comandos

- `npm run preparar`: instala as dependências sem compilar nada (`npm ci --ignore-scripts`, scripts de instalação do node-pty e do @parcel/watcher, binário do Electron, ganchos do git).
- `npm run dev`: abre o Mimic em modo de desenvolvimento.
- `npm run build`: gera `saida/build-teste` e `saida/build-diario`.
- `npm run verificar`: lint, tipos, licenças, unitários, build, integração, ponta a ponta e a prova de carga dos terminais (projeto `desempenho` do Playwright, etapa própria e sozinha, cerca de 3 minutos, depois dos e2e); grava `saida/verificado.json`.
- `npm run verificar:entrega`: a verificação mais as repetições dos grupos `terminal`, `observador` e `tempo` e a ordem embaralhada no Vitest.
- `npm run auditar-dependencias`: `npm audit` das dependências (precisa de rede).
- `npm run do-zero`: clona o repositório numa pasta temporária e roda `preparar` e `verificar`.

## Testes

Os testes de ponta a ponta abrem o Mimic por `abrirMimic` (`testes/apoio/abrir-mimic.ts`), sempre com pasta de dados temporária e um filtro que barra e registra qualquer requisição externa. Teste pulado só passa na verificação se estiver em `testes/pulados.json`.
