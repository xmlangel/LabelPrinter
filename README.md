# Label Printer

Brother PT-P700으로 라벨을 만들고 뽑는 앱입니다. 맥과 Windows에서 쓸 수 있고 P-touch Editor는 없어도 됩니다.

![라벨 만들기 화면. 이미지와 글자, QR을 한 줄에 넣은 모습](docs/images/make.png)

## 만든 이유

맥에서 P-touch Editor로 글자를 치다가 방향키로 커서를 옮기면 프로그램이 자꾸 죽었습니다(macOS 27.3, P-touch Editor 5.3.25). 라벨 하나 뽑는데 몇 번씩 다시 켜다가 그냥 하나 만들었습니다.

## 설치

[릴리스](https://github.com/xmlangel/LabelPrinter/releases/latest)에서 받으세요. 앱을 지워도 저장한 라벨은 남습니다.

**Windows (64비트)**: `LabelPrinter-Setup-<버전>.exe`를 실행합니다. 「PC 보호」 창이 뜨면 「추가 정보」 → 「실행」을 누르세요. 코드 서명을 안 해서 나오는 창입니다.

**맥 (M1 이후)**: `LabelPrinter-<버전>-mac-arm64.dmg`를 열고 앱을 응용 프로그램 폴더로 옮깁니다. 처음에는 막히는데, 「시스템 설정 → 개인정보 보호 및 보안」에서 「그래도 열기」를 누르면 열립니다. Intel 맥은 지원하지 않습니다.

## 할 수 있는 것

- 글자 사이에 QR, 바코드(CODE128), 이미지, 클립아트 넣기. 개수와 줄 수 제한 없음
- [템플릿 36개](#템플릿)와 클립아트 3,937개 기본 제공
- P-touch에서 만든 `.lbx` 파일 열기
- 만든 라벨을 저장하고 목록에서 골라 다시 열기
- 끼워 둔 테이프의 폭과 색 자동 인식
- 한 번에 20장까지 이어서 인쇄
- 앞쪽 빈 테이프(약 24mm) 자르기 켬/끔

<img src="docs/images/label-qr.png" alt="QR과 두 줄 글자가 있는 라벨" height="120">

<img src="docs/images/label-barcode.png" alt="창고 A-12 글자와 바코드가 있는 라벨" height="120">

<img src="docs/images/label-image.png" alt="꽃 그림과 화분 물 주기 글자, QR이 있는 라벨" height="120">

![저장한 라벨 목록 화면](docs/images/saved.png)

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

가지고 있는 `.lbx` 파일은 「파일 추가」로 넣습니다. P-touch 내장 클립아트나 테두리를 쓴 파일이라면 그 자리는 비어 보입니다. Brother 저작물이라 앱에 넣지 않았습니다. 50cm가 넘는 라벨은 미리보기만 되고 인쇄는 안 됩니다.

## 직접 빌드하기

```bash
npm install
npm start          # 실행
npm test           # 테스트
npm run dist:mac   # dist/LabelPrinter-<버전>-mac-arm64.dmg
npm run dist:win   # dist/LabelPrinter-<버전>-win.zip
```

맥에서 Windows용을 빌드하려면 `koffi`와 같은 버전의 Windows 모듈이 필요합니다.

```bash
npm install --no-save --force @koromix/koffi-win32-x64@<koffi 버전>
```

설치 파일은 `npm run dist:win`을 돌린 다음 Windows에서 [Inno Setup](https://jrsoftware.org/isinfo.php) 7로 만듭니다.

```bash
ISCC /DAppVersion=<버전> installer\LabelPrinter.iss
```

Windows의 npm 11에서 실행 파일이 안 만들어지면 설치 스크립트가 막힌 것입니다. 아래 명령을 실행하고 다시 설치하세요.

```bash
npm install-scripts approve electron koffi electron-winstaller
```

템플릿과 클립아트 목록은 `tools/build-templates.py`와 `tools/build-clips.py`로 다시 만들 수 있습니다.

## 가져다 쓴 것

앱의 출발점은 [RolandWarburton/ptouch-print](https://github.com/RolandWarburton/ptouch-print)(GPL-3.0)입니다. PT-P700에 보내는 인쇄 명령을 이 코드에서 보고 JavaScript로 다시 짰습니다. 이름이 같은 [Dominic Radermacher의 ptouch-print](https://git.familie-radermacher.ch/linux/ptouch-print.git)와 [Brother 래스터 명령 문서](https://download.brother.com/welcome/docp000771/cv_ptp700_jpn_raster_101.pdf)는 테이프 색과 상태값, 오류 코드를 맞춰 볼 때 참고했습니다.

클립아트는 아래 오픈소스를 썼습니다. Material Design Icons에서 상표와 화면 버튼용 아이콘은 뺐습니다.

| 이름 | 만든 곳 | 라이선스 |
|---|---|---|
| [Noto Emoji](https://github.com/googlefonts/noto-emoji) | Google | [OFL 1.1](assets/clips/NotoEmoji-OFL.txt) |
| [Material Design Icons 7.4.47](https://github.com/Templarian/MaterialDesign) | Pictogrammers | [Apache 2.0](assets/clips/materialdesignicons-LICENSE.txt) |
| [Unicode CLDR 48](https://github.com/unicode-org/cldr-json) (한글 이름과 검색어) | Unicode | [Unicode License](assets/clips/CLDR-LICENSE.txt) |

## 라이선스

[GPL-3.0](LICENSE). 원본인 RolandWarburton/ptouch-print와 같습니다.

Brother와 관계없는 개인 프로젝트입니다. Brother와 P-touch는 Brother Industries, Ltd.의 상표입니다.

최종 갱신: 2026-12-31 03:52 KST
