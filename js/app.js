'use strict';

const $ = id => document.getElementById(id);
const board = $('board'), bctx = board.getContext('2d'), paper = $('paper'), scroller = $('scroll'), floatBar = $('float');
const small = matchMedia('(max-width:860px)'), ZOOM_MAX = 6;
const isMac = /Mac|iP(hone|ad|od)/.test(navigator.platform);

let doc = exampleDoc();
let selected = null, picked = null, tab = 'style', hover = null, guide = null, editing = null, zoom = 1, view = 0.5;
let scene = null;
const past = [], future = [];
let present = '';
const openMore = new Set();

const T = () => themeOf(doc);
const selItem = () => doc.items.find(i => i.id === selected) || null;

let toastTimer;
function toast(msg, action, fn) {
  const t = $('toast'), run = () => { t.hidden = true; fn(); };
  t.replaceChildren(h('span', {}, msg), ...(action ? [fn === undo ? h('button', { class: 'back', 'aria-label': action, title: action, onclick: run }, svg('undo')) : h('button', { onclick: run }, action)] : []));
  const host = [...document.querySelectorAll('dialog[open]')].pop() || document.body;
  host.append(t);
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, action ? 7000 : 2800);
}
document.addEventListener('close', e => { if (e.target.contains($('toast'))) document.body.append($('toast')); }, true);

let frame = 0, fullTimer = 0, zoomTimer = 0;
function redraw() {
  if (!frame) frame = requestAnimationFrame(() => { frame = 0; render(false); });
}
function fitView() {
  const [W, H] = RATIOS[T().ratio], st = $('stage'), cs = getComputedStyle(scroller);
  const padX = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight), padY = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
  view = Math.max(0.1, Math.min((st.clientWidth - padX) / W, (st.clientHeight - padY) / H)) * zoom;
  $('zoomOut').disabled = zoom <= 1; $('zoomIn').disabled = zoom >= ZOOM_MAX;
  const cw = Math.round(W * view) + 'px', ch = Math.round(H * view) + 'px';
  if (board.style.width !== cw) board.style.width = cw;
  if (board.style.height !== ch) board.style.height = ch;
  return [W, H];
}
function visiblePart(bw, bh) {
  const b = board.getBoundingClientRect(), s = scroller.getBoundingClientRect(), k = bw / b.width;
  const x = clamp(Math.floor((s.left - b.left) * k), 0, bw), y = clamp(Math.floor((s.top - b.top) * k), 0, bh);
  return { x, y, w: clamp(Math.ceil((s.right - b.left) * k), 0, bw) - x, h: clamp(Math.ceil((s.bottom - b.top) * k), 0, bh) - y };
}
function render(full = true) {
  const [W, H] = fitView(), dpr = Math.min(3, devicePixelRatio || 1), px = Math.min(view * dpr, small.matches ? 2 : 3), bw = Math.round(W * px), bh = Math.round(H * px);
  if (board.width !== bw || board.height !== bh) { board.width = bw; board.height = bh; full = true; }
  const opt = { edit: true, px, ui: 1 / view, selected, picked, hover, editing, guide }, part = full ? null : visiblePart(bw, bh);
  const cut = part && part.w > 0 && part.h > 0 && (part.w < bw || part.h < bh);
  clearTimeout(fullTimer); fullTimer = 0;
  const lens = c => c.setTransform(bw / W, 0, 0, bh / H, 0, 0);
  lens(bctx);
  bctx.save();
  if (cut) { bctx.beginPath(); bctx.rect(part.x * W / bw, part.y * H / bh, part.w * W / bw, part.h * H / bh); bctx.clip(); }
  const area = part || { x: 0, y: 0, w: bw, h: bh };
  if (area.w > 0 && area.h > 0 && area.w * area.h <= 9e6 && (part || zoom <= 1)) drawLayers(area, opt, W / bw, H / bh);
  else scene = drawBoard(bctx, doc, opt);
  bctx.restore();
  if (cut) fullTimer = setTimeout(settle, 220);
  if (inline) inline.place();
  placeFloat();
}
function settle() {
  if (gesture?.moved && gesture.kind !== 'pan') { fullTimer = setTimeout(settle, 220); return; }
  render();
}
const layers = { base: {}, all: {}, low: {}, high: {}, under: {} };
let assetTurn = 0;
function cached(slot, key, part, ux, uy, fn) {
  const c = layers[slot];
  if (c.key === key) return c;
  c.cv = c.cv || document.createElement('canvas');
  if (c.cv.width !== part.w || c.cv.height !== part.h) { c.cv.width = part.w; c.cv.height = part.h; }
  const x = c.cv.getContext('2d');
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.clearRect(0, 0, part.w, part.h);
  x.setTransform(1 / ux, 0, 0, 1 / uy, -part.x, -part.y);
  c.key = '';
  c.out = fn(x);
  c.key = key;
  return c;
}
function drawLayers(part, opt, ux, uy) {
  const onItem = /^(item|name)\./.test(editing || ''), at = [board.width, board.height, part.x, part.y, part.w, part.h, assetTurn].join();
  const { items, ...rest } = doc, listed = hasLegend(doc) ? items.map(({ x, y, ...i }) => i) : 0;
  const base = cached('base', at + JSON.stringify([rest, listed, onItem ? null : editing]), part, ux, uy, x => drawBase(x, doc, opt));
  const { L, regions } = base.out, t = L.t;
  const env = at + JSON.stringify([L.W, L.H, L.cx, L.cy, L.pw, L.ph, t.fonts.name, t.name, t.plotBg, t.sizes.name, doc.emojiStyle, onItem ? editing : null]);
  const own = (boxes, list) => boxes.map((b, i) => ({ ...b, it: list[i] }));
  const make = (slot, key, list) => cached(slot, key, part, ux, uy, x => drawItems(x, doc, L, list, opt));
  const lay = (x, c) => x.drawImage(c.cv, part.x * ux, part.y * uy, part.w * ux, part.h * uy);
  const allKey = env + JSON.stringify(items), i = items.findIndex(k => k.id === selected);
  let boxes;
  if (i < 0 || layers.all.key === allKey) {
    const all = make('all', allKey, items);
    lay(bctx, base); lay(bctx, all);
    boxes = own(all.out, items);
  } else {
    const low = items.slice(0, i), high = items.slice(i + 1);
    const under = make('low', env + JSON.stringify(low), low), over = high.length ? make('high', env + JSON.stringify(high), high) : null;
    if (gesture) lay(bctx, cached('under', base.key + under.key, part, ux, uy, x => { lay(x, base); lay(x, under); }));
    else { lay(bctx, base); lay(bctx, under); }
    boxes = [...own(under.out, low), ...drawItems(bctx, doc, L, [items[i]], opt)];
    if (over) { lay(bctx, over); boxes.push(...own(over.out, high)); }
    if (!gesture) cached('all', allKey, part, ux, uy, x => {
      lay(x, under);
      drawItems(x, doc, L, [items[i]], opt);
      if (over) lay(x, over);
      return boxes;
    });
  }
  scene = { L, regions, boxes };
  drawMarks(bctx, L, regions, boxes, opt);
}
const repaintAll = () => { assetTurn++; redraw(); };

let fontTimer;
function refreshFonts() {
  clearTimeout(fontTimer);
  fontTimer = setTimeout(async () => { if (await ensureFonts(doc)) { repaintAll(); drawChips(); } }, 100);
}

const LAST = 'quadrant-maker-last';
let saveTimer, saveWarned = false, dirty = false;
store.onfail = () => {
  if (saveWarned) return;
  saveWarned = true;
  toast('이 브라우저에서는 자동 저장이 안 돼요. 내 작업에서 작업 저장을 눌러 파일로 받아 두세요');
};
function autosave() {
  dirty = true;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flushSave, 350);
}
function flushSave() {
  clearTimeout(saveTimer);
  if (!dirty && !inline) return;
  dirty = false;
  return keepSave(snapshot());
}
function keepSave(text) {
  return store.putDoc(text).then(() => { try { localStorage.removeItem(LAST); } catch {} }, () => { dirty = true; store.onfail(); });
}
function snapshot() {
  if (!inline) return JSON.stringify(doc);
  const was = inline.get();
  inline.set(inline.ta.value);
  const text = JSON.stringify(doc);
  inline.set(was);
  return text;
}
function leave() {
  if (!dirty && !inline) return;
  if (store.db) try { localStorage.setItem(LAST, snapshot()); } catch {}
  flushSave();
}
addEventListener('pagehide', leave);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') leave(); });

