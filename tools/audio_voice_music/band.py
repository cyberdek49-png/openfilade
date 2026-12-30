"""Instrument definitions for orch.py (all recordings: VSCO 2 Community Edition, CC0)."""
from orch import Inst, Drum

_c = {}
V1 = 'VSCO 1 Percussion/'
_DEF = {
    # name: (folder, file pattern, octave offset or number map, layers, kind, skip)
    'celli': ('Strings/Cello Section/susvib', r'_(?P<n>[A-G]#?)(?P<o>\d)_(?P<v>v\d)', 2, ['v1', 'v3'], 'sus', None),
    'celli_trem': ('Strings/Cello Section/trem', r'_(?P<n>[A-G]#?)(?P<o>\d)_(?P<v>v\d)', 2, ['v1', 'v2'], 'sus', None),
    'celli_spic': ('Strings/Cello Section/spic', r'_(?P<n>[A-G]#?)(?P<o>\d)_(?P<v>v\d)', 2, ['v1', 'v2'], 'short', None),
    'celli_pizz': ('Strings/Cello Section/pizzT', r'_(?P<n>[A-G]#?)(?P<o>\d)_(?P<v>v\d)', 2, ['v1', 'v2'], 'short', None),
    'violas': ('Strings/Viola Section/susvib', r'_(?P<n>[A-G]#?)(?P<o>\d)_(?P<v>v\d)', 2, ['v1', 'v2'], 'sus', None),
    'violas_trem': ('Strings/Viola Section/trem', r'_(?P<n>[A-G]#?)(?P<o>\d)_(?P<v>v\d)', 2, ['v1', 'v2'], 'sus', None),
    'violas_spic': ('Strings/Viola Section/spic', r'_(?P<n>[A-G]#?)(?P<o>\d)_(?P<v>v\d)', 2, ['v1', 'v2'], 'short', None),
    'violins': ('Strings/Violin Section/susVib', r'_(?P<n>[A-G]#?)(?P<o>\d)_(?P<v>v\d)', 2, ['v1', 'v2'], 'sus', None),
    'violins_trem': ('Strings/Violin Section/Trem', r'_(?P<n>[A-G]#?)(?P<o>\d)_(?P<v>v\d)', 2, ['v1', 'v2'], 'sus', None),
    'violins_spic': ('Strings/Violin Section/Spic', r'_(?P<n>[A-G]#?)(?P<o>\d)_(?P<v>v\d)', 2, ['v1', 'v2'], 'short', None),
    'solo_violin': ('Strings/Solo Violin/Arco Vib', r'_(?P<n>[A-G]#?)(?P<o>\d)_(?P<v>[pf])', 1, ['p', 'f'], 'sus', None),
    'bass': ('Strings/Solo Contrabass/SusVib', r'_(?P<n>[A-G]#?)(?P<o>\d)_(?P<v>v\d)', 2, ['v1', 'v3'], 'sus', None),
    'bass_nv': ('Strings/Solo Contrabass/SusNV', r'_(?P<n>[A-G]#?)(?P<o>\d)_(?P<v>v\d)', 2, ['v1', 'v3'], 'sus', None),
    'bass_spic': ('Strings/Solo Contrabass/Spic', r'_(?P<n>[A-G]#?)(?P<o>\d)_(?P<v>v\d)', 2, ['v1', 'v3'], 'short', None),
    'bass_pizz': ('Strings/Solo Contrabass/Pizz', r'_(?P<n>[A-G]#?)(?P<o>\d)_(?P<v>v\d)', 2, ['v1', 'v3'], 'short', None),
    'bass_trem': ('Strings/Solo Contrabass/Trem', r'_(?P<n>[A-G]#?)(?P<o>\d)_(?P<v>v\d)', 2, ['v1', 'v2'], 'sus', None),
    'horn': ('Brass/F Horn/sus', r'_(?P<n>[A-G]#?)(?P<o>\d)_(?P<v>v\d)', 2, ['v1', 'v2', 'v3'], 'sus', '_v4_'),
    'horn_stac': ('Brass/F Horn/stac', r'_(?P<n>[A-G]#?)(?P<o>\d)_(?P<v>v\d)', 2, ['v1', 'v2', 'v3'], 'short', None),
    'tbn': ('Brass/Tenor Trombone/sus', r'_(?P<n>[A-G]#?)(?P<o>\d)_(?P<v>v\d)', 2, ['v1', 'v2', 'v3'], 'sus', None),
    'tbn_stac': ('Brass/Tenor Trombone/stac', r'_(?P<n>[A-G]#?)(?P<o>\d)_(?P<v>v\d)', 2, ['v1', 'v2', 'v3', 'v4'], 'short', None),
    'tbn2': ('Brass/OldTrombone/Sustain', r'_(?P<n>[A-G]#?)(?P<o>\d)_(?P<v>v\d)', 2, ['v1', 'v2', 'v3', 'v4', 'v5'], 'sus', None),
    'tbn2_stac': ('Brass/OldTrombone/Short', r'_(?P<n>[A-G]#?)(?P<o>\d)_(?P<v>v\d)', 2, ['v1', 'v2', 'v3'], 'short', None),
    'tuba': ('Brass/Tuba/sus', r'_(?P<n>[A-G]#?)(?P<o>\d)_(?P<v>v\d)', 2, ['v1', 'v2', 'v3'], 'sus', None),
    'tuba_stac': ('Brass/Tuba/stac', r'_(?P<n>[A-G]#?)(?P<o>\d)_(?P<v>v\d)', 2, ['v1', 'v2'], 'short', None),
    'trumpet': ('Brass/Trumpet/sus', r'_(?P<n>[A-G]#?)(?P<o>\d)_(?P<v>v\d)', 2, ['v1', 'v3'], 'sus', None),
    'trumpet_stac': ('Brass/Trumpet/stac', r'_(?P<n>[A-G]#?)(?P<o>\d)_(?P<v>v\d)', 2, ['v1', 'v2', 'v3'], 'short', None),
    'harp': ('Strings/Harp', r'_(?P<n>[A-G]#?)(?P<o>\d)_(?P<v>[a-z]+)', 1, ['mp', 'mf', 'f'], 'short', None),
    'piano': ('Keys/Upright Piano', r'dyn(?P<v>\d)_rr1_(?P<num>\d+)', lambda k: 108 if k == 44 else 21 + 2 * k, ['1', '2', '3'], 'short', None),
    'piano2': ('Keys/Upright Nr1', r'_(?P<n>[A-G]#?)(?P<o>\d)_(?P<v>pp|mf|f)', 1, ['pp', 'mf', 'f'], 'short', None),
    'organ_ped': ('Keys/Organ/Quiet', r'Pedal[A-Za-z]+_(?P<num>\d+)', lambda k: k - 35, ['q'], 'sus', None),
    'marimba': ('Percussion/Marimba', r'_(?P<n>[A-G]#?)(?P<o>\d)_(?P<v>loud)', 1, ['loud'], 'short', None),
}
_DR = {
    'giant': [(1.0, [V1 + 'drums/other/ethnic/giant/mallet/*_ff_*.wav']), (.8, [V1 + 'drums/other/ethnic/giant/mallet/*_hit_f_*.wav', V1 + 'drums/other/ethnic/giant/mallet/*_ff_*.wav']),
              (.6, [V1 + 'drums/other/ethnic/giant/mallet/*_mf_*.wav']), (.25, [V1 + 'drums/other/ethnic/giant/mallet/*_pp_*.wav'])],
    'giant_stick': [(1.0, [V1 + 'drums/other/ethnic/giant/sticks/*_fff_*.wav', V1 + 'drums/other/ethnic/giant/sticks/*_hit_f_*.wav']), (.65, [V1 + 'drums/other/ethnic/giant/sticks/*_mf_*.wav']),
                    (.4, [V1 + 'drums/other/ethnic/giant/sticks/*_mp_*.wav', V1 + 'drums/other/ethnic/giant/sticks/*_hit_p_*.wav']), (.2, [V1 + 'drums/other/ethnic/giant/sticks/*_pp*.wav'])],
    'giant_hand': [(1.0, [V1 + 'drums/other/ethnic/giant/hand/*_ff_*.wav']), (.8, [V1 + 'drums/other/ethnic/giant/hand/*_hit_f_*.wav']), (.5, [V1 + 'drums/other/ethnic/giant/hand/*_mp_*.wav']),
                   (.25, [V1 + 'drums/other/ethnic/giant/hand/*_pp_*.wav'])],
    'rim': [(1.0, [V1 + 'drums/other/ethnic/giant/EthnicLargeStick_rimshot_*.wav'])],
    'bdrum': [(1.0, [V1 + 'drums/bass/bdrum_fff_*.wav', V1 + 'drums/bass/bdrum3_fff_1.wav']), (.8, [V1 + 'drums/bass/bdrum_ff_1.wav', V1 + 'drums/bass/bdrum_f_*.wav']), (.55, [V1 + 'drums/bass/bdrum_mp_*.wav', V1 + 'drums/bass/bdrum3_mp_1.wav']),
              (.35, [V1 + 'drums/bass/bdrum_p_1.wav', V1 + 'drums/bass/bdrum_pp_*.wav']), (.15, [V1 + 'drums/bass/bdrum_ppp_*.wav'])],
    'bdrum_mute': [(1.0, [V1 + 'drums/bass/bdrum_muted_fff_*.wav']), (.8, [V1 + 'drums/bass/bdrum_muted_ff_1.wav']), (.55, [V1 + 'drums/bass/bdrum_muted_m*.wav']), (.3, [V1 + 'drums/bass/bdrum_muted_pp_*.wav'])],
    'bdrum_roll': [(.6, [V1 + 'drums/bass/bdrum_roll1.wav']), (.9, [V1 + 'drums/bass/bdrum_roll_long1.wav']), (.3, [V1 + 'drums/bass/bdrum_roll_quieter.wav'])],
    'tenor': [(1.0, [V1 + 'drums/tenor/tenor_lower/tenor_fff_*.wav']), (.8, [V1 + 'drums/tenor/tenor_lower/tenor_ff_*.wav']), (.65, [V1 + 'drums/tenor/tenor_lower/tenor_f_*.wav']), (.45, [V1 + 'drums/tenor/tenor_lower/tenor_mf_*.wav']),
              (.2, [V1 + 'drums/tenor/tenor_lower/tenor_pp_*.wav'])],
    'snare': [(1.0, [V1 + 'drums/snare/drum1/snare1_fff_*.wav']), (.85, [V1 + 'drums/snare/drum1/snare1_ff_*.wav']), (.7, [V1 + 'drums/snare/drum1/snare1_f_*.wav']), (.5, [V1 + 'drums/snare/drum1/snare1_mp_?.wav']),
              (.35, [V1 + 'drums/snare/drum1/snare1_p_1.wav', V1 + 'drums/snare/drum1/snare1_pp_1.wav']), (.2, [V1 + 'drums/snare/drum1/snare1_ppp_*.wav']), (.08, [V1 + 'drums/snare/drum1/snare1_pppp_*.wav'])],
    'snare_field': [(1.0, [V1 + 'drums/snare/drum3_marching/snare3_fff_1.wav']), (.75, [V1 + 'drums/snare/drum3_marching/snare3_f_*.wav']), (.5, [V1 + 'drums/snare/drum3_marching/snare3_mp_1.wav']),
                    (.35, [V1 + 'drums/snare/drum3_marching/snare3_p_*.wav']), (.2, [V1 + 'drums/snare/drum3_marching/snare3_pp_*.wav']), (.1, [V1 + 'drums/snare/drum3_marching/snare3_ppp_*.wav'])],
    'anvil': [(1.0, ['Percussion/Anvil_Hit1_v3_Sum.wav']), (.6, ['Percussion/Anvil_Hit1_v2_Sum.wav']), (.3, ['Percussion/Anvil_Hit1_v1_Sum.wav'])],
    'brake': [(1.0, ['Percussion/BrakeDrum1_Hammer_v3_Sum.wav', V1 + 'varMetal/various/brake_fff*.wav']), (.6, ['Percussion/BrakeDrum1_Hammer_v2_Sum.wav', V1 + 'varMetal/various/brake_mf_1.wav']),
              (.3, ['Percussion/BrakeDrum1_Hammer_v1_Sum.wav', V1 + 'varMetal/various/brake_mp.wav'])],
    'gong': [(1.0, [V1 + 'varMetal/Gong/gong_hit_fff.wav']), (.8, [V1 + 'varMetal/Gong/gong_hit_ff.wav']), (.6, [V1 + 'varMetal/Gong/gong_hit_f.wav', V1 + 'varMetal/Gong/gong_hit_mf*.wav']), (.35, [V1 + 'varMetal/Gong/gong_hit_mp*.wav']),
             (.15, [V1 + 'varMetal/Gong/gong_hit_p.wav', V1 + 'varMetal/Gong/gong_hit_pp.wav'])],
    'gong_scrape': [(.5, [V1 + 'varMetal/Gong/gong_scrape_*.wav'])],
    'cym_bow': [(.5, ['Percussion/susCymb1-bow-*.wav'])],
    'cym_scrape': [(.5, ['Percussion/susCymb1-scrape*_v1.wav', V1 + 'varMetal/Cymbals/susp/susp_FX_scrape_?.wav'])],
    'cym_swell': [(1.0, ['Percussion/susCymb1-cresc-Long_v1.wav']), (.6, ['Percussion/susCymb1-cresc-Median_v1.wav']), (.3, ['Percussion/susCymb1-cresc-Short_v1.wav'])],
    'cym_hit': [(1.0, ['Percussion/susCymb1-hit_fff_*.wav']), (.7, ['Percussion/susCymb1-hit_f_*.wav']), (.4, ['Percussion/susCymb1-hit_mp_*.wav']), (.15, ['Percussion/susCymb1-hit_pp_*.wav'])],
    'crash': [(1.0, [V1 + 'varMetal/Cymbals/clash/crash_hit_fff_loose*.wav']), (.7, [V1 + 'varMetal/Cymbals/clash/crash_hit_ff_loose.wav']), (.3, [V1 + 'varMetal/Cymbals/clash/crash_hit_mp_loose.wav'])],
    'metal': [(.8, ['Miscellania Raw/Misc 1/metal_hit*.wav'])],
    'chain': [(.6, ['Miscellania Raw/Misc 1/chain_grind.wav', 'Miscellania Raw/Misc 1/chaingrindLoop.wav'])],
    'alien': [(.5, ['Percussion/alien*.wav'])],
    'rub': [(.5, ['Percussion/bassdrum_rub*_v1.wav'])],
    'claves': [(.8, ['Percussion/Claves1_Hit_v3_*.wav']), (.4, ['Percussion/Claves1_Hit_v2_*.wav']), (.2, ['Percussion/Claves1_Hit_v1_*.wav'])],
    'logdrum': [(.9, ['Percussion/LogDrumLo_MedM_v3_*.wav']), (.5, ['Percussion/LogDrumLo_MedM_v2_*.wav']), (.2, ['Percussion/LogDrumLo_MedM_v1_*.wav'])],
    'frame': [(.7, ['Miscellania Raw/Misc 2/rtomtom_frame2.wav'])],
}
TIMP = {n: {'hit': [(1.0, [f'Percussion/Timpani/Timpani{n}_Hit_v4_*.wav', f'Percussion/Timpani/Timpani{n}_Hit_v3_*.wav'][:1 if n > 1 else 2]), (.6, [f'Percussion/Timpani/Timpani{n}_Hit_v3_*.wav']), (.25, [f'Percussion/Timpani/Timpani{n}_Hit_v1_*.wav'])],
            'roll': [(1.0, [f'Percussion/Timpani/Rolls/Timpani{n}_Roll_v5_*.wav', f'Percussion/Timpani/Rolls/Timpani{n}_Roll_v4_*.wav']), (.4, [f'Percussion/Timpani/Rolls/Timpani{n}_Roll_v3_*.wav'])]} for n in range(1, 6)}


def inst(name):
    if name not in _c:
        _c[name] = Inst(*_DEF[name][:2], _DEF[name][2], _DEF[name][3], _DEF[name][4], _DEF[name][5])
    return _c[name]


def drum(name):
    k = 'd:' + name
    if k not in _c:
        if name.startswith('timp'):
            n, w = int(name[4]), name[6:]
            _c[k] = Drum(TIMP[n][w])
        else:
            _c[k] = Drum(_DR[name])
    return _c[k]
