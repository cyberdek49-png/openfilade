# Changelog

Newest version first. Battles saved with an older version open in every newer one.

## 0.5.0 - 31 December 2026
**Enter the war.** Everybody who plays shares one war map. The first season begins on 1 January 2027 at 00:00 UTC.
- **One front for all.** 75 sectors, three armies, a new country on the first of every month. You choose a side and a sector and fight there against people; generals take the seats that stay free. Every victory moves the grip on that sector, and at zero it changes hands, for everybody. Three hot sectors a day count twice. Before a season begins, battles are practice and count for nobody.
- **A name, an emblem, a rank.** Your browser makes you a key, and that is you: no account, no mail address, no password. Save it as a file and you are the same person on another computer. Sixteen ranks, points for everything that counts, a rating like in chess, tables of the season and of the seasons before. Four letters behind a name tell you from everybody who calls himself the same.
- **Alliances.** Found one, ask to be taken in, invite, give rights away. Its letters stand before your name, and it has a hall of its own that nobody else can read.
- **Friends and letters.** Write to somebody, make him a friend, mute him, block him, report him. What you write to one person can be read by nobody else, not even by the notice boards it goes through.
- **Every battle is signed by the computers of all who were in it.** One side alone cannot report a victory. A battle counts from three minutes on and in full from eight, the same opponent brings less every time, and playing against yourself earns nothing. The whole reckoning is public: `node tools/referee.mjs` makes the same map out of the same battles on your own computer.
- **It needs no server of ours.** A job on GitHub counts the battles four times a day and puts the map into the branch `world`. If it does not come, every page works the front out by itself.
- **Up to forty people in one battle:** 10 against 10, 20 against 20, or four armies of ten, on maps up to 2.9 km wide, where every player has a camp of his own. Twenty against twenty wants a gaming PC.
- **You can join a battle that is already running** and take over the army of a general. If you leave, a general takes it back. You get points for the time you were there, and no victory for the last two minutes of somebody else's.
- **Roll call.** Every hall has one hour a day at which everybody comes who wants to fight against people. So nobody waits alone.
- **Maps from other players.** Publish a map from the editor, and everybody finds it on the page MAPS and can play it.
- **Giving up together.** When a battle is lost your side can vote. Of two, three or four people a single no is enough to fight on.
- **Give up means give up.** When the last person of a side presses it, the battle is over. Until now the generals beside him fought on while his men stood still.
- **To defend pays.** A won defence gives a sector back as much grip as a won attack takes.
- **You can write during a battle.** Until now nobody could: the game took every letter for a key of its own and threw it away. What people write stands out from the talk of the soldiers, is heard, and stays in the log.
- **The fog of war holds in the picture too.** Every version until now drew all buildings of the enemy from the first second on, scouted or not. Now you see one when somebody of yours has seen it, and it stays on your map from then on, as does a mine your men have found. A building that is only planned is known to its owner alone.
- **You see where a strike will fall.** Rockets, bombs or napalm on their way to ground your men can see are a red mark with the seconds that are left, on the field and on both maps, with an arrow when it is outside the picture. What your own side has called is dashed.
- **Orders lie where your hand expects them,** at the same place for one squad and for ten. A click meant for a card that has just gone no longer opens the radio log.
- **Call somebody into your battle.** A button on his card asks him, he answers yes or no, and yes brings him straight into the lobby, on the side you chose.
- **Every side wears the colour of its army:** blue West, orange East, green Rebels, on the map, the bars, the flags and the men. Until now your own side was blue whatever it was.
- **Nobody is stranded.** Whoever has lost his last base and his last digger could only watch. Now his army sends a digger and the price of a forward base, once in five minutes.
- **It says who is being waited for** when a battle stands still: your own computer, the one of the host, or the server.
- **A computer whose clock is wrong** plays along. Boards refuse messages from the future, so whoever had a clock that was a quarter of an hour fast was alone in the hall and did not know why. The page now asks its own web server for the time.
- **Eight ready-made battlefields for large battles**, 2.3 and 2.9 km wide: Iron Winter, Amber Country, Wide Harvest, Palm River, Thirteen Bells, Long Winter, High Summer and Kingdom of Sand.
- **The screen is honest about losses.** One line for every loss instead of three, a target that was only damaged is called damaged, a lost base says what it costs (25 tickets), and as long as you have none a plate says so and leads to a new one. The log no longer jumps while you read.
- RETREAT pressed twice sends your men to the nearest base, with the button too. Pointing at a unit or a base tells whose it is, a crate from the sky has a mark with what is in it, and the building tool gives the reason where it refuses a place.
- The line of the chat keeps its letters when you click on the field, the Enter that ends a Chinese or Japanese word no longer sends half a sentence, and where nobody else is on your side everybody hears you from the start.
- Three and four armies have tickets of their own: ten against ten against ten against ten is over after about three quarters of an hour. Whoever is beaten there may go home, and his page of the book is the same as if he had watched to the end.
- **The list of games is there at once** when you come back to it. Whoever had left the multiplayer pages for a minute stood before an empty list, up to a minute and a half for open games and eight minutes for running ones, and codes of private games found nothing. It was in every version since 0.4.0. START is no longer swallowed either while a page is still clearing away the battle before.
- **Large battles take a fraction of the processor.** 2,400 men, 500 vehicles and 760 buildings after twenty minutes: 15 milliseconds a step instead of 37 in 0.4.
- **A mistake in one man, tank or house costs only that one** and no longer the whole battle.
- The page stays awake while a battlefield is being made: ground and ways are worked out beside it.
- **The web page holds out against a rush.** Its pictures and sounds come from jsDelivr, a free network for open source without a limit, and one by one from our own page when it does not answer. The films on the first page are half as large.
- **Whoever opens the page on a telephone** gets a card first, before 60 MB are fetched: the war needs a mouse and a keyboard, here is the link for your computer. An invitation stays in that link.
- **Built from source on Windows it runs on the web too.** Git gives files other line ends there, and the page that was made from them blocked its own scripts.
- The web page tells the browser to run nothing but the scripts of the game. Whatever somebody might smuggle into a name stays dead.
- A saved battle from somebody else can no longer ask for more memory than it has content.
- A shell that hits a house throws plaster, brick and tiles out of the wall, and the dust slides down it. Autocannons and tank guns have clouds of their own.
- The handbook has a chapter on the war online, with drawings.
- An order to many squads at once was swallowed now and then, when a wounded man lay beside a comrade who had his hands full.
- New tests: the whole circle from ENTER THE WAR to the front that has moved, with two real browsers (`tools/test/wargame.mjs`), a season with people who cheat (`world_attack`), a referee who stays away for weeks (`world_absent`), the same battle in three JavaScript engines (`engines`), the page in Firefox and in Safari's engine (`browsers`).