function live(fn) { fn(); redraw(); refreshFonts(); autosave(); }
function commit() {
  const now = JSON.stringify(doc);
  if (now === present) return;
  past.push(present);
  if (past.length > 100) past.shift();
  future.length = 0;
  present = now;
  syncHistory();
  autosave();
}
function change(fn, repaint = true) {
  fn();
  commit();
  redraw(); refreshFonts();
  if (repaint) panel();
}
function travel(from, to) {
  if (!from.length) return;
  gesture = guide = null;
  endInline(false);
  to.push(present);
  present = from.pop();
  doc = JSON.parse(present);
  if (!selItem()) selected = null;
  syncHistory(); autosave(); redraw(); refreshFonts(); panel();
}
const undo = () => { settleField(); travel(past, future); }, redo = () => { settleField(); travel(future, past); };
function settleField() {
  if (document.activeElement?.closest?.('#pane')) document.activeElement.blur();
  commit();
}
function syncHistory() { $('undo').disabled = !past.length; $('redo').disabled = !future.length; }
function dropGesture() {
  gesture = guide = null;
  board.style.cursor = '';
  doc = JSON.parse(present);
  redraw(); panel();
}
function replaceDoc(d) {
  gesture = guide = null;
  endInline(false);
  selected = picked = null;
  change(() => { doc = d; });
}

function select(id, opts = {}) {
  const changed = selected !== id;
  selected = id; picked = null;
  redraw();
  if (!changed) return;
  if (id && opts.tab !== false) tab = 'items';
  panel();
  if (id && opts.reveal !== false) $('pane').scrollTop = 0;
}

function pickText(path) {
  if (selected) select(null, { reveal: false });
  picked = path;
  redraw();
}
function scaleText(k) {
  const it = selItem();
  if (it && it.kind !== 'text') return change(() => { it.ns = Math.round(clamp(it.ns * k, 0.4, 4) * 100) / 100; });
  if (it) return change(() => { it.fs = Math.round(clamp(it.fs * k, 10, 200)); if (!textMode(it)) it.size = Math.round(clamp(it.size * k, 24, 600)); });
  if (picked) change(() => { T().scale[picked] = Math.round(clamp(scaleOf(T(), picked) * k, 0.3, 6) * 100) / 100; });
}

function setAlign(v) {
  change(() => { T().align = v; for (const k of HEAD) delete T().pos[k]; });
}
function wipeText() {
  const path = picked;
  picked = null;
  change(() => setPath(path, ''));
  toast('글자를 지웠어요', '되돌리기', undo);
}
function moveText(g, p) {
  let dx = g.off[0] + p.x - g.px, dy = g.off[1] + p.y - g.py;
  const near = 7 / view, L = scene.L, ox = g.raw.x - g.off[0], w = g.raw.w;
  guide = null;
  if (Math.abs(dy) < near) dy = 0;
  if (Math.abs(dx) < near) dx = 0;
  else {
    let best = near;
    const lines = [L.hl, L.hr, L.W / 2, L.cx, L.x0, L.x1];
    for (const r of scene.regions) if (r.path !== g.path && getPath(r.path)) lines.push(r.raw.x, r.raw.x + r.raw.w / 2, r.raw.x + r.raw.w);
    const base = dx;
    for (const l of lines) for (const e of [0, w / 2, w]) {
      const gap = l - (ox + base + e);
      if (Math.abs(gap) < best) { best = Math.abs(gap); dx = base + gap; guide = l; }
    }
  }
  setPos(g.path, dx, dy);
}
function setPos(path, dx, dy) {
  if (!dx && !dy) delete T().pos[path];
  else T().pos[path] = [Math.round(dx * 10) / 10, Math.round(dy * 10) / 10];
}

function freeSpot() {
  const L = scene?.L;
  if (!L) return { x: 0, y: 0 };
  for (let ring = 0; ring < 5; ring++) {
    for (let k = 0; k < Math.max(1, ring * 8); k++) {
      const a = k / Math.max(1, ring * 8) * Math.PI * 2;
      const x = Math.cos(a) * ring * 0.26, y = Math.sin(a) * ring * 0.26;
      if (Math.max(Math.abs(x), Math.abs(y)) > 0.95) continue;
      if (doc.items.every(i => Math.hypot((i.x - x) * L.pw / 2, (i.y - y) * L.ph / 2) > 92)) return { x, y };
    }
  }
  return { x: 0, y: 0 };
}
function inherit(kind) {
  const last = [...doc.items].reverse().find(i => i.kind === kind);
  if (!last || kind === 'text') return {};
  const { size, ns, radius, border, borderColor, fill, showName } = last;
  return { size, ns, radius, border, borderColor, fill, showName };
}
function toBoard(e) {
  const r = board.getBoundingClientRect();
  return { x: (e.clientX - r.left) / view, y: (e.clientY - r.top) / view };
}
const toPlot = p => ({ x: (p.x - scene.L.cx) / (scene.L.pw / 2), y: (scene.L.cy - p.y) / (scene.L.ph / 2) });

const isFull = () => {
  if (doc.items.length < MAX_ITEMS) return false;
  toast(`한 판에는 ${MAX_ITEMS}개까지 넣을 수 있어요`);
  return true;
};
async function addImages(files, at) {
  const list = [...files].filter(f => f.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|avif|bmp|svg)$/i.test(f.name));
  if (!list.length || isFull()) return;
  if (list.length > 2) toast('이미지를 넣는 중이에요');
  let ok = 0, last = null;
  for (const f of list) {
    if (ok && isFull()) break;
    try {
      const img = await importImage(f);
      const spot = at && !ok ? at : freeSpot();
      const name = list.length > 1 ? f.name.replace(/\.[^.]+$/, '').slice(0, 20) : '';
      last = newItem('image', { ...inherit('image'), img, name, ...spot });
      doc.items.push(last);
      ok++;
    } catch { toast(`${f.name}: 열 수 없는 이미지예요`); }
  }
  if (!last) return;
  selected = last.id; tab = 'items';
  change(() => {});
  if (list.length === 1) openCrop(last);
  else if (ok > 1) toast(`${ok}장을 넣었어요. 이미지를 두 번 누르면 자를 수 있어요`);
}
function openCrop(item) {
  cropDialog(item, s => change(() => {
    const it = doc.items.find(i => i.id === item.id);
    if (it) Object.assign(it, copy(s));
  }));
}
function addEmoji() {
  drawer(false);
  if (isFull()) return;
  emojiDialog(doc.emojiStyle, ch => {
    const it = newItem('emoji', { ...inherit('emoji'), emoji: ch, ...freeSpot() });
    selected = it.id; tab = 'items';
    change(() => doc.items.push(it));
  });
}
function addText() {
  drawer(false);
  if (isFull()) return;
  const it = newItem('text', { ...freeSpot(), color: T().name });
  selected = it.id; tab = 'items';
  change(() => doc.items.push(it));
  render();
  editItemText(it);
}
function duplicate() {
  const it = selItem();
  if (!it || isFull()) return;
  const c = { ...copy(it), id: uid(), x: clamp(it.x + 0.08, -40, 40), y: clamp(it.y - 0.08, -40, 40) };
  selected = c.id;
  change(() => doc.items.push(c));
}
function remove() {
  const it = selItem();
  if (!it) return;
  gesture = guide = null;
  selected = null;
  change(() => { doc.items = doc.items.filter(i => i !== it); });
  toast('삭제했어요', '되돌리기', undo);
}
function restack(front) {
  const it = selItem();
  if (!it) return;
  change(() => {
    doc.items = doc.items.filter(i => i !== it);
    front ? doc.items.push(it) : doc.items.unshift(it);
  });
}
function openPrimary(it) {
  if (it.kind === 'image') openCrop(it);
  else if (it.kind === 'emoji') emojiDialog(doc.emojiStyle, ch => change(() => { const t = doc.items.find(i => i.id === it.id); if (t) t.emoji = ch; }));
  else editItemText(it);
}

let filePurpose = null;
function pickImages() { drawer(false); filePurpose = null; $('pickImage').multiple = true; $('pickImage').click(); }
function swapImage(it) { filePurpose = it.id; $('pickImage').multiple = false; $('pickImage').click(); }
$('pickImage').addEventListener('change', async e => {
  const files = [...e.target.files];
  e.target.value = '';
  if (!files.length) return;
  if (!filePurpose) return addImages(files);
  const target = filePurpose;
  try {
    const img = await importImage(files[0]), it = doc.items.find(i => i.id === target);
    if (!it) return;
    change(() => { it.img = img; it.crop = { x: 0, y: 0, z: 1, r: 0, f: false }; });
    openCrop(it);
  } catch { toast('열 수 없는 이미지예요'); }
});

