# Voice credits

All lines were written for OpenFilade (`tools/audio_voice_music/script.py`). All voices are computer-generated. Nobody was recorded for
them and no real person is imitated: each character is a blend of several voice packs, or a voice that was bred from such a blend.

## Speech

- **Kokoro-82M v1.0**, licence **Apache-2.0**, by hexgrad: https://huggingface.co/hexgrad/Kokoro-82M
  Package: https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/kokoro-multi-lang-v1_0.tar.bz2 (licence file in the archive)
  Used for all radio lines and for the shouts and close voices of the east side.
- **Pocket TTS** (2026-01-26), weights **CC-BY-4.0**, code Apache-2.0, by Kyutai: https://huggingface.co/kyutai/pocket-tts
  ONNX export by KevinAHM: https://github.com/KevinAHM/pocket-tts-onnx-export
  Package: https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/sherpa-onnx-pocket-tts-2026-01-26.tar.bz2 (licence file in the archive)
  Used for the shouts in the open field and for the breathless voices of medics and wounded men of the west and rebel sides. Shouted readings by the same model lent rhythm and melody (not sound) to
  the urgent radio lines and to the shouts of the east side. The only reference voices it was given are synthetic ones made for this project.
  Changes: accents, pitch, rhythm, equalisation, radio or open-air processing.

Kyutai trained Pocket TTS on public speech collections; some of those have terms of their own for the recordings. The licence of the
published weights is CC-BY-4.0 and puts no condition on generated speech apart from the law and the publisher's list of prohibited uses
(among them imitating a person without consent and passing generated speech off as genuine).

## Recordings inside the radio sound

| Sound | Source | Author | Licence |
| --- | --- | --- | --- |
| hiss, key-up, squelch tail (14 of 16 cuts) | "static-radio.ogg", http://freesound.org/people/nicStage/sounds/1906/ , taken from the Debian package supertuxkart-data | nicStage (2005), modified by Jean-Manuel Clemencon "samuncle" (2017) | CC-BY-3.0 |
| hiss (2 of 16 cuts) | "static.ogg", https://freesound.org/people/digifishmusic/sounds/74936/ , taken from https://github.com/Fris0uman/CDDA-Soundpacks | digifishmusic | CC-BY-4.0 |
| short beep | "radiobeep.ogg", https://freesound.org/people/qubodup/packs/4366/ , taken from https://github.com/OpenHV/OpenHV | US military recording | public domain |
| breath of medics and wounded men (before, between and after the words) | "HMNBrth_MaleBreathing_OS_01.ogg" and "HMNBrth_FemaleBreathing_OS_01.ogg" of Oculus Audio Pack 01, https://developers.meta.com/vr/downloads/package/oculus-audio-pack-1/ (taken from https://github.com/facebookincubator/Meta-open-sound) | Oculus VR, LLC | CC-BY-4.0 |
| engines behind the crews' voices, tank, carrier, truck | mix of "diesel_*" sounds of Rigs of Rods, https://github.com/RigsOfRods/rigs-of-rods , "hevidle.wav" of netPanzer, https://www.netpanzer.info , and "MACHMisc_MachineHum" of Oculus Audio Pack 01, https://developers.meta.com/vr/downloads/package/oculus-audio-pack-1/ (taken from https://github.com/facebookincubator/Meta-open-sound) | the Rigs of Rods developers and contributors; Matthias Braun, Ivo Danihelka, Tyler Nielsen, Vlad Rahkoy, Ingo Ruhnke, Hollis Blanchard, Aaron Perez, Pyrosoft Inc.; Oculus VR, LLC | GPL-3.0-or-later; GPL-2.0-or-later; CC-BY-4.0 |
| rotor behind the pilots' voices | sounds of the FlightGear aircraft UH-60 and EC135, https://github.com/FGMEMBERS/UH-60 and https://github.com/FGMEMBERS/ec135 | their authors | GPL-2.0-or-later |

Changes: cut, cross-faded, levelled, all but the breaths filtered to 300-3400 Hz (`radio_static.flac`, `radio_beep.flac`, `bed_*.flac` and `breath_*.flac` in
`tools/audio_voice_music`).
The engine mixes were made by the effects build of this project (`tools/audio`).

## Tools (nothing of them is contained in the files)

Checks and choice of takes: NVIDIA Parakeet TDT 0.6B v2 (speech recogniser), CED (sound tags), DNSMOS (speech quality), SenseVoice (vocal effort),
WeSpeaker (difference between speakers). WORLD for pitch measurement, LAME for the MP3 files.

## Files

`<side>_<group>.mp3` holds many lines with silence between them. `../voice.json` tells the game where each line starts,
`manifest.json` lists the same with the text and the speaker of every line.