## 0.4.5 - 31 December 2026
- **Security: nobody can take a lobby or a battle away from its people any more.** When a host goes, the game moves to the page of another player, and a notice says where it is now. That notice was believed whoever had written it, so a changed game could write one for a battle it had nothing to do with, and everybody in it lost his line. Now only somebody who is in the game can say so, and only when no more than half of the others still reach their host. It was in every version with public lobbies.
- **Security: the check of saved battles in 0.4.4 could be got round** by spelling a name in another way. Then a battle from a stranger could change what all parts of the page have in common. The names are looked at after reading now, however they are spelled.
- `tools/test/foreign.test.mjs` and `tools/test/roomlab.test.mjs` (parts `strange` and `thief`) try both.

## 0.4.4 - 31 December 2026
- **Security: a changed game can no longer run a script in your page.** The names of flags and of crews were put into the page as HTML. In a normal game they are letters, but whoever joined the battle of a changed game, or opened a saved battle from a stranger, took them over as they came. Now the pages write names as text, everything a host sends goes through `src/net/tame.js` first, and saved battles, replays and text codes are cleaned when they are opened. All versions before this one had the hole. We know of nobody who has used it.
- **A battle no longer waits for somebody who has long been ready.** If the line of a guest broke while his battlefield was loading and came back in exactly the wrong moment, nobody heard that he was ready, and everybody waited up to ten minutes. Now he says it again.
- New test `tools/test/foreign.test.mjs`: poisoned battles, messages and settings, and no name goes into the interface without being made text.

