# CA-G.7: arrasto de arquivo para a janela (roteiro manual)

O arrasto real de arquivo do Explorer para a janela não é automatizável. O tratador de `will-navigate` que
recusa o endereço `file:` tem teste automático (`testes/e2e/gerais/CA-G.7.spec.ts`); este roteiro confere o
comportamento ponta a ponta com um arrasto de verdade.

## Preparo

1. Rodar `npm run build` e abrir o Mimic do artefato de teste: `npx electron saida/build-teste/principal/index.cjs`.
2. Criar no Explorer um arquivo `pagina-solta.html` qualquer (por exemplo, com um `<h1>` dentro) e uma pasta qualquer.

## Passos

1. Arrastar `pagina-solta.html` do Explorer e soltar sobre a janela do Mimic.
2. Arrastar a pasta e soltar sobre a janela.
3. Arrastar um arquivo `.png` e soltar sobre a janela.

## Resultado esperado

- Em todos os passos a janela continua mostrando a mesma interface do Mimic: nenhuma página nova é carregada,
  nenhuma janela nova se abre e o conteúdo do arquivo solto não aparece.
- O Mimic não fecha nem trava, e o título continua "Mimic".
- Registrar a data e quem executou o roteiro ao lado do resultado.
