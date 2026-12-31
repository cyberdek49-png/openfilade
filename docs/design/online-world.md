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
| 36320 | lobby | yes, `d` = word of the game (not its code) | what the list shows, section 4 | 4 min, running 20 min |
| 36321 | profile | yes, `d` = `me` | section 5 | 400 days |
| 36322 | alliance | yes, `d` = its number, 11 letters | section 6 | 400 days |
| 36323 | map | yes, `d` = number of the ground | section 8 | 400 days |
| 36324 | talk | yes, `d` = number of the alliance | what one member has said lately in the hall of his alliance, sealed for the others, section 6 | 14 days |
| 4720 | result | yes | section 7 | season + 40 days |
| 4721 | report | yes | `{ who, why, line }` for the referee | 30 days |
| 4722 | letter | yes | encrypted for one person: application, answer, invitation | 14 days |
| 4723 | motion | yes | an officer's decision for his alliance | 60 days |

Tags for filters: `i` = page (four letters, so that two tabs of one person are two addresses), `r` = region (`eu na-e na-w sa as oc`), `h` = hall (`eu-1`), `s` = season (`2027-01`), `g` = alliance (in motions), `v` = version of the rules (1), `b` = birth of the writer (`["b", born]`, section 5) in everything that strangers may read. `expiration` (NIP-40) in everything that is stored.
Sizes: 2 KB for 263xx except words (6 KB, the offer of a direct line is long) and frames (16 KB), 6 KB lobby, 8 KB profile, 12 KB alliance, 10 KB talk, 60 KB map, 16 KB result (2 people make 1.2 KB, each further one 0.2; 40 with the longest names 11.5). Larger ones are dropped unread.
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

`{ code, name, by, mode, layout, map: { type, theme, time, size, seed } | { own: number of the ground, name }, seats: [taken, all], bots, phase: open | running | full, front: sector | -1, lock: '' | pass | known | alliance, ver, since }`
- Up to 40 seats on up to 4 sides. A battle may begin with two people; computer generals play the other seats.
- **Joining a running battle**: whoever looks on can take over the army of a computer general. The state comes as a snapshot over the direct line, then he catches up, and when he is level the host puts `{ p: seat, c: 'seat', k: 'new', name, who: his row on the card }` into the order stream. From that tick on he leads it, on every page alike. Whoever has led on one side of a battle never gets a seat on another side of it. **Leaving**: a general takes the army. Whoever comes back and finds somebody else in his seat gets another army of his own side. What such a battle is worth to him: section 7.
- **Spare host**: two deputies are named at the start. The host is silent for 5 s: the first deputy goes on from the highest frame any survivor has.
- `known`: only people with 3 finished battles or more.
- **Private lobbies** hang on the relays sealed: AES-GCM with a key stretched from the code, under a print of the stretched code. No region, name, map or code can be read there. One gets in by link or by typing the code, also when another page has gone on with the game.

## 5. Profile

- The player is a key pair (secp256k1, made in the browser, kept there). No account, no mail, no password. **Save profile** writes a file (locked with a password if he wants), **Load profile** reads it on another computer. Whoever loses the key loses the profile: say so once, when he has something to lose (after the 3rd battle).
- **Name** 3 to 16 characters, letters of every script, digits, space, `_ - .`; no invisible characters, no change of direction, at most two scripts and only one within a word. Names are not unique: behind every name stands a mark of four characters from the key (`Falk#K7QF`), small in lists. Where two names look alike (a Cyrillic letter for a Latin one, 1 for l, 0 for o) both marks are shown and grow until they differ.
- **Emblem** is put together from parts of the game (form, sign, two colours). Nobody can upload a picture.
- `{ name, emblem, motto (60), army, alliance, since, sum: { battles, won, hours, lost, kills } }`. The sums are his own words and shown in grey; what counts comes from results.
- **Birth**: a key becomes a player with one proof of work over the key itself (20 bits, a million tries: under a second on a good computer, some seconds on a slow one, once). `born` = time and nonce, in the tag `b`. How long it takes is luck, one in twenty needs three times as long as usual: so half of the processors search side by side, four at most, and it begins as soon as somebody opens MULTIPLAYER. Until it is done nobody hears him. He can open a lobby meanwhile; it appears in the list by itself afterwards. The owner can ask for more later on (`birth` in `assets/block.json`, section 9). That holds for what a stranger says at this moment (26320, 26321, 26322, 26325, 36320). Battles, alliances, maps, profiles and letters are good with 20 bits for ever, whoever stands in the file of the referee is heard with the pass he has, and the page of everybody else makes a stronger one for the same key by itself, not while he fights, and goes on with the old one until it is done: nobody loses his name, his rank or a battle. The time in `born` is only what the person says himself: no rule may be built on it.
- **Standing** (0 to 400) says how much somebody counts. Keys cost nothing, so nobody counts because he has one. No battle makes any standing: two people who have met in a battle come a little closer to each other at midnight, and what one gets the other has given. Whoever plays with people who have some has a full share after about a week of evenings. Ten thousand keys that only play among themselves have none and get none. The first shares go to those who play with others on the first three days on which anybody does; if all who have some stay away for about a week, those who do play then get a tenth of it.
- **Trust** 0 stranger, 1 known (3 finished battles with others, and some standing), 2 tried (20 battles, 14 days, standing). It decides limits, order and whether a line is shown while a hall is under fire. Never a right over other people.

