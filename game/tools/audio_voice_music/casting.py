"""Who speaks. All voices are synthetic: blends of Kokoro v1.0 voice packs (Apache-2.0), some with an
accent applied to the phonemes. No real person is imitated.

blend   Kokoro voice pack mix ('name:t' only timbre, 'name:p' only prosody)
g2p     dictionary: us / gb / east (rhotic with British o)
accent  phoneme rewrite from accent.py
speed   basic speaking rate; urgent lines run faster
size    playback resampling factor: <1 = bigger body and lower voice, >1 = smaller, higher
semis   pitch offset inside the network; rng widens or narrows the melody; energy = vocal effort inside the network
donor   shouted reference that supplies rhythm and melody of urgent lines; hot = their median pitch in Hz
soft    low, close voice (scouts, snipers)
"""


def V(blend, g2p='us', accent=None, speed=1.0, size=1.0, semis=0.0, rng=1.2, energy=.8, donor='puck', hot=180, sex='m', row=None, soft=False):
    return dict(blend=blend, g2p=g2p, accent=accent, speed=speed, size=size, semis=semis, rng=rng, energy=energy, donor=donor, hot=hot, sex=sex, row=row, soft=soft)


CAST = {
    # ---------------------------------------------------------------- west
    'w1': V('am_michael', donor='michael', hot=182),
    'w2': V({'am_fenrir': .65, 'am_eric': .35}, speed=1.02, donor='fenrir', hot=190),
    'w3': V({'am_onyx': .6, 'am_adam': .4}, speed=1.04, donor='michael', hot=172),
    'w4': V({'am_puck': .6, 'am_liam': .4}, speed=1.0, donor='puck', hot=198),
    'w5': V({'bm_george': .6, 'bm_daniel': .4}, 'gb', speed=1.02, donor='george', hot=178),
    'w6': V({'af_sarah': .6, 'af_river': .4}, speed=1.0, donor='sarah', hot=268, sex='f'),
    'w7': V({'bf_emma': .65, 'bf_isabella': .35}, 'gb', speed=1.02, donor='sarah', hot=278, sex='f'),
    'w8': V({'am_adam': .5, 'bm_daniel': .5}, 'gb', speed=1.03, size=.965, donor='puck', hot=170),
    'w9': V({'bm_lewis': .55, 'bm_daniel': .45}, 'gb', speed=1.05, size=.98, donor='george', hot=170),
    'w10': V('am_echo', speed=1.04, donor='puck', hot=182),
    'w11': V({'af_kore': .6, 'af_nova': .4}, speed=1.03, donor='sarah', hot=262, sex='f'),
    'wq': V({'am_onyx': .5, 'am_echo': .5}, speed=.95, size=.98, semis=-.5, rng=.95, energy=-.6, soft=True),
    'wq2': V({'bm_lewis': .6, 'bm_fable': .4}, 'gb', speed=.97, semis=-.5, rng=.95, energy=-.6, soft=True),
    'wc': V({'af_heart': .55, 'af_bella': .45}, speed=1.0, donor='sarah', hot=245, sex='f', rng=1.1),
    # ---------------------------------------------------------------- east
    'e1': V({'am_onyx': .5, 'im_nicola': .5}, 'east', accent='slavic', speed=1.04, size=.98, donor='michael', hot=172),
    'e2': V('im_nicola', 'east', 'slavic', speed=1.05, donor='puck', hot=192),
    'e3': V({'bm_fable': .5, 'im_nicola': .5}, 'east', accent='slavic', speed=1.06, size=1.01, donor='puck', hot=196),
    'e4': V({'bm_lewis': .6, 'im_nicola': .4}, 'east', accent='slavic', speed=1.06, size=.95, donor='michael', hot=162),
    'e5': V({'am_adam': .55, 'im_nicola': .45}, 'east', accent='slavic', speed=1.04, donor='fenrir', hot=182),
    'e6': V({'em_alex': .6, 'im_nicola': .4}, 'east', accent='slavic', speed=1.06, donor='puck', hot=202),
    'e7': V({'if_sara': .65, 'af_kore': .35}, 'east', accent='slavic', speed=1.05, donor='sarah', hot=268, sex='f'),
    'e8': V({'am_onyx': .35, 'bm_george': .3, 'im_nicola': .35}, 'east', accent='slavic', speed=1.02, size=.94, donor='fenrir', hot=160),
    'e9': V({'am_echo:t': 1, 'im_nicola:p': 1}, 'east', accent='slavic', speed=1.07, donor='puck', hot=186),
    'eq': V({'am_echo': .4, 'im_nicola': .6}, 'east', accent='slavic', speed=.97, size=.97, semis=-.5, rng=.95, energy=-.6, soft=True),
    'ec': V({'am_onyx': .6, 'im_nicola': .4}, 'east', accent='slavic', speed=.98, size=.955, donor='michael', hot=150, rng=1.15),
    # ---------------------------------------------------------------- rebel
    'r1': V({'am_liam': .75, 'am_puck': .25}, speed=1.05, donor='liam', hot=192),
    'r2': V({'am_liam': .45, 'em_alex': .55}, speed=1.06, size=1.02, donor='puck', hot=205),
    'r3': V({'am_fenrir': .55, 'am_onyx': .45}, speed=1.03, size=.96, donor='fenrir', hot=172),
    'r4': V({'pm_santa': .5, 'am_michael': .5}, speed=1.05, size=1.0, donor='santa', hot=184),
    'r5': V({'hm_omega': .55, 'am_eric': .45}, speed=1.05, donor='liam', hot=190),
    'r6': V({'af_nova': .5, 'bf_isabella': .5}, speed=1.04, size=.98, donor='sarah', hot=265, sex='f'),
    'r7': V({'bm_fable': .6, 'am_puck': .4}, 'gb', speed=1.05, donor='puck', hot=188),
    'r8': V({'am_santa': .55, 'bm_george': .45}, speed=1.03, size=.95, donor='santa', hot=165),
    'r9': V({'hm_psi': .6, 'am_eric': .4}, speed=1.06, donor='liam', hot=190),
    'rq': V({'af_sky': .5, 'af_aoede': .5}, speed=1.0, size=.98, semis=-.4, rng=1.0, energy=-.4, soft=True, donor='sarah', hot=250, sex='f'),
    'rc': V({'am_fenrir': .45, 'bm_fable': .25, 'am_onyx': .3}, speed=1.01, size=.97, donor='michael', hot=165, rng=1.2),
}

