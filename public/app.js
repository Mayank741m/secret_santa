'use strict';
const $ = (s, r = document) => r.querySelector(s);
const app = $('#app');
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');
const fmtDate = (d) => (d ? new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'long' }) : '');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(method, url, body) {
  const r = await fetch(url, { method, headers: { 'content-type': 'application/json' }, body: method === 'GET' ? undefined : JSON.stringify(body || {}) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Something went wrong');
  return j;
}
let toastTimer;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text); }
  catch (e) { const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); }
  toast('Link copied 🎄');
}

/* ---------- atmosphere: lights + snow + sound ---------- */
(function atmosphere() {
  // Garland: a sagging wire with glass bulbs that glow in a chasing wave.
  const lights = $('#lights'), cols = ['#ff2d4a', '#ffffff', '#3b82f6', '#ff2d4a', '#9cc3ff', '#2f6bff'];
  function garland() {
    const W = innerWidth, n = Math.max(3, Math.round(W / 170)), sw = W / n, sag = 26, y0 = 6;
    let d = `M0,${y0}`, bulbs = '', k = 0;
    const per = Math.max(3, Math.round(sw / 44));
    for (let s = 0; s < n; s++) {
      const x0 = s * sw, x1 = x0 + sw, cx = x0 + sw / 2, cy = y0 + sag * 2;
      d += ` Q${cx},${cy} ${x1},${y0}`;
      for (let j = 0; j < per; j++) {
        const t = (j + 0.5) / per, u = 1 - t;
        const x = u * u * x0 + 2 * u * t * cx + t * t * x1, y = u * u * y0 + 2 * u * t * cy + t * t * y0;
        const ang = Math.atan2(2 * u * (cy - y0) + 2 * t * (y0 - cy), 2 * u * (cx - x0) + 2 * t * (x1 - cx)) * 57.3;
        const c = cols[k % cols.length];
        bulbs += `<div class="bulb${k % 4 === 3 ? ' pulse' : ''}" style="left:${x.toFixed(1)}px;top:${(y + 1).toFixed(1)}px;--c:${c};transform:rotate(${(-ang * 0.35).toFixed(1)}deg);animation-delay:${(k * 0.28).toFixed(2)}s"><i></i></div>`;
        k++;
      }
    }
    lights.innerHTML = `<svg viewBox="0 0 ${W} 84" preserveAspectRatio="none"><path d="${d}"/></svg>${bulbs}`;
  }
  garland();
  let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(garland, 200); });
  const cv = $('#snow'), cx = cv.getContext('2d'); let W, H;
  const size = () => { W = cv.width = innerWidth; H = cv.height = innerHeight; };
  size(); addEventListener('resize', size);
  const flakes = Array.from({ length: 80 }, () => ({ x: Math.random() * innerWidth, y: Math.random() * innerHeight, r: 1 + Math.random() * 3, s: 0.4 + Math.random() * 1.2, d: Math.random() * 6 }));
  (function tick() {
    cx.clearRect(0, 0, W, H); cx.fillStyle = 'rgba(255,255,255,.85)'; cx.beginPath();
    for (const f of flakes) {
      f.y += f.s; f.d += 0.02; f.x += Math.sin(f.d) * 0.5;
      if (f.y > H + 5) { f.y = -5; f.x = Math.random() * W; }
      cx.moveTo(f.x, f.y); cx.arc(f.x, f.y, f.r, 0, 6.3);
    }
    cx.fill(); requestAnimationFrame(tick);
  })();
})();
let actx;
function drumroll(ms) {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const t0 = actx.currentTime;
    for (let t = 0; t < ms / 1000; t += 0.065) {
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = 'triangle'; o.frequency.value = 90 + Math.random() * 40;
      const v = 0.12 + (t / (ms / 1000)) * 0.35;
      g.gain.setValueAtTime(v, t0 + t); g.gain.exponentialRampToValueAtTime(0.001, t0 + t + 0.06);
      o.connect(g); g.connect(actx.destination); o.start(t0 + t); o.stop(t0 + t + 0.07);
    }
    [523, 659, 784].forEach((f) => {
      const o = actx.createOscillator(), g = actx.createGain(); o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.18, t0 + ms / 1000); g.gain.exponentialRampToValueAtTime(0.001, t0 + ms / 1000 + 0.9);
      o.connect(g); g.connect(actx.destination); o.start(t0 + ms / 1000); o.stop(t0 + ms / 1000 + 1);
    });
  } catch (e) { /* sound is optional */ }
}
const giftHTML = (cls = '') => `<div class="gift ${cls}"><div class="lid"><div class="bow"></div></div><div class="box"></div></div>`;