## 6. Alliance

- Founded by a player. Its number is a print of his key and of the second it was founded, 11 letters: nobody else can bring one with the same number into the world. Name, tag of 2 to 5 letters, emblem, motto, army, door (`open`, `ask`, `shut`), up to 100 members, up to 6 officers.
- **The list** (`alliance`) is written by its head alone. What officers decide between two of his visits are **motions**, small messages that count at once; his page writes them into the list when he is back. Only people with trust 1 can send them. Every page puts both together and comes to the same members.
- A person is a member when the list has him **and** his own profile names it: nobody is entered against his will. An application is a `letter`. Where the door is open, whoever has standing walks in by himself, except somebody who has been thrown out: for 62 days only the head or an officer can take him in again. Taken in after an application, the page writes it into the profile by itself, but only for the last application, within 14 days, when he is in no other one by now, when the alliance still has the name and the tag it had when he asked, and never while he sits in a lobby or a battle. In all other cases he is asked. Whoever has not asked at all can only be invited.
- **An officer cannot take it over.** He takes in 20 a day at most, throws out 5 a day at most, never another officer or the head, and cannot change the name. One new list of the founder puts everything right.
- The head has written nothing for 30 days: the first officer leads, after 37 days the second, and so on. When the founder comes back and writes, he leads again at once. The page of the head writes the list again every five days by itself, and at once when there are motions in it (`W.due`, asked once a minute): somebody who plays every evening does not lose the lead because he changes nothing.
- In a lobby people of one alliance are put on one side as long as there is room.
- **Its own hall** (`src/world/talk.js`, one switch: `TALK`). There is no secret of the alliance that could be handed on, stolen or changed. Whoever says something seals it himself for everybody who is on the list at that moment, 44 letters for each reader. So nobody has to wait for the head, nobody can give a newcomer a false key, and whoever is thrown out can read nothing from the next line on.
  - One message for each member, replaced by his next one: his last 24 lines of a fortnight, 2800 bytes of them at most. 1.8 KB for two people, 2.2 for ten, 5 for a hundred, never more than 6.7. A page keeps forty lines of everybody, so nobody can push out what the others have said.
  - The boards are asked by author. A stranger can write under the number of the alliance what he likes, an honest board never hands it out, and the gate throws it away in 4 microseconds.
  - Somebody has come in, or gone: those who have said something seal it once more, not all in the same second (3 to 23 s, longer in large alliances). A newcomer reads the old lines of everybody who is online or comes online in the fortnight.
  - What is honest to say: only members can read it. Whoever was in it keeps what was said while he was in, and can pass it on. A line written in the seconds before a page has heard that somebody was thrown out can still be read by him. The boards see who writes, when, in which alliance and for how many people, not what.

## 7. Results, ranks, the front

**Card.** One minute after the beginning every page makes the card for itself, and all of them make the same one: word of the battle, version, map, layout, seats with keys, armies, sector. Every 60 s everybody signs `minute, state hash, score`, at the end the end. Every signature names the card, so the last one of each person is enough. One page puts everything into one `result`; the next on the card does it when nobody else has (`src/world/witness.js`). At most three messages of one person about one battle count.

