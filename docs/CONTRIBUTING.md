# Take part

You need nobody's permission to change this game, and you do not have to be a programmer to help.

## Without a line of code

- **Tell us how it runs.** The game was built on a machine without a graphics card. Card, screen size, quality setting and frames a second, at the start and in a big fight: that is worth more to us than praise. [Write it here.](https://github.com/cyberdek49-png/openfilade/issues/new)
- **Tell us what broke.** What did you do, what happened, which browser. If you can, save the battle and attach the exported file: a saved battle runs exactly the same on our side.
- **Tell us what is too strong.** Balance is made of numbers in two files, and nobody has played as many battles as all of you together will.
- **Translate it.** One text file, see [MODDING.md](MODDING.md#6-a-language).

## Good first jobs

| Job | Where, in the folder `game` |
|---|---|
| Our generals can lose to a plain rush in a quarter of an hour ([try it](MODDING.md#2-a-general-of-your-own-ten-minutes)). Teach them to hold. | `src/ai/base.js`, `src/ai/war.js` |
| Lessons for research, medics, artillery and air strikes are missing. | `src/ui/lesson.js`, `src/sim/modes/tutorial.js` |
| Inside the goggles of a drone you hear nothing special: motor, static, the release of the load. | `src/audio/` |
| Propellers are drawn as sharp blades in every picture. | `src/render/vehicles.js` |
| The gunner on the pick-up truck holds his hands 20 cm beside the grips. | `src/render/people.js` |
| A man wounded on top of a watchtower is suddenly at the foot of its ladder. | `src/sim/build.js` |
| Menu texts are cut off at 1024 x 600, most of them German. | `src/ui/`, `node tools/test/menu.test.mjs` |

## How a change gets in

1. Fork, branch, change. [MODDING.md](MODDING.md) gets you going, [design/architecture.md](design/architecture.md) explains how it fits together.
2. Run the tests that belong to what you touched: `node tools/test/run.mjs orders vehicles`. If you repaired a fault, add a check that fails without your repair. When you send your change in, GitHub runs all tests on six computers by itself. How `main` stands: [branch `tests`](https://github.com/cyberdek49-png/openfilade/tree/tests).
3. If it can be seen, add a picture, before and after.
4. Open a pull request and say what a player notices.

If the repository is yours, or you run a version of your own: how to put somebody out of the online war, and what to do when the war map stands still, is in [OWNER.md](OWNER.md).

What will not get in: anything taken from another game (pictures, sounds, texts, logos, code), and recordings or textures without a clear free licence. CC0, public domain, CC BY and CC BY-SA are fine; list author, source and licence in the `CREDITS.md` of that folder.

What you contribute is under GPL-3.0-or-later like the rest.
