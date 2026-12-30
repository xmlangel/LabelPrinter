# Label Printer

Brother PT-P700 라벨 프린터용 앱입니다. macOS와 Windows에서 같은 코드로 동작하며, P-touch Editor가 없어도 쓸 수 있습니다.

최종 갱신: 2026-12-31 03:44 KST

![라벨 만들기 화면. 이미지와 글자, QR을 한 줄에 넣은 모습](docs/images/make.png)

![기본 템플릿 목록에서 어린이 이름표를 골라 이름을 바꾼 화면](docs/images/templates.png)

## 만든 이유

맥에서 Brother P-touch Editor로 라벨을 만들 때, 글자를 입력하다가 커서(방향키)를 누르면 프로그램이 자꾸 종료됐습니다. macOS 27.3과 P-touch Editor 5.3.25에서 겪은 일입니다. 그래서 P-touch Editor 없이 라벨을 만들고 인쇄할 수 있는 앱을 직접 만들었습니다.

## 기능

- 기본 템플릿 36개: 설치하면 바로 쓸 수 있고, 글자와 코드 내용을 바꿔 인쇄합니다. 직접 만든 `.lbx` 파일도 열 수 있습니다.
- 글자, QR, 바코드(CODE128), 이미지, 클립아트를 글자 사이나 옆에 여러 개 넣기: 글자 줄 수에는 제한이 없습니다.
- 만든 라벨을 이름을 붙여 저장하고 다시 열기(앱 데이터 폴더의 `saved/`)
- 오픈소스 클립아트 3,937개: 설치하면 바로 쓸 수 있고, 분류 색인이나 한글·영문 이름으로 찾습니다.
- 끼워진 테이프의 폭과 색 자동 인식
- 여러 장 이어서 인쇄(20장까지): 앞쪽 빈 테이프가 첫 장에만 나옵니다.
- 앞 여백 자르기 켬/끔: 끄면 빈 테이프 약 24mm가 라벨 앞에 붙어 나옵니다.

## 만든 라벨

아래 세 라벨은 18mm 테이프용으로 만든 미리보기입니다. 차례대로 글자 왼쪽에 QR을 크게 넣은 라벨, 글자 옆에 바코드를 넣은 라벨, 이미지와 글자, QR을 한 줄에 넣은 라벨입니다.

<img src="docs/images/label-qr.png" alt="QR과 두 줄 글자가 있는 라벨" height="120">

<img src="docs/images/label-barcode.png" alt="창고 A-12 글자와 바코드가 있는 라벨" height="120">

<img src="docs/images/label-image.png" alt="꽃 그림과 화분 물 주기 글자, QR이 있는 라벨" height="120">

저장한 라벨은 목록에서 골라 다시 열 수 있습니다.

![저장한 라벨 목록 화면](docs/images/saved.png)

## 설치