## 0.4.3 - 31 December 2026
- **A changed game can no longer end a battle for everybody.** Orders come from other computers too, and until now one order that made no sense, a place that is no number or a word that every table knows, stopped the battle on every computer. Now everything goes through `src/sim/sound.js` first: what is not sound is left out, on every computer in the same way. Nobody gives himself free strikes any more either.
- The bullets of a man you lead by hand are heard again where they hit.
- Names on the cards are no longer cut off on Linux, where the browser puts every letter on a whole pixel.
- Saving a long battle, which the host also does when somebody comes back, takes a seventh of the time.
- The tests run on other people's computers too: those that hold a clock against something run alone.

## 0.4.2 - 31 December 2026
- **A battle no longer stops on a bad line.** Between two pages a message could be ticked off that had never arrived. It was never said again, and the battle stood still ("waiting for ..."), often for one side only. It took a lost message and two others that overtook each other, which is everyday life on wireless and mobile lines and rare on good ones. In our laboratory one bad line in twelve stood still within half a minute, now none of 300. It was in 0.4.0 and 0.4.1.
- New test `tools/test/badline.test.mjs`: lines that lose up to a quarter of all messages and let the others overtake each other.

## 0.4.1 - 31 December 2026
- **Nobody drops out at the start of a battle any more.** On a slow computer the page of the host began to build its world before the others had been told that it starts; then one of them stood before the card *You dropped out*. In our laboratory that hit 4 of 24 starts, now none of 340. The host waits until everybody has said that he knows, and nobody is taken for lost while worlds are being built.
- Whoever loses the line in the first minute goes back in by himself. GO BACK IN works in every state, and a try in vain does not cost the seat.
- When the page of the host has stood still for a moment, the others are no longer taken for silent. A battle no longer waits 25 seconds for somebody who has just come back.
- **Battles take much less of the processor**, the usual ones a third to a quarter of what they did, one with 2,000 men and 60 vehicles 8 milliseconds a step instead of 158. Every battle comes out exactly as before, down to the last bullet.

## 0.4.0 - 31 December 2026
- **Play with people you do not know yet, free, without an account and without a server of ours.** *Multiplayer* on the web page shows who is here and which games are open. One click takes you in, *Find a match* looks for somebody of your size. Players find each other on free public notice boards, the battles run straight from computer to computer.
- **The hall:** talk with everybody who is here. 200 letters a line, one line every three seconds, one click mutes somebody, and the whole hall can be hidden.
- **Private games** are in no list. *Copy invitation* gives you a link that leads your friend straight into your lobby. What hangs on the boards about such a game is sealed.
- When the host closes his page the battle goes on with another host.
- Before the first time a card says who can see your internet address and who can read the hall. Nothing outside is contacted before that, and nothing at all as long as you play alone.
- If no notice board can be reached the way with codes still works.
- A long battle takes less memory: 594 MB instead of 720 after twenty minutes. Building sites stayed in it for ever.
- Men no longer jump from one pose into another, and whoever falls over a step, a rim or a roof lies there as he fell.
- A language of your own shows up in the options by itself.
- A changed version of the game can keep to a world of its own, so that its players only meet each other: `OWN` in `src/net/kinds.js`, or `?world=name` behind the address.
- New test `tools/test/freegame.mjs`: several real browsers meet and play, on six boards of its own or on the real ones.

## 0.3.1 - 31 December 2026
- GO BACK IN after a lost connection works at the first click. The card was drawn anew twice a second for its clock and swallowed the click. The same went for every list that changes under the mouse: no click is lost there any more.
- Invented place names that sound like a place where people were murdered, like a holy place, a front of our days or an insult no longer come up.

