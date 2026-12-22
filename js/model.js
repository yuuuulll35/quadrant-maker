'use strict';

const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const copy = o => JSON.parse(JSON.stringify(o));
const MAX_ITEMS = 400;
const within = (p, ms) => Promise.race([p, new Promise(ok => setTimeout(ok, ms))]);

const assets = { images: new Map(), fonts: new Map() };

function blankDoc(style = 'basic') {
  return {
    style, emojiStyle: 'fluent', heads: true, subs: false,
    title: '', credit: '', desc: '', center: '',
    axis: {
      top: { text: '', icon: '' }, bottom: { text: '', icon: '' },
      left: { text: '', icon: '' }, right: { text: '', icon: '' }
    },
    quads: [0, 1, 2, 3].map(() => ({ title: '', sub: '', fill: '' })),
    ticks: { above: ['', '', '', '', '', ''], below: ['', '', '', '', '', ''] },
    items: [],
    themes: copy(THEMES)
  };
}

function newItem(kind, over = {}) {
  return Object.assign({
    id: uid(), kind, x: 0, y: 0, name: '', ns: 1, showName: kind !== 'text',
    size: 100, radius: kind === 'image' ? 50 : 0, border: 0, borderColor: '#111111', fill: '',
    group: '', tag: '',
    emoji: '', img: '', ar: 1, crop: { x: 0, y: 0, z: 1, r: 0, f: false },
    text: '', color: '#111111', shade: '', fs: 26
  }, over);
}

function exampleDoc(style = 'basic') {
  const d = blankDoc(style);
  d.title = '오늘의 간식 지도';
  d.desc = '출출할 때 고르는 순서';
  d.axis.top.text = '든든함';
  d.axis.bottom.text = '가벼움';
  d.axis.left.text = '달콤함';
  d.axis.right.text = '짭짤함';
  ['디저트로 한 끼', '사실상 식사', '차 한 잔 곁들이기', '멈출 수 없는 맛'].forEach((t, i) => { d.quads[i].title = t; });
  const put = (emoji, name, x, y) => d.items.push(newItem('emoji', { emoji, name, x, y }));
  put('🍰', '케이크', -0.72, 0.74);
  put('🍩', '도넛', -0.28, 0.24);
  put('🍓', '딸기', -0.78, -0.78);
  put('🍪', '쿠키', -0.24, -0.26);
  put('🍕', '피자', 0.34, 0.8);
  put('🍙', '주먹밥', 0.76, 0.24);
  put('🍟', '감자튀김', 0.3, -0.24);
  put('🧀', '치즈', 0.74, -0.76);
  return d;
}

const isOldExample = d => d.title === '여행 스타일 사분면' && d.items.map(i => [i.x, i.y]).join() === '0.62,0.8,0.24,0.3,-0.8,0.26,-0.46,0.82,-0.3,-0.8,0.76,-0.76';

const str = (v, n = 400) => typeof v === 'string' ? v.slice(0, n).replace(/[\uD800-\uDBFF]$/, '') : '';
const idText = v => typeof v === 'string' && /^\w{1,40}$/.test(v) ? v : '';
const num = (v, a, b, d) => Number.isFinite(v) ? clamp(v, a, b) : d;
const hex = (v, d = '') => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : d;
const bool = (v, d) => typeof v === 'boolean' ? v : d;
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

const OLD_AXIS = { top: ['#B3130B', '#200302'], bottom: ['#2B56B0', '#080F20'], left: ['#D9A400', '#271D00'], right: ['#D9702B', '#271408'] };
const TEXT_PATH = /^(title|credit|desc|center|axis\.(top|bottom|left|right)\.text|quads\.[0-3]\.(title|sub)|ticks\.(above|below)\.[0-5])$/;

