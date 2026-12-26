import { lookAtFilter, PICTURE_MOST, POINTS_MOST, SHADER_MOST, type Filter, type Wrong } from '@/data/creations/filter';
import type { Words } from '@/data/creations/model';
import { lineOf } from '@/data/lens/lines';
import { makeProgram, type MadeWrong, type Program } from '@/data/lens/program';
import { scan, type Scan, type ScanWrong } from '@/data/lens/sksl';

/**
 * What is wrong with a filter, for whoever is making it: the file, the line, and
 * what to do. It sees what the check of the server cannot, which has no graphics
 * card: whether each shader compiles, whether it and its recipe agree, and how
 * much it asks of a phone. The app asks the same before it draws a filter of
 * somebody else. Pure: whoever calls it brings the compiler.
 */
export type Finding = {
  rule: 'filter.shape' | 'filter.shader' | 'filter.picture' | 'filter.slow' | 'filter.unused';
  /** `error`: no phone draws it. `warning`: some may not keep up. `hint`: it would be better. */
  level: 'error' | 'warning' | 'hint';
  path: string;
  /** 0 when it is about the whole file. */
  line: number;
  message: Words;
  fix: Words;
};

export type Files = {
  has: (path: string) => boolean;
  text: (path: string) => string | null;
  /** Null when the picture does not open. Without it, pictures are not measured. */
  sizeOf?: (path: string) => { width: number; height: number } | null;
};

export type Checked = {
  findings: Finding[];
  /** Null when there is an error. */
  filter: Filter | null;
  program: Program | null;
};

/** Of all the steps together, for each point: looks at a picture, and work. */
export const SAMPLES_MOST = 64;
export const COST_MOST = 4000;
/** From here on, the phones that most people have would draw it smaller. */
export const COST_MUCH = 1200;

type Said = { message: Words; fix: Words };
const say = (pt: string, en: string, fixPt: string, fixEn: string): Said => ({ message: { pt, en }, fix: { pt: fixPt, en: fixEn } });

const GIVEN_WORDS = 'size, time, seed, touch';

