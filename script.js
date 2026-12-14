/* ===========================================================
   JeepneyQ - script.js
   Part 1: intro animation (slideshow -> blur -> greeting -> start)
   Part 2: Python engine (dispatch.py) loaded in the browser with Pyodide
   Part 3: screens, top bar (clock, period badge, next-jeep ETA), slides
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
  startBtn.addEventListener('click', () => { if (!startBtn.disabled) startApp(); });
  runIntro();


  /* ---------------------------------------------------------
     PART 2 - PYTHON ENGINE (dispatch.py, run with Pyodide)
     The doubly linked list, rush-hour check and ETA are written in Python.
     JavaScript only draws the screen and calls the Python functions.
     --------------------------------------------------------- */
  const PYODIDE_URL = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/';
  const engineStatus = document.getElementById('engineStatus');
  let py = null;      // the Python functions (api_*)

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const el = document.createElement('script');
      el.src = src; el.onload = resolve; el.onerror = () => reject(new Error('Could not load ' + src));
      document.head.appendChild(el);
    });
  }

  async function initEngine() {
    await loadScript(PYODIDE_URL + 'pyodide.js');
    const pyodide = await loadPyodide({ indexURL: PYODIDE_URL });
    const res = await fetch('dispatch.py', { cache: 'no-cache' });
    if (!res.ok) throw new Error('dispatch.py not found');
    pyodide.runPython(await res.text());
    const g = pyodide.globals;
    py = {};
    ['set_timezone', 'add', 'dispatch', 'remove', 'skip', 'eta', 'snapshot', 'clear', 'export', 'import']
      .forEach(n => { py[n] = g.get('api_' + n); });
    py.set_timezone(-new Date().getTimezoneOffset());   // follow the browser's local time
  }
  const call = (fn, ...args) => JSON.parse(py[fn](...args));

  /* ---------------------------------------------------------
     PART 3 - SCREENS, TOP BAR AND NAVIGATION
     --------------------------------------------------------- */
  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

  // ---- time (with an optional demo offset so rush hour can be tested at any hour) ----
  let demoOffsetMs = 0;
  const nowMs = () => Date.now() + demoOffsetMs;
  const nowSec = () => nowMs() / 1000;
  const fmt = sec => new Date(sec * 1000).toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit' });
  const fmtClock = ms => new Date(ms).toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit', second: '2-digit' });
  const fmtMin = m => (m < 1 ? 'less than 1 min' : 'in ' + Math.round(m) + ' min');

  function say(id, text, ok) { const m = $(id); m.textContent = text; m.className = 'msg ' + (ok ? 'ok' : 'err'); }

  /* ---- save / load (browser only, this device) ---- */
  const KEY = 'jeepneyq-v2', NAME_KEY = 'jeepneyq-terminal';
  function save() { try { localStorage.setItem(KEY, py.export()); } catch (e) { /* storage unavailable */ } }
  function load() {
    try { const raw = localStorage.getItem(KEY); if (raw) call('import', raw); } catch (e) { call('clear'); }
  }

  /* ---- rendering ---- */
  let freshPlacard = null;
  let snap = null;

  function renderBoard() {
    const board = $('board');
    board.replaceChildren();
    const line = snap.line;
    if (!line.length) {
      board.style.display = 'none';
      if (!$('emptyState')) {
        const e = el('div', 'empty-state', 'The line is empty. Add a unit on the next slide, or load sample data.');
        e.id = 'emptyState'; board.after(e);
      }
      return;
    }
    board.style.display = '';
    const es = $('emptyState'); if (es) es.remove();

    line.forEach((u, i) => {
      const node = el('div', 'node' + (u.placard_no === freshPlacard ? ' fresh' : ''));
      if (i === 0) node.appendChild(el('span', 'tag head', 'HEAD \u2022 NEXT'));
      else if (i === line.length - 1) node.appendChild(el('span', 'tag tail', 'TAIL'));
      const plate = el('div', 'plate');
      const eta = el('div', 'eta'); eta.dataset.pos = u.position;
      eta.textContent = 'ETA ' + fmt(u.eta_ts) + ' \u2022 ' + fmtMin(u.wait_min);
      plate.append(el('div', 'pos', 'Position ' + u.position), el('div', 'num', u.placard_no),
                   el('div', 'name', u.name), el('div', 'time', 'In: ' + fmt(u.time_in)), eta);
      node.appendChild(plate);
      board.appendChild(node);
      if (i < line.length - 1) board.appendChild(el('div', 'link', '\u21C4'));
    });
    freshPlacard = null;
  }

  function renderStats() {
    $('statSize').textContent = snap.size;
    $('statHead').textContent = snap.head || '\u2014';
    $('statTail').textContent = snap.tail || '\u2014';
    $('statGap').textContent = snap.headway.minutes.toFixed(1) + ' min';
    $('statGapL').textContent = 'avg gap \u2022 ' + snap.period.toLowerCase() + ' \u2022 ' +
      (snap.headway.source === 'recent' ? snap.headway.gaps_used + ' recent' : 'default');
  }

  function renderDispatch() {
    const h = snap.line[0];
    $('nextNum').textContent = h ? h.placard_no : '\u2014';
    $('nextName').textContent = h ? h.name : 'No units in line';
    $('nextTime').textContent = h ? 'Waiting since ' + fmt(h.time_in) : '';
  }

  function renderLog() {
    const body = $('logBody'); body.replaceChildren();
    const log = snap.log;
    log.slice().reverse().forEach((r, i) => {
      const tr = el('tr');
      [log.length - i, r.placard_no, r.name, fmt(r.time_in), fmt(r.time_out), r.period].forEach(v => tr.appendChild(el('td', '', String(v))));
      body.appendChild(tr);
    });
    $('logEmpty').style.display = log.length ? 'none' : '';
    $('logTable').style.display = log.length ? '' : 'none';
  }

  // top bar: period badge + next jeep ETA (also refreshed on a timer)
  function renderTop() {
    const b = $('periodBadge');
    b.dataset.period = snap.period; b.textContent = snap.period;
    b.title = snap.period === 'RUSH' ? 'Rush-hour period (6:00\u20139:00 AM, 4:30\u20137:30 PM)' : 'Normal hours';
    const n = snap.next_eta;
    $('etaVal').textContent = n ? fmt(n.eta_ts) + ' \u2022 ' + fmtMin(n.wait_min) + ' (est.)' : 'No units in line';
  }

  // update only the numbers that change with time (keeps the board's scroll position)
  function refreshLive() {
    snap = call('snapshot', nowSec());
    renderTop(); renderStats();
    document.querySelectorAll('.plate .eta').forEach(e => {
      const u = snap.line[Number(e.dataset.pos) - 1];
      if (u) e.textContent = 'ETA ' + fmt(u.eta_ts) + ' \u2022 ' + fmtMin(u.wait_min);
    });
  }

  function renderAll() {
    snap = call('snapshot', nowSec());
    renderBoard(); renderStats(); renderDispatch(); renderLog(); renderTop();
    save();
  }

  /* ---- terminal name ---- */
  function loadName() {
    let n = 'Sample Terminal';
    try { n = localStorage.getItem(NAME_KEY) || n; } catch (e) {}
    $('termName').textContent = n;
  }
  $('termBtn').addEventListener('click', () => {
    const v = window.prompt('Terminal name (up to 40 characters):', $('termName').textContent);
    if (v === null) return;
    const name = v.trim().slice(0, 40);
    if (!name) return;
    $('termName').textContent = name;
    try { localStorage.setItem(NAME_KEY, name); } catch (e) {}
  });

  /* ---- live clock + demo time ---- */
  function tickClock() {
    $('clockTime').textContent = fmtClock(nowMs());
    $('demoTag').hidden = demoOffsetMs === 0;
  }
  $('demoBtn').addEventListener('click', () => {
    const v = window.prompt('Demo time (HH:MM, 24-hour), e.g. 07:00 for rush hour or 13:00 for normal hours.\nLeave blank to use the real time.', '');
    if (v === null) return;
    const t = v.trim();
    if (!t) { demoOffsetMs = 0; }
    else {
      const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(t);
      if (!m) { window.alert('Please type the time as HH:MM, for example 07:30.'); return; }
      const target = new Date(); target.setHours(Number(m[1]), Number(m[2]), 0, 0);
      demoOffsetMs = target.getTime() - Date.now();
    }
    tickClock(); refreshLive();
  });
  let ticks = 0;
  setInterval(() => { tickClock(); if (py && ++ticks % 5 === 0) refreshLive(); }, 1000);
  tickClock();

  /* ---- actions (each one calls the Python engine) ---- */
  $('addForm').addEventListener('submit', e => {
    e.preventDefault();
    const r = call('add', $('placard').value, $('driver').value, nowSec());
    say('addMsg', r.msg, r.ok);
    if (r.ok) { freshPlacard = r.placard; $('placard').value = ''; $('driver').value = ''; $('placard').focus(); }
    renderAll();
  });

  $('dispatchBtn').addEventListener('click', () => {
    const r = call('dispatch', nowSec());
    say('dispatchMsg', r.msg, r.ok);
    renderAll();
  });

  $('removeForm').addEventListener('submit', e => {
    e.preventDefault();
    const r = call('remove', $('rmPlacard').value);
    say('removeMsg', r.msg, r.ok);
    if (r.ok) $('rmPlacard').value = '';
    renderAll();
  });
  $('skipBtnUnit').addEventListener('click', () => {
    const r = call('skip', $('rmPlacard').value);
    say('removeMsg', r.msg, r.ok);
    renderAll();
  });

  $('sampleBtn').addEventListener('click', () => {
    if (snap.size) return;   // only fill an empty line
    const base = nowSec() - 20 * 60;
    [['07', 'Driver A'], ['12', 'Driver B'], ['03', 'Driver C']].forEach(([p, n], i) => call('add', p, n, base + i * 7 * 60));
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
    call('clear'); renderAll();
  });


  /* ---- slide navigation ---- */
  const track = $('track');
  const slides = Array.from(track.querySelectorAll('.slide'));
  const navbar = $('navbar');
  const tabs = [];
  navbar.style.setProperty('--tabs', slides.length);
  let current = 0;

  // short text labels for the glass tab bar (full titles stay on the slides)
  const TAB_LABELS = { line: 'Line', add: 'Add', dispatch: 'Dispatch', remove: 'Remove', log: 'Log', about: 'About' };
  slides.forEach((s, i) => {
    const t = el('button', 'nav-tab'); t.type = 'button';
    t.textContent = TAB_LABELS[s.dataset.id] || s.dataset.title;
    t.setAttribute('aria-label', 'Go to ' + s.dataset.title); t.title = s.dataset.title;
    t.addEventListener('click', () => go(i));
    navbar.appendChild(t); tabs.push(t);
  });

  function go(i, push = true) {
    current = Math.max(0, Math.min(slides.length - 1, i));
    track.style.transform = `translate3d(${-current * 100}vw,0,0)`;
    slides.forEach((s, k) => {
      s.classList.toggle('active', k === current);
      if (k === current) s.removeAttribute('inert'); else s.setAttribute('inert', '');
    });
    tabs.forEach((t, k) => { t.classList.toggle('active', k === current); k === current ? t.setAttribute('aria-current', 'page') : t.removeAttribute('aria-current'); });
    navbar.style.setProperty('--i', current);
    $('slideLabel').textContent = `${current + 1} / ${slides.length} \u2022 ${slides[current].dataset.title}`;
    if (push) { try { history.replaceState(null, '', '#' + slides[current].dataset.id); } catch (e) {} }
  }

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


  /* ---- start up: load Python, restore saved data, then allow Start ---- */
  loadName();
  const startId = (location.hash || '').replace('#', '');
  go(Math.max(0, slides.findIndex(s => s.dataset.id === startId)), false);

  initEngine().then(() => {
    load();
    renderAll();
    startBtn.disabled = false;
    startBtn.innerHTML = 'Start &rsaquo;';
    engineStatus.textContent = 'Python engine ready.';
  }).catch(err => {
    console.error(err);
    startBtn.textContent = 'Not ready';
    engineStatus.classList.add('err');
    engineStatus.textContent = 'The Python engine could not load. Check your internet connection and refresh. ' +
      'If you opened index.html from a folder, run it through a web server instead (see README.md).';
  });
})();
