# The online world

What it is: everybody who opens the game's web page is in one world. A hall with names and chat, open battles with up to 40 people, alliances, and one front map on which every finished battle moves the front line. Thousands can be online at the same time, in hundreds of battles; one battle holds 40.

What it costs: nothing, for nobody. There is no server of ours. People find each other through public relays (Nostr), battles run between the players' own computers (WebRTC), and what everybody has to know (front, ranks, alliances) is worked out by every page on its own from signed messages, with the same result everywhere.

What it is not: a place where cheating is impossible. Every computer calculates the whole battle, so a changed game can look through the fog of war. Everything else on this page is built so that a changed game gains nothing, one person cannot flood the hall, and nobody can farm a rank alone.

## 1. Who does what

| Part | Folder | Job |
|---|---|---|
| Lines | `src/net/` | relays, direct lines, halls, lobbies, battle in step, spare host, joining late |
| World | `src/world/` | keys, names, profiles, alliances, results, ranks, the front, the referee. Pure functions, no connection, no DOM |
| Pages | `src/ui/`, `site/` | hall, lobby with 40 seats, profile, alliance, front map, map library, the web page |
| Battle | `src/sim/`, `src/ai/`, `src/ui/modes-def.js` | speed with 3000 men, maps up to 2880 m, layouts, army size, generals who take over |

The seam between Lines and World: `world.make(what, data) -> event`, `world.take(event) -> { ok, why } `. Lines carries events, World makes them and judges them. Lines never looks into `content` of a world event, World never opens a connection.

## 2. Messages

All messages are signed Nostr events (NIP-01) with the tag `["t","openfilade"]`. Numbers nobody else uses (checked against the registry of kinds, 31 December 2026). Not 78 and not 30078: relays show those only to their author.

| Kind | Name | Stored | Content | Life |
|---|---|---|---|---|
| 26320 | here | no | `{ T, name, tag, doing }` doing: hall, lobby, battle, front | - |
| 26321 | line | no | `{ x }` a line of chat in a hall | - |
| 26322 | word | no | encrypted for one person (`p` tag): signalling, knocking, invitations | - |
| 26323 | frame | no | encrypted: orders of a battle, only where no direct line is possible | - |
| 26324 | stamp | never sent to a relay | card, minutes and end of a battle, signed, over the direct lines | - |
| 26325 | find | no | quick match: somebody looks for a battle; read only by those who look too | - |
| 36320 | lobby | yes, `d` = word of the game (not its code) | what the list shows, section 4 | 4 min |
| 36321 | profile | yes, `d` = `me` | section 5 | 400 days |
| 36322 | alliance | yes, `d` = id | section 6 | 400 days |
| 36323 | map | yes, `d` = id | section 8 | 400 days |
| 4720 | result | yes | section 7 | season + 40 days |
| 4721 | report | yes | `{ who, why, line }` for the referee | 30 days |
| 4722 | letter | yes | encrypted for one person: application, answer, invitation | 14 days |
| 4723 | motion | yes | an officer's decision for his alliance | 60 days |

Tags for filters: `i` = page (four letters, so that two tabs of one person are two addresses), `r` = region (`eu na-e na-w sa as oc`), `h` = hall (`eu-1`), `s` = season (`2027-01`), `v` = version of the rules (1), `b` = birth of the writer (`["b", born]`, section 5) in everything that strangers may read. `expiration` (NIP-40) in everything that is stored.
Sizes: 2 KB for 263xx except words (6 KB, the offer of a direct line is long) and frames (16 KB), 6 KB lobby, 8 KB profile, 12 KB alliance, 60 KB map, 12 KB result. Larger ones are dropped unread.
Time: `created_at` more than 10 minutes in the future or (263xx) 2 minutes in the past: dropped.

## 3. Being many

Nothing may cost n messages when n people are there.
- **Region** from the time zone, changeable. A page asks for its own region; others only when the player opens them.
- **Here** goes out every T seconds and says T. T starts at 20 and is chosen so that a hall sees about 3 `here` a second at most: T = max(20, people / 3). People online = sum of T of all `here` in a window, divided by the window.
- **Halls** hold about 200. The page joins the fullest hall below 160, else opens the next one. Friends and the alliance are followed by key (filter `authors`), wherever they are.
- **Lobbies** are written again only when something changed, or after 90 s. Nobody asks again and again: one stored query at the start, then the open subscription.
- **Relays**: 5 to 6 at once out of about 12. The list is a file on the web page (`relays.json`), so a dead one is replaced without a new version; the list inside the game is the fallback. Anybody can enter one of his own.
- A relay that says `rate-limited` is left alone for the time it names, else 5, 10, 20 .. 300 s.