/** What is wrong in `filter.json`, in the words of the check of the server. */
function saidOf({ what, name = '' }: Wrong): Said {
  switch (what) {
    case 'text':
      return say('Isto não é JSON.', 'This is not JSON.', 'Veja se falta uma vírgula, uma aspa ou uma chaveta.', 'See whether a comma, a quote or a bracket is missing.');
    case 'format':
      return say('Um filtro é um ficheiro "format": "zwo.filter", "version": 1.', 'A filter is a file with "format": "zwo.filter", "version": 1.', 'Comece por "zwo new filter-lut".', 'Begin with "zwo new filter-lut".');
    case 'steps':
      return say('Um filtro tem entre 1 e 8 passos.', 'A filter has between 1 and 8 steps.', 'Escreva-os em "steps", pela ordem em que correm.', 'Write them in "steps", in the order they run.');
    case 'step':
      return say('Um passo é uma destas coisas: matrix, lut, shader ou picture.', 'A step is one of these: matrix, lut, shader or picture.', 'Faça um passo para cada uma.', 'Make one step for each.');
    case 'matrix':
      return say('Uma matriz de cor são 20 números: 4 linhas de 5.', 'A colour matrix is 20 numbers: 4 rows of 5.', 'A que não muda nada é 1,0,0,0,0, 0,1,0,0,0, 0,0,1,0,0, 0,0,0,1,0.', 'The one that changes nothing is 1,0,0,0,0, 0,1,0,0,0, 0,0,1,0,0, 0,0,0,1,0.');
    case 'shader':
      return say('"shader" é o caminho de um ficheiro .sksl do pacote.', '"shader" is the path of a .sksl file of the package.', 'Por exemplo "grain.sksl".', 'For example "grain.sksl".');
    case 'lut':
    case 'picture':
    case 'thumbnail':
      return say('Aqui vai o caminho de uma imagem do pacote.', 'This is the path of a picture of the package.', 'Por exemplo "look.png", sem "../" nem uma barra no início.', 'For example "look.png", with no "../" and no slash at the start.');
    case 'missing':
      return say(`"${name}" não está no pacote.`, `"${name}" is not in the package.`, 'Veja se o caminho está certo, também nas maiúsculas.', 'See whether the path is right, capitals too.');
    case 'fit':
      return say('"fit" tem de ser um destes: cover, contain, fill.', '"fit" has to be one of these: cover, contain, fill.', 'Ou apague-o, e a imagem cobre tudo.', 'Or delete it, and the picture covers everything.');
    case 'blend':
      return say('"blend" tem de ser um destes: over, multiply, screen, overlay, darken, lighten, add.', '"blend" has to be one of these: over, multiply, screen, overlay, darken, lighten, add.', 'Ou apague-o, e a imagem fica por cima.', 'Or delete it, and the picture goes on top.');
    case 'linear':
      return say('"linear" é true ou false.', '"linear" is true or false.', 'Use true só para um shader que soma luz, como um brilho.', 'Use true only for a shader that adds light, like a glow.');
    case 'images':
      return say('"images" tem até 4 imagens, cada uma com o seu nome no shader.', '"images" has up to 4 pictures, each with its name in the shader.', 'Por exemplo { "paper": "paper.webp" }.', 'For example { "paper": "paper.webp" }.');
    case 'image-name':
      return say(`"${name}" não serve como nome de uma imagem.`, `"${name}" does not work as the name of a picture.`, 'Use letras, números e _, e um nome que não esteja em uso.', 'Use letters, numbers and _, and a name that is not taken.');
    case 'values':
      return say('"with" é um objeto com até 16 valores.', '"with" is an object with up to 16 values.', 'Por exemplo { "amount": "$strength" }.', 'For example { "amount": "$strength" }.');
    case 'value':
      return say(`O valor de "${name}" não serve.`, `The value of "${name}" does not work.`, 'Use um número, até 4 números, ou "$" e o id de um controlo. Fora dos shaders só há "amount".', 'Use a number, up to 4 numbers, or "$" and the id of a control. Outside shaders there is only "amount".');
    case 'controls':
      return say('"controls" é uma lista de até 8.', '"controls" is a list of up to 8.', 'Fica com os que mudam mesmo a imagem.', 'Keep the ones that really change the picture.');
    case 'control':
      return say('Este controlo não está completo.', 'This control is not complete.', 'Escreva { "id": "strength", "name": { "pt": "Força", "en": "Strength" }, "min": 0, "max": 1, "start": 0.8 }, com "start" entre os dois.', 'Write { "id": "strength", "name": { "pt": "Força", "en": "Strength" }, "min": 0, "max": 1, "start": 0.8 }, with "start" between the two.');
  }
}

function saidOfShader({ what, name = '' }: ScanWrong): Said {
  switch (what) {
    case 'main':
      return say('Falta a função que dá a cor de cada ponto.', 'The function that gives the colour of each point is missing.', 'Escreve half4 main(float2 at) { return image.eval(at); }.', 'Write half4 main(float2 at) { return image.eval(at); }.');
    case 'loop':
      return say('Este ciclo não tem um fim que se saiba antes.', 'This loop has no end that is known beforehand.', 'Escreva for (int i = 0; i < 8; i++), com um número no fim. while e do não existem aqui.', 'Write for (int i = 0; i < 8; i++), with a number at the end. There is no while and no do here.');
    case 'twice':
      return say(`"${name}" é o nome de duas coisas.`, `"${name}" is the name of two things.`, 'Dê outro nome a uma delas. Aqui cada constante e cada função tem um nome só seu.', 'Give one of them another name. Here each constant and each function has a name of its own.');
    case 'directive':
      return say('As linhas que começam por # não existem em SkSL.', 'There are no lines that begin with # in SkSL.', 'Apague-a. No lugar de #define use const float.', 'Delete it. Use const float instead of #define.');
    case 'array':
      return say(`"${name}" é uma lista, e um filtro só dá números um a um.`, `"${name}" is a list, and a filter only gives numbers one by one.`, 'Use float, float2, float3 ou float4.', 'Use float, float2, float3 or float4.');
    case 'child':
      return say(`Um filtro não tem ${name}.`, `A filter has no ${name}.`, 'Use uniform shader, com uma imagem de "images".', 'Use uniform shader, with a picture of "images".');
    case 'type':
      return say(`Um filtro não dá valores do tipo ${name}.`, `A filter does not give values of the type ${name}.`, 'Use float, float2, float3 ou float4.', 'Use float, float2, float3 or float4.');
  }
}

