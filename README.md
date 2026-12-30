# Label Printer

Brother PT-P700으로 라벨을 만들고 뽑는 앱입니다. Mac과 Windows에서 쓸 수 있습니다.

![라벨 만들기 화면. 이미지와 글자, QR을 한 줄에 넣은 모습](docs/images/make.png)

## 이런 데 씁니다

- **집:** 냉장고 보관 날짜, 양념통, 아이 이름표, 전선 구분
- **사무실:** 서류철, 비품 번호, 회의실 안내
- **매장:** 와이파이 QR, 개봉한 날짜, 화장실 안내
- **창고:** 선반 위치 바코드, 상자 내용물, 부품 서랍

쓰는 방법은 [사용설명서](https://github.com/xmlangel/LabelPrinter/wiki)에 화면과 함께 적어 두었습니다.

## 만든 이유

맥에서 P-touch Editor로 글자를 치다가 방향키로 커서를 옮기면 프로그램이 자꾸 죽었습니다(macOS 27.3, P-touch Editor 5.3.25). 라벨 하나 뽑는데 몇 번씩 다시 켜다가 그냥 하나 만들었습니다.

## 설치

[릴리스](https://github.com/xmlangel/LabelPrinter/releases/latest)에서 받으세요.

**Windows (64비트)**: `LabelPrinter-Setup-<버전>.exe`를 실행합니다. 「PC 보호」 창이 뜨면 「추가 정보」 → 「실행」을 누르세요. 코드 서명을 안 해서 나오는 창입니다.

**맥 (M1 이후)**: `LabelPrinter-<버전>-mac-arm64.dmg`를 열고 앱을 응용 프로그램 폴더로 옮깁니다. 처음에는 막히는데, 「시스템 설정 → 개인정보 보호 및 보안」에서 「그래도 열기」를 누르면 열립니다. Intel 맥은 지원하지 않습니다.

소스에서 직접 빌드하는 방법은 [개발 안내](DEVELOPMENT.md)에 있습니다.

## 할 수 있는 것

- 글자 사이에 QR, [바코드 14종](#바코드-종류), 이미지, 클립아트 넣기. 개수와 줄 수 제한 없음
- [템플릿 36개](#템플릿)와 클립아트 3,937개 기본 제공
- [테두리 115개](#테두리-넣기)
- P-touch에서 만든 `.lbx` 파일 열기
- 만든 라벨을 저장하고 목록에서 골라 다시 열기
- 끼워 둔 테이프의 폭과 색 자동 인식
- 한 번에 20장까지 이어서 인쇄
- 앞쪽 빈 테이프(약 24mm) 자르기 켬/끔
- [마지막 라벨을 프린터 안에 남겨](#빈-테이프-아끼기), 한 장씩 뽑을 때 빈 테이프 아끼기
- [휴대폰이나 다른 PC의 브라우저에서 접속해 인쇄](#웹으로-접속하기). 여러 기기에서 보낸 라벨은 대기열 순서대로 인쇄
- [프린터의 자동 꺼짐과 자동 켜짐 설정](#프린터-전원-설정)
- 라벨이 24.5mm보다 짧거나 글자가 너무 작으면 [인쇄 전에 안내](#안내와-알림-창)
- 인쇄에 실패하거나 웹 접속을 켜지 못하면 [알림 창](#안내와-알림-창) 표시

<img src="docs/images/label-qr.png" alt="QR과 두 줄 글자가 있는 라벨" height="120">

<img src="docs/images/label-barcode.png" alt="창고 A-12 글자와 바코드가 있는 라벨" height="120">

<img src="docs/images/label-image.png" alt="꽃 그림과 화분 물 주기 글자, QR이 있는 라벨" height="120">

![저장한 라벨 목록 화면](docs/images/saved.png)

## 웹으로 접속하기

프린터를 연결한 컴퓨터에서 앱을 켜 두면, 같은 와이파이에 있는 휴대폰이나 다른 PC의 브라우저에서도 라벨을 만들고 인쇄할 수 있습니다. 앱을 처음 켤 때부터 켜져 있습니다.

<img src="docs/images/phone.png" alt="휴대폰 브라우저에서 회의실 A 라벨을 만드는 화면" width="280">

1. 앱 오른쪽 위의 「웹 접속 켜짐」을 누릅니다. 쓰지 않으려면 「웹 접속 켜기」를 해제하세요. 다음에 앱을 열 때도 꺼져 있습니다.
2. 휴대폰은 카메라로 QR을 찍습니다. PC는 창에 나온 주소를 브라우저에 넣고 접속 번호를 입력합니다. 처음 번호는 `123456`입니다.

- 같은 창에서 접속한 기기의 종류, 브라우저, IP 주소와 마지막 접속 시간을 볼 수 있습니다. 「끊기」를 누르면 그 기기는 번호를 다시 넣어야 합니다.
- 여러 기기에서 인쇄를 누르면 먼저 누른 라벨부터 나옵니다. 순서는 「인쇄 대기열」에 보이고, 기다리는 인쇄는 취소할 수 있습니다. 앞의 인쇄가 끝나지 않아도 다음 라벨을 이어서 보낼 수 있습니다.
- 포트는 9090이고 같은 창에서 바꿀 수 있습니다.
- Windows 방화벽 창이 뜨면 「허용」을 눌러야 다른 기기에서 접속됩니다.
- 접속 번호를 아는 사람은 인쇄하고, 저장한 라벨을 고치거나 지울 수 있습니다. 집이 아니면 「랜덤 생성」으로 번호를 바꾸세요. 바꾸면 전에 접속한 기기도 새 번호를 넣어야 합니다.
- 통신 내용은 암호화되지 않습니다. 카페처럼 여럿이 쓰는 와이파이에서는 꺼 두세요. 공유기 밖으로 포트를 열지 마세요.
- 글자는 접속한 기기의 기본 글꼴로 나옵니다. `.lbx` 파일 추가와 폴더 열기는 앱에서만 됩니다.

## 빈 테이프 아끼기

PT-P700은 인쇄하는 곳과 칼이 떨어져 있어 라벨을 새로 뽑을 때마다 앞쪽에 빈 테이프가 약 24mm 나옵니다. 「마지막 라벨을 남겨 테이프 아끼기」를 켜면 방금 인쇄한 라벨이 프린터 안에 남았다가, 다음 라벨을 인쇄할 때 나옵니다. 그만큼 빈 테이프가 생기지 않습니다.

- 라벨이 바로 필요하면 「남은 라벨 꺼내기」를 누릅니다. 이때는 다음 라벨 앞에 빈 테이프가 다시 나옵니다.
- 프린터의 버튼으로 꺼낸 것은 앱이 알 수 없습니다. 「이미 꺼냈음」을 눌러 표시를 지우세요.
- 테이프를 바꾸기 전에는 남은 라벨을 먼저 꺼내세요.

## 안내와 알림 창

![6mm 테이프에 꿀밤을 넣어 뒤에 빈 테이프 13mm가 붙는다고 안내하는 화면](docs/images/manual/short.png)

- **짧은 라벨:** 프린터가 24.5mm보다 짧게 자르지 못해, 모자란 길이만큼 뒤에 빈 테이프가 붙습니다. 미리보기에 그 길이가 보이고, 글자를 가운데에 놓으려면 좌우 여백을 몇 mm로 올려야 하는지 알려 줍니다.
- **작은 글자:** 인쇄했을 때 읽기 어려울 만큼 글자가 작으면 알려 줍니다.
- **알림 창:** 인쇄나 남은 라벨 꺼내기에 실패했을 때, 앱을 열면서 웹 접속을 켜지 못했을 때 뜹니다.

## 프린터 전원 설정

앱 오른쪽 위의 「프린터 설정」에서 두 가지를 바꿀 수 있습니다. 프린터에 저장되므로 다른 프로그램으로 인쇄할 때도 적용됩니다. 브라우저로 접속했을 때는 나오지 않습니다.

- **자동 꺼짐:** 어댑터를 꽂아 둔 프린터가 쓰지 않을 때 저절로 꺼지는 시간입니다. 「끄지 않음」부터 1시간까지 고릅니다.
- **전원을 꽂으면 자동으로 켜기:** 콘센트에 전기가 들어오면 프린터도 켜집니다. 끄면 전원을 꽂은 뒤 프린터의 전원 버튼을 직접 눌러야 켜집니다. 설정은 프린터가 켜져 있을 때만 바꿀 수 있습니다.

앱에서 프린터를 바로 끄거나 켤 수는 없습니다. PT-P700에 그런 명령이 있는지 찾지 못했습니다.

## 프린터를 못 찾을 때

프린터의 Editor Lite 버튼에 초록 불이 켜져 있는지 보세요. 켜져 있으면 컴퓨터가 프린터를 USB 메모리로 인식합니다. 불이 꺼질 때까지 버튼을 꾹 누르면 됩니다.

## 템플릿

![어린이 이름표 등 템플릿 목록에서 하나를 골라 이름을 바꾼 화면](docs/images/templates.png)

템플릿을 고르고 글자만 바꿔서 뽑으면 됩니다. 테이프 폭이 달라도 알아서 맞춥니다. 그림을 누르면 템플릿 파일로 갑니다.

**이름표**

<table>
<tr>
<td width="33%"><a href="assets/templates/open-01.xml"><img src="docs/images/templates/open-01.png" alt="이름과 연락처 템플릿"></a><br>이름과 연락처 (18mm)</td>
<td width="33%"><a href="assets/templates/open-02.xml"><img src="docs/images/templates/open-02.png" alt="어린이 이름표 템플릿"></a><br>어린이 이름표 (18mm)</td>
<td width="33%"><a href="assets/templates/open-03.xml"><img src="docs/images/templates/open-03.png" alt="책상 명패 템플릿"></a><br>책상 명패 (24mm)</td>
</tr>
<tr>
<td width="33%"><a href="assets/templates/open-04.xml"><img src="docs/images/templates/open-04.png" alt="반려동물 이름표 템플릿"></a><br>반려동물 이름표 (18mm)</td>
</tr>
</table>

**사무실**

<table>
<tr>
<td width="33%"><a href="assets/templates/open-05.xml"><img src="docs/images/templates/open-05.png" alt="서류철 제목 템플릿"></a><br>서류철 제목 (18mm)</td>
<td width="33%"><a href="assets/templates/open-06.xml"><img src="docs/images/templates/open-06.png" alt="자산 번호와 QR 템플릿"></a><br>자산 번호와 QR (18mm)</td>
<td width="33%"><a href="assets/templates/open-07.xml"><img src="docs/images/templates/open-07.png" alt="자산 번호와 바코드 템플릿"></a><br>자산 번호와 바코드 (18mm)</td>
</tr>
<tr>
<td width="33%"><a href="assets/templates/open-08.xml"><img src="docs/images/templates/open-08.png" alt="회의실 템플릿"></a><br>회의실 (24mm)</td>
</tr>
</table>

**주방**

<table>
<tr>
<td width="33%"><a href="assets/templates/open-09.xml"><img src="docs/images/templates/open-09.png" alt="냉장고 보관 날짜 템플릿"></a><br>냉장고 보관 날짜 (18mm)</td>
<td width="33%"><a href="assets/templates/open-10.xml"><img src="docs/images/templates/open-10.png" alt="개봉한 날 템플릿"></a><br>개봉한 날 (12mm)</td>
<td width="33%"><a href="assets/templates/open-11.xml"><img src="docs/images/templates/open-11.png" alt="유통기한 템플릿"></a><br>유통기한 (12mm)</td>
</tr>
<tr>
<td width="33%"><a href="assets/templates/open-12.xml"><img src="docs/images/templates/open-12.png" alt="양념통 템플릿"></a><br>양념통 (18mm)</td>
</tr>
</table>

**전선**

<table>
<tr>
<td width="33%"><a href="assets/templates/open-13.xml"><img src="docs/images/templates/open-13.png" alt="전선 이름 템플릿"></a><br>전선 이름 (12mm)</td>
<td width="33%"><a href="assets/templates/open-14.xml"><img src="docs/images/templates/open-14.png" alt="전선 연결 템플릿"></a><br>전선 연결 (12mm)</td>
<td width="33%"><a href="assets/templates/open-15.xml"><img src="docs/images/templates/open-15.png" alt="전선 깃발(반으로 접기) 템플릿"></a><br>전선 깃발(반으로 접기) (12mm)</td>
</tr>
<tr>
<td width="33%"><a href="assets/templates/open-16.xml"><img src="docs/images/templates/open-16.png" alt="전원 어댑터 템플릿"></a><br>전원 어댑터 (18mm)</td>
</tr>
</table>

**창고**

<table>
<tr>
<td width="33%"><a href="assets/templates/open-17.xml"><img src="docs/images/templates/open-17.png" alt="선반 위치 템플릿"></a><br>선반 위치 (18mm)</td>
<td width="33%"><a href="assets/templates/open-18.xml"><img src="docs/images/templates/open-18.png" alt="부품 서랍 템플릿"></a><br>부품 서랍 (12mm)</td>
<td width="33%"><a href="assets/templates/open-19.xml"><img src="docs/images/templates/open-19.png" alt="상자 내용물 템플릿"></a><br>상자 내용물 (24mm)</td>
</tr>
<tr>
<td width="33%"><a href="assets/templates/open-rebma-l-boxx-front.xml"><img src="docs/images/templates/open-rebma-l-boxx-front.png" alt="공구함 앞면(L-Boxx) 템플릿"></a><br>공구함 앞면(L-Boxx) (24mm)</td>
<td width="33%"><a href="assets/templates/open-rebma-i-boxx-handle.xml"><img src="docs/images/templates/open-rebma-i-boxx-handle.png" alt="공구함 손잡이(i-Boxx) 템플릿"></a><br>공구함 손잡이(i-Boxx) (12mm)</td>
</tr>
</table>

**안내**

<table>
<tr>
<td width="33%"><a href="assets/templates/open-20.xml"><img src="docs/images/templates/open-20.png" alt="와이파이 템플릿"></a><br>와이파이 (18mm)</td>
<td width="33%"><a href="assets/templates/open-21.xml"><img src="docs/images/templates/open-21.png" alt="금연 템플릿"></a><br>금연 (18mm)</td>
<td width="33%"><a href="assets/templates/open-22.xml"><img src="docs/images/templates/open-22.png" alt="만지지 마세요 템플릿"></a><br>만지지 마세요 (18mm)</td>
</tr>
<tr>
<td width="33%"><a href="assets/templates/open-23.xml"><img src="docs/images/templates/open-23.png" alt="전기 주의 템플릿"></a><br>전기 주의 (18mm)</td>
<td width="33%"><a href="assets/templates/open-24.xml"><img src="docs/images/templates/open-24.png" alt="촬영 중 템플릿"></a><br>촬영 중 (18mm)</td>
<td width="33%"><a href="assets/templates/open-25.xml"><img src="docs/images/templates/open-25.png" alt="화장실 템플릿"></a><br>화장실 (18mm)</td>
</tr>
<tr>
<td width="33%"><a href="assets/templates/open-26.xml"><img src="docs/images/templates/open-26.png" alt="미세요 템플릿"></a><br>미세요 (18mm)</td>
<td width="33%"><a href="assets/templates/open-27.xml"><img src="docs/images/templates/open-27.png" alt="당기세요 템플릿"></a><br>당기세요 (18mm)</td>
</tr>
</table>

**생활**

<table>
<tr>
<td width="33%"><a href="assets/templates/open-28.xml"><img src="docs/images/templates/open-28.png" alt="화분 물 주기 템플릿"></a><br>화분 물 주기 (18mm)</td>
<td width="33%"><a href="assets/templates/open-29.xml"><img src="docs/images/templates/open-29.png" alt="택배 두는 곳 템플릿"></a><br>택배 두는 곳 (18mm)</td>
<td width="33%"><a href="assets/templates/open-30.xml"><img src="docs/images/templates/open-30.png" alt="약 먹는 시간 템플릿"></a><br>약 먹는 시간 (18mm)</td>
</tr>
</table>

**분리수거**

<table>
<tr>
<td width="33%"><a href="assets/templates/open-31.xml"><img src="docs/images/templates/open-31.png" alt="종이 템플릿"></a><br>종이 (18mm)</td>
<td width="33%"><a href="assets/templates/open-32.xml"><img src="docs/images/templates/open-32.png" alt="플라스틱 템플릿"></a><br>플라스틱 (18mm)</td>
<td width="33%"><a href="assets/templates/open-33.xml"><img src="docs/images/templates/open-33.png" alt="유리병 템플릿"></a><br>유리병 (18mm)</td>
</tr>
<tr>
<td width="33%"><a href="assets/templates/open-34.xml"><img src="docs/images/templates/open-34.png" alt="일반 템플릿"></a><br>일반 (18mm)</td>
</tr>
</table>

L-Boxx와 i-Boxx용 2개는 [rebma-io/brother-label-templates](https://github.com/rebma-io/brother-label-templates)([CC0 1.0](assets/templates/rebma-io-LICENSE.txt))에서 가져왔고 나머지는 직접 만들었습니다.

가지고 있는 `.lbx` 파일은 「파일 추가」로 넣습니다. 50cm가 넘는 라벨은 미리보기만 되고 인쇄는 안 됩니다.

P-touch 내장 클립아트를 사용한 `.lbx` 파일은 클립아트가 공백으로 표시됩니다. 테두리는 네모, 점선, 별 같은 일반적인 모양 25가지만 비슷하게 표시됩니다.

### 클립아트 넣기

「라벨 만들기」 탭의 글자 칸에서 넣을 곳을 누르고 오른쪽 목록에서 클립아트를 누르면 들어갑니다.

### 바코드 종류

「라벨 만들기」 탭에서 「바코드」를 누르면 내용 칸 위에서 종류를 고를 수 있습니다. 한글은 DataMatrix, PDF417, Aztec과 QR에만 들어갑니다.

![고를 수 있는 바코드 14종](docs/images/barcodes.png)

### 테두리 넣기

「라벨 만들기」 탭의 오른쪽 목록에서 「테두리」를 누르고 모양을 고릅니다. 라벨이 길어지면 테두리도 따라 늘어납니다. 「장식」 테두리는 12mm 이상 테이프에서 쓸 수 있습니다.

![테두리를 두른 라벨 28가지](docs/images/frames.png)

## 출처

앱의 출발점은 [RolandWarburton/ptouch-print](https://github.com/RolandWarburton/ptouch-print)(GPL-3.0)입니다. PT-P700에 보내는 인쇄 명령을 이 코드에서 보고 JavaScript로 다시 짰습니다. 이름이 같은 [Dominic Radermacher의 ptouch-print](https://git.familie-radermacher.ch/linux/ptouch-print.git)와 [Brother 래스터 명령 문서](https://download.brother.com/welcome/docp000771/cv_ptp700_jpn_raster_101.pdf)는 테이프 색과 상태값, 오류 코드를 맞춰 볼 때 참고했습니다.

클립아트는 아래 오픈소스를 썼습니다. Material Design Icons에서 상표와 화면 버튼용 아이콘은 뺐습니다.

| 이름 | 만든 곳 | 라이선스 |
|---|---|---|
| [Noto Emoji](https://github.com/googlefonts/noto-emoji) | Google | [OFL 1.1](assets/clips/NotoEmoji-OFL.txt) |
| [Material Design Icons 7.4.47](https://github.com/Templarian/MaterialDesign) | Pictogrammers | [Apache 2.0](assets/clips/materialdesignicons-LICENSE.txt) |
| [Unicode CLDR 48](https://github.com/unicode-org/cldr-json) (한글 이름과 검색어) | Unicode | [Unicode License](assets/clips/CLDR-LICENSE.txt) |

테두리는 직접 그린 53개와 아래 오픈소스로 만들었습니다. 그림마다 원본 주소는 [테두리 그림의 출처](assets/frames/SOURCES.md)에 있습니다.

| 이름 | 만든 곳 | 라이선스 |
|---|---|---|
| [Fantasy UI Borders](https://opengameart.org/content/fantasy-ui-borders) (모서리 장식 32개) | Kenney | [CC0 1.0](assets/frames/kenney-LICENSE.txt) |
| [Openclipart](https://github.com/cyanidecupcake/openclipart-svg) (장식 12개) | Arvin61r58, GR8DAN 외 | [CC0 1.0](assets/frames/CC0-1.0.txt) |
| [FreeSVG](https://freesvg.org) (장식 12개) | OpenClipart | [CC0 1.0](assets/frames/CC0-1.0.txt) |
| [Rough.js](https://github.com/rough-stuff/rough) (손그림 6개) | Preet Shihn | [MIT](assets/frames/roughjs-LICENSE.txt) |

바코드와 QR은 [bwip-js](https://github.com/metafloor/bwip-js)(Mark Warren, [MIT](docs/bwip-js-LICENSE.txt))로 만듭니다. 무료로 쓸 수 있는 규격만 넣었습니다. QR Code는 DENSO WAVE INCORPORATED의 등록상표입니다.

## 라이선스

[GPL-3.0](LICENSE). 원본인 RolandWarburton/ptouch-print와 같습니다.

Brother와 관계없는 개인 프로젝트입니다. Brother와 P-touch는 Brother Industries, Ltd.의 상표입니다.

최종 갱신: 2026-12-31 07:28 KST
