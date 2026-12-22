'use strict';

function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else if (k === 'value' || k === 'checked' || k === 'disabled') e[k] = v;
    else if (k === 'style') e.style.cssText = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat(3).filter(k => k !== null && k !== undefined && k !== false));
  return e;
}
const svg = name => {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'i'); s.setAttribute('aria-hidden', 'true');
  s.innerHTML = I[name];
  return s;
};

const isIOS = /iP(hone|ad|od)/.test(navigator.platform) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
if (isIOS) document.documentElement.classList.add('ios');
const fitted = e => h('span', { class: 'fit' }, e);

function openDialog(title, body, foot, kind = '') {
  const close = () => dlg.close();
  const dlg = h('dialog', { 'aria-label': title, class: kind },
    h('div', { class: 'dlg', tabindex: -1, autofocus: true },
      h('div', { class: 'dlg-head' }, h('h2', {}, title), h('button', { class: 'btn icon', 'aria-label': '닫기', onclick: close }, svg('close'))),
      body, foot && h('div', { class: 'dlg-foot' }, foot)));
  let downOut = false;
  dlg.addEventListener('pointerdown', e => { downOut = e.target === dlg; });
  dlg.addEventListener('click', e => { if (e.target === dlg && downOut) close(); });
  dlg.addEventListener('close', () => dlg.remove());
  document.body.append(dlg);
  dlg.showModal();
  return dlg;
}

function pager(grid, minW, rowH) {
  let items = [], page = 0, per = 1, most = 0;
  const count = h('span'), step = d => { page += d; draw(); };
  const prev = h('button', { type: 'button', class: 'btn small', onclick: () => step(-1) }, '이전'), next = h('button', { type: 'button', class: 'btn small', onclick: () => step(1) }, '다음');
  const nav = h('div', { class: 'pages' }, prev, count, next);
  const draw = () => {
    const pages = Math.max(1, Math.ceil(items.length / per));
    page = clamp(page, 0, pages - 1);
    grid.replaceChildren(...items.slice(page * per, (page + 1) * per).map(make => make()));
    count.textContent = `${page + 1} / ${pages}`;
    prev.disabled = page === 0; next.disabled = page === pages - 1;
    nav.style.visibility = pages > 1 ? '' : 'hidden';
  };
  const fit = () => {
    const dlg = grid.closest('dialog');
    if (!dlg) return;
    const first = page * per, cols = Math.max(1, Math.floor(grid.clientWidth / minW)), need = Math.ceil(most / cols);
    grid.style.gridTemplateColumns = `repeat(${cols},minmax(0,1fr))`;
    grid.style.height = '0px'; nav.hidden = true;
    const room = h => Math.max(1, Math.floor((innerHeight - 26 - h) / rowH));
    let rows = room(dlg.firstChild.offsetHeight);
    if (rows < need) { nav.hidden = false; rows = room(dlg.firstChild.offsetHeight); }
    rows = Math.min(rows, need);
    grid.style.height = rows * rowH + 'px'; grid.style.gridAutoRows = rowH + 'px';
    per = cols * rows;
    page = Math.floor(first / per);
    draw();
  };
  const watch = () => grid.isConnected ? fit() : removeEventListener('resize', watch);
  addEventListener('resize', watch);
  return { nav, fit, set(list, max, at = 0) { items = list; most = max; page = 0; fit(); page = Math.floor(at / per); draw(); }, show(list) { items = list; page = 0; draw(); } };
}

function segment(options, get, set, label) {
  const box = h('div', { class: 'seg', role: 'group', 'aria-label': label });
  const sync = () => [...box.children].forEach((b, i) => b.setAttribute('aria-pressed', String(options[i][0] === get())));
  options.forEach(([v, name]) => box.append(h('button', { type: 'button', onclick: () => { set(v); sync(); } }, name)));
  sync();
  box.sync = sync;
  return box;
}

