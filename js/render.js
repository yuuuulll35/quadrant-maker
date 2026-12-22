'use strict';

const themeOf = d => d.themes[d.style];
const FALLBACK = '"Pretendard Variable","Apple SD Gothic Neo","Malgun Gothic",sans-serif,"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji"';

function fontInfo(key) {
  if (key.startsWith('u:')) {
    const f = assets.fonts.get(key.slice(2));
    return f ? { family: f.family, bold: 400 } : { family: FONTS.pretendard.family, bold: FONTS.pretendard.bold };
  }
  return FONTS[key] || FONTS.pretendard;
}
const fontCss = (key, size, heavy) => {
  const f = fontInfo(key);
  return `${heavy ? f.bold : 400} ${size}px "${f.family}",${FALLBACK}`;
};

const cssLoaded = new Map();
function loadFontCss(key) {
  if (key.startsWith('u:')) return Promise.resolve();
  if (!cssLoaded.has(key)) cssLoaded.set(key, new Promise(ok => {
    const l = document.createElement('link');
    l.rel = 'stylesheet'; l.href = FONTS[key].css;
    l.onload = ok;
    l.onerror = () => { cssLoaded.delete(key); l.remove(); ok(); };
    document.head.append(l);
  }));
  return cssLoaded.get(key);
}

const fontDone = new Set();
async function ensureFonts(d) {
  const t = themeOf(d), head = d.title + d.credit + d.desc;
  const axis = Object.values(d.axis).map(a => a.text).join('');
  const quad = d.quads.map(q => q.title + q.sub).join('') + d.ticks.above.join('') + d.ticks.below.join('') + d.center;
  const items = d.items.map(i => i.name + i.text + i.group).join('') + '총 인원 : 0123456789명';
  const need = [[t.fonts.title, head + '제목'], [t.fonts.board, axis + quad + '위아래왼쪽오른쪽사분면 1234'], [t.fonts.name, items + d.credit + d.desc]];
  let fresh = false;
  await Promise.all(need.map(async ([key, text]) => {
    const chars = [...new Set(text)].sort().join(''), tag = key + '|' + chars;
    if (fontDone.has(tag)) return;
    await loadFontCss(key);
    await Promise.all([true, false].map(h => document.fonts.load(fontCss(key, 40, h), chars).catch(() => {})));
    if (cssLoaded.has(key) || key.startsWith('u:')) fontDone.add(tag);
    fresh = true;
  }));
  return fresh;
}

const emojiCache = new Map();
function emojiUrl(ch, addVs) {
  const cps = [...ch].map(c => c.codePointAt(0).toString(16));
  if (addVs) cps.push('fe0f');
  return EMOJI_CDN + cps.join('-') + '.webp';
}
function emojiAsset(ch) {
  let e = emojiCache.get(ch);
  if (!e) {
    e = { ready: false, failed: false };
    e.done = loadImg(emojiUrl(ch), true).catch(() => [...ch].length === 1 ? loadImg(emojiUrl(ch, true), true) : Promise.reject())
      .then(img => { Object.assign(e, { ready: true, w: img.naturalWidth, h: img.naturalHeight, mips: [img] }); })
      .catch(() => { e.failed = true; })
      .then(() => window.dispatchEvent(new Event('assetready')));
    emojiCache.set(ch, e);
  }
  return e;
}
const emojiInUse = d => [...d.items.filter(i => i.kind === 'emoji').map(i => i.emoji), ...Object.values(d.axis).map(a => a.icon)].filter(Boolean);
const ensureEmoji = d => d.emojiStyle === 'fluent' ? Promise.all(emojiInUse(d).map(e => emojiAsset(e).done)) : Promise.resolve();

function mipFor(a, s) {
  let k = 0;
  while (s * 2 ** (k + 1) <= 1 && k < 6) {
    k++;
    if (!a.mips[k]) {
      const p = a.mips[k - 1], pw = p.naturalWidth || p.width, ph = p.naturalHeight || p.height;
      const c = document.createElement('canvas');
      c.width = Math.max(1, pw >> 1); c.height = Math.max(1, ph >> 1);
      const g = c.getContext('2d');
      g.imageSmoothingQuality = 'high';
      g.drawImage(p, 0, 0, c.width, c.height);
      a.mips[k] = c;
    }
  }
  return a.mips[k];
}

