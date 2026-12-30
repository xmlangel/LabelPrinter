; Windows 설치 파일. Inno Setup 으로 만든다: ISCC /DAppVersion=<버전> installer\LabelPrinter.iss
; 먼저 npm run dist:win 으로 dist\win-unpacked 를 만들어 둔다.
#ifndef AppVersion
  #error AppVersion 을 지정하세요
#endif
#ifndef Source
  #define Source "..\dist\win-unpacked"
#endif
#define Exe "Label Printer.exe"

[Setup]
; AppId 를 바꾸면 이전 버전 위에 설치되지 않고 따로 설치된다
AppId={{8EA8A88D-78F5-4E2C-8FA6-683CF0008B5A}
AppName=Label Printer
AppVersion={#AppVersion}
AppPublisher=Kwangmyung Kim
AppPublisherURL=https://github.com/xmlangel/LabelPrinter
AppSupportURL=https://github.com/xmlangel/LabelPrinter/issues
DefaultDirName={autopf}\Label Printer
DisableProgramGroupPage=yes
; 관리자 권한 없이 지금 사용자에게만 설치한다
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
SetupIconFile=icon.ico
UninstallDisplayIcon={app}\{#Exe}
OutputDir=..\dist
OutputBaseFilename=LabelPrinter-Setup-{#AppVersion}
Compression=lzma2
SolidCompression=yes
WizardStyle=modern

[Languages]
Name: "ko"; MessagesFile: "compiler:Languages\Korean.isl"
Name: "en"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"

[InstallDelete]
; 새 버전에서 빠진 파일이 남지 않게 한다. 저장한 라벨은 다른 폴더(%APPDATA%\ggulbam-label)에 있다
Type: filesandordirs; Name: "{app}\resources"

[Files]
Source: "{#Source}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{autoprograms}\Label Printer"; Filename: "{app}\{#Exe}"
Name: "{autodesktop}\Label Printer"; Filename: "{app}\{#Exe}"; Tasks: desktopicon

[Run]
Filename: "{app}\{#Exe}"; Description: "{cm:LaunchProgram,Label Printer}"; Flags: nowait postinstall skipifsilent