설치 파일은 [릴리스](https://github.com/xmlangel/LabelPrinter/releases/latest)에 있습니다. 앱을 제거해도 저장한 라벨은 남습니다.

### Windows

`LabelPrinter-Setup-<버전>.exe`를 받아 실행합니다. 64비트 Windows용이며, 관리자 권한 없이 지금 쓰는 계정에만 설치됩니다. 새 버전은 그 위에 다시 설치하면 됩니다.

설치 파일에 코드 서명이 없어 Windows가 「PC 보호」 창을 띄울 수 있습니다. 그때는 「추가 정보」를 누르고 「실행」을 고르면 됩니다.

### macOS

`LabelPrinter-<버전>-mac-arm64.dmg`를 열고 Label Printer를 응용 프로그램 폴더로 끌어 넣습니다. Apple Silicon(M1 이후) 맥용이며, Intel 맥에서는 실행되지 않습니다.

Apple의 공증을 받지 않은 앱이라 처음 열 때 막힙니다. 한 번 열어 본 뒤 「시스템 설정 → 개인정보 보호 및 보안」 아래쪽에서 「그래도 열기」를 누르면 됩니다.

## 실행과 빌드

```bash
npm install
npm start          # 실행
npm test           # 테스트
npm run dist:mac   # dist/LabelPrinter-<버전>-mac-arm64.dmg
npm run dist:win   # dist/LabelPrinter-<버전>-win.zip
```

맥에서 Windows용을 빌드할 때는 Windows용 모듈을 먼저 설치합니다. 버전은 `koffi`와 같아야 합니다.

```bash
npm install --no-save --force @koromix/koffi-win32-x64@<koffi 버전>
```

설치 파일은 Windows에서 [Inno Setup](https://jrsoftware.org/isinfo.php) 7로 만듭니다. `dist/win-unpacked`가 있는 상태에서 아래 명령을 실행하면 `dist/LabelPrinter-Setup-<버전>.exe`가 나옵니다.

```bash
ISCC /DAppVersion=<버전> installer\LabelPrinter.iss
```

실행 파일 이름은 영문으로 둡니다. 한글 이름으로 빌드한 맥 앱은 시작하자마자 종료됐습니다.

Windows의 npm 11에서는 설치 스크립트가 막혀 실행 파일이 만들어지지 않을 수 있습니다. 그때는 아래 명령을 한 번 실행한 뒤 다시 설치합니다.

```bash
npm install-scripts approve electron koffi electron-winstaller
```

## 프린터를 찾지 못할 때

프린터의 Editor Lite 버튼에 초록 불이 켜져 있으면 컴퓨터가 프린터를 저장 장치로 인식하므로 앱에서 인쇄할 수 없습니다. 불이 꺼질 때까지 버튼을 몇 초간 누르세요.

## 템플릿

기본 템플릿은 이름표, 사무실, 주방, 전선, 창고, 안내, 생활, 분리수거로 나뉘어 있습니다. 34개는 이 프로젝트에서 직접 만들었고, 공구함용 2개는 [rebma-io/brother-label-templates](https://github.com/rebma-io/brother-label-templates)([CC0 1.0](assets/templates/rebma-io-LICENSE.txt))에서 가져왔습니다. 그림은 모두 아래의 기본 클립아트입니다. 테이프 폭이 달라도 폭에 맞춰 크기가 바뀝니다. 템플릿은 `python3 tools/build-templates.py`로 다시 만듭니다.

「파일 추가」로 고르거나 「내 템플릿 폴더」에 넣은 `.lbx` 파일은 「내 템플릿」에 나옵니다. 화면 아래에는 그 파일의 경로가 나오고, 「경로 복사」와 「폴더 열기」로 바로 찾아갈 수 있습니다. 라벨이 길면 「페이지 맞춤」이 전체를 한 화면에 보여 주며, `+`와 `−`로 크기를 바꿉니다. 50cm가 넘는 라벨은 미리보기만 되고 인쇄는 되지 않습니다.

P-touch Editor에 들어 있는 템플릿, 글꼴, 클립아트, 테두리는 저작권이 Brother와 각 권리자에게 있어 이 앱에 넣지 않습니다. 그래서 `.lbx` 파일이 P-touch의 내장 클립아트나 테두리를 쓰면 그 그림은 비어 있고, 화면에 「표시하지 못하는 그림」으로 개수가 나옵니다.

## 기본 클립아트

앱에 들어 있는 클립아트는 모두 공개된 오픈소스입니다. 글꼴 파일은 원본 그대로이고, 분류와 한글 검색어를 담은 목록만 새로 만들었습니다. 라이선스 전문은 [assets/clips](assets/clips)에 함께 있습니다.

| 이름 | 만든 곳 | 라이선스 | 쓰는 곳 |
|---|---|---|---|
| [Noto Emoji](https://github.com/googlefonts/noto-emoji) | Google | [OFL 1.1](assets/clips/NotoEmoji-OFL.txt) | 이모지, 동물, 음식 등의 흑백 그림 |
| [Material Design Icons 7.4.47](https://github.com/Templarian/MaterialDesign) | Pictogrammers | [Apache 2.0](assets/clips/materialdesignicons-LICENSE.txt) | 집, 공구, 교통, 사무 등의 그림 |
| [Unicode CLDR 48](https://github.com/unicode-org/cldr-json) | Unicode | [Unicode License](assets/clips/CLDR-LICENSE.txt) | 이모지의 한글 이름과 검색어 |

Material Design Icons에서 상표와 화면 단추용 그림은 뺐습니다. 목록은 `python3 tools/build-clips.py`로 다시 만듭니다.

## 원본 출처

- [RolandWarburton/ptouch-print](https://github.com/RolandWarburton/ptouch-print)(GPL-3.0): 이 앱의 출발점입니다. PT-P700으로 보내는 인쇄 명령을 참고해 JavaScript로 다시 작성했습니다.
- [ptouch-print](https://git.familie-radermacher.ch/linux/ptouch-print.git)(Dominic Radermacher): 이름이 같은 별개의 프로젝트입니다. 테이프 색과 상태값을 확인할 때 참고했습니다.
- [Brother PT-P700 래스터 명령 문서](https://download.brother.com/welcome/docp000771/cv_ptp700_jpn_raster_101.pdf): 프린터의 상태값과 오류 코드를 이 문서와 대조했습니다.

## 라이선스

원본인 RolandWarburton/ptouch-print와 같은 [GPL-3.0](LICENSE)입니다.

Brother가 만들거나 보증하는 앱이 아닙니다. Brother와 P-touch는 Brother Industries, Ltd.의 상표입니다.
