# Do all tests pass?

**No.** 78 pass, 19 fail. What the failed ones have said lies in [log](log).

Checked 31 December 2026, 09:50 UTC, [this state of the source](https://github.com/cyberdek49-png/openfilade/tree/f9a2ce03733e8606fa2ffa9f87b7bcde7da0c962), [the run](https://github.com/cyberdek49-png/openfilade/actions/runs/52938030696). The same on your computer: `npm test` in the folder `game`.

| Test | Result | Checks | Seconds |
|---|---|---|---|
| again | passes | 11 ok, 0 failed | 371 |
| ai | passes | passed | 14 |
| air | passes | 401 ok, 0 failed | 19 |
| allies_free | passes | 41 ok, 0 failed | 172 |
| audio | passes | passed | 138 |
| badline | passes | 3 ok, 0 failed | 2 |
| below | passes | 23 ok, 0 failed | 3 |
| bplan | passes | passed | 7 |
| brief | passes | 23 ok, 0 failed | 3 |
| build | passes | 594 ok, 0 failed | 31 |
| bundle | passes | 5 ok, 0 failed | 1 |
| campaign | passes | 20 ok, 0 failed | 6 |
| card | passes | 26 ok, 0 failed | 10 |
| charts_free | passes | 26 ok, 0 failed | 278 |
| cliffs | passes | 46 ok, 0 failed | 9 |
| clock_free | passes | 27 ok, 0 failed | 277 |
| comments | passes | passed | 0 |
| core | passes | 10 ok, 0 failed | 7 |
| crowdlab | passes | 97 ok, 0 failed | 251 |
| defend | passes | 103 ok, 0 failed | 11 |
| depot | passes | 17 ok, 0 failed | 24 |
| directlab | passes | 30 ok, 0 failed | 10 |
| doors | passes | 5 ok, 0 failed | 4 |
| drills | passes | 90 ok, 0 failed | 23 |
| engines | passes | 14 ok, 0 failed | 633 |
| far | passes | passed | 7 |
| firefox | passes | 9 ok, 0 failed | 326 |
| firsttime | passes | 35 ok, 0 failed | 160 |
| foreign | passes | 30 ok, 0 failed | 10 |
| fx | passes | 27 ok, 0 failed | 8 |
| game | passes | 25 ok, 0 failed | 6 |
| grid | passes | 27 ok, 0 failed | 0 |
| halls | passes | 29 ok, 0 failed | 11 |
| hand | passes | 64 ok, 0 failed | 5 |
| late_free | passes | 23 ok, 0 failed | 290 |
| lessons | passes | 146 ok, 0 failed | 25 |
| maps | passes | 3478 ok, 0 failed | 73 |
| mapspick | passes | 1536 ok, 0 failed | 6 |
| mass | passes | 500 ok, 0 failed | 38 |
| menu_hd_a | passes | passed | 20 |
| menu_hd_b | passes | passed | 23 |
| menu_hd_c | passes | passed | 24 |
| menu_hd_d | passes | passed | 97 |
| menu_online_wide_a | passes | passed | 51 |
| menu_press | passes | passed | 253 |
| menu_small | passes | passed | 183 |
| menu_use | passes | passed | 42 |
| menu_wide_a | passes | passed | 40 |
| menu_wide_b | passes | passed | 45 |
| menu_wide_c | passes | passed | 46 |
| menu_wide_d | passes | passed | 98 |
| menu_wide_e | passes | passed | 105 |
| modes | passes | 51 ok, 0 failed | 6 |
| nav | passes | 31 ok, 0 failed | 1 |
| net | passes | 66 ok, 0 failed | 76 |
| netlab | passes | 31 ok, 0 failed | 16 |
| orders | passes | 42 ok, 0 failed | 2 |
| pace | passes | 31 ok, 0 failed | 0 |
| page | passes | 64 ok, 0 failed | 431 |
| phone | passes | 21 ok, 0 failed | 13 |
| ready | passes | passed | 47 |
| roll | passes | passed | 3 |
| roomlab | passes | 358 ok, 0 failed | 100 |
| save | passes | passed | 11 |
| sector_free | passes | 36 ok, 0 failed | 346 |
| soldiers | passes | 86 ok, 0 failed | 7 |
| squads | passes | 182 ok, 0 failed | 29 |
| title | passes | 8 ok, 0 failed | 1 |
| vehicles | passes | 248 ok, 0 failed | 26 |
| vote | passes | 44 ok, 0 failed | 10 |
| witness | passes | 131 ok, 0 failed | 26 |
| world_absent | passes | 116 ok, 0 failed | 12 |
| world_attack | passes | 34 ok, 0 failed | 29 |
| world_door | passes | 15 ok, 0 failed | 13 |
| world_plots | passes | 1 ok, 0 failed | 12 |
| world_referee | passes | 63 ok, 0 failed | 165 |
| world_scale | passes | 31 ok, 0 failed | 23 |
| world_talk | passes | 92 ok, 0 failed | 54 |
| call_free | **fails** | 25 ok, 2 failed | 230 |
| friends | **fails** | 44 ok, 2 failed | 294 |
| gather | **fails** | left with 1 | 0 |
| hud | **fails** | left with 1 | 111 |
| input | **fails** | left with 1 | 106 |
| matrix | **fails** | 274 ok, 1 failed | 41 |
| menu_online_hd_a | **fails** | left with 1 | 31 |
| menu_online_hd_b | **fails** | left with 1 | 30 |
| menu_online_hd_c | **fails** | left with 1 | 115 |
| menu_online_none | **fails** | left with 1 | 107 |
| menu_online_small | **fails** | left with 1 | 234 |
| menu_online_type | **fails** | left with 1 | 47 |
| menu_online_wide_b | **fails** | left with 1 | 54 |
| menu_online_wide_c | **fails** | left with 1 | 84 |
| menu_online_wide_d | **fails** | left with 1 | 88 |
| menu_words | **fails** | left with 1 | 7 |
| safari | **fails** | 8 ok, 1 failed | 424 |
| strangers | **fails** | 57 ok, 3 failed | 875 |
| world | **fails** | 536 ok, 1 failed | 11 |