let fontThen = null;
function pickFont(then) { fontThen = then; $('pickFont').click(); }
async function takeFont(file, then) {
  try {
    const id = await importFont(file);
    then('u:' + id);
    toast('글꼴을 추가했어요');
  } catch { toast('열 수 없는 글꼴이에요. TTF, OTF, WOFF 파일을 골라 주세요'); }
}
$('pickFont').addEventListener('change', e => {
  const f = e.target.files[0];
  e.target.value = '';
  if (f) takeFont(f, fontThen);
});
const setAllFonts = key => change(() => { const f = T().fonts; f.title = f.desc = f.board = f.name = key; });

async function openWork(file) {
  try {
    const p = await unpackFile(await readAs(file, 'readAsText'));
    loadDialog(p, () => { replaceDoc(p.doc); toast('작업을 불러왔어요', '되돌리기', undo); }, () => {
      const list = p.doc.items.slice(0, MAX_ITEMS - doc.items.length), left = p.doc.items.length - list.length;
      if (!list.length) return isFull();
      change(() => list.forEach(i => doc.items.push({ ...i, id: uid() })));
      toast(`${list.length}개를 추가했어요` + (left ? `. ${left}개는 ${MAX_ITEMS}개를 넘어 빠졌어요` : ''));
    });
  } catch { toast('열 수 없는 파일이에요. 여기서 작업 저장으로 받은 파일을 골라 주세요'); }
}
$('pickFile').addEventListener('change', e => {
  const f = e.target.files[0];
  e.target.value = '';
  if (f) openWork(f);
});
function takeFiles(files, at) {
  const list = [...files], work = list.find(f => /\.json$/i.test(f.name)), font = list.find(f => /\.(ttf|otf|woff2?)$/i.test(f.name));
  if (work) return openWork(work);
  if (font) return takeFont(font, setAllFonts);
  if (!list.some(f => f.type.startsWith('image/'))) return toast('이미지, 글꼴, 작업 파일만 넣을 수 있어요');
  addImages(list, at);
}

let gesture = null, pinch = null, lastTap = { t: 0, id: null };
const pointers = new Map();
const between = (a, b) => ({ clientX: (a.clientX + b.clientX) / 2, clientY: (a.clientY + b.clientY) / 2 });
const hitItem = p => [...scene.boxes].reverse().find(b => {
  const m = Math.max(0, 14 / view - Math.min(b.w, b.h) / 2) + b.it.border;
  return p.x >= b.x - m && p.x <= b.x + b.w + m && p.y >= b.y - m && p.y <= b.y + b.h + m;
});
const hitName = p => [...scene.boxes].reverse().find(b => b.name && p.x >= b.name.x - 4 && p.x <= b.name.x + b.name.w + 4 && p.y >= b.name.y && p.y <= b.name.y + b.name.h);
const hitHandle = (p, touch) => {
  const b = scene.boxes.find(b => b.id === selected), g = b ? selBox(b, 1 / view) : textBox(scene.regions.find(r => r.path === picked), 1 / view);
  if (!g) return -1;
  const reach = (touch ? 18 : 9) / view;
  return corners(g).findIndex(c => Math.hypot(c[0] - p.x, c[1] - p.y) < reach);
};
const hitRegion = p => [...scene.regions].reverse().find(r => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h);
const sizeKey = it => textMode(it) ? 'fs' : 'size';

function pressBoard(e) {
  if (e.button) return;
  if (editing) endInline(true);
  pointers.set(e.pointerId, e);
  board.setPointerCapture(e.pointerId);
  if (pointers.size === 2) {
    if (gesture?.moved && gesture.kind !== 'pan') commit();
    gesture = null;
    const [a, b] = [...pointers.values()];
    guide = null;
    pinch = { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1, zoom, at: toBoard(between(a, b)) };
    return;
  }
  const p = toBoard(e), handle = hitHandle(p, e.pointerType === 'touch');
  if (handle >= 0) {
    const b = scene.boxes.find(b => b.id === selected), it = selItem();
    if (!b) {
      const r = scene.regions.find(r => r.path === picked).raw, cx = r.x + r.w / 2, cy = r.y + r.h / 2;
      gesture = { kind: 'scale', path: picked, cx, cy, d: Math.hypot(p.x - cx, p.y - cy) || 1, from: scaleOf(T(), picked) };
      return;
    }
    gesture = { kind: 'size', it, cx: b.cx, cy: b.cy, d: Math.hypot(p.x - b.cx, p.y - b.cy) || 1, size: it.size, fs: it.fs };
    return;
  }
  const direct = hitItem(p), hit = direct || hitName(p);
  if (hit) {
    gesture = { kind: 'move', it: hit.it, dx: p.x - hit.cx, dy: p.y - hit.cy, sx: e.clientX, sy: e.clientY, onName: !direct };
    select(hit.id);
    return;
  }
  const r = hitRegion(p);
  const roam = zoom > 1 && e.pointerType === 'touch' && r?.path !== picked;
  if (r && !roam && getPath(r.path)) gesture = { kind: 'text', path: r.path, raw: r.raw, off: r.off, px: p.x, py: p.y, sx: e.clientX, sy: e.clientY };
  else gesture = { kind: 'pan', sx: e.clientX, sy: e.clientY, l: scroller.scrollLeft, t: scroller.scrollTop };
}
board.addEventListener('pointerdown', pressBoard);
board.addEventListener('pointermove', e => {
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, e);
  if (pinch && pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    setZoom(pinch.zoom * Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / pinch.d, pinch.at, between(a, b));
    return;
  }
  const p = toBoard(e), g = gesture;
  if (!g) {
    if (e.pointerType === 'mouse' && !pointers.size) {
      const h = hitHandle(p), item = h < 0 && (hitItem(p) || hitName(p)), r = h < 0 && !item && hitRegion(p);
      board.style.cursor = h >= 0 ? (h % 3 ? 'nesw-resize' : 'nwse-resize') : item ? 'grab' : r ? (getPath(r.path) ? 'grab' : 'text') : 'default';
      const now = r ? r.path : null;
      if (now !== hover) { hover = now; redraw(); }
    }
    return;
  }
  if (!g.moved && g.kind !== 'size' && g.kind !== 'scale' && Math.hypot(e.clientX - g.sx, e.clientY - g.sy) < 4) return;
  g.moved = true;
  if (g.kind === 'pan') {
    scroller.scrollLeft = g.l - (e.clientX - g.sx);
    scroller.scrollTop = g.t - (e.clientY - g.sy);
  } else if (g.kind === 'text') {
    if (picked !== g.path) pickText(g.path);
    board.style.cursor = 'grabbing';
    moveText(g, p);
    floatBar.hidden = true;
    redraw();
  } else if (g.kind === 'move') {
    board.style.cursor = 'grabbing';
    Object.assign(g.it, toPlot({ x: clamp(p.x - g.dx, 12, scene.L.W - 12), y: clamp(p.y - g.dy, 12, scene.L.H - 12) }));
    floatBar.hidden = true;
    redraw();
  } else if (g.kind === 'scale') {
    T().scale[g.path] = Math.round(clamp(g.from * Math.hypot(p.x - g.cx, p.y - g.cy) / g.d, 0.3, 6) * 100) / 100;
    floatBar.hidden = true;
    redraw();
  } else {
    const k = Math.hypot(p.x - g.cx, p.y - g.cy) / g.d;
    if (g.it.kind === 'text') g.it.fs = Math.round(clamp(g.fs * k, 10, 200));
    if (!textMode(g.it)) g.it.size = Math.round(clamp(g.size * k, 24, 600));
    redraw();
  }
});
function release(e) {
  pointers.delete(e.pointerId);
  if (pinch) { if (!pointers.size) pinch = null; return; }
  const g = gesture;
  gesture = null; guide = null;
  if (!g) return;
  board.style.cursor = '';
  if (g.kind !== 'pan' && g.moved) { commit(); redraw(); if (g.kind === 'size') panel(); }
}
board.addEventListener('pointerup', e => {
  const g = gesture;
  release(e);
  board.tapped = g && !g.moved && g.sx !== undefined ? g : null;
});
board.addEventListener('pointercancel', e => { board.tapped = null; release(e); });
board.addEventListener('pointerleave', () => { if (hover && !gesture) { hover = null; redraw(); } });
board.addEventListener('click', e => {
  const g = board.tapped;
  board.tapped = null;
  if (!g) return;
  if (g.kind === 'move') {
    const again = lastTap.id === g.it.id && e.timeStamp - lastTap.t < 400;
    lastTap = { t: again ? 0 : e.timeStamp, id: g.it.id };
    if (again) g.onName ? editName(g.it) : openPrimary(g.it);
    return;
  }
  const r = hitRegion(toBoard(e)), again = r && picked === r.path;
  select(null, { reveal: false });
  if (!r) return;
  if (again || !getPath(r.path)) startInline(r);
  else pickText(r.path);
});
board.addEventListener('contextmenu', e => { if (e.pointerType === 'touch') e.preventDefault(); });