# open-field shouts. direct = Pocket TTS (CC-BY-4.0) speaking with a shouted synthetic reference;
# over = rhythm and melody of such a shout performed by an accented Kokoro voice (native.follow)
SHOUTERS = {
    'sw1': dict(mode='direct', ref='fenrir', f0=(180, 350)),
    'sw2': dict(mode='direct', ref='michael', f0=(170, 345)),
    'sw3': dict(mode='direct', ref='puck', f0=(180, 350)),
    'sw4': dict(mode='direct', ref='george', f0=(165, 345)),
    'se1': dict(mode='over', ref='fenrir', hot=228, base='e5'),
    'se2': dict(mode='over', ref='puck', hot=248, base='e6'),
    'se3': dict(mode='over', ref='michael', hot=222, base='e1'),
    'sr1': dict(mode='direct', ref='liam', f0=(180, 355)),
    'sr2': dict(mode='direct', ref='santa', f0=(170, 350)),
    'sr3': dict(mode='direct', ref='sarah', f0=(230, 470)),
    'sr4': dict(mode='direct', ref='puck', f0=(180, 350)),
    # close = not shouted: the medic and the man he has just patched up, one step apart and out of breath (real breaths, radiofx.breathe)
    'hw1': dict(mode='direct', ref='c_michael', f0=(95, 215), close='m'),
    'hw2': dict(mode='direct', ref='c_fenrir', f0=(95, 215), close='m'),
    'hw3': dict(mode='direct', ref='c_puck', f0=(100, 225), close='m'),
    'he1': dict(mode='over', ref='c_michael', hot=138, base='e1', close='m'),
    'he2': dict(mode='over', ref='c_puck', hot=156, base='e6', close='m'),
    'he3': dict(mode='over', ref='c_fenrir', hot=146, base='e5', close='m'),
    'hr1': dict(mode='direct', ref='c_liam', f0=(100, 225), close='m'),
    'hr2': dict(mode='direct', ref='c_santa', f0=(90, 210), close='m'),
    'hr3': dict(mode='direct', ref='c_sarah', f0=(165, 330), close='f'),
}