## 0.3.0 - 31 December 2026
- **Drones you fly yourself.** DRONES in the top bar (Shift+D) lists every drone and every pilot with place, battery and radio link: fly it yourself, send it, let it hunt, call it back. A live window beside the map (Shift+P) shows what the chosen drone sees; a click takes the controls, Escape gives them back.
- New scout drone of the recon team: hovers at 40 to 60 m, zooms, sees heat, points out targets to the guns with its laser and drops two grenades. It can be shot down and jammed. Land drones and one-way drones can be steered by hand too. Mouse, keyboard or gamepad.
- Look through the sights: scope of the sniper, gunner's sight of tanks, infantry fighting vehicles and guided missiles (Shift+E). Lead a single man yourself (Shift+Q).
- Infantry marches in column, staggered, wedge or line. Half of a squad covers while the other half runs. Men fire round their cover without looking, climb over fences and walls, and call out when a rifle jams. Prisoners can change sides.
- Vehicles can be covered with cut branches: a tank that stands still is noticed at 72 m instead of 120 m. Vehicles no longer slip through each other.
- A lost headquarters can be built again. Supply roads keep out of houses and use bridges you lay; lorries avoid places where they were shot at. The wounded crawl into cover, the fallen are brought home, outposts hire gunner, observer and medic. Nobody walls himself in any more.
- Computer generals escort their supply lorries, attack together with allies, answer your marks on the map and use the scout drone.
- From far away you see the real battlefield instead of a paper map (Options > Picture).
- **Playing together without a server.** On any web page the game can now connect two browsers directly: the host sends an invitation code, his friend sends one back, and the battle runs between their computers.
- Shell bursts throw long fingers of earth, tank guns and howitzers have a torn cloud of their own, rockets leave one clean line of smoke, bullets raise low torn dust and no white balls in snow. Soldiers fall by their own weight. The ground costs about a quarter less work per picture.
- Helicopters fire from their pods and rails, with the flash where the weapon is; one that is shot down burns and trails black smoke, and a shot-down drone sparks. Rotors blur. The crew of a howitzer aims, fetches, loads and covers its ears. The thermal picture shows only what is really hot.
- A squad sent to a sandbag wall lines the whole wall instead of crowding at one end.
- Repaired: a finished battle kept about 350 MB on the graphics card; the first shell hole made the picture stutter; after a restart of the graphics driver the battle was drawn with empty pictures; a change of quality in the middle of a battle left the old shaders in use.
- Ambushes out of a tunnel work: ten test ambushes ended with 56 ambushers and 3 enemies still fit, before with 0 and 30. The enemy no longer throws a grenade into the hatch in the very second he is surprised.
- Gunners at heavy machine guns hold the gun by its grips, with their rifle put away. Nothing grows through the floor of a machine-gun nest, a tower or an outpost.
- Whoever dies on a tower stays up there until the tower falls. Before, he lay on the ground below it when nobody had watched.
- A tank drives into its dug pit straight. A man who climbs a fence no longer climbs back for ever.
- Online: whoever drops out of a battle finds GO BACK IN in the menu and his seat is kept for 15 minutes. A computer that stands still for a moment is no longer thrown out, and neither are the guests of such a host.
- Fire keeps its colour at dusk, burning fuel stays orange before it turns to smoke, and a burning house lights the ground around it.
- A sound in the middle of the picture is heard at once.

## 0.2.2 - 30 December 2026
- Smoke and dust end softly at the ground and at walls, and thin out at their rims. A fault that came in with 0.2.0 cut them off in hard lines.
- White trails behind flying debris are one line of smoke instead of a string of beads.
- The exhaust of vehicles is a thin haze instead of a row of brown puffs.
- A tank whose ammunition goes up: every bang is heard on its own instead of one long roar, the turret clangs when it lands, and the flames are heard as long as they are big.
- New test `tools/test/comments.test.mjs`: finds code that was swallowed by a comment in the middle of a line.

## 0.2.1 - 30 December 2026
- Tanks shoot at the walls of a base, no longer through its gate.
- A headquarters withstands cannon fire longer. Cracks, holes and falling parts show how much is left of it.
- Ruins of bases and walls stay where they fell and give cover.
- Falling walls make soft dust; big bombs seen from afar leave a dark standing cloud.

## 0.2.0 - 30 December 2026
- Torn cliffs instead of steps, soft shadows on smoke, brighter dusk, explosions that light up a village at night.
- A loaded battle keeps its trenches, craters and burnt ground.
- Building jobs can be queued with Shift. Squads wait beside a vehicle that is full.
- Hotkeys page, options and pause menu tidied up.
