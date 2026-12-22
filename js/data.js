'use strict';

const GF = 'https://fonts.googleapis.com/css2?display=swap&family=';
const EMOJI_CDN = 'https://cdn.jsdelivr.net/npm/@lobehub/fluent-emoji-3d@1.1.0/assets/';

const FONTS = {
  pretendard: { name: '프리텐다드', family: 'Pretendard Variable', bold: 800, css: 'https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css' },
  notosans: { name: '노토 산스', family: 'Noto Sans KR', bold: 700, css: GF + 'Noto+Sans+KR:wght@400;700' },
  plex: { name: 'IBM 플렉스 산스', family: 'IBM Plex Sans KR', bold: 700, css: GF + 'IBM+Plex+Sans+KR:wght@400;700' },
  dohyeon: { name: '도현', family: 'Do Hyeon', bold: 400, css: GF + 'Do+Hyeon' },
  blackhan: { name: '검은고딕', family: 'Black Han Sans', bold: 400, css: GF + 'Black+Han+Sans' },
  jua: { name: '주아', family: 'Jua', bold: 400, css: GF + 'Jua' },
  gugi: { name: '구기', family: 'Gugi', bold: 400, css: GF + 'Gugi' },
  orbit: { name: '오르빗', family: 'Orbit', bold: 400, css: GF + 'Orbit' },
  gowundodum: { name: '고운돋움', family: 'Gowun Dodum', bold: 400, css: GF + 'Gowun+Dodum' },
  notoserif: { name: '노토 세리프', family: 'Noto Serif KR', bold: 700, css: GF + 'Noto+Serif+KR:wght@400;700' },
  gowunbatang: { name: '고운바탕', family: 'Gowun Batang', bold: 700, css: GF + 'Gowun+Batang:wght@400;700' },
  nanummyeongjo: { name: '나눔명조', family: 'Nanum Myeongjo', bold: 700, css: GF + 'Nanum+Myeongjo:wght@400;700' },
  hahmlet: { name: '함렛', family: 'Hahmlet', bold: 700, css: GF + 'Hahmlet:wght@400;700' },
  songmyung: { name: '송명', family: 'Song Myung', bold: 400, css: GF + 'Song+Myung' },
  galmuri: { name: '갈무리11', family: 'Galmuri11', bold: 700, css: 'https://cdn.jsdelivr.net/npm/galmuri@2.40.3/dist/galmuri.css' },
  gaegu: { name: '개구', family: 'Gaegu', bold: 700, css: GF + 'Gaegu:wght@400;700' },
  nanumpen: { name: '나눔손글씨 펜', family: 'Nanum Pen Script', bold: 400, css: GF + 'Nanum+Pen+Script' },
  gamja: { name: '감자꽃', family: 'Gamja Flower', bold: 400, css: GF + 'Gamja+Flower' },
  himelody: { name: '하이멜로디', family: 'Hi Melody', bold: 400, css: GF + 'Hi+Melody' },
  dongle: { name: '동글', family: 'Dongle', bold: 700, css: GF + 'Dongle:wght@400;700' }
};

const RATIOS = {
  '1:1': [1200, 1200],
  '4:5': [1200, 1500],
  '3:4': [1200, 1600],
  '4:3': [1200, 900]
};

const THEMES = {
  basic: {
    ratio: '1:1', align: 'left', bg: '#FFFFFF', plotBg: '#FFFFFF', line: '#000000', lineW: 8,
    grid: true, gridColor: '#EFEFEF', legend: false, count: false,
    title: '#1B1B1B', desc: '#5F6268', credit: '#9599A0', quad: '#000000', tick: '#D0D0D0', name: '#111111',
    axis: { top: '#000000', bottom: '#000000', left: '#000000', right: '#000000' },
    sizes: { title: 58, axis: 46, quad: 36, name: 17 },
    grad: { title: '', quad: '', top: '', bottom: '', left: '', right: '' },
    scale: {}, pos: {},
    fonts: { title: 'dohyeon', desc: 'pretendard', board: 'dohyeon', name: 'pretendard' }
  },
  clean: {
    ratio: '4:5', align: 'left', bg: '#EFEFEF', plotBg: '#FFFFFF', line: '#000000', lineW: 7,
    grid: false, gridColor: '#EFEFEF', legend: true, count: false,
    title: '#17181B', desc: '#5F6268', credit: '#9599A0', quad: '#D3D9E9', tick: '#C3C9D8', name: '#111111',
    axis: { top: '#17181B', bottom: '#17181B', left: '#17181B', right: '#17181B' },
    sizes: { title: 48, axis: 28, quad: 50, name: 18 },
    grad: { title: '', quad: '', top: '', bottom: '', left: '', right: '' },
    scale: {}, pos: {},
    fonts: { title: 'pretendard', desc: 'pretendard', board: 'pretendard', name: 'pretendard' }
  }
};

