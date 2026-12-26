# Official bots

ZwoSocial runs a few bots of its own. They are ordinary bots on the public SDK, with their own keys and in privacy mode unless a group grants more, so they get nothing a third-party bot would not. Code and operations: `official-bots/README.md`.

## Tasks and Standup (#334)

- **`/task`** adds, lists, finishes and assigns tasks. Each one gets a card with **Done** and **I'll take it** buttons, and the bot announces it when it comes due.
- **`/standup`** posts a form of three questions in the group at a set time ("every weekday 9:30"). When the window closes it posts a summary with plans, blockers and who did not answer. Answers are deleted once summarised.
- **`/digest`** sends a weekly round-up on Mondays.

It works in privacy mode and needs no integration. Exporting tasks comes with the connectors (#337).

## GitHub (#340)

- **`/repo`** chooses the repository a chat uses. In a group only admins can, and they decide who may change things (everyone, or admins and moderators) and whether AI writes the descriptions.
- **`/issue`** turns what someone says into an issue. **`/pr`** opens a pull request from a branch.
- **`/gh`** lists, shows, closes, reopens, comments on and merges.

What keeps it safe:

- **Each person acts as themselves.** They link their own GitHub account (Settings → Connected apps) and let the bot in. GitHub decides what they can do, and removing the bot there stops it at once. The bot never sees a token.
- **Nothing changes without a yes.** The text of an issue or pull request is shown first, can be edited, and only the person who asked can create it. Closing, reopening, merging and commenting ask privately.
- **Nothing happens twice.** A second tap finds the first. If GitHub's answer is lost, the bot says it may have happened and does not send it again. A merge covers only the commit that was shown.
- **AI is optional and labelled.** It gets the command's text, commit titles and file names, never the code or other messages. Without it, over the daily share, or when it fails, the person's own words are used.
- **Little is kept.** The text of an issue is deleted from the bot once it is on GitHub or cancelled, and after a day in any case.

## Moderation (#333)

- **Welcomes and rules.** It welcomes new members and can keep them muted until they accept the rules.
- **Admin commands.** `/warn`, `/mute`, `/kick` and `/ban`, with warnings escalating from a warning to mutes and then removal.
- **Content filters.** With full read granted it filters links, banned words, floods, repeated messages and slow mode.

It only does what the group's admins grant, and every grant is announced:

- **"Allow it to moderate members"** lets it mute, remove, ban and delete messages. It never acts on admins or moderators, and the server enforces that.
- **"Allow it to read every message"** is needed for the content filters. Without it they never run, and `/mod` says so.

Every action is a notice in the group and an entry in its bot activity, and it can also go to a mod log in another chat. Message contents are never stored.

## Reminders and Scheduler (#332)

- `/remind` reminds you, someone in the chat, or the whole chat, once or on repeat. "When" is written in English or Portuguese, for example "amanhã às 9", "in 10 minutes", "every monday 10:00" or "dias úteis às 8h30", or picked in the app.
- `/schedule` posts a message later, once or on repeat.
- `/reminders` privately lists what is scheduled, with a menu to cancel.
- `/timezone` and `/quiet` set each person's time zone and quiet hours.

Behaviour that matters:

- **Privacy mode.** It sees only its own commands and buttons.
- **Restarts.** Jobs survive restarts.
- **Missed runs.** A missed one-off is still delivered, marked late. A missed recurring run is skipped, never backfilled.
- **Quiet hours.** A reminder for a person waits until their quiet hours end. A message to the whole chat does not wait.
- **Time zones.** Times follow each person's time zone, and daylight-saving changes keep the local hour.
