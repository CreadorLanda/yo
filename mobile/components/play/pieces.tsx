import { memo } from 'react';

import { Drawing, useDrawingId } from '@/components/play/drawing';
import { bottleCap, button4, chessPiece, type ChessKind } from '@/components/play/drawings/pieces';

/** A chess piece by its letter: a capital for white. The king is a soba, the knight a palanca. */
export const ChessPiece = memo(function ChessPiece({ piece, size }: { piece: string; size: number }) {
  const id = useDrawingId();
  const kind = piece.toLowerCase() as ChessKind;
  return <Drawing svg={chessPiece(kind, piece !== kind, id)} w={size} h={size} />;
});

/** A piece of Damas: the cap of a bottle, metal up for who begins and cork up for the other. */
export const Cap = memo(function Cap({ side, size, king = false }: { side: 0 | 1; size: number; king?: boolean }) {
  const id = useDrawingId();
  return <Drawing svg={bottleCap(side === 0, king, id)} w={size} h={size} />;
});

/** A piece of 4 in a row: a shirt button, pink with four holes or mother-of-pearl with two. */
export const SewnButton = memo(function SewnButton({ side, size }: { side: 0 | 1; size: number }) {
  return <Drawing svg={button4(side === 0)} w={size} h={size} />;
});
