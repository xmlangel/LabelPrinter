#!/usr/bin/env python3
"""앱에 넣는 기본 템플릿(assets/templates)을 만든다. P-touch 템플릿과 같은 label.xml 형식이라 앱이 같은 코드로 읽는다.

MINE 은 이 프로젝트에서 직접 만든 것이고, REBMA 는 CC0 로 공개된 rebma-io/brother-label-templates 에서 가져온 것이다.
"""
import io, json, re, urllib.request, zipfile
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'assets/templates'
REBMA_URL = 'https://raw.githubusercontent.com/rebma-io/brother-label-templates/578b7b91b260461c9e28ee993ef00879259e5884/'
NS = ' '.join(f'xmlns:{n}="http://schemas.brother.info/ptouch/2007/lbx/{p}"' for n, p in
              [('pt', 'main'), ('style', 'style'), ('text', 'text'), ('draw', 'draw'), ('image', 'image'), ('barcode', 'barcode')])
PAPER = {12: (34, 3), 18: (51.2, 3.2), 24: (68, 8.4)}  # 테이프 폭(pt), 위아래에서 인쇄하지 못하는 여백
ICONS = {c['name']: c for g in json.loads((ROOT / 'assets/clips/clips.json').read_text()) for c in g['clips']}  # 기본 클립아트의 이름으로 찾는다


def box(x, y, w, h, pen='NULL', width=.5, brush='NULL', inverted=False):
    return (f'<pt:objectStyle x="{x}pt" y="{y}pt" width="{w}pt" height="{h}pt" ropMode="{"NOTCOPYPEN" if inverted else "COPYPEN"}" angle="0">'
            f'<pt:pen style="{pen}" widthX="{width}pt" widthY="{width}pt"/><pt:brush style="{brush}" id="1"/></pt:objectStyle>')


def font(size, bold):
    return (f'<text:ptFontInfo><text:logFont name="Malgun Gothic" width="0pt" italic="false" weight="{700 if bold else 400}"/>'
            f'<text:fontExt effect="NOEFFECT" underline="0" size="{size}pt"/></text:ptFontInfo>')


def text(x, y, w, h, value, size, align='LEFT', bold=True, inverted=False):
    return (f'<text:text>{box(x, y, w, h, inverted=inverted)}{font(size, bold)}<text:textControl autoLF="false"/>'
            f'<text:textAlign horizontalAlignment="{align}" verticalAlignment="CENTER"/><text:textStyle vertical="false" charSpace="0" lineSpace="0"/>'
            f'<pt:data>{escape(value)}</pt:data></text:text>')


def today(x, y, w, h, size, align='LEFT'):
    return (f'<text:datetime>{box(x, y, w, h)}{font(size, True)}<text:dateTimeStyle mode="DATE" horizontalAlignment="{align}" verticalAlignment="CENTER"/></text:datetime>')


def rect(x, y, w, h, filled=False, width=1, r=0):
    shape = f'shape="ROUNDRECTANGLE" roundnessX="{r * 2}pt" roundnessY="{r * 2}pt"' if r else 'shape="RECTANGLE"'
    return f'<draw:rect>{box(x, y, w, h, "NULL" if filled else "INSIDEFRAME", width, "SOLID" if filled else "NULL")}<draw:rectStyle {shape}/></draw:rect>'


def icon(x, y, size, name):
    c = ICONS[name]
    return f'<image:clipart>{box(x, y, size, size)}<image:clipartStyle originalName="FONT,{c["font"]},{c["code"]}"/></image:clipart>'


def code(x, y, w, h, protocol, value):
    return (f'<barcode:barcode>{box(x, y, w, h)}<barcode:barcodeStyle protocol="{protocol}" barWidth="0.8pt" barRatio="1:3" humanReadable="true" humanReadableAlignment="CENTER"/>'
            + ('<barcode:qrcodeStyle cellSize="4pt"/>' if protocol == 'QRCODE' else '') + f'<pt:data>{escape(value)}</pt:data></barcode:barcode>')


qr = lambda x, y, size, value: code(x, y, size, size, 'QRCODE', value)


def sign(name, picture, big, small, length, size=26):
    """왼쪽에 그림, 오른쪽에 큰 글자와 작은 글자가 있는 안내판."""
    w = length - 54
    return ('안내', name, 18, length, [icon(5, 6, 39, picture), text(50, 4, w, 30, big, size), text(50, 34, w, 13, small, 9.5, bold=False)])


def recycle(name, picture):
    return ('분리수거', name, 18, 120, [rect(2, 3.6, 116, 44, width=1.5, r=6), icon(9, 8, 35, picture), text(50, 6, 64, 39, name, 25, 'CENTER')])


