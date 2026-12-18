# 별깡이의 하루 🐶

Windows x64 데스크톱 펫 · v2.1.0

[윈도우 ZIP 다운로드](../../releases/download/v2.1.0/Byeolkkangi_Windows_2.1.zip) · [사용 안내](guide.txt)

![별깡이의 6가지 새 공간](Byeolkkangi_Scenes.jpg)

## 시작하기

기존 앱을 트레이에서 종료하고 데이터를 백업해 주세요. 릴리스 ZIP을 새 폴더에 모두 풀고 **별깡이의 하루.exe**를 실행하세요.

- 활동에 맞춰 자동으로 전환되는 9개 장소와 수동 선택
- 음악방에서 유튜브 한 곡 연결, LRCLIB 시간 가사 검색, LRC 불러오기
- 바탕화면 별깡이의 통통 댄스, 살랑살랑, 앞발 응원

실제 Windows 실행과 유튜브 온라인 재생은 확인이 필요합니다. 음악방 안의 기록은 임시 저장됩니다.

## 개발용 실행

Node.js와 npm이 설치된 환경에서 아래 명령을 사용하세요.

```sh
npm install
npm start
```

Windows용 패키지는 Windows에서 `npm run pack:win`으로 생성할 수 있습니다. 원본 Windows 배포판에서 가져온 렌더러와 펫은 번들 JS 형태입니다. 별도 편집용 음악방 코드와 배경 제작 파일은 릴리스의 Extras ZIP에 있습니다.
