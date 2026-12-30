(function () {
  'use strict';
  if (document.getElementById('abs-host')) return;

  const BOOKS_KEY = 'abs-books';
  const RECENT_KEY = 'abs-recent';
  const REFRESH_AFTER_MS = 2 * 60 * 1000;
  const ROW = '[id^="adbl-library-content-row-"]';
  const currentAsin = new URLSearchParams(location.search).get('asin');

  // ---------- storage (stays in this browser, on audible.com) ----------
  function load(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch (e) { return fallback; }
  }
  function save(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* storage full or off */ }
  }

  let cache = load(BOOKS_KEY, { at: 0, books: [] });
  let recent = load(RECENT_KEY, []);
  if (currentAsin) {
    recent = [currentAsin].concat(recent.filter(a => a !== currentAsin)).slice(0, 12);
    save(RECENT_KEY, recent);
  }

  // ---------- reading the library ----------
  const text = el => (el ? el.textContent.trim().split(/\s+/).join(' ') : '');

  function parseRow(row) {
    if (!row.querySelector('[data-testid="library-listen-now-button"], .adbl-library-listen-now-button')) return null;
    const asin = row.id.slice('adbl-library-content-row-'.length);
    // Not read from the store link: books no longer sold on Audible don't have one.
    const title = text(row.querySelector('.bc-size-headline3')) || text(row.querySelector('.bc-list-item'));
    if (!title) return null;
    const img = row.querySelector('img');
    const left = text(row.querySelector('[id^="time-remaining-display"]'));
    const finished = row.querySelector('[id^="time-remaining-finished"]');
    const meter = row.querySelector('.bc-meter-bar');
    const done = !!finished && !finished.classList.contains('bc-pub-hidden');
    return {
      asin: asin,
      title: title,
      author: text(row.querySelector('.authorLabel')).replace(/^By:\s*/, ''),
      cover: img ? img.getAttribute('src') : '',
      time: done ? 'Finished' : left,
      done: done,
      started: !done && / left$/.test(left),
      pct: meter ? parseInt(meter.style.width, 10) || 0 : 0
    };
  }

  async function fetchPage(n) {
    const res = await fetch('/library/titles?pageSize=50&page=' + n, { credentials: 'include' });
    if (!res.ok || new URL(res.url).pathname.indexOf('/library') !== 0) throw new Error('Library unavailable');
    return new DOMParser().parseFromString(await res.text(), 'text/html');
  }

  async function fetchLibrary() {
    const first = await fetchPage(1);
    const last = Math.max(1, ...[...first.querySelectorAll('a[href*="page="]')].map(a =>
      parseInt(new URL(a.getAttribute('href'), location.origin).searchParams.get('page'), 10) || 1));
    const rest = await Promise.all(Array.from({ length: last - 1 }, (_, i) => fetchPage(i + 2)));
    const seen = new Set();
    const books = [];
    [first].concat(rest).forEach(doc => doc.querySelectorAll(ROW).forEach(row => {
      const book = parseRow(row);
      if (book && !seen.has(book.asin)) { seen.add(book.asin); books.push(book); }
    }));
    if (!books.length) throw new Error('No books found');
    return books;
  }

  // ---------- panel ----------
  function el(tag, props, children) {
    const node = Object.assign(document.createElement(tag), props || {});
    (children || []).forEach(c => node.append(c));
    return node;
  }

  const host = el('div', { id: 'abs-host' });
  const root = host.attachShadow({ mode: 'open' });
  root.append(el('style', { textContent: [
    ':host{all:initial}',
    '*{box-sizing:border-box;font-family:"Segoe UI",system-ui,sans-serif}',
    'button{font:inherit;color:inherit;background:none;border:0;cursor:pointer;text-align:left}',
    'button:focus-visible,input:focus-visible{outline:2px solid #f7991c;outline-offset:2px}',
    '.open{position:fixed;top:10px;left:10px;z-index:2147483646;padding:7px 13px;border-radius:18px;background:#26282b;color:#fff;font-size:13px;font-weight:600}',
    '.open:hover{background:#383b3f}',
    '.panel{position:fixed;inset:0;z-index:2147483647;background:#111214;color:#f4f4f4;overflow-y:auto;font-size:14px}',
    '.panel[hidden]{display:none}',
    '.inner{max-width:560px;margin:0 auto;padding:0 16px 24px}',
    '.top{position:sticky;top:0;z-index:1;background:#111214;padding:14px 0 12px}',
    '.bar{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px}',
    'h1{font-size:20px;margin:0}h2{font-size:15px;margin:18px 0 10px}',
    '.close{padding:6px 10px;border-radius:8px;color:#c9ccd0}.close:hover{background:#26282b}',
    'input{width:100%;padding:10px 12px;border-radius:8px;border:1px solid #3d4045;background:#1c1e21;color:#fff;font-size:14px}',
    '.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}',
    '.card{padding:0;min-width:0}.card img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:8px;display:block}',
    '.name{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.card .name{font-size:12px;margin-top:6px}',
    '.sub{color:#a9adb3;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.meter{height:3px;background:#3d4045;border-radius:2px;margin-top:5px;overflow:hidden}.meter i{display:block;height:100%;background:#f7991c}',
    '.row{display:flex;gap:12px;align-items:center;width:100%;padding:8px;border-radius:8px}',
    '.row:hover{background:#1f2124}.row img{width:52px;height:52px;border-radius:6px;object-fit:cover;flex:none}',
    '.row div{min-width:0;flex:1}',
    '.now{color:#f7991c}',
    '.note{color:#a9adb3;font-size:13px;margin:12px 0 0}.note:empty{display:none}'
  ].join('\n') }));

  const openBtn = el('button', { className: 'open', textContent: 'My books', title: 'Switch books (B)' });
  const closeBtn = el('button', { className: 'close', textContent: 'Close' });
  const search = el('input', { type: 'search', placeholder: 'Search title or author' });
  search.setAttribute('aria-label', 'Search your books');
  const note = el('p', { className: 'note' });
  note.setAttribute('role', 'status');
  const list = el('div');
  const panel = el('div', { className: 'panel', hidden: true }, [
    el('div', { className: 'inner' }, [
      el('div', { className: 'top' }, [
        el('div', { className: 'bar' }, [el('h1', { textContent: 'My books' }), closeBtn]),
        search,
        note
      ]),
      list
    ])
  ]);
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'My books');
  root.append(openBtn, panel);
  document.body.append(host);

  function cover(book) {
    return el('img', { src: book.cover.replace('_SL500_', '_SL250_'), alt: '', loading: 'lazy' });
  }

  function bookButton(book, isCard) {
    const playing = book.asin === currentAsin;
    const details = [
      el('div', { className: 'name', textContent: book.title }),
      el('div', {
        className: 'sub' + (playing ? ' now' : ''),
        textContent: playing ? 'Now playing' : isCard ? book.time : [book.author, book.time].filter(Boolean).join(' · ')
      })
    ];
    if (isCard) {
      const fill = el('i');
      fill.style.width = book.pct + '%';
      details.push(el('div', { className: 'meter' }, [fill]));
    }
    const btn = el('button', { className: isCard ? 'card' : 'row', title: book.title },
      isCard ? [cover(book)].concat(details) : [cover(book), el('div', {}, details)]);
    btn.addEventListener('click', () => switchTo(book.asin));
    return btn;
  }

  function continueListening() {
    const byAsin = new Map(cache.books.map(b => [b.asin, b]));
    const played = recent.map(a => byAsin.get(a)).filter(b => b && !b.done);
    // Until there is enough history, fill up with started books. Nearly finished
    // ones are skipped: usually only the credits are left.
    const started = cache.books.filter(b => b.started && b.pct < 97 && !recent.includes(b.asin));
    return played.concat(started).filter(b => b.asin !== currentAsin).slice(0, 6);
  }

  function matches() {
    const words = search.value.toLowerCase().split(/\s+/).filter(Boolean);
    return cache.books.filter(b => {
      const hay = (b.title + ' ' + b.author).toLowerCase();
      return words.every(w => hay.includes(w));
    });
  }

  function render() {
    list.replaceChildren();
    if (!cache.books.length) return;
    const found = matches();
    const next = search.value.trim() ? [] : continueListening();
    if (next.length) {
      list.append(el('h2', { textContent: 'Continue listening' }),
        el('div', { className: 'grid' }, next.map(b => bookButton(b, true))));
    }
    list.append(el('h2', { textContent: (search.value.trim() ? 'Results' : 'Library') + ' (' + found.length + ')' }));
    found.forEach(b => list.append(bookButton(b, false)));
  }

  let loading = false;
  async function refresh() {
    if (loading || Date.now() - cache.at < REFRESH_AFTER_MS) return;
    loading = true;
    note.textContent = cache.books.length ? '' : 'Loading your library…';
    try {
      cache = { at: Date.now(), books: await fetchLibrary() };
      save(BOOKS_KEY, cache);
      note.textContent = '';
      render();
    } catch (e) {
      note.textContent = cache.books.length
        ? 'Couldn\'t refresh your library, so this list may be out of date.'
        : 'Couldn\'t load your library. Check that you\'re signed in to Audible, then reopen this panel.';
    }
    loading = false;
  }

  function open() {
    panel.hidden = false;
    search.value = '';
    panel.scrollTop = 0;
    render();
    search.focus();
    refresh();
  }
  function close() {
    panel.hidden = true;
    openBtn.focus();
  }

  function switchTo(asin) {
    if (asin === currentAsin) { close(); return; }
    // Pause first and wait briefly, so Audible can save your place in this book.
    document.querySelectorAll('audio').forEach(a => a.pause());
    note.textContent = 'Switching…';
    setTimeout(() => location.assign('/webplayer?asin=' + encodeURIComponent(asin)), 700);
  }

  // ---------- events ----------
  openBtn.addEventListener('click', open);
  closeBtn.addEventListener('click', close);
  search.addEventListener('input', render);

  // Capture phase, so typing in the search box never reaches the player's own shortcuts.
  window.addEventListener('keydown', e => {
    const target = e.composedPath()[0];
    if (!panel.hidden) {
      e.stopPropagation();
      // Typing anywhere in the panel searches, even if the player has taken focus.
      if (e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.altKey && !e.metaKey) search.focus();
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      if (e.key === 'Enter' && target === search && search.value.trim()) {
        const first = matches()[0];
        if (first) switchTo(first.asin);
      }
      return;
    }
    const typing = target instanceof Element && target.matches('input, textarea, select, [contenteditable]');
    if (e.key.toLowerCase() === 'b' && !e.ctrlKey && !e.altKey && !e.metaKey && !typing) {
      e.preventDefault();
      e.stopPropagation();
      open();
    }
  }, true);
})();