function cropGeom(a, crop, fw, fh) {
  const turned = crop.r % 2, iw = turned ? a.h : a.w, ih = turned ? a.w : a.h;
  const s = Math.max(fw / iw, fh / ih) * crop.z;
  const mx = Math.abs(iw * s - fw) / 2, my = Math.abs(ih * s - fh) / 2;
  return { s, dx: clamp(crop.x * fw, -mx, mx), dy: clamp(crop.y * fh, -my, my), min: Math.min(fw / iw, fh / ih) / Math.max(fw / iw, fh / ih) };
}

function drawCropped(ctx, a, crop, x, y, fw, fh, px) {
  const g = cropGeom(a, crop, fw, fh);
  ctx.save();
  ctx.translate(x + fw / 2 + g.dx, y + fh / 2 + g.dy);
  if (crop.f) ctx.scale(-1, 1);
  ctx.rotate((crop.f ? -1 : 1) * crop.r * Math.PI / 2);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(mipFor(a, g.s * px), -a.w * g.s / 2, -a.h * g.s / 2, a.w * g.s, a.h * g.s);
  ctx.restore();
}

function drawEmoji(ctx, d, ch, x, y, s, px) {
  if (!ch) return;
  if (d.emojiStyle === 'fluent') {
    const a = emojiAsset(ch);
    if (a.ready) {
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(mipFor(a, s * px / a.w), x, y, s, s);
      return;
    }
    if (!a.failed) return;
  }
  ctx.save();
  ctx.font = `100px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#111';
  const m = ctx.measureText(ch);
  const w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight || 100, h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent || 100;
  const k = s * 0.96 / Math.max(w, h);
  ctx.translate(x + s / 2, y + s / 2);
  ctx.scale(k, k);
  ctx.fillText(ch, m.actualBoundingBoxLeft - w / 2, m.actualBoundingBoxAscent - h / 2);
  ctx.restore();
}

function rr(ctx, x, y, w, h, r) {
  r = clamp(r, 0, Math.min(w, h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrap(ctx, text, maxW) {
  const out = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(/(?<=\s)/)) {
      if (ctx.measureText((line + word).trimEnd()).width <= maxW) { line += word; continue; }
      if (line) { out.push(line.trimEnd()); line = ''; }
      for (const ch of word) {
        if (line && ctx.measureText(line + ch).width > maxW) { out.push(line); line = ''; }
        line += ch;
      }
    }
    out.push(line.trimEnd());
  }
  return out;
}

function block(ctx, o) {
  let size = o.size, lines, w;
  for (let n = 0; n < 24; n++) {
    ctx.font = fontCss(o.font, size, o.heavy);
    lines = o.shrink ? o.text.split('\n') : wrap(ctx, o.text, o.maxW);
    w = Math.max(...lines.map(l => ctx.measureText(l).width));
    const tooWide = o.shrink && w > o.maxW, tooTall = o.maxH && lines.length * size * (o.lh || 1.25) > o.maxH;
    if ((!tooWide && !tooTall) || size <= 8) break;
    size *= tooWide ? Math.max(0.5, Math.min(0.97, o.maxW / w)) : 0.92;
  }
  return { ...o, size, lines, w, h: lines.length * size * (o.lh || 1.25) };
}

function paint(ctx, b, x, y) {
  const lh = b.size * (b.lh || 1.25);
  ctx.save();
  ctx.font = fontCss(b.font, b.size, b.heavy);
  ctx.textAlign = b.align || 'left'; ctx.textBaseline = 'alphabetic';
  if (b.alpha) ctx.globalAlpha = b.alpha;
  b.lines.forEach((l, i) => {
    const by = y + lh * i + lh / 2 + b.size * 0.355;
    if (b.stroke) {
      ctx.lineJoin = 'round'; ctx.lineWidth = b.strokeW; ctx.strokeStyle = b.stroke;
      ctx.strokeText(l, x, by);
    }
  });
  b.lines.forEach((l, i) => {
    const by = y + lh * i + lh / 2 + b.size * 0.355;
    if (b.shade) {
      const g = ctx.createLinearGradient(0, by - b.size * 0.8, 0, by + b.size * 0.1);
      g.addColorStop(0, b.shade); g.addColorStop(0.75, b.color);
      ctx.fillStyle = g;
    } else ctx.fillStyle = b.color;
    ctx.fillText(l, x, by);
  });
  ctx.restore();
  const left = b.align === 'center' ? x - b.w / 2 : b.align === 'right' ? x - b.w : x;
  return { x: left, y, w: b.w, h: b.h };
}

const darker = c => '#' + [1, 3, 5].map(i => Math.round(parseInt(c.slice(i, i + 2), 16) * 0.18).toString(16).padStart(2, '0')).join('');

function legendLayout(ctx, d, t, x, y, w) {
  const items = d.items.filter(i => i.kind !== 'text');
  if (!t.legend || !items.length) return null;
  const groups = [];
  for (const it of items) {
    let g = groups.find(g => g.name === it.group);
    if (!g) groups.push(g = { name: it.group, items: [] });
    g.items.push(it);
  }
  const cw = 84, chh = 82, pad = 22, right = x + w - pad, cells = [], labels = [];
  let cx = x + pad, cy = y + 16;
  groups.forEach((g, n) => {
    const lb = g.name ? block(ctx, { text: g.name, size: 24, font: t.fonts.board, heavy: true, color: '#17181B', maxW: 150, shrink: true }) : null;
    const lw = lb ? lb.w + 14 : 0;
    if (n && cx + 26 + lw + g.items.length * cw > right) { cx = x + pad; cy += chh; }
    else if (n) cx += 26;
    if (lb) labels.push({ b: lb, x: cx, y: cy + 10 });
    const start = cx + lw;
    cx = start;
    for (const it of g.items) {
      if (cx + cw > right + 1) { cx = start; cy += chh; }
      cells.push({ it, x: cx, y: cy, w: cw });
      cx += cw;
    }
  });
  return { x, y, w, h: cy + chh + 4 - y, cells, labels, count: items.length };
}

const scaleOf = (t, path) => t.scale[path] || 1;

function layoutBoard(ctx, d) {
  const t = themeOf(d), [W, H] = RATIOS[t.ratio], basic = d.style === 'basic', S = t.sizes;
  const L = { W, H, t, basic };
  const sc = p => scaleOf(t, p), room0 = basic ? 158 : 100;
  let side = room0;
  for (const k of ['left', 'right']) {
    const p = `axis.${k}.text`, z = sc(p);
    if (z <= 1 || !d.axis[k].text) continue;
    const w = block(ctx, { text: d.axis[k].text, size: S.axis * z, font: t.fonts.board, heavy: true, maxW: 9999, shrink: true }).w;
    side = Math.max(side, Math.min(room0 * z, 340, basic ? w + 32 : w / 2 + 14));
  }
  const x0 = side, x1 = W - side, pad = basic ? 26 : x0;
  let y = basic ? 24 : 36;
  const titleText = d.title || (basic ? '제목' : '');
  if (titleText) {
    L.title = block(ctx, { text: titleText, size: S.title * sc('title'), font: t.fonts.title, heavy: true, color: t.title, shade: t.grad.title, maxW: (W - pad * 2) * (d.credit ? 0.7 : 1), lh: 1.15 });
    L.titleAt = [pad, y];
  }
  const headH = L.title ? L.title.h : 0;
  if (d.credit) {
    const right = !basic;
    L.credit = block(ctx, { text: d.credit, size: 19 * sc('credit'), font: t.fonts.name, color: basic ? t.desc : t.title, align: right ? 'right' : 'left', maxW: right ? 300 * Math.max(1, sc('credit')) : W - pad * 2 - (L.title ? L.title.w : 0) - 18, lh: 1.35 });
    L.creditAt = right ? [x1, y + 6] : [pad + (L.title ? L.title.w + 18 : 0), y + 8];
  }
  y += Math.max(headH, L.credit ? L.credit.h + 6 : 0);
  if (basic && d.desc) {
    L.desc = block(ctx, { text: d.desc, size: 21 * sc('desc'), font: t.fonts.name, color: t.desc, maxW: W * (sc('desc') > 1 ? 0.92 : 0.62), lh: 1.4 });
    L.descAt = [pad + 2, y + 6];
    y += L.desc.h + 6;
  }
  if (!basic) {
    if (y > 36) y += 16;
    L.legend = legendLayout(ctx, d, t, x0 - 12, y, W - (x0 - 12) * 2);
  } else {
    L.legend = legendLayout(ctx, d, t, pad, y + 12, W - pad * 2);
  }
  if (L.legend) y = L.legend.y + L.legend.h + (t.count ? 32 : 6);
  const topLines = Math.max(1, d.axis.top.text.split('\n').length), botLines = Math.max(1, d.axis.bottom.text.split('\n').length);
  const topS = S.axis * sc('axis.top.text'), botS = S.axis * sc('axis.bottom.text');
  let y0, y1;
  if (basic) {
    y0 = y + topLines * topS * 1.2 + 34;
    y1 = H - botLines * botS * 1.2 - 52;
  } else {
    y0 = y + topLines * topS * 0.6 + 14;
    if (d.desc) L.desc = block(ctx, { text: d.desc, size: 21 * sc('desc'), font: t.fonts.name, color: t.desc, align: 'right', maxW: (x1 - x0) / 2 - 70, lh: 1.35 });
    y1 = H - Math.max(botLines * botS * 0.6 + 46, L.desc ? L.desc.h + 40 : 0);
    if (L.desc) L.descAt = [x1, y1 + 14];
  }
  y0 = Math.min(y0, H - 420); y1 = Math.max(y1, y0 + 260);
  Object.assign(L, { x0, x1, y0, y1, pw: x1 - x0, ph: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 });
  return L;
}

const textMode = i => i.kind === 'text' && !i.fill;

function itemBox(ctx, L, it) {
  const cx = clamp(L.cx + it.x * L.pw / 2, 12, L.W - 12), cy = clamp(L.cy - it.y * L.ph / 2, 12, L.H - 12);
  let w, h, b;
  if (textMode(it)) {
    b = block(ctx, { text: it.text || '글자', size: it.fs, font: L.t.fonts.name, color: it.color, shade: it.shade, align: 'center', maxW: L.W * 0.7, lh: 1.4 });
    w = b.w; h = b.h;
  } else {
    const ar = it.kind === 'image' ? it.ar : 1;
    w = it.size * Math.min(1, ar); h = it.size * Math.min(1, 1 / ar);
  }
  return { cx, cy, w, h, x: cx - w / 2, y: cy - h / 2, b };
}

const shapeText = (ctx, L, it, w, h, k = 1) => block(ctx, { text: it.text || '글자', size: it.fs * k, font: L.t.fonts.name, color: it.color, shade: it.shade, align: 'center', maxW: w * 0.84, maxH: h * 0.86, lh: 1.3 });

function drawShape(ctx, d, L, it, x, y, w, h, px, small) {
  const r = it.radius / 100 * Math.min(w, h), k = small || 1, bw = it.border * k;
  const framed = it.fill || it.border;
  ctx.save();
  rr(ctx, x, y, w, h, r);
  if (it.fill) { ctx.fillStyle = it.fill; ctx.fill(); }
  if (it.kind === 'image') {
    ctx.clip();
    const a = assets.images.get(it.img);
    if (a) drawCropped(ctx, a, it.crop, x, y, w, h, px);
    else { ctx.fillStyle = '#DDDDDD'; ctx.fillRect(x, y, w, h); }
  } else if (it.kind === 'emoji') {
    const s = framed ? w * 0.74 : w;
    drawEmoji(ctx, d, it.emoji, x + (w - s) / 2, y + (h - s) / 2, s, px);
  } else if (!it.mute) {
    const b = shapeText(ctx, L, it, w, h, k);
    paint(ctx, b, x + w / 2, y + h / 2 - b.h / 2);
  }
  ctx.restore();
  if (bw) {
    ctx.save();
    rr(ctx, x - bw / 2 + 0.4, y - bw / 2 + 0.4, w + bw - 0.8, h + bw - 0.8, r ? r + bw / 2 : 0);
    ctx.lineJoin = 'miter'; ctx.lineWidth = bw; ctx.strokeStyle = it.borderColor;
    ctx.stroke();
    ctx.restore();
  }
}

function drawBoard(ctx, d, o = {}) {
  const px = o.px || 1, edit = !!o.edit, L = layoutBoard(ctx, d), t = L.t, S = t.sizes, regions = [], ui = o.ui || 1;
  const sc = p => scaleOf(t, p);
  const { W, H, x0, x1, y0, y1, pw, ph, cx, cy, basic } = L;
  const hide = p => edit && o.editing === p;
  const reg = (path, r, b) => {
    const mw = 60, mh = 26, w = Math.max(mw, r.w), h = Math.max(mh, r.h);
    regions.push({ path, x: r.x - (w - r.w) / 2, y: r.y - (h - r.h) / 2, w, h, size: b.size, font: b.font, heavy: b.heavy, color: b.color, align: b.align || 'left', lh: b.lh || 1.25, maxW: b.maxW, shade: b.shade, raw: r });
  };
  const put = (path, b, x, y) => {
    if (hide(path)) { b = { ...b, alpha: 0.001 }; }
    reg(path, paint(ctx, b, x, y), b);
  };

  ctx.fillStyle = t.bg; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = t.plotBg; ctx.fillRect(x0, y0, pw, ph);
  d.quads.forEach((q, i) => {
    if (!q.fill) return;
    ctx.fillStyle = q.fill;
    ctx.fillRect(i % 2 ? cx : x0, i > 1 ? cy : y0, pw / 2, ph / 2);
  });

  if (t.grid) {
    ctx.strokeStyle = t.gridColor; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 6; i++) {
      const gx = x0 + pw * i / 6, gy = y0 + ph * i / 6;
      ctx.moveTo(gx, y0 - 1); ctx.lineTo(gx, y1 + 1);
      ctx.moveTo(x0 - 1, gy); ctx.lineTo(x1 + 1, gy);
    }
    ctx.stroke();
  }

  if (d.title && L.title) put('title', L.title, ...L.titleAt);
  else if (L.title && edit) put('title', { ...L.title, alpha: 0.18 }, ...L.titleAt);
  if (L.credit) put('credit', L.credit, ...L.creditAt);
  if (L.desc) put('desc', L.desc, ...L.descAt);

  d.quads.forEach((q, i) => {
    const rightQ = i % 2, low = i > 1;
    if (!q.title && !q.sub && !edit) return;
    const mw = pw / 2 - (basic ? 50 : 40), mh = ph / 2 - 50;
    const ghost = !q.title && !q.sub;
    const align = basic ? 'center' : rightQ ? 'left' : 'right';
    const base = { font: t.fonts.board, color: t.quad, shade: t.grad.quad, align, maxW: mw, lh: basic ? 1.22 : 1.28, alpha: ghost ? 0.5 : 0 };
    const a = q.title || ghost ? block(ctx, { ...base, text: q.title || '사분면 문구', size: S.quad * sc(`quads.${i}.title`), heavy: true, maxH: mh * (q.sub ? 0.7 : 1) }) : null;
    const b = q.sub ? block(ctx, { ...base, text: q.sub, size: S.quad * 0.78 * sc(`quads.${i}.sub`), heavy: !basic, maxH: mh - (a ? a.h : 0) }) : null;
    const tx = basic ? (rightQ ? cx + pw / 4 : x0 + pw / 4) : rightQ ? cx + 22 : cx - 18;
    let ty = (low ? cy + ph / 4 : y0 + ph / 4) - ((a?.h || 0) + (b?.h || 0)) / 2;
    if (a) { put(`quads.${i}.title`, a, tx, ty); ty += a.h; }
    if (b) put(`quads.${i}.sub`, b, tx, ty);
  });

  const lw = t.lineW;
  ctx.strokeStyle = ctx.fillStyle = t.line;
  if (basic) {
    const hw = 9 + lw * 0.6, hl = 12 + lw * 1.4;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(x0 + hl - 1, cy); ctx.lineTo(x1 - hl + 1, cy);
    ctx.moveTo(cx, y0 + hl - 1); ctx.lineTo(cx, y1 - hl + 1);
    ctx.stroke();
    for (const [ax, ay, dx, dy] of [[x0, cy, 1, 0], [x1, cy, -1, 0], [cx, y0, 0, 1], [cx, y1, 0, -1]]) {
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(ax + dx * hl + dy * hw, ay + dy * hl + dx * hw);
      ctx.lineTo(ax + dx * hl - dy * hw, ay + dy * hl - dx * hw);
      ctx.fill();
    }
  } else {
    ctx.save();
    ctx.strokeStyle = '#C9C9C9'; ctx.lineWidth = 2; ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.moveTo(x0, cy); ctx.lineTo(x1, cy); ctx.moveTo(cx, y0); ctx.lineTo(cx, y1); ctx.stroke();
    ctx.restore();
    ctx.lineWidth = lw;
    ctx.strokeRect(x0, y0, pw, ph);
  }

  [-1, -2 / 3, -1 / 3, 1 / 3, 2 / 3, 1].forEach((v, i) => ['above', 'below'].forEach(k => {
    const text = d.ticks[k][i];
    if (!text) return;
    const b = block(ctx, { text, size: S.quad * 0.72 * (basic ? 1 : 0.62) * sc(`ticks.${k}.${i}`), font: t.fonts.board, heavy: true, color: t.tick, align: 'center', maxW: (pw / 6 - 8) * Math.max(1, sc(`ticks.${k}.${i}`)), shrink: true, lh: 1.2 });
    let tx = cx + v * pw / 2;
    if (!basic) tx = clamp(tx, x0 + b.w / 2 + 12, x1 - b.w / 2 - 12);
    put(`ticks.${k}.${i}`, b, tx, k === 'above' ? cy - 26 - b.h : cy + 26);
  }));

  if (d.center) {
    const b = block(ctx, { text: d.center, size: S.quad * 0.86 * sc('center'), font: t.fonts.board, heavy: true, color: t.tick, align: 'center', maxW: (pw / 3 - 20) * Math.max(1, sc('center')), shrink: true, stroke: t.plotBg, strokeW: 18 });
    put('center', b, cx, cy - b.h / 2);
  }

  for (const k of ['top', 'bottom', 'left', 'right']) {
    const a = d.axis[k], horiz = k === 'left' || k === 'right', ghost = !a.text && !a.icon;
    if (ghost && !edit) continue;
    const text = a.text || (ghost ? { top: '위', bottom: '아래', left: '왼쪽', right: '오른쪽' }[k] : '');
    const room = horiz ? (basic ? x0 - 24 : x0 * 1.7) : pw * 0.8;
    const axisS = S.axis * sc(`axis.${k}.text`), icon = a.icon ? axisS * 1.12 : 0, gap = icon && text ? 10 : 0;
    const style = { text: text || ' ', font: t.fonts.board, heavy: true, size: axisS, color: t.axis[k], shade: t.grad[k], align: 'center', shrink: true, lh: 1.2, alpha: ghost ? 0.25 : 0 };
    if (!basic) Object.assign(style, { stroke: t.bg, strokeW: 12 });
    let b = block(ctx, { ...style, maxW: 9999 });
    const stack = icon && text && b.w + gap + icon > room;
    b = block(ctx, { ...style, maxW: stack ? room : room - icon - gap });
    const tw = text ? b.w : 0, tot = stack ? Math.max(tw, icon) : tw + gap + icon;
    let mx, my;
    if (horiz) { mx = basic ? (k === 'left' ? x0 / 2 - 2 : W - x0 / 2 + 2) : k === 'left' ? x0 : x1; my = cy; }
    else { mx = cx; my = basic ? (k === 'top' ? y0 - 14 - b.h / 2 : y1 + 16 + b.h / 2) : k === 'top' ? y0 : y1; }
    if (stack) {
      const top = my - (icon + 4 + b.h) / 2;
      drawEmoji(ctx, d, a.icon, mx - icon / 2, top, icon, px);
      put(`axis.${k}.text`, b, mx, top + icon + 4);
    } else {
      const lead = k === 'left';
      if (icon) drawEmoji(ctx, d, a.icon, lead ? mx - tot / 2 : mx + tot / 2 - icon, my - icon / 2, icon, px);
      put(`axis.${k}.text`, b, mx + (icon ? (lead ? 1 : -1) * (icon + gap) / 2 : 0), my - b.h / 2);
    }
  }

  if (L.legend) {
    const g = L.legend;
    rr(ctx, g.x, g.y, g.w, g.h, 18);
    ctx.fillStyle = basic ? '#F6F6F6' : '#FBFBFB'; ctx.fill();
    g.labels.forEach(l => paint(ctx, l.b, l.x, l.y));
    for (const c of g.cells) {
      const s = 44, it = c.it, ar = it.kind === 'image' ? it.ar : 1, w = s * Math.min(1, ar), h = s * Math.min(1, 1 / ar);
      drawShape(ctx, d, L, it, c.x + (c.w - w) / 2, c.y + (s - h) / 2, w, h, px, s / it.size);
      if (it.tag) { ctx.fillStyle = it.tag; ctx.fillRect(c.x + c.w / 2 + 22, c.y - 6, 11, 11); }
      if (it.name) {
        const b = block(ctx, { text: it.name, size: 17, font: t.fonts.name, heavy: true, color: '#17181B', align: 'center', maxW: c.w - 6, shrink: true });
        paint(ctx, b, c.x + c.w / 2, c.y + s + 4);
      }
    }
    if (t.count) {
      const b = block(ctx, { text: `총 인원 : ${g.count}명`, size: 18, font: t.fonts.name, heavy: true, color: '#17181B', align: 'right', maxW: 400 });
      paint(ctx, b, g.x + g.w - 6, g.y + g.h + 3);
    }
  }

  const boxes = [];
  for (const it of d.items) {
    const b = itemBox(ctx, L, it);
    const off = hide('item.' + it.id);
    if (!off || !b.b) {
      if (b.b) paint(ctx, { ...b.b, alpha: it.text ? 0 : 0.35 }, b.cx, b.y);
      else drawShape(ctx, d, L, off ? { ...it, mute: true } : it, b.x, b.y, b.w, b.h, px);
    }
    let bottom = b.y + b.h + it.border;
    if (it.showName && it.name) {
      const n = block(ctx, { text: it.name, size: S.name, font: t.fonts.name, heavy: true, color: t.name, align: 'center', maxW: 240, stroke: t.plotBg, strokeW: S.name * 0.32, lh: 1.25 });
      const r = paint(ctx, n, clamp(b.cx, n.w / 2 + 4, W - n.w / 2 - 4), bottom + 5);
      b.name = r;
    }
    boxes.push({ id: it.id, it, ...b });
  }

  if (edit) {
    const sel = boxes.find(b => b.id === o.selected);
    if (o.hover && o.hover !== o.picked) {
      const r = regions.find(r => r.path === o.hover);
      if (r) {
        ctx.save();
        ctx.strokeStyle = '#3B82F6'; ctx.lineWidth = ui; ctx.setLineDash([4 * ui, 3 * ui]);
        ctx.strokeRect(r.x - 6 * ui, r.y - 3 * ui, r.w + 12 * ui, r.h + 6 * ui);
        ctx.restore();
      }
    }
    const mark = sel ? selBox(sel, ui) : textBox(regions.find(r => r.path === o.picked && r.path !== o.editing), ui);
    if (mark && !(sel && o.editing)) {
      const g = mark, hs = 9 * ui;
      ctx.save();
      ctx.strokeStyle = '#3B82F6'; ctx.lineWidth = 1.5 * ui; ctx.fillStyle = '#FFFFFF';
      ctx.strokeRect(g.x, g.y, g.w, g.h);
      for (const [hx, hy] of corners(g)) {
        ctx.beginPath(); ctx.rect(hx - hs / 2, hy - hs / 2, hs, hs); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    }
  }
  return { L, regions, boxes };
}

function textBox(r, ui) {
  if (!r) return null;
  const { x, y, w, h } = r.raw, p = 5 * ui;
  return { x: x - p, y: y - p, w: w + p * 2, h: h + p * 2 };
}
function selBox(b, ui) {
  const p = b.it.border + 4 * ui;
  return { x: b.x - p, y: b.y - p, w: b.w + p * 2, h: b.h + p * 2 };
}
const corners = g => [[g.x, g.y], [g.x + g.w, g.y], [g.x, g.y + g.h], [g.x + g.w, g.y + g.h]];