scroller.addEventListener('pointerdown', e => {
  if (e.target !== scroller && e.target !== paper) return;
  if (e.pointerType === 'touch') pressBoard(e);
  else select(null, { reveal: false });
});

function setZoom(z, at, to) {
  const r = scroller.getBoundingClientRect();
  to = to || { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 };
  at = at || toBoard(to);
  zoom = clamp(z, 1, ZOOM_MAX);
  fitView();
  placeFloat();
  if (inline) inline.place();
  clearTimeout(zoomTimer);
  zoomTimer = setTimeout(render, 130);
  const p = board.getBoundingClientRect();
  scroller.scrollLeft += p.left + at.x * view - to.clientX;
  scroller.scrollTop += p.top + at.y * view - to.clientY;
}
scroller.addEventListener('scroll', () => {
  if (fullTimer && !pinch) render();
  else if (small.matches && scene) placeFloat();
});
$('zoomIn').onclick = () => setZoom(zoom * 1.3);
$('zoomOut').onclick = () => setZoom(zoom / 1.3);
$('zoomFit').onclick = () => setZoom(1);
scroller.addEventListener('wheel', e => {
  if (!e.ctrlKey && !e.metaKey) return;
  e.preventDefault();
  setZoom(zoom * Math.exp(-clamp(e.deltaY, -60, 60) * 0.006), toBoard(e), e);
}, { passive: false });
let trackpad = null;
for (const type of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(type, e => {
  e.preventDefault();
  if (isIOS || !scroller.contains(e.target)) return;
  if (type === 'gesturestart') trackpad = { zoom, at: toBoard(e) };
  else if (trackpad && type === 'gesturechange') setZoom(trackpad.zoom * e.scale, trackpad.at, e);
}, { passive: false });

const HEAD = ['title', 'desc', 'credit'], ALIGNS = [['left', '왼쪽'], ['center', '가운데'], ['right', '오른쪽']];
const FLOAT = {
  image: ['crop', '이미지 자르기'], emoji: ['smile', '아이콘 바꾸기'], text: ['edit', '글자 고치기']
};
function placeFloat() {
  const b = scene.boxes.find(b => b.id === selected), reg = !b && scene.regions.find(r => r.path === picked);
  if ((!b && !reg) || editing || gesture?.moved) { floatBar.hidden = true; return; }
  const kind = b ? b.it.kind + (b.name ? ' named' : '') + (small.matches ? ' small' : '') : (HEAD.includes(picked) ? 'head' : 'label') + (T().pos[picked] ? ' moved' : '') + (getPath(picked) ? '' : ' empty');
  if (floatBar.dataset.kind !== kind) {
    floatBar.dataset.kind = kind;
    const btn = (icon, name, fn) => h('button', { type: 'button', 'aria-label': icon.startsWith('가') ? `${icon} ${name}` : name, title: name, onclick: fn }, icon.startsWith('가') ? icon : svg(icon));
    const word = b?.name ? '이름' : '글씨', sizes = [btn('가−', word + ' 작게', () => scaleText(1 / 1.1)), btn('가+', word + ' 크게', () => scaleText(1.1))];
    if (!b) floatBar.replaceChildren(btn('edit', '글자 고치기', () => { const r = scene.regions.find(r => r.path === picked); if (r) startInline(r); }), ...sizes,
      ...(HEAD.includes(picked) ? ALIGNS.map(([v, n]) => btn(v, n + ' 정렬', () => setAlign(v))) : []),
      ...(T().pos[picked] ? [btn('home', '원래 자리로', () => change(() => { delete T().pos[picked]; }))] : []),
      ...(getPath(picked) ? [btn('trash', '지우기', wipeText)] : []));
    else floatBar.replaceChildren(
      btn(...FLOAT[b.it.kind], () => { const it = selItem(); if (it) openPrimary(it); }), ...(b.it.kind === 'text' || b.name ? sizes : []),
      btn('copy', '복제', duplicate), btn('front', '맨 앞으로', () => restack(true)), btn('back', '맨 뒤로', () => restack(false)), btn('trash', '삭제', remove),
      ...(small.matches ? [btn('tune', '자세히 설정', () => { tab = 'items'; panel(); $('pane').scrollTop = 0; drawer(true); })] : []));
  }
  floatBar.hidden = false;
  const s = b ? selBox(b, 1 / view) : textBox(reg, 1 / view), fw = floatBar.offsetWidth, fh = floatBar.offsetHeight, pw = board.clientWidth;
  let x = clamp((s.x + s.w / 2) * view - fw / 2, Math.min(-8, (pw - fw) / 2), Math.max(pw - fw + 8, (pw - fw) / 2));
  let y = s.y * view - fh - 10;
  if (y < -8) y = Math.max(s.y + s.h, b?.name ? b.name.y + b.name.h : 0) * view + 10;
  if (kind === 'head') {
    const tail = scene.regions.filter(r => HEAD.includes(r.path)).reduce((m, r) => Math.max(m, r.raw.y + r.raw.h), 0);
    const right = (s.x + s.w) * view + 12, left = s.x * view - fw - 12, mid = Math.max(-8, (s.y + s.h / 2) * view - fh / 2);
    if (T().align !== 'right' && right + fw <= pw + 8) { x = right; y = mid; }
    else if (T().align === 'right' && left >= -8) { x = left; y = mid; }
    else y = tail * view + 12;
  }
  if (small.matches) {
    const p = board.getBoundingClientRect(), q = scroller.getBoundingClientRect();
    x = clamp(x, q.left + 4 - p.left, Math.max(q.left + 4 - p.left, q.right - 4 - fw - p.left));
    y = clamp(y, q.top + 4 - p.top, q.bottom - parseFloat(getComputedStyle(scroller).paddingBottom) - fh - p.top);
  }
  floatBar.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
}

const getPath = p => p.split('.').reduce((o, k) => o[k], doc);
const setPath = (p, v) => { const ks = p.split('.'), last = ks.pop(); ks.reduce((o, k) => o[k], doc)[last] = v; };
let inline = null;
function startInline(r) {
  picked = r.path;
  openInline({ ...r, x: r.raw.x, y: r.raw.y, w: r.raw.w, h: r.raw.h }, () => getPath(r.path), v => setPath(r.path, v), r.path);
}
function editItemText(it) {
  const b = scene.boxes.find(b => b.id === it.id);
  if (!b) return;
  const t = b.b || shapeText(bctx, scene.L, it, b.w, b.h);
  openInline({ x: b.cx - t.w / 2, y: b.cy - t.h / 2, w: t.w, h: t.h, size: t.size, font: t.font, color: t.color, shade: t.shade, align: 'center', lh: t.lh, maxW: t.maxW, middle: true },
    () => it.text, v => { const t = doc.items.find(i => i.id === it.id); if (t) t.text = v; }, 'item.' + it.id);
}
function editName(it) {
  const n = scene.boxes.find(b => b.id === it.id)?.name;
  if (!n) return;
  openInline({ x: n.x, y: n.y, w: n.w, h: n.h, size: n.b.size, font: n.b.font, heavy: true, color: n.b.color, align: 'center', lh: n.b.lh, maxW: n.b.maxW },
    () => it.name, v => { const t = doc.items.find(i => i.id === it.id); if (t) t.name = v.slice(0, 80); }, 'name.' + it.id);
}
function openInline(r, get, set, key) {
  endInline(true);
  editing = key; hover = null;
  const ta = h('textarea', { class: 'inline', rows: 1, value: get(), 'aria-label': '문구 입력', spellcheck: 'false', maxlength: key.startsWith('name.') ? 80 : key.startsWith('ticks.') ? 60 : 400 });
  const place = () => {
    const real = r.size * view, fs = Math.max(16, real), k = real / fs, unit = fs / r.size;
    bctx.font = fontCss(r.font, r.size, r.heavy);
    const m = bctx.measureText('가');
    const nat = Math.max(r.size, ...ta.value.split('\n').map(l => bctx.measureText(l).width)) + r.size * 0.12;
    const w = Math.min(nat, r.maxW + r.size * 0.12);
    const st = ta.style;
    st.font = fontCss(r.font, fs, r.heavy);
    st.lineHeight = r.lh; st.textAlign = r.align; st.color = r.color;
    if (r.shade) {
      st.color = 'transparent';
      st.background = `linear-gradient(${r.shade} 12%, ${r.color} 72%) 0 0 / 100% ${fs * r.lh}px`;
      st.webkitBackgroundClip = st.backgroundClip = 'text';
    }
    st.width = Math.ceil(w * unit) + 'px';
    st.height = '0';
    const hh = ta.scrollHeight;
    st.height = hh + 'px';
    const mid = r.align === 'right' ? 1 : r.align === 'center' ? 0.5 : 0;
    const x = r.x + r.w * mid - w * mid;
    const y = r.middle ? r.y + r.h / 2 - hh / unit / 2 : r.y;
    const shift = r.size * 0.355 - (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2;
    st.transform = `translate(${x * view}px,${(y + (Number.isFinite(shift) ? shift : 0)) * view}px) scale(${k})`;
    st.setProperty('--k', 1 / k);
  };
  ta.addEventListener('input', place);
  ta.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.isComposing) return;
    if (e.key === 'Escape') { e.preventDefault(); endInline(false); board.focus(); }
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); endInline(true); board.focus(); }
  });
  ta.addEventListener('blur', () => endInline(true));
  inline = { ta, get, set, place };
  paper.append(ta);
  place();
  ta.focus({ preventScroll: true });
  ta.select();
  render();
  lift();
}
function endInline(keep) {
  if (!inline) return;
  const { ta, set } = inline, v = ta.value;
  inline = null; editing = null;
  lift();
  ta.remove();
  if (!keep) { autosave(); return redraw(); }
  change(() => set(v), false);
  $('pane').querySelectorAll('input[type=text],textarea').forEach(e => { if (e.sync) e.sync(); });
  drawChips();
}

