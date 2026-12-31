# For the owner

The online war runs by itself. This page is for the moments when you have to step in. Everything you decide stands in one small file, [`game/assets/block.json`](../assets/block.json) in the branch `main`. Open it on GitHub, press the pencil, change it, *Commit changes*. Pages that are opened after that have it within about five minutes, open ones within about an hour, and the war map is counted anew right away.

If you make a mistake in the file, nothing breaks: the pages take the list that came with the last release, the job stops with an error, and the map stays as it is until you have put it right.

## Putting somebody out

1. **Who is it?** In the branch `world`, under *What he said*, there is a line for each of the ten people who have been reported most, if at least three people with standing did it in the last fourteen days: `reported by 4 people with standing: 3f9a…`. The long number is his key.
2. **Write it down** between the brackets behind `keys`: `"keys": ["3f9a…", "b07c…"]`, each in quotation marks, with commas between them. From then on nobody hears him, his battles bring him nothing, and he is in no list.
3. **Take back what he has won**, if it matters: *Actions*, *War map*, *Run workflow*, tick *again*. The whole month is worked out anew without him. That takes a few minutes. It is refused when the public boards have lost more than a tenth of the battles.

Names and what was said are not published. You can see them on your own computer:

```bash
git clone --depth 1 https://github.com/cyberdek49-png/openfilade && cd openfilade/game && npm install
curl -O https://raw.githubusercontent.com/cyberdek49-png/openfilade/world/world.json -O https://raw.githubusercontent.com/cyberdek49-png/openfilade/world/world.day.json
node tools/referee.mjs --relays assets/relays.json --block assets/block.json --in world.json --out mine.json --reports reports.json
```

`reports.json` then has, for everybody who was reported, the key, the name, how many people did it, and their reasons.

You cannot take the game away from anybody or delete what he has written on the public boards; the others just do not see it. And he can begin again with a new key, as a stranger without rank, friends or alliance.

## The other lines in the file

| | What it does | When to touch it |
|---|---|---|
| `seeds` | Keys of people you know. They have standing without having played: from the beginning of the next season, with *again* from the beginning of this one. | When you close the beginning (next line). |
| `founders` | Nobody is known at the beginning. So whoever fights against others on the first three days on which anybody plays gets standing. `false` gives it to nobody. | When a crowd of invented players has overrun these days: `false`, three or more `seeds`, then *again*. |
| `birth` | How much computing a new player has to do before strangers hear him. 20 is a few seconds. Every step doubles it; less than 20 and more than 28 are not taken. | When the halls are flooded with new names: 22, or 24. Whoever is there already keeps everything. It slows down people with a browser, not somebody with a program. Back to 20 when it is quiet. |

## When the job does not run

GitHub switches timed jobs off when nothing has happened in a repository for 60 days. *Actions*, *War map*, *Enable workflow* switches it on again. The war goes on without it: every page works the map out by itself from what people have signed. Only the first look is older then, and catching up takes longer (after ten days about 20 seconds with a few dozen players).
