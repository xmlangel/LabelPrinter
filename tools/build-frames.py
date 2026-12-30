"""오픈소스 테두리를 assets/frames 의 견본 그림과 목록으로 만든다.

python3 tools/build-frames.py <그림 폴더>
그림 폴더: kenney/ (Fantasy UI Borders 의 PNG/Default/Border), openclipart/ (SVG 를 긴 변 1600px PNG 로 바꾼 것), freesvg/ (FreeSVG 의 PNG)
견본은 [모서리, 되풀이할 무늬 한 칸, 모서리] 로 줄인 검은색 그림이다.
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

SRC, OUT = Path(sys.argv[1]), Path(__file__).parent.parent / 'assets/frames'
THICK = 48  # 견본에서 띠의 두께

# 이름, 파일, 가로 무늬 간격, 세로 무늬 간격, 모서리 크기, 라벨 높이에 대한 띠의 두께. 간격이 0 이면 가운데가 곧은 선이라 늘여 쓴다.
OPENCLIPART = [
    ('꼬임', '2-plait_border_rectangle', 99, 99, 190, .16), ('세 가닥 꼬임', '3-plait_border_rectangle', 87.7, 87.7, 230, .18), ('네 가닥 꼬임', '4-plait_border_rectangle', 85.7, 85.7, 260, .2),
    ('잎사귀', 'border1', 139, 148, 190, .17), ('하트 줄', 'Red-Hearts-Border', 102.4, 102.2, 150, .17), ('기하 무늬', 'geometric-frame', 0, 0, 380, .17),
    ('조약돌', 'Pebble-Border', -1, -1, 60, .1), ('덩굴 모서리', 'Border-01--Arvin61r58', 0, 0, 400, .016), ('겹선', 'Border-29--Arvin61r58', 0, 0, 260, .17), ('사슬', 'Border47--Arvin61r58', 99, 99, 330, .14),
    ('옛 문서', 'Old-style-border', 0, 0, 260, .1), ('동심원 모서리', 'border', 0, 0, 330, .15)]
FREESVG = [
    ('그리스 무늬', 'greek-key-page-border-us-letter-size', 49, 49, 75, .15), ('레이스와 꽃', 'black-scalloped-page-border-with-corner-blocks', 26.6, 25.5, 36, .24), ('밤하늘', 'black-star-page-border-frame-for-us-letter', 57.5, 60, 40, .2),
    ('고딕 창', 'ornate-black-pattern-page-border', 39.4, 41, 44, .26), ('자수', 'ornate-black-page-border-for-us-letter-paper', 44.5, 41, 44, .26), ('고리', 'black-chain-link-page-border-for-us-letter-paper', 33.6, 38.7, 22, .15),
    ('세 줄 물결', 'zigzag-rounded-page-border-for-us-letter-paper', 18, 18, 80, .16), ('둥근 레이스', 'rounded-ornamental-page-border-for-a4-paper', 17, 17, 80, .19), ('마름모 띠', 'thin-ornamental-page-border-for-us-letter', 20, 20.6, 22, .17),
    ('마름모 액자', 'black-geometric-page-border-for-us-letter-paper', 38.2, 37, 32, .24), ('꽃 모서리', 'thin-line-page-border-with-ornate-corners-a4', 0, 0, 60, .08), ('마디 모서리', 'a4-page-border-with-decorative-corners', 0, 0, 60, .08)]

BOLD = {'border': 5, 'Border-01--Arvin61r58': 7}  # 선이 가늘어 라벨에서 끊기는 것은 굵게 한다


def ink(path, limit=200):
    """그림을 검은 정도(0~1)로 읽고 빈 가장자리를 잘라 낸다."""
    im = Image.open(path).convert('RGBA')
    page = Image.new('RGBA', im.size, 'white')
    page.alpha_composite(im)
    g = np.asarray(page.convert('L')).astype(float)
    cols = (g < limit).any(0)
    right = len(cols) - 1 - int(np.argmax(cols[::-1]))
    left = right - int(np.argmin(cols[right::-1])) + 1 if 'plait' in str(path) else int(np.argmax(cols))  # 꼬임은 왼쪽에 부품이 따로 있다
    g = g[:, left:right + 1]
    lines = np.where((g < limit).any(1))[0]
    g = g[lines[0]:lines[-1] + 1]
    return np.where(g < limit, 1.0, 0) if limit > 200 else 1 - g / 255


def cut(g, step, near):
    """무늬 한 칸만 남기도록 가로 방향 가운데를 덜어 낸다. 모서리 크기도 준다."""
    n = g.shape[1]
    if step < 0:
        return g, near, n - 2 * near
    if not step:
        near = min(near, n // 2 - 3)
        return np.hstack([g[:, :near], g[:, n // 2 - 2:n // 2 + 2], g[:, n - near:]]), near, 4
    count = int((n - 2 * near) // step)
    c = (n - count * step) / 2
    a, p = int(round(c)), int(round(step))
    return np.hstack([g[:, :a], g[:, a:a + p], g[:, n - a:]]), a, p


def write(name, file, g, cx, cy, thick, more):
    left = g[:cy, :cx]
    deep = np.where((left[int(min(thick * 1.25, cy - 1)):] > .5).any(0))[0]  # 띠보다 안쪽으로 나온 모서리 장식
    side = max(thick, int(deep.max()) + 1 if len(deep) else 0)
    a = (np.clip(g, 0, 1) * 255).round().astype('uint8')
    im = Image.fromarray(np.dstack([a * 0, a * 0, a * 0, a]), 'RGBA')
    im.save(OUT / file, optimize=True)
    return dict(id=file[:-4], name=name, file=file, cx=cx, cy=cy, thick=thick, side=side, **more)


def band(g):
    """가장자리 가운데에서 띠의 두께."""
    h, w = g.shape
    m = (g[:h // 2, int(w * .42):int(w * .58)] > .5).any(1)
    return int(np.where(m)[0].max()) + 1


def scan(kind, rows):
    out = []
    for name, src, px, py, near, size in rows:
        g = ink(SRC / kind / f'{src}.png', 235 if src in ('Red-Hearts-Border', 'Pebble-Border') else 200)
        if src in BOLD:
            g = np.asarray(Image.fromarray((g * 255).astype('uint8')).filter(ImageFilter.MaxFilter(BOLD[src]))) / 255
        thick = band(g)
        g, cx, p = cut(g, px, near)
        g, cy, q = (lambda t: (t[0].T, t[1], t[2]))(cut(g.T, py, near))
        k = min(1, max(THICK / thick, 0 if thick > 20 else 1))
        W, H, X, Y = [max(2, round(v * k)) for v in (p, q, cx, cy)]
        im = Image.fromarray((g * 255).astype('uint8')).resize((W + 2 * X, H + 2 * Y), Image.LANCZOS)
        out.append(write(name, f'{kind}-{src.split("--")[0].lower().replace("_", "-")}.png', np.asarray(im) / 255, X, Y, max(1, round(thick * k)), dict(size=size, min=70)))
    return out


def kenney():
    out = []
    for i, path in enumerate(sorted((SRC / 'kenney').glob('panel-border-*.png'))):
        a = np.asarray(Image.open(path).convert('RGBA'))[:, :, 3] / 255
        c = 22 if i in (20, 25) else 16  # 두 개는 무늬가 가운데 가까이까지 있다
        fits = next(h for h in (24, 32, 50) if h - 2 * (band(a) + 2) >= h * .3)  # 글자 자리가 남는 가장 좁은 테이프
        out.append(write(f'모서리 {i + 1}', f'kenney-{i:03}.png', a, c, c, band(a), dict(isPixel=True, min=fits)))
    return out


OUT.mkdir(parents=True, exist_ok=True)
groups = [dict(title='모서리 장식', frames=kenney()), dict(title='장식', frames=scan('openclipart', OPENCLIPART) + scan('freesvg', FREESVG))]
(OUT / 'frames.json').write_text(json.dumps(groups, ensure_ascii=False, indent=1) + '\n')
for f in groups[1]['frames']: print(f)
print(sum(len(g['frames']) for g in groups))
