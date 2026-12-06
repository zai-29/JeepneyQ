/* ===========================================================
   JeepneyQ - script.js
   Part 1: intro animation (slideshow -> blur -> greeting -> start)
   Part 2: doubly linked list (the data structure of the project)
   Part 3: slide navigation and screens
   NOTE: the ETA calculation is NOT included yet (next phase).
   =========================================================== */
(() => {
  'use strict';

  /* ---------------------------------------------------------
     PART 1 - INTRO
     --------------------------------------------------------- */
  // Jeepney photos from Wikimedia Commons (Special:FilePath redirects to the image file).
  // Replace or add file names any time. If a photo cannot load, it is skipped automatically.
  const COMMONS = 'https://commons.wikimedia.org/wiki/Special:FilePath/';
  const PHOTOS = [
    'Jeepney_Philippines.jpg',
    'Red_Jeepney.jpg',
    'Jeepneys.jpg',
    'Philippine_jeepney.jpg',
    'Modern_Jeepney.jpg'
  ].map(f => COMMONS + f + '?width=1600');

  // Phrases heard on jeepneys, shown over the slideshow
  const CAPTIONS = ['Hari ng Kalsada', 'Sakay na!', 'Para po!', 'Bayad po!', 'Tara, byahe!'];

  const SLIDE_MS = 2600;      // time each photo stays
  const PRELOAD_MAX_MS = 4500; // wait at most this long for photos

  const intro = document.getElementById('intro');
  const stage = document.getElementById('stage');
  const caption = document.getElementById('caption');
  const greetTitle = document.getElementById('greetTitle');
  const startBtn = document.getElementById('startBtn');
  const skipBtn = document.getElementById('skipBtn');
  const app = document.getElementById('app');

  const timers = [];
  const later = (fn, ms) => { const t = setTimeout(fn, ms); timers.push(t); return t; };
  const clearTimers = () => { while (timers.length) clearTimeout(timers.pop()); };

  // Build the big title letter by letter for the pop-in animation
  'JeepneyQ'.split('').forEach((c, i) => {
    const s = document.createElement('span');
    s.className = 'ch'; s.textContent = c; s.style.setProperty('--i', i);
    s.setAttribute('aria-hidden', 'true');
    greetTitle.appendChild(s);
  });

  // Load photos; keep the ones that arrive within PRELOAD_MAX_MS (in original order)
  async function loadPhotos() {
    const loaded = new Set();
    const tasks = PHOTOS.map(url => new Promise(resolve => {
      const img = new Image();
      img.onload = () => { loaded.add(url); resolve(); };
      img.onerror = () => resolve();
      img.src = url;
    }));
    await Promise.race([Promise.all(tasks), new Promise(res => setTimeout(res, PRELOAD_MAX_MS))]);
    return PHOTOS.filter(u => loaded.has(u));
  }

  function showGreeting() {
    clearTimers();
    intro.classList.add('is-blur');
    later(() => intro.classList.add('is-greet'), 1100);
  }

  async function runIntro() {
    const photos = await loadPhotos();
    const slides = [];
    if (photos.length) {
      photos.forEach(url => {
        const d = document.createElement('div');
        d.className = 'bgslide'; d.style.backgroundImage = `url("${url}")`;
        stage.appendChild(d); slides.push(d);
      });
    } else {
      // offline / blocked: colorful fallback slides so the animation still plays
      ['fb1', 'fb2', 'fb3'].forEach(c => {
        const d = document.createElement('div');
        d.className = 'bgslide ' + c; stage.appendChild(d); slides.push(d);
      });
    }

    let i = 0;
    const show = () => {
      slides.forEach((s, k) => s.classList.toggle('active', k === i));
      caption.classList.remove('show');
      later(() => { caption.textContent = CAPTIONS[i % CAPTIONS.length]; caption.classList.add('show'); }, 250);
      i++;
      if (i < slides.length) later(show, SLIDE_MS);
      else later(showGreeting, SLIDE_MS);   // after the last photo -> blur -> greeting
    };
    show();
  }

  function startApp() {
    clearTimers();
    intro.classList.add('leave');
    app.classList.add('ready');
    later(() => intro.remove(), 1000);
  }

  skipBtn.addEventListener('click', showGreeting);
  startBtn.addEventListener('click', startApp);
  runIntro();


  /* ---------------------------------------------------------
     PART 2 - DOUBLY LINKED LIST
     HEAD = next unit to leave, TAIL = last unit to arrive.
     --------------------------------------------------------- */
  class Node {
    constructor(placardNo, name, timeIn) {
      this.placardNo = placardNo;
      this.name = name;
      this.timeIn = timeIn;   // arrival time (ms)
      this.prev = null;
      this.next = null;
    }
  }

  class DispatchList {
    constructor() { this.head = null; this.tail = null; this.size = 0; }

    find(placardNo) {
      for (let n = this.head; n; n = n.next) if (n.placardNo === placardNo) return n;
      return null;
    }

    // AddUnit: insert at the tail
    add(placardNo, name, timeIn = Date.now()) {
      placardNo = String(placardNo || '').trim().toUpperCase();
      name = String(name || '').trim();
      if (!/^[A-Z0-9-]{1,6}$/.test(placardNo)) return { ok: false, msg: 'Invalid placard. Use 1 to 6 letters or numbers.' };
      if (!name || name.length > 30) return { ok: false, msg: 'Enter a driver name (up to 30 characters).' };
      if (this.find(placardNo)) return { ok: false, msg: `Duplicate: placard ${placardNo} is already in line.` };

      const node = new Node(placardNo, name, timeIn);
      if (!this.head) { this.head = this.tail = node; }
      else { node.prev = this.tail; this.tail.next = node; this.tail = node; }
      this.size++;
      return { ok: true, node, msg: `Placard ${placardNo} added to the rear of the line.` };
    }

    // DispatchNext: remove the head
    dispatch() {
      if (!this.head) return { ok: false, msg: 'No units in line.' };
      const unit = this.head;
      this.head = unit.next;
      if (this.head) this.head.prev = null; else this.tail = null;
      unit.next = unit.prev = null;
      this.size--;
      return { ok: true, node: unit };
    }

    // RemoveUnit: unlink a node from anywhere
    remove(placardNo) {
      placardNo = String(placardNo || '').trim().toUpperCase();
      if (!this.head) return { ok: false, msg: 'No units in line.' };
      const n = this.find(placardNo);
      if (!n) return { ok: false, msg: `Not found: placard ${placardNo || '(blank)'} is not in line.` };
      if (n.prev) n.prev.next = n.next; else this.head = n.next;
      if (n.next) n.next.prev = n.prev; else this.tail = n.prev;
      n.prev = n.next = null;
      this.size--;
      return { ok: true, node: n, msg: `Placard ${n.placardNo} removed from the line.` };
    }

    // SkipUnit: move a unit back by one position (swap with the node behind it)
    skip(placardNo) {
      placardNo = String(placardNo || '').trim().toUpperCase();
      if (!this.head) return { ok: false, msg: 'No units in line.' };
      const b = this.find(placardNo);
      if (!b) return { ok: false, msg: `Not found: placard ${placardNo || '(blank)'} is not in line.` };
      const c = b.next;
      if (!c) return { ok: false, msg: `Placard ${b.placardNo} is already last in line.` };
      const a = b.prev, d = c.next;
      if (a) a.next = c; else this.head = c;
      c.prev = a;
      c.next = b; b.prev = c;
      b.next = d;
      if (d) d.prev = b; else this.tail = b;
      return { ok: true, node: b, msg: `Placard ${b.placardNo} moved back one place.` };
    }

    toArray() { const out = []; for (let n = this.head; n; n = n.next) out.push(n); return out; }
    clear() { this.head = this.tail = null; this.size = 0; }
  }

  const list = new DispatchList();
  let departureLog = [];   // { placardNo, name, timeIn, timeOut }  (kept for the ETA in the next phase)

  /* ---- save / load (browser only, this device) ---- */
  const KEY = 'jeepneyq-v1';
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({
        line: list.toArray().map(n => ({ p: n.placardNo, n: n.name, t: n.timeIn })),
        log: departureLog
      }));
    } catch (e) { /* storage unavailable: app still works for this visit */ }
  }
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      (data.line || []).forEach(x => list.add(x.p, x.n, x.t));
      departureLog = Array.isArray(data.log) ? data.log : [];
    } catch (e) { list.clear(); departureLog = []; }
  }


  /* ---------------------------------------------------------
     PART 3 - SCREENS AND NAVIGATION
     --------------------------------------------------------- */
  const $ = id => document.getElementById(id);
  const fmt = ms => new Date(ms).toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit' });
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

  function say(id, text, ok) {
    const m = $(id); m.textContent = text; m.className = 'msg ' + (ok ? 'ok' : 'err');
  }

  let freshPlacard = null;

  function renderBoard() {
    const board = $('board');
    board.replaceChildren();
    const nodes = list.toArray();
    if (!nodes.length) {
      board.style.display = 'none';
      if (!$('emptyState')) {
        const e = el('div', 'empty-state', 'The line is empty. Add a unit on the next slide, or load sample data.');
        e.id = 'emptyState'; board.after(e);
      }
      return;
    }
    board.style.display = '';
    const es = $('emptyState'); if (es) es.remove();

    nodes.forEach((n, i) => {
      const node = el('div', 'node' + (n.placardNo === freshPlacard ? ' fresh' : ''));
      if (i === 0) node.appendChild(el('span', 'tag head', 'HEAD \u2022 NEXT'));
      else if (i === nodes.length - 1) node.appendChild(el('span', 'tag tail', 'TAIL'));
      const plate = el('div', 'plate');
      plate.append(el('div', 'pos', 'Position ' + (i + 1)), el('div', 'num', n.placardNo),
                   el('div', 'name', n.name), el('div', 'time', 'In: ' + fmt(n.timeIn)));
      node.appendChild(plate);
      board.appendChild(node);
      if (i < nodes.length - 1) board.appendChild(el('div', 'link', '\u21C4'));
    });
    freshPlacard = null;
  }

  function renderStats() {
    $('statSize').textContent = list.size;
    $('statHead').textContent = list.head ? list.head.placardNo : '\u2014';
    $('statTail').textContent = list.tail ? list.tail.placardNo : '\u2014';
  }

  function renderDispatch() {
    const h = list.head;
    $('nextNum').textContent = h ? h.placardNo : '\u2014';
    $('nextName').textContent = h ? h.name : 'No units in line';
    $('nextTime').textContent = h ? 'Waiting since ' + fmt(h.timeIn) : '';
  }

  function renderLog() {
    const body = $('logBody'); body.replaceChildren();
    departureLog.slice().reverse().forEach((r, i) => {
      const tr = el('tr');
      [departureLog.length - i, r.placardNo, r.name, fmt(r.timeIn), fmt(r.timeOut)].forEach(v => tr.appendChild(el('td', '', String(v))));
      body.appendChild(tr);
    });
    $('logEmpty').style.display = departureLog.length ? 'none' : '';
    $('logTable').style.display = departureLog.length ? '' : 'none';
  }

  function renderAll() { renderBoard(); renderStats(); renderDispatch(); renderLog(); save(); }

  /* ---- actions ---- */
  $('addForm').addEventListener('submit', e => {
    e.preventDefault();
    const r = list.add($('placard').value, $('driver').value);
    say('addMsg', r.msg, r.ok);
    if (r.ok) { freshPlacard = r.node.placardNo; $('placard').value = ''; $('driver').value = ''; $('placard').focus(); }
    renderAll();
  });

  $('dispatchBtn').addEventListener('click', () => {
    const r = list.dispatch();
    if (!r.ok) return say('dispatchMsg', r.msg, false);
    const u = r.node;
    departureLog.push({ placardNo: u.placardNo, name: u.name, timeIn: u.timeIn, timeOut: Date.now() });
    say('dispatchMsg', `Placard ${u.placardNo} (${u.name}) has left the terminal.`, true);
    renderAll();
  });

  $('removeForm').addEventListener('submit', e => {
    e.preventDefault();
    const r = list.remove($('rmPlacard').value);
    say('removeMsg', r.msg, r.ok);
    if (r.ok) $('rmPlacard').value = '';
    renderAll();
  });
  $('skipBtnUnit').addEventListener('click', () => {
    const r = list.skip($('rmPlacard').value);
    say('removeMsg', r.msg, r.ok);
    renderAll();
  });

  $('sampleBtn').addEventListener('click', () => {
    if (list.size) return;   // only fill an empty line
    const base = Date.now() - 20 * 60000;
    [['07', 'Driver A'], ['12', 'Driver B'], ['03', 'Driver C']].forEach(([p, n], i) => list.add(p, n, base + i * 7 * 60000));
    renderAll();
  });

  let resetArmed = false, resetTimer;
  $('resetBtn').addEventListener('click', e => {
    const b = e.currentTarget;
    if (!resetArmed) {
      resetArmed = true; b.textContent = 'Tap again to confirm'; b.classList.add('confirm');
      resetTimer = setTimeout(() => { resetArmed = false; b.textContent = 'Reset line'; b.classList.remove('confirm'); }, 3000);
      return;
    }
    clearTimeout(resetTimer); resetArmed = false; b.textContent = 'Reset line'; b.classList.remove('confirm');
    list.clear(); departureLog = []; renderAll();
  });


  /* ---- slide navigation ---- */
  const track = $('track');
  const slides = Array.from(track.querySelectorAll('.slide'));
  const dotsBox = $('dots');
  let current = 0;

  slides.forEach((s, i) => {
    const d = el('button', 'dot'); d.type = 'button';
    d.setAttribute('aria-label', 'Go to ' + s.dataset.title); d.title = s.dataset.title;
    d.addEventListener('click', () => go(i));
    dotsBox.appendChild(d);
  });

  function go(i, push = true) {
    current = Math.max(0, Math.min(slides.length - 1, i));
    track.style.transform = `translate3d(${-current * 100}vw,0,0)`;
    slides.forEach((s, k) => {
      s.classList.toggle('active', k === current);
      if (k === current) s.removeAttribute('inert'); else s.setAttribute('inert', '');
    });
    Array.from(dotsBox.children).forEach((d, k) => d.classList.toggle('active', k === current));
    $('prevBtn').disabled = current === 0;
    $('nextBtn').disabled = current === slides.length - 1;
    $('slideLabel').textContent = `${current + 1} / ${slides.length} \u2022 ${slides[current].dataset.title}`;
    if (push) { try { history.replaceState(null, '', '#' + slides[current].dataset.id); } catch (e) {} }
  }
  $('prevBtn').addEventListener('click', () => go(current - 1));
  $('nextBtn').addEventListener('click', () => go(current + 1));

  document.addEventListener('keydown', e => {
    if (document.getElementById('intro')) return;   // ignore arrows while the intro is showing
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea') return;
    if (e.key === 'ArrowRight') go(current + 1);
    if (e.key === 'ArrowLeft') go(current - 1);
  });

  // swipe left / right on touch screens (ignored on the scrolling board and tables)
  let sx = 0, sy = 0, swipeOK = false;
  track.addEventListener('touchstart', e => {
    const t = e.touches[0]; sx = t.clientX; sy = t.clientY;
    swipeOK = !e.target.closest('.board, .table-wrap, input');
  }, { passive: true });
  track.addEventListener('touchend', e => {
    if (!swipeOK) return;
    const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) go(current + (dx < 0 ? 1 : -1));
  }, { passive: true });

  // start
  load();
  renderAll();
  const startId = (location.hash || '').replace('#', '');
  go(Math.max(0, slides.findIndex(s => s.dataset.id === startId)), false);
})();