const EMOJI = {
  '표정': '🥺 😀 😄 😆 🤣 😊 😇 🥰 😍 🤩 😘 😋 😛 😜 🤪 🤗 🤭 🤫 🤔 🫡 🤐 😐 😑 😶 😏 😒 🙄 😬 😌 😔 😪 😴 😷 🤒 🤕 🤢 🥵 🥶 🥴 😵 🤯 🤠 🥳 😎 🤓 🧐 😕 😟 😮 😳 🥹 😨 😰 😢 😭 😱 😖 😞 😫 🥱 😤 😡 😠 🤬 😈 👿 💀 💩 🤡 👹 👺 👻 👽 👾 🤖',
  '인물': '👶 🧒 👦 👧 🧑 👨 👩 🧓 👴 👵 👮 🕵️ 💂 🥷 👷 🤴 👸 🤵 👰 👼 🎅 🦸 🦹 🧙 🧚 🧛 🧜 🧝 🧞 🧟 💃 🕺 👀 🧠 🫀 👋 ✋ 👌 ✌️ 🤞 🤟 👍 👎 ✊ 👊 👏 🙌 🙏 💪',
  '동물': '🐵 🐶 🐺 🦊 🦝 🐱 🦁 🐯 🐴 🦄 🦓 🦌 🐮 🐷 🐗 🐭 🐹 🐰 🐿️ 🦔 🦇 🐻 🐻‍❄️ 🐨 🐼 🦥 🦦 🐾 🐔 🐥 🐧 🕊️ 🦅 🦆 🦢 🦉 🐸 🐊 🐢 🦎 🐍 🐲 🐉 🦖 🐳 🐬 🦭 🐟 🐠 🐡 🦈 🐙 🐌 🦋 🐛 🐝 🐞 🕷️ 🦂 🐈 🐈‍⬛ 🐕 🐇 🐿️',
  '자연': '🔥 ❄️ 💧 🌊 ⚡ ⭐ 🌟 ✨ ☄️ 🌙 🌚 🌝 ☀️ 🌈 ☁️ 🌧️ ⛈️ 🌪️ 🌍 🪐 🌸 🌹 🥀 🌺 🌻 🌼 🌷 🌱 🌲 🌴 🌵 🌿 🍀 🍁 🍂 🍄 🪨 💐',
  '음식': '🍎 🍊 🍋 🍌 🍉 🍇 🍓 🫐 🍒 🍑 🥭 🍍 🥝 🍅 🥑 🥕 🌽 🌶️ 🥦 🧄 🧅 🥔 🍞 🥐 🧀 🥚 🥩 🍗 🍔 🍟 🍕 🌭 🌮 🍙 🍚 🍜 🍣 🍤 🍡 🍦 🍩 🍪 🎂 🍰 🍫 🍬 🍭 🍮 🍯 🥛 ☕ 🍵 🍷 🍸 🍺 🥃 🧋',
  '사물': '👑 🎩 🎀 🕶️ 👓 👗 👔 👠 💍 💎 🎁 🎈 🎉 🏆 🥇 ⚽ 🏀 🎮 🎲 🧩 🧸 🎨 🎤 🎧 🎸 🎹 🎻 🥁 📷 🎬 📱 💻 ⌨️ 💡 🕯️ 📚 📖 ✏️ 🖋️ 📌 ✂️ 🔒 🔑 🗡️ ⚔️ 🛡️ 🏹 🔫 💣 🔨 ⚙️ 🧪 💉 💊 🩹 🔮 🪞 🪄 🚪 🛏️ 🧹 ⏰ ⌛ 🚗 🚀 ✈️ ⛵ 🏠 🏰 ⛩️',
  '기호': '❤️ 🧡 💛 💚 💙 💜 🖤 🤍 🤎 💔 💕 💖 💘 💯 💢 💥 💦 💨 💫 💬 💭 💤 🎵 🎶 ❗ ❓ ⭕ ❌ ✅ ⚠️ 🚫 ♻️ ♠️ ♥️ ♦️ ♣️ 🔴 🟠 🟡 🟢 🔵 🟣 ⚫ ⚪ 🟤'
};

const SWATCHES = ['#111111', '#FFFFFF', '#9AA0A6', '#E5484D', '#F5A524', '#FFE14D', '#46A758', '#4AA3F0', '#8E4EC6', '#F28CB8'];

const I = {
  tune: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  home: '<path d="M4 4v5h5M4.6 9A8 8 0 114 13"/>',
  left: '<path d="M4 6h16M4 12h10M4 18h13"/>',
  center: '<path d="M4 6h16M7 12h10M5.5 18h13"/>',
  right: '<path d="M4 6h16M10 12h10M7 18h13"/>',
  image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-4 3.5 2.8L16 12l4.5 4"/>',
  smile: '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 14c1 1.6 2.1 2.3 3.5 2.3s2.5-.7 3.5-2.3M9 9.5v.6M15 9.5v.6"/>',
  text: '<path d="M5 7.5V5h14v2.5M12 5v14M9.5 19h5"/>',
  undo: '<path d="M8.5 5L4.5 9l4 4M5 9h9a5 5 0 010 10h-4"/>',
  redo: '<path d="M15.5 5l4 4-4 4M19 9h-9a5 5 0 000 10h4"/>',
  crop: '<path d="M7 3v14h14M3 7h14v14"/>',
  copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V6a1.5 1.5 0 00-1.5-1.5H6A1.5 1.5 0 004.5 6v8A1.5 1.5 0 006 15.5h2.5"/>',
  front: '<path d="M12 19V6M6.5 11.5L12 6l5.5 5.5M5 3.5h14"/>',
  back: '<path d="M12 5v13M6.5 12.5L12 18l5.5-5.5M5 20.5h14"/>',
  trash: '<path d="M4.5 7h15M9 7V4.5h6V7M6.5 7l.8 12.5h9.400L17.5 7M10 10.5v5.5M14 10.5v5.5"/>',
  edit: '<path d="M5 19l1-4L16 5l3 3L9 18z"/>',
  rotate: '<path d="M19 12a7 7 0 11-2.200-5.100M19.5 3.5v4.5H15"/>',
  flip: '<path d="M12 4v16M9 8l-5 8h5zM15 8l5 8h-5z"/>',
  panel: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M14.5 4.5v15"/>',
  down: '<path d="M7 10l5 5 5-5"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>'
};