**Nobody can make it worthless for the others.** On the card stand those who are there after one minute. Whoever never got in, left at once, has no card or a broken one, shows the key of somebody else or never signs anything is a general of 100 percent to the others. Whoever stops signing for more than four minutes but plays on is written down as gone from his last signature on. What does not fit (a signature with a false time, another score, one that comes after the end) is left out before it gets into the common message.

**It counts** when it lasted between 3 minutes and 6 hours, when whoever tells it was there and has signed, and when it is told within two hours. Fewer than 20 orders: that person gets nothing.

**Over in less than 8 minutes** it counts in proportion (4 minutes: half of the points, the rating and the movement) and makes nobody known. If short ones counted for nothing, whoever holds a sector would give up in minute 7:55 whenever it goes badly, and nobody could take it from him.

It is **settled at once** when
- more people have signed this winner than anything else,
- on every side that has lost more people have signed it than keep silent, and at least as many as have signed something else,
- and one of the winners has signed it. (Against generals only: more than half of all.)

So there is never more than one winner that is settled, one false friend among the winners cannot give their victory away, and one liar among the losers cannot take it from them. Without that it counts a quarter of an hour later, if nobody has said anything else. What is told later than that can still settle something, but it cannot start a quarrel.

**Several messages about one battle.**
- *They name the same winner*: no quarrel, one is made of them. The facts come from the version that most of the winners have signed; the losers could outvote them at no cost. Everybody who has signed one of them has signed.
- *About himself everybody has a say*, otherwise the winners could write into the book of everybody they beat that he ran away. Orders count when one of the versions shows them. Said to have left early, he was there all the same: one of the beaten when he has signed his defeat and his own side does not contradict him, or when most of his own side say so; one of the winners when he says so and more of the others do than do not. Everybody has one voice.
- *Nobody lies against himself.* Whoever has signed two winners, or an end before his own last minute, has lied: what he has signed against his own side stands, the rest is worth nothing.
- *What somebody has signed himself stands against every word about him*: nobody has left before his last minute, or before the last signatures of others that he can show.
- *Two contrary ends, and none of them settled*: the latest minute decides in which more than half of a side have signed that another side was ahead. Clearly (65 percent)? Then that one has won, for half. Else nothing counts for anybody. The quarrel stands in the book of both, and whoever quarrels all the time is not believed against somebody with a clean book.

**Whoever comes in while a battle is running** (`src/sim/roll.js`, `src/world/witness.js`). The roll is part of the world and keeps an account for each person, not for each seat: orders, kills and losses only while he led. He stands on no card. His first signature says in which second he came, and at the end everybody who signs names him with it.
- He is named when he was there for three minutes and has signed. He is in the result when most of those who have signed name him, one of the other side among them. When they do not agree on when he came, the middle of what they say counts, of two the later one, and never an earlier time than somebody of another side gives. He settles nothing and protests against nothing.
- He gets points when he was there for half of the battle or for eight minutes, times his share of it: as in a draw when it was less than three quarters, else for a victory or a defeat like everybody else. Below three quarters it is no battle, no victory and no defeat in his book. Rating is at stake only between people who were there from the beginning: neither he nor anybody else wins or loses any through him.
- Less than two and a half minutes together with somebody: they have not met. Standing, "the same two people", and the army he brings all go by the time he was there.
- Whoever has fought on one side is worth nothing on another one of the same battle: the pages of the others write down a general there. Whoever leaves his own army for it has run away.
- Two minutes before the end he can look on and lead, and it counts nowhere. His page says so.

**The loser stays silent**: the winner gets everything when the loser was behind in the last minute he has signed himself, half when he was ahead. **Running away**, and falling silent early, costs the rating of a whole defeat, however short the battle was, stands in his book, and counts on the front like a man who has been beaten to the end. Giving up alone while other people of his side fight on is running away. Giving up together (the vote, or one after the other within a minute and a half) is a defeat like any other, also for whoever was against it.

