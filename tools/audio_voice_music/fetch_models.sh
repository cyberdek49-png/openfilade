#!/bin/bash
# Fetches everything the voices and the music are made with (about 3.5 GB) into $OPENFILADE_TTS.
# Rebuild:  ./fetch_models.sh voices music && ./rebuild.sh
set -euo pipefail
R=${OPENFILADE_TTS:-$HOME/.cache/openfilade-tts}
G=https://github.com/k2-fsa/sherpa-onnx/releases/download
mkdir -p "$R/x" "$R/samples"; cd "$R"
[ -d venv ] || python3 -m venv venv
venv/bin/python -m pip install -q numpy scipy soundfile numba pyloudnorm pyworld onnx onnxruntime sherpa-onnx speechmos kaldi-native-fbank librosa opencv-python-headless

unpack() { # url, folder name inside the archive, target folder
  [ -e "x/$3" ] && return
  local t; t=$(mktemp -d "$R/dl.XXXX")
  curl -fL --retry 3 -o "$t/a.tar.bz2" "$1"; mkdir "$t/u"; tar -xjf "$t/a.tar.bz2" -C "$t/u" --no-same-owner
  mv "$t/u/$2" "x/$3"; rm -r "$t"
}
for what in "$@"; do case $what in
voices)
  # speech: Kokoro 82M v1.0 (Apache-2.0), Pocket TTS (CC-BY-4.0)
  unpack $G/tts-models/kokoro-multi-lang-v1_0.tar.bz2 kokoro-multi-lang-v1_0 kokoro-multi-lang-v1_0
  unpack $G/tts-models/sherpa-onnx-pocket-tts-2026-01-26.tar.bz2 sherpa-onnx-pocket-tts-2026-01-26 sherpa-onnx-pocket-tts-2026-01-26
  # listeners, only used to check and choose takes: words, vocal effort, sound tags, speaker identity
  for m in asr-models/sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8 audio-tagging-models/sherpa-onnx-ced-base-audio-tagging-2024-04-19; do unpack $G/$m.tar.bz2 "${m#*/}" "${m#*/}"; done
  unpack $G/asr-models/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-int8-2024-07-17.tar.bz2 sherpa-onnx-sense-voice-zh-en-ja-ko-yue-int8-2024-07-17 sensevoice
  unpack $G/asr-models/sherpa-onnx-whisper-tiny.tar.bz2 sherpa-onnx-whisper-tiny whisper
  mkdir -p x/spk; [ -e x/spk/wespeaker_resnet34.onnx ] || curl -fL -o x/spk/wespeaker_resnet34.onnx $G/speaker-recongition-models/wespeaker_en_voxceleb_resnet34_LM.onnx
  ;;
music)
  # VSCO 2 Community Edition, recorded orchestra (CC0)
  [ -d samples/vsco2 ] || git clone --depth 1 https://github.com/sgossner/VSCO-2-CE samples/vsco2
  ;;
esac; done
