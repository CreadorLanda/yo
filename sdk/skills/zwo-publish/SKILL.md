---
name: zwo-publish
description: Get a mod, game, world, theme or filter for Zwo ready to be published - name, sentence, icon, cover, pictures, permissions, age, version, news - and hand the person the command that sends it to testers or to the gallery. Use it when somebody wants to publish, release, submit, update or share a Zwo creation, or go back to an older version.
---

# Publish a creation for Zwo

You prepare, and the person sends. `npx zwo submit` puts their name on it.

## Steps

1. **See where it is:**

   ```sh
   npx zwo test
   npx zwo check
   npx zwo status
   ```

   `status` says `not connected` (exit code 3) if the person has not done `npx zwo login`. That one is theirs: it takes their phone.

2. **Look at what people will read**, in `public/zwo-game.json` or `public/zwo-mod.json`:

   | | |
   |---|---|
   | `name` | up to 40 letters. No brand of somebody else, and nothing that sounds official |
   | `about` | one sentence with a verb, `pt` and `en`, up to 80 letters. "Fly from kite to kite", and not "An amazing game of kites" |
   | `description` | what it does, what it asks for and why. With `network`: what is sent, and to whom |
   | `news` | what changed, for people, and not a list of commits |
   | `category`, `tags` | where they will look for it |
   | `age_rating` | `4+`, `9+`, `13+`, `16+`. In doubt, the higher |
   | `id` | does not change after the first time. Ask the person before you choose it |

3. **Look at the pictures.** Open them.
   - `icon`: square, 256 to 1024, PNG or WebP. One thing, no words, readable when it is as big as a nail.
   - `cover` of a game: 9 by 19.5, at least 540 wide.
   - `screens`: up to 6, from the real thing. With the tools of `npx zwo mcp`, `look` gives them.

   If one of these is still the one of the template, say so: a template's icon looks like nobody's.

4. **Take out what it does not use**: permissions, hosts, files. Search the code for each permission.

5. **Raise `release`** if it was sent before: 1.0.1 for something put right, 1.1.0 for something new, 2.0.0 for another thing.

6. **Check again**, and go through every line of it:

   ```sh
   npx zwo check
   ```

   - *has to change*: do it.
   - *a reviewer will look at it*: put it right, or write the reason, to go in the note.
   - *would be better*: do it if it is quick.

7. **Hand it over.** Tell the person, in this order: what people will read, what it asks for, what a reviewer will look at, and the command:

   ```sh
   npx zwo beta --notes "One question for the testers"
   npx zwo submit --notes "What a reviewer has to know"
   ```

   Suggest `beta` first if nobody but them has tried it. Do not type either of them unless they tell you to, and never `submit` for them.

## Afterwards

| They want | |
|---|---|
| to know how it goes | `npx zwo status --watch` |
| to invite people | `npx zwo testers link --uses 20 --days 7` |
| to see what broke | `npx zwo errors` |
| to go back, because the new one is broken | `npx zwo publish 1.2.0`, which is at once. They type it |
| to take it out of the queue | `npx zwo withdraw` |

## It is ready when

- `npx zwo check` has nothing that has to change;
- the sentence, the news and the description are true, and in both languages;
- the pictures are of this version;
- the person knows what it asks for, and why.

## Common mistakes

| | |
|---|---|
| "Error: … was already in the gallery" | `release` was not raised |
| `about` in one language | both are needed |
| Sending the folder of the project of an engine | the one that it exports |
| Asking for what the next version will use | ask for it then |