**Three and four sides.** One of them can be beaten while the others fight on: no tickets left, neither base nor men, or it has given up together. For its people the battle is over at that moment.
- They have lost a battle as long as that: points for those minutes (below eight in part), the rating of a defeat, one battle and no victory in the book. Whether they look on or go home is all the same, and the next battle they go into counts. "Ran away" is only somebody who went before his side was beaten. Until 31 December they had to look on until the end: ten people beaten in minute 12 of a battle of four armies would have got nothing, and "ran away" in the book.
- The end says when it was (`o`, one number for each side, only when there is one). It is refused when it says so of the winner, or when fewer than two sides have fought to the end. Whoever is beaten gives no orders any more, also not by leaving, so the world of every page writes down the same second (`fell` in `src/sim/rules.js`).
- Have they gone home, their signature is missing. Then another side that has lost speaks for them, and who says nothing has nothing against it: it is settled at once, unless more people of the beaten side say something else than say nothing. Are only the winners left, it counts a quarter of an hour later.
- Has a side gone away without having been beaten, each one is looked at for itself: was it ahead of all the others when it was last heard of? Then the victory is worth half.
- Do the others part in a draw, it is a defeat all the same for a side that was beaten before, and for whoever has run away.

**Who can give up for a side** (`fate` in `src/sim/rules.js`, one answer for the button, the hub and the world):
- As long as somebody else of his side is there, whoever gives up goes alone, and the battle goes on.
- The last person who is there ends it for his side, however many generals stand beside him. Somebody whose line has been broken for more than twelve seconds is not there.
- In a battle for a sector nobody can end it before minute three, when nothing counts yet. Then a general takes over his army, the seat is free for somebody else, and "ran away" stands in his book, as if he had left. Otherwise one person could step into every attack, give up at 2:50, and no attack would ever count. The host can lock him out, of this battle and of the next one. The button says all of it before he presses it.

**Rank points** (per season, only upwards, 16 ranks): 20 and one for each minute up to 45, times 1.5 for a victory, 0.8 for a defeat, up to 1.5 times more in large battles. **Rating** (skill, up and down, 1000 at the beginning): K 24, twice that in the first ten battles, average of a side against the average of the others, a general counts as 900 + 4 per percent of strength.

**Against farming**
- The same two people within a day (UTC): 1, a half, a quarter, nothing; in larger battles the average of all pairs. Two of one alliance on different sides: that pair counts nothing.
- What was won from strangers counts half, lifts nobody above 1000 points (the fifth rank) and no rating above 1200.
- 12 battles a day, one at a time. Against generals only: a tenth of the points, 5 a day, never rating.

**The front.** A season is a calendar month (`2027-01`). Its map comes from the season's name: 75 sectors with names, borders and roads, each with a battlefield of its own (type, theme, size, seed), so that "Falkried" is always the same ground. From January 2027 on every battlefield is one of 438 that have been measured and found fair (`src/sim/mapgen_picks.js`): the way to the nearest flags differs by 10 percent at most between the two sides, the way to all of them by 7, and no ground comes twice in a season. Every army has one sector of 1440 m, one of 2304 and one of 2880, for 20, 30 and 40 people. Two numbers in `world.test.mjs` (part picks) hold the country of January as it is. Three armies hold 25 each at the start. A player fights for one army per season.
- A sector has a grip of 0 to 100. A won attack takes `16 + 2 x people` off it (at most 60), a won defence gives as much back, in one of the three hot sectors it is twice as much. At 0 it changes hands with grip 35 and is safe until midnight.
- **All battles of a day together move about 400**, whether 20 or 20,000 people play: the more battles, the less each one moves. Where few play every battle counts twice as much. In the morning nobody knows how many there will be, so it goes by the day before: ten times as many battles as yesterday move about 1300, and the very first day is the liveliest of all. Even then nobody wins the season on one day (section 11), and two people alone still see it move.
- Strangers share 5 percent of the movement as soon as there are people with standing, and an eighth of that at most in one direction (this army against that one). Honest newcomers of all armies push in all directions, invented ones only in one. A hot sector does not count double for them, except on the very first day, when nobody has standing yet.
- Everybody's first three battles of a day count in full, two more half, three more a quarter. Whoever was expected to win moves less, whoever was not moves more (0.2 to 1.8 times). Against generals only it is a third of what it would be if as many people had stood on the other side (two together 8, five 12, eleven and more 20), and 3 for somebody alone. **So coming to defend always helps**: in an evening of battles for one sector its people lose 20 to 45 percent of the grip less than if nobody had come when they win half of them, and still 7 to 38 less when they win only four of ten. (While a won defence gave back half, staying away was better from four people on.)
- The last sectors of an army and its headquarters are hard to take. A smaller army gets help (up to 1.6 times).
- At 00:00 UTC quiet sectors regain 6, the generals move about one sector on their own, three sectors are named hot. All dice come from season, day and sector, never from the results: nobody can turn them by sending one more message. The day is closed two hours later; until then late results are taken.
- **A battle counts for the season and the day in which it ends.** One that has begun in the season before brings points and rating, but moves nothing: its sector is no longer there. What begins before the first season of all (1 January 2027, 00:00 UTC) is practice and counts for nobody, not even when it ends after midnight; every page says so before anybody goes in.
- A battle for a sector moves this one, and only when it is fought on its ground. The lobby decides the size of it: up to four people a side fight on the ground as the season has made it, five to ten a side need 1440 m, eleven to twenty 2304 m (`groundFor` in land.js; the hub opens it like that and the witness accepts nothing else). Does it no longer lie between the two armies when the battle ends, or was no sector named, then the weakest place between them moves.
- The season is over at the end of the month: the army with most sectors wins, names of the best players and alliances stay in the hall of fame. Standing goes on, points begin anew, the rating comes a quarter closer to 1000.
Everything is one function: `fold(state, results, now) -> state`. Same results in any order, same world, on every machine.

