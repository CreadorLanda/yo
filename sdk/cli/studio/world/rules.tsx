import { Fragment, type ReactNode } from 'react';
import { hasSea, inFull, type Rules } from '../../../world/src/format.ts';
import type { Both } from '../../../world/src/piece.ts';
import { Icon } from '../icon.tsx';
import type { IconName } from '../drawn.ts';
import { use } from '../store.ts';
import { cssOf, Pick } from './card.tsx';
import { Num } from './num.tsx';
import { lang, now, say, work } from './work.ts';
import { useWorldWords } from './words.ts';

/**
 * How the game is played, with no code: the sentences of `rules` in the world file, said as somebody would say them, with what
 * can be another thing inside each one. What nobody wrote is there too, as the kit takes it to be.
 */
type Who = NonNullable<Rules['wins']>['who'];
const WHO: Record<Who, { name: Both; game: Both; more: Both; icon: IconName }> = {
  first: { name: { pt: 'quem chega primeiro à meta', en: 'who gets to the finish first' }, game: { pt: 'Corrida', en: 'Race' }, more: { pt: 'Ganha quem chega primeiro à meta', en: 'Who gets to the finish first wins' }, icon: 'flag' },
  most: { name: { pt: 'quem tem mais', en: 'who has more' }, game: { pt: 'Apanhar', en: 'Collecting' }, more: { pt: 'Ganha quem apanha mais no tempo que há', en: 'Who collects more in the time there is wins' }, icon: 'star' },
  last: { name: { pt: 'o último de pé', en: 'the last one standing' }, game: { pt: 'Último de pé', en: 'Last one standing' }, more: { pt: 'Quem cai fica de fora', en: 'Who falls is out' }, icon: 'people' },
  longest: { name: { pt: 'quem aguenta mais tempo sem cair', en: 'who goes longest without falling' }, game: { pt: 'Aguentar', en: 'Holding on' }, more: { pt: 'Ganha quem passa mais tempo sem cair', en: 'Who goes longest without falling wins' }, icon: 'time' },
  fewest: { name: { pt: 'quem tem menos', en: 'who has less' }, game: { pt: 'Ter menos', en: 'Having less' }, more: { pt: 'Ganha quem fica com menos', en: 'Who is left with less wins' }, icon: 'star' },
  nobody: { name: { pt: 'ninguém', en: 'nobody' }, game: { pt: 'Só rondas', en: 'Only rounds' }, more: { pt: 'Há rondas, e ninguém ganha', en: 'There are rounds, and nobody wins' }, icon: 'time' },
};
/** What one begins with. The others are inside the sentence. */
const FIRST: readonly Who[] = ['first', 'most', 'last', 'longest'];
/** Colours that are told apart from each other from afar. */
const TEAMS: Record<string, Both> = {
  coral: { pt: 'coral', en: 'coral' },
  sea: { pt: 'mar', en: 'sea' },
  sun: { pt: 'sol', en: 'sun' },
  leaf: { pt: 'folha', en: 'leaf' },
  plum: { pt: 'ameixa', en: 'plum' },
  rose: { pt: 'rosa', en: 'rose' },
  mint: { pt: 'menta', en: 'mint' },
  night: { pt: 'noite', en: 'night' },
};

/** What things of this world give to whoever takes them, and how many things give it. */
export function givenHere(): string[] {
  const { doc, shapes } = now();
  const all = new Map<string, number>();
  for (const t of doc.things) for (const k of Object.keys(shapes.does(t).take?.gives ?? {})) all.set(k, (all.get(k) ?? 0) + 1);
  return [...all].sort((a, b) => b[1] - a[1]).map(([k]) => k);
}

function Row({ icon, off, children }: { icon: IconName; off?: () => void; children: ReactNode }) {
  const w = useWorldWords();
  return (
    <div className="w-doing">
      <Icon name={icon} size={16} />
      <p className="w-says">{children}</p>
      {off ? (
        <button type="button" className="tool only w-small-tool" aria-label={w.takeAway} data-tip={w.takeAway} onClick={off}>
          <Icon name="close" size={14} />
        </button>
      ) : null}
    </div>
  );
}

