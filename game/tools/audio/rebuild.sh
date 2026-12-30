#!/bin/bash
# Builds all sound effects again from the recordings (see fetch_sources.sh) and packs them into assets/audio/sfx with index, manifest and credits. About an hour on two cores.
#   ./rebuild.sh                 everything
#   ./rebuild.sh '^rifle_west$'  one sound or a group (regular expression on the id)
# Needs Python 3 with numpy, scipy, soundfile and, for the listener, sherpa-onnx; ffmpeg with libmp3lame.
set -euo pipefail
cd "$(dirname "$0")"; PY=${PYTHON:-python3}; ID=${1:-.}; export OPENFILADE_DRAWS=${OPENFILADE_DRAWS:-2}
for b in smallarms heavy explosions impacts destruction loops oneshots ui ambience; do echo "== $b"; "$PY" -I "$PWD/build_$b.py" "$ID"; done      # ambience last: the far battle is made of finished far shots
"$PY" -I "$PWD/pack_sfx.py"
"$PY" -I "$PWD/../audio_qc.py"
