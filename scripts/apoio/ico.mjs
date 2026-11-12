// Montagem e leitura de arquivos .ico, em JavaScript puro. Entradas de até 48 px em bitmap (DIB) e 256 px em PNG.
import { inflateSync } from 'node:zlib';

/** Decodifica um PNG RGBA de 8 bits sem entrelaçamento (o que o Chromium gera). Devolve { largura, altura, rgba }. */
export function decodificarPng(png) {
  if (png.readUInt32BE(0) !== 0x89504e47) throw new Error('não é PNG');
  let deslocamento = 8;
  let largura = 0;
  let altura = 0;
  const dados = [];
  while (deslocamento < png.length) {
    const tamanho = png.readUInt32BE(deslocamento);
    const tipo = png.toString('latin1', deslocamento + 4, deslocamento + 8);
    const corpo = png.subarray(deslocamento + 8, deslocamento + 8 + tamanho);
    if (tipo === 'IHDR') {
      largura = corpo.readUInt32BE(0);
      altura = corpo.readUInt32BE(4);
      if (corpo[8] !== 8 || corpo[9] !== 6 || corpo[12] !== 0) throw new Error('o PNG precisa ser RGBA de 8 bits sem entrelaçamento');
    } else if (tipo === 'IDAT') {
      dados.push(corpo);
    }
    deslocamento += 12 + tamanho;
  }
  const bruto = inflateSync(Buffer.concat(dados));
  const linha = largura * 4;
  const rgba = Buffer.alloc(altura * linha);
  for (let y = 0; y < altura; y += 1) {
    const filtro = bruto[y * (linha + 1)];
    const origem = y * (linha + 1) + 1;
    for (let x = 0; x < linha; x += 1) {
      const cru = bruto[origem + x];
      const esquerda = x >= 4 ? rgba[y * linha + x - 4] : 0;
      const acima = y > 0 ? rgba[(y - 1) * linha + x] : 0;
      const acimaEsquerda = x >= 4 && y > 0 ? rgba[(y - 1) * linha + x - 4] : 0;
      let predito = 0;
      if (filtro === 1) predito = esquerda;
      else if (filtro === 2) predito = acima;
      else if (filtro === 3) predito = (esquerda + acima) >> 1;
      else if (filtro === 4) {
        const p = esquerda + acima - acimaEsquerda;
        const pe = Math.abs(p - esquerda);
        const pa = Math.abs(p - acima);
        const pae = Math.abs(p - acimaEsquerda);
        predito = pe <= pa && pe <= pae ? esquerda : pa <= pae ? acima : acimaEsquerda;
      }
      rgba[y * linha + x] = (cru + predito) & 0xff;
    }
  }
  return { largura, altura, rgba };
}

/** Bitmap de um quadro de .ico: BITMAPINFOHEADER (altura dobrada), pixels BGRA de baixo para cima e máscara AND zerada. */
function quadroDib({ largura, altura, rgba }) {
  const linhaMascara = Math.ceil(largura / 32) * 4;
  const cabecalho = Buffer.alloc(40);
  cabecalho.writeUInt32LE(40, 0);
  cabecalho.writeInt32LE(largura, 4);
  cabecalho.writeInt32LE(altura * 2, 8);
  cabecalho.writeUInt16LE(1, 12);
  cabecalho.writeUInt16LE(32, 14);
  cabecalho.writeUInt32LE(largura * altura * 4 + linhaMascara * altura, 20);
  const pixels = Buffer.alloc(largura * altura * 4);
  for (let y = 0; y < altura; y += 1) {
    for (let x = 0; x < largura; x += 1) {
      const de = ((altura - 1 - y) * largura + x) * 4;
      const para = (y * largura + x) * 4;
      pixels[para] = rgba[de + 2];
      pixels[para + 1] = rgba[de + 1];
      pixels[para + 2] = rgba[de];
      pixels[para + 3] = rgba[de + 3];
    }
  }
  return Buffer.concat([cabecalho, pixels, Buffer.alloc(linhaMascara * altura)]);
}

/** quadros: [{ tamanho, png }] -> Buffer do .ico. Tamanhos de até 48 viram DIB; os maiores ficam em PNG. */
export function montarIco(quadros) {
  const imagens = quadros.map(({ tamanho, png }) => ({
    tamanho,
    dados: tamanho <= 48 ? quadroDib(decodificarPng(png)) : png,
  }));
  const cabecalho = Buffer.alloc(6 + 16 * imagens.length);
  cabecalho.writeUInt16LE(1, 2);
  cabecalho.writeUInt16LE(imagens.length, 4);
  let deslocamento = cabecalho.length;
  imagens.forEach(({ tamanho, dados }, i) => {
    const base = 6 + 16 * i;
    cabecalho[base] = tamanho >= 256 ? 0 : tamanho;
    cabecalho[base + 1] = tamanho >= 256 ? 0 : tamanho;
    cabecalho.writeUInt16LE(1, base + 4);
    cabecalho.writeUInt16LE(32, base + 6);
    cabecalho.writeUInt32LE(dados.length, base + 8);
    cabecalho.writeUInt32LE(deslocamento, base + 12);
    deslocamento += dados.length;
  });
  return Buffer.concat([cabecalho, ...imagens.map(({ dados }) => dados)]);
}

/** Lê o diretório de um .ico: [{ largura, altura, bits, formato: 'png' | 'dib', bytes }]. */
export function lerIco(buffer) {
  if (buffer.readUInt16LE(0) !== 0 || buffer.readUInt16LE(2) !== 1) throw new Error('não é um .ico');
  const quantidade = buffer.readUInt16LE(4);
  const entradas = [];
  for (let i = 0; i < quantidade; i += 1) {
    const base = 6 + 16 * i;
    const deslocamento = buffer.readUInt32LE(base + 12);
    entradas.push({
      largura: buffer[base] || 256,
      altura: buffer[base + 1] || 256,
      bits: buffer.readUInt16LE(base + 6),
      formato: buffer.readUInt32BE(deslocamento) === 0x89504e47 ? 'png' : 'dib',
      bytes: buffer.readUInt32LE(base + 8),
    });
  }
  return entradas;
}