**The referee** (`tools/referee.mjs`) reads all results, judges them with the same code and writes `world.json`: front, ranks, alliances, news, hall of fame, the block list applied. It decides nothing. On the code host it runs as a job four times a day (`.github/workflows/war-map.yml`) and keeps two files in the branch `world`: `world.json` for the pages (never above 300 KB, whoever comes) and `world.day.json`, from which it goes on exactly. A page starts from the first one and only adds what is newer. A board that is flooded or too slow it asks once more, only for what people with standing have written. Only a board that holds at least half of the battles that turned out to be true can prove that nothing is missing: one that does not take battles, or has lost them, answers first of all. If no such board can be read the old file stays, with its old time, for up to three days. `--again` works the season out anew, for example after somebody was put on the block list; for days that are closed only battles count that it has seen at the time, so nobody can write himself into them afterwards. Whoever doubts it runs it himself and compares.

### When the referee does not come

The job can be late (41 minutes in the first night), fail, or be switched off: the code host does that with timed jobs in a public repository in which nothing has happened for 60 days, and one click under Actions switches them on again. Nothing depends on it: the file only spares every page the work.
- **A page makes up for it by itself** (`gap` and `fill` in world.js). It goes from the time of the file towards now, window by window, and asks two boards for every result in it, each to the end, further ones as long as one brings something the others did not have. A day is closed for good only when nothing before its end is missing. With more than 160 people online each page asks one board only.
- **It says how far it knows everything**: `front().known = { upto, busy, old }`. busy: what is missing is just being fetched. old: more than a night is missing and nobody brings it. Then the page writes "The map is complete until ...", and never more than it knows.
- **What it costs**, measured with the real code of a page, five boards that had each been away for hours or had lost messages, and two signatures every 40 ms:

| Age of the file | 20 battles a day, 24 people | 150 battles a day, 150 people |
|---|---|---|
| 7 hours | 1.3 s, 0.04 MB | 3 s, 0.3 MB |
| 1 day | 2 s, 0.1 MB | 7 s, 0.8 MB |
| 3 days | 6 s, 0.4 MB | 19 s, 2.3 MB |
| 10 days | 22 s, 1.5 MB | 75 s, 7.4 MB |
| 40 days | 98 s, 5.6 MB | 24 MB in the first hour, then it knows everything until 11 days ago and says so; the rest comes in the second hour |