function cropDialog(item, onApply) {
  const a = assets.images.get(item.img);
  if (!a) return toast('이미지가 없어요. 이미지 바꾸기로 다시 넣어 주세요');
  const s = { ar: item.ar, radius: item.radius, crop: { ...item.crop } };
  const cv = h('canvas', { class: 'crop-stage', width: 800, height: 800, tabindex: 0, 'aria-label': '끌어서 위치 조정, 방향키로 미세 조정' });
  const ctx = cv.getContext('2d'), N = 800;
  const frame = () => { const m = 600, w = m * Math.min(1, s.ar), hh = m * Math.min(1, 1 / s.ar); return { x: (N - w) / 2, y: (N - hh) / 2, w, h: hh }; };
  const geom = () => { const f = frame(); return cropGeom(a, s.crop, f.w, f.h); };
  const settle = () => {
    const f = frame(), g0 = geom();
    s.crop.z = clamp(s.crop.z, g0.min, 8);
    const g = geom();
    s.crop.x = g.dx / f.w; s.crop.y = g.dy / f.h;
  };
  const tile = h('canvas', { width: 40, height: 40 }), tc = tile.getContext('2d');
  tc.fillStyle = '#FFFFFF'; tc.fillRect(0, 0, 40, 40);
  tc.fillStyle = '#EDEDED'; tc.fillRect(20, 0, 20, 20); tc.fillRect(0, 20, 20, 20);
  const checker = ctx.createPattern(tile, 'repeat');
  let queued = 0;
  const draw = () => {
    settle();
    zoom.value = Math.log(s.crop.z / geom().min) / Math.log(8 / geom().min) * 100;
    if (!queued) queued = requestAnimationFrame(() => { queued = 0; show(); });
  };
  const show = () => {
    const f = frame();
    ctx.clearRect(0, 0, N, N);
    ctx.globalAlpha = 0.28;
    drawCropped(ctx, a, s.crop, f.x, f.y, f.w, f.h, 1);
    ctx.globalAlpha = 1;
    ctx.save();
    rr(ctx, f.x, f.y, f.w, f.h, s.radius / 100 * Math.min(f.w, f.h));
    ctx.clip();
    ctx.fillStyle = checker; ctx.fillRect(f.x, f.y, f.w, f.h);
    if (item.fill) { ctx.fillStyle = item.fill; ctx.fillRect(0, 0, N, N); }
    drawCropped(ctx, a, s.crop, f.x, f.y, f.w, f.h, 1);
    ctx.restore();
    rr(ctx, f.x, f.y, f.w, f.h, s.radius / 100 * Math.min(f.w, f.h));
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.stroke();
    ctx.lineWidth = 2; ctx.strokeStyle = '#1B1E23'; ctx.stroke();
  };
  const zoomBy = k => { s.crop.z *= k; s.crop.x *= k; s.crop.y *= k; draw(); };
  const zoom = h('input', { type: 'range', min: 0, max: 100, step: 0.5, 'aria-label': '확대', oninput: () => {
    const m = geom().min, z = m * Math.pow(8 / m, zoom.value / 100);
    zoomBy(z / s.crop.z);
  } });
  const pts = new Map();
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); });
  cv.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    const k = N / cv.clientWidth, f = frame(), prev = pts.get(e.pointerId), before = [...pts.values()];
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    const n = pts.size;
    s.crop.x += (e.clientX - prev[0]) * k / f.w / n;
    s.crop.y += (e.clientY - prev[1]) * k / f.h / n;
    if (n === 2) {
      const d = p => Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]);
      zoomBy(d([...pts.values()]) / (d(before) || 1));
    } else draw();
  });
  for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, e => pts.delete(e.pointerId));
  cv.addEventListener('wheel', e => { e.preventDefault(); zoomBy(Math.exp(-clamp(e.deltaY, -60, 60) * 0.004)); }, { passive: false });
  cv.addEventListener('keydown', e => {
    const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!m) return;
    e.preventDefault();
    s.crop.x += m[0] * 0.01; s.crop.y += m[1] * 0.01; draw();
  });
  const natural = () => clamp(s.crop.r % 2 ? a.h / a.w : a.w / a.h, 0.25, 4);
  const mode = () => [['1', 1], ['3', 0.75], ['4', 4 / 3]].find(m => Math.abs(m[1] - s.ar) < 0.005)?.[0] || 'o';
  const ratio = segment([['1', '1:1'], ['3', '3:4'], ['4', '4:3'], ['o', '원본 비율']], mode, v => {
    s.ar = { 1: 1, 3: 0.75, 4: 4 / 3, o: natural() }[v];
    draw();
  }, '비율');
  const radius = h('input', { type: 'range', min: 0, max: 50, value: s.radius, 'aria-label': '모서리 둥글기', oninput: () => { s.radius = +radius.value; shape.sync(); draw(); } });
  const shape = segment([[0, '네모'], [50, '동그라미']], () => s.radius, v => { s.radius = v; radius.value = v; draw(); }, '모양');
  const row = (name, ...c) => h('div', { class: 'row' }, h('span', { class: 'lb' }, name), h('div', { class: 'ct' }, ...c));
  const dlg = openDialog('이미지 자르기', h('div', { class: 'crop' }, h('div', { class: 'crop-view' }, cv), h('div', { class: 'crop-tools' },
    row('확대', zoom),
    row('비율', ratio),
    row('모양', shape),
    row('모서리', radius),
    row('회전 · 반전',
      h('button', { class: 'btn small', onclick: () => {
        const whole = mode() === 'o';
        s.crop.r = (s.crop.r + 1) % 4; s.crop.x = s.crop.y = 0;
        if (whole) s.ar = natural();
        ratio.sync(); draw();
      } }, svg('rotate'), '90°'),
      h('button', { class: 'btn small', onclick: () => { s.crop.f = !s.crop.f; s.crop.x *= -1; draw(); } }, svg('flip'), '반전'),
      h('button', { class: 'btn small plain', onclick: () => { s.crop = { x: 0, y: 0, z: 1, r: 0, f: false }; draw(); } }, '초기화')))),
  [h('button', { class: 'btn', onclick: () => dlg.close() }, '취소'),
    h('button', { class: 'btn primary', onclick: () => { settle(); onApply(s); dlg.close(); } }, '적용')], 'mid');
  draw();
  cv.focus({ preventScroll: true });
}

