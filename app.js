{
const { useState, useEffect, useRef, useCallback } = React;
const html = htm.bind(React.createElement);

/* ── storage (one viewer's conveniences only) ───────────────── */
const store = {
  get(k, d) { try { const v = localStorage.getItem('aleenkoo.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('aleenkoo.' + k, JSON.stringify(v)); } catch (e) {} },
};
const reduceMotion = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ── time: start = 00:00 Muscat (UTC+4, no DST) on the chosen day ── */
const OFFSET = 4 * 3600e3, DAY = 864e5;
const wall = ms => new Date(ms + OFFSET);
const muscatMidnight = (y, m, d) => Date.UTC(y, m, d) - OFFSET;
const parseISO = s => { const [y, m, d] = s.split('-').map(Number); return { y, m: m - 1, d }; };
const startMs = iso => { const p = parseISO(iso); return muscatMidnight(p.y, p.m, p.d); };

function elapsed(fromMs, nowMs) {
  if (nowMs < fromMs) return { y: 0, mo: 0, d: 0, h: 0, mi: 0, se: 0 };
  const s = wall(fromMs), n = wall(nowMs);
  let y = n.getUTCFullYear() - s.getUTCFullYear(), mo = n.getUTCMonth() - s.getUTCMonth(), d = n.getUTCDate() - s.getUTCDate();
  let h = n.getUTCHours() - s.getUTCHours(), mi = n.getUTCMinutes() - s.getUTCMinutes(), se = n.getUTCSeconds() - s.getUTCSeconds();
  if (se < 0) { se += 60; mi--; } if (mi < 0) { mi += 60; h--; } if (h < 0) { h += 24; d--; }
  if (d < 0) { d += new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), 0)).getUTCDate(); mo--; }
  if (mo < 0) { mo += 12; y--; }
  return { y, mo, d, h, mi, se };
}
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const prettyStart = iso => { const p = parseISO(iso); return MONTHS[p.m] + ' ' + p.d + ', ' + p.y; };
const dotted = iso => { const p = parseISO(iso); return String(p.d).padStart(2, '0') + '.' + String(p.m + 1).padStart(2, '0') + '.' + p.y; };
const pad = v => String(v).padStart(2, '0');
const plural = (n, a, b) => n + ' ' + (n === 1 ? a : b);

/* anniversary / monthsary of the chosen day (#anniversary, #monthsary preview) */
function occasion(iso, nowMs) {
  const st = parseISO(iso), n = wall(nowMs), t = elapsed(startMs(iso), nowMs), h = location.hash;
  if (h === '#anniversary') return { big: true, text: plural(Math.max(1, t.y), 'year', 'years') + ' today' };
  if (h === '#monthsary') return { big: false, text: plural(t.y * 12 + t.mo, 'month', 'months') + ' today' };
  if (nowMs < startMs(iso) || n.getUTCDate() !== st.d) return null;
  if (n.getUTCMonth() === st.m && t.y > 0) return { big: true, text: plural(t.y, 'year', 'years') + ' today' };
  if (t.y * 12 + t.mo > 0) return { big: false, text: plural(t.y * 12 + t.mo, 'month', 'months') + ' today' };
  return null;
}
function nextMonthsary(iso, nowMs) {
  const st = parseISO(iso), n = wall(nowMs), Y = n.getUTCFullYear(), M = n.getUTCMonth(), D = n.getUTCDate();
  const today = muscatMidnight(Y, M, D);
  let at = muscatMidnight(Y, M, st.d); if (at < today) at = muscatMidnight(Y, M + 1, st.d);
  const w = wall(at), months = (w.getUTCFullYear() - st.y) * 12 + (w.getUTCMonth() - st.m);
  return { days: Math.round((at - today) / DAY), months };
}

function useNow() {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    let t; const tick = () => { setNow(Date.now()); t = setTimeout(tick, 1000 - (Date.now() % 1000) + 5); };
    tick();
    const wake = () => { if (!document.hidden) { clearTimeout(t); tick(); } };
    const hc = () => setNow(Date.now());
    document.addEventListener('visibilitychange', wake); window.addEventListener('hashchange', hc);
    return () => { clearTimeout(t); document.removeEventListener('visibilitychange', wake); window.removeEventListener('hashchange', hc); };
  }, []);
  return now;
}

