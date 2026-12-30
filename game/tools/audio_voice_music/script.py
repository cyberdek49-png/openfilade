"""The radio script. One line per recording:   voice|subtitle[|spoken form]
All wording is original. Voices are defined in casting.py (w* west, e* east, r* rebel,
s* field shouts, h* two men close together, *c headquarters)."""

WEST = """
inf_select
w1|Rifle squad, standing by.
w6|Go ahead, command.
w4|Listening.
w2|Squad's up. What do you need?
w8|Ready on your word.
w5|All present, ready to work.
w3|Send your traffic.
w7|We're here. Go ahead.
inf_move
w2|Moving now.
w4|Roger that, stepping off.
w1|Copy, we're on our way.
w7|Roger, relocating.
w3|On the move, keep your spacing.
w8|Route is clear. Moving.
w6|Wilco, heading there now.
w5|Right, on your feet, let's go.
inf_attack
w2|Engaging!
w1|Target marked, opening fire!
w4|Weapons free, weapons free!
w3|Copy, pushing the attack!
w6|We'll take them from here!
w8|Roger, putting rounds on it!
w5|Fire and move, let's go!
w7|Closing in to clear!
inf_cover
w1|Taking cover.
w5|Get behind something solid.
w6|In cover, watching our front.
w3|Heads down, stay low.
inf_dig
w4|Shovels out, we're digging in.
w2|Starting on the trench.
w8|Breaking ground now.
w7|Copy, digging out a position.
w3|Digging. Give us a few minutes.
inf_build
w1|On it, setting up defenses.
w5|Filling sandbags now.
w6|Copy, building here.
w2|Bring the materials up front.
inf_garrison
w3|Entering the building.
w4|Stack up, we're going inside.
w7|We'll hold these windows.
w8|Moving indoors. Clear each room.
inf_retreat
w2|Falling back!
w6|Breaking contact, moving to the rear!
w1|Copy, pulling out!
w5|Withdraw by teams. Go!
inf_contact
sw4|Contact! To the front!
sw4|Enemy infantry, left side!
sw3|Contact! In the tree line!
sw1|I see them! Dead ahead!
sw2|They're moving up on us!
sw3|Movement! Right there!
inf_suppressed
w2|We're pinned down!
w1|Taking heavy fire here!
w4|Can't move, they have us zeroed!
w6|Too much fire, we need smoke!
w3|Heads down! Stay down!
inf_mandown
sw4|Man down! Man down!
sw4|He's hit bad! Stay with him!
sw3|We've got wounded over here!
sw2|I need some help here!
sw1|Get him to cover!
inf_medic
sw4|Hey! We need a medic!
sw3|I'm hit! Medic!
sw2|Somebody help me!
sw4|Over here, medic! Hurry!
inf_grenade
sw4|Grenade out!
sw3|I'm throwing a grenade!
sw4|Everyone down! Frag out!
sw1|Grenade going over!
inf_incoming
sw4|Everybody down! Incoming!
sw2|Get down! Get down!
sw3|Look out! Mortars!
sw2|Take cover! Incoming!
inf_ammo
w3|Running low on ammo!
w7|We're on our last magazines!
w2|Ammo's nearly gone over here!
inf_kill
w1|Target down.
w2|Got him.
w8|That's one less.
w4|Good hits, he's down.
inf_reload
w2|Reloading!
w3|Changing mags!
w1|Swapping magazine, cover me!
mg_select
w3|Machine gun ready.
w5|Gun's up, belt's loaded.
w2|Give us a lane to cover.
at_select
w8|Anti-tank team, ready.
w1|Launcher's loaded. Find me armor.
w4|Point us at something heavy.
at_fire
w1|Missile away!
w8|Backblast clear, firing!
w2|Rocket out!
w4|Firing on the vehicle!
sniper_select
wq|Scope's clear.
wq2|In position, watching.
wq|I have a clean view.
wq2|Quiet up here. Ready.
mortar_select
w5|Mortar team, tube is ready.
w3|Give us a grid.
w5|Rounds are prepped.
mortar_fire
w5|Round out!
w3|Hang it. Fire!
w5|Mortars firing, stand clear!
w3|Firing one, wait for splash!
engineer_select
w8|Engineers, ready to build.
w4|Tools are packed. Where to?
w7|Mines, wire, bridges. You choose.
w8|Engineer team here.
medic_select
w6|Medic. Go ahead.
w7|Aid bag's ready.
w6|Who needs patching up?
w3|Ready to treat wounded.
recon_select
wq|Recon, eyes open.
w7|Scouts ready. We'll stay quiet.
wq|Watching the ground ahead.
drone_launch
w6|Drone's in the air.
w3|Launching. Video feed is good.
w6|She's up, I have the feed.
w3|Drone away, steering to target.
sf_select
wq|Special team, ready and quiet.
wq2|Nobody knows we're here.
wq|Give us the hard one.
wq|Night work? We're ready.
tank_select
w9|Tank ready, engine's warm.
w9|Crew's buttoned up. Orders?
w5|Main gun loaded.
w9|Heavy armor, standing by.
w5|Driver ready. Gunner ready.
w9|Tank commander, go ahead.
tank_move
w9|Driver, advance.
w9|Rolling out.
w5|Copy, tracks are moving.
w9|Repositioning the tank.
w5|Moving up, watch the flanks.
tank_attack
w9|Gunner! Target in front!
w5|Loaded. Firing!
w9|Target locked. Send it!
w5|Round is on the way!
w9|Traverse right. Engage!
tank_hit
w9|We're hit! Still moving!
w5|Armor held, keep fighting!
w9|Damage to the hull!
w5|That one got through!
apc_select
w3|Carrier ready to load.
w8|Room for a squad in the back.
w3|Ramp's down, get them in.
w8|Carrier crew, standing by.
arty_select
w4|Battery ready for tasking.
w4|Guns are laid and waiting.
w7|Fire direction, go ahead.
w4|Send us coordinates.
arty_fire
w4|Shells on the way!
w4|Battery, fire!
w7|Fire mission, guns firing!
w4|Rounds in the air!
heli_select
w10|Pilot here, rotors turning.
w10|Airborne and ready.
w11|Helicopter on station.
w10|Fuel's good. Where do you want us?
w11|Flight's up, go ahead.
heli_move
w10|Turning to new heading.
w11|Copy, flying low.
w10|On our way, nose down.
w11|Shifting position, staying low.
heli_attack
w10|Lining up the attack run!
w11|Guns, guns, guns!
w10|Rockets away!
w11|I have the target, firing!
truck_select
w2|Truck's loaded, let's roll.
w7|Supply driver, ready.
w2|Where's this load going?
w3|Tank's full. Ready to drive.
digger_select
w5|The digger is running.
w5|Where do you want the hole?
w1|Bucket's ready. Show me the spot.
w5|Excavator here. Marking the ground.
unit_ready
wc|New unit ready for orders.
wc|Unit is ready to deploy.
building_done
wc|Construction complete.
wc|The structure is finished.
no_supply
wc|Not enough supplies.
wc|We can't afford that yet.
no_manpower
wc|We don't have the manpower.
no_ammo
wc|Ammunition stocks are empty.
base_attacked
wc|Our base is under attack!
wc|Enemy forces are hitting our base!
unit_lost
wc|We lost a unit.
wc|We've lost contact with a squad.
flag_captured
wc|Sector secured.
wc|We have taken the objective.
flag_lost
wc|We lost that sector.
wc|The enemy has taken our position.
fob_done
wc|Forward base is operational.
fob_lost
wc|Forward base destroyed.
wc|We have lost the forward base.
enemy_armor
wc|Enemy armor approaching!
wc|Tanks spotted, heading our way!
enemy_air
wc|Enemy aircraft inbound!
wc|Hostile helicopters in the area!
enemy_drone
wc|Enemy drone overhead!
wc|Drones inbound, watch the sky!
enemy_arty
wc|Enemy artillery is firing!
wc|Incoming shells, clear the area!
strike_inbound
wc|Air strike inbound.
wc|Strike approved. Clear the target area.
wc|Ordnance is on the way.
reinforcements
wc|Reinforcements have arrived.
wc|Fresh troops are at the rally point.
supply_dropped
wc|Supply drop on the ground.
wc|Your supplies are on the ground.
tickets_low
wc|We are running out of reserves.
wc|We can't take many more losses.
wave_incoming
wc|Enemy wave approaching!
wc|Another assault is forming. Get ready!
research_done
wc|Research complete.
victory
wc|The field is ours. Well done.
wc|The enemy is broken. Victory.
defeat
wc|The battle is lost. All units, withdraw.
wc|The line is broken. Pull everyone out.
battle_start
wc|All units, the operation begins now.
wc|This is command. Good luck out there.
wc|Positions, everyone. It starts here.
silo_found
wc|We've located the enemy missile silo.
wc|Missile silo spotted. Marking it now.
silo_armed
wc|The silo is arming. We have three minutes.
wc|They are fueling the missile. Stop it.
silo_destroyed
wc|Silo destroyed. The threat is over.
wc|That silo won't launch anything now.
nuke_warning
wc|Nuclear warning. All units, take shelter.
wc|The warhead is in the air. Get below ground.
storm_coming
wc|Sandstorm moving in. Expect poor visibility.
wc|Dust storm on the way. Stay close together.
storm_over
wc|The sandstorm has passed.
wc|The dust is clearing. Carry on.
wave_left
wc|Enemy wave coming from the left.
wc|They're massing on our left side.
wave_right
wc|Enemy wave coming from the right.
wc|Watch the right side, they're coming.
wave_front
wc|Enemy wave coming straight at us.
wc|They're lining up to our front.
wave_rear
wc|Enemy wave coming from behind.
wc|They got around us. Watch the rear.
bridge_tank
wc|Bridge tank sighted. They want to cross.
wc|They're bringing a bridge to the river.
crossing_stopped
wc|Their bridge tank is gone. Crossing stopped.
wc|The river crossing has failed. Good work.
jet_called
wc|Jet requested. Stand by.
wc|Your jet is taking off now.
jet_inbound
w10|Jet's on the way. Keep your heads down.
w11|Coming in fast. I see your target.
jet_lost
wc|We lost the jet.
wc|Our jet is down.
bomber_lost
wc|The bomber was shot down.
wc|We've lost the bomber.
oneway_drone
wc|Attack drone inbound. Shoot it down.
wc|There's a drone heading straight for us.
inf_prisoner
w1|We've got a prisoner.
w7|He's giving up. Taking him in.
inf_rope
w2|The rope is out, grab on.
w4|Throwing you a line, hold tight.
inf_rope_got
w2|Got him. Pull him up.
w6|He's out. He's okay.
tank_smoke
w9|Popping smoke.
w5|Smoke's out, backing up.
inf_no_range
w3|Too far from here.
w8|They're out of range.
inf_no_line
w1|No clear shot from here.
w6|Something's blocking our view.
inf_no_armor
w4|Our rounds just bounce off.
w2|We can't hurt that armor.
inf_floor_clear
w8|This floor's clear. Moving up.
w3|Ground floor clear.
w7|Upper floor is clear.
inf_roof_clear
w5|Roof secured. The building's ours.
w1|We're on the roof. All clear.
inf_trench_collapsed
w4|The trench just caved in.
w3|Part of the trench is gone.
inf_tunnel_found
w7|Found a tunnel down here.
w8|There's a tunnel. It goes deep.
army_full
wc|We're at full strength. No more room.
wc|We can't command more units right now.
reserve_arrived
wc|The reserve has arrived.
wc|Reserve troops are in position.
inf_captured
w2|They've taken some of our men prisoner.
w7|Be advised, our people are in enemy hands.
inf_talks
w1|The prisoner talked. Positions on your map.
w6|He told us plenty. Enemy positions marked.
inf_freed
w4|We've got our people back.
w8|Our men are free. Good to have them home.
field_yougood
hw1|You good? Can you walk?
hw2|Hey. Hey, look at me. You good?
hw3|There, that should hold. You okay?
field_imgood
hw2|I'm good. I'm good. Go, go.
hw3|Yeah, I'm up. Let's move.
hw1|I can still fight. Come on.
"""

