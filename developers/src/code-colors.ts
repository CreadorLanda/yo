import type { PrismTheme } from 'prism-react-renderer';

/**
 * Code in the colours of the app (mobile/constants/theme.ts): violet for the words of
 * the language, and greys for the rest. There is one accent here too.
 */
function theme(plain: string, ground: string, word: string, text: string, soft: string, name: string): PrismTheme {
  return {
    plain: { color: plain, backgroundColor: ground },
    styles: [
      { types: ['comment', 'prolog', 'doctype', 'cdata'], style: { color: soft } },
      { types: ['punctuation', 'operator'], style: { color: soft } },
      { types: ['keyword', 'builtin', 'important', 'atrule', 'tag', 'selector', 'boolean', 'number', 'variable'], style: { color: word } },
      { types: ['string', 'char', 'attr-value', 'regex', 'url', 'inserted', 'template-string'], style: { color: text } },
      { types: ['function', 'class-name', 'maybe-class-name', 'attr-name', 'property', 'symbol'], style: { color: name } },
      { types: ['deleted'], style: { textDecorationLine: 'line-through' } },
      { types: ['bold'], style: { fontWeight: 'bold' } },
    ],
  };
}

export const light = theme('#23232E', '#FFFFFF', '#5B3DF5', '#5A4B9E', '#77778A', '#15151D');
export const dark = theme('#ECEDF2', '#131419', '#A894FF', '#C9BEF5', '#848693', '#FFFFFF');