function cleanDoc(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const d = blankDoc(r.style === 'clean' ? 'clean' : 'basic');
  d.emojiStyle = r.emojiStyle === 'system' ? 'system' : 'fluent';
  for (const k of ['title', 'credit', 'desc', 'center']) d[k] = str(r[k]);
  for (const k in d.axis) d.axis[k] = { text: str(r.axis?.[k]?.text), icon: str(r.axis?.[k]?.icon, 24) };
  d.quads = d.quads.map((_, i) => ({ title: str(r.quads?.[i]?.title), sub: str(r.quads?.[i]?.sub), fill: hex(r.quads?.[i]?.fill) }));
  d.heads = bool(r.heads, true);
  d.subs = bool(r.subs, d.quads.some(q => q.sub));
  for (const k in d.ticks) d.ticks[k] = d.ticks[k].map((_, i) => str(r.ticks?.[k]?.[i], 60));
  for (const s in d.themes) {
    const a = d.themes[s], b = r.themes?.[s] || {};
    if (typeof b.ratio === 'string' && own(RATIOS, b.ratio)) a.ratio = b.ratio;
    for (const k of ['bg', 'plotBg', 'line', 'gridColor', 'title', 'desc', 'credit', 'quad', 'tick', 'name']) a[k] = hex(b[k], a[k]);
    for (const k of ['grid', 'legend', 'count']) a[k] = bool(b[k], a[k]);
    for (const [k, v] of Object.entries(b.scale && typeof b.scale === 'object' ? b.scale : {})) if (TEXT_PATH.test(k) && Number.isFinite(v)) a.scale[k] = clamp(v, 0.3, 6);
    a.lineW = num(b.lineW, 1, 20, a.lineW);
    for (const k in a.axis) a.axis[k] = hex(b.axis?.[k], a.axis[k]);
    if (b.grad && typeof b.grad === 'object') for (const k in a.grad) a.grad[k] = hex(b.grad[k]);
    else if (r.themes && s === 'basic') {
      if (a.quad.toUpperCase() === '#C2C2C2') a.quad = '#000000';
    }
    if (b.pos && typeof b.pos === 'object') {
      for (const [k, v] of Object.entries(b.pos)) if (TEXT_PATH.test(k) && Array.isArray(v) && Number.isFinite(v[0]) && Number.isFinite(v[1])) a.pos[k] = [clamp(v[0], -2000, 2000), clamp(v[1], -2000, 2000)];
    } else if (r.themes && s === 'basic') for (const k in OLD_AXIS) {
      if (a.axis[k].toUpperCase() === OLD_AXIS[k][0]) a.axis[k] = '#000000';
      if (a.grad[k].toUpperCase() === OLD_AXIS[k][1]) a.grad[k] = '';
    }
    if (['left', 'center', 'right'].includes(b.align)) a.align = b.align;
    else if (r.themes && ['#9A9A9A', '#4A62AE'].includes(a.desc.toUpperCase())) a.desc = THEMES[s].desc;
    for (const k in a.sizes) a.sizes[k] = num(b.sizes?.[k], 8, 140, a.sizes[k]);
    for (const k in a.fonts) {
      const f = str(b.fonts?.[k], 40);
      if (own(FONTS, f) || /^u:\w+$/.test(f)) a.fonts[k] = f;
    }
    if (r.themes && !b.fonts?.desc) {
      if (a.fonts.name === 'galmuri') a.fonts.name = 'pretendard';
      a.fonts.desc = a.fonts.name;
    }
  }
  const seen = new Set();
  d.items = (Array.isArray(r.items) ? r.items : []).slice(0, MAX_ITEMS).filter(i => i && ['image', 'emoji', 'text'].includes(i.kind)).map(i => {
    const n = newItem(i.kind);
    if (idText(i.id) && !seen.has(i.id)) n.id = i.id;
    seen.add(n.id);
    n.x = num(i.x, -40, 40, 0); n.y = num(i.y, -40, 40, 0);
    n.name = str(i.name, 80); n.ns = num(i.ns, 0.4, 4, 1); n.showName = bool(i.showName, n.showName);
    n.size = num(i.size, 24, 600, 100); n.radius = num(i.radius, 0, 50, n.radius);
    n.border = num(i.border, 0, 40, 0); n.borderColor = hex(i.borderColor, '#111111'); n.fill = hex(i.fill);
    n.group = str(i.group, 40); n.tag = hex(i.tag);
    n.emoji = str(i.emoji, 24); n.img = idText(i.img); n.ar = num(i.ar, 0.2, 5, 1);
    n.crop = { x: num(i.crop?.x, -20, 20, 0), y: num(i.crop?.y, -20, 20, 0), z: num(i.crop?.z, 0.05, 10, 1), r: num(i.crop?.r, 0, 3, 0) | 0, f: bool(i.crop?.f, false) };
    n.text = str(i.text); n.color = hex(i.color, '#111111'); n.shade = hex(i.shade); n.fs = num(i.fs, 10, 200, 26);
    return n;
  });
  return d;
}