function isEmoji(s) {
  return s && [...s].length <= 12 && /\p{Extended_Pictographic}|\p{Regional_Indicator}|[0-9#*]\uFE0F?\u20E3/u.test(s);
}
const firstGrapheme = s => 'Segmenter' in Intl ? [...new Intl.Segmenter('ko', { granularity: 'grapheme' }).segment(s)][0]?.segment : s;

function emojiDialog(style, onPick, clearable) {
  const grid = h('div', { class: 'emo-grid' });
  const pick = v => { onPick(v); dlg.close(); };
  const pages = pager(grid, 46, 46);
  const cells = cat => [...new Set(EMOJI[cat].split(' '))].map(ch => () => {
    const b = h('button', { type: 'button', 'aria-label': ch, onclick: () => pick(ch) });
    if (style === 'fluent') b.append(h('img', { src: emojiUrl(ch), alt: '', width: 32, height: 32, crossorigin: 'anonymous', onerror: () => b.replaceChildren(ch) }));
    else b.append(ch);
    return b;
  });
  let cat = '표정';
  const tabs = segment(Object.keys(EMOJI).map(k => [k, k]), () => cat, v => { cat = v; pages.show(cells(v)); }, '아이콘 분류');
  tabs.className = 'emo-tabs';
  const own = h('input', { type: 'text', placeholder: '이모지를 직접 입력해도 돼요', 'aria-label': '이모지 직접 입력' });
  const use = () => {
    const g = firstGrapheme(own.value.trim());
    if (isEmoji(g)) pick(g); else toast('이모지를 하나 입력해 주세요');
  };
  own.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); use(); } });
  const dlg = openDialog('아이콘 고르기', h('div', {}, h('div', { class: 'emo-own' }, own, h('button', { class: 'btn', onclick: use }, '넣기')), tabs, grid, pages.nav),
    clearable && [h('button', { class: 'btn', onclick: () => pick('') }, '아이콘 없애기')], 'mid');
  pages.set(cells(cat), Math.max(...Object.keys(EMOJI).map(k => cells(k).length)));
}

function fontDialog(current, onPick, onDelete) {
  const shown = (key, f) => previews.get(key) || f.family;
  const list = h('div', { class: 'fontlist' }), pages = pager(list, 150, 48);
  const all = [...[...assets.fonts].map(([id, f]) => ['u:' + id, f, true]), ...Object.entries(FONTS)];
  const cells = all.map(([key, f, mine]) => () => h('div', { class: 'f', 'data-on': key === current },
    h('button', { type: 'button', title: f.name, 'data-key': key, style: `font-family:"${shown(key, f)}",sans-serif`, onclick: () => { onPick(key); dlg.close(); } }, f.name),
    mine && h('button', { class: 'btn icon', 'aria-label': f.name + ' 삭제', onclick: () => { onDelete(key); dlg.close(); } }, svg('trash'))));
  const dlg = openDialog('글꼴 고르기', h('div', {}, list, pages.nav), [h('button', { class: 'btn wide', onclick: () => { dlg.close(); pickFont(onPick); } }, '내 글꼴 파일 첨부')], 'mid');
  pages.set(cells, cells.length, Math.max(0, all.findIndex(a => a[0] === current)));
  loadFontCss('galmuri');
  within(loadPreviews(), 5000).then(() => {
    if (previews.size) list.querySelectorAll('[data-key]').forEach(b => { b.style.fontFamily = `"${shown(b.dataset.key, FONTS[b.dataset.key] || assets.fonts.get(b.dataset.key.slice(2)))}",sans-serif`; });
    else Object.keys(FONTS).forEach(loadFontCss);
  });
}

