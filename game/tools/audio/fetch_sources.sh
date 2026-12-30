#!/bin/bash
# Fetches all recordings that the sound effects are made of (about 9 GB with the 192 kHz originals of the firearm library) into $OPENFILADE_AUDIO_CACHE/audio_src.
# Needs git, dpkg-deb, apt-get (Debian or Ubuntu; packages are only unpacked, never installed), python3. Nothing that is downloaded gets executed.
#   ./fetch_sources.sh && ./rebuild.sh
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd); C=${OPENFILADE_AUDIO_CACHE:-$HOME/.cache/openfilade-audio}; S=$C/audio_src; mkdir -p "$S" "$C/models" "$C/tmp"; export GIT_TERMINAL_PROMPT=0

# public git repositories at the commits that were used (only sound files, licences and credits are checked out)
python3 -I - "$HERE/sources.json" <<'PY' | while read -r dir url commit; do
import json, sys
for g in json.load(open(sys.argv[1]))['git']: print(g['dir'], g['git'], g['commit'])
PY
  d=$S/$dir; [ -e "$d" ] && continue; mkdir -p "$d"; git -C "$d" init -q; git -C "$d" config core.hooksPath /dev/null; git -C "$d" remote add origin "$url"
  git -C "$d" fetch -q --depth 1 --filter=blob:none origin "$commit" || { echo "could not fetch $url $commit"; continue; }
  git -C "$d" ls-tree -r --name-only -z FETCH_HEAD | { grep -z -i -E '\.(wav|ogg|mp3|flac)$|(^|/)[^/]*(licen|credit|copying|readme|author)[^/]*$' || true; } > "$C/tmp/want"
  git -C "$d" checkout -q FETCH_HEAD --pathspec-from-file="$C/tmp/want" --pathspec-file-nul; echo "$dir"
done

# sound data of free games in the Debian/Ubuntu archive
cd "$C/tmp"
for p in btanks-data colobot-common-sounds cube2-data flightgear-data-base lugaru-data minetest-data netpanzer-data scorched3d-data searchandrescue-data supertuxkart-data ufoai-sound warzone2100-data 0ad-data openttd-opensfx; do
  [ -d "$S/deb_$p" ] && continue
  apt-get download "$p"; mkdir -p "$S/deb_$p"; dpkg-deb -x "$p"_*.deb "$S/deb_$p"; rm "$p"_*.deb; echo "$p"
done
# archives inside these packages: only sound files are taken out
python3 -I - "$S" <<'PY'
import sys, os, re, zipfile, struct
S = sys.argv[1] + '/'
for a, o in (('deb_ufoai-sound/usr/share/games/ufoai/base/0snd.pk3', 'unz_ufoai-sound/0snd_pk3/'), ('deb_warzone2100-data/usr/share/games/warzone2100/base.wz', 'unz_warzone2100-data/base_wz/'), ('deb_0ad-data/usr/share/games/0ad/mods/public/public.zip', 'unz_0ad-data/public_zip/')):
    if os.path.isdir(S + o) or not os.path.exists(S + a): continue
    with zipfile.ZipFile(S + a) as z:
        for i in z.infolist():
            if re.search(r'\.(wav|ogg|mp3|flac)$|licen|credit', i.filename, re.I) and not i.is_dir() and '..' not in i.filename.split('/') and i.filename[0] != '/': q = S + o + i.filename; os.makedirs(os.path.dirname(q), exist_ok=True); open(q, 'wb').write(z.read(i))
c = S + 'deb_openttd-opensfx/usr/share/games/openttd/baseset/opensfx/opensfx.cat'; o = S + 'unz_openttd-opensfx/'
if os.path.exists(c) and not os.path.isdir(o):
    os.makedirs(o); b = open(c, 'rb').read(); n = (struct.unpack_from('<I', b, 0)[0] & 0x7fffffff) // 8
    for i in range(n):
        off = struct.unpack_from('<I', b, i * 8)[0] & 0x7fffffff; name = b[off + 1:off + 1 + b[off]].split(b'\0')[0].decode('latin1'); p = b.find(b'RIFF', off, off + 300); z = struct.unpack_from('<I', b, p + 4)[0] + 8; open(f"{o}{i:02d}_{re.sub(r'[^A-Za-z0-9._-]', '_', name)[:60]}.wav", 'wb').write(b[p:p + z])
PY

# optional listener (audio tagging, AudioSet classes): helps to choose the best of several draws and writes the tags of the manifest
for m in sherpa-onnx-ced-base-audio-tagging-2024-04-19 sherpa-onnx-ced-tiny-audio-tagging-2024-04-19; do
  [ -d "$C/models/$m" ] || { curl -fL --retry 3 -o "$C/tmp/m.tar.bz2" "https://github.com/k2-fsa/sherpa-onnx/releases/download/audio-tagging-models/$m.tar.bz2"; tar -xjf "$C/tmp/m.tar.bz2" -C "$C/models" --no-same-owner; rm "$C/tmp/m.tar.bz2"; }
done
echo "sources in $S"