function loadImg(src, cors) {
  return new Promise((ok, no) => {
    const im = new Image();
    if (cors) im.crossOrigin = 'anonymous';
    im.onload = () => ok(im);
    im.onerror = () => no(new Error('image'));
    im.src = src;
  });
}

const readAs = (blob, how) => new Promise((ok, no) => {
  const f = new FileReader();
  f.onload = () => ok(f.result);
  f.onerror = () => no(f.error);
  f[how](blob);
});

async function registerImage(id, src) {
  if (!/^data:image\/(png|jpeg|webp|gif|avif|bmp);base64,/.test(src)) throw new Error('image');
  const img = await loadImg(src);
  assets.images.set(id, { src, img, w: img.naturalWidth, h: img.naturalHeight, mips: [img] });
}

const hasAlpha = (c, w, h) => {
  const p = c.getImageData(0, 0, w, h).data;
  for (let i = 3; i < p.length; i += 4) if (p[i] < 250) return true;
  return false;
};

async function importImage(file) {
  const url = URL.createObjectURL(file);
  try {
    const im = await loadImg(url);
    const iw = im.naturalWidth || 600, ih = im.naturalHeight || 600;
    const s = Math.min(1, 1400 / Math.max(iw, ih));
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(iw * s)); cv.height = Math.max(1, Math.round(ih * s));
    const c = cv.getContext('2d', { willReadFrequently: true });
    c.imageSmoothingQuality = 'high';
    c.drawImage(im, 0, 0, cv.width, cv.height);
    let src;
    if (hasAlpha(c, cv.width, cv.height)) {
      src = cv.toDataURL('image/webp', 0.92);
      if (!src.startsWith('data:image/webp')) src = cv.toDataURL('image/png');
    } else src = cv.toDataURL('image/jpeg', 0.9);
    const id = uid();
    await registerImage(id, src);
    store.putAsset('images', id, { src });
    return id;
  } finally { URL.revokeObjectURL(url); }
}

async function registerFont(id, name, src) {
  if (!/^data:[\w.+/-]*;base64,/.test(src)) throw new Error('font');
  const bin = atob(src.slice(src.indexOf(',') + 1));
  const bytes = Uint8Array.from(bin, ch => ch.charCodeAt(0));
  const family = 'user-' + id;
  const face = new FontFace(family, bytes.buffer);
  await face.load();
  document.fonts.add(face);
  assets.fonts.set(id, { name, src, family });
}

async function importFont(file) {
  const raw = await readAs(file, 'readAsDataURL');
  const src = 'data:font/any;base64,' + raw.slice(raw.indexOf(',') + 1);
  const id = uid(), name = file.name.replace(/\.[^.]+$/, '').slice(0, 60);
  await registerFont(id, name, src);
  store.putAsset('fonts', id, { name, src });
  return id;
}