EAST = """
inf_select
e1|Listening, commander.
e2|Our squad is ready for orders.
e3|We are here, commander.
e4|We wait for your orders.
e5|Section in position.
e6|Ready for the task.
e7|The weapons are ready.
e3|Yes, commander.
inf_move
e3|Order received. Moving.
e1|We go now.
e2|Forward, quickly.
e6|Moving to the point.
e4|The squad is moving.
e5|Keep distance. Follow me.
e7|Understood, changing position.
e1|We will be there.
inf_attack
e1|Attack! Forward!
e4|Open fire!
e2|I have the target. Firing!
e6|Press them hard!
e5|We will break them!
e7|Squad, assault!
e2|Destroy that position!
e1|On my command, fire!
inf_cover
e1|To cover.
e6|Everybody down.
e5|Stay behind the wall.
e2|The cover is good. We hold here.
inf_dig
e2|We dig in here.
e3|Take shovels. Work fast.
e5|The trench will be deep.
e4|The ground is soft. We dig.
e1|We are digging now.
inf_build
e5|We build it strong.
e6|Sandbags here, wire there.
e3|The work has started.
e1|Construction order received.
inf_garrison
e6|Into the house.
e2|Take the upper floor.
e1|We stay inside and hold.
e5|Check doors. Check windows.
inf_retreat
e2|We are falling back!
e6|Leave the position. Go!
e1|We pull back to second line!
e4|Retreat in order, no panic!
inf_contact
se1|Enemy! In front of us!
se2|I see the enemy! Left!
se3|Soldiers in the trees!
se1|There! By the road!
se2|Enemy behind the wall!
se3|They are coming! Right flank!
inf_suppressed
e6|They pin us down!
e1|Too much fire! Cannot move!
e2|We are under heavy fire!
e5|Keep your head down!
e7|Smoke! We need smoke!
inf_mandown
se2|We have wounded!
se1|He is wounded! Help him!
se3|Man down! Here!
se1|Pull him back! Pull him!
se2|One of ours is down!
inf_medic
se1|We need a doctor! Over here!
se3|I am wounded! Help me!
se2|Doctor! Quickly!
se1|My leg! I need a doctor!
inf_grenade
se3|Grenade! Throwing!
se1|Grenade out!
se2|Catch this one!
se3|Grenade over the wall!
inf_incoming
se2|Artillery! Everybody down!
se1|Shells! Take cover!
se3|Incoming fire!
se1|On the ground! Now!
inf_ammo
e6|Ammunition is low!
e1|Last magazine here!
e4|We need bullets, commander!
inf_kill
e2|Target destroyed.
e4|That one is finished.
e1|One less enemy.
e5|Good shot. He fell.
inf_reload
e6|Reloading!
e1|Changing magazine!
e7|Empty! Cover me!
mg_select
e4|Machine gun in position.
e2|Belt loaded. Barrel is cold.
e4|We can hold the whole field.
at_select
e5|Anti-tank crew ready.
e1|The rocket is loaded.
e5|Show us the tank.
at_fire
e5|One rocket for you!
e1|Look, it is burning!
e5|The missile is launched!
e6|Shooting the vehicle!
sniper_select
eq|I see everything from here.
eq|Rifle is ready.
eq|There is no wind today.
eq|One shot is enough.
mortar_select
e2|Mortar crew ready.
e5|Bombs are stacked. Waiting.
e2|Give us distance and direction.
mortar_fire
e2|Everything we have. Fire!
e5|Bomb in the tube. Fire!
e2|The first one is flying!
e5|Tell us where it lands!
engineer_select
e3|Engineers are ready.
e5|We build, we destroy. Choose.
e7|Explosives are packed.
e3|Engineer section is listening.
medic_select
e7|Medic is listening.
e6|The bandages are ready.
e7|Where are the wounded?
e6|I will keep them alive.
recon_select
eq|Scouts in place.
eq|We see them. They do not see us.
eq|Quiet. We are watching.
drone_launch
e6|Drone is flying.
e7|I have a picture. Good picture.
e6|Launch. Searching for a target.
e7|Our drone will find them.
sf_select
eq|Special group ready.
eq|Silent and ready.
eq|Nobody will hear us.
eq|We want a difficult task.
tank_select
e4|The tank is ready.
e8|Engine running. Waiting for orders.
e4|The gun is loaded. Where is the target?
e8|Strong armor. We fear nothing.
e4|Crew at stations.
e8|The iron is hot. Give the order.
tank_move
e8|Tank moving.
e4|Driver, take us forward.
e8|Full power. We are rolling.
e4|The road will remember us.
e8|Moving armor to the point.
tank_attack
e4|The gun is ready. Fire!
e8|Target ahead. Fire!
e4|Gun is on target!
e8|To the right! Shoot!
e4|Gunner, finish it!
tank_hit
e8|Hit on the armor! We stand!
e4|We are hit! Continue!
e8|The engine is burning!
e4|The track is damaged!
apc_select
e5|Carrier ready. Bring the soldiers.
e3|Space for one squad.
e5|Doors are open. Get in.
e3|Carrier is ready, commander.
arty_select
e2|The battery is listening.
e8|The guns are ready to speak.
e2|Coordinates, please.
e8|The barrels are warm. Give us work.
arty_fire
e8|Battery, fire!
e2|The shells are flying!
e8|Full salvo!
e2|The whole battery fires!
heli_select
e9|Helicopter is ready.
e9|Pilot is listening.
e6|Rotor at full speed.
e9|We hover. Where do we fly?
e6|Rockets armed. Waiting.
heli_move
e9|New course accepted.
e6|Flying low and fast.
e9|Going there.
e6|We are turning now.
heli_attack
e9|Starting the attack run!
e6|Rockets, launch!
e9|Cannon firing!
e6|I see the target. Attacking!
truck_select
e3|The fuel tank is full.
e7|Cargo is secured.
e3|Where do I drive?
e7|Bad road. I will drive it.
digger_select
e5|Excavator is ready.
e3|Show me where to dig.
e5|The machine is warm.
e5|Deep hole or long trench?
unit_ready
ec|New unit awaits orders.
ec|The unit is at your disposal.
building_done
ec|Construction is finished.
ec|The building is ready for use.
no_supply
ec|Insufficient supplies.
ec|We need more supplies for this.
no_manpower
ec|We have no more soldiers to send.
no_ammo
ec|The ammunition depot is empty.
base_attacked
ec|Our base is under attack!
ec|Enemy at the base! Defend it!
unit_lost
ec|Unit destroyed.
ec|We have lost a squad.
flag_captured
ec|The position is ours.
ec|The sector is under our control.
flag_lost
ec|The enemy has captured our sector.
ec|We have lost the position.
fob_done
ec|The forward base is ready.
fob_lost
ec|The forward base is destroyed.
ec|We no longer have the forward base.
enemy_armor
ec|Enemy tanks are coming!
ec|Enemy armor on the road!
enemy_air
ec|Enemy aircraft detected!
ec|Helicopters approaching! Air defense, ready!
enemy_drone
ec|Enemy drone above us!
ec|Drone attack! Watch the sky!
enemy_arty
ec|Enemy artillery opens fire!
ec|They are shelling us! Take shelter!
strike_inbound
ec|The strike is on the way.
ec|Aircraft approaching the target.
ec|Our rockets will hit soon.
reinforcements
ec|Reinforcements have arrived.
ec|Fresh soldiers at the assembly point.
supply_dropped
ec|The supplies have landed.
ec|The cargo is on the ground.
tickets_low
ec|Our reserves are nearly gone.
ec|We cannot lose more men.
wave_incoming
ec|An enemy attack is coming!
ec|The next wave! Everyone to positions!
research_done
ec|New technology is ready.
victory
ec|Victory. The enemy is broken.
ec|The battle is won. Good work, soldiers.
defeat
ec|We are defeated. Retreat.
ec|The front has collapsed. Save who you can.
battle_start
ec|Attention. The operation begins.
ec|All units, to your positions.
ec|The order is given. Forward.
silo_found
ec|We know where their missile is.
ec|Enemy silo on the map. Attack it.
silo_armed
ec|Their missile is armed. Three minutes.
ec|The silo prepares to launch. Be quick.
silo_destroyed
ec|The silo is destroyed. We are safe.
ec|Their missile will never fly.
nuke_warning
ec|Nuclear attack. Go to the shelters.
ec|The warhead is coming. Take shelter.
storm_coming
ec|A sandstorm is coming. Cover your eyes.
ec|There is sand in the wind. Stay in cover.
storm_over
ec|The storm is over. We can see again.
ec|The sand has settled. Continue.
wave_left
ec|They attack from the left.
ec|Movement on the left. Prepare.
wave_right
ec|They attack from the right.
ec|The right side. They are coming.
wave_front
ec|They attack from the front.
ec|Straight ahead. A large group.
wave_rear
ec|They attack from behind.
ec|Enemy behind us. Turn around.
bridge_tank
ec|Bridge tank at the river.
ec|They bring a bridge. Destroy it.
crossing_stopped
ec|The bridge tank is destroyed. Nobody crosses.
ec|The crossing is stopped.
jet_called
ec|We called for a plane. Wait for it.
ec|The pilot has our request.
jet_inbound
e9|Jet approaching. Stay down.
e9|I am on the way. Show me the target.
jet_lost
ec|The jet is lost.
ec|Our pilot did not return.
bomber_lost
ec|The bomber is lost.
ec|They shot down our bomber.
oneway_drone
ec|Attack drone is coming. Shoot it down.
ec|A drone is flying straight at us.
inf_prisoner
e1|We caught one alive.
e6|He gives up. We take him.
inf_rope
e2|The rope is out. Hold it.
e5|Take the rope. We pull you in.
inf_rope_got
e5|We have him. Pull him out.
e2|He is out of the water. Good.
tank_smoke
e4|We make smoke and go back.
e8|Smoke is out. They are blind.
inf_no_range
e3|It is too far from here.
e1|We cannot reach them.
inf_no_line
e6|We cannot see the target.
e2|No clear shot. We must move.
inf_no_armor
e5|Their armor is too strong for us.
e4|Our bullets do nothing to it.
inf_floor_clear
e6|This floor is clean. Next one.
e2|Nobody left on this floor.
e1|Second floor is clear.
inf_roof_clear
e6|The roof is ours.
e5|We hold the roof. The house is clear.
inf_trench_collapsed
e3|The trench fell in.
e1|The trench is broken. We dig again.
inf_tunnel_found
e2|There is a tunnel here.
e7|We found a way underground.
army_full
ec|The army is full. No more units.
ec|We have no place for more units.
reserve_arrived
ec|Fresh soldiers have arrived.
ec|Our reserve has arrived.
inf_captured
e3|They have captured some of our men.
e5|Our soldiers are in enemy hands.
inf_talks
e1|The prisoner has talked. Look at your map.
e6|He told us everything. We know where they are.
inf_freed
e2|Our men are with us again.
e7|We have our people back. They are safe.
field_yougood
he1|You are all right? Stand up, slowly.
he2|Look at me. Can you walk?
he3|Finished. You are good?
field_imgood
he2|I am good. Go, go.
he3|I can walk alone. Thank you.
he1|It is nothing. We go on.
"""