## 4. Lobby

`{ code, name, by, mode, layout, map: { type, theme, time, size, seed } | { own: id, hash, name }, seats: [taken, all], bots, phase: open | running | full, front: sector | -1, lock: '' | pass | known | alliance, ver, since }`
- Up to 40 seats on up to 4 sides. A battle may begin with two people; computer generals play the other seats.
- **Joining a running battle**: a person takes over the army of a computer general. The state comes as a snapshot over the direct line, then he catches up. **Leaving**: a general takes the army.
- **Spare host**: two deputies are named at the start. The host is silent for 5 s: the first deputy goes on from the highest frame any survivor has.
- `known`: only people with 3 finished battles or more.
- **Private lobbies** hang on the relays sealed: AES-GCM with a key stretched from the code, under a print of the stretched code. No region, name, map or code can be read there. One gets in by link or by typing the code, also when another page has gone on with the game.

## 5. Profile

- The player is a key pair (secp256k1, made in the browser, kept there). No account, no mail, no password. **Save profile** writes a file, **Load profile** reads it on another computer. Whoever loses the key loses the profile: say so once, when he has something to lose (after the 3rd battle).
- **Name** 3 to 16 characters, letters of every script, digits, space, `_ - .`; no invisible characters, no change of direction, at most two scripts. Names are not unique: behind every name stands a mark of four characters from the key (`Falk#K7QF`), small in lists, always shown where two look alike.
- **Emblem** is put together from parts of the game (form, sign, two colours). Nobody can upload a picture.
- `{ name, emblem, motto (60), army, alliance, since, sum: { battles, won, hours, lost, kills } }`. The sums a page can check against results it knows; what it cannot check is grey ("own words").
- **Birth**: a key becomes a player with one proof of work over the key itself (22 bits, some seconds in a worker, once). `born` = time and nonce, in the profile and in every `here`.
- **Trust** 0 stranger (younger than a day and no finished battle), 1 known (3 finished battles with others), 2 tried (20 battles, 14 days). It decides limits, order and whether a line is shown while a hall is under fire. Never a right over other people.

## 6. Alliance

- Founded by a player: id = first 8 characters of the hash of founder key and time; name, tag of 2 to 5 letters, emblem, motto, army. `{ name, tag, emblem, motto, army, officers: [keys, 6], members: [keys, 100], door: open | ask | shut, v }`.
- A person is a member when the alliance lists him **and** his own profile names it. An application is a `letter`; officers answer with a `motion` that counts at once, the founder's page writes it into the list when he is back.
- The alliance has a hall of its own. Its key is handed on by any member who is online to any other member on the list.
- In a lobby people of one alliance are put on one side as long as there is room.
- The founder is away for 30 days: the first officer may continue it.

## 7. Results, ranks, the front

**Card.** When the battle begins everybody who plays signs the same card: battle number, version, map, layout, seats with keys, sector or -1. Every 60 s everybody signs `tick, state hash, tickets`. At the end everybody signs the result. The host, or anyone who was there, puts it all into one `result`.
**It counts** when: the card is signed by all people in it; the end is signed by more than half of the people who were there at the end and by at least one of every side that had people; it lasted 8 minutes; everybody gave at least 20 orders; no page raised an alarm about invented or missing orders.
**Running away**: whoever leaves without signing loses when his own last signature (60 s) is older than the end and the others sign that he left. Two contrary claims: nothing counts for anybody.
**Rank points** (per season, only upwards) for what was done. **Rating** (skill, up and down): team rating as in chess, K 24, average of a side against the average of the others, a general counts as 900 + 4 per percent of strength. Only battles with people on at least two sides change the rating.
**Against farming**: the same two people against each other: the 1st battle within 24 h counts in full, the 2nd half, the 3rd a quarter, then nothing. People of one alliance on both sides: nothing counts. Strangers (trust 0) count half. At most 12 battles a day. Battles against generals only: a tenth of the points, 5 a day, never rating.

