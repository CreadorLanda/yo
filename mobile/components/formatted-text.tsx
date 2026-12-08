import { Fragment, type ReactNode } from 'react';
import { Text, type TextStyle, type StyleProp } from 'react-native';

import type { Block, Inline } from '@/data/formatting';
import { parseBlocks } from '@/data/formatting';

/**
 * Render WhatsApp-style formatting (#434) inside a React Native `<Text>`.
 * `renderLeaf` renders a plain (unformatted) run — mentions, links, search
 * highlights — inside formatting. Everything stays nested `<Text>`, no Views.
 */

export type RenderLeaf = (value: string, key: string) => ReactNode;

const monoStyle: TextStyle = { fontFamily: 'monospace' };

function renderInline(kids: Inline[], renderLeaf: RenderLeaf, keyPrefix: string): ReactNode[] {
  return kids.map((k, i) => {
    const key = `${keyPrefix}.${i}`;
    switch (k.t) {
      case 'text':
        return <Fragment key={key}>{renderLeaf(k.v, key)}</Fragment>;
      case 'bold':
        return (
          <Text key={key} style={{ fontWeight: '700' }}>
            {renderInline(k.kids, renderLeaf, key)}
          </Text>
        );
      case 'italic':
        return (
          <Text key={key} style={{ fontStyle: 'italic' }}>
            {renderInline(k.kids, renderLeaf, key)}
          </Text>
        );
      case 'strike':
        return (
          <Text key={key} style={{ textDecorationLine: 'line-through' }}>
            {renderInline(k.kids, renderLeaf, key)}
          </Text>
        );
      case 'code':
        return (
          <Text key={key} style={monoStyle}>
            {k.v}
          </Text>
        );
      case 'monospace':
        return (
          <Text key={key} style={monoStyle}>
            {k.v}
          </Text>
        );
    }
  });
}

function renderBlocks(blocks: Block[], renderLeaf: RenderLeaf, keyPrefix: string): ReactNode[] {
  const out: ReactNode[] = [];
  blocks.forEach((b, i) => {
    const key = `${keyPrefix}.b${i}`;
    if (i > 0) out.push(<Text key={`${key}.nl`}>{'\n'}</Text>);
    switch (b.t) {
      case 'para':
        out.push(<Text key={key}>{renderInline(b.kids, renderLeaf, key)}</Text>);
        break;
      case 'quote':
        out.push(
          <Text key={key} style={{ fontStyle: 'italic' }}>
            {'┃ '}
            {renderInline(b.kids, renderLeaf, key)}
          </Text>,
        );
        break;
      case 'ul':
        b.items.forEach((item, n) => {
          const k = `${key}.${n}`;
          if (n > 0) out.push(<Text key={`${k}.nl`}>{'\n'}</Text>);
          out.push(<Text key={k}>{'• '}{renderInline(item, renderLeaf, k)}</Text>);
        });
        break;
      case 'ol':
        b.items.forEach((item, n) => {
          const k = `${key}.${n}`;
          if (n > 0) out.push(<Text key={`${k}.nl`}>{'\n'}</Text>);
          out.push(<Text key={k}>{`${b.start + n}. `}{renderInline(item, renderLeaf, k)}</Text>);
        });
        break;
    }
  });
  return out;
}

/** Formatted rendering of `text`, or plain leaf when it has no blocks. */
export function renderFormatted(text: string, renderLeaf: RenderLeaf, keyPrefix = 'f'): ReactNode {
  if (!text) return null;
  const blocks = parseBlocks(text);
  if (blocks.length === 1 && blocks[0].t === 'para') {
    return renderInline((blocks[0] as { kids: Inline[] }).kids, renderLeaf, keyPrefix);
  }
  return renderBlocks(blocks, renderLeaf, keyPrefix);
}

/** Styled convenience `<Text>`. */
export function FormattedText({
  text,
  renderLeaf,
  style,
}: {
  text: string;
  renderLeaf?: RenderLeaf;
  style?: StyleProp<TextStyle>;
}) {
  const leaf: RenderLeaf =
    renderLeaf ?? ((value, key) => <Text key={key}>{value}</Text>);
  return <Text style={style}>{renderFormatted(text, leaf)}</Text>;
}
