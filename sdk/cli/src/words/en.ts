import type { Words } from '../lang.ts';

/** The same as `pt.ts`, line by line. */
export const en: Words = {
  args: {
    unknown: (it) => `There is no command "${it}".`,
    flag: (it) => `This command has no ${it}.`,
    near: (it) => `You may have meant ${it}.`,
    empty: (it) => `${it} needs a value.`,
    number: (it, got) => `${it} takes a number, and got "${got}".`,
    many: (it) => `"${it}" is one too many.`,
  },
  project: {
    noFolder: (it) => `There is no folder "${it}".`,
    none: (it) => (it === '.' ? 'There is no Zwo project in this folder.' : `"${it}" is not a Zwo project.`),
    noneWhy: 'A project has zwo-game.json or zwo-mod.json at its root, or a zwo.config.json that says how it is made.',
    noManifest: (it) => `The manifest is missing: zwo-game.json or zwo-mod.json, in "${it}".`,
    notExported: (it) => `There is nothing in "${it}" yet.`,
    json: (file, line, column) => `${file} cannot be read: line ${line}, column ${column}.`,
    jsonWhy: {
      comma: 'There is a comma too many, before the end.',
      'missing-comma': 'A comma is missing here.',
      quote: 'Names and words go between quotes ("like this").',
      comment: 'JSON has no comments.',
      end: 'The file ends too soon: a brace or a bracket is still open.',
      other: 'This is not JSON.',
    },
    notObject: (file) => `${file} has to be an object: { … }.`,
    config: (field) => `zwo.config.json: "${field}" will not do.`,
    wantsPath: 'It has to be the path of a file or a folder of this project.',
    wantsCommand: 'It has to be the command that exports the game.',
    wantsBuild: 'Say how it is made: { "build": { "entry": "src/main.ts", "public": "public", "out": "dist" } }.',
    outside: 'It is outside the folder of the project.',
    outIsRoot: 'What is built needs a folder of its own.',
    missing: (it) => `There is no file "${it}".`,
    twice: (it) => `${it} is in the public folder and is also written by the build. Give one of them another name.`,
  },
  studio: {
    inner: (it) => `This page has ${it}, and the page of a game cannot have another inside. Zwo does not take it.`,
  },
};
