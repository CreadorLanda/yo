---
name: zwo-fix
description: Find out why a mod, game, world, theme or filter for Zwo does not work, was refused by "zwo check" or by the review, is slow, or works for one person and not for two. Use it when somebody pastes an error of zwo, a rule like code.eval, or says that their creation is broken, white, stuck or slow.
---

# Put right a creation for Zwo

One thing at a time, and look after each. Do not rewrite what works.

## Steps

1. **See it broken yourself**, before touching anything:

   ```sh
   npx zwo check --json
   npx zwo test
   ```

   `check` gives `rule`, `path`, `line`, `message` and `fix` for each thing. With the tools of `npx zwo mcp`: `look`, and then `console` with `errors: true`.

   If it needs two people, or a bad network, make it so: `phones` with 2, `happen` with `fall`.

2. **Go to where it is said**, by what you have:

   | You have | Go to |
   |---|---|
   | a rule, like `code.eval` | `fix`, in the answer, and <https://creadorlanda.github.io/yo/creations/checks> |
   | a sentence of the console of a mod | <https://creadorlanda.github.io/yo/creations/mods/limits> |
   | "Does not build" | the file and the line that it says |
   | nothing on the screen | the table below |
   | the words of whoever reviewed it | <https://creadorlanda.github.io/yo/creations/rules> |

3. **Write a test that fails because of it.** If you cannot, you do not know yet what it is. Go back to 1.

4. **Change the smallest thing that makes it pass.**

5. **Run all of it again**, and not only that test:

   ```sh
   npx zwo test
   npx zwo check
   ```

6. **Tell the person** what it was, in one sentence, what you changed, and what you saw afterwards. If something is left, say it.

## What it usually is

| What is seen | Look first at |
|---|---|
| A white game | `await zwo.ready()` missing; a file from another site (the console names it); `manifest.entry` |
| It opens and stays on the cover | `zwo.progress` never got to 1, or an error before the first picture |
| It works for one, and not for two | a variable in place of what is shared; an action with `Math.random()` or `Date.now()` in it |
| Two phones show different things | an action that reads something from outside; counting on every phone |
| It stops when somebody leaves | something that only the host knew. Put it in the room |
| A mod that stops by itself | `Stopped: …` in the console: a loop, or work without rest. `paused` in the canvas |
| "The person does not let this mod send here" | nothing is broken: catch the error, and go on |
| Slow on a phone | `frames` with `slow: 4`. Draw at most at 2 dots a point, make nothing in each frame, stop on `pause` |
| It cannot be read in the dark | a colour written by hand |
| `release_too_low`, "was already in the gallery" | raise `release` in the manifest |
| Refused for its name or its pictures | something that belongs to others. That is for the person to decide: ask |

## What not to do

- Do not take out a test, nor a rule of the manifest, so that it passes.
- Do not add a permission to make an error go away, unless what it is for was asked for.
- Do not hide code to get past the check: `code.hidden` sends it to a person, who refuses it.
- Do not say that it is fixed without having seen it broken and then working.
