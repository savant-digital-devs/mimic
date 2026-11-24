// D-269: os erros do TypeScript e do ESLint traduzidos para o português, na hora e sem gastar limite de IA: uma tabela dos
// mais comuns, com os nomes e tipos do erro preservados. Mensagem que não está na tabela fica como veio; a explicação
// completa é o botão "Explicar com o Kaiser". Só a primeira linha é traduzida (o TypeScript encadeia detalhes nas
// seguintes, que ficam no original).

type Traducao = [RegExp, (...partes: string[]) => string];

const TABELA: readonly Traducao[] = [
  [/^Type '(.+)' is not assignable to type '(.+)'\.$/, (a, b) => `O tipo '${a}' não pode ser atribuído ao tipo '${b}'.`],
  [/^Argument of type '(.+)' is not assignable to parameter of type '(.+)'\.$/, (a, b) => `O argumento do tipo '${a}' não serve para o parâmetro do tipo '${b}'.`],
  [/^Property '(.+)' does not exist on type '(.+)'\. Did you mean '(.+)'\?$/, (a, b, c) => `A propriedade '${a}' não existe no tipo '${b}'. Você quis dizer '${c}'?`],
  [/^Property '(.+)' does not exist on type '(.+)'\.$/, (a, b) => `A propriedade '${a}' não existe no tipo '${b}'.`],
  [/^Property '(.+)' is missing in type '(.+)' but required in type '(.+)'\.$/, (a, b, c) => `Falta a propriedade '${a}' em '${b}': ela é obrigatória no tipo '${c}'.`],
  [/^Type '(.+)' is missing the following properties from type '(.+)': (.+)$/, (a, b, c) => `Faltam em '${a}' estas propriedades do tipo '${b}': ${c}`],
  [/^Cannot find name '(.+)'\. Did you mean '(.+)'\?$/, (a, b) => `Não encontrei o nome '${a}'. Você quis dizer '${b}'?`],
  [/^Cannot find name '(.+)'\.$/, (a) => `Não encontrei o nome '${a}': falta importar ou declarar?`],
  [/^Cannot find module '(.+)' or its corresponding type declarations\.$/, (a) => `Não encontrei o módulo '${a}' nem os tipos dele: está instalado? Falta o pacote @types?`],
  [/^Module '(.+)' has no exported member '(.+)'\.$/, (a, b) => `O módulo ${a} não exporta '${b}'.`],
  [/^Expected (\d+) arguments?, but got (\d+)\.$/, (a, b) => `A função espera ${a} argumento(s), mas recebeu ${b}.`],
  [/^Expected (\d+)-(\d+) arguments, but got (\d+)\.$/, (a, b, c) => `A função espera de ${a} a ${b} argumentos, mas recebeu ${c}.`],
  [/^No overload matches this call\.$/, () => 'Nenhuma das assinaturas desta função aceita esses argumentos.'],
  [/^Object is possibly 'undefined'\.$/, () => "O objeto pode ser 'undefined': confira antes de usar (com ?. ou um if)."],
  [/^Object is possibly 'null'\.$/, () => "O objeto pode ser 'null': confira antes de usar (com ?. ou um if)."],
  [/^'(.+)' is possibly 'undefined'\.$/, (a) => `'${a}' pode ser 'undefined': confira antes de usar (com ?. ou um if).`],
  [/^'(.+)' is possibly 'null'\.$/, (a) => `'${a}' pode ser 'null': confira antes de usar (com ?. ou um if).`],
  [/^'(.+)' is possibly 'null' or 'undefined'\.$/, (a) => `'${a}' pode ser 'null' ou 'undefined': confira antes de usar.`],
  [/^'(.+)' is declared but its value is never read\.$/, (a) => `'${a}' foi declarado, mas nunca é usado.`],
  [/^All imports in import declaration are unused\.$/, () => 'Nada desta importação é usado.'],
  [/^'(.+)' is defined but never used\.$/, (a) => `'${a}' foi definido, mas nunca é usado.`],
  [/^'(.+)' is assigned a value but never used\.$/, (a) => `'${a}' recebe um valor, mas nunca é usado.`],
  [/^Parameter '(.+)' implicitly has an '(.+)' type\.$/, (a, b) => `O parâmetro '${a}' ficou com o tipo '${b}' implícito: declare o tipo dele.`],
  [/^Variable '(.+)' implicitly has an '(.+)' type\.$/, (a, b) => `A variável '${a}' ficou com o tipo '${b}' implícito: declare o tipo dela.`],
  [/^Element implicitly has an 'any' type because expression of type '(.+)' can't be used to index type '(.+)'\.$/, (a, b) => `O elemento ficou 'any': uma expressão do tipo '${a}' não pode indexar o tipo '${b}'.`],
  [/^Cannot assign to '(.+)' because it is a read-only property\.$/, (a) => `Não dá para atribuir a '${a}': é uma propriedade somente leitura.`],
  [/^Cannot assign to '(.+)' because it is a constant\.$/, (a) => `Não dá para atribuir a '${a}': é uma constante.`],
  [/^Cannot redeclare block-scoped variable '(.+)'\.$/, (a) => `A variável '${a}' já foi declarada neste bloco.`],
  [/^Duplicate identifier '(.+)'\.$/, (a) => `O nome '${a}' está declarado duas vezes.`],
  [/^Property '(.+)' has no initializer and is not definitely assigned in the constructor\.$/, (a) => `A propriedade '${a}' não tem valor inicial e não é preenchida no construtor.`],
  [/^Property '(.+)' is private and only accessible within class '(.+)'\.$/, (a, b) => `A propriedade '${a}' é privada: só a classe '${b}' enxerga.`],
  [/^Property '(.+)' is protected and only accessible within class '(.+)' and its subclasses\.$/, (a, b) => `A propriedade '${a}' é protegida: só '${b}' e as subclasses enxergam.`],
  [/^This condition will always return '(.+)' since the types '(.+)' and '(.+)' have no overlap\.$/, (a, b, c) => `Esta condição sempre dá '${a}': os tipos '${b}' e '${c}' nunca se cruzam.`],
  [/^'await' expressions are only allowed within async functions and at the top levels of modules\.$/, () => "'await' só pode ser usado dentro de função async (ou no topo do módulo)."],
  [/^'(.+)' expected\.$/, (a) => `Esperava '${a}' aqui.`],
  [/^Unreachable code detected\.$/, () => 'Este código nunca é executado.'],
  [/^Not all code paths return a value\.$/, () => 'Nem todos os caminhos da função devolvem um valor.'],
  [/^Function lacks ending return statement and return type does not include 'undefined'\.$/, () => "A função pode terminar sem return, e o tipo de retorno não inclui 'undefined'."],
  [/^An object literal cannot have multiple properties with the same name\.$/, () => 'O objeto tem duas propriedades com o mesmo nome.'],
  [/^Object literal may only specify known properties, and '(.+)' does not exist in type '(.+)'\.$/, (a, b) => `A propriedade '${a}' não existe no tipo '${b}' (o objeto só pode ter propriedades conhecidas).`],
  [/^'(.+)' refers to a value, but is being used as a type here\. Did you mean 'typeof (.+)'\?$/, (a, b) => `'${a}' é um valor, mas está sendo usado como tipo. Você quis dizer 'typeof ${b}'?`],
  [/^'(.+)' only refers to a type, but is being used as a value here\.$/, (a) => `'${a}' é só um tipo, mas está sendo usado como valor.`],
  [/^Type '(.+)' has no properties in common with type '(.+)'\.$/, (a, b) => `O tipo '${a}' não tem nenhuma propriedade em comum com '${b}'.`],
  [/^Conversion of type '(.+)' to type '(.+)' may be a mistake/, (a, b) => `Converter '${a}' em '${b}' pode ser um engano: os tipos não se cruzam o bastante.`],
  [/^Unexpected any\. Specify a different type\.$/, () => "Evite 'any': declare um tipo mais preciso."],
  [/^Missing return type on function\.$/, () => 'Falta o tipo de retorno da função.'],
  [/^Promises must be awaited/, () => 'Esta Promise precisa de await (ou de .catch / void explícito).'],
  [/^Unexpected console statement\.$/, () => 'Sobrou um console aqui.'],
  [/^Unsafe (assignment|call|member access|return|argument) of an? (`any`|any|error typed) value\.?/, () => "Uso inseguro de um valor 'any': o TypeScript não consegue conferir o tipo aqui."],
];

/** A tradução da primeira linha da mensagem, ou `null` se ela não está na tabela. */
export function traduzirMensagem(mensagem: string): string | null {
  const [primeira = '', ...resto] = mensagem.split('\n');
  const linha = primeira.trim();
  for (const [padrao, traduzir] of TABELA) {
    const achou = padrao.exec(linha);
    if (achou) {
      const traduzida = traduzir(...achou.slice(1));
      return resto.length > 0 ? `${traduzida}\n${resto.join('\n')}` : traduzida;
    }
  }
  return null;
}
