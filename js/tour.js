'use strict';

const TOUR_KEY = 'quadrant-maker-guide';
const tourSeen = () => { try { return localStorage.getItem(TOUR_KEY) === '1'; } catch { return true; } };
const showMenu = on => { menu.hidden = !on; fileBtn.setAttribute('aria-expanded', String(on)); };

const TOUR = [
  { title: () => small.matches ? '아래 버튼으로 만들어요' : '탭 순서대로 채워 보세요',
    text: () => small.matches ? '이미지, 아이콘, 글자를 누르면 판에 들어가요. 디자인과 사분면 글은 설정에서 바꿔요.' : '스타일에서 디자인을 고르고, 사분면에서 글을 쓰고, 캐릭터에서 이미지와 아이콘을 넣어요.',
    at: () => [small.matches ? $('dock') : document.querySelector('.tablist')],
    before() { drawer(false); $('app').classList.remove('off'); syncPanelBtn(); tab = 'style'; panel(); $('pane').scrollTop = 0; } },
  { title: '끌어서 옮겨요', text: '캐릭터는 끌어서 옮기고, 누른 뒤 모서리 점을 끌면 크기가 바뀌어요. 두 번 누르면 이미지는 자르고 글자는 고칠 수 있어요.',
    at: () => [board], inside: true },
  { title: '작업 저장 · 불러오기', text: '작업 저장을 누르면 파일을 받아요. 작업 불러오기로 그 파일을 열면 이미지까지 그대로 이어서 고칠 수 있어요. 다른 사람에게 보내도 똑같이 열려요.',
    at: () => [fileBtn, menu], before() { showMenu(true); } },
  { title: '이미지로 저장', text: '완성한 판을 PNG나 JPG로 받아요. 받은 이미지는 다시 고칠 수 없으니, 나중에 더 고치려면 작업 저장도 해 두세요.',
    at: () => [$('exportBtn')] }
];

function tour(then) {
  let i = 0;
  const hole = h('div', { class: 'tour-hole' }), title = h('h2', { id: 'tourTitle' }), text = h('p', { id: 'tourText' }), count = h('span', { class: 'tour-count' });
  const prev = h('button', { type: 'button', class: 'btn small', onclick: () => go(i - 1) }, '이전');
  const next = h('button', { type: 'button', class: 'btn small primary', onclick: () => i < TOUR.length - 1 ? go(i + 1) : dlg.close() });
  const skip = h('button', { type: 'button', class: 'btn icon', 'aria-label': '사용법 닫기', title: '닫기', onclick: () => dlg.close() }, svg('close'));
  const card = h('div', { class: 'tour-card' }, h('div', { class: 'tour-head' }, title, skip), h('div', { 'aria-live': 'polite' }, text), h('div', { class: 'tour-foot' }, count, prev, next));
  const dlg = h('dialog', { class: 'tour', 'aria-labelledby': 'tourTitle', 'aria-describedby': 'tourText' }, hole, card);
  const place = () => {
    const step = TOUR[i], W = innerWidth, H = innerHeight, gap = 12, edge = 10;
    const rs = step.at().filter(Boolean).map(e => e.getBoundingClientRect());
    const pad = step.inside ? 0 : 6;
    const l = Math.max(4, Math.min(...rs.map(r => r.left)) - pad), t = Math.max(4, Math.min(...rs.map(r => r.top)) - pad);
    const r = Math.min(W - 4, Math.max(...rs.map(r => r.right)) + pad), b = Math.min(H - 4, Math.max(...rs.map(r => r.bottom)) + pad);
    Object.assign(hole.style, { left: l + 'px', top: t + 'px', width: r - l + 'px', height: b - t + 'px' });
    const cw = card.offsetWidth, ch = card.offsetHeight, midX = clamp((l + r) / 2 - cw / 2, edge, W - cw - edge), midY = clamp((t + b) / 2 - ch / 2, edge, H - ch - edge);
    let x = midX, y = H - ch - edge;
    if (b + gap + ch + edge <= H) y = b + gap;
    else if (t - gap - ch >= edge) y = t - gap - ch;
    else if (l - gap - cw >= edge) { x = l - gap - cw; y = midY; }
    else if (r + gap + cw + edge <= W) { x = r + gap; y = midY; }
    else if (step.inside) y = Math.min(y, Math.max(edge, b - ch - 16));
    card.style.transform = `translate(${Math.round(x)}px,${Math.round(Math.max(edge, y))}px)`;
  };
  const go = n => {
    i = n;
    showMenu(false);
    TOUR[i].before?.();
    const say = v => typeof v === 'function' ? v() : v;
    title.textContent = say(TOUR[i].title); text.textContent = say(TOUR[i].text);
    count.textContent = `${i + 1} / ${TOUR.length}`;
    prev.hidden = !i;
    next.textContent = i < TOUR.length - 1 ? '다음' : '시작하기';
    place();
    next.focus({ preventScroll: true });
  };
  const watch = () => requestAnimationFrame(() => { if (dlg.isConnected) place(); });
  dlg.addEventListener('close', () => {
    removeEventListener('resize', watch);
    showMenu(false);
    dlg.remove();
    try { localStorage.setItem(TOUR_KEY, '1'); } catch {}
    then?.();
  });
  addEventListener('resize', watch);
  select(null, { reveal: false });
  document.body.append(dlg);
  dlg.showModal();
  go(0);
}