**The front.** A season is a calendar month (`2027-01`). Its map comes from the season's name: about 75 sectors with names, each with a battlefield of its own (type, theme, size, seed), so that "Falkried" is always the same ground. Three armies hold a third each at the start. A player fights for one army per season (the first counted battle decides).
- A sector has a grip of 0 to 100. A won attack on a neighbouring sector takes `6 + 2.2 x people` off it (at most 60), a won defence gives half of that back. At 0 it changes hands with grip 35. Each quiet day gives 6.
- Battles against generals only: a third of that, at least 1.
- Every day at 00:00 UTC the front moves a little by itself (from season, day and state, the same everywhere) and three sectors are named hot: they count double. So the world lives when few people are there.
- The season is over at the end of the month: the army with most sectors wins, names of the best players and alliances stay in the hall of fame.
Everything is one function: `fold(state, results in order of time) -> state`. Same results, same world, on every machine.

**The referee** (`tools/referee.mjs`): reads all results of the season, judges them with the same code and writes `world.json` for the web page: front, ranks, alliances, news, hall of fame, the block list applied. A page starts from there and only adds what is newer. It can run anywhere; whoever doubts it runs it himself and gets the same file.

## 8. Maps

The map editor's maps are lists of changes to a generated ground, never pictures. A host can choose one of his own; it travels to the others over the direct line, checked like everything from outside. **Maps of the community**: published by their maker (`map`), found by name, size and sides, counted by the results in which they were played.

## 9. Under attack

Order of checks, cheapest first (`src/world/gate.js`): shape, kind, size, already seen, block list, time, tags, bucket of the writer, proof of work (zeros of the number), birth, fingerprint, fire and bucket of all strangers together, signature. What is thrown away costs 0.1 to 0.4 microseconds, 6 where the fingerprint has to be worked out, the signature 1600.
- *Already seen comes before the buckets*: five of six messages are the same one from another relay, they must not cost their writer anything.
- *A bucket is only emptied, and a message only remembered, after its signature was right.* Otherwise anybody could use up the allowance of somebody else with broken messages under his name, or hide his real message.
- *Only messages with real work in them count as fire.* Rubbish that costs nothing cannot close a hall for newcomers. Three broken signatures from one relay within ten minutes: that relay is left, honest ones check them.
- A stranger without the tag `b` is dropped before the signature.
Nothing from outside is ever shown as HTML, nothing in a line is a link.

| Limit | Stranger | Known | Tried |
|---|---|---|---|
| Lines of chat | 1 in 10 s, 100 characters | 1 in 3 s, 200 | 1 in 2 s, 200 |
| Proof of work on a line | 18 bits | 14 | 10 |
| Lobbies open | 1 | 2 | 3 |
| Knocking at a lobby | 1 in 5 s | 2 in 5 s | 2 in 5 s |

- **Fire on a hall**: more than 40 events a second or the signatures take more than 5 ms of 16: strangers are dropped first, then unknown lobbies. Own lobby, alliance and friends always get through. The page says "This hall is under fire, only known people are shown".
- **Fire on a relay**: others carry on, section 3.
- **Fire on a host**: a stranger sees no internet address before the host lets him in; too many knocks: `known` is switched on for ten minutes. A row of 3 unanswered direct lines from one key: that key waits.
- **In the battle**: at most 30 orders and 8 KB a second for each seat, checked by the host and again by every page. An order for somebody else's unit does nothing (the simulation checks it). A state that differs from the majority: one snapshot, the second time a general takes the seat.
- **People**: mute (this evening), block (for ever, by key), report. A filter for foul words is on, it can be switched off (the words are kept as fingerprints, `tools/foulwords.mjs` makes them from a list and says how to add a language). `block.json` on the web page is kept by the owner of the repository: keys in it are ignored by every page.

## 10. What is said to the player

- Before the first time online, once, in one card: people you fight directly can see your internet address, as in every game without a server; the public relays see it too; what you write in a hall can be read by everybody.
- Nothing is contacted before somebody opens the online world. Single player opens no connection.
- Numbers are never made up. Nobody there: "You are the first today. The generals are already here", and a battle against them with open seats.
