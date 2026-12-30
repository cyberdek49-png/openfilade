#!/bin/bash
# Rebuilds assets/audio/voice, assets/audio/voice.json and assets/audio/music from the scripts in this folder (after fetch_models.sh).
#   ./rebuild.sh voices | music | all
set -euo pipefail
H=$(cd "$(dirname "$0")" && pwd)
export OPENFILADE_TTS=${OPENFILADE_TTS:-$HOME/.cache/openfilade-tts} MALLOC_ARENA_MAX=2
export OPENFILADE_ASR=${OPENFILADE_ASR:-$OPENFILADE_TTS/x}
P="$OPENFILADE_TTS/venv/bin/python -I"
voices() {
  [ -e "$OPENFILADE_TTS/x/kokoro-split/kokoro_voice.onnx" ] || $P "$H/split_kokoro.py" "$OPENFILADE_TTS/x/kokoro-multi-lang-v1_0/model.onnx" "$OPENFILADE_TTS/x/kokoro-split"
  [ -d "$OPENFILADE_TTS/evo" ] || $P "$H/shout_refs.py" "$OPENFILADE_TTS/evo" fenrir puck michael sarah liam santa george
  [ -d "$OPENFILADE_TTS/evo/c_sarah" ] || $P "$H/close_refs.py" "$OPENFILADE_TTS/evo"
  for pass in "" --retry; do   # code 75: memory limit reached, go on with a fresh process
    while :; do $P "$H/build_voice.py" --threads 2 $pass && break || [ $? = 75 ] || exit 1; done
  done
  $P "$H/pack_voice.py"
  $P "$H/subtitles.py"
  $P "$H/listen.py"
}
music() { $P "$H/build_music.py"; }
case ${1:-all} in voices) voices ;; music) music ;; *) voices; music ;; esac