const FOREIGN: [RegExp, Words][] = [
  [/\b(gl_FragCoord|fragCoord)\b/, { pt: 'O ponto é o que main recebe: half4 main(float2 at).', en: 'The point is what main is given: half4 main(float2 at).' }],
  [/\b(gl_FragColor|fragColor)\b/, { pt: 'A cor é o que main devolve, com return.', en: 'The colour is what main gives back, with return.' }],
  [/\b(iTime|u_time|uTime)\b/, { pt: 'O tempo chama-se time: uniform float time.', en: 'The time is called time: uniform float time.' }],
  [/\b(iResolution|u_resolution|uResolution|resolution)\b/, { pt: 'O tamanho chama-se size: uniform float2 size.', en: 'The size is called size: uniform float2 size.' }],
  [/\b(texture|texture2D|sample|sampler2D|iChannel\d)\b/, { pt: 'Uma imagem lê-se com image.eval(at), em pontos e não de 0 a 1.', en: 'A picture is read with image.eval(at), in points and not from 0 to 1.' }],
  [/\b(dFdx|dFdy|fwidth)\b/, { pt: 'dFdx, dFdy e fwidth não existem aqui. Leia o ponto do lado com image.eval.', en: 'There is no dFdx, dFdy or fwidth here. Read the point beside it with image.eval.' }],
  [/\bdiscard\b/, { pt: 'Não há discard. Devolva half4(0.0) para um ponto sem nada.', en: 'There is no discard. Give back half4(0.0) for a point with nothing.' }],
];

/** What the compiler says, with what it means when it comes from another kind of shader. */
function saidOfCompiler(said: string, line: string): Said {
  const clean = said.replace(/\s+/g, ' ').trim().slice(0, 200);
  const fix = FOREIGN.find(([from]) => from.test(said) || from.test(line))?.[1] ?? { pt: 'Veja a linha. SkSL é parecido com GLSL, com float2, half4 e image.eval(at).', en: 'Look at the line. SkSL is like GLSL, with float2, half4 and image.eval(at).' };
  return { message: { pt: `Não compila: ${clean}`, en: `It does not compile: ${clean}` }, fix };
}

function saidOfMade(wrong: MadeWrong): Said {
  const { name } = wrong;
  switch (wrong.what) {
    case 'asks':
      return say(`O shader pede "${name}", e ninguém lho dá.`, `The shader asks for "${name}", and nobody gives it.`, `Dê-lho em "with" ou em "images". De graça tem: image, ${GIVEN_WORDS}, e o tamanho de cada imagem, como paperSize.`, `Give it in "with" or in "images". It has for free: image, ${GIVEN_WORDS}, and the size of each picture, like paperSize.`);
    case 'count':
      return say(`O shader quer ${wrong.wants} ${wrong.wants === 1 ? 'número' : 'números'} em "${name}", e a receita dá outra conta.`, `The shader wants ${wrong.wants} ${wrong.wants === 1 ? 'number' : 'numbers'} in "${name}", and the recipe gives another count.`, 'Escreva a lista com esses números, ou mude o tipo no shader.', 'Write the list with that many numbers, or change the type in the shader.');
    case 'unused':
      return say(`O shader não usa "${name}".`, `The shader does not use "${name}".`, 'Apague-o da receita, ou peça-o no shader com uniform.', 'Delete it from the recipe, or ask for it in the shader with uniform.');
  }
}

type Checking = { files: Files; recipe?: string; compile: (sksl: string) => string | null };

