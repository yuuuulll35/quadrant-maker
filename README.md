# 사분면 메이커

캐릭터를 끌어다 놓아 사분면 표를 만드는 편집기. 설치나 빌드 없이 `index.html`을 열면 되는 정적 사이트입니다.

## 사용법

1. **캐릭터** 탭에서 이미지·아이콘·글자를 넣고 판 위에서 끌어 옮깁니다. 이미지는 붙여넣기(Ctrl+V)나 끌어다 놓기로도 넣을 수 있습니다.
2. 항목을 두 번 누르면 이미지 자르기, 아이콘 바꾸기, 글자 고치기가 열립니다. 모서리 점을 끌면 이름과 함께 크기가 바뀌고, 이름만 따로 키우려면 가−/가+ 버튼을 씁니다.
3. 판 위의 문구는 끌어서 원하는 자리로 옮길 수 있고(가장자리·가운데·다른 문구에 맞춰 붙습니다), 누르면 선택됩니다. 모서리를 끌어 글씨 크기를 바꿀 수 있습니다. 한 번 더 누르면 그 자리에서 고칩니다. 축·사분면·눈금 문구는 **사분면** 탭에 모여 있고, 사분면 보조 문구는 같은 탭에서 켜고 끕니다.
4. **스타일** 탭에서 기본형/깔끔형, 상단 캐릭터 목록, 비율, 글꼴, 색과 그라데이션을 고릅니다. 두 디자인의 설정은 따로 보관됩니다.
5. **이미지 저장**으로 PNG·JPG를 받고, **파일 → 파일로 저장**으로 작업 파일(`.json`)을 받아 주고받습니다.

작업 내용은 브라우저 안(IndexedDB)에 자동 저장되며 서버로 전송하지 않습니다.

## 단축키

| 키 | 동작 |
|---|---|
| 방향키 / Shift+방향키 | 조금 / 많이 옮기기 |
| Ctrl+Z / Ctrl+Shift+Z | 실행 취소 / 다시 실행 |
| Ctrl+D | 복제 |
| Delete | 삭제 |
| Ctrl+S | 파일로 저장 |
| Ctrl+휠 | 화면 확대·축소 |

## 폰트

모든 폰트는 SIL Open Font License 1.1을 따르며, 저장소에 포함하지 않고 CDN에서 불러옵니다.

| 폰트 | 저작권 | 제공 |
|---|---|---|
| 프리텐다드 | © 2021 길형진(Kil Hyung-jin) | jsDelivr |
| 갈무리11 | © 2019–2025 Lee Minseo (quiple) | jsDelivr |
| 노토 산스 · 노토 세리프 | © Google LLC · Adobe | Google Fonts |
| IBM 플렉스 산스 | © IBM Corp. | Google Fonts |
| 도현 · 주아 | © 우아한형제들(Woowa Brothers) | Google Fonts |
| 고운돋움 · 고운바탕 | © 류양희(Yanghee Ryu) | Google Fonts |
| 나눔명조 · 나눔손글씨 펜 | © NAVER Corporation | Google Fonts |
| 송명 | © JIKJI SOFT | Google Fonts |
| 검은고딕 · 구기 · 오르빗 · 함렛 · 개구 · 감자꽃 · 하이멜로디 · 동글 | © 각 폰트 프로젝트 저작자 | Google Fonts |

## 아이콘

입체 아이콘은 Microsoft [Fluent Emoji](https://github.com/microsoft/fluentui-emoji)(MIT)이며 `@lobehub/fluent-emoji-3d` 패키지를 jsDelivr에서 불러옵니다.
