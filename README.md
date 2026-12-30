# Label Printer

Brother PT-P700으로 라벨을 만들고 뽑는 앱입니다. Mac과 Windows에서 쓸 수 있습니다.

![라벨 만들기 화면. 이미지와 글자, QR을 한 줄에 넣은 모습](docs/images/make.png)

## 이런 데 씁니다

- **집:** 냉장고 보관 날짜, 양념통, 아이 이름표, 전선 구분
- **사무실:** 서류철, 비품 번호, 회의실 안내
- **매장:** 와이파이 QR, 개봉한 날짜, 화장실 안내
- **창고:** 선반 위치 바코드, 상자 내용물, 부품 서랍

## 주요 기능

### 휴대폰과 다른 PC에서 웹으로 인쇄

PT-P700은 USB로만 연결하는 프린터라 휴대폰에서 바로 인쇄할 수 없습니다. 프린터를 연결한 컴퓨터에서 이 앱을 켜 두면, 같은 와이파이에 있는 휴대폰이나 다른 PC의 브라우저로 접속해 라벨을 만들고 인쇄할 수 있습니다.

<img src="docs/images/manual/web.png" alt="주소, QR, 접속 번호가 있는 웹 접속 창" height="380"> <img src="docs/images/phone.png" alt="휴대폰 브라우저에서 회의실 A 라벨을 만드는 화면" height="380">

휴대폰은 앱에 나온 QR을 찍으면 접속됩니다. PC는 주소를 열고 접속 번호를 입력합니다. 처음 번호는 `123456`이니, 집이 아니면 [번호를 바꾸세요](https://github.com/xmlangel/LabelPrinter/wiki/웹-접속#접속-번호-바꾸기). [자세히](https://github.com/xmlangel/LabelPrinter/wiki/웹-접속)

### 라벨 만들기

글자 사이에 QR, 바코드 14종, 이미지, 클립아트 3,937개, 테두리 115개를 넣습니다. [자세히](https://github.com/xmlangel/LabelPrinter/wiki/라벨-만들기)

<img src="docs/images/label-qr.png" alt="QR과 두 줄 글자가 있는 라벨" height="100"> <img src="docs/images/label-barcode.png" alt="창고 A-12 글자와 바코드가 있는 라벨" height="100">

### 템플릿

템플릿 36개가 들어 있고, P-touch에서 만든 `.lbx` 파일도 엽니다. [자세히](https://github.com/xmlangel/LabelPrinter/wiki/템플릿-쓰기) · [목록](https://github.com/xmlangel/LabelPrinter/wiki/템플릿-목록)

## 설치

[릴리스](https://github.com/xmlangel/LabelPrinter/releases/latest)에서 받으세요.

**Windows (64비트)**: `LabelPrinter-Setup-<버전>.exe`를 실행합니다. 「PC 보호」 창이 뜨면 「추가 정보」 → 「실행」을 누르세요. 코드 서명을 안 해서 나오는 창입니다.

**맥 (M1 이후)**: `LabelPrinter-<버전>-mac-arm64.dmg`를 열고 앱을 응용 프로그램 폴더로 옮깁니다. 처음에는 막히는데, 「시스템 설정 → 개인정보 보호 및 보안」에서 「그래도 열기」를 누르면 열립니다. Intel 맥은 지원하지 않습니다.

자세한 설치 방법은 [설치와 연결](https://github.com/xmlangel/LabelPrinter/wiki/설치와-연결)에, 소스에서 직접 빌드하는 방법은 [개발 안내](DEVELOPMENT.md)에 있습니다.

## 사용설명서

화면과 함께 보는 설명은 [사용설명서](https://github.com/xmlangel/LabelPrinter/wiki)에 있습니다. 프린터를 못 찾거나 인쇄가 안 되면 [문제 해결](https://github.com/xmlangel/LabelPrinter/wiki/문제-해결)을 보세요.

## 만든 이유

맥에서 P-touch Editor로 글자를 치다가 방향키로 커서를 옮기면 프로그램이 자꾸 죽었습니다(macOS 27.3, P-touch Editor 5.3.25). 라벨 하나 뽑는데 몇 번씩 다시 켜다가 그냥 하나 만들었습니다.

PT-P700은 구형 모델이라 블루투스와 와이파이 기능이 없습니다. USB로 연결한 컴퓨터에서만 인쇄할 수 있어 불편했고, 그 불편을 없애려고 휴대폰이나 다른 PC에서도 인쇄할 수 있게 만들었습니다.

## 출처와 라이선스

[GPL-3.0](LICENSE). 앱의 출발점은 같은 라이선스인 [RolandWarburton/ptouch-print](https://github.com/RolandWarburton/ptouch-print)입니다. 클립아트, 테두리, 템플릿, 바코드에 쓴 오픈소스는 [출처와 라이선스](docs/CREDITS.md)에 있습니다.

Brother와 관계없는 개인 프로젝트입니다. Brother와 P-touch는 Brother Industries, Ltd.의 상표입니다.

최종 갱신: 2026-12-31 07:42 KST
