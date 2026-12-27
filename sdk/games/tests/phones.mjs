import { parse } from 'acorn';

/**
 * What a program says that Chrome 83 or Safari 15.1 cannot read. They are the oldest that the app opens on, and one
 * word that a browser does not know stops the whole file.
 */
export function tooNew(code, { module = false } = {}) {
  const found = new Set();
  let tree;
  try {
    tree = parse(code, { ecmaVersion: 2022, sourceType: module ? 'module' : 'script' });
  } catch (e) {
    return [`${e.message}: ${code.slice(Math.max(0, e.pos - 40), e.pos + 40)}`];
  }
  const look = (it) => {
    if (Array.isArray(it)) return it.forEach(look);
    if (!it || typeof it.type !== 'string') return;
    if (it.type === 'AssignmentExpression' && /^(\?\?|\|\||&&)=$/.test(it.operator)) found.add(`${it.operator} (Chrome 85)`);
    if (it.type === 'StaticBlock') found.add('static { } (Chrome 94, Safari 16.4)');
    if (it.type === 'MethodDefinition' && it.key.type === 'PrivateIdentifier') found.add('#method() (Chrome 84)');
    if (it.type === 'BinaryExpression' && it.left.type === 'PrivateIdentifier') found.add('#x in y (Chrome 91)');
    if (it.regex && /\(\?<[=!]/.test(it.regex.pattern))
      found.add(`/${it.regex.pattern.slice(0, 40)}/ looks behind (Safari 16.4)`);
    if (it.regex && /[dv]/.test(it.regex.flags)) found.add(`/${it.regex.pattern.slice(0, 40)}/${it.regex.flags} (Chrome 90)`);
    for (const key in it) if (key !== 'type') look(it[key]);
  };
  look(tree);
  return [...found];
}