/* ---------- router ---------- */
function go(path) { history.pushState({}, '', path); route(); }
addEventListener('popstate', route);
function route() {
  clearInterval(window.__poll);
  const p = location.pathname; let m;
  scrollTo(0, 0);
  if ((m = p.match(/^\/h\/([\w-]+)/))) return hostPage(m[1]);
  if ((m = p.match(/^\/s\/([\w-]+)/))) return personPage(m[1]);
  return home();
}
const fail = (e) => { app.innerHTML = `<h1>Oh no 🙈</h1><div class="card center"><p>${esc(e.message)}</p><button class="btn" onclick="go('/')">Start a new Secret Santa</button></div>`; };

/* ---------- home: create an event ---------- */
function home() {
  const saved = JSON.parse(localStorage.getItem('ss_events') || '[]');
  const y = new Date().getFullYear();
  app.innerHTML = `
    <h1>Secret Santa</h1>
    <p class="sub">A fair, private draw. Everyone gets their own secret link. 🤫</p>
    <form id="f" class="card">
      <label>What's the party called?</label>
      <input id="name" value="Our Secret Santa" maxlength="60" required>
      <div class="row">
        <div><label>Budget (₹)</label><input id="budget" type="number" min="0" inputmode="numeric" value="500"></div>
        <div><label>Gift day</label><input id="date" type="date" value="${y}-12-25"></div>
      </div>
      <label>Who's playing? <span class="muted">(one name per line)</span></label>
      <textarea id="names" placeholder="Asha&#10;Rohan&#10;Meera&#10;Kabir" required></textarea>
      <button class="btn" type="submit">Create the party 🎄</button>
    </form>
    ${saved.length ? `<div class="card"><h3>Your parties</h3>${saved.map((s) => `<div class="person"><b>${esc(s.name)}</b><a class="btn small" href="/h/${s.hostToken}">Open</a></div>`).join('')}</div>` : ''}`;
  $('#f').onsubmit = async (e) => {
    e.preventDefault();
    try {
      const names = $('#names').value.split(/[\n,]+/);
      const r = await api('POST', '/api/events', { name: $('#name').value, budget: $('#budget').value, date: $('#date').value, names });
      saved.unshift({ name: $('#name').value, hostToken: r.hostToken });
      localStorage.setItem('ss_events', JSON.stringify(saved.slice(0, 10)));
      go('/h/' + r.hostToken);
    } catch (err) { toast(err.message); }
  };
}