(The right column with six signatures every 40 ms.) When it has come to the end every battle is there, all 75 owners are the ones the referee would have written, the grips differ by 0.1 percent at most, and the final standing of the month that ended in between is the same. Before, a page with a file one day old showed one sector wrong, after three days five, after ten days ten, and it did not know that.
- **When the clock of a computer is wrong** (a wrong time zone: whole hours) a page has worked with the wrong time until net knows the right one. Then the time that is handed to `World` jumps back, and it forgets what it has marked or closed with the wrong one (`tick` in world.js): from 9 hours slow to 60 days fast the front is the same afterwards as on a page whose clock was right. Before, 13 hours fast left one sector of 75 wrong until the page was opened anew.
- **Limits**: a page takes at most 12,000 messages an hour (the boards are free), with more than 160 people online its share of that. If more is missing it says so and goes on in the next hour. No board of our list says how long it keeps anything; we ask them for 72 days.
- **When he comes back** he makes up for everything: after 3, 10, 40 and 45 days, over two turns of a month, the same file letter by letter as if he had come every day, final standings included (40 days with 779 results: 18 s). If the time is too short he does a piece in every run. After more than 71 days the oldest results are gone from the boards: 81 days away, then 3 of 75 sectors were different and the final standing of the first month was 20/22/33 instead of 23/21/31.
- **What a cheat gets out of it**: as long as nobody closes the days he can date battles back. Two friends with sixty invented battles over ten days: 550 points in one go, what ten such evenings would have brought (55 each), and 0 when the referee was there.

## 8. Maps

The map editor's maps are lists of changes to a generated ground, never pictures. A host can choose one of his own; it travels to the others over the direct line, checked like everything from outside. **Maps of the community**: published by their maker (`map`: name, a few words, sides, seats, the list packed to at most 58 KB; what comes out of it is counted while it comes and stopped at 400 KB). A map with 40 changes has 1.3 KB, one with 400 has 8, one with everything the editor allows 33.
- **The number of a ground** is a print of what makes it: the options of the generator and the changes, 11 letters. Its name, the time of day and a sandstorm are no part of it, because they can be changed in the room. Nobody can put another ground under the same number. How it is worked out may never change (`PARTS` in maps.js, two fixed numbers in the test), else no published map opens any more. It stands on the card of a battle and in the lobby.
- **Played** is the number of battles on it among people who are known; the same two make three a day out of it at most. The 80 best stand in `world.json`.
- **Looking at them** (`see('maps')`): the thirty newest, those of friends, alliance and the best players, the 24 that are played most; thirty older ones with every click. None of these questions stays open longer than 45 seconds, because these are the largest messages of all: a visit is 0.1 to 0.3 MB from each board as a rule, and 5 MB at most when strangers have filled the boards with the largest that are allowed.
- **Taking one back**: the maker writes an empty one over it (`gone`), then no page lists it any more, not even when a board that was away still hands out the old one. What others have saved or published themselves stays with them.
- **Copies**: one entry for each ground. Of several who have published it a page shows one's own, else the oldest of the people one knows, else the oldest. A stranger can date a copy back and then stands there as its maker for everybody who does not know the real one. Of a stranger three maps are shown that nobody has played yet.

## 9. Under attack

Order of checks, cheapest first (`src/world/gate.js`): shape, kind, size, already seen, block list, time, tags, bucket of the writer, proof of work (zeros of the number), birth, fingerprint, fire and bucket of all strangers together, signature. What is thrown away costs 0.1 to 0.4 microseconds, 6 where the fingerprint has to be worked out, the signature 1600.
- *Already seen comes before the buckets*: four of five messages are the same one from another relay, they must not cost their writer anything.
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
- **All strangers together** have an allowance as well, for example 6 `here`, 4 games and 1.5 lines a second in a hall. A hundred keys do not get a hundred allowances.
- **Fire on a relay**: others carry on, section 3.
- **Fire on a host**: a stranger sees no internet address before the host lets him in; too many knocks: `known` is switched on for ten minutes. A row of 3 unanswered direct lines from one key: that key waits.
- **In the battle**: at most 30 orders and 8 KB a second for each seat, checked by the host and again by every page. An order for somebody else's unit does nothing (the simulation checks it). A state that differs from the majority: one snapshot, the second time a general takes the seat.
- **People**: mute (this evening), block (for ever, by key), report. A filter for foul words is on, it can be switched off (the words are kept as fingerprints, `tools/foulwords.mjs` makes them from a list and says how to add a language). `block.json` on the web page is kept by the owner of the repository: keys in it are ignored by every page.

### What nobody can prevent without a server

Every attack below is played through in `tools/test/world_attack.test.mjs`; the numbers come from there. `tools/test/world_plots.test.mjs` invents plots about the end of a battle by the thousand (other winners, other times, other company, old signatures, friends who were never there): as long as at least half of every beaten side and more than half of the winners sign the truth at once, no honest player has lost anything by one of them.

