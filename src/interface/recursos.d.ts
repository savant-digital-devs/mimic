// Texto de licença importado como texto (`?raw` do Vite), mostrado em "Sobre" (R-08.5).
declare module '*.txt?raw' {
  const texto: string;
  export default texto;
}

// Imagens importadas pela interface: o Vite devolve o endereço do arquivo no pacote (servido por app://, 'self').
declare module '*.svg' {
  const endereco: string;
  export default endereco;
}
