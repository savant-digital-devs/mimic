# Dados de teste

Geradores dos projetos e dos arquivos de estado usados pelos testes. Tudo é gerado por script, nunca à mão, em pastas temporárias (`pastaTemporaria()`); nada toca `%APPDATA%\Mimic`.

Uso nos testes: `criarProjeto(tipo)` (`testes/apoio/projeto-de-teste.ts`) e `criarDadosDoMimic(cenario, pastaDados)` (`testes/apoio/dados-do-mimic.ts`). Uso direto: `node testes/dados/gerar.mjs basico|hostil <pasta-vazia>`.

## Gerado nesta parte (A, D-111)

- `basico`: caixa mista, acentos e números (ordenação natural), `.git` mínimo, arquivo oculto de verdade (atributo H), arquivo ignorado, pasta vazia, um arquivo por linguagem de R-03.2 e um por linha da tabela de ícones de R-02.7.
- `hostil`: pasta do projeto e arquivos com espaço, acento, `#`, `%`, `&`, colchetes, aspas simples e emoji; o texto `&lt;img onerror&gt;` como nome; pasta com ponto; nomes longos e invisíveis (D-109); arquivo CRLF com BOM; caminho acima de 260 caracteres; junções para dentro, para fora e cíclica.

## Fica para a parte B

`estados`, `grande`, `markdown` e os repositórios `git:*` lançam "gerado na parte B".

## Não gerável nesta máquina

Limitações fixas:

- Nomes com `<` ou `>` não existem no NTFS; o corpus usa o texto `&lt;img onerror&gt;` no lugar.
- O gerador testa se consegue criar link simbólico de arquivo (no Windows exige Modo de desenvolvedor ou administrador). Junções não exigem.

O resultado do teste de capacidade desta máquina é gravado pelo gerador em `saida/dados-nao-gerados.md` (ignorado pelo git; este README não muda de máquina para máquina).

## Estados esperados

`testes/estados-esperados.json` foi semeado por inferência a partir da Parte 4 da auditoria; a tarefa 3 reconcilia os nomes. O formato de `docs/produto/planos/estado.json` que o montador aceita também é provisório (tarefa 3).