/* ── looks ─────────────────────────────────────────────── */
const LOOKS = [
  { id: 'blue', name: 'blue shirt', vibe: 'soft office crush',
    pieces: ['light blue fitted shirt, sleeves rolled up', 'black pleated wide-leg trousers', 'black leather belt, silver buckle', 'chunky black leather shoes', 'silver pendant necklace + chain bracelet'] },
  { id: 'camel', name: 'camel coat', vibe: 'winter gallery date',
    pieces: ['long camel wool coat, peak lapels', 'black ribbed turtleneck', 'black straight trousers', 'black leather belt', 'polished black derbies', 'silver watch'] },
  { id: 'mocha', name: 'mocha coat', vibe: 'cosy café afternoon',
    pieces: ['long mocha double-breasted coat', 'cream turtleneck', 'dark brown pleated wide trousers', 'brown leather shoulder bag', 'brown leather shoes', 'tiny stud earring'] },
  { id: 'noir', name: 'all black', vibe: 'quiet and dangerous',
    pieces: ['oversized black blazer', 'black turtleneck', 'black pleated wide trousers', 'black leather loafers', 'silver watch', 'tiny stud earring'] },
  { id: 'henley', name: 'grey henley', vibe: 'easy sunday',
    pieces: ['charcoal fitted henley, long sleeves', 'black pleated wide trousers', 'black leather belt', 'black leather loafers'] },
  { id: 'cocoa', name: 'cocoa knit', vibe: 'autumn walk',
    pieces: ['brown ribbed henley', 'cream cable knit over the shoulders', 'dark brown corduroy trousers', 'brown leather belt', 'burgundy loafers', 'silver watch'] },
  { id: 'polo', name: 'black polo', vibe: 'old money evening',
    pieces: ['black ribbed knit polo', 'charcoal pinstripe pleated trousers', 'brown leather shoulder bag', 'black leather belt', 'burgundy loafers', 'silver necklace + watch'] },
];
const LOOK = Object.fromEntries(LOOKS.map(l => [l.id, l]));

const Doll = ({ look, cls = '' }) => html`
  <div class=${'doll ' + cls} role="img" aria-label=${'him in the ' + (LOOK[look] || LOOKS[0]).name + ' look'}>
    <img key=${look} src=${'looks/' + (LOOK[look] ? look : LOOKS[0].id) + '.webp'} alt="" draggable="false" />
  </div>`;

function Details({ look }) {
  const L = LOOK[look] || LOOKS[0];
  const full = [L.vibe, ...L.pieces];
  const total = full.reduce((n, t) => n + t.length, 0);
  const [n, setN] = useState(reduceMotion() ? total : 0);
  useEffect(() => {
    if (reduceMotion()) { setN(total); return; }
    setN(0);
    const id = setInterval(() => setN(k => { if (k >= total) { clearInterval(id); return k; } return k + 2; }), 22);
    return () => clearInterval(id);
  }, [look]);
  let left = n;
  const cut = t => { const v = t.slice(0, Math.max(0, left)); left -= t.length; return v; };
  const vibe = cut(full[0]);
  return html`
    <aside class="details" aria-live="polite" aria-label=${L.name + ' details'}>
      <p class="d-name">${L.name}</p>
      <p class="d-vibe">${vibe}${n < full[0].length ? html`<i class="caret"></i>` : null}</p>
      <ul>${L.pieces.map((p, i) => { const t = cut(p); return t ? html`<li key=${i}>${t}${t.length < p.length ? html`<i class="caret"></i>` : null}</li>` : null; })}</ul>
    </aside>`;
}