const row = (name, ...c) => h('div', { class: 'row' }, h('span', { class: 'lb' }, name), h('div', { class: 'ct' }, ...c));
const sec = (title, side, ...kids) => h('section', { class: 'sec' }, h('div', { class: 'sec-head' }, h('h2', {}, title), side), ...kids);
function more(key, title, ...kids) {
  const d = h('details', { class: 'more', ontoggle: () => { d.open ? openMore.add(key) : openMore.delete(key); d.querySelectorAll('textarea').forEach(grow); } },
    h('summary', {}, title, svg('down')), h('div', {}, ...kids));
  d.open = openMore.has(key);
  return d;
}
function slider(name, get, set, min, max, step = 1) {
  const r = h('input', { type: 'range', min, max, step, 'aria-label': name }), n = h('input', { type: 'number', min, max, step, 'aria-label': name + ' 값', inputmode: 'numeric' });
  r.value = n.value = get();
  r.addEventListener('input', () => { n.value = r.value; live(() => set(+r.value)); });
  r.addEventListener('change', commit);
  n.addEventListener('input', () => { if (n.value !== '' && +n.value >= min && +n.value <= max) { r.value = n.value; live(() => set(+n.value)); } });
  n.addEventListener('change', () => { const v = clamp(+n.value || min, min, max); r.value = n.value = v; live(() => set(v)); commit(); });
  return row(name, r, fitted(n));
}
function toggle(name, get, set) {
  return h('label', { class: 'row' }, h('span', { class: 'lb' }, name), h('input', { type: 'checkbox', class: 'sw-toggle', role: 'switch', checked: get(), onchange: e => change(() => set(e.target.checked)) }));
}
function grow(ta) { ta.style.height = 'auto'; if (ta.scrollHeight) ta.style.height = ta.scrollHeight + 2 + 'px'; if (isIOS) ta.style.marginBottom = -0.15625 * ta.offsetHeight + 'px'; }
function field(label, get, set, opt = {}) {
  const e = opt.line ? h('input', { type: 'text', value: get(), placeholder: opt.hint, 'aria-label': label, maxlength: opt.max || 80, list: opt.list })
    : h('textarea', { rows: 1, value: get(), placeholder: opt.hint, 'aria-label': label, maxlength: 400 });
  e.addEventListener('input', () => { if (!opt.line) grow(e); live(() => set(e.value)); });
  e.addEventListener('change', () => { commit(); drawChips(); });
  e.sync = () => { e.value = get(); if (!opt.line) grow(e); };
  return fitted(e);
}
const stacked = (label, el) => h('label', { class: 'stackf' }, h('span', { class: 'lb' }, label), el);
function colors(label, get, set, opt = {}) {
  const box = h('div', { class: 'sws', role: 'group', 'aria-label': label });
  const list = opt.colors || SWATCHES;
  const sync = () => [...box.children].forEach(b => b.classList.toggle('on', b.dataset.c === undefined ? !!get() && !list.includes(get().toUpperCase()) : b.dataset.c === get().toUpperCase()));
  if (opt.none) box.append(h('button', { type: 'button', class: 'sw none', 'data-c': '', 'aria-label': '없음', title: '없음', onclick: () => { change(() => set(''), !!opt.repaint); sync(); } }));
  list.forEach(c => box.append(h('button', { type: 'button', class: 'sw', 'data-c': c, style: 'background:' + c, 'aria-label': c, onclick: () => { change(() => set(c), !!opt.repaint); sync(); } })));
  const any = h('input', { type: 'color', value: get() || '#888888', 'aria-label': label + ' 직접 고르기' });
  any.addEventListener('input', () => { live(() => set(any.value.toUpperCase())); sync(); });
  any.addEventListener('change', () => { commit(); if (opt.repaint) panel(); });
  box.append(h('span', { class: 'sw any', title: '직접 고르기' }, any));
  sync();
  return box;
}
function well(name, get, set) {
  const i = h('input', { type: 'color', value: get() });
  i.addEventListener('input', () => live(() => set(i.value.toUpperCase())));
  i.addEventListener('change', commit);
  return h('label', { class: 'cwell' }, name, i);
}

const shadeFor = c => [1, 3, 5].reduce((s, i) => s + parseInt(c.slice(i, i + 2), 16), 0) > 200 ? darker(c) : '#4AA3F0';
function gradRow(name, get, set, slot) {
  const t = T(), pick = (label, g, s) => {
    const i = h('input', { type: 'color', class: 'dot', value: g(), title: label, 'aria-label': `${name} ${label}` });
    i.addEventListener('input', () => live(() => s(i.value.toUpperCase())));
    i.addEventListener('change', commit);
    return i;
  };
  const on = !!t.grad[slot];
  return row(name,
    h('button', { type: 'button', class: 'gbtn', 'aria-pressed': String(on), onclick: () => change(() => { t.grad[slot] = on ? '' : shadeFor(get()); }) }, '그라데이션'),
    on ? pick('위쪽 색', () => t.grad[slot], v => { t.grad[slot] = v; }) : null, pick(on ? '아래쪽 색' : '색', get, set));
}

const chipCache = new Map();
function chipCanvas(id) {
  if (!chipCache.has(id)) chipCache.set(id, h('canvas', { width: 96, height: 96, 'aria-hidden': 'true' }));
  return chipCache.get(id);
}
function drawChips() {
  if (chipCache.size > MAX_ITEMS * 2) for (const id of chipCache.keys()) if (!doc.items.some(i => i.id === id)) chipCache.delete(id);
  const byId = new Map(doc.items.map(i => [i.id, i]));
  document.querySelectorAll('#pane .chip').forEach(b => {
    const it = byId.get(b.dataset.id);
    if (!it || !scene) return;
    b.lastChild.textContent = it.kind === 'text' ? it.text || '글자' : it.name || '이름 없음';
    const { id, x, y, name, ns, showName, group, tag, border, borderColor, ...looks } = it, key = JSON.stringify([looks, !!border, doc.emojiStyle, T().fonts.name, assetTurn]);
    const cv = b.firstChild;
    if (cv.look === key) return;
    cv.look = key;
    const c = cv.getContext('2d'), s = 88;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, 96, 96);
    if (textMode(it)) {
      const t = block(c, { text: '가', size: 54, font: T().fonts.name, color: getComputedStyle(document.body).color, align: 'center', maxW: 96, shrink: true });
      paint(c, t, 48, 48 - t.h / 2);
    } else {
      const ar = it.kind === 'image' ? it.ar : 1, w = s * Math.min(1, ar), hh = s * Math.min(1, 1 / ar);
      drawShape(c, doc, scene.L, { ...it, border: 0 }, (96 - w) / 2, (96 - hh) / 2, w, hh, 1, s / it.size);
    }
  });
}

