# Music credits

All eight pieces are original compositions written for OpenFilade as code (`tools/audio_voice_music/pieces.py`).
They share one five-note motif. They are part of the project and stand under its licence, GPL-3.0-or-later.

| File | Title | Use |
| --- | --- | --- |
| menu.mp3 | The Line We Hold | main menu, loading |
| calm_1.mp3 | Night Watch | quiet parts of a battle, settings |
| calm_2.mp3 | Dig In | quiet parts of a battle, settings |
| battle_1.mp3 | Contact Front | fighting |
| battle_2.mp3 | Under Fire | fighting |
| battle_3.mp3 | Iron Tide | fighting, armour |
| victory.mp3 | Victory | end of a won battle |
| defeat.mp3 | Defeat | end of a lost battle |

## Instruments

Every note is a recording of a real instrument. There is no synthesizer in the music; only the reverb is computed.

- **VSCO 2: Community Edition**, licence **CC0 1.0 Universal** (public domain dedication)
  https://github.com/sgossner/VSCO-2-CE (used at commit 52ceb8232052f43e60090dbdccc6eff7d0252ac2)
  Versilian Studios / Sam Gossner and Ivy Audio / Simon Dalzell; sample cutting by Elan Hickler (Soundemote).
  Homepage: http://vis.versilstudios.net/vsco-community.html
  Used in the game: string sections, solo contrabass, horn, trombones, tuba, trumpet, upright piano, organ pedals, marimba,
  timpani, bass drum, large ethnic drum, tenor drum, snares, gong, cymbals, anvil, brake drum, struck metal.
  Used in the trailer as well: solo violin, tubular bells, slapstick, shaker.

## Tools (nothing of them is contained in the files)

Python with NumPy, SciPy, Numba, soundfile and pyloudnorm for sampling, mixing and mastering; LAME for the MP3 files.