# calm lines with a mood of their own: push = under pressure (0..1), the rest as in V()
MOODS = {'inf_captured': dict(push=.6), 'inf_talks': dict(semis=.9, rng=1.15, speed=1.03), 'inf_freed': dict(semis=-.3, rng=1.12, speed=.95)}

# microphone background by line id
BEDS = {'tank_select': 'tank', 'tank_move': 'tank', 'tank_attack': 'tank', 'tank_hit': 'tank', 'tank_smoke': 'tank', 'apc_select': 'apc', 'heli_select': 'heli', 'heli_move': 'heli', 'heli_attack': 'heli',
        'truck_select': 'truck', 'digger_select': 'truck'}

COMMAND = {'unit_ready', 'building_done', 'no_supply', 'no_manpower', 'no_ammo', 'base_attacked', 'unit_lost', 'flag_captured', 'flag_lost', 'fob_done', 'fob_lost', 'enemy_armor', 'enemy_air', 'enemy_drone', 'enemy_arty', 'strike_inbound',
           'reinforcements', 'supply_dropped', 'tickets_low', 'wave_incoming', 'research_done', 'victory', 'defeat', 'battle_start',
           'silo_found', 'silo_armed', 'silo_destroyed', 'nuke_warning', 'storm_coming', 'storm_over', 'wave_left', 'wave_right', 'wave_front', 'wave_rear', 'bridge_tank', 'crossing_stopped', 'jet_called', 'jet_lost', 'bomber_lost',
           'oneway_drone', 'army_full', 'reserve_arrived'}

# lines that are needed together share a file, because the engine decodes a file as a whole
GROUPS = {
    'infantry': 'inf_select inf_move inf_attack inf_cover inf_dig inf_build inf_garrison inf_retreat',
    'field': 'inf_contact inf_suppressed inf_mandown inf_medic inf_grenade inf_incoming inf_ammo inf_kill inf_reload inf_prisoner inf_rope inf_rope_got inf_no_range inf_no_line inf_no_armor inf_floor_clear inf_roof_clear inf_trench_collapsed inf_tunnel_found field_yougood field_imgood',
    'support': 'mg_select at_select at_fire sniper_select mortar_select mortar_fire engineer_select medic_select recon_select drone_launch sf_select',
    'vehicles': 'tank_select tank_move tank_attack tank_hit tank_smoke apc_select arty_select arty_fire truck_select digger_select heli_select heli_move heli_attack jet_inbound',
    'command': 'battle_start unit_ready building_done no_supply no_manpower no_ammo base_attacked unit_lost flag_captured flag_lost fob_done fob_lost enemy_armor enemy_air enemy_drone enemy_arty strike_inbound reinforcements supply_dropped tickets_low wave_incoming research_done victory defeat',
    'alerts': 'silo_found silo_armed silo_destroyed nuke_warning storm_coming storm_over wave_left wave_right wave_front wave_rear bridge_tank crossing_stopped jet_called jet_lost bomber_lost oneway_drone army_full reserve_arrived inf_captured inf_talks inf_freed',
}