function itemPanel() {
  const it = selItem(), out = [];
  out.push(h('section', { class: 'sec' }, h('div', { class: 'three' },
    h('button', { class: 'btn', onclick: pickImages }, svg('image'), '이미지'),
    h('button', { class: 'btn', onclick: addEmoji }, svg('smile'), '아이콘'),
    h('button', { class: 'btn', onclick: addText }, svg('text'), '글자'))));
  if (it) out.push(itemEditor(it));
  const named = doc.items.filter(i => i.kind !== 'text'), allOn = named.length && named.every(i => i.showName);
  out.push(sec(`목록 ${doc.items.length || ''}`, named.length ? h('button', { class: 'btn small plain', onclick: () => change(() => named.forEach(i => { i.showName = !allOn; })) }, allOn ? '이름 모두 숨기기' : '이름 모두 보이기') : null,
    doc.items.length ? h('div', { class: 'chips' }, doc.items.map(i => h('button', { type: 'button', class: 'chip', 'data-id': i.id, 'aria-pressed': String(i.id === selected), onclick: () => select(i.id === selected ? null : i.id) },
      chipCanvas(i.id), h('span'))))
      : h('div', { class: 'empty' }, '이미지나 아이콘을 넣고 판 위에서 끌어 옮기세요')));
  return out;
}

function itemEditor(it) {
  const kids = [], isText = it.kind === 'text', plain = textMode(it);
  if (isText) {
    kids.push(stacked('글자', field('글자', () => it.text, v => { it.text = v; }, { hint: '글자' })));
    kids.push(row('글자 색', colors('글자 색', () => it.color, v => { it.color = v; })));
    kids.push(toggle('그라데이션', () => !!it.shade, v => { it.shade = v ? shadeFor(it.color) : ''; }));
    if (it.shade) kids.push(row('위쪽 색', colors('위쪽 색', () => it.shade, v => { it.shade = v; })));
    kids.push(slider('글자 크기', () => it.fs, v => { it.fs = v; }, 10, 200));
  }
  if (!plain || !isText) {
    if (!isText) kids.push(h('div', { class: 'row' }, h('span', { class: 'lb' }, '이름'), field('이름', () => it.name, v => { it.name = v; }, { line: true, hint: '캐릭터 이름' })),
      toggle('이름 표시', () => it.showName, v => { it.showName = v; }),
      it.showName ? slider('이름 크기(%)', () => Math.round(it.ns * 100), v => { it.ns = v / 100; }, 40, 400) : null);
    kids.push(slider(isText ? '도형 크기' : '크기', () => it.size, v => { it.size = v; }, 24, 600));
    const framed = it.kind !== 'emoji' || !!it.fill || !!it.border;
    if (framed) kids.push(row('모양', segment([[0, '네모'], [50, '동그라미']], () => it.radius, v => change(() => { it.radius = v; }), '모양')));
    if (framed) kids.push(slider('모서리', () => it.radius, v => { it.radius = v; }, 0, 50));
    const edge = slider('외곽선', () => it.border, v => { it.border = v; }, 0, 40);
    edge.addEventListener('change', () => { if (it.kind === 'emoji' && framed !== (!!it.fill || !!it.border)) panel(); });
    kids.push(edge);
    kids.push(row('외곽선 색', colors('외곽선 색', () => it.borderColor, v => { it.borderColor = v; if (!it.border) it.border = 4; }, { repaint: !it.border })));
  }
  kids.push(row('배경색', colors('배경색', () => it.fill, v => { it.fill = v; }, { none: true, repaint: it.kind !== 'image' })));
  if (!isText && hasLegend(doc)) {
    const groups = [...new Set(doc.items.map(i => i.group).filter(Boolean))];
    kids.push(more('group', '캐릭터 목록에서 그룹 나누기',
      h('datalist', { id: 'groups' }, groups.map(g => h('option', { value: g }))),
      h('div', { class: 'row' }, h('span', { class: 'lb' }, '그룹 이름'), field('그룹 이름', () => it.group, v => { it.group = v; }, { line: true, hint: '예: 디저트', max: 40, list: 'groups' })),
      row('색 표시', colors('색 표시', () => it.tag, v => { it.tag = v; }, { none: true, colors: ['#F28CB8', '#4AA3F0', '#F5A524', '#46A758', '#8E4EC6'] })),
      h('p', { class: 'hint' }, '그룹 이름이 같은 캐릭터끼리 위쪽 목록에 모여요.')));
  }
  const acts = [];
  if (it.kind === 'image') acts.push(h('button', { class: 'btn small', onclick: () => openCrop(it) }, '자르기 · 확대'), h('button', { class: 'btn small', onclick: () => swapImage(it) }, '이미지 바꾸기'));
  if (it.kind === 'emoji') acts.push(h('button', { class: 'btn small', onclick: () => openPrimary(it) }, '아이콘 바꾸기'));
  const peers = doc.items.filter(i => i.kind === it.kind && i !== it);
  if (!isText && peers.length) acts.push(h('button', { class: 'btn small', onclick: () => {
    change(() => peers.forEach(p => { for (const k of ['size', 'ns', 'radius', 'border', 'borderColor', 'fill']) p[k] = it[k]; }));
    toast(`다른 ${it.kind === 'image' ? '이미지' : '아이콘'} ${peers.length}개도 크기와 모양을 똑같이 맞췄어요`);
  } }, `모든 ${it.kind === 'image' ? '이미지를' : '아이콘을'} 같은 모양으로`));
  return h('section', { class: 'edit-card', 'aria-label': '선택한 항목 편집' }, acts.length ? h('div', { class: 'acts' }, acts) : null, ...kids.filter(Boolean));
}

function boardPanel() {
  const axisRow = (k, name) => h('div', { class: 'axis-row' }, h('span', { class: 'lb' }, name),
    field(name + ' 축 이름', () => doc.axis[k].text, v => { doc.axis[k].text = v; }, { hint: { top: '예: 든든함', bottom: '예: 가벼움', left: '예: 달콤함', right: '예: 짭짤함' }[k] }),
    h('button', { class: 'icon-pick', 'aria-label': name + ' 축 아이콘', title: '아이콘', onclick: () => emojiDialog(doc.emojiStyle, ch => change(() => { doc.axis[k].icon = ch; }), !!doc.axis[k].icon) }, doc.axis[k].icon || svg('smile')));
  const names = ['왼쪽 위', '오른쪽 위', '왼쪽 아래', '오른쪽 아래'];
  const tick = (k, i) => field(`가로선 ${k === 'above' ? '위쪽' : '아래쪽'} ${i + 1}번째 글`, () => doc.ticks[k][i], v => { doc.ticks[k][i] = v; }, { line: true, max: 60, hint: String(i + 1) });
  return [
    sec('제목과 설명', null,
      row('정렬', segment(ALIGNS, () => T().align, setAlign, '제목 영역 정렬')),
      h('p', { class: 'hint' }, '판 위의 글자는 끌어서 원하는 자리로 옮길 수 있어요.'),
      stacked('제목', field('제목', () => doc.title, v => { doc.title = v; }, { hint: '예: 오늘의 간식 지도' })),
      stacked('설명', field('설명', () => doc.desc, v => { doc.desc = v; }, { hint: '한두 줄 설명' })),
      stacked('출처 · 작성자', field('출처 · 작성자', () => doc.credit, v => { doc.credit = v; }, { hint: '@아이디' }))),
    sec('축 이름', null, axisRow('top', '위'), axisRow('bottom', '아래'), axisRow('left', '왼쪽'), axisRow('right', '오른쪽')),
    sec('사분면', null, toggle('사분면 문구 사용', () => doc.heads, v => { doc.heads = v; }), toggle('보조 문구 사용', () => doc.subs, v => { doc.subs = v; }), names.map((n, i) => h('div', { class: 'quad' },
      h('div', { class: 'q-head' }, n, colors(n + ' 배경색', () => doc.quads[i].fill, v => { doc.quads[i].fill = v; }, { none: true, colors: ['#FDECEC', '#FFF6DB', '#EAF6EC', '#E8F1FC'] })),
      doc.heads ? field(n + ' 문구', () => doc.quads[i].title, v => { doc.quads[i].title = v; }, { hint: '예: 사실상 식사' }) : null,
      doc.subs ? field(n + ' 보조 문구', () => doc.quads[i].sub, v => { doc.quads[i].sub = v; }, { hint: '문구 아래 작은 글' }) : null))),
    more('ticks', '가로선에 글 넣기',
      h('div', { class: 'stackf' }, h('span', { class: 'lb' }, '선 위쪽, 왼쪽부터')), h('div', { class: 'ticks' }, [0, 1, 2, 3, 4, 5].map(i => tick('above', i))),
      h('div', { class: 'stackf' }, h('span', { class: 'lb' }, '선 아래쪽, 왼쪽부터')), h('div', { class: 'ticks' }, [0, 1, 2, 3, 4, 5].map(i => tick('below', i))),
      stacked('한가운데', field('한가운데 글', () => doc.center, v => { doc.center = v; }, { hint: '두 선이 만나는 곳' })))
  ];
}