| Attack | What it still brings |
|---|---|
| Thousands of keys, later | 0 percent of the standing, no place among the best; 3000 invented battles a day for a whole month bring the army they fight for about two sectors of 75 (average of 14 seasons: +2.0, the one they attack -1.2, both give or take one) |
| Thousands of keys on the first three days, when nobody has standing yet | nearly everything: 5000 keys hold 43 of 75 sectors. The owner closes it with `founders: false`, a few `seeds` and `--again`, then nothing is left of it |
| Programs that really play against people | they earn standing and points as people do |
| Two friends, one hands the other wins | three short battles a day count: 1850 points in 25 evenings (the sixth of 16 ranks), and the friend pays with his rating |
| The loser says that the winner ran away, or cuts his line | nothing if he was behind when he last signed; nothing counts when it was close. If the honest one has closed his page within seconds after the end, the lie stands, for half |
| The losers say that the winner gave no orders, or had left | nothing, not even two against one: what is said about the winners comes from the winners |
| The winner says that the loser gave no orders, had left, was never there, or that it took three times as long | nothing: his own word stands against it. The price: somebody who runs away from a duel can say afterwards, with a changed game, that he stayed and lost; he has lost then, but "ran away" is not in his book |
| All losers and one false friend among the winners | they halve a clear victory and void a close one. In two against two they win it: three of four cannot be told apart from three honest ones. Each of them has a quarrel in his book |
| A loser and his false friend say that all others had left early | nothing when most of the others sign the end, half when only the winners do. Only when nobody else says anything the lie stands |
| Those who hold a sector get out of every battle that goes badly | nothing after minute three: twenty duels between equals in an evening take 11 percent of the grip, and 24 to 45 when they give up or close the page (while a battle below eight minutes counted nothing they gained 16). In the first three minutes nothing counts, and nobody knows yet who will win |
| Somebody steps into an attack and gives up or leaves before minute three, again and again | nothing: a general leads his army, the attack goes on and counts, his seat is free for somebody else, and the host can lock him out |
| Somebody goes from one nearly won battle to the next | the last five minutes of each: nothing. The last eight: 69 points an hour, no rating, no victory (counted like everybody else it was 103 and +29). An honest hour brings 79 |
| Three friends come in for the last eight minutes and lose, so that somebody gets their rating | none any more (it was +81 for him, -9 for each of them) |
| The winners say that their friend was there from the beginning | nothing: one of the other side who signs the end is enough, 10 points instead of 70. If nobody of them stays to the end, it stands |
| Somebody looks on, sees where everybody stands, then takes an army | this. A second window does the same from the first minute on |
| Somebody who ran away hides it behind a shorter battle at the same time | nothing, it stands in his book and costs the rating of a whole defeat (it was +12 for him) |
| Somebody never signs anything | with more people nothing, a general sat in his seat. In a duel the winner has a victory over a general: 7 points instead of 34. The page names him after a minute |
| Most of the winners of a battle of three or four sides say that a side was beaten much earlier than it was | nothing against whoever has stayed and signed; whoever had gone home has the points of fewer minutes and loses less rating. Never "ran away", as long as one honest one of those who have lost has signed |
| Somebody falls silent while he is ahead, plays on and loses | the winner has half; he himself has a whole defeat, no points and "ran away" in his book |
| Invented battles against generals | 0 points, 4 percent of one sector a day |
| Battles dated back while the referee is away | what the same evenings would have brought, all at once; nothing for days that are closed |
| An officer turns against his alliance | 5 people thrown out a day, until the founder writes once |
| Somebody who has been thrown out wants to go on listening in the hall of the alliance | nothing after the first line that is written once his going is known: 0 of 40. He keeps what he has read |
| A member fills the hall of his alliance | forty lines of him, everybody else's stay. The others mute him or throw him out |
| An alliance with a nice name takes somebody in and calls itself something else | before he is in: he is asked again. Afterwards it can do that, and he can leave |
| A copy of somebody else's map, dated back | his name stands under it for people who do not know the maker. Nothing else hangs on it |
| A thousand worthless maps from a hundred keys | the shelf shows the twenty best, all of known makers. New makers without standing are not seen as long as the flood lasts |
| A stolen name with the same four letters | some minutes of computing. Friends, alliance, rank and standing hang on the key, not on the name |
| A real flood: hundreds of born keys, work in every line | newcomers are not heard in this one hall as long as it lasts. Known people are |
| Invented people in the hall | a page shows 420 of them at most |
| A changed game | sees through the fog of war |