async function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return true;
}
const fileName = d => (str(d.title.replace(/[\\/:*?"<>|.\p{Cc}\u202A-\u202E\u2066-\u2069]+/gu, ' ').trim(), 40).trim() || '사분면');

async function renderBlob(d, scale, type) {
  await Promise.all([ensureFonts(d), ensureEmoji(d)]);
  const [W, H] = RATIOS[themeOf(d).ratio], cv = document.createElement('canvas');
  if (isIOS) scale = Math.min(scale, Math.sqrt(16700000 / (W * H)));
  cv.width = Math.floor(W * scale); cv.height = Math.floor(H * scale);
  const c = cv.getContext('2d');
  c.scale(scale, scale);
  drawBoard(c, d, { px: scale });
  return new Promise((ok, no) => cv.toBlob(b => b ? ok(b) : no(new Error('blob')), type, 0.94));
}

function exportDialog(d) {
  let scale = 2, type = 'image/png', blob = null, url = '', run = 0;
  const view = h('div'), size = h('p', { class: 'hint' });
  const name = () => fileName(d) + (type === 'image/png' ? '.png' : '.jpg');
  const save = h('button', { class: 'btn primary', disabled: true, onclick: async () => { if (await download(blob, name())) toast('이미지를 저장했어요'); } }, '저장');
  const share = h('button', { class: 'btn', hidden: true, onclick: () => navigator.share({ files: [new File([blob], name(), { type })] }).catch(() => {}) }, '공유');
  const make = async () => {
    const me = ++run;
    save.disabled = share.disabled = true;
    if (!url) view.replaceChildren(h('div', { class: 'shot-wait' }, '이미지를 만들고 있어요'));
    try {
      const b = await renderBlob(d, scale, type);
      if (me !== run) return;
      blob = b;
      if (url) URL.revokeObjectURL(url);
      url = URL.createObjectURL(b);
      view.replaceChildren(h('img', { class: 'shot', src: url, alt: '저장할 이미지 미리보기' }));
      const [W, H] = RATIOS[themeOf(d).ratio];
      size.textContent = `${W * scale} × ${H * scale}px · ${(b.size / 1048576).toFixed(1)}MB`;
      save.disabled = share.disabled = false;
      share.hidden = !(matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [new File([b], name(), { type })] }));
    } catch {
      if (me === run) view.replaceChildren(h('div', { class: 'shot-wait' }, '이미지를 만들지 못했어요. 크기를 한 단계 줄여 보세요'));
    }
  };
  const row = (n, c) => h('div', { class: 'row' }, h('span', { class: 'lb' }, n), h('div', { class: 'ct' }, c));
  const dlg = openDialog('이미지 저장', h('div', { class: 'export' }, h('div', { class: 'shot-box' }, view), h('div', {},
    row('크기', segment([[1, '보통'], [2, '크게'], [3, '아주 크게']], () => scale, v => { scale = v; make(); }, '크기')),
    row('형식', segment([['image/png', 'PNG'], ['image/jpeg', 'JPG']], () => type, v => { type = v; make(); }, '형식')), size)), [share, save], 'mid');
  dlg.addEventListener('close', () => { run++; URL.revokeObjectURL(url); });
  make();
}

function saveDialog(d) {
  const mine = [...usedAssets(d).fonts].filter(id => assets.fonts.has(id));
  const go = async withFonts => {
    if (await download(new Blob([packFile(d, withFonts)], { type: 'application/json' }), fileName(d) + '.json')) toast('작업 파일을 저장했어요');
  };
  if (!mine.length) return go(false);
  const box = h('input', { type: 'checkbox', class: 'sw-toggle', checked: true });
  const names = mine.map(id => assets.fonts.get(id).name).join(', ');
  const dlg = openDialog('작업 저장', h('div', {},
    h('label', { class: 'row' }, h('span', { class: 'lb' }, '첨부한 글꼴도 담기'), box),
    h('p', { class: 'hint' }, `첨부한 글꼴: ${names}. 다른 사람에게 나눠도 되는 글꼴일 때만 담아 주세요. 빼면 받는 사람에게는 기본 글꼴로 보여요.`)),
  [h('button', { class: 'btn primary', onclick: () => { go(box.checked); dlg.close(); } }, '저장')]);
}

function loadDialog(p, onReplace, onMerge) {
  const n = p.doc.items.length;
  const dlg = openDialog('작업 불러오기', h('div', {},
    h('p', {}, h('b', {}, p.doc.title || '제목 없음'), ` · 캐릭터 ${n}개`),
    p.missing.length ? h('p', { class: 'hint' }, `파일에 없는 글꼴: ${p.missing.join(', ')}. 기본 글꼴로 보여요.`) : null,
    p.broken ? h('p', { class: 'hint' }, `열 수 없는 이미지가 ${p.broken}장 있어요. 그 자리는 회색으로 보여요.`) : null),
  [h('button', { class: 'btn', disabled: !n, onclick: () => { onMerge(); dlg.close(); } }, '캐릭터만 지금 판에 추가'),
    h('button', { class: 'btn primary', onclick: () => { onReplace(); dlg.close(); } }, '이 작업 열기')]);
}