/* ---------- host ---------- */
async function hostPage(t) {
  let ev, drawError = '';
  try { ev = await api('GET', '/api/h/' + t); } catch (e) { return fail(e); }
  const link = (p) => location.origin + '/s/' + p.token;

  function render() {
    const head = `<h1>${esc(ev.name)}</h1>
      <p class="sub"><span class="pill">🎁 ${money(ev.budget)}</span>${ev.date ? `<span class="pill">📅 ${fmtDate(ev.date)}</span>` : ''}<span class="pill">👥 ${ev.total}</span></p>`;
    if (!ev.drawn) {
      const opts = ev.participants.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join('');
      app.innerHTML = head + `
        <div class="card">
          <h2>The party</h2>
          <label>Name</label><input id="f-name" value="${esc(ev.name)}" maxlength="60">
          <div class="row">
            <div><label>Budget (₹)</label><input id="f-budget" type="number" min="0" inputmode="numeric" value="${ev.budget}"></div>
            <div><label>Gift day</label><input id="f-date" type="date" value="${esc(ev.date)}"></div>
          </div>
          <label>Names <span class="muted">(one per line — saves when you tap away)</span></label>
          <textarea id="f-names">${esc(ev.participants.map((p) => p.name).join('\n'))}</textarea>
        </div>
        <div class="card">
          <h2>Can't draw each other</h2>
          <p class="muted" style="margin-top:0">Couples, same team… pick two people who must never be matched.</p>
          <div class="row"><select id="r-a">${opts}</select><select id="r-b">${opts}</select></div>
          <button class="btn green" id="r-add">Add the rule 🚫</button>
          <div class="chips">${ev.blocked.map((b, i) => `<span class="chip">${esc(b.aName)} ✕ ${esc(b.bName)}<button data-i="${i}" aria-label="Remove rule">×</button></span>`).join('')}</div>
        </div>
        ${drawError ? `<div class="warn"><b>Hmm, no fair draw is possible.</b><br>${esc(drawError)}</div>` : ''}
        <button class="btn red" id="draw" style="font-size:22px;padding:20px" ${ev.total < 3 ? 'disabled' : ''}>Run the draw 🎅</button>
        ${ev.total < 3 ? '<p class="center muted">Add at least 3 names to draw.</p>' : ''}
        <p class="center muted">Once drawn, nobody — including you — can see who got whom. 🤫</p>`;
      if (ev.participants.length > 1) $('#r-b').selectedIndex = 1;
      const saveBasics = async (rerender) => {
        try {
          ev = await api('PUT', '/api/h/' + t, { name: $('#f-name').value, budget: $('#f-budget').value, date: $('#f-date').value, names: $('#f-names').value.split(/[\n,]+/) });
          toast('Saved ✓'); drawError = ''; if (rerender) render();
        } catch (e) { toast(e.message); }
      };
      ['f-name', 'f-budget', 'f-date'].forEach((id) => { $('#' + id).onchange = () => saveBasics(false); });
      $('#f-names').onchange = () => saveBasics(true);
      $('#r-add').onclick = async () => {
        const a = $('#r-a').value, b = $('#r-b').value;
        if (!a || !b || a === b) return toast('Pick two different people');
        if (ev.blocked.some((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a))) return toast('That rule already exists');
        try { ev = await api('PUT', '/api/h/' + t, { blocked: [...ev.blocked, { a, b }] }); drawError = ''; render(); } catch (e) { toast(e.message); }
      };
      app.querySelectorAll('.chip button').forEach((btn) => {
        btn.onclick = async () => {
          const rest = ev.blocked.filter((_, i) => i !== +btn.dataset.i);
          try { ev = await api('PUT', '/api/h/' + t, { blocked: rest }); drawError = ''; render(); } catch (e) { toast(e.message); }
        };
      });
      $('#draw').onclick = () => runDraw(false);
    } else {
      app.innerHTML = head + `
        <div class="card green center">
          <h2>The draw is done! 🎉</h2>
          <p style="margin:0">Send each person their <b>own</b> link. Only they can see who they're gifting. Not even you can peek — that's the magic. 🤫</p>
        </div>
        <div class="card">
          ${ev.participants.map((p, i) => `<div class="person"><b>${esc(p.name)}</b>${p.opened ? '<span class="badge">opened ✓</span>' : ''}
            <button class="btn small ghost" data-share="${i}">${navigator.share ? 'Share' : 'Copy link'}</button></div>`).join('')}
        </div>
        <button class="btn red" id="reveal" style="font-size:22px;padding:20px">Reveal day 🥁</button>
        <p class="center"><button class="link" id="redo">Redo the draw</button></p>`;
      app.querySelectorAll('[data-share]').forEach((b) => {
        b.onclick = () => {
          const p = ev.participants[+b.dataset.share], url = link(p);
          if (navigator.share) navigator.share({ title: ev.name, text: `${p.name}, here's your secret Santa link 🎅`, url }).catch(() => copy(url));
          else copy(url);
        };
      });
      $('#reveal').onclick = revealDay;
      $('#redo').onclick = () => { if (confirm('Redo the draw? Everyone gets a new match, and all hints are cleared.')) runDraw(true); };
    }
  }

  async function runDraw(redo) {
    const ov = document.createElement('div'); ov.className = 'overlay';
    ov.innerHTML = `<div class="inner center"><h2 style="margin-top:40px">Shuffling the names…</h2>${giftHTML('shake static')}<div class="shuffler" id="sh">🎁</div></div>`;
    document.body.appendChild(ov);
    const names = ev.participants.map((p) => p.name); let stop = false;
    (async () => { let d = 50; while (!stop) { $('#sh').textContent = names[Math.floor(Math.random() * names.length)]; await sleep(d); d = Math.min(d + 8, 260); } })();
    let res, err;
    try { [res] = await Promise.all([api('POST', `/api/h/${t}/draw`, { redo }), sleep(3200)]); } catch (e) { err = e; }
    stop = true; await sleep(60);
    if (err) { ov.remove(); return toast(err.message); }
    if (!res.ok) { ov.remove(); drawError = res.message; render(); scrollTo(0, 0); return; }
    ev = res.view; drawError = '';
    $('#sh').textContent = '';
    ov.querySelector('h2').textContent = 'Sealed! 🎉';
    const g = ov.querySelector('.gift'); g.classList.remove('shake'); g.classList.add('open');
    drumroll(0);
    ov.querySelector('.inner').insertAdjacentHTML('beforeend', `<p class="reveal">Everyone has a match — and it's a secret, even from you. 🤫</p><button class="btn green reveal" id="ok">Get the share links</button>`);
    $('#ok').onclick = () => { ov.remove(); render(); scrollTo(0, 0); };
  }

  function revealDay() {
    const ov = document.createElement('div'); ov.className = 'overlay';
    document.body.appendChild(ov);
    let busy = false;
    const draw = () => {
      const left = ev.total - ev.revealed.length;
      ov.innerHTML = `<div class="inner center"><h2>Reveal day 🥁</h2>
        <div id="pairs">${ev.revealed.map((p) => `<div class="pair"><span class="n">${esc(p.giver)}</span><span class="ar">🎁→</span><span class="n">${esc(p.receiver)}</span></div>`).join('')}</div>
        <div id="stage">${left ? `<p class="muted">${left} left to reveal</p><button class="btn red" id="next" style="font-size:22px;padding:20px">${ev.revealed.length ? 'Next pair 🥁' : 'Start the reveal 🥁'}</button>` : '<div class="big" style="margin:20px 0">Merry Christmas! 🎄</div>'}</div>
        <button class="btn ghost" id="close">Close</button></div>`;
      $('#close').onclick = () => { ov.remove(); render(); };
      const nx = $('#next');
      if (nx) nx.onclick = async () => {
        if (busy) return; busy = true;
        $('#stage').innerHTML = '<div class="drum">🥁</div><p>Who gave to whom…?</p>';
        drumroll(2600);
        try {
          const [r] = await Promise.all([api('POST', `/api/h/${t}/reveal`), sleep(2700)]);
          ev = r.view;
        } catch (e) { toast(e.message); }
        busy = false; draw();
      };
    };
    draw();
  }
  render();
}