/** `compile`: what the compiler says of a shader, or null when it is right. */
export function checkFilter({ files, recipe = 'filter.json', compile }: Checking): Checked {
  const findings: Finding[] = [];
  const add = (rule: Finding['rule'], level: Finding['level'], path: string, line: number, said: Said) => findings.push({ rule, level, path, line, ...said });
  const done = (filter: Filter | null = null, program: Program | null = null): Checked => {
    const wrong = findings.some((f) => f.level === 'error');
    return { findings, filter: wrong ? null : filter, program: wrong ? null : program };
  };

  const text = files.text(recipe);
  if (text === null) {
    add('filter.shape', 'error', recipe, 0, say(`"${recipe}" não está no pacote.`, `"${recipe}" is not in the package.`, 'É o ficheiro que "filter" diz no manifesto.', 'It is the file that "filter" says in the manifest.'));
    return done();
  }
  const { filter, wrong } = lookAtFilter(text, files.has);
  for (const w of wrong) add('filter.shape', 'error', recipe, lineOf(text, w.at), saidOf(w));
  if (!filter) return done();

  const scans = new Map<string, Scan>();
  const measured = new Map<string, number>();
  const at = (i: number, ...rest: (string | number)[]) => lineOf(text, ['steps', i, ...rest]);
  filter.steps.forEach((step, i) => {
    if (step.kind === 'shader' && !scans.has(step.shader)) scans.set(step.shader, checkShader(step.shader));
    if (step.kind === 'lut') measure(step.lut, at(i, 'lut'), true);
    if (step.kind === 'picture') measure(step.picture, at(i, 'picture'), false);
    if (step.kind === 'shader') for (const [name, path] of Object.entries(step.images)) measure(path, at(i, 'images', name), false);
  });

  function checkShader(path: string): Scan {
    const sksl = files.text(path) ?? '';
    if (sksl.length > SHADER_MOST) {
      add('filter.shader', 'error', path, 0, say('Este shader passa de 16 KB.', 'This shader is over 16 KB.', 'Divida-o em dois passos.', 'Split it in two steps.'));
      return scan('');
    }
    const seen = scan(sksl);
    for (const w of seen.wrong) add('filter.shader', 'error', path, w.line, saidOfShader(w));
    // The compiler says the same again, in worse words.
    if (seen.wrong.length) return seen;
    const said = compile(sksl);
    if (said !== null) {
      const [, line, words] = /error:\s*(\d+):\s*([^\n]*)/.exec(said) ?? [undefined, '0', said];
      add('filter.shader', 'error', path, Number(line), saidOfCompiler(words, sksl.split('\n')[Number(line) - 1] ?? ''));
    }
    return seen;
  }

  function measure(path: string, line: number, table: boolean): void {
    if (!files.sizeOf) return;
    const size = files.sizeOf(path);
    if (!size) return void add('filter.picture', 'error', recipe, line, say(`"${path}" não abre.`, `"${path}" does not open.`, 'Exporte-a outra vez, em PNG ou WebP.', 'Export it again, as PNG or WebP.'));
    const { width: w, height: h } = size;
    measured.set(path, w * h);
    if (Math.max(w, h) > PICTURE_MOST) return void add('filter.picture', 'error', recipe, line, say(`"${path}" tem ${w} por ${h}, e o máximo é ${PICTURE_MOST} de lado.`, `"${path}" is ${w} by ${h}, and the most is ${PICTURE_MOST} on a side.`, 'Diminua-a. No telemóvel não se nota.', 'Make it smaller. Nobody can tell on a phone.'));
    if (table && !isTable(w, h)) add('filter.picture', 'error', recipe, line, say(`Esta tabela de cor tem ${w} por ${h}.`, `This colour table is ${w} by ${h}.`, 'Use 512 por 512, ou uma tira como 1024 por 32.', 'Use 512 by 512, or a strip like 1024 by 32.'));
    if (table && /\.jpe?g$/i.test(path)) add('filter.picture', 'error', recipe, line, say('Uma tabela de cor em JPEG perde cores.', 'A colour table in JPEG loses colours.', 'Exporte-a em PNG.', 'Export it as PNG.'));
  }

  const points = [...measured.values()].reduce((all, n) => all + n, 0);
  if (points > POINTS_MOST) {
    add('filter.picture', 'error', recipe, lineOf(text, ['steps']), say(`As imagens do filtro têm ${millions(points)} milhões de pontos, e o máximo é 16.`, `The pictures of the filter have ${millions(points)} million points, and the most is 16.`, 'Diminua-as, ou use a mesma em mais de um passo.', 'Make them smaller, or use the same one in more than one step.'));
  }

  const made = makeProgram({ filter, textOf: files.text });
  for (const w of made.wrong) {
    const step = filter.steps[w.step];
    if (step.kind !== 'shader') continue;
    if (w.what === 'asks') add('filter.shader', 'error', step.shader, w.line, saidOfMade(w));
    else if (w.what === 'count') add('filter.shader', 'error', recipe, at(w.step, 'with', w.name), saidOfMade(w));
    // Of one that does not compile, nobody knows what it uses.
    else if (!findings.some((f) => f.path === step.shader)) add('filter.unused', 'hint', recipe, at(w.step, w.name in step.images ? 'images' : 'with', w.name), saidOfMade(w));
  }

  const { samples, cost } = workOf(filter, scans);
  if (samples > SAMPLES_MOST || cost > COST_MOST) {
    const worst = worstOf(scans) ?? recipe;
    add('filter.slow', 'error', worst, 0, samples > SAMPLES_MOST
      ? say(`O filtro lê a imagem ${samples} vezes por ponto, e o máximo é ${SAMPLES_MOST}.`, `The filter reads the picture ${samples} times for each point, and the most is ${SAMPLES_MOST}.`, 'Leia menos vizinhos, mais afastados.', 'Read fewer neighbours, further apart.')
      : say('O filtro faz contas a mais por ponto para um telemóvel.', 'The filter works too much on each point for a phone.', 'Encurte os ciclos, e guarde numa imagem o que não muda.', 'Shorten the loops, and keep in a picture what does not change.'));
  } else if (cost > COST_MUCH) {
    add('filter.slow', 'warning', worstOf(scans) ?? recipe, 0, say('É pesado para um telemóvel simples, que o vai mostrar com menos detalhe, ou desligá-lo.', 'It is heavy for a simple phone, which will show it with less detail, or switch it off.', 'Leia menos vizinhos, ou guarde numa imagem o que não muda.', 'Read fewer neighbours, or keep in a picture what does not change.'));
  }
  filter.controls.forEach((c, i) => {
    if (!uses(filter, c.id)) add('filter.unused', 'hint', recipe, lineOf(text, ['controls', i]), say(`O controlo "${c.id}" não muda nada.`, `The control "${c.id}" changes nothing.`, `Use-o num passo, como "with": { "amount": "$${c.id}" }.`, `Use it in a step, like "with": { "amount": "$${c.id}" }.`));
  });
  return done(filter, made.program);
}

