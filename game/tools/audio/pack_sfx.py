"""Last step: all finished takes -> one stereo MP3 per sound, the index of the game (assets/audio/sfx.json), the manifest and the credits.

    python -I pack_sfx.py            pack every sound that has finished takes
    python -I pack_sfx.py 'rifle'    only these ids (the index, the manifest and the credits are written again for all)
    python -I pack_sfx.py --check    only the licence check, nothing is written
OPENFILADE_SFX_OUT=<folder> writes everything into another folder (for a rehearsal)."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
CHECK = '--check' in sys.argv; sys.argv = [a for a in sys.argv if a != '--check']
from out import *
ORDER = """rifle_west rifle_east rifle_rebel carbine mg_shot hmg_shot marksman sniper pistol autocannon25 autocannon35 heli_gun30 gatling_brrt rpg_launch atgm_launch manpads_launch mortar_fire tank_cannon howitzer_fire rocket_salvo scud_launch smoke_launcher smoke_pop grenade_throw flare_pop far_rifle far_mg far_sniper far_cannon
bullet_dirt bullet_wall bullet_metal bullet_wood bullet_water bullet_snap ricochet shell_incoming armor_clang tracer_burn
expl_grenade expl_mortar expl_rocket expl_tank_he expl_howitzer expl_airburst expl_mine expl_drone expl_vehicle expl_cookoff expl_bomb expl_thermobaric expl_scud expl_far expl_water napalm expl_nuke nuke_shock
collapse_big collapse_small collapse_floor collapse_tower wall_break glass_break wood_break tree_fall debris_rain
engine_tank_idle engine_tank_move engine_ifv_move tracks engine_truck engine_light engine_digger hydraulics turret_loop heli_loop heli_heavy_loop jet_loop drone_buzz oneway_loop fire_loop fire_big_loop march_grass march_road nuke_siren
jet_flyby truck_brake hatch dig build_hammer build_complete crate_drop parachute rope_throw bandage reload bolt step_grass step_hard body_fall pain death wounded_cry
ui_hover ui_click ui_tab ui_confirm ui_deny ui_place ui_sell ui_ready ui_alert ui_ping ui_radio_on ui_radio_off ui_pause ui_resume flag_taken flag_lost ticket_low supply_in sting_victory sting_defeat
amb_field amb_winter amb_desert amb_forest amb_town amb_river amb_battle_far amb_night sandstorm_loop""".split()
DB = json.load(open(HERE + '/sources.json')); RX = [(re.compile(s['match']), s) for s in DB['sources']]
def source(path):
    for m, s in RX:
        if m.search(path): return s
    raise SystemExit(f'no entry in sources.json for {path}')
# from free to strict; a sound is published under the strictest licence of its recordings
RANK = ['Public domain', 'CC0-1.0', 'MIT', 'CC-BY-3.0', 'CC-BY', 'CC-BY-4.0', 'CC-BY-SA-3.0', 'CC-BY-SA-4.0', 'GPL-2.0-or-later', 'GPL-3.0-or-later']
NAME = {'Public domain': 'Public domain', 'CC0-1.0': 'CC0 1.0 (public domain dedication)', 'MIT': 'MIT License', 'CC-BY-3.0': 'Creative Commons Attribution 3.0', 'CC-BY': 'Creative Commons Attribution (3.0 or 4.0, as stated on the page of the recording)', 'CC-BY-4.0': 'Creative Commons Attribution 4.0', 'CC-BY-SA-3.0': 'Creative Commons Attribution-ShareAlike 3.0', 'CC-BY-SA-4.0': 'Creative Commons Attribution-ShareAlike 4.0', 'GPL-2.0-or-later': 'GNU General Public License, version 2 or later', 'GPL-3.0-or-later': 'GNU General Public License, version 3 or later'}
LINK = {'Public domain': 'https://creativecommons.org/publicdomain/mark/1.0/', 'CC0-1.0': 'https://creativecommons.org/publicdomain/zero/1.0/', 'MIT': 'https://opensource.org/license/mit', 'CC-BY-3.0': 'https://creativecommons.org/licenses/by/3.0/', 'CC-BY': 'https://creativecommons.org/licenses/by/3.0/', 'CC-BY-4.0': 'https://creativecommons.org/licenses/by/4.0/', 'CC-BY-SA-3.0': 'https://creativecommons.org/licenses/by-sa/3.0/', 'CC-BY-SA-4.0': 'https://creativecommons.org/licenses/by-sa/4.0/', 'GPL-2.0-or-later': 'https://www.gnu.org/licenses/old-licenses/gpl-2.0.html', 'GPL-3.0-or-later': 'https://www.gnu.org/licenses/gpl-3.0.html'}
def takes_of(id): return sorted((json.load(open(f)) for f in glob.glob(f'{REC}{id}_*.json') if re.fullmatch(re.escape(id) + r'_\d+', os.path.basename(f)[:-5])), key=lambda r: r['k'])
def licence(paths):
    """licence of a mix of recordings; None when they must not be mixed (share-alike 3.0 with the GPL)"""
    L = {source(p)['license'] for p in paths}
    if 'CC-BY-SA-3.0' in L and any(l.startswith('GPL') for l in L): return None
    if 'CC-BY-SA-3.0' in L and 'CC-BY-SA-4.0' in L: return 'CC-BY-SA-4.0'
    return max(L, key=RANK.index) if L else 'CC0-1.0'
def check():
    bad = []
    for id in ORDER:
        R = takes_of(id)
        for r in R:
            if licence(r['src']) is None: bad.append(f"{id}_{r['k']}"); print('LICENCE', bad[-1], [p.split('/')[-1] + ' ' + source(p)['license'] for p in r['src'] if source(p)['license'].startswith(('GPL', 'CC-BY-SA'))])
    have = {os.path.basename(f)[:-5].rsplit('_', 1)[0] for f in glob.glob(REC + '*.json')}; print('no takes yet:', ' '.join(i for i in ORDER if i not in have) or '-', '| not in the list:', ' '.join(sorted(have - set(ORDER))) or '-'); return bad
def top(tags):
    for a, _ in tags:
        if a not in ('Sound effect', 'Outside, rural or natural', 'Outside, urban or manmade', 'Inside, small room', 'Inside, large room or hall', 'Echo', 'Silence'): return a
    return tags[0][0] if tags else ''
def main():
    bad = check()
    if CHECK: return
    if bad: raise SystemExit('mixes that must not be published: ' + ' '.join(bad))
    cache = WORK + 'packed.json'; P = json.load(open(cache)) if os.path.exists(cache) else {}; ix = {}; man = []; used = {}
    for id in ORDER:
        R = takes_of(id)
        if not R: continue
        stamp = [SFX] + [os.path.getmtime(f"{TAKE}{id}_{r['k']}.npy") for r in R]
        if (want(id) and ONLY) or P.get(id, {}).get('stamp') != stamp or not os.path.exists(f'{SFX}/{id}.mp3'): e, m = pack(id); P[id] = dict(stamp=stamp, e=e, m=m); json.dump(P, open(cache, 'w')); print(f"{id:18s} {m['takes']:2d} takes {m['dur']:6.2f}s {m['bytes'] / 1e3:6.0f} kB  peak {m['peak']}", flush=True)
        e, m = P[id]['e'], P[id]['m']; ix[id] = e; S = {}
        for p in m['src']: s = source(p); S.setdefault((s['title'], s['author'], s['license'], s['url']), s); used.setdefault((s['title'], s['author'], s['license'], s['url'], s.get('note', '')), set()).add(id)
        per = [licence(r['src']) for r in R]; L = sorted(set(per), key=RANK.index)
        man.append(dict(id=id, file=id + '.mp3', kind=m['kind'], loop=m['loop'], dur=m['dur'], takes=m['takes'], lufs=m['lufs'], peak=m['peak'], bytes=m['bytes'], source=[f'{t} <{u}>' for t, _, _, u in S], author=sorted({a for _, a, _, _ in S}), license=L[0] if len(L) == 1 else {l: [i + 1 for i, q in enumerate(per) if q == l] for l in L}, inputs=sorted({s['license'] for s in S.values()}, key=RANK.index), method=m['method'], tag=max(((top(t), t[0][1] if t else 0) for t in m['tags']), key=lambda q: sum(top(t) == q[0] for t in m['tags']))[0], tags=[top(t) for t in m['tags']]))
    base = os.path.dirname(SFX) if os.path.basename(SFX) == 'sfx' else SFX; json.dump(dict(rate=SR, sounds=ix), open(base + '/sfx.json', 'w'), separators=(',', ':')); json.dump(man, open(SFX + '/manifest.json', 'w'), indent=1, ensure_ascii=False)
    o = ['# Sound effects: credits', '', 'Every sound effect of OpenFilade is made from recordings; nothing is generated by oscillators or noise generators. The recordings were cut, layered, filtered, slowed down or sped up, compressed and placed in stereo by the scripts in `tools/audio/` (`sources.json` has the exact file of every recording, `manifest.json` in this folder the licence of every sound). Thank you to everybody who recorded and shared them.', '',
         'A sound that mixes several recordings is published under the strictest licence of its parts (field `license` in `manifest.json`); all of them can be used together with the GPL-3.0-or-later code of the game.', '']
    for l in RANK:
        G = sorted(k for k in used if k[2] == l)
        if not G: continue
        o += [f'## {NAME[l]}', '', LINK[l], '']
        for t, a, _, u, n in G: ids = sorted(used[(t, a, l, u, n)], key=ORDER.index); o.append(f"- **{t}** by {a}, <{u}>" + (f' ({n})' if n else '') + '. Used in: ' + (', '.join(ids) if len(ids) <= 14 else f'{len(ids)} sounds, among them ' + ', '.join(ids[:12])) + '.')
        o.append('')
    open(SFX + '/CREDITS.md', 'w').write('\n'.join(o)); T = sum(m['takes'] for m in man); B = sum(m['bytes'] for m in man); c = {}
    for m in man: k = m['license'] if isinstance(m['license'], str) else max(m['license'], key=RANK.index); c[k] = c.get(k, 0) + 1
    print(f"{len(man)} sounds, {T} takes, {B / 1e6:.1f} MB, methods {dict((k, sum(m['method'] == k for m in man)) for k in ('recorded', 'mixed', 'dsp'))}, licences {c}")
if __name__ == '__main__': main()