function usedAssets(d) {
  const images = new Set(d.items.filter(i => i.kind === 'image').map(i => i.img));
  const fonts = new Set();
  for (const s in d.themes) for (const k in d.themes[s].fonts) {
    const f = d.themes[s].fonts[k];
    if (f.startsWith('u:')) fonts.add(f.slice(2));
  }
  return { images, fonts };
}

function packFile(d, withFonts) {
  const used = usedAssets(d), out = { app: 'quadrant-maker', version: 1, doc: d, images: {}, fonts: {} };
  for (const id of used.images) if (assets.images.has(id)) out.images[id] = assets.images.get(id).src;
  for (const id of used.fonts) {
    const f = assets.fonts.get(id);
    if (f) out.fonts[id] = withFonts ? { name: f.name, src: f.src } : { name: f.name };
  }
  return JSON.stringify(out);
}

async function unpackFile(text) {
  const raw = JSON.parse(text);
  if (!raw || raw.app !== 'quadrant-maker' || !raw.doc) throw new Error('format');
  const d = cleanDoc(raw.doc), missing = [], used = usedAssets(d);
  let broken = 0;
  for (const id of used.images) {
    if (assets.images.has(id)) continue;
    try {
      if (!own(raw.images || {}, id)) throw new Error('missing');
      const src = String(raw.images[id]);
      await registerImage(id, src);
      store.putAsset('images', id, { src });
    } catch { broken++; }
  }
  for (const id of used.fonts) {
    if (assets.fonts.has(id)) continue;
    const f = own(raw.fonts || {}, id) ? raw.fonts[id] : null;
    try {
      const src = String(f.src), name = str(f.name, 60) || '글꼴';
      await registerFont(id, name, src);
      store.putAsset('fonts', id, { name, src });
    } catch { missing.push(str(f?.name, 60) || '첨부 글꼴'); }
  }
  return { doc: d, missing, broken };
}

const store = {
  db: null,
  open() {
    return within(new Promise(ok => {
      try {
        const q = indexedDB.open('quadrant-maker', 1);
        q.onupgradeneeded = () => ['doc', 'images', 'fonts'].forEach(n => q.result.createObjectStore(n));
        q.onsuccess = () => { this.db = q.result; ok(true); };
        q.onerror = () => ok(false);
      } catch { ok(false); }
    }), 4000);
  },
  run(name, mode, fn) {
    return new Promise((ok, no) => {
      if (!this.db) return no(new Error('nodb'));
      const t = this.db.transaction(name, mode), q = fn(t.objectStore(name));
      t.oncomplete = () => ok(q?.result);
      t.onerror = t.onabort = () => no(t.error);
    });
  },
  putAsset(kind, id, v) { return this.run(kind, 'readwrite', s => s.put(v, id)).catch(() => store.onfail?.()); },
  dropFont(id) { return this.run('fonts', 'readwrite', s => s.delete(id)).catch(() => {}); },
  putDoc(text) { return this.run('doc', 'readwrite', s => s.put(text, 'current')); },
  parse(text) {
    try { const v = JSON.parse(text); return v && typeof v === 'object' ? cleanDoc(v) : null; } catch { return null; }
  },
  async load(last, tidy) {
    let d = last ? this.parse(last) : null;
    if (!this.db) return d;
    if (!d) {
      const text = await this.run('doc', 'readonly', s => s.get('current'));
      d = text ? this.parse(text) : null;
    }
    if (!d) return null;
    const used = usedAssets(d);
    for (const id of await this.run('images', 'readonly', s => s.getAllKeys())) {
      if (!used.images.has(id)) {
        if (tidy) this.run('images', 'readwrite', s => s.delete(id)).catch(() => {});
        continue;
      }
      try { await registerImage(id, (await this.run('images', 'readonly', s => s.get(id))).src); } catch {}
    }
    for (const id of await this.run('fonts', 'readonly', s => s.getAllKeys())) {
      try {
        const v = await this.run('fonts', 'readonly', s => s.get(id));
        await registerFont(id, v.name, v.src);
      } catch {}
    }
    return d;
  }
};