MINE = [
    ('이름표', '이름과 연락처', 18, 150, [text(5, 4, 140, 28, '홍길동', 23, 'CENTER'), text(5, 32, 140, 15, '010-0000-0000', 12, 'CENTER', False)]),
    ('이름표', '어린이 이름표', 18, 160, [rect(2, 3.6, 156, 44, width=1.5, r=8), icon(9, 8, 35, '곰 얼굴'), text(50, 5, 102, 26, '김하늘', 21), text(50, 30, 102, 15, '햇살반', 11.5, bold=False)]),
    ('이름표', '책상 명패', 24, 220, [rect(4, 10, 5, 48, True), text(16, 9, 198, 18, '개발팀', 13, bold=False), text(16, 26, 198, 33, '홍길동 책임', 27)]),
    ('이름표', '반려동물 이름표', 18, 165, [icon(5, 6, 39, 'paw'), text(50, 4, 111, 26, '초코', 21), text(50, 30, 111, 17, '보호자 010-0000-0000', 10.5, bold=False)]),
    ('사무실', '서류철 제목', 18, 240, [rect(3, 3.2, 40, 44.8, True), text(5, 6, 36, 39, '01', 26, 'CENTER', inverted=True), text(50, 4, 186, 28, '2027년 계약서', 23), text(50, 32, 186, 15, '보관 기한 5년', 11, bold=False)]),
    ('사무실', '자산 번호와 QR', 18, 160, [qr(6, 6.6, 38, 'ASSET-0001'), text(52, 3, 104, 14, '자산 번호', 9.5, bold=False), text(52, 15, 104, 19, 'ASSET-0001', 16), text(52, 34, 104, 13, '관리 부서 총무팀', 9.5, bold=False)]),
    ('사무실', '자산 번호와 바코드', 18, 140, [text(4, 3, 132, 15, '총무팀 비품', 11.5, 'CENTER'), code(4, 19, 132, 28, 'CODE128', 'ASSET-0001')]),
    ('사무실', '회의실', 24, 230, [icon(6, 11, 46, 'account-group'), text(60, 9, 164, 32, '회의실 A', 26), text(60, 41, 164, 17, '최대 8명', 12, bold=False)]),
    ('주방', '냉장고 보관 날짜', 18, 170, [icon(5, 6, 39, 'fridge'), text(50, 3, 116, 23, '김치', 18), text(50, 28, 38, 18, '넣은 날', 10, bold=False), today(90, 28, 76, 18, 13)]),
    ('주방', '개봉한 날', 12, 140, [rect(3, 3, 42, 28, True, r=4), text(5, 5, 38, 24, '개봉', 15, 'CENTER', inverted=True), today(50, 4, 86, 26, 16)]),
    ('주방', '유통기한', 12, 160, [rect(3, 3, 58, 28, True, r=4), text(5, 5, 54, 24, '유통기한', 12.5, 'CENTER', inverted=True), text(66, 4, 90, 26, '2027-01-31', 16)]),
    ('주방', '양념통', 18, 100, [rect(2, 3.6, 96, 44, width=1.5, r=6), text(6, 6, 88, 25, '고춧가루', 19, 'CENTER'), text(6, 30, 88, 14, '국산', 10, 'CENTER', False)]),
    ('전선', '전선 이름', 12, 130, [icon(4, 5, 24, 'power-plug'), text(33, 4, 94, 26, '공유기', 19)]),
    ('전선', '전선 연결', 12, 190, [text(4, 4, 80, 26, '공유기', 17, 'CENTER'), icon(85, 7, 20, 'arrow-right-bold'), text(106, 4, 80, 26, '거실 TV', 17, 'CENTER')]),
    ('전선', '전선 깃발(반으로 접기)', 12, 230, [text(4, 4, 86, 26, '모니터', 19, 'CENTER'), rect(114.5, 3, 1, 5, True), rect(114.5, 26, 1, 5, True), text(140, 4, 86, 26, '모니터', 19, 'CENTER')]),
    ('전선', '전원 어댑터', 18, 175, [icon(5, 6, 39, 'power-plug'), text(50, 4, 121, 26, '외장 하드', 20), text(50, 31, 121, 15, '12V 2A', 12, bold=False)]),
    ('창고', '선반 위치', 18, 165, [rect(3, 3.2, 74, 44.8, True), text(6, 6, 68, 39, 'A-12', 27, 'CENTER', inverted=True), code(80, 5, 82, 41, 'CODE128', 'A-12')]),
    ('창고', '부품 서랍', 12, 140, [icon(4, 5, 24, 'screw-machine-flat-top'), text(33, 2.5, 103, 17, 'M3 × 10', 13.5), text(33, 18.5, 103, 12, '접시머리 나사', 8.5, bold=False)]),
    ('창고', '상자 내용물', 24, 260, [icon(6, 11, 46, 'package-variant-closed'), text(60, 9, 150, 30, '겨울 옷', 24), text(60, 40, 150, 18, '코트, 목도리, 장갑', 11.5, bold=False), rect(214, 10, 42, 48, width=1.5, r=4), text(217, 12, 36, 44, '1', 30, 'CENTER')]),
    ('안내', '와이파이', 18, 170, [qr(6, 6.6, 38, 'WIFI:T:WPA;S:MyWiFi;P:password;;'), text(52, 3, 114, 14, '와이파이', 10, bold=False), text(52, 15, 114, 18, 'MyWiFi', 15), text(52, 33, 114, 14, '비밀번호 password', 10.5, bold=False)]),
    sign('금연', '금연 신호', '금연', '이곳에서 담배를 피울 수 없습니다', 190),
    sign('만지지 마세요', 'hand-front-right', '만지지 마세요', '기계가 움직이고 있습니다', 210),
    sign('전기 주의', 'flash-triangle', '전기 주의', '열기 전에 전원을 끄세요', 185),
    sign('촬영 중', 'cctv', 'CCTV 촬영 중', '24시간 녹화', 215),
    sign('화장실', 'toilet', '화장실', '오른쪽 복도 끝', 150),
    ('안내', '미세요', 18, 110, [icon(5, 8, 35, 'arrow-up-bold'), text(44, 5, 62, 41, '미세요', 21)]),
    ('안내', '당기세요', 18, 130, [icon(5, 8, 35, 'arrow-down-bold'), text(44, 5, 82, 41, '당기세요', 21)]),
    ('생활', '화분 물 주기', 18, 175, [icon(5, 6, 39, 'watering-can'), text(50, 4, 121, 26, '몬스테라', 20), text(50, 31, 121, 15, '물 주는 날 매주 토요일', 10.5, bold=False)]),
    ('생활', '택배 두는 곳', 18, 190, [icon(5, 6, 39, 'package-variant-closed'), text(50, 4, 136, 28, '택배는 여기에', 21), text(50, 32, 136, 15, '초인종은 누르지 마세요', 10, bold=False)]),
    ('생활', '약 먹는 시간', 18, 190, [icon(5, 6, 39, 'pill'), text(50, 4, 136, 26, '혈압약', 21), text(50, 31, 136, 15, '하루 1번 아침 식사 뒤', 10.5, bold=False)]),
    recycle('종이', 'newspaper'), recycle('플라스틱', 'bottle-soda-classic'), recycle('유리병', 'bottle-wine'), recycle('일반', 'trash-can'),
]
REBMA = {  # 다른 템플릿은 글자 한 줄뿐이거나 Brother 의 클립아트를 써서 넣지 않았다
    'bosch-sortimo/l-boxx-front.lbx': '공구함 앞면(L-Boxx)', 'bosch-sortimo/i-boxx-handle.lbx': '공구함 손잡이(i-Boxx)',
}


