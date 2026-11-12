// Entra em tela alternativa e desenha uma moldura do tamanho atual do terminal, de novo a cada redimensionamento.
// Teclas: "d" despeja 3 MiB de texto e redesenha; "q" sai. O rótulo no centro mostra "<colunas>x<linhas> despejos:<n>".
const saida = process.stdout;
let despejos = 0;

function moldura() {
  const colunas = saida.columns;
  const linhas = saida.rows;
  const meio = Math.floor(linhas / 2);
  const rotulo = `${colunas}x${linhas} despejos:${despejos}`;
  let texto = '\x1b[2J';
  for (let linha = 1; linha <= linhas; linha++) {
    let conteudo;
    if (linha === 1) conteudo = `┌${'─'.repeat(colunas - 2)}┐`;
    else if (linha === linhas) conteudo = `└${'─'.repeat(colunas - 2)}┘`;
    else if (linha === meio) {
      const esquerda = Math.max(0, Math.floor((colunas - 2 - rotulo.length) / 2));
      conteudo = `│${' '.repeat(esquerda)}${rotulo}${' '.repeat(Math.max(0, colunas - 2 - esquerda - rotulo.length))}│`;
    } else conteudo = `│${' '.repeat(colunas - 2)}│`;
    texto += `\x1b[${linha};1H${conteudo}`;
  }
  saida.write(texto);
}

function despejar() {
  const bloco = `${'x'.repeat(99)}\n`.repeat(1024);
  for (let i = 0; i < 31; i++) saida.write(bloco); // 31 x ~100 KiB, cerca de 3 MiB
  despejos++;
  moldura();
}

saida.write('\x1b[?1049h\x1b[?25l');
saida.on('resize', moldura);
moldura();

function sair() {
  saida.write('\x1b[?25h\x1b[?1049l');
  process.exit(0);
}
process.on('SIGINT', sair);
if (process.stdin.isTTY) process.stdin.setRawMode(true);
process.stdin.on('data', (dados) => {
  const texto = dados.toString();
  if (texto.includes('q')) sair();
  else if (texto.includes('d')) despejar();
});
process.stdin.resume();