function Picker({ look, setLook, onSelect, onCancel, first }) {
  const i = Math.max(0, LOOKS.findIndex(l => l.id === look));
  const step = k => setLook(LOOKS[(i + k + LOOKS.length) % LOOKS.length].id);
  return html`
    <div class="picker">
      <div class="thumbs" role="listbox" aria-label="his looks">
        ${LOOKS.map(l => html`<button key=${l.id} role="option" aria-selected=${look === l.id} class=${'thumb' + (look === l.id ? ' on' : '')}
          onClick=${() => setLook(l.id)}><img src=${'looks/' + l.id + '-t.webp'} alt=${l.name} draggable="false" /></button>`)}
      </div>
      <div class="stage">
        <button class="arrow l" aria-label="previous look" onClick=${() => step(-1)}>‹</button>
        <${Doll} look=${look} />
        <button class="arrow r" aria-label="next look" onClick=${() => step(1)}>›</button>
        <span class="look-name">${LOOK[look] ? LOOK[look].name : ''} · ${i + 1}/${LOOKS.length}</span>
      </div>
      <${Details} look=${look} />
      <div class="actions">
        <button class="btn" onClick=${() => step(-1)}>‹ Back</button>
        <button class="btn pink" onClick=${onSelect}>Select ♡</button>
        ${first ? null : html`<button class="btn" onClick=${onCancel}>Cancel</button>`}
      </div>
    </div>`;
}

/* ── drawings ─────────────────────────────────────────────── */
const HEART = 'M12 20.6c-.3 0-.6-.1-.8-.3C6.4 16.4 3 13.4 3 9.6 3 7 5 5 7.5 5c1.7 0 3.4.9 4.5 2.4C13.1 5.9 14.8 5 16.5 5 19 5 21 7 21 9.6c0 3.8-3.4 6.8-8.2 10.7-.2.2-.5.3-.8.3z';
const Heart = ({ cls = '' }) => html`<svg class=${cls} viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d=${HEART}/></svg>`;
const GLYPH = {
  counter: html`<g fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"><circle cx="32" cy="31" r="9"/><path d="M32 26v5l3 2"/></g>`,
  date: html`<g><rect x="22" y="22" width="20" height="18" rx="3" fill="#fff"/><rect x="22" y="22" width="20" height="5" rx="2" fill="#E58FB0"/><text x="32" y="38" text-anchor="middle" font-size="9" font-family="Poppins,sans-serif" font-weight="600" fill="#E58FB0">3</text></g>`,
  chat: html`<g fill="#fff"><path d="M22 25c0-2 2-4 4-4h12c2 0 4 2 4 4v8c0 2-2 4-4 4h-9l-5 4v-4c-1 0-2-2-2-4z"/></g><g fill="#E58FB0"><circle cx="27" cy="29" r="1.5"/><circle cx="32" cy="29" r="1.5"/><circle cx="37" cy="29" r="1.5"/></g>`,
  notes: html`<g><rect x="24" y="20" width="16" height="21" rx="2" fill="#fff"/><path d="M27 26h10M27 30h10M27 34h7" stroke="#F4B6CF" stroke-width="1.6" stroke-linecap="round"/></g>`,
  music: html`<g fill="#fff"><path d="M28 23l12-3v13a3.5 3 0 1 1-2-2.7V24.5l-8 2V35a3.5 3 0 1 1-2-2.7z"/></g>`,
  closet: html`<g fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M32 22a3 3 0 1 1 3 3c-1.5 0-3 1-3 2.5"/><path d="M32 27.5 21 35h22z"/></g>`,
};
function HeartIcon({ glyph }) {
  return html`<svg class="hicon" viewBox="0 0 64 60" aria-hidden="true">
    <defs><linearGradient id=${'hg' + glyph} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FAD3E2"/><stop offset=".55" stop-color="#F4B6CF"/><stop offset="1" stop-color="#E58FB0"/></linearGradient></defs>
    <path d="M32 55C14 42 4 33 4 20 4 11 11 5 19 5c5 0 10 3 13 7 3-4 8-7 13-7 8 0 15 6 15 15 0 13-10 22-28 35z" fill=${'url(#hg' + glyph + ')'} stroke="#D98AA8" stroke-width="1.5"/>
    <path d="M12 16c2-5 8-7 13-4" stroke="#fff" stroke-opacity=".75" stroke-width="3" fill="none" stroke-linecap="round"/>
    ${GLYPH[glyph]}
  </svg>`;
}
function FolderIcon({ glyph }) {
  return html`<svg class="hicon" viewBox="0 0 64 60" aria-hidden="true">
    <path d="M6 14c0-3 2-5 5-5h14l5 5h23c3 0 5 2 5 5v28c0 3-2 5-5 5H11c-3 0-5-2-5-5z" fill="#F4B6CF" stroke="#D98AA8" stroke-width="1.5"/>
    <path d="M6 22h52v25c0 3-2 5-5 5H11c-3 0-5-2-5-5z" fill="#FAD3E2" stroke="#D98AA8" stroke-width="1.5"/>
    <g transform="translate(0 6)">${GLYPH[glyph]}</g>
  </svg>`;
}

