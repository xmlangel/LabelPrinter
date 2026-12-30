# 개발 안내

앱을 소스에서 실행하고 설치 파일을 만드는 방법입니다. 앱만 쓰려면 [README](README.md)를 보세요.

## 실행과 빌드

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

프린터 없이 화면과 대기열을 확인하려면 가짜 프린터로 실행합니다. 숫자는 한 장에 걸리는 시간(초)입니다.

```bash
GGULBAM_FAKE_PRINTER=5 npm start
```

설치 파일은 `npm run dist:win`을 돌린 다음 Windows에서 [Inno Setup](https://jrsoftware.org/isinfo.php) 7로 만듭니다.

```bash
ISCC /DAppVersion=<버전> installer\LabelPrinter.iss
```

Windows의 npm 11에서 실행 파일이 안 만들어지면 설치 스크립트가 막힌 것입니다. 아래 명령을 실행하고 다시 설치하세요.

```bash
npm install-scripts approve electron koffi electron-winstaller
```

템플릿, 클립아트, 테두리 목록은 `tools/build-templates.py`, `tools/build-clips.py`, `tools/build-frames.py`로 다시 만들 수 있습니다.

최종 갱신: 2026-12-31 05:25 KST