REBEL = """
inf_select
r1|Yeah, we're here.
r2|What's the plan?
r3|Just give the word.
r4|The boys are ready.
r5|Talk to us.
r6|Still standing.
r7|You called?
r8|We know these streets.
inf_move
r2|Alright, moving.
r1|This way, come on.
r4|Stick together, let's go.
r6|We'll find a way through.
r5|Quick and quiet.
r7|On our way, boss.
r3|Through the back, hurry.
r8|Got it, going.
inf_attack
r1|Let's hit them!
r3|Light them up!
r2|They picked the wrong town!
r4|All together, now!
r6|We've got them, shoot!
r5|Make it count!
r7|Hit hard, then move!
r1|This is for home!
inf_cover
r3|Get behind the wall.
r1|Down, down, stay low.
r7|Keep out of sight.
r5|Good spot. Stay here.
inf_dig
r8|Grab a shovel.
r4|We'll dig all night if we must.
r2|The dirt's soft, start digging.
r3|Nobody stops till it's deep.
r6|Digging. Keep watch for us.
inf_build
r8|We'll make it from scrap.
r1|Pile it up, make it strong.
r7|Give me five minutes and a hammer.
r4|Block that street.
inf_garrison
r1|Into the house, quick.
r5|Take the roof and the windows.
r3|This place is ours now.
r6|Inside. Watch the stairs.
inf_retreat
r2|Time to go!
r3|Fall back, live to fight!
r1|Get out, get out!
r7|Leave it! We're leaving!
inf_contact
sr4|There they are!
sr2|Soldiers! Over there!
sr3|They're coming up the street!
sr1|Watch out, left side!
sr2|I see them! By the cars!
sr3|We've got company!
inf_suppressed
r1|We're stuck in here!
r4|They've got us pinned!
r2|I can't even look up!
r3|Somebody shoot back!
r6|Keep down! Keep down!
inf_mandown
sr2|He's down! Help me!
sr4|They shot him! Somebody help!
sr3|Over here! He's bleeding!
sr4|Get him inside, quick!
sr2|Stay with me, brother!
inf_medic
sr2|I'm hit! It's bad!
sr3|Get the doctor!
sr4|Somebody help! Over here!
sr2|Medic! Please!
inf_grenade
sr4|I'm throwing one!
sr2|Grenade! Heads down!
sr3|Fire bomb! Watch out!
sr4|Get back! Grenade!
inf_incoming
sr4|They're shelling us! Run!
sr3|Shells! Get inside!
sr2|Get down, now!
sr4|Here it comes!
inf_ammo
r1|I'm almost out!
r8|Count your bullets!
r5|Anyone got spare rounds?
inf_kill
r2|Got one!
r3|He won't get up.
r6|That's for my brother.
r8|One down, plenty left.
inf_reload
r1|Hang on, reloading!
r2|I'm empty!
r4|New mag, cover me!
mg_select
r3|Big gun's ready.
r7|Got a full belt here.
r3|I'll keep their heads down.
at_select
r4|Rocket's on my shoulder.
r1|Tanks don't scare us.
r4|Let it come closer.
at_fire
r4|Here comes the rocket!
r1|Firing the rocket!
r2|Right in the side!
r4|Take that tank apart!
sniper_select
r8|Grandpa's rifle still works.
rq|Nobody looks up here.
rq|Breathing slow.
r8|I've got all day.
mortar_select
r7|The pipe's ready.
r8|Homemade, but it works.
r7|Tell us how far.
mortar_fire
r7|Drop it in!
r1|There it goes!
r7|Cover your ears!
r2|One on the way!
engineer_select
r5|I can fix anything.
r5|I've got wire, tape and time.
r7|Traps are my thing.
r5|What needs building?
medic_select
r6|I was a nurse before this.
r2|Got bandages, not many.
r6|Bring them to me.
r2|I'll do what I can.
recon_select
rq|I know every alley.
rq|Nobody notices me.
r2|I'll take a look.
drone_launch
r5|The toy's in the air.
r2|Bought it online, works great.
r5|Watch the screen.
r2|Flying it in.
sf_select
r3|The old guard's here.
rq|We've done this before.
r3|Give us the dirty work.
rq|No noise, no mistakes.
tank_select
r8|She's old, but she runs.
r3|We captured it ourselves.
r8|The big beast is awake.
r3|One shell at a time.
r8|Smells bad in here. Ready.
r7|Hope the brakes work.
tank_move
r3|Here we go, hold on!
r8|Rolling, don't stall.
r3|Clear the road!
r8|She's moving, somehow.
r3|Driver, hit the gas.
tank_attack
r3|Load it! Shoot!
r7|Point it at them!
r8|Big gun, big noise!
r3|Keep shooting! Fire!
r7|Smash right through!
tank_hit
r3|They hit us! We're okay!
r7|Something's burning!
r8|She's falling apart!
r3|That was close!
apc_select
r4|Hop in, no seat belts.
r7|It's a truck with armor, kind of.
r4|Got room for the boys.
r7|Doors are welded, use the top.
arty_select
r5|Rockets on the truck, ready.
r8|Where do we aim it?
r5|Old guns, new trouble.
r8|Give me a street name.
arty_fire
r5|Let them fly!
r1|There go the rockets!
r5|Fire and drive away!
r1|That'll wake them up!
heli_select
r9|Can't believe this thing flies.
r9|Pilot here, don't worry.
r9|The rotor's shaky, we're good.
r6|Up here, boss.
r9|Half a tank left.
heli_move
r9|Going low over the roofs.
r6|Hold on, turning.
r9|Flying there now.
r6|Keep your head inside.
heli_attack
r9|Coming down on them!
r6|Shoot out the door!
r9|Rockets, go, go!
r6|Straight at them!
truck_select
r4|Truck's full, engine's fine.
r8|I know a back road.
r4|Deliveries, day and night.
r8|Hurry up and load.
digger_select
r7|Borrowed it from the quarry.
r8|I used to dig foundations.
r7|Where's the hole go?
r8|The big shovel's ready.
unit_ready
rc|New fighters are ready.
rc|More hands for the fight.
building_done
rc|It's built.
rc|That's done, it'll hold.
no_supply
rc|We don't have enough for that.
rc|Supplies are too low.
no_manpower
rc|We've got nobody left to send.
no_ammo
rc|We're out of ammo.
base_attacked
rc|They're attacking our base!
rc|They found our camp! Defend it!
unit_lost
rc|We lost some good people.
rc|One of our groups is gone.
flag_captured
rc|This place is ours.
rc|We took it. Now hold it.
flag_lost
rc|They took it from us.
rc|We lost that ground.
fob_done
rc|The forward camp is ready.
fob_lost
rc|The forward camp is gone.
rc|They wrecked our camp.
enemy_armor
rc|Tanks! They've got tanks!
rc|Armor coming up the road!
enemy_air
rc|Aircraft! Get off the streets!
rc|Helicopter coming in!
enemy_drone
rc|Drone above us, hide!
rc|I hear a drone. Look up!
enemy_arty
rc|They're shelling us!
rc|Artillery! Get to the cellars!
strike_inbound
rc|The strike is coming.
rc|Get clear, it's about to land.
rc|Our big one is in the air.
reinforcements
rc|Help is here.
rc|More volunteers just arrived.
supply_dropped
rc|Supplies are down, grab them.
rc|The delivery made it.
tickets_low
rc|We can't take much more.
rc|We're running out of people.
wave_incoming
rc|Here they come again!
rc|Another wave! Get ready!
research_done
rc|We figured it out.
victory
rc|We did it! The town is ours!
rc|They're running! We won!
defeat
rc|It's over. Get out while you can.
rc|We lost this one. Scatter.
battle_start
rc|This is it. Everyone ready?
rc|They're coming. Hold the line.
rc|For our homes. Let's go.
silo_found
rc|We found their missile silo.
rc|So that's where they keep it. Silo marked.
silo_armed
rc|That missile's getting ready. Three minutes.
rc|They're fueling the missile. Move.
silo_destroyed
rc|The silo's wrecked. We can breathe.
rc|No launch today. The silo's gone.
nuke_warning
rc|They launched it. Get underground.
rc|The big one's coming down. Find a cellar.
storm_coming
rc|Sandstorm rolling in. Cover your face.
rc|Dust is coming. They won't see us either.
storm_over
rc|Storm's gone. Shake off the sand.
rc|The dust is settling. Eyes open.
wave_left
rc|They're coming from the left.
rc|Left side, a whole crowd of them.
wave_right
rc|They're coming from the right.
rc|Right side, here they come.
wave_front
rc|They're coming right at us.
rc|Straight ahead, lots of them.
wave_rear
rc|They're coming from behind.
rc|They sneaked around. Watch your back.
bridge_tank
rc|They've got a tank with a bridge on it.
rc|Bridge tank at the river. Burn it.
crossing_stopped
rc|No bridge, no crossing. Nice.
rc|They're stuck on the other side.
jet_called
rc|We called in the jet.
rc|The jet's coming, don't ask how.
jet_inbound
r9|It's me up here. Keep low.
r9|Coming in fast. Show me where.
jet_lost
rc|We lost the jet.
rc|The jet went down.
bomber_lost
rc|The bomber's gone.
rc|They shot down the bomber.
oneway_drone
rc|That buzzing is an attack drone. Hide.
rc|Flying bomb coming in. Shoot it.
inf_prisoner
r1|We caught one alive.
r4|He's had enough. We've got a prisoner.
inf_rope
r2|Here, catch the rope.
r7|Hold on to the rope, we'll pull.
inf_rope_got
r7|Got you. You're okay.
r5|He's wet, but he's out.
tank_smoke
r8|Making smoke, backing up.
r3|Smoke's going. Can't see a thing.
inf_no_range
r2|Too far. We need to get closer.
r5|We can't reach that.
inf_no_line
r1|Can't see it from here.
r6|There's a wall in the way.
inf_no_armor
r4|Bullets won't bother that thing.
r3|We need something bigger for that.
inf_floor_clear
r5|Downstairs is clear.
r1|This floor's clear. Up we go.
r6|Nobody left on this floor.
inf_roof_clear
r3|We've got the roof.
r5|The roof is ours. Nice view.
inf_trench_collapsed
r4|The trench fell in on us.
r8|The wall gave way. Dig it out.
inf_tunnel_found
r8|There's a tunnel down here.
r2|Found a way under the street.
army_full
rc|We're full. No more fighters for now.
rc|Too many mouths to feed. That's everyone.
reserve_arrived
rc|More fighters just got here.
rc|Our backup made it.
inf_captured
r3|They've got some of our people.
r6|They took our friends. We want them back.
inf_talks
r2|Our guest likes to talk. Check your map.
r4|He talked. Now we know where they sleep.
inf_freed
r1|Our friends are back with us.
r5|They're free. Somebody get them some water.
field_yougood
hr1|You still with me? You good?
hr2|Okay, done. Can you stand?
hr3|That's the best I can do. You okay?
field_imgood
hr2|I'm good. Go, go, go.
hr3|Yeah, I'm fine. Keep moving.
hr1|Still breathing. Let's go.
"""