const millions = (points: number): number => Math.ceil(points / 100_000) / 10;

/** 64 squares of 64 in a square, or one row of N squares of N. */
export const isTable = (width: number, height: number): boolean => (width === 512 && height === 512) || (height >= 16 && height <= 64 && width === height * height);

const uses = (filter: Filter, id: string): boolean =>
  filter.steps.some((s) => (s.kind === 'shader' ? Object.values(s.values) : [s.amount]).some((v) => typeof v === 'object' && 'control' in v && v.control === id));

/** What all the steps together come to for each point. The steps that are not shaders are as `program.ts` writes them. */
function workOf(filter: Filter, scans: ReadonlyMap<string, Scan>): { samples: number; cost: number } {
  const own = { matrix: { samples: 1, cost: 30 }, lut: { samples: 3, cost: 60 }, picture: { samples: 2, cost: 30 } };
  const all = { samples: 0, cost: 0 };
  for (const step of filter.steps) {
    const { samples, cost } = step.kind === 'shader' ? (scans.get(step.shader) ?? all) : own[step.kind];
    all.samples += samples;
    all.cost += cost + (step.kind === 'shader' && step.linear ? 60 : 0);
  }
  return all;
}

const worstOf = (scans: ReadonlyMap<string, Scan>): string | null => [...scans].sort(([, a], [, b]) => b.samples * 8 + b.cost - (a.samples * 8 + a.cost))[0]?.[0] ?? null;