def item(id, category, name, width, length, source=None):
    return {'id': id, 'lang': 'open', 'kind': 'Label', 'category': category, 'name': name, 'width': width, 'length': length, 'art': 0} | ({'source': source} if source else {})


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob('*.xml'):
        old.unlink()
    items = []
    for n, (category, name, mm, length, objects) in enumerate(MINE, 1):
        width, margin = PAPER[mm]
        id = f'open-{n:02}'
        paper = f'<style:paper width="{width}pt" height="{length}pt" marginLeft="{margin}pt" marginTop="4pt" marginRight="{margin}pt" marginBottom="4pt" orientation="landscape" autoLength="false"/>'
        (OUT / f'{id}.xml').write_text(f'<?xml version="1.0" encoding="UTF-8"?>\n<pt:document {NS} version="1.7" generator="Label Printer"><pt:body><style:sheet name="Sheet 1">{paper}\n<pt:objects>\n' + '\n'.join(objects) + '\n</pt:objects></style:sheet></pt:body></pt:document>\n')
        items.append(item(id, category, name, width, length))
    for path, name in REBMA.items():
        data = zipfile.ZipFile(io.BytesIO(urllib.request.urlopen(REBMA_URL + path, timeout=60).read())).read('label.xml').decode()
        id = 'open-rebma-' + Path(path).stem
        (OUT / f'{id}.xml').write_text(data)
        paper = re.search(r'<style:paper [^>]*>', data)[0]
        size = [float(re.search(rf' {k}="([\d.]+)pt"', paper)[1]) for k in ('width', 'height')]
        items.append(item(id, '창고', name, *size, 'rebma-io'))
    (OUT / 'rebma-io-LICENSE.txt').write_bytes(urllib.request.urlopen(REBMA_URL + 'LICENSE', timeout=60).read())
    (OUT / 'templates.json').write_text('[\n' + ',\n'.join(json.dumps(i, ensure_ascii=False) for i in items) + '\n]\n')
    print(f'템플릿 {len(items)}개')


if __name__ == '__main__':
    main()
