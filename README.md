# Label Printer

Brother PT-P700으로 라벨을 만들고 뽑는 앱입니다. Mac과 Windows에서 쓸 수 있습니다.

![라벨 만들기 화면. 이미지와 글자, QR을 한 줄에 넣은 모습](docs/images/make.png)

## 이런 데 씁니다

- **집:** 냉장고 보관 날짜, 양념통, 아이 이름표, 전선 구분
- **사무실:** 서류철, 비품 번호, 회의실 안내
- **매장:** 와이파이 QR, 개봉한 날짜, 화장실 안내
- **창고:** 선반 위치 바코드, 상자 내용물, 부품 서랍

## 주요 기능

- **라벨 만들기:** 글자 사이에 QR, 바코드 14종, 이미지, 클립아트 3,937개, 테두리 115개를 넣습니다. [자세히](https://github.com/xmlangel/LabelPrinter/wiki/라벨-만들기)
- **템플릿:** 36개가 들어 있고, P-touch에서 만든 `.lbx` 파일도 엽니다. [자세히](https://github.com/xmlangel/LabelPrinter/wiki/템플릿-쓰기) · [목록](https://github.com/xmlangel/LabelPrinter/wiki/템플릿-목록)
- **저장과 인쇄:** 만든 라벨을 저장해 두고 다시 엽니다. 한 번에 20장까지 인쇄합니다. [자세히](https://github.com/xmlangel/LabelPrinter/wiki/저장과-인쇄)
- **빈 테이프 아끼기:** 마지막 라벨을 프린터 안에 두었다가 다음 라벨을 인쇄할 때 내보냅니다. [자세히](https://github.com/xmlangel/LabelPrinter/wiki/저장과-인쇄#빈-테이프-아끼기)
- **웹 접속:** 같은 와이파이의 휴대폰이나 다른 PC에서 브라우저로 인쇄합니다. [자세히](https://github.com/xmlangel/LabelPrinter/wiki/웹-접속)
- **프린터 설정:** 테이프 폭과 색을 자동으로 읽고, 자동 꺼짐 시간을 바꿉니다. [자세히](https://github.com/xmlangel/LabelPrinter/wiki/설치와-연결#프린터-전원-설정)
- **안내와 알림 창:** 라벨이 너무 짧거나 글자가 작으면 인쇄 전에 알려 주고, 인쇄에 실패하면 알림 창을 띄웁니다. [자세히](https://github.com/xmlangel/LabelPrinter/wiki/문제-해결)

웹 접속은 처음부터 켜져 있고 접속 번호는 `123456`입니다. 집이 아니면 앱에서 [번호를 바꾸세요](https://github.com/xmlangel/LabelPrinter/wiki/웹-접속#접속-번호-바꾸기).

<img src="docs/images/label-qr.png" alt="QR과 두 줄 글자가 있는 라벨" height="100"> <img src="docs/images/label-barcode.png" alt="창고 A-12 글자와 바코드가 있는 라벨" height="100">

## 설치

[릴리스](https://github.com/xmlangel/LabelPrinter/releases/latest)에서 받으세요.

**Windows (64비트)**: `LabelPrinter-Setup-<버전>.exe`를 실행합니다. 「PC 보호」 창이 뜨면 「추가 정보」 → 「실행」을 누르세요. 코드 서명을 안 해서 나오는 창입니다.

**맥 (M1 이후)**: `LabelPrinter-<버전>-mac-arm64.dmg`를 열고 앱을 응용 프로그램 폴더로 옮깁니다. 처음에는 막히는데, 「시스템 설정 → 개인정보 보호 및 보안」에서 「그래도 열기」를 누르면 열립니다. Intel 맥은 지원하지 않습니다.

자세한 설치 방법은 [설치와 연결](https://github.com/xmlangel/LabelPrinter/wiki/설치와-연결)에, 소스에서 직접 빌드하는 방법은 [개발 안내](DEVELOPMENT.md)에 있습니다.

## 사용설명서

화면과 함께 보는 설명은 [사용설명서](https://github.com/xmlangel/LabelPrinter/wiki)에 있습니다. 프린터를 못 찾거나 인쇄가 안 되면 [문제 해결](https://github.com/xmlangel/LabelPrinter/wiki/문제-해결)을 보세요.

## 만든 이유

맥에서 P-touch Editor로 글자를 치다가 방향키로 커서를 옮기면 프로그램이 자꾸 죽었습니다(macOS 27.3, P-touch Editor 5.3.25). 라벨 하나 뽑는데 몇 번씩 다시 켜다가 그냥 하나 만들었습니다.

## 출처와 라이선스

[GPL-3.0](LICENSE). 앱의 출발점은 같은 라이선스인 [RolandWarburton/ptouch-print](https://github.com/RolandWarburton/ptouch-print)입니다. 클립아트, 테두리, 템플릿, 바코드에 쓴 오픈소스는 [출처와 라이선스](docs/CREDITS.md)에 있습니다.

Brother와 관계없는 개인 프로젝트입니다. Brother와 P-touch는 Brother Industries, Ltd.의 상표입니다.

최종 갱신: 2026-12-31 07:38 KST