const LOOKS = {
  basic: '<rect width="120" height="96" fill="#fff"/><path d="M20 24H100M20 41H100M20 58H100M20 75H100M20 24V75M40 24V75M80 24V75M100 24V75" stroke="#E6E6E6"/><path d="M24 49.5H96M60 28V71" stroke="#111" stroke-width="2.6"/><path d="M19 49.5l7-4v8zM101 49.5l-7-4v8zM60 23l-4 7h8zM60 76l-4-7h8z" fill="#111"/><rect x="8" y="8" width="34" height="6" rx="1" fill="#222"/><rect x="53" y="14" width="14" height="5" rx="1" fill="#111"/><rect x="53" y="80" width="14" height="5" rx="1" fill="#111"/><circle cx="82" cy="34" r="6" fill="#F2B8C6"/><circle cx="42" cy="63" r="6" fill="#A9C7EF"/>',
  clean: '<rect width="120" height="96" fill="#EFEFEF"/><rect x="18" y="6" width="84" height="13" rx="3" fill="#fff"/><g fill="#C9CEDB"><circle cx="28" cy="12.5" r="3"/><circle cx="38" cy="12.5" r="3"/><circle cx="48" cy="12.5" r="3"/><circle cx="66" cy="12.5" r="3"/><circle cx="76" cy="12.5" r="3"/></g><rect x="20" y="26" width="80" height="60" fill="#fff" stroke="#111" stroke-width="2.6"/><path d="M20 56H100M60 26V86" stroke="#C4C4C4" stroke-dasharray="3 2.5"/><g fill="#D3D9E9"><rect x="33" y="40" width="24" height="5"/><rect x="63" y="40" width="20" height="5"/><rect x="39" y="67" width="18" height="5"/><rect x="63" y="67" width="26" height="5"/></g><circle cx="88" cy="35" r="5" fill="#F5B97A"/><circle cx="30" cy="74" r="5" fill="#8DB6EE"/>'
};
function stylePanel() {
  const t = T(), quadText = doc.heads || doc.subs, tickText = !!doc.center || [...doc.ticks.above, ...doc.ticks.below].some(Boolean);
  const look = (k, name) => {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 120 96'); s.innerHTML = LOOKS[k];
    return h('button', { type: 'button', class: 'look', 'aria-pressed': String(doc.style === k), onclick: () => change(() => { doc.style = k; }) }, s, name);
  };
  const fontRow = (slot, name) => {
    const key = t.fonts[slot], mine = key.startsWith('u:'), f = mine ? assets.fonts.get(key.slice(2)) : FONTS[key];
    return stacked(name, h('button', { type: 'button', class: 'fontbtn', onclick: () => fontDialog(key, v => change(() => { T().fonts[slot] = v; }), dropFont) },
      h('span', { style: f ? `font-family:"${f.family}",sans-serif` : '' }, f ? f.name : '글꼴 파일이 없어요'), svg('down')));
  };
  return [
    sec('디자인', null, h('div', { class: 'looks' }, look('basic', '기본형'), look('clean', '깔끔형')),
      doc.style === 'clean' ? h('div', { class: 'under' },
        toggle('상단 캐릭터 목록', () => t.legend, v => { t.legend = v; }),
        t.legend ? toggle('총 인원', () => t.count, v => { t.count = v; }) : null) : null),
    sec('비율', null, segment(Object.keys(RATIOS).map(k => [k, k]), () => t.ratio, v => change(() => { t.ratio = v; }), '비율')),
    sec('글꼴', h('button', { class: 'btn small', onclick: () => pickFont(setAllFonts) }, '글꼴 첨부'),
      fontRow('title', '제목'), fontRow('desc', '설명 · 출처'), fontRow('board', '축 · 사분면'), fontRow('name', '캐릭터 이름')),
    sec('글자 크기', null,
      slider('제목', () => t.sizes.title, v => { t.sizes.title = v; }, 20, 120),
      slider('축', () => t.sizes.axis, v => { t.sizes.axis = v; }, 14, 80),
      quadText || tickText ? slider(quadText ? '사분면' : '가로선 글', () => t.sizes.quad, v => { t.sizes.quad = v; }, 14, 90) : null,
      slider('캐릭터 이름', () => t.sizes.name, v => { t.sizes.name = v; }, 10, 48)),
    sec('글자 색', null,
      gradRow('제목', () => t.title, v => { t.title = v; }, 'title'),
      quadText ? gradRow('사분면', () => t.quad, v => { t.quad = v; }, 'quad') : null,
      [['top', '위 축'], ['bottom', '아래 축'], ['left', '왼쪽 축'], ['right', '오른쪽 축']].map(([k, n]) => gradRow(n, () => t.axis[k], v => { t.axis[k] = v; }, k)),
      h('div', { class: 'two' },
        doc.desc ? well('설명', () => t.desc, v => { t.desc = v; }) : null, doc.credit ? well('출처', () => t.credit, v => { t.credit = v; }) : null,
        well('이름', () => t.name, v => { t.name = v; }), tickText ? well('가로선 글', () => t.tick, v => { t.tick = v; }) : null)),
    sec('판 색', null, h('div', { class: 'two' },
      well('바깥 배경', () => t.bg, v => { t.bg = v; }), well('판 안쪽', () => t.plotBg, v => { t.plotBg = v; }), well('선', () => t.line, v => { t.line = v; }))),
    sec('선과 아이콘', null,
      slider('선 굵기', () => t.lineW, v => { t.lineW = v; }, 1, 20),
      toggle('격자', () => t.grid, v => { t.grid = v; }),
      t.grid ? well('격자 색', () => t.gridColor, v => { t.gridColor = v; }) : null,
      row('아이콘 모양', segment([['fluent', '입체'], ['system', '기기 기본']], () => doc.emojiStyle, v => change(() => { doc.emojiStyle = v; }), '아이콘 모양'))),
    h('button', { class: 'btn wide', onclick: () => { change(() => { doc.themes[doc.style] = copy(THEMES[doc.style]); }); toast('디자인 설정을 초기화했어요', '되돌리기', undo); } }, '이 디자인 설정 초기화')
  ];
}
function dropFont(key) {
  const id = key.slice(2), f = assets.fonts.get(id);
  if (!f) return;
  change(() => { for (const s in doc.themes) for (const k in doc.themes[s].fonts) if (doc.themes[s].fonts[k] === key) doc.themes[s].fonts[k] = THEMES[s].fonts[k]; });
  assets.fonts.delete(id);
  store.dropFont(id);
  panel();
}

let shownTab = null;
function panel() {
  const pane = $('pane'), keep = shownTab === tab ? pane.scrollTop : 0;
  const el = document.activeElement, sameName = e => e.getAttribute('aria-label') || e.closest('label')?.textContent || e.textContent;
  const back = pane.contains(el) && el.matches('button,summary,input[type=checkbox],input[type=range]') ? { tag: el.tagName, type: el.type, name: sameName(el) } : null;
  document.querySelectorAll('.tabs [role=tab]').forEach(b => {
    const on = b.dataset.tab === tab;
    b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1;
  });
  pane.setAttribute('aria-labelledby', 'tab-' + tab);
  pane.replaceChildren(...({ items: itemPanel, board: boardPanel, style: stylePanel }[tab])().flat(2).filter(Boolean));
  pane.querySelectorAll('textarea').forEach(grow);
  pane.scrollTop = keep;
  if (back) [...pane.querySelectorAll(back.tag)].find(e => e.type === back.type && sameName(e) === back.name)?.focus({ preventScroll: true });
  shownTab = tab;
  if (!scene) render();
  drawChips();
}
document.querySelector('.tabs').addEventListener('click', e => {
  const b = e.target.closest('[data-tab]');
  if (b) { tab = b.dataset.tab; panel(); }
});
document.querySelector('.tabs').addEventListener('keydown', e => {
  const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (!d) return;
  const all = ['style', 'board', 'items'];
  tab = all[(all.indexOf(tab) + d + 3) % 3];
  panel();
  $('tab-' + tab).focus();
});

$('undo').append(svg('undo')); $('redo').append(svg('redo')); $('panelBtn').append(svg('panel'));
$('undo').onclick = undo; $('redo').onclick = redo;
function drawer(open) {
  $('app').classList.toggle('open', open);
  syncPanelBtn();
}
function syncPanelBtn() {
  const c = $('app').classList, on = small.matches ? c.contains('open') : !c.contains('off');
  $('panelBtn').setAttribute('aria-expanded', String(on));
}
$('panelBtn').onclick = () => {
  if (small.matches) return drawer(!$('app').classList.contains('open'));
  $('app').classList.toggle('off');
  syncPanelBtn();
};
small.addEventListener('change', () => { drawer(false); redraw(); });
$('panelClose').append(svg('close'));
$('panelClose').onclick = () => { drawer(false); $('dock').lastChild.focus(); };
$('scrim').onclick = () => { settleField(); drawer(false); };
$('dock').append(...[['image', '이미지', pickImages], ['smile', '아이콘', addEmoji], ['text', '글자', addText], ['tune', '설정', () => drawer(true)]]
  .map(([icon, name, fn]) => h('button', { type: 'button', onclick: fn }, svg(icon), name)));
