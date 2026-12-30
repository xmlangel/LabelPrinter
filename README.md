# 꿀밤 라벨

Brother PT-P700 라벨 프린터용 앱입니다. macOS와 Windows에서 같은 코드로 동작하며, P-touch Editor가 없어도 쓸 수 있습니다.

최종 갱신: 2026-12-31 02:48 KST

## 기능

- 템플릿 라벨과 미리보기
- 글자, QR, 바코드(CODE128), 이미지, 클립아트를 글자 사이나 옆에 여러 개 넣기: 글자 줄 수에는 제한이 없습니다.
- 만든 라벨을 이름을 붙여 저장하고 다시 열기(앱 데이터 폴더의 `saved/`)
- 클립아트 찾기: P-touch Editor에서 가져온 클립아트를 분류 색인이나 이름으로 찾습니다.
- 끼워진 테이프의 폭과 색 자동 인식
- 여러 장 이어서 인쇄(20장까지): 앞쪽 빈 테이프가 첫 장에만 나옵니다.
- 앞 여백 자르기 켬/끔: 끄면 빈 테이프 약 24mm가 라벨 앞에 붙어 나옵니다.

## 실행과 빌드

```bash
npm install
npm start          # 실행
npm test           # 테스트
npm run check      # 모든 템플릿을 그려 P-touch가 그린 그림과 비교
npm run dist:mac   # dist/mac-arm64/GgulbamLabel.app
npm run dist:win   # dist/GgulbamLabel-<버전>-win.zip
```

맥에서 Windows용을 빌드할 때는 Windows용 모듈을 먼저 설치합니다. 버전은 `koffi`와 같아야 합니다.

```bash
npm install --no-save --force @koromix/koffi-win32-x64@<koffi 버전>
```

실행 파일 이름은 영문으로 둡니다. 한글 이름으로 빌드한 맥 앱은 시작하자마자 종료됐습니다.

## 템플릿

P-touch Editor가 설치된 맥에서 `npm run templates`를 실행하면 템플릿, 글꼴, 클립아트, 테두리를 앱 데이터 폴더로 가져옵니다. 다른 컴퓨터에는 그 폴더의 `library`를 zip으로 묶어 옮기고, 앱의 「파일 추가」로 넣습니다. `.lbx` 파일은 앱 데이터 폴더의 `lbx`에 넣거나 「파일 추가」로 고르면 「내 템플릿」에 나옵니다.

템플릿을 고르면 화면 아래에 파일 경로가 나오고, 「경로 복사」와 「폴더 열기」로 바로 찾아갈 수 있습니다. 라벨이 길면 「페이지 맞춤」이 전체를 한 화면에 보여 주며, `+`와 `−`로 크기를 바꿉니다. 50cm가 넘는 라벨은 미리보기만 되고 인쇄는 되지 않습니다.

프로젝트의 `lbx/`는 git에서 제외한 폴더입니다. `lbx/mine`은 앱 데이터 폴더의 `lbx`로 연결된 바로가기이고, `lbx/ptouch`는 P-touch 원본 템플릿의 사본입니다. 저장소를 새로 받으면 이 폴더는 없습니다.

템플릿, 글꼴, 클립아트, 테두리의 저작권은 Brother와 각 권리자에게 있으므로 저장소와 배포 파일에 넣지 않습니다.

## 확인하지 못한 것

- Windows에서 실제 프린터 연결
- 이 앱으로 하는 실물 인쇄와 앞 여백 자르기를 껐을 때의 절단 위치
- 여러 장을 이어서 인쇄할 때 라벨 사이의 절단

## 라이선스

[GPL-3.0](LICENSE)입니다. 이 앱을 만들 때 참고한 [RolandWarburton/ptouch-print](https://github.com/RolandWarburton/ptouch-print)와 같은 라이선스이며, 프린터 명령은 [ptouch-print](https://git.familie-radermacher.ch/linux/ptouch-print.git)를 참고했습니다.

Brother가 만들거나 보증하는 앱이 아닙니다. Brother와 P-touch는 Brother Industries, Ltd.의 상표입니다.