/* ---------- participant ---------- */
async function personPage(t) {
  let d;
  try { d = await api('GET', '/api/s/' + t); } catch (e) { return fail(e); }
  const seenKey = 'ss_opened_' + t;
  const counts = () => `${d.asGiver.length}/${d.asReceiver.length}`;
  let last = counts();

  const wishCard = () => `<div class="card">
      <h2>My wishlist</h2><p class="muted" style="margin-top:0">Up to 3 things you'd love. Your Secret Santa will see them.</p>
      ${[0, 1, 2].map((i) => `<input class="wl" maxlength="80" placeholder="Wish #${i + 1}" value="${esc(d.me.wishlist[i] || '')}" style="margin-top:8px">`).join('')}
      <button class="btn green" id="wl-save">Save my wishlist</button></div>`;

  function wireWish() {
    $('#wl-save').onclick = async () => {
      try { d = await api('POST', `/api/s/${t}/wishlist`, { items: [...app.querySelectorAll('.wl')].map((i) => i.value) }); toast('Wishlist saved 🎁'); } catch (e) { toast(e.message); }
    };
  }

  function render() {
    const head = `<h1>Hi ${esc(d.me.name)}! 🎄</h1><p class="sub">${esc(d.event.name)}</p>`;
    if (!d.drawn) {
      app.innerHTML = head + `<div class="card center"><h2>Shhh… not yet</h2><p>The host hasn't run the draw. Come back to this same link soon!</p></div>` + wishCard();
      wireWish(); return;
    }
    if (!localStorage.getItem(seenKey)) {
      app.innerHTML = head + `<div class="stage">${giftHTML()}<h2 style="margin-top:24px">Your secret match is inside…</h2><button class="btn" id="openbox" style="max-width:320px;font-size:22px;padding:20px">Open your gift 🎁</button></div>`;
      $('#openbox').onclick = async () => {
        const g = $('.gift'); g.classList.add('shake');
        $('#openbox').disabled = true; drumroll(1300); await sleep(1300);
        g.classList.remove('shake'); g.classList.add('open'); await sleep(1100);
        localStorage.setItem(seenKey, '1'); render(); scrollTo(0, 0);
      };
      return;
    }
    const m = d.match;
    app.innerHTML = head + `
      <div class="card green center reveal">
        <p style="margin:0">You're Secret Santa for</p>
        <div class="big" style="margin:6px 0 10px">${esc(m.name)}</div>
        <span class="pill">🎁 up to ${money(d.event.budget)}</span>${d.event.date ? `<span class="pill">📅 ${fmtDate(d.event.date)}</span>` : ''}
        <p class="muted" style="margin-bottom:0">Keep it secret. Keep it merry. 🤫</p>
      </div>
      <div class="card">
        <h2>${esc(m.name)}'s wishlist</h2>
        ${m.wishlist.length ? `<ul class="wish">${m.wishlist.map((w) => `<li>${esc(w)}</li>`).join('')}</ul>` : `<p class="muted">Nothing yet. Slip them a note nudging them to add some!</p>`}
        <button class="btn" id="ideas">Gift ideas ✨</button>
        <div id="ideas-out"></div>
      </div>
      <div class="card">
        <h2>Slip a note under ${esc(m.name)}'s door</h2>
        <p class="muted" style="margin-top:0">A hint or a question. ${esc(m.name)} can reply but will never know it's you.</p>
        <textarea id="note" maxlength="300" style="min-height:90px" placeholder="e.g. I know where you hide the good biscuits…"></textarea>
        <button class="btn green" id="reword">Help me word this ✨</button>
        <button class="btn red" id="send">Slip it under the door 💌</button>
        <div class="door" id="door-out"></div>
      </div>
      <div class="card cream">
        <h2>Your Secret Santa says…</h2>
        <div class="door" id="door-in"></div>
        <div id="reply-box"></div>
      </div>` + wishCard();
    wireWish(); renderDoors();

    $('#ideas').onclick = async (e) => {
      const b = e.target; b.disabled = true; const old = b.textContent; b.textContent = 'Wrapping up ideas… 🎀';
      try {
        const r = await api('POST', `/api/s/${t}/ideas`);
        $('#ideas-out').innerHTML = r.ideas.map((i, k) => `<div class="idea" style="animation-delay:${k * 0.15}s"><span>~${money(i.price)}</span><b>${esc(i.title)}</b><div>${esc(i.why)}</div></div>`).join('')
          + (r.fallback ? '<p class="muted">(The AI helper is resting, so these are simple starters.)</p>' : '');
      } catch (err) { toast(err.message); }
      b.disabled = false; b.textContent = old;
    };
    $('#reword').onclick = async (e) => {
      const txt = $('#note').value.trim(); if (!txt) return toast('Type a hint first ✍️');
      const b = e.target; b.disabled = true; const old = b.textContent; b.textContent = 'Sprinkling mystery… ✨';
      try {
        const r = await api('POST', `/api/s/${t}/reword`, { text: txt });
        $('#note').value = r.text; toast(r.fallback ? 'AI is resting — used a quick rewrite' : 'Mysterious! Edit it if you like.');
      } catch (err) { toast(err.message); }
      b.disabled = false; b.textContent = old;
    };
    $('#send').onclick = async () => {
      const txt = $('#note').value.trim(); if (!txt) return toast('Write a note first ✍️');
      try { d = await api('POST', `/api/s/${t}/note`, { text: txt }); $('#note').value = ''; last = counts(); renderDoors(); toast('Note slipped under the door 💌'); } catch (err) { toast(err.message); }
    };
  }

  function renderDoors() {
    const out = $('#door-out'), inn = $('#door-in'); if (!out) return;
    out.innerHTML = d.asGiver.length
      ? d.asGiver.map((n) => `<div class="note ${n.from === 'me' ? 'a' : 'b'}"><small>${n.from === 'me' ? 'YOU WROTE' : esc(d.match.name.toUpperCase()) + ' REPLIED'}</small>${esc(n.text)}</div>`).join('')
      : '<p class="muted center">No notes yet. Be mysterious. 🕵️</p>';
    inn.innerHTML = d.asReceiver.length
      ? d.asReceiver.map((n) => `<div class="note ${n.from === 'santa' ? 'a' : 'b'}"><small>${n.from === 'santa' ? 'YOUR SECRET SANTA SAYS…' : 'YOU REPLIED'}</small>${esc(n.text)}</div>`).join('')
      : '<p class="center" style="opacity:.7">Nothing under your door yet… keep watching 👀</p>';
    const rb = $('#reply-box');
    if (d.asReceiver.some((n) => n.from === 'santa')) {
      if (!$('#reply')) {
        rb.innerHTML = `<textarea id="reply" maxlength="300" style="min-height:80px" placeholder="Reply to your Secret Santa…"></textarea><button class="btn red" id="rsend">Send reply 💌</button>`;
        $('#rsend').onclick = async () => {
          const txt = $('#reply').value.trim(); if (!txt) return toast('Write a reply first ✍️');
          try { d = await api('POST', `/api/s/${t}/reply`, { text: txt }); $('#reply').value = ''; last = counts(); renderDoors(); toast('Reply sent 💌'); } catch (err) { toast(err.message); }
        };
      }
    }
  }

  render();
  // check for new notes without disturbing whatever the person is typing
  window.__poll = setInterval(async () => {
    try {
      const nd = await api('GET', '/api/s/' + t);
      const wasDrawn = d.drawn; d.drawn = nd.drawn;
      if (nd.drawn !== wasDrawn || (nd.match && d.match && nd.match.name !== d.match.name)) { d = nd; last = counts(); return render(); }
      const keep = d; d = Object.assign({}, nd, { me: keep.me });
      if (counts() !== last) { last = counts(); renderDoors(); toast('New note under the door 💌'); }
    } catch (e) { /* offline, try later */ }
  }, 12000);
}

route();
