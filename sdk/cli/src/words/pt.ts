/**
 * What the command line says. European Portuguese, "tu", short plain sentences:
 * what happened, what follows from it, and the way out. No exclamation marks.
 */
export const pt = {
  args: {
    unknown: (it: string) => `Não conheço o comando "${it}".`,
    flag: (it: string) => `Este comando não tem ${it}.`,
    near: (it: string) => `Talvez quisesses dizer ${it}.`,
    empty: (it: string) => `Falta dizer o valor de ${it}.`,
    number: (it: string, got: string) => `${it} pede um número, e veio "${got}".`,
    many: (it: string) => `"${it}" está a mais.`,
  },
  project: {
    noFolder: (it: string) => `Não há nenhuma pasta "${it}".`,
    none: (it: string) => (it === '.' ? 'Esta pasta não tem nenhum projeto do Zwo.' : `"${it}" não é um projeto do Zwo.`),
    noneWhy: 'Um projeto tem zwo-game.json ou zwo-mod.json na raiz, ou um zwo.config.json que diz como se faz.',
    noManifest: (it: string) => `Falta o manifesto: zwo-game.json ou zwo-mod.json, em "${it}".`,
    notExported: (it: string) => `Ainda não há nada em "${it}".`,
    json: (file: string, line: number, column: number) => `${file} não se consegue ler: linha ${line}, coluna ${column}.`,
    jsonWhy: {
      comma: 'Há uma vírgula a mais, antes de fechar.',
      'missing-comma': 'Falta uma vírgula aqui.',
      quote: 'Os nomes e as palavras vão entre aspas ("assim").',
      comment: 'JSON não tem comentários.',
      end: 'O ficheiro acaba antes de tempo: falta fechar uma chaveta ou um parêntese reto.',
      other: 'Isto não é JSON.',
    },
    notObject: (file: string) => `${file} tem de ser um objeto: { … }.`,
    config: (field: string) => `zwo.config.json: "${field}" não serve.`,
    wantsPath: 'Tem de ser o caminho de um ficheiro ou de uma pasta deste projeto.',
    wantsCommand: 'Tem de ser o comando que exporta o jogo.',
    wantsBuild: 'Diz como se faz: { "build": { "entry": "src/main.ts", "public": "public", "out": "dist" } }.',
    outside: 'Fica fora da pasta do projeto.',
    outIsRoot: 'O que se constrói precisa de uma pasta só para si.',
    missing: (it: string) => `Não há nenhum ficheiro "${it}".`,
    twice: (it: string) => `${it} está na pasta public e também é escrito ao construir. Dá outro nome a um deles.`,
  },
  studio: {
    inner: (it: string) => `Esta página tem ${it}, e uma página de um jogo não pode ter outra dentro. O Zwo não a aceita.`,
  },
};
