import { StyleSheet, View } from 'react-native';

import { ChessPiece, Disc } from '@/components/play/pieces';
import { useTable } from '@/components/play/table-theme';
import { MakaCardView } from '@/components/play/maka-card';
import type { GameId, MakaCard } from '@/data/api/play';

/**
 * What a game looks like: its own pieces, arranged. The same drawings as in
 * the game, so what someone taps is what they get.
 */

const FAN: MakaCard[] = [
  { id: 1, color: 'b', value: '7' },
  { id: 2, color: 'g', value: 'reverse' },
  { id: 3, color: 'y', value: '4' },
  { id: 4, color: 'r', value: '+2' },
];

function MakaArt({ size }: { size: number }) {
  const card = size * 0.46;
  const mid = (FAN.length - 1) / 2;
  return (
    <View style={{ width: size * 1.3, height: size }}>
      {FAN.map((c, i) => {
        const off = i - mid;
        return (
          <View
            key={c.id}
            style={{
              position: 'absolute',
              left: size * 0.65 - card / 2 + off * card * 0.56,
              top: size * 0.16 + Math.abs(off) * size * 0.045,
              transform: [{ rotate: `${off * 11}deg` }],
            }}
          >
            <MakaCardView card={c} width={card} />
          </View>
        );
      })}
    </View>
  );
}

function CheckersArt({ size }: { size: number }) {
  const d = size * 0.6;
  return (
    <View style={{ width: size, height: size }}>
      <View style={[styles.at, { left: 0, top: size * 0.34 }]}>
        <Disc tone="ivory" size={d} />
      </View>
      <View style={[styles.at, { left: size * 0.4, top: size * 0.06 }]}>
        <Disc tone="red" size={d} king />
      </View>
    </View>
  );
}

const RACK = ['', 'yellow', '', 'red', 'red', 'yellow', 'yellow', 'yellow', 'red'] as const;

function Connect4Art({ size }: { size: number }) {
  const cell = size * 0.27;
  const c = useTable();
  return (
    <View style={[styles.rack, { backgroundColor: c.rack, borderColor: c.rackRim, width: size * 0.95, height: size * 0.95, borderRadius: size * 0.13, padding: size * 0.05 }]}>
      {RACK.map((tone, i) => (
        <View key={i} style={{ width: cell, height: cell, padding: cell * 0.06 }}>
          {tone ? (
            <Disc tone={tone} size={cell * 0.88} />
          ) : (
            <View style={[styles.hole, { borderRadius: cell, backgroundColor: c.rackHole }]} />
          )}
        </View>
      ))}
    </View>
  );
}

function ChessArt({ size }: { size: number }) {
  return (
    <View style={{ width: size, height: size }}>
      <View style={[styles.at, { left: size * 0.36, top: size * 0.14 }]}>
        <ChessPiece piece="q" size={size * 0.74} />
      </View>
      <View style={[styles.at, { left: -size * 0.1, top: size * 0.02 }]}>
        <ChessPiece piece="N" size={size * 0.98} />
      </View>
    </View>
  );
}

export function GameArt({ game, size }: { game: GameId; size: number }) {
  switch (game) {
    case 'maka':
      return <MakaArt size={size} />;
    case 'chess':
      return <ChessArt size={size} />;
    case 'checkers':
      return <CheckersArt size={size} />;
    case 'connect4':
      return <Connect4Art size={size} />;
  }
}

/**
 * The one piece that stands for a game where there is no room for more. In a
 * view of its own: on the web a bare drawing goes under the glass before it.
 */
export function GameMark({ game, size }: { game: GameId; size: number }) {
  return <View>{mark(game, size)}</View>;
}

function mark(game: GameId, size: number) {
  switch (game) {
    case 'maka':
      return <MakaCardView card={FAN[3]} width={size * 0.66} />;
    case 'chess':
      return <ChessPiece piece="N" size={size} />;
    case 'checkers':
      return <Disc tone="red" size={size} king />;
    case 'connect4':
      return <Disc tone="yellow" size={size} />;
  }
}

const styles = StyleSheet.create({
  at: { position: 'absolute' },
  rack: { flexDirection: 'row', flexWrap: 'wrap', borderWidth: 1, justifyContent: 'center', alignContent: 'center' },
  hole: { flex: 1 },
});