COUNTS = dict(inf_select=8, inf_move=8, inf_attack=8, inf_cover=4, inf_dig=5, inf_build=4, inf_garrison=4, inf_retreat=4, inf_contact=6, inf_suppressed=5, inf_mandown=5, inf_medic=4, inf_grenade=4, inf_incoming=4, inf_ammo=3,
              inf_kill=4, inf_reload=3, mg_select=3, at_select=3, at_fire=4, sniper_select=4, mortar_select=3, mortar_fire=4, engineer_select=4, medic_select=4, recon_select=3, drone_launch=4, sf_select=4, tank_select=6, tank_move=5,
              tank_attack=5, tank_hit=4, apc_select=4, arty_select=4, arty_fire=4, heli_select=5, heli_move=4, heli_attack=4, truck_select=4, digger_select=4, unit_ready=2, building_done=2, no_supply=2, no_manpower=1, no_ammo=1,
              base_attacked=2, unit_lost=2, flag_captured=2, flag_lost=2, fob_done=1, fob_lost=2, enemy_armor=2, enemy_air=2, enemy_drone=2, enemy_arty=2, strike_inbound=3, reinforcements=2, supply_dropped=2, tickets_low=2,
              wave_incoming=2, research_done=1, victory=2, defeat=2, battle_start=3,
              # features of the later updates
              silo_found=2, silo_armed=2, silo_destroyed=2, nuke_warning=2, storm_coming=2, storm_over=2, wave_left=2, wave_right=2, wave_front=2, wave_rear=2, bridge_tank=2, crossing_stopped=2, jet_called=2, jet_inbound=2,
              jet_lost=2, bomber_lost=2, oneway_drone=2, inf_prisoner=2, inf_rope=2, inf_rope_got=2, tank_smoke=2, inf_no_range=2, inf_no_line=2, inf_no_armor=2, inf_floor_clear=3, inf_roof_clear=2, inf_trench_collapsed=2,
              inf_tunnel_found=2, army_full=2, reserve_arrived=2,
              # prisoners and first aid
              inf_captured=2, inf_talks=2, inf_freed=2, field_yougood=3, field_imgood=3)
SHOUT = ('inf_contact', 'inf_mandown', 'inf_medic', 'inf_grenade', 'inf_incoming', 'field_yougood', 'field_imgood')        # heard in the open air, not over the radio


def parse(src):
    out, cur = {}, None
    for ln in src.strip().splitlines():
        ln = ln.strip()
        if '|' not in ln:
            cur = ln
            out[cur] = []
        else:
            p = ln.split('|')
            out[cur].append(dict(voice=p[0], text=p[1], say=p[2] if len(p) > 2 else None))
    return out


SCRIPT = {'west': parse(WEST), 'east': parse(EAST), 'rebel': parse(REBEL)}

if __name__ == '__main__':
    seen = {}
    for side, d in SCRIPT.items():
        assert set(d) == set(COUNTS), (side, set(d) ^ set(COUNTS))
        for k, v in d.items():
            assert len(v) == COUNTS[k], (side, k, len(v), COUNTS[k])
            for x in v:
                seen.setdefault(x['text'].lower(), []).append((side, k))
        vs = {x['voice'] for v in d.values() for x in v}
        print(side, sum(map(len, d.values())), 'lines,', len(vs), 'voices', sorted(vs))
    print('repeated texts:', {t: s for t, s in seen.items() if len(s) > 1})