$('pane').addEventListener('pointerdown', e => {
  if (!small.matches || e.target.type !== 'range') return;
  const line = e.target.closest('.row');
  $('panel').classList.add('peek'); line.classList.add('hot');
  const end = () => {
    $('panel').classList.remove('peek'); line.classList.remove('hot');
    removeEventListener('pointerup', end); removeEventListener('pointercancel', end);
  };
  addEventListener('pointerup', end); addEventListener('pointercancel', end);
});
function lift() {
  const st = $('stage'), v = window.visualViewport;
  st.style.transform = '';
  if (!inline || !v || !small.matches) return;
  const over = inline.ta.getBoundingClientRect().bottom + 24 - (v.offsetTop + v.height);
  if (over > 0) st.style.transform = `translateY(${-Math.ceil(over)}px)`;
}
window.visualViewport?.addEventListener('resize', lift);
$('exportBtn').onclick = () => { settleField(); saveImage(copy(doc), $('exportBtn')); };

const menu = $('fileMenu'), fileBtn = $('fileBtn');
if (isMac) menu.querySelector('kbd').textContent = '⌘S';
function toggleMenu(open) {
  menu.hidden = !open;
  fileBtn.setAttribute('aria-expanded', String(open));
  if (open) menu.querySelector('button').focus();
}
fileBtn.onclick = () => toggleMenu(menu.hidden);
document.addEventListener('pointerdown', e => { if (!menu.hidden && !e.target.closest('.menu-wrap,.tour')) toggleMenu(false); });
menu.addEventListener('keydown', e => {
  const all = [...menu.querySelectorAll('button')], i = all.indexOf(document.activeElement);
  if (e.key === 'Escape') { toggleMenu(false); fileBtn.focus(); }
  if (e.key === 'Tab') toggleMenu(false);
  if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); all.at(e.key === 'Home' ? 0 : -1).focus(); }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); all[(i + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length].focus(); }
});
const startBlank = () => {
  const d = blankDoc(doc.style);
  d.emojiStyle = doc.emojiStyle;
  replaceDoc(d);
  toast('새 판을 열었어요', '되돌리기', undo);
};
const saveWork = () => { settleField(); saveDialog(doc); };
menu.addEventListener('click', e => {
  const act = e.target.closest('[data-act]')?.dataset.act;
  if (!act) return;
  toggleMenu(false);
  if (act === 'new') startBlank();
  if (act === 'guide') tour();
  if (act === 'open') $('pickFile').click();
  if (act === 'save') saveWork();
  if (act === 'example') { replaceDoc(exampleDoc(doc.style)); toast('예시를 열었어요', '되돌리기', undo); }
});

const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]')) return;
  if (gesture?.moved && gesture.kind !== 'pan') {
    if (e.key === 'Escape') dropGesture();
    if (!['Shift', 'Alt', 'Control', 'Meta'].includes(e.key)) e.preventDefault();
    return;
  }
  const cmd = e.ctrlKey || e.metaKey, typing = e.target.matches?.('input:not([type=range]):not([type=checkbox]):not([type=color]),textarea,select'), key = e.key.toLowerCase();
  if (cmd && key === 's') { e.preventDefault(); return saveWork(); }
  if (e.key === 'Escape' && small.matches && $('app').classList.contains('open')) return drawer(false);
  if (typing) return;
  if (cmd && key === 'z') { e.preventDefault(); return e.shiftKey ? redo() : undo(); }
  if (cmd && key === 'y') { e.preventDefault(); return redo(); }
  const it = selItem();
  if (!it && picked) {
    if (e.key === 'Escape') { picked = null; return redraw(); }
    const r = scene.regions.find(r => r.path === picked);
    if (e.key === 'Enter' && r && (e.target === board || e.target === document.body)) { e.preventDefault(); return startInline(r); }
    const m = ARROWS[e.key];
    if (r && getPath(picked) && (e.target === board || e.target === document.body)) {
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); return wipeText(); }
      if (m) {
        e.preventDefault();
        const s = e.shiftKey ? 20 : 4;
        live(() => setPos(picked, r.off[0] + m[0] * s, r.off[1] + m[1] * s));
        render();
        clearTimeout(nudge);
        nudge = setTimeout(commit, 400);
        return;
      }
    }
  }
  if (!it) return;
  if (cmd && key === 'd') { e.preventDefault(); return duplicate(); }
  if (e.key === 'Escape') return select(null);
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); return remove(); }
  if (e.target !== board && e.target !== document.body && !e.target.closest?.('.chip')) return;
  if (e.key === 'Enter' && e.target === board) { e.preventDefault(); return openPrimary(it); }
  const m = ARROWS[e.key];
  if (!m) return;
  e.preventDefault();
  const b = scene.boxes.find(b => b.id === it.id), s = e.shiftKey ? 20 : 4, L = scene.L;
  live(() => Object.assign(it, toPlot({ x: clamp(b.cx + m[0] * s, 12, L.W - 12), y: clamp(b.cy + m[1] * s, 12, L.H - 12) })));
  render();
  clearTimeout(nudge);
  nudge = setTimeout(commit, 400);
});
let nudge;

addEventListener('paste', e => {
  if (document.querySelector('dialog[open]')) return;
  const files = [...(e.clipboardData?.files || [])].filter(f => f.type.startsWith('image/'));
  if (files.length) { e.preventDefault(); addImages(files); }
});
let dragDepth = 0;
const hasFiles = e => [...(e.dataTransfer?.types || [])].includes('Files');
addEventListener('dragenter', e => { if (hasFiles(e)) { dragDepth++; $('drop').hidden = false; } });
addEventListener('dragleave', e => { if (hasFiles(e) && --dragDepth <= 0) { dragDepth = 0; $('drop').hidden = true; } });
addEventListener('dragover', e => { if (hasFiles(e)) e.preventDefault(); });
addEventListener('drop', e => {
  if (!hasFiles(e)) return;
  e.preventDefault();
  dragDepth = 0; $('drop').hidden = true;
  if (document.querySelector('dialog[open]')) return;
  const p = toBoard(e), [W, H] = RATIOS[T().ratio];
  const inside = p.x > 0 && p.y > 0 && p.x < W && p.y < H;
  takeFiles(e.dataTransfer.files, inside ? toPlot(p) : null);
});

let chipTimer;
document.fonts.addEventListener?.('loadingdone', repaintAll);
addEventListener('online', () => {
  for (const [ch, e] of emojiCache) if (e.failed) emojiCache.delete(ch);
  repaintAll(); refreshFonts();
});
addEventListener('assetready', () => { repaintAll(); clearTimeout(chipTimer); chipTimer = setTimeout(drawChips, 60); });
new ResizeObserver(redraw).observe($('stage'));

function onlyTab() {
  if (!navigator.locks) return Promise.resolve(true);
  const hold = () => new Promise(() => {}), ask = () => new Promise(ok => {
    navigator.locks.request('quadrant-maker', { ifAvailable: true }, l => { ok(!!l); return l ? hold() : null; }).catch(() => ok(true));
  });
  return within(ask().then(async mine => {
    if (mine) return true;
    await new Promise(r => setTimeout(r, 250));
    if (await ask()) return true;
    navigator.locks.request('quadrant-maker', hold).catch(() => {});
    return false;
  }), 2000).then(v => v !== undefined && v);
}

(async () => {
  loadFontCss('pretendard');
  await store.open();
  let saved = null, last = null;
  const alone = await onlyTab();
  try { last = localStorage.getItem(LAST); } catch {}
  try { saved = await store.load(last, alone); } catch {}
  if (last && saved) keepSave(JSON.stringify(saved));
  if (saved && isOldExample(saved)) saved = null;
  if (saved) doc = saved;
  present = JSON.stringify(doc);
  syncHistory();
  panel();
  render();
  refreshFonts();
  $('app').removeAttribute('inert');
  if (!alone) toast('이 사이트가 다른 탭에도 열려 있어요. 한쪽 내용이 사라질 수 있으니 한 탭에서만 고쳐 주세요');
  else if (!saved) {
    const hello = () => toast('지금 보이는 건 예시예요. 마음대로 고쳐 보세요', '빈 판으로 시작', startBlank);
    tourSeen() ? hello() : tour(hello);
  }
})();
