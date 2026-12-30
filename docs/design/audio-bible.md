# OpenFilade audio bible
Setting: modern conventional war seen from above in an isometric RTS: villages, tower blocks, fields, snow, desert. Tone: grounded, heavy, cinematic; explosions are
bigger than life, small arms are crisp. No sci-fi, no arcade bleeps. Reference mood: war-documentary realism with Hollywood explosions.
Licence rule: project is GPL-3.0-or-later. Accept CC0, public domain, CC-BY, CC-BY-SA, GPL-2+/GPL-3, BSD, MIT. Never NC, ND, "unknown", or ripped commercial audio.
Every file: source URL/package, author, licence recorded. Format MP3 44.1 kHz; SFX/voice mono; music stereo 128-160 kbps; ambience loops stereo 112 kbps.
Paths: assets/audio/sfx/<id>.mp3 (variants <id>_1.mp3 ...), assets/audio/voice/<side>/<id>_<n>.mp3, assets/audio/music/<id>.mp3

## SFX ids  (xN = number of variants)
Weapons single shots (short, tail <=0.9 s, so they can be fired at rpm): rifle_west x4, rifle_east x4, rifle_rebel x3, carbine x3, mg_shot x4, hmg_shot x3 (.50 cal), marksman x3, sniper x3,
pistol x2, autocannon25 x3, autocannon35 x3 (AA twin), heli_gun30 x3, gatling_brrt x2 (A-10 burst 1.5-2.5 s), rpg_launch x3, atgm_launch x2, manpads_launch x2, mortar_fire x3, tank_cannon x4,
howitzer_fire x3, rocket_salvo x4 (one rocket leaving a truck launcher), scud_launch x1 (6-10 s), smoke_pop x2, grenade_throw x2, flare_pop x1
Impacts: bullet_dirt x5, bullet_wall x4, bullet_metal x4, bullet_wood x3, bullet_snap x5 (supersonic crack passing by), ricochet x4, shell_incoming x3 (falling whistle/roar 1-2 s), armor_clang x3
Explosions (big, layered, long natural tails): expl_grenade x4, expl_mortar x4, expl_rocket x4, expl_tank_he x4, expl_howitzer x4, expl_airburst x2, expl_mine x2, expl_drone x3, expl_vehicle x4,
expl_cookoff x2 (ammunition cooking off 3-5 s of bangs), expl_bomb x3 (500 kg bomb), expl_thermobaric x2, expl_scud x1, expl_far x5 (distant rumbles)
Destruction: collapse_big x3 (building falls 3-6 s), collapse_small x3, wall_break x3, glass_break x3, wood_break x3, tree_fall x2, debris_rain x3
Loops (seamless, 3-10 s): engine_tank_idle, engine_tank_move, engine_ifv_move, tracks, engine_truck, engine_light, engine_digger, hydraulics, heli_loop, heli_heavy_loop, jet_loop, drone_buzz, fire_loop,
fire_big_loop, turret_loop, march_grass, march_road
One-shots: jet_flyby x3, truck_brake x1, hatch x2, dig x5 (shovel in soil), build_hammer x4, build_complete x1, crate_drop x2, parachute x1, rope_throw x1, bandage x2, reload x4, bolt x2,
step_grass x6, step_hard x6, body_fall x4, pain x8 (male), death x8 (male), wounded_cry x6 (male, calling out in pain)
UI (quiet, tactile, military-equipment feel): ui_hover, ui_click, ui_tab, ui_confirm, ui_deny, ui_place, ui_sell, ui_ready, ui_alert, ui_ping, ui_radio_on, ui_radio_off, ui_pause, ui_resume, flag_taken, flag_lost, ticket_low, supply_in, sting_victory, sting_defeat
Ambience loops (20-45 s): amb_field (wind in grass, birds), amb_winter (cold wind), amb_desert (dry wind), amb_forest, amb_town (light wind, distant), amb_river, amb_battle_far (distant artillery and small arms), amb_night

## Mix
Measured: 60 s of a real battle between two computer generals, rendered offline. `node tools/test/audio.test.mjs` repeats the single checks, `tools/audio.html` plays the scenes.
| What | Ours |
|---|---|
| Loudness | -16 to -17 LUFS over all (every battle is different), range 8-10 LU. Median -18, loudest 0.4 s -11. Peaks stop at -1.8 dBFS, no clipped sample, no silence. Crest factor 15.4-16.6 dB (reference 16.0) |
| Spectrum, share of the whole | 20-60 Hz -5 dB, 60-120 -8, 120-250 -9.5, 250-500 -8, 0.5-1 kHz -9, 1-2 kHz -11, 2-4 kHz -13, 4-8 kHz -19, 8-16 kHz -27 |
| Width | wider than the reference on purpose (full stereo): side signal 10 dB under the middle, correlation 0.86 |
| Left to right | a rifle at the edge of the picture 6-7 dB, a shell 4 dB louder on its side |
| Flash to bang | 60 m 0.46 s, 150 m 0.63 s, 300 m 1.0 s, 500 m 1.6 s, 800 m 2.4 s |
| Radio | 3 dB over the battle; while headquarters speaks the battle steps back by 5-6 dB |
