# Changelog

Newest version first. Battles saved with an older version open in every newer one.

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