export function RulesPanel() {
  const w = useWorldWords();
  use(work, (s) => s.version);
  const { doc } = now();
  const { rules } = doc;
  const begin = (who: Who) => doc.setRules({ wins: { who, ...(who === 'most' || who === 'fewest' ? { of: givenHere()[0] ?? 'moedas' } : {}) } });
  if (!rules)
    return (
      <div className="w-scroll">
        <section>
          <p className="w-small">{w.rules.none}</p>
          <div className="w-games">
            {FIRST.map((who) => (
              <button key={who} type="button" onClick={() => begin(who)}>
                <Icon name={WHO[who].icon} size={19} />
                <span>
                  <strong>{say(WHO[who].game)}</strong>
                  {say(WHO[who].more)}
                </span>
              </button>
            ))}
          </div>
        </section>
      </div>
    );

  const { wins, round, lives, back, water, teams, podium } = inFull(rules, hasSea(doc.land));
  const { shapes } = now();
  // The water of the land, or a pool that somebody put.
  const wet = !!rules.water || typeof doc.land?.water === 'number' || doc.things.some((t) => shapes.does(t).swims);
  const pt = lang() === 'pt';
  const num = (label: string, value: number, min: number, max: number, step: number, unit: string, set: (v: number) => void) => (
    <Num value={value} min={min} max={max} step={step} unit={unit} label={label} onBegin={() => doc.begin('rules')} onChange={set} onEnd={(put) => (put ? doc.end() : doc.cancel())} />
  );
  const inRound = (more: Partial<NonNullable<Rules['round']>>) => doc.setRules({ round: { ...doc.rules?.round, ...more } });
  const given = givenHere();
  const counts = wins.who === 'most' || wins.who === 'fewest';
  // A race of things that nobody can win without a clock has one.
  const needsClock = counts || wins.who === 'longest';
  return (
    <div className="w-scroll">
      <section className="w-rules">
        <Row icon="trophy">
          {pt ? 'Ganha ' : 'It is won by '}
          <Pick value={wins.who} of={(Object.keys(WHO) as Who[]).map((id) => ({ id, name: say(WHO[id].name) }))} label={w.rules.wins} onPick={(id) => begin(id as Who)} />
          {counts ? (
            <>
              {pt ? ' de ' : ' of '}
              <Pick value={wins.of ?? ''} of={[...new Set([...given, ...(wins.of ? [wins.of] : [])])].map((id) => ({ id, name: id }))} label={w.rules.of} onPick={(of) => doc.setRules({ wins: { who: wins.who, of } })} />
            </>
          ) : null}
          .
        </Row>
        <Row icon="time">
          {pt ? 'Cada ronda dura ' : 'Each round lasts '}
          {needsClock ? null : (
            <Pick
              value={round.lasts ? 'time' : 'end'}
              of={[
                { id: 'time', name: pt ? 'no máximo' : 'at most' },
                { id: 'end', name: pt ? 'até se decidir' : 'until it is decided' },
              ]}
              label={w.rules.lasts}
              onPick={(id) => inRound({ lasts: id === 'end' ? 0 : 120 })}
            />
          )}{' '}
          {round.lasts || needsClock ? num(w.rules.lasts, round.lasts, 10, 3600, 5, 's', (lasts) => inRound({ lasts })) : null}
          {pt ? ', depois de contar ' : ', after a count of '}
          {num(w.rules.count, round.count, 0, 10, 1, '', (count) => inRound({ count }))}
          {'. '}
          {pt ? 'Começa com ' : 'It takes '}
          {num(w.rules.least, round.least, 1, 8, 1, '', (least) => inRound({ least }))}
          {pt ? (round.least > 1 ? ' pessoas' : ' pessoa') : round.least > 1 ? ' people' : ' person'}
          {pt ? ', e a seguinte vem ' : ' to begin, and the next one comes '}
          {num(w.rules.rest, round.rest, 1, 600, 1, 's', (rest) => inRound({ rest }))}
          {pt ? ' depois do fim.' : ' after the end.'}
        </Row>
        {lives === null ? null : (
          <Row icon="heart" off={rules.lives ? () => doc.setRules({ lives: undefined }) : undefined}>
            {pt ? 'Cada pessoa tem ' : 'Each person has '}
            {num(w.rules.lives, lives, 1, 99, 1, '', (n) => doc.setRules({ lives: { n } }))}
            {pt ? (lives > 1 ? ' vidas. Sem nenhuma, espera pela ronda seguinte.' : ' vida. Sem ela, espera pela ronda seguinte.') : lives > 1 ? ' lives. With none, they wait for the next round.' : ' life. Without it, they wait for the next round.'}
          </Row>
        )}
        <Row icon="flag">
          {pt ? 'Quem cai volta ' : 'Who falls comes back '}
          <Pick
            value={back}
            of={[
              { id: 'check', name: pt ? 'à última passagem' : 'at the last checkpoint' },
              { id: 'start', name: pt ? 'ao princípio' : 'at the beginning' },
            ]}
            label={w.rules.back}
            onPick={(to) => doc.setRules({ back: { to: to as 'check' | 'start' } })}
          />
          .
        </Row>
        {wet ? (
          <Row icon="water">
            {pt ? 'Quem cai na água ' : 'Who falls in the water '}
            <Pick
              value={water}
              of={[
                { id: 'swim', name: pt ? 'nada' : 'swims' },
                { id: 'fall', name: pt ? (lives === null ? 'volta atrás' : 'perde uma vida') : lives === null ? 'goes back' : 'loses a life' },
              ]}
              label={w.rules.water}
              onPick={(is) => doc.setRules({ water: is === 'swim' ? undefined : { is: 'fall' } })}
            />
            .
          </Row>
        ) : null}
        {teams ? (
          <Row icon="people" off={() => doc.setRules({ teams: undefined })}>
            {pt ? 'Há duas equipas, ' : 'There are two teams, '}
            {teams.map((c, i) => (
              <Fragment key={i}>
                {i ? (pt ? ' e ' : ' and ') : null}
                <i className="w-dot" style={{ background: cssOf(c) }} />
                <Pick
                  value={c}
                  of={[...new Set([...Object.keys(TEAMS), c])].filter((id) => id !== teams[1 - i]).map((id) => ({ id, name: TEAMS[id] ? say(TEAMS[id]) : id }))}
                  label={w.rules.team(i + 1)}
                  onPick={(id) => doc.setRules({ teams: { colors: i ? [teams[0], id] : [id, teams[1]] } })}
                />
              </Fragment>
            ))}
            {pt ? '. O que é de cada um conta para a sua.' : '. What each one has counts for theirs.'}
          </Row>
        ) : null}
        {wins.who === 'nobody' ? null : (
          <Row icon="star">
            {pt ? 'No fim os três primeiros ' : 'At the end the first three '}
            <Pick
              value={podium ? 'yes' : 'no'}
              of={[
                { id: 'yes', name: pt ? 'sobem ao pódio' : 'go up on the podium' },
                { id: 'no', name: pt ? 'só são ditos' : 'are only said' },
              ]}
              label={w.rules.podium}
              onPick={(id) => doc.setRules({ podium: id === 'no' ? false : undefined })}
            />
            .
          </Row>
        )}
        <div className="w-row">
          {lives === null ? (
            <button type="button" className="tool" onClick={() => doc.setRules({ lives: { n: 3 } })}>
              <Icon name="add" size={15} />
              {w.rules.addLives}
            </button>
          ) : null}
          {teams ? null : (
            <button type="button" className="tool" onClick={() => doc.setRules({ teams: { colors: ['coral', 'sea'] } })}>
              <Icon name="add" size={15} />
              {w.rules.addTeams}
            </button>
          )}
        </div>
        <p className="w-small">{w.rules.more}</p>
        <button type="button" className="tool" onClick={() => doc.set({ rules: undefined }, 'rules')}>
          {w.rules.off}
        </button>
      </section>
    </div>
  );
}