A group of friends that never plays with anybody else stays strangers for everybody else. A lost key is lost, and the alliance of its owner goes on under its first officer.

### What the owner of the page can do

`assets/block.json` in the branch `main` is read by every page (`LISTS` in home.js) and by the referee; the copy beside the web page is only for those who cannot reach GitHub's raw files. **keys**: who is on it is heard by nobody, by pages that are opened now at once, by open ones within an hour, and stands nowhere from the next run on; with `--again` everything he has moved is taken back too. **seeds**: people he vouches for, they have standing from the start. **founders**: false = the first three days give nobody a share. **birth**: how much work the pass of a stranger must show who says something now. 20 = a million tries, every step doubles it: 22 took 25 and 39 s on a slow computer, 24 would take minutes. As soon as the web page is out anew, pages that are opened have it at once, open ones within an hour. It makes a flood dearer, it does not stop it: 48 passes fill the place for strangers in one hall, that is a quarter of a second for a program on eight cores with 20 bits, one with 22, four with 24. For battles it does nothing at all, because one pass can be used as often as one likes: the front is protected by standing. `node tools/referee.mjs ... --reports file` lists who was reported by people with standing. A blocked person can make a new key in seconds, but he is a stranger again.

## 10. What is said to the player

- Before the first time online, once, in one card: people you fight directly can see your internet address, as in every game without a server; the public relays see it too; what you write in a hall can be read by everybody.
- Nothing is contacted before somebody opens the online world. Single player opens no connection.
- Numbers are never made up. Nobody there: "You are the first today. The generals are already here", and a battle against them with open seats.

## 11. How far it carries

Worked out with `tools/test/world_scale.test.mjs`: an evening of five hours on paper (25 minutes a battle, 8 people in it on average, 10 minutes in the hall between two), checked against the real code of a page among 5000 others in virtual time: it read 4.1 messages a second where the paper says 4.0. For everybody online at the same time:

| People at once | One page | One board of five | Verdict |
|---|---|---|---|
| 1000 | 2.2 MB an hour | 230 messages a second, 1.2 Mbit/s | easy |
| 5000 | 3.4 MB an hour, 10 MB for somebody who only sits in the hall; 0.7 MB on opening | 1540 messages a second, 10 Mbit/s, 5000 open lines | by calculation yes; whether free boards take so many lines nobody knows before |
| 20,000 | 8 MB an hour | 12,100 a second, 95 Mbit/s, 20,000 lines | no. With every page on four of twelve boards (not built yet): 3800 a second, 23 Mbit/s, 6700 lines |
| 50,000 | 10 MB an hour with twelve boards | 18,000 a second, 114 Mbit/s, 17,000 lines, up to 140 MB of results a day | no. Somebody has to run three or four boards for the game then; only `relays.json` changes |

This holds with the rules of section 3: two boards for reading, only the own hall and the own part of the world, one `here` a second in a hall, nothing but mail during a battle. Before the pages did that (until 31 December) one of them read 219 MB an hour among 5000 people, and each board would have had to send 550 Mbit/s.

The front: 21,000 battles of 10,000 people are folded in 2 s, one more battle in 5 ms, `world.json` has 296 KB (190 zipped). In a month people take 4 to 9 sectors when two of them play, about 65 with 20 and 80 to 120 with anything from 200 to 5000, so about three a day, and the generals move 20 to 70. On the very first day, with 300 battles, 4 to 8 sectors change hands when people name the sector they fight for, 23 when nobody does, with 3000 battles up to 10 and 30, and every army still holds 21 to 28. If one army won every single battle of that day it would hold half of the map (38 of 75 at most).

The referee's first run after New Year, with one board on the same busy computer: 0.9 s when nobody has fought, 1.0 s with one battle, 9.4 s with 300 battles of 861 people. The file is right in all three cases, also when it goes on from the one of the evening before.
