// Imagens importadas pela interface: o Vite devolve o endereço do arquivo no pacote (servido por app://, 'self').
declare module '*.svg' {
  const endereco: string;
  export default endereco;
}
