#!/bin/bash
# P-touch Editor(macOS)의 템플릿, 글꼴, 클립아트, 테두리를 앱의 템플릿 묶음으로 옮긴다. 프린터는 쓰지 않는다.
set -euo pipefail
cd "$(dirname "$0")"
export DEVELOPER_DIR="${DEVELOPER_DIR:-/Applications/Xcode.app/Contents/Developer}"
DEST="${1:-$HOME/Library/Application Support/ggulbam-label/library}"
FONTS="/Applications/P-touch Editor.app/Contents/Frameworks/BRLBXWrapperMac.framework/Versions/A/Resources/fonts.bundle"
N=8
WORK=$(mktemp -d); trap 'rm -rf "$WORK"' EXIT
swiftc -O import-templates.swift -o "$WORK/import"
mkdir -p "$WORK/library/fonts"
pids=()
for ((k = 0; k < N; k++)); do "$WORK/import" "$WORK/library" $k $N 2>"$WORK/$k.err" & pids+=($!); done
for p in "${pids[@]}"; do wait "$p" || { cat "$WORK"/*.err >&2; exit 1; }; done
find "$FONTS" -type f \( -iname '*.ttf' -o -iname '*.otf' \) -exec cp {} "$WORK/library/fonts/" \;
swiftc -O import-clips.swift -o "$WORK/clips"
"$WORK/clips" "$WORK/library" # 클립아트와 테두리. 글꼴을 먼저 복사해야 한다
/usr/bin/python3 -I - "$WORK/library" <<'P'
import glob, json, os, struct, sys
d = sys.argv[1]
items = sorted((x for f in glob.glob(d + '/part-*.json') for x in json.load(open(f))), key=lambda x: x['id'])
json.dump(items, open(d + '/library.json', 'w'), ensure_ascii=False)
for f in glob.glob(d + '/part-*.json'): os.remove(f)

def names(path):    # name 표에서 윈도우용 글꼴 이름(1)과 모양(2)을 읽는다
    b = open(path, 'rb').read(); u = lambda f, o: struct.unpack_from('>' + f, b, o)
    for i in range(u('H', 4)[0]):
        tag, _, off, _ = u('4sIII', 12 + 16 * i)
        if tag == b'name': break
    else: return None
    _, n, base = u('HHH', off); got = {}
    for i in range(n):
        plat, enc, lang, nid, size, at = u('HHHHHH', off + 6 + 12 * i)
        if plat == 3 and nid in (1, 2):
            t = b[off + base + at:off + base + at + size].decode('utf-16-be', 'replace')
            if nid not in got or lang == 0x409: got[nid] = t
    return got
fonts = []
for f in sorted(os.listdir(d + '/fonts')):
    g = names(d + '/fonts/' + f)
    if g and 1 in g:
        style = g.get(2, '').lower()
        fonts.append({'file': f, 'family': g[1], 'bold': 'bold' in style, 'italic': 'italic' in style or 'oblique' in style})
json.dump(fonts, open(d + '/fonts.json', 'w'), ensure_ascii=False)
print(f"템플릿 {len(items)}개, 그림 {sum(x['art'] for x in items)}개, 글꼴 {len(os.listdir(d + '/fonts'))}개")
P
mkdir -p "$(dirname "$DEST")"
[ -e "$DEST" ] && mv "$DEST" "$WORK/old"
mv "$WORK/library" "$DEST"
echo "저장: $DEST ($(du -sh "$DEST" | cut -f1))"