/* ── windows ─────────────────────────────────────────────── */
function Win({ id, title, z, pos: rawPos, onFocus, onClose, onMove, children, cls = '' }) {
  const ww = Math.min(APPS[id].w, innerWidth - 16);
  const pos = { x: Math.max(Math.min(rawPos.x, innerWidth - ww - 6), -ww + 90), y: rawPos.y };
  const [max, setMax] = useState(false);
  const drag = useRef(null);
  const down = e => {
    if (e.target.closest('.dots')) return;
    onFocus(id);
    drag.current = { x: e.clientX - pos.x, y: e.clientY - pos.y };
    e.currentTarget.setPointerCapture && e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = e => {
    if (!drag.current) return;
    const x = Math.min(Math.max(e.clientX - drag.current.x, -120), innerWidth - 80);
    const y = Math.min(Math.max(e.clientY - drag.current.y, 30), innerHeight - 60);
    onMove(id, { x, y });
  };
  const up = () => { drag.current = null; };
  return html`
    <section class=${'win ' + cls + (max ? ' max' : '')} style=${{ left: pos.x + 'px', top: pos.y + 'px', zIndex: 20 + z }}
      onPointerDown=${() => onFocus(id)} aria-label=${title} data-win=${id}>
      <header class="bar" onPointerDown=${down} onPointerMove=${move} onPointerUp=${up} onPointerCancel=${up}>
        <span class="dots">
          <button class="dot red" aria-label=${'close ' + title} onClick=${() => onClose(id)}></button>
          <button class="dot yel" aria-label=${'hide ' + title} onClick=${() => onClose(id)}></button>
          <button class="dot grn" aria-label=${max ? 'make smaller' : 'make bigger'} onClick=${() => setMax(m => !m)}></button>
        </span>
        <span class="ttl">${title}</span>
      </header>
      <div class="wbody">${children}</div>
    </section>`;
}

function CounterApp({ now, start, look }) {
  const t = elapsed(startMs(start), now);
  const occ = occasion(start, now);
  const nm = nextMonthsary(start, now);
  const units = [['years', t.y], ['months', t.mo], ['days', t.d], ['hours', pad(t.h)], ['mins', pad(t.mi)], ['secs', pad(t.se)]];
  return html`
    <div class="counter">
      ${occ && html`<p class="pill" role="status">${occ.text} <${Heart} /></p>`}
      <div class="ct-grid">
        <div class="mini-doll"><${Doll} look=${look} /></div>
        <div>
          <p class="cap">a little love, counted in seconds.</p>
          <div class="units">${units.map(([l, v]) => html`<div key=${l} class=${'u' + (l === 'secs' ? ' sec' : '')}><b>${v}</b><small>${l}</small></div>`)}</div>
          <p class="still">still counting, still loving. <${Heart} cls="beat" /></p>
          <p class="since">since ${dotted(start)} ♡</p>
          <p class="next">${nm.days === 0 ? plural(nm.months, 'month', 'months') + ' today ♡' : plural(nm.months, 'month', 'months') + ' in ' + plural(nm.days, 'day', 'days')}</p>
        </div>
      </div>
    </div>`;
}

function DateApp({ start, setStart, onDone }) {
  const s = parseISO(start);
  const [view, setView] = useState({ y: s.y, m: s.m });
  const [pick, setPick] = useState(start);
  const first = new Date(Date.UTC(view.y, view.m, 1)).getUTCDay();
  const days = new Date(Date.UTC(view.y, view.m + 1, 0)).getUTCDate();
  const cells = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  const iso = d => view.y + '-' + pad(view.m + 1) + '-' + pad(d);
  const shift = k => setView(v => { const m = v.m + k; return { y: v.y + Math.floor(m / 12), m: ((m % 12) + 12) % 12 }; });
  const today = wall(Date.now());
  const future = d => muscatMidnight(view.y, view.m, d) > muscatMidnight(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  return html`
    <div class="cal">
      <p class="cal-q">when did it all start?</p>
      <div class="cal-head">
        <button class="nav" aria-label="previous year" onClick=${() => shift(-12)}>«</button>
        <button class="nav" aria-label="previous month" onClick=${() => shift(-1)}>‹</button>
        <span>${MONTHS[view.m]} ${view.y}</span>
        <button class="nav" aria-label="next month" onClick=${() => shift(1)}>›</button>
        <button class="nav" aria-label="next year" onClick=${() => shift(12)}>»</button>
      </div>
      <div class="cal-grid">
        ${['s', 'm', 't', 'w', 't', 'f', 's'].map((d, i) => html`<span key=${'h' + i} class="dow">${d}</span>`)}
        ${cells.map((d, i) => d == null ? html`<span key=${'e' + i}></span>` : html`
          <button key=${d} data-day=${d} disabled=${future(d)} class=${'day' + (pick === iso(d) ? ' on' : '')} onClick=${() => setPick(iso(d))}>${d}</button>`)}
      </div>
      <p class="cal-pick">${prettyStart(pick)}</p>
      <div class="actions">
        <button class="btn" onClick=${() => { setPick('2021-05-03'); setView({ y: 2021, m: 4 }); }}>May 3, 2021</button>
        <button class="btn pink" data-ok onClick=${() => { setStart(pick); onDone(); }}>Start counting ♡</button>
      </div>
    </div>`;
}

const LONG = t => plural(t.y, 'year', 'years') + ', ' + plural(t.mo, 'month', 'months') + ', ' + plural(t.d, 'day', 'days');
const chatMsgs = start => [
  { who: 'them', text: () => 'it all started on ' + prettyStart(start) + ' ♡' },
  { who: 'me', lang: 'fr', text: () => 'Ce ne sont pas des jours ni des secondes ordinaires que je vis avec mon bien-aimé… ce sont des jours qui auraient pu être lourds, et il les a sauvés.' },
  { who: 'them', text: () => 'so how long has it been?' },
  { who: 'me', text: () => LONG(elapsed(startMs(start), Date.now())) + '… and still counting ♡' },
  { who: 'them', text: () => 'do you still love him the same?' },
  { who: 'me', text: () => 'no… a little more every second ♡' },
];
function ChatApp({ start }) {
  const MSGS = chatMsgs(start);
  const [shown, setShown] = useState([]);
  const [typing, setTyping] = useState(null);
  const [run, setRun] = useState(1);
  const end = useRef(null);
  useEffect(() => {
    if (reduceMotion()) { setShown(MSGS.map(m => ({ ...m, text: m.text() }))); return; }
    setShown([]); setTyping(null);
    const ts = []; let at = 500;
    MSGS.forEach(m => {
      ts.push(setTimeout(() => setTyping(m.who), at));
      at += Math.min(2000, 650 + m.text().length * 11);
      ts.push(setTimeout(() => { setTyping(null); setShown(l => [...l, { ...m, text: m.text() }]); }, at));
      at += 600;
    });
    return () => ts.forEach(clearTimeout);
  }, [run, start]);
  useEffect(() => { end.current && end.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [shown.length, typing]);
  const done = shown.length === MSGS.length;
  return html`
    <div class="chat">
      <div class="thread" aria-live="polite">
        <span class="stamp">${dotted(start)}</span>
        ${shown.map((m, i) => html`<div key=${run + '-' + i} class=${'b ' + m.who} lang=${m.lang || 'en'}>${m.text}</div>`)}
        ${typing && html`<div class=${'typing' + (typing === 'me' ? ' mine' : '')}><i></i><i></i><i></i></div>`}
        ${done && html`<span class="read">Read · still counting ♡</span>`}
        <span ref=${end}></span>
      </div>
      <div class="ph-bar">
        <span class="field">still counting, still loving…</span>
        <button class="btn small" disabled=${!done} onClick=${() => setRun(r => r + 1)}>replay</button>
      </div>
    </div>`;
}

const NotesApp = ({ start }) => html`
  <div class="notes">
    <p>welcome to</p><p>my little world ♡</p><p>pick his outfit,</p><p>then watch the</p><p>seconds add up</p><p>since ${dotted(start)}.</p><p class="h">♡</p>
  </div>`;

function MusicApp({ audio, playing }) {
  const [t, setT] = useState({ cur: 0, dur: 0 });
  const [vol, setVol] = useState(audio.volume);
  useEffect(() => {
    const u = () => setT({ cur: audio.currentTime || 0, dur: audio.duration || 0 });
    ['timeupdate', 'loadedmetadata', 'seeked'].forEach(e => audio.addEventListener(e, u)); u();
    return () => ['timeupdate', 'loadedmetadata', 'seeked'].forEach(e => audio.removeEventListener(e, u));
  }, [audio]);
  const fmt = s => Math.floor(s / 60) + ':' + pad(Math.floor(s % 60));
  const toggle = () => { if (audio.paused) audio.play().catch(() => {}); else audio.pause(); };
  return html`
    <div class="music">
      <div class="track">
        <div class=${'cd' + (playing ? ' spin' : '')} aria-hidden="true"><span></span></div>
        <div class="meta"><b>Closer to You</b><small>Jungkook ft. Major Lazer</small>
          <input class="seek" type="range" min="0" max=${t.dur || 1} step="0.1" value=${t.cur} aria-label="song position"
            onInput=${e => { audio.currentTime = +e.target.value; }} />
          <small class="time">${fmt(t.cur)} / ${fmt(t.dur)}</small>
        </div>
      </div>
      <div class="controls">
        <button class="round" aria-label="back to the start" onClick=${() => { audio.currentTime = 0; }}>⏮</button>
        <button class="round big" aria-label=${playing ? 'pause' : 'play'} onClick=${toggle}>${playing ? '❚❚' : '▶'}</button>
        <button class="round" aria-label="skip 10 seconds" onClick=${() => { audio.currentTime = Math.min((audio.duration || 0), audio.currentTime + 10); }}>⏭</button>
        <input class="vol" type="range" min="0" max="1" step="0.01" value=${vol} aria-label="volume"
          onInput=${e => { audio.volume = +e.target.value; setVol(+e.target.value); }} />
      </div>
    </div>`;
}

/* ── desktop ─────────────────────────────────────────────── */
const APPS = {
  date: { title: 'start date', w: 330 },
  counter: { title: 'our counter ♡', w: 420 },
  chat: { title: 'messages', w: 380 },
  notes: { title: '- notepad -', w: 200 },
  music: { title: '- Y2K player -', w: 300 },
  closet: { title: 'Pick his outfit!', w: 820 },
};
function defaultPos(id) {
  const vw = innerWidth, vh = innerHeight, mob = vw < 700;
  const w = Math.min(APPS[id].w, vw - 20);
  const centre = Math.round((vw - w) / 2);
  if (mob) {
    const map = { closet: [centre, 40], date: [centre, 70], counter: [centre, 46], notes: [vw - w - 10, vh * .42], music: [10, vh * .5], chat: [centre, vh * .2] };
    const [x, y] = map[id]; return { x: Math.max(6, x), y: Math.round(y) };
  }
  const map = { closet: [centre, 50], date: [centre, 90], counter: [vw * .5 - 470, 60], notes: [vw - 330, vh - 300], music: [140, vh - 330], chat: [vw * .5 - 10, 70] };
  const [x, y] = map[id]; return { x: Math.max(110, Math.min(Math.round(x), vw - w - 110)), y: Math.round(y) };
}

function Cursor({ pos, clicking }) {
  if (!pos) return null;
  return html`<div class=${'cursor' + (clicking ? ' click' : '')} style=${{ transform: 'translate(' + pos.x + 'px,' + pos.y + 'px)', transitionDuration: (pos.ms || 0) + 'ms' }} aria-hidden="true">
    <svg viewBox="0 0 28 32"><path d="M3 2l20 17-9 1.5 5 9.5-4 2-5-9.6L3 28z" fill="#F4B6CF" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg>
  </div>`;
}

function Clock() {
  const now = useNow();
  return html`<span>${new Intl.DateTimeFormat('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' }).format(now)}</span>`;
}

function App() {
  const now = useNow();
  const [look, setLook] = useState(() => { const v = store.get('look', 'blue'); return LOOK[v] ? v : 'blue'; });
  const [start, setStartRaw] = useState(() => store.get('start', '2021-05-03'));
  const setStart = s => { setStartRaw(s); store.set('start', s); };
  const [wins, setWins] = useState([{ id: 'closet', pos: defaultPos('closet') }]);
  const [booted, setBooted] = useState(false);
  const [cursor, setCursor] = useState(null);
  const [clicking, setClicking] = useState(false);
  const [playing, setPlaying] = useState(false);
  const audio = useRef(null);
  if (!audio.current) { audio.current = new Audio('song.mp4'); audio.current.preload = 'metadata'; audio.current.loop = true; audio.current.volume = .7; }
  useEffect(() => {
    const a = audio.current, on = () => setPlaying(true), off = () => setPlaying(false);
    a.addEventListener('play', on); a.addEventListener('pause', off);
    return () => { a.removeEventListener('play', on); a.removeEventListener('pause', off); };
  }, []);
  useEffect(() => { store.set('look', look); }, [look]);
  const [, setVw] = useState(0);
  useEffect(() => { const r = () => setVw(innerWidth); addEventListener('resize', r); return () => removeEventListener('resize', r); }, []);

  const open = useCallback(id => setWins(w => { const ex = w.find(x => x.id === id); return [...w.filter(x => x.id !== id), ex || { id, pos: defaultPos(id) }]; }), []);
  const close = useCallback(id => setWins(w => w.filter(x => x.id !== id)), []);
  const focus = useCallback(id => setWins(w => { const ex = w.find(x => x.id === id); return !ex || w[w.length - 1].id === id ? w : [...w.filter(x => x.id !== id), ex]; }), []);
  const moveWin = useCallback((id, pos) => setWins(w => w.map(x => x.id === id ? { ...x, pos } : x)), []);

  /* the mouse that opens things by itself */
  const cancelled = useRef(false);
  const tour = async () => {
    cancelled.current = false;
    const stop = e => { if (e.isTrusted) cancelled.current = true; };
    addEventListener('pointerdown', stop, { once: true, capture: true });
    if (reduceMotion()) { ['date'].forEach(open); return; }
    let at = { x: innerWidth * .5, y: innerHeight * .6 };
    setCursor({ ...at, ms: 0 }); await sleep(60);
    const go = async sel => {
      const el = document.querySelector(sel); if (!el || cancelled.current) return false;
      const r = el.getBoundingClientRect(), to = { x: r.left + r.width * .5, y: r.top + r.height * .55 };
      const ms = Math.min(1100, 350 + Math.hypot(to.x - at.x, to.y - at.y) * 1.1);
      setCursor({ ...to, ms }); at = to; await sleep(ms + 120);
      setClicking(true); await sleep(160); setClicking(false); await sleep(120);
      return !cancelled.current;
    };
    const steps = [
      async () => { if (await go('#ic-date')) { open('date'); await sleep(650); } },
      async () => { if (await go('[data-win=date] [data-day="' + parseISO(start).d + '"]')) await sleep(350); },
      async () => { if (await go('[data-win=date] [data-ok]')) { document.querySelector('[data-win=date] [data-ok]').click(); await sleep(500); } },
      async () => { if (await go('#ic-music')) { open('music'); await sleep(500); } },
      async () => { if (await go('#ic-notes')) { open('notes'); await sleep(500); } },
      async () => { if (await go('#ic-chat')) { open('chat'); await sleep(innerWidth < 700 ? 9000 : 1500); } },
      async () => { if (await go('#ic-counter')) { open('counter'); await sleep(300); } },
    ];
    for (const s of steps) { if (cancelled.current) break; await s(); }
    await sleep(500); setCursor(null);
  };

  const select = () => {
    close('closet');
    const a = audio.current; if (a.paused) a.play().catch(() => {});
    if (!booted) { setBooted(true); setTimeout(tour, 500); }
  };

  const icons = [
    { id: 'counter', label: 'Our Counter', kind: 'heart', side: 'l' },
    { id: 'date', label: 'Start Date', kind: 'heart', side: 'l' },
    { id: 'chat', label: 'Messages', kind: 'heart', side: 'l' },
    { id: 'notes', label: 'Notepad', kind: 'heart', side: 'l' },
    { id: 'closet', label: 'His Closet', kind: 'folder', side: 'r' },
    { id: 'music', label: 'Music', kind: 'folder', side: 'r' },
  ];
  const body = id => ({
    counter: html`<${CounterApp} now=${now} start=${start} look=${look} />`,
    date: html`<${DateApp} start=${start} setStart=${setStart} onDone=${() => { close('date'); open('counter'); }} />`,
    chat: html`<${ChatApp} start=${start} />`,
    notes: html`<${NotesApp} start=${start} />`,
    music: html`<${MusicApp} audio=${audio.current} playing=${playing} />`,
    closet: html`<${Picker} look=${look} setLook=${setLook} first=${!booted} onSelect=${select} onCancel=${() => close('closet')} />`,
  }[id]);

  return html`
    <div class="os">
      <nav class="menubar">
        <span class="mb-l"><${Heart} cls="logo" /><b>aleenkoo</b><span class="hide-s">File</span><span class="hide-s">View</span><span>Help</span></span>
        <span class="mb-r">${playing ? html`<span class="np">♪ Closer to You</span>` : null}<${Clock} /></span>
      </nav>
      <div class="icons left">
        ${icons.filter(i => i.side === 'l').map(i => html`<button key=${i.id} id=${'ic-' + i.id} class="icon" onClick=${() => open(i.id)}>
          <${HeartIcon} glyph=${i.id} /><span>${i.label}</span></button>`)}
      </div>
      <div class="icons right">
        ${icons.filter(i => i.side === 'r').map(i => html`<button key=${i.id} id=${'ic-' + i.id} class="icon" onClick=${() => open(i.id)}>
          <${FolderIcon} glyph=${i.id} /><span>${i.label}</span></button>`)}
      </div>
      ${wins.map((w, i) => html`<${Win} key=${w.id} id=${w.id} title=${APPS[w.id].title} z=${i} pos=${w.pos} cls=${'w-' + w.id}
        onFocus=${focus} onClose=${close} onMove=${moveWin}>${body(w.id)}<//>`)}
      <footer class="dock">
        ${['counter', 'chat', 'date', 'music', 'notes', 'closet'].map(id => html`<button key=${id} class="dk" aria-label=${'open ' + APPS[id].title} onClick=${() => open(id)}>
          <${id === 'closet' || id === 'music' ? FolderIcon : HeartIcon} glyph=${id} /></button>`)}
      </footer>
      <${Cursor} pos=${cursor} clicking=${clicking} />
    </div>`;
}

ReactDOM.createRoot(document.getElementById('root')).render(html`<${App} />`);
}
