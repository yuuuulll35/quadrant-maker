# 사분면 메이커

캐릭터를 끌어다 놓아 사분면 표를 만드는 편집기 — 빌드 없는 HTML·CSS·JavaScript.

**https://yuuuulll35.github.io/quadrant-maker/**

## 사용법

1. **캐릭터** 탭에서 이미지·아이콘·글자를 넣고 판 위에서 끌어 옮깁니다. 이미지는 붙여넣기(Ctrl+V)나 끌어다 놓기로도 넣을 수 있습니다.
2. 항목을 두 번 누르면 이미지 자르기, 아이콘 바꾸기, 글자 고치기가 열립니다. 모서리 점을 끌면 이름과 함께 크기가 바뀌고, 이름만 따로 키우려면 가−/가+ 버튼을 씁니다.
3. 판 위의 문구는 끌어서 원하는 자리로 옮길 수 있고(가장자리·가운데·다른 문구에 맞춰 붙습니다), 누르면 선택됩니다. 모서리를 끌어 글씨 크기를 바꿀 수 있습니다. 한 번 더 누르면 그 자리에서 고칩니다. 축·사분면·가로선 문구는 **사분면** 탭에 모여 있고, 사분면 문구와 보조 문구는 같은 탭에서 각각 켜고 끕니다.
4. **스타일** 탭에서 기본형/깔끔형, 비율, 글꼴, 색과 그라데이션을 고릅니다. 상단 캐릭터 목록은 깔끔형에서만 쓸 수 있습니다. 두 디자인의 설정은 따로 보관됩니다.
5. 휴대폰에서는 아래쪽 **설정**을 누르면 옆에서 편집 패널이 나옵니다. 판은 두 손가락이나 확대·축소 버튼으로 키우고, 키운 상태에서 끌면 화면이 움직입니다.
6. **이미지 저장**을 누르면 PNG로 바로 받고(휴대폰은 미리보기에서 저장하거나 공유), **내 작업 → 작업 저장**으로 작업 파일(`.json`)을 받아 주고받습니다. 이미지까지 파일에 담기므로 **작업 불러오기**로 열면 그대로 이어서 고칠 수 있습니다.
7. 처음 열면 나오는 안내는 **내 작업 → 사용법 보기**에서 다시 볼 수 있습니다.

작업 내용은 브라우저 안(IndexedDB)에 자동 저장되며 서버로 전송하지 않습니다.

## 단축키

| 키 | 동작 |
|---|---|
| 방향키 / Shift+방향키 | 조금 / 많이 옮기기 |
| Ctrl+Z / Ctrl+Shift+Z | 실행 취소 / 다시 실행 |
| Ctrl+D | 복제 |
| Delete | 삭제 |
| Ctrl+S | 작업 저장 |
| Ctrl+휠, 두 손가락 | 화면 확대·축소 |

## 폰트

모든 폰트는 SIL Open Font License 1.1을 따르며, 저장소에 포함하지 않고 CDN에서 불러옵니다.

| 폰트 | 쓰임 | 저작권 | 제공 |
|---|---|---|---|
| 프리텐다드 | 화면 글자 · 깔끔형 기본 · 기본형 설명과 이름 | © 2021 Kil Hyung-jin | jsDelivr |
| 도현 | 기본형 제목 · 축 · 사분면 | © 2018 The Do Hyeon Project Authors | Google Fonts |
| 노토 산스 | 선택 글꼴 | © 2014–2021 Adobe | Google Fonts |
| IBM 플렉스 산스 | 선택 글꼴 | © 2017 IBM Corp. | Google Fonts |
| 검은고딕 | 선택 글꼴 | © 2015 The Black Han Sans Project Authors | Google Fonts |
| 주아 | 선택 글꼴 | © 2018 The Jua Project Authors | Google Fonts |
| 구기 | 선택 글꼴 | © 2017 TAE System & Typefaces Co. | Google Fonts |
| 오르빗 | 선택 글꼴 | © 2022 The Orbit Project Authors | Google Fonts |
| 고운돋움 | 선택 글꼴 | © 2021 The Gowun Dodum Project Authors | Google Fonts |
| 노토 세리프 | 선택 글꼴 | © 2012 Google Inc. | Google Fonts |
| 고운바탕 | 선택 글꼴 | © 2021 The Gowun Batang Project Authors | Google Fonts |
| 나눔명조 | 선택 글꼴 | © 2010 NHN Corporation | Google Fonts |
| 함렛 | 선택 글꼴 | © 2020 The Hahmlet Project Authors | Google Fonts |
| 송명 | 선택 글꼴 | © 2018 The SongMyung Project Authors | Google Fonts |
| 갈무리11 | 선택 글꼴 | © 2019–2025 Lee Minseo (quiple) | jsDelivr |
| 개구 | 선택 글꼴 | © 2018 The Gaegu Project Authors | Google Fonts |
| 나눔손글씨 펜 | 선택 글꼴 | © 2010 NHN Corporation | Google Fonts |
| 감자꽃 | 선택 글꼴 | © YoonDesign Inc. | Google Fonts |
| 하이멜로디 | 선택 글꼴 | © YoonDesign Inc. | Google Fonts |
| 동글 | 선택 글꼴 | © 2021 The Dongle Project Authors | Google Fonts |

직접 첨부한 글꼴은 저장소에 올라가지 않으며, 작업 파일에 담아 나눌 때는 그 글꼴의 라이선스를 확인해 주세요.

## 아이콘

입체 아이콘은 Microsoft [Fluent Emoji](https://github.com/microsoft/fluentui-emoji)(MIT)이며 `@lobehub/fluent-emoji-3d` 패키지를 jsDelivr에서 불러옵니다. 아이콘 모양을 '기기 기본'으로 바꾸면 보는 기기의 시스템 글꼴로 표시됩니다.
