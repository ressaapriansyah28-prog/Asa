/* Asa: tampilan dan interaksi. */
(function () {
  'use strict';
  const L = window.Logic, S = window.Store, M = window.Motion;
  const $ = (q, el = document) => el.querySelector(q);
  const view = $('#view'), sheet = $('#sheet'), askBox = $('#ask'), cheerBox = $('#cheer'), toastBox = $('#toast');
  const VERSION = 10; // naikkan bersama CACHE di sw.js setiap kali ada perubahan
  let state = S.load();

  const native = window.AsaApp; // hanya ada di aplikasi Android

  // ---------- Pembantu ----------
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nf = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 });
  const plain = n => nf.format(n);
  const fmt = n => {
    for (const [size, name] of [[1e9, ' M'], [1e6, ' jt']]) {
      const x = n / size;
      if (Math.abs(x) >= 1 && Math.abs(x * 100 - Math.round(x * 100)) < 1e-6) return plain(x) + name;
    }
    return plain(n);
  };
  const isRp = u => /^rp\.?$/i.test((u || '').trim());
  const qty = (n, u) => isRp(u) ? 'Rp' + fmt(n) : fmt(n) + (u ? ' ' + u : '');
  const dateFmt = (s, o) => new Intl.DateTimeFormat('id-ID', o).format(L.toDate(s));
  const dShort = s => dateFmt(s, { day: 'numeric', month: 'short' });
  const dLong = s => dateFmt(s, { day: 'numeric', month: 'long', year: 'numeric' });
  const pct = p => (p >= 1 ? 100 : Math.min(99, Math.round(p * 100))) + '%';
  const pickOne = a => a[Math.floor(Math.random() * a.length)];
  const COLORS = ['peach', 'rose', 'lilac', 'blue', 'mint', 'honey'];
  const COLOR_NAMES = { peach: 'Persik', rose: 'Mawar', lilac: 'Lila', blue: 'Langit', mint: 'Mint', honey: 'Madu' };
  const col = c => `--c:var(--${COLORS.includes(c) ? c : 'blue'})`;
  const EMOJI = ['🌟', '🌸', '🏡', '✈️', '🎓', '💼', '💰', '🏃', '📚', '🎨', '🎸', '💻', '🕌', '❤️', '🌱', '👶'];
  const EVERY = { daily: 'per hari', weekly: 'per minggu', monthly: 'per bulan' };
  const CAD = { daily: 'Harian', weekly: 'Mingguan', monthly: 'Bulanan' };
  const PACE = { good: 'Sesuai jalur', slow: 'Sedikit tertinggal', behind: 'Perlu dikejar', done: 'Tercapai', late: 'Lewat tenggat' };
  const MOODS = [[1, '😞', 'Berat'], [2, '😮‍💨', 'Capek'], [3, '😐', 'Biasa'], [4, '🙂', 'Baik'], [5, '😄', 'Senang']];
  const TYPES = { curhat: 'Curhat', lesson: 'Lesson learned', syukur: 'Syukur' };

  const PATHS = {
    home: 'M4 18h16M7 18a5 5 0 0 1 10 0M12 5v4M4.5 9.5l2 2M19.5 9.5l-2 2',
    dream: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8L3.500 9.700l5.900-.8z',
    eval: 'M5 19V12M12 19V5M19 19v-9', note: 'M5 19l1-4L16 5l3 3L9 18zM13.500 7.500l3 3',
    plus: 'M12 5v14M5 12h14', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500v5M9 14.500v5', back: 'M14.500 5l-7 7 7 7',
    close: 'M6 6l12 12M18 6L6 18', check: 'M5 12.500l4.500 4.500L19 7.500', trash: 'M5 7h14M10 7V4.500h4V7M7 7l1 12.500h8L17 7'
  };
  const icon = (n, s = 24) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${PATHS[n]}"/></svg>`;

  const findDream = id => state.dreams.find(d => d.id === id);
  function findKr(id) { for (const dream of state.dreams) for (const kr of dream.krs) if (kr.id === id) return { dream, kr }; }
  function findTarget(id) { for (const dream of state.dreams) for (const kr of dream.krs) for (const target of kr.targets) if (target.id === id) return { dream, kr, target }; }
  const targetName = (kr, t) => t.kind === 'habit' ? t.title : kr.title;
  const targetQty = (kr, t, n) => t.kind === 'habit' ? plain(n) + ' kali' : qty(n, kr.unit);

  // ---------- Pesan, konfirmasi, perayaan ----------
  let toastTimer;
  function toast(text, undo) {
    clearTimeout(toastTimer);
    toastBox.innerHTML = `<div><span>${esc(text)}</span>${undo ? '<button type="button">Batalkan</button>' : ''}</div>`;
    if (undo) $('button', toastBox).onclick = () => { M.toastOut(toastBox.firstElementChild); undo(); };
    M.toastIn(toastBox.firstElementChild);
    toastTimer = setTimeout(() => M.toastOut(toastBox.firstElementChild), undo ? 6000 : 4500);
  }

  function ask(title, text, yes, onYes) {
    askBox.innerHTML = `<div><h2>${esc(title)}</h2><p class="soft">${esc(text)}</p>
      <button class="btn wide" value="y" type="button">${esc(yes)}</button><button class="btn quiet wide" type="button">Batal</button></div>`;
    askBox.querySelectorAll('button').forEach(b => { b.onclick = () => { M.close(askBox); if (b.value) onYes(); }; });
    askBox.showModal(); M.open(askBox);
  }

  function cheer(emoji, title, text) {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const conf = still ? '' : Array.from({ length: 36 }, (_, i) =>
      `<i class="conf" style="left:${Math.random() * 100}%;background:var(--${COLORS[i % 6]});animation-duration:${1.6 + Math.random() * 1.8}s;animation-delay:${Math.random() * .5}s"></i>`).join('');
    cheerBox.innerHTML = `${conf}<div><span class="sunny" aria-hidden="true">${esc(emoji)}</span><h2>${esc(title)}</h2><p>${esc(text)}</p>
      <button class="btn wide" type="button">Lanjut</button></div>`;
    $('button', cheerBox).onclick = () => M.close(cheerBox);
    M.setOrigin(null); cheerBox.showModal(); M.open(cheerBox);
  }

  const PRAISE = ['Mantap, targetmu tercapai!', 'Keren! Satu langkah lebih dekat.', 'Kerja bagus. Kamu nepatin janji ke diri sendiri.', 'Yes, beres! Kecil-kecil jadi bukit.', 'Bangga sama kamu hari ini.'];

  /** Simpan, cek penghargaan baru, lalu gambar ulang. */
  function commit() {
    const now = L.today();
    const fresh = L.BADGES.filter(b => !state.badges[b.id] && b.test(state, now));
    fresh.forEach(b => { state.badges[b.id] = now; });
    const ok = S.save(state);
    render(); syncRemind();
    if (!ok) toast('Data belum tersimpan. Penyimpanan browser penuh atau diblokir.');
    return fresh;
  }
  // Pengingat harian, hanya di aplikasi Android versi terbaru
  const canRemind = !!native && typeof native.remind === 'function';
  const remindSet = () => { const r = state.remind || {}; return { on: r.on === true, time: /^([01]\d|2[0-3]):[0-5]\d$/.test(r.time) ? r.time : '19:00' }; };
  function syncRemind() {
    if (!canRemind) return;
    const { on, time } = remindSet(), now = L.today(), daily = liveTargets().daily;
    const [h, m] = time.split(':').map(Number);
    const done = daily.length > 0 && daily.every(x => L.targetNow(x.kr, x.target, state.logs, now).hit);
    native.remind(on, h, m, daily.length ? `Ada ${daily.length} target harian. Yuk, catat progresmu hari ini.` : 'Sempatkan satu langkah kecil untuk impianmu hari ini.', done ? now : '');
  }
  window.asaNotif = ok => toast(ok ? 'Notifikasi terkirim. Cek di bagian atas layar.' : 'Notifikasi belum diizinkan. Nyalakan di Pengaturan HP > Aplikasi > Asa > Notifikasi.');

  const badgeText = fresh => fresh.length ? `Penghargaan baru: ${fresh.map(b => b.name).join(', ')}.` : '';

  function addLog(dream, kr, target, date, amount) {
    const ref = target && target.kind === 'habit' ? target.id : kr.id, now = L.today();
    const live = kr.targets.filter(t => L.refOf(kr, t) === ref);
    const was = { kr: L.krProgress(kr, state.logs), dream: L.dreamProgress(dream, state.logs), hits: live.map(t => L.targetNow(kr, t, state.logs, now).hit) };
    M.burst();
    const log = { id: S.uid(), ref, date, amount: L.round(amount) };
    state.logs.push(log);
    const fresh = commit();
    if (was.dream < 1 && L.dreamProgress(dream, state.logs) >= 1)
      return cheer(dream.icon, 'Impianmu terwujud!', `"${dream.title}" selesai. Ini hasil dari semua langkah kecil yang kamu jaga. ${badgeText(fresh)}`);
    if (was.kr < 1 && L.krProgress(kr, state.logs) >= 1)
      return cheer('🏅', 'Key Result tercapai!', `"${kr.title}" beres. Impianmu sekarang ${pct(L.dreamProgress(dream, state.logs))}. ${badgeText(fresh)}`);
    if (fresh.length) return toast(badgeText(fresh));
    const hit = live.some((t, i) => !was.hits[i] && L.targetNow(kr, t, state.logs, now).hit);
    toast(hit ? pickOne(PRAISE) : 'Progres tercatat', () => { state.logs = state.logs.filter(l => l !== log); commit(); });
  }

  // ---------- Potongan tampilan ----------
  const at = t => { const a = t * Math.PI / 2; return [292 - 258 * Math.cos(a), 160 - 122 * Math.sin(a)]; };
  const path = to => Array.from({ length: 33 }, (_, i) => at(to * i / 32)).map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('');
  function rise(p, line, foot, color, key = '', share = '') {
    const [x, y] = at(p);
    return `<div class="rise glass" style="${col(color)}" data-sun="${key}" data-p="${p}" ${share ? `data-share="${share}"` : ''}>
      <svg viewBox="0 0 340 200" role="img" aria-label="${foot ? 'Progres ' + pct(p) : 'Matahari terbit'}">
        <defs><radialGradient id="sg" cx=".35" cy=".28"><stop stop-color="#fff6e0"/><stop offset=".5" stop-color="#ffd59b"/><stop offset="1" stop-color="#ff9f68"/></radialGradient>
        <radialGradient id="gl"><stop stop-color="#ffc48f" stop-opacity=".75"/><stop offset="1" stop-color="#ffc48f" stop-opacity="0"/></radialGradient>
        <clipPath id="up"><rect width="340" height="160"/></clipPath></defs>
        <path class="track" d="${path(1)}"/>
        <g clip-path="url(#up)"><circle class="glow" cx="${x}" cy="${y}" r="${54 + 40 * p}" fill="url(#gl)"/><path class="done" d="${p > 0 ? path(p) : ''}"/><circle class="sun" cx="${x}" cy="${y}" r="21" fill="url(#sg)"/></g>
        <rect class="sea" y="160" width="340" height="40"/>
      </svg>
      <div class="say">${foot ? `<div class="big num">${pct(p)}</div><p class="small">${line}</p>` : `<h2>${line}</h2>`}</div>
      <div class="foot">${foot}</div></div>`;
  }

  /** Matahari, cincin, dan batang bergerak dari nilai terakhir yang dilihat ke nilai baru. */
  const lastVal = new Map();
  function moveValues() {
    const each = (q, key, val, fn) => view.querySelectorAll(q).forEach(el => {
      const k = el.dataset[key], v = Number(el.dataset[val]), old = lastVal.get(k) || 0;
      if (!k) return;
      lastVal.set(k, v);
      if (Math.abs(old - v) > 1e-6) { const run = el._run = (el._run || 0) + 1; fn(el, old, v, () => el.isConnected && el._run === run); }
    });
    each('[data-sun]', 'sun', 'p', (el, a, b, live) => M.tween(a, b, 1300, v => {
      if (!live()) return false;
      const [x, y] = at(v);
      el.querySelectorAll('circle').forEach(c => { c.setAttribute('cx', x); c.setAttribute('cy', y); });
      $('.glow', el).setAttribute('r', 54 + 40 * v);
      $('.done', el).setAttribute('d', v > 0 ? path(v) : '');
      const n = $('.big', el); if (n) n.textContent = pct(v);
    }));
    each('[data-bar]', 'bar', 'p', (el, a, b, live) => M.tween(a, b, 1000, v => { if (!live()) return false; el.style.width = v * 100 + '%'; }));
    each('[data-ring]', 'ring', 'p', (el, a, b, live) => {
      if (b >= 1) return M.pop(el);
      const c = $('.v', el), len = 2 * Math.PI * 18;
      if (c) M.tween(Math.min(a, 1), b, 900, v => { if (!live()) return false; c.style.stroke = v ? '' : 'none'; c.setAttribute('stroke-dashoffset', len * (1 - v)); });
    });
  }

  function ring(ratio, hit, key) {
    const c = 2 * Math.PI * 18;
    return `<svg class="ring ${hit ? 'hit' : ''}" data-ring="${key}" data-p="${hit ? 1 : ratio}" viewBox="0 0 44 44" aria-hidden="true"><circle class="f" cx="22" cy="22" r="18"/>
      ${hit ? '<path d="M14.500 22.500l5 5 10-11"/>' : `<circle class="v" cx="22" cy="22" r="18" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - ratio)}" ${ratio ? '' : 'style="stroke:none"'}/>`}</svg>`;
  }

  function targetRow({ dream, kr, target: t }) {
    const r = L.targetNow(kr, t, state.logs, L.today());
    const name = targetName(kr, t);
    return `<div class="row" style="${col(dream.color)}">${ring(r.ratio, r.hit, 'r-' + t.id)}
      <div><h3 class="${r.hit ? 'hit-text' : ''}">${esc(name)}</h3>
      <p class="small soft num">${esc(t.kind === 'habit' ? `${plain(r.got)} dari ${plain(r.amount)} kali` : `${qty(r.got, kr.unit)} dari ${qty(r.amount, kr.unit)}`)}</p></div>
      <button class="plus" data-act="${t.kind === 'habit' ? 'tick' : 'log'}" data-id="${t.id}" aria-label="Catat progres ${esc(name)}">${icon('plus')}</button></div>`;
  }

  function liveTargets() {
    const out = { daily: [], weekly: [], monthly: [] };
    L.eachTarget(state.dreams, (dream, kr, target) => { if (L.krProgress(kr, state.logs) < 1) out[target.cadence].push({ dream, kr, target }); });
    return out;
  }

  const header = (title, sub, right = '') => `<header class="top"><div><h1>${title}</h1>${sub ? `<p class="soft">${sub}</p>` : ''}</div>${right}</header>`;
  const addBtn = (act, label) => `<button class="icon glass" data-act="${act}" aria-label="${label}">${icon('plus')}</button>`;

  // ---------- Pasang sebagai aplikasi ----------
  let installer = null; // diisi browser kalau Asa siap dipasang
  const installed = () => !!native || navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const isApple = /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const canOffer = () => !installed() && self === top && (installer || isApple);
  let hideOffer = false;
  try { hideOffer = localStorage.getItem('asa-pasang') === 'nanti'; } catch (e) { /* tidak apa-apa */ }
  const offerCard = () => canOffer() && !hideOffer ? `<div class="card glass" data-flip="pasang" style="display:grid;gap:12px"><div><h3>Pasang Asa di HP</h3>
    <p class="small soft">Buka langsung dari layar utama, tanpa alamat browser, dan tetap jalan saat offline.</p></div>
    <div class="chips"><button class="btn" data-act="install">Pasang</button><button class="btn quiet" data-act="installLater">Nanti saja</button></div></div>` : '';
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); installer = e; render(); });
  addEventListener('appinstalled', () => { installer = null; render(); toast('Asa terpasang. Cari ikonnya di layar utama.'); });

  // ---------- Halaman ----------
  function pageWelcome() {
    return `${rise(0.36, 'Setiap impian mulai dari satu langkah kecil', '', 'peach')}${offerCard()}
      <section style="justify-items:center;text-align:center;gap:14px;max-width:460px;margin:auto">
        <h1>Mau wujudin apa dalam hidupmu?</h1>
        <p class="soft">Tulis impian besarmu, pecah jadi hasil yang bisa diukur, lalu Asa bantu susun target harian, mingguan, atau bulanannya.</p>
        <button class="btn wide" data-act="newDream">Tulis impian pertamaku</button>
        <button class="btn quiet wide" data-act="sample">Lihat contoh dulu</button>
        <button class="link" data-act="settings">Pulihkan dari cadangan</button>
      </section>`;
  }

  function pageHome() {
    if (!state.dreams.length) return pageWelcome();
    const now = L.today(), h = new Date().getHours();
    const hi = h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam';
    const avg = state.dreams.reduce((t, d) => t + L.dreamProgress(d, state.logs), 0) / state.dreams.length;
    const st = L.streak(state.logs, now), pend = L.pendingReviews(state, now), live = liveTargets();
    const all = L.CADENCES.flatMap(c => live[c]);
    const hits = all.filter(x => L.targetNow(x.kr, x.target, state.logs, now).hit).length;
    const groups = { daily: 'Hari ini', weekly: 'Minggu ini', monthly: 'Bulan ini' };
    const lists = L.CADENCES.filter(c => live[c].length).map(c => `<section><h2>${groups[c]}</h2><div class="list glass">${live[c].map(targetRow).join('')}</div></section>`);
    return `${header(`${hi}${state.name ? ', ' + esc(state.name) : ''}`, dateFmt(now, { weekday: 'long', day: 'numeric', month: 'long' }), `<button class="icon glass" data-act="settings" aria-label="Pengaturan">${icon('gear')}</button>`)}
      <div class="cols"><section style="gap:14px">
        ${rise(avg, state.dreams.length > 1 ? `rata-rata dari ${state.dreams.length} impian` : esc(state.dreams[0].title), `<span>${st ? `${st} hari berturut-turut` : 'Catat progres pertamamu hari ini'}</span><span>${all.length ? `${hits}/${all.length} target beres` : ''}</span>`, 'peach', 'home')}
        ${pend.length ? `<a class="card glass split" style="color:inherit;text-decoration:none;align-items:center" href="#evaluasi"><span><b>${pend.length} target belum tercapai</b><br><span class="small soft">Lihat sebabnya dan atur ulang langkahmu.</span></span><span class="btn quiet">Evaluasi</span></a>` : ''}
        ${offerCard()}
      </section>
      <div style="display:grid;gap:22px;align-content:start">${lists.join('') || `<div class="card glass empty"><h2>${state.dreams.every(d => L.dreamProgress(d, state.logs) >= 1) ? 'Semua impianmu tercapai!' : 'Belum ada target berkala'}</h2><p class="soft">Tambahkan target harian, mingguan, atau bulanan dari halaman impianmu, atau tulis impian baru.</p><a class="btn" style="text-decoration:none" href="#impian">Buka Impian</a></div>`}</div></div>`;
  }

  function daysLeft(dream, now) {
    const n = L.diffDays(now, dream.end);
    return n < 0 ? `Lewat ${-n} hari` : n === 0 ? 'Tenggatnya hari ini' : n > 60 ? `${Math.round(n / 30.44)} bulan lagi` : `${n} hari lagi`;
  }

  function pageDreams() {
    const now = L.today();
    return `${header('Impian', 'Yang lagi kamu perjuangkan', addBtn('newDream', 'Tambah impian'))}
      ${state.dreams.length ? `<div class="dreams">${state.dreams.map(d => {
        const p = L.dreamProgress(d, state.logs), done = d.krs.filter(k => L.krProgress(k, state.logs) >= 1).length;
        return `<a class="dream card glass" data-share="box-${d.id}" data-flip="${d.id}" style="${col(d.color)}" href="#impian-${d.id}">
          <div class="head"><span class="orb" data-share="orb-${d.id}" aria-hidden="true">${esc(d.icon)}</span><h2 data-share="name-${d.id}">${esc(d.title)}</h2></div>
          <div style="display:grid;gap:9px"><div class="split"><b class="num" style="font:700 26px var(--round)">${pct(p)}</b><span class="tag">${PACE[L.pace(p, d, now)]}</span></div>
          <div class="bar"><b data-bar="d-${d.id}" data-p="${p}" style="width:${p * 100}%"></b></div>
          <div class="split small soft"><span>${done} dari ${d.krs.length} KR tercapai</span><span>${p >= 1 ? 'Selesai' : daysLeft(d, now)}</span></div></div></a>`;
      }).join('')}</div>` : `<div class="card glass empty"><h2>Belum ada impian</h2><p class="soft">Mulai dari satu hal yang paling kamu inginkan.</p><button class="btn" data-act="newDream">Tulis impian</button></div>`}`;
  }

  function krCard(dream, kr, now) {
    const p = L.krProgress(kr, state.logs), ex = L.elapsed(dream, now), done = p >= 1;
    const refs = [kr.id, ...kr.targets.map(t => t.id)];
    const logs = state.logs.filter(l => refs.includes(l.ref)).sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
    const label = l => { const t = kr.targets.find(t => t.id === l.ref); return t ? t.title : kr.type === 'done' ? 'Ditandai selesai' : (l.amount < 0 ? '' : '+') + qty(l.amount, kr.unit); };
    return `<article class="kr card glass" data-flip="${kr.id}" style="${col(dream.color)}">
      <div class="split" style="align-items:flex-start"><h3>${esc(kr.title)}</h3><span class="tag">${PACE[L.pace(p, dream, now)]}</span></div>
      ${kr.type === 'done' ? `<p class="small soft">${done ? 'Selesai ' + dLong(L.krDoneDate(kr, state.logs)) : 'Belum selesai'}</p>` : `<div class="split"><span class="num"><b style="font:700 24px var(--round)">${esc(qty(L.krNow(kr, state.logs), kr.unit))}</b> <span class="soft small">target ${esc(qty(kr.to, kr.unit))}</span></span><b class="num">${pct(p)}</b></div>
      <div class="bar"><b data-bar="k-${kr.id}" data-p="${p}" style="width:${p * 100}%"></b>${!done && ex > 0 && ex < 1 ? `<i style="left:${ex * 100}%"></i>` : ''}</div>`}
      ${kr.targets.length && !done ? `<ul class="tlist">${kr.targets.map(t => `<li>${t.kind === 'habit' ? esc(t.title) + ', ' : ''}${esc(targetQty(kr, t, L.amountAt(t, now)))} ${EVERY[t.cadence]}</li>`).join('')}</ul>` : ''}
      ${done ? '' : kr.type === 'done' ? `<button class="btn quiet" data-act="finish" data-id="${kr.id}">Tandai selesai</button>` : `<button class="btn quiet" data-act="logKr" data-id="${kr.id}">Catat progres</button>`}
      ${logs.length ? `<details data-keep="${kr.id}"><summary>Riwayat (${logs.length})</summary>${logs.slice(0, 30).map(l => `<div class="log"><span>${esc(label(l))}</span><span class="soft">${dShort(l.date)}</span><button class="icon soft" data-act="delLog" data-id="${l.id}" aria-label="Hapus catatan ${dShort(l.date)}">${icon('trash', 19)}</button></div>`).join('')}</details>` : ''}
    </article>`;
  }

  function pageDream(id) {
    const d = findDream(id), now = L.today();
    if (!d) return pageDreams();
    const p = L.dreamProgress(d, state.logs), notes = state.notes.filter(n => n.dream === d.id);
    return `<header class="top"><a class="icon glass" href="#impian" aria-label="Kembali ke Impian" style="color:inherit">${icon('back')}</a><div></div><button class="btn quiet" data-act="editDream" data-id="${d.id}">Ubah</button></header>
      <div class="cols"><section style="gap:16px">
        <div style="display:flex;gap:14px;align-items:center;${col(d.color)}"><span class="orb" data-share="orb-${d.id}" aria-hidden="true">${esc(d.icon)}</span><h1 data-share="name-${d.id}">${esc(d.title)}</h1></div>
        ${d.why ? `<p class="soft">${esc(d.why)}</p>` : ''}
        ${rise(p, p >= 1 ? 'Kamu berhasil!' : PACE[L.pace(p, d, now)], `<span>Tenggat ${dShort(d.end)} ${d.end.slice(0, 4)}</span><span>${p >= 1 ? 'Selesai' : daysLeft(d, now)}</span>`, d.color, 'd-' + d.id, 'box-' + d.id)}
        ${p < 1 && now > d.end ? `<div class="card glass"><p><b>Tenggatnya sudah lewat, dan itu nggak apa-apa.</b> Pilih tanggal baru supaya targetmu dihitung ulang.</p><button class="link" data-act="editDream" data-id="${d.id}">Atur tenggat baru</button></div>` : ''}
        <button class="btn quiet" data-act="newNote" data-dream="${d.id}">Tulis catatan${notes.length ? ` (${notes.length} tersimpan)` : ''}</button>
      </section>
      <section style="gap:14px"><h2>Key Results</h2>${d.krs.map(k => krCard(d, k, now)).join('')}
        <p class="small soft">Garis kecil di batang progres menunjukkan posisi ideal hari ini.</p></section></div>`;
  }

  function pageEval() {
    const now = L.today(), pend = L.pendingReviews(state, now), rate = L.hitRate(state, now, 30), st = L.streak(state.logs, now);
    if (!state.dreams.length) return `${header('Evaluasi', '')}<div class="card glass empty"><h2>Belum ada yang dievaluasi</h2><p class="soft">Setelah punya impian dan target, perkembanganmu muncul di sini.</p><button class="btn" data-act="newDream">Tulis impian</button></div>`;
    const first = L.addDays(L.period('weekly', now).start, -28), count = {};
    state.logs.forEach(l => { if (l.amount > 0) count[l.date] = (count[l.date] || 0) + 1; });
    const trace = Array.from({ length: 35 }, (_, i) => {
      const s = L.addDays(first, i), n = count[s] || 0;
      return `<b class="l${Math.min(3, n)} ${s === now ? 'now' : ''} ${s > now ? 'off' : ''}" title="${dShort(s)}: ${n} catatan">${Number(s.slice(8))}</b>`;
    }).join('');
    const rows = [];
    L.eachTarget(state.dreams, (dream, kr, t) => {
      if (L.krProgress(kr, state.logs) >= 1) return;
      const ps = L.closedPeriods(dream, kr, t, state.logs, now, 6).reverse(), cur = L.targetNow(kr, t, state.logs, now);
      const dot = (p, c) => `<span class="${p.hit ? 'y' : ''} ${c}" style="--p:${p.ratio * 100}" role="img" aria-label="${dShort(p.start)}: ${esc(targetQty(kr, t, p.got))} dari ${esc(targetQty(kr, t, p.amount))}" title="${dShort(p.start)}: ${esc(targetQty(kr, t, p.got))} dari ${esc(targetQty(kr, t, p.amount))}">${p.hit ? icon('check', 16) : ''}</span>`;
      rows.push(`<div style="padding:14px 0;display:grid;gap:9px;${col(dream.color)}"><div class="split"><h3>${esc(targetName(kr, t))}</h3><span class="small soft">${CAD[t.cadence]}</span></div><div class="dots">${ps.map(p => dot(p, '')).join('')}${dot(cur, 'cur')}</div></div>`);
    });
    const share = rate.all ? rate.hit / rate.all : 0;
    const word = !rate.all ? 'Hasilnya muncul setelah periode pertamamu selesai.' : share >= .8 ? 'Konsisten banget. Pertahankan, dan jangan lupa istirahat.' : share >= .5 ? 'Lebih banyak yang tercapai daripada terlewat. Lanjut!' : 'Lagi berat ya? Coba kecilkan targetnya supaya bisa jalan lagi.';
    return `${header('Evaluasi', 'Lihat ke belakang sebentar, lalu lanjut')}
      ${pend.length ? `<section><h2>Yang perlu dilihat lagi</h2><div class="dreams">${pend.map(r => `<div class="card glass kr" data-flip="${esc(r.key)}" style="${col(r.dream.color)}"><div><h3>${esc(targetName(r.kr, r.target))}</h3><p class="small soft">${r.hits != null ? `Minggu ${dShort(r.start)} sampai ${dShort(r.end)}: tercapai ${r.hits} dari ${r.of} hari` : `${dShort(r.start)} sampai ${dShort(r.end)}: ${esc(targetQty(r.kr, r.target, r.got))} dari ${esc(targetQty(r.kr, r.target, r.amount))}`}</p></div><button class="btn" data-act="review" data-key="${esc(r.key)}">Evaluasi target ini</button></div>`).join('')}</div></section>` : ''}
      <div class="cols"><div style="display:grid;gap:22px;align-content:start">
        <section><h2>30 hari terakhir</h2><div class="card glass kr"><p>${rate.all ? `<b class="num" style="font:700 34px/1 var(--round)">${rate.hit}</b> dari ${rate.all} target tercapai. ` : ''}${word}</p>
          <div class="trace"><span>Sen</span><span>Sel</span><span>Rab</span><span>Kam</span><span>Jum</span><span>Sab</span><span>Min</span>${trace}</div>
          <p class="small soft">Makin pekat warnanya, makin banyak yang kamu catat hari itu.${st ? ` Sekarang ${st} hari berturut-turut.` : ''}</p></div></section>
        ${rows.length ? `<section><h2>Ritme tiap target</h2><div class="list glass">${rows.join('')}</div><p class="small soft">Centang berarti tercapai. Lingkaran putus-putus adalah periode yang sedang berjalan.</p></section>` : ''}
      </div><div style="display:grid;gap:22px;align-content:start">
        <section><h2>Penghargaan</h2><div class="card glass badges">${L.BADGES.map(b => `<div class="${state.badges[b.id] ? 'got' : ''}"><span class="medal">${icon(state.badges[b.id] ? 'check' : 'dream', 26)}</span><b>${b.name}</b><span class="soft">${state.badges[b.id] ? dShort(state.badges[b.id]) : b.how}</span></div>`).join('')}</div></section>
        ${state.reviews.length ? `<section><h2>Evaluasi sebelumnya</h2><div class="list glass">${state.reviews.slice(-8).reverse().map(r => `<div style="padding:13px 0"><h3>${esc(r.name)}</h3><p class="small soft">${dShort(r.date)}. ${esc((r.why || []).join(', '))}${r.why && r.why.length ? '. ' : ''}${esc(r.next || '')}</p></div>`).join('')}</div></section>` : ''}
      </div></div>`;
  }

  let noteFilter = '', noteQuery = '';
  function noteList() {
    const q = noteQuery.toLowerCase();
    const list = state.notes.filter(n => (!noteFilter || n.type === noteFilter) && n.text.toLowerCase().includes(q)).sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
    if (!list.length) return `<div class="card glass empty"><h2>${state.notes.length ? 'Nggak ketemu' : 'Ruang ceritamu'}</h2><p class="soft">${state.notes.length ? 'Coba kata lain atau pilih Semua.' : 'Tulis apa pun: pelajaran hari ini, keluh kesah, atau hal kecil yang bikin senang. Hanya tersimpan di perangkatmu.'}</p><button class="btn" data-act="newNote">Tulis catatan</button></div>`;
    return `<div class="notes">${list.map(n => {
      const m = MOODS.find(m => m[0] === n.mood), d = n.dream && findDream(n.dream);
      return `<button class="note card glass" data-flip="${esc(n.id)}" data-act="editNote" data-id="${esc(n.id)}"><span class="split" style="align-items:center"><span class="small soft">${dLong(n.date)}</span>${m ? `<span class="mood" role="img" aria-label="${m[2]}">${m[1]}</span>` : ''}</span><p>${esc(n.text)}</p><span class="small soft">${TYPES[n.type] || 'Catatan'}${d ? ' untuk ' + esc(d.title) : ''}</span></button>`;
    }).join('')}</div>`;
  }
  const pageNotes = () => `${header('Catatan', 'Tempat cerita dan belajar dari perjalananmu', addBtn('newNote', 'Tulis catatan'))}
    ${state.notes.length ? `<section style="gap:12px"><input id="noteSearch" type="search" aria-label="Cari catatan" placeholder="Cari catatan" value="${esc(noteQuery)}">
    <div class="chips">${[['', 'Semua'], ...Object.entries(TYPES)].map(([k, v]) => `<button class="chip" data-act="filter" data-id="${k}" aria-pressed="${noteFilter === k}">${v}</button>`).join('')}</div></section>` : ''}
    <div id="noteList">${noteList()}</div>`;

  // ---------- Navigasi ----------
  const TABS = [['beranda', 'Beranda', 'home'], ['impian', 'Impian', 'dream'], ['evaluasi', 'Evaluasi', 'eval'], ['catatan', 'Catatan', 'note']];
  const route = () => location.hash.slice(1) || 'beranda';
  const nav = $('#tabs');
  nav.innerHTML = '<b class="blob" aria-hidden="true"></b>' + TABS.map(([id, name, ic]) => `<a href="#${id}" draggable="false">${icon(ic, 23)}${name}${id === 'evaluasi' ? '<i role="img" hidden></i>' : ''}</a>`).join('');
  const slideTab = M.tabs(nav, i => go(TABS[i][0]));

  let shownRoute = null, listScroll = 0, plainNav = false;
  function render() {
    const r = route(), prev = shownRoute, moved = prev !== null && prev !== r;
    const tabOf = x => x.startsWith('impian') ? 1 : Math.max(0, TABS.findIndex(t => t[0] === x));
    const tab = tabOf(r), inDetail = r.startsWith('impian-'), wasDetail = !!prev && prev.startsWith('impian-');
    const was = prev === null || plainNav ? null : M.before(view, moved);
    if (prev === 'impian' && moved) listScroll = scrollY;
    const html = inDetail ? pageDream(r.slice(7)) : [pageHome, pageDreams, pageEval, pageNotes][tab]();
    if (prev === null || moved) view.innerHTML = html;
    else { const t = document.createElement('template'); t.innerHTML = html; M.patch(view, t.content); }
    if (moved) scrollTo(0, r === 'impian' && wasDetail ? listScroll : 0);
    shownRoute = r;

    const pend = L.pendingReviews(state, L.today()).length, dot = $('i', nav);
    dot.hidden = !pend; dot.setAttribute('aria-label', pend + ' perlu dievaluasi');
    nav.querySelectorAll('a').forEach((a, i) => { if (i === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    if (prev === null || moved) slideTab(tab, prev === null);

    const kind = prev === null ? 'first' : !moved ? '' : inDetail ? 'in' : wasDetail && tab === 1 ? 'out' : 'side';
    M.after(view, was, kind, moved ? Math.sign(tab - tabOf(prev)) || 1 : 0);
    moveValues();
  }
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  // Geser-kembali di iPhone sudah punya animasi sendiri, jadi jangan dianimasikan dua kali.
  addEventListener('popstate', e => { plainNav = !!e.hasUAVisualTransition; });
  /** Pindah halaman. Menu saling menggantikan, jadi tombol back dari menu mana pun langsung keluar.
   *  Hanya halaman detail impian yang menambah langkah, supaya back kembali ke daftar dulu. */
  let waiting = null;
  const isDeep = () => !!(history.state && history.state.deep);
  function go(id, then) {
    if (id.startsWith('impian-')) {
      if (isDeep()) location.replace('#' + id); else location.hash = id;
      try { history.replaceState({ deep: true }, ''); } catch (e) { /* tidak apa-apa, back tetap jalan */ }
    } else if (isDeep()) {
      waiting = { id, then }; history.back(); setTimeout(arrive, 500, waiting); return;
    } else if (id !== route()) location.replace('#' + id);
    if (then) then();
  }
  function arrive(w) {
    if (!w || waiting !== w) return;
    waiting = null;
    if (route() !== w.id) location.replace('#' + w.id);
    if (w.then) w.then(); else if (route() !== shownRoute) render();
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault(); go(a.getAttribute('href').slice(1));
  });
  addEventListener('hashchange', () => {
    if (waiting) return arrive(waiting);
    if (route() !== shownRoute) { render(); view.focus({ preventScroll: true }); }
    plainNav = false;
  });

  // ---------- Lembar isian ----------
  let onSubmit = null, dirty = false, slideDir = 0;
  function openSheet(title, body, submitLabel, handler, extra = '') {
    const oldHeight = sheet.open ? sheet.getBoundingClientRect().height : 0;
    sheet.innerHTML = `<form novalidate><div class="bar-top"><h2>${esc(title)}</h2><button type="button" class="icon" data-act="close" aria-label="Tutup">${icon('close')}</button></div>${body}<p class="err" role="alert"></p><div class="actions">${extra}<button class="btn" type="submit">${esc(submitLabel)}</button></div></form>`;
    onSubmit = handler;
    if (!sheet.open) { dirty = false; sheet.showModal(); sheet.scrollTop = 0; M.open(sheet); }
    else { sheet.scrollTop = 0; M.step(sheet, oldHeight, slideDir); }
    slideDir = 0;
  }
  function closeSheet(force) {
    if (dirty && !force) return ask('Tutup tanpa menyimpan?', 'Yang sudah kamu ketik akan hilang.', 'Tutup', () => closeSheet(true));
    dirty = false; M.close(sheet);
  }
  function fail(msg, field) { $('.err', sheet).textContent = msg; const el = field && $(field, sheet); if (el) el.focus(); return false; }
  sheet.addEventListener('cancel', e => { if (e.target !== sheet) return; e.preventDefault(); closeSheet(); });
  [askBox, cheerBox].forEach(d => d.addEventListener('cancel', e => { e.preventDefault(); M.close(d); }));
  sheet.addEventListener('click', e => { if (e.target === sheet) closeSheet(); });
  sheet.addEventListener('submit', e => { e.preventDefault(); $('.err', sheet).textContent = ''; if (onSubmit) onSubmit(new FormData(e.target)); });
  sheet.addEventListener('input', () => { dirty = true; });

  // Catat progres
  function logSheet(dream, kr, target) {
    const now = L.today(), down = L.krDown(kr), left = L.krLeft(kr, state.logs);
    const tr = target && L.targetNow(kr, target, state.logs, now), need = tr ? L.round(tr.amount - tr.got) : 0;
    const chips = [...new Set([tr && need > 0 ? Math.min(need, left) : 0, left].filter(n => n > 0))];
    openSheet('Catat progres', `
      <div><h3>${esc(kr.title)}</h3><p class="soft small">Sekarang ${esc(qty(L.krNow(kr, state.logs), kr.unit))}, target ${esc(qty(kr.to, kr.unit))}</p></div>
      <label class="f"><span>${down ? 'Berkurang berapa?' : 'Tambah berapa?'}${kr.unit ? ` (${esc(kr.unit)})` : ''}</span><input name="amount" data-num inputmode="decimal" autocomplete="off" placeholder="0"></label>
      <div class="chips">${chips.map((n, i) => `<button type="button" class="chip" data-act="fill" data-n="${n}">${chips.length > 1 && i === 0 ? 'Sisa target ini' : 'Semua sisa'}: ${esc(qty(n, kr.unit))}</button>`).join('')}</div>
      <label class="f"><span>Tanggal</span><input type="date" name="date" value="${now}" max="${now}"></label>`,
      'Simpan progres', f => {
        const n = L.parseNum(f.get('amount')), date = f.get('date');
        if (!Number.isFinite(n) || n === 0) return fail('Isi jumlahnya dengan angka, misalnya 10 atau 2,5.', '[name=amount]');
        if (!date || date > now) return fail('Pilih tanggal hari ini atau sebelumnya.', '[name=date]');
        closeSheet(true); addLog(dream, kr, target, date, n);
      });
    // Di layar sentuh keyboard baru muncul saat kolomnya diketuk, supaya jendela tidak terdorong saat terbuka.
    if (matchMedia('(pointer: coarse)').matches) return;
    const field = $('[name=amount]', sheet);
    setTimeout(() => { if (sheet.open && field.isConnected && !/INPUT|SELECT/.test(document.activeElement.nodeName)) field.focus({ preventScroll: true }); }, 380);
  }

  // Catatan
  const PROMPTS = ['Apa yang lagi kamu pikirin?', 'Apa yang kamu pelajari hari ini?', 'Hal kecil apa yang bikin kamu senang?', 'Apa yang bikin berat minggu ini?', 'Kalau diulang, apa yang mau kamu lakukan beda?'];
  function noteSheet(note, dreamId) {
    const n = note || { text: '', type: noteFilter || 'curhat', mood: 0, dream: dreamId || '', date: L.today() };
    openSheet(note ? 'Ubah catatan' : 'Catatan baru', `
      <fieldset><legend>Perasaanmu</legend><div class="pick">${MOODS.map(m => `<label title="${m[2]}"><input type="radio" name="mood" value="${m[0]}" aria-label="${m[2]}" ${n.mood === m[0] ? 'checked' : ''}>${m[1]}</label>`).join('')}</div></fieldset>
      <label class="f"><span>Ceritamu</span><textarea name="text" rows="7" placeholder="${pickOne(PROMPTS)}">${esc(n.text)}</textarea></label>
      <fieldset><legend>Jenis</legend><div class="chips">${Object.entries(TYPES).map(([k, v]) => `<label class="chip"><input type="radio" name="type" value="${k}" ${n.type === k ? 'checked' : ''}>${v}</label>`).join('')}</div></fieldset>
      ${state.dreams.length ? `<label class="f"><span>Terkait impian</span><select name="dream"><option value="">Tidak terkait</option>${state.dreams.map(d => `<option value="${d.id}" ${n.dream === d.id ? 'selected' : ''}>${esc(d.title)}</option>`).join('')}</select></label>` : ''}`,
      'Simpan catatan', f => {
        const text = f.get('text').trim();
        if (!text) return fail('Tulis ceritamu dulu, satu kalimat juga cukup.', 'textarea');
        const data = { text, type: f.get('type'), mood: Number(f.get('mood')) || 0, dream: f.get('dream') || '' };
        if (note) Object.assign(note, data); else state.notes.push({ id: S.uid(), date: L.today(), ...data });
        closeSheet(true);
        const fresh = commit();
        toast(data.mood === 1 ? 'Makasih sudah cerita. Kalau rasanya terlalu berat, hubungi orang yang kamu percaya, ya.' : badgeText(fresh) || 'Catatan tersimpan');
      }, note ? `<button type="button" class="btn danger" data-act="delNote" data-id="${esc(note.id)}">Hapus</button>` : '');
  }

  // Evaluasi target
  const BLOCKS = {
    'Waktunya kurang': 'Coba pilih satu jam tetap yang paling tenang, walau cuma 10 menit.',
    'Targetnya ketinggian': 'Kecilkan dulu sampai terasa gampang. Naikkan lagi kalau sudah rutin.',
    'Sering lupa': 'Tempelkan ke kebiasaan yang sudah ada, misalnya setelah gosok gigi atau makan siang.',
    'Lagi capek': 'Istirahat juga bagian dari proses. Versi kecil dari targetmu tetap dihitung.',
    'Ada hal tak terduga': 'Itu di luar kendalimu. Lanjut saja tanpa perlu menebus yang kemarin.',
    'Prioritasku berubah': 'Wajar. Cek lagi apakah impian ini masih kamu mau, dan ubah KR-nya kalau perlu.'
  };
  function reviewSheet(r) {
    const { dream, kr, target: t } = r, now = L.today(), amount = L.amountAt(t, now), isKr = t.kind === 'kr';
    const whole = !isKr || Number.isInteger(kr.from) && Number.isInteger(kr.to);
    const lower = Math.min(amount, L.niceCeil(Math.max(r.avg, amount * .5), whole)), need = isKr ? L.suggest(kr, state.logs, t.cadence, now, dream.end) : 0;
    const finish = n => {
      if (!isKr || !n) return '';
      const k = Math.ceil(L.krLeft(kr, state.logs) / n), d = t.cadence === 'monthly' ? L.addMonths(now, Math.min(k, 1200)) : L.addDays(now, Math.min(36500, k * (t.cadence === 'weekly' ? 7 : 1)));
      return `Perkiraan selesai ${dateFmt(d, { month: 'long', year: 'numeric' })}${d > dream.end ? ', lewat dari tenggat' : ''}.`;
    };
    const opts = [['keep', `Tetap ${targetQty(kr, t, amount)}`, finish(amount), amount]];
    if (lower < amount) opts.push(['low', `Ringankan jadi ${targetQty(kr, t, lower)}`, finish(lower), lower]);
    if (need > amount && now <= dream.end) opts.push(['up', `Kejar dengan ${targetQty(kr, t, need)}`, finish(need), need]);
    openSheet('Evaluasi target', `
      <div><h3>${esc(targetName(kr, t))}</h3><p class="soft">${r.hits != null ? `Tercapai ${r.hits} dari ${r.of} hari minggu lalu.` : `Terkumpul ${esc(targetQty(kr, t, r.got))} dari ${esc(targetQty(kr, t, r.amount))}.`} Nggak apa-apa, yuk lihat sebabnya.</p></div>
      <fieldset><legend>Apa yang menghambat?</legend><div class="chips">${Object.keys(BLOCKS).map(b => `<label class="chip"><input type="checkbox" name="why" value="${b}">${b}</label>`).join('')}</div><div id="tips" class="small" aria-live="polite" style="display:grid;gap:6px"></div></fieldset>
      <label class="f"><span>Pelajaran yang kamu dapat (boleh kosong)</span><textarea name="lesson" placeholder="Misalnya: kalau ditunda ke malam, pasti nggak jadi"></textarea></label>
      <fieldset><legend>Target ${EVERY[t.cadence]} selanjutnya</legend>${opts.map((o, i) => `<label class="opt"><input type="radio" name="next" value="${i}" ${i ? '' : 'checked'}><span>${esc(o[1])}<br><span class="small soft">${o[2]}</span></span></label>`).join('')}</fieldset>`,
      'Simpan evaluasi', f => {
        const o = opts[Number(f.get('next')) || 0], lesson = f.get('lesson').trim();
        if (o[3] !== amount) setAmount(t, o[3], now);
        state.reviews.push({ key: r.key, date: now, name: targetName(kr, t), why: f.getAll('why'), next: o[1] + ' ' + EVERY[t.cadence] });
        if (lesson) state.notes.push({ id: S.uid(), date: now, type: 'lesson', mood: 0, dream: dream.id, text: lesson });
        closeSheet(true);
        const fresh = commit();
        toast(badgeText(fresh) || (lesson ? 'Evaluasi tersimpan. Pelajarannya ada di Catatan.' : 'Evaluasi tersimpan. Semangat lagi!'));
      });
  }
  sheet.addEventListener('change', e => {
    if (e.target.name === 'why') $('#tips').innerHTML = [...sheet.querySelectorAll('[name=why]:checked')].map(i => `<p>${BLOCKS[i.value]}</p>`).join('');
  });

  function setAmount(t, amount, now) {
    t.hist = t.hist.filter(h => h.from < now);
    t.hist.push({ from: now, amount });
  }

  // Impian: 3 langkah
  let draft, step;
  const newKr = () => ({ id: S.uid(), title: '', type: 'number', unit: '', from: '0', to: '', targets: [] });
  function dreamSheet(d) {
    const now = L.today();
    step = 1;
    draft = d ? { ...d, krs: d.krs.map(k => ({ ...k, from: plain(k.from), to: plain(k.to), targets: k.targets.map(t => ({ ...t, amount: plain(L.amountAt(t, now)), was: t })) })) }
      : { id: '', title: '', why: '', icon: '🌟', color: COLORS[state.dreams.length % 6], start: now, end: L.addMonths(now, 12), krs: [newKr()] };
    drawStep();
  }
  const numKr = k => ({ ...k, from: k.type === 'done' ? 0 : L.parseNum(k.from), to: k.type === 'done' ? 1 : L.parseNum(k.to) });
  const seg = (name, value, items, attrs) => `<div class="seg" data-seg="${name}" style="--n:${items.length}"><i aria-hidden="true"></i>${items.map(([v, l]) => `<label><input type="radio" name="${name}" value="${v}" ${v === value ? 'checked' : ''} ${attrs}>${l}</label>`).join('')}</div>`;

  function drawStep() {
    const d = draft, now = L.today(), back = step > 1 ? '<button type="button" class="btn quiet" data-act="stepBack">Kembali</button>' : d.id ? `<button type="button" class="btn danger" data-act="delDream" data-id="${d.id}">Hapus</button>` : '';
    const dots = `<div class="steps" role="img" aria-label="Langkah ${step} dari 3">${[1, 2, 3].map(i => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</div>`;
    if (step === 1) openSheet('Impian besarmu', `${dots}
      <label class="f"><span>Apa impianmu?</span><textarea name="title" data-d="title" rows="2" maxlength="120" placeholder="Misalnya: Punya rumah sendiri">${esc(d.title)}</textarea></label>
      <label class="f"><span>Kenapa ini penting buatmu? (boleh kosong)</span><textarea data-d="why" rows="2" placeholder="Alasan ini jadi pengingat waktu kamu lagi capek">${esc(d.why)}</textarea></label>
      <label class="f"><span>Ingin tercapai kapan?</span><input type="date" name="end" data-d="end" value="${d.end}" min="${L.addDays(now, 1)}"></label>
      <fieldset><legend>Ikon</legend><div class="pick">${EMOJI.map(e => `<label><input type="radio" name="icon" data-d="icon" value="${e}" ${e === d.icon ? 'checked' : ''}>${e}</label>`).join('')}</div></fieldset>
      <fieldset><legend>Warna</legend><div class="pick">${COLORS.map(c => `<label class="sw" style="${col(c)}"><input type="radio" name="color" data-d="color" value="${c}" aria-label="${COLOR_NAMES[c]}" ${c === d.color ? 'checked' : ''}></label>`).join('')}</div></fieldset>`, 'Lanjut ke Key Result', nextStep, back);

    if (step === 2) openSheet('Key Result', `${dots}
      <p class="soft">Apa tandanya "${esc(d.title)}" sudah tercapai? Tulis 2 sampai 5 hasil yang bisa diukur.</p>
      ${d.krs.map((k, i) => `<div class="box"><div class="split" style="align-items:center"><h3>KR ${i + 1}</h3>${d.krs.length > 1 ? `<button type="button" class="icon soft" data-act="rmKr" data-i="${i}" aria-label="Hapus KR ${i + 1}">${icon('trash', 21)}</button>` : ''}</div>
        <label class="f"><span>Hasil yang ingin dicapai</span><input id="kt${i}" data-k="${i}" data-p="title" maxlength="100" value="${esc(k.title)}" placeholder="${['Uang muka terkumpul', 'Survei rumah selesai', 'Skor kredit bersih'][i % 3]}"></label>
        ${seg('type' + i, k.type, [['number', 'Pakai angka'], ['done', 'Selesai atau belum']], `data-k="${i}" data-p="type"`)}
        ${k.type === 'number' ? `<div class="pair"><label class="f"><span>Dari</span><input data-num data-k="${i}" data-p="from" inputmode="decimal" value="${esc(k.from)}"></label><label class="f"><span>Ke</span><input id="kn${i}" data-num data-k="${i}" data-p="to" inputmode="decimal" value="${esc(k.to)}" placeholder="100"></label></div><label class="f"><span>Satuan</span><input data-k="${i}" data-p="unit" maxlength="16" value="${esc(k.unit)}" placeholder="Rp, buku, km, kg"></label>` : ''}</div>`).join('')}
      ${d.krs.length < 5 ? '<button type="button" class="btn quiet" data-act="addKr">Tambah KR</button>' : ''}`, 'Lanjut ke target', nextStep, back);

    if (step === 3) openSheet('Target berkala', `${dots}
      <p class="soft">Angka ini dihitung supaya KR-mu selesai sebelum ${dLong(d.end)}. Ubah sesukamu.</p>
      ${d.krs.map((k, i) => { const nk = numKr(k); return `<div class="box"><div><h3>${esc(k.title)}</h3>${k.type === 'number' ? `<p class="small soft">Sisa ${esc(qty(L.krLeft(nk, state.logs), k.unit))}</p>` : ''}</div>
        ${k.targets.map((t, j) => `<fieldset style="gap:10px;padding-top:12px;border-top:1px solid var(--line)"><legend class="sr" style="float:left;width:100%;margin:0"><span class="split" style="align-items:center">${t.kind === 'habit' ? 'Kebiasaan' : 'Target angka'}<button type="button" class="icon soft" data-act="rmTarget" data-i="${i}" data-j="${j}" aria-label="Hapus target">${icon('trash', 20)}</button></span></legend>
          ${t.kind === 'habit' ? `<input id="h${i}_${j}" aria-label="Nama kebiasaan" data-k="${i}" data-t="${j}" data-p="title" maxlength="80" value="${esc(t.title)}" placeholder="Misalnya: Lari pagi 20 menit">` : ''}
          ${seg(`c${i}_${j}`, t.cadence, L.CADENCES.map(c => [c, CAD[c]]), `data-k="${i}" data-t="${j}" data-p="cadence"`)}
          <label class="f"><span>${t.kind === 'habit' ? 'Berapa kali' : `Jumlah${k.unit ? ` (${esc(k.unit)})` : ''}`} ${EVERY[t.cadence]}</span><input id="a${i}_${j}" data-num data-k="${i}" data-t="${j}" data-p="amount" inputmode="decimal" value="${esc(t.amount)}"></label></fieldset>`).join('')}
        <div class="chips">${k.type === 'number' ? `<button type="button" class="chip" data-act="addTarget" data-i="${i}" data-kind="kr">Tambah target angka</button>` : ''}<button type="button" class="chip" data-act="addTarget" data-i="${i}" data-kind="habit">Tambah kebiasaan</button></div></div>`; }).join('')}`, 'Simpan impian', nextStep, back);
  }

  function makeTarget(k, kind, cadence) {
    const nk = numKr(k), now = L.today();
    if (kind === 'habit') return { id: S.uid(), kind, title: '', cadence: cadence || 'weekly', amount: '3' };
    const used = k.targets.filter(t => t.kind === 'kr').map(t => t.cadence);
    const best = isRp(k.unit) ? 'monthly' : L.suggestCadence(nk, state.logs, now, draft.end);
    const c = cadence || [best, 'weekly', 'monthly', 'daily'].find(c => !used.includes(c)) || best;
    return { id: S.uid(), kind, title: '', cadence: c, amount: plain(L.suggest(nk, state.logs, c, now, draft.end)), auto: true };
  }

  function nextStep() {
    const d = draft, now = L.today();
    if (step === 1) {
      d.title = d.title.trim();
      if (!d.title) return fail('Tulis impianmu dulu.', '[name=title]');
      if (!d.end || d.end <= now) return fail('Pilih tanggal setelah hari ini.', '[name=end]');
      step = 2; slideDir = 1; return drawStep();
    }
    if (step === 2) {
      for (let i = 0; i < d.krs.length; i++) {
        const k = d.krs[i], n = numKr(k);
        if (!k.title.trim()) return fail(`Isi hasil yang ingin dicapai di KR ${i + 1}.`, '#kt' + i);
        if (k.type === 'number' && !(Number.isFinite(n.from) && Number.isFinite(n.to))) return fail(`Isi angka "Dari" dan "Ke" di KR ${i + 1}.`, '#kn' + i);
        if (n.from === n.to) return fail(`Angka "Dari" dan "Ke" di KR ${i + 1} masih sama.`, '#kn' + i);
      }
      d.krs.forEach(k => {
        if (k.type === 'done') k.targets = k.targets.filter(t => t.kind === 'habit');
        // Angka saran ikut menyesuaikan kalau KR atau tenggatnya berubah.
        k.targets = k.targets.map(t => t.auto ? { ...makeTarget(k, 'kr', t.cadence), id: t.id } : t);
        if (k.type === 'number' && !k.targets.length && !k.seen && L.krLeft(numKr(k), state.logs) > 0) k.targets.push(makeTarget(k, 'kr'));
        k.seen = true;
      });
      step = 3; slideDir = 1; return drawStep();
    }
    for (let i = 0; i < d.krs.length; i++) for (let j = 0; j < d.krs[i].targets.length; j++) {
      const t = d.krs[i].targets[j];
      if (t.kind === 'habit' && !t.title.trim()) return fail('Beri nama kebiasaannya.', `#h${i}_${j}`);
      if (!(L.parseNum(t.amount) > 0)) return fail('Jumlah target harus lebih dari 0.', `#a${i}_${j}`);
    }
    const krs = d.krs.map(k => {
      const n = numKr(k);
      return { id: k.id, title: k.title.trim(), type: k.type, unit: k.type === 'done' ? '' : k.unit.trim(), from: n.from, to: n.to, targets: k.targets.map(t => {
        const amount = L.parseNum(t.amount), old = t.was;
        const out = { id: t.id, kind: t.kind, title: t.title.trim(), cadence: t.cadence };
        if (!old || old.cadence !== t.cadence) return { ...out, created: now, hist: [{ from: now, amount }] };
        out.created = old.created; out.hist = old.hist.slice();
        if (amount !== L.amountAt(old, now)) setAmount(out, amount, now);
        return out;
      }) };
    });
    const saved = { id: d.id || S.uid(), title: d.title, why: d.why.trim(), icon: d.icon, color: d.color, start: d.start, end: d.end, krs };
    const at = state.dreams.findIndex(x => x.id === saved.id);
    if (at < 0) state.dreams.push(saved); else state.dreams[at] = saved;
    dropOrphans();
    closeSheet(true);
    const fresh = commit();
    if (at < 0) { go('impian-' + saved.id); cheer(saved.icon, 'Impianmu sudah punya jalan', `Mulai dari yang paling kecil dulu. Target pertamamu menunggu di Beranda. ${badgeText(fresh)}`); }
    else toast('Perubahan tersimpan');
  }
  function dropOrphans() {
    const refs = new Set(state.dreams.flatMap(d => d.krs.flatMap(k => [k.id, ...k.targets.map(t => t.id)])));
    state.logs = state.logs.filter(l => refs.has(l.ref));
  }

  // Isian wizard masuk ke draft
  sheet.addEventListener('input', e => {
    const x = e.target.dataset;
    if (x.d) draft[x.d] = e.target.value;
    else if (x.t) { const t = draft.krs[x.k].targets[x.t]; t[x.p] = e.target.value; if (x.p === 'amount') t.auto = false; }
    else if (x.k) draft.krs[x.k][x.p] = e.target.value;
    if (x.p === 'type' || x.p === 'cadence') {
      if (x.p === 'cadence') {
        const k = draft.krs[x.k], t = k.targets[x.t];
        if (t.kind === 'kr') { t.amount = makeTarget(k, 'kr', t.cadence).amount; t.auto = true; }
      }
      redraw(`[name="${e.target.name}"]:checked`);
    }
  });
  const thumbAt = new Map(); // posisi pilihan sebelum diganti
  sheet.addEventListener('pointerdown', e => rememberSeg(e.target)); sheet.addEventListener('keydown', e => rememberSeg(e.target));
  function rememberSeg(el) {
    const seg = el.closest('.seg'); if (!seg) return;
    thumbAt.clear(); thumbAt.set(seg.dataset.seg, [...seg.querySelectorAll('input')].findIndex(i => i.checked));
  }
  function redraw(focus) {
    const y = sheet.scrollTop, picked = seg => [...seg.querySelectorAll('input')].findIndex(i => i.checked);
    const old = new Map([...sheet.querySelectorAll('.seg')].map(x => [x.dataset.seg, thumbAt.get(x.dataset.seg) ?? picked(x)]));
    const boxes = sheet.querySelectorAll('.box').length, parts = sheet.querySelectorAll('.box fieldset').length;
    drawStep(); sheet.scrollTop = y;
    sheet.querySelectorAll('.seg').forEach(x => { const a = old.get(x.dataset.seg), b = picked(x); if (a >= 0 && a !== b) M.slide($('i', x), a, b); });
    thumbAt.clear();
    if (sheet.querySelectorAll('.box').length > boxes) M.enter([[...sheet.querySelectorAll('.box')].pop()], 'scale(.8)');
    else if (focus && focus[1] === 'h' && sheet.querySelectorAll('.box fieldset').length > parts) M.enter([$(focus, sheet).closest('fieldset')], 'scale(.85)');
    const el = focus && $(focus, sheet); if (el) el.focus({ preventScroll: true });
  }
  // Rapikan angka jadi 1.500.000 setelah selesai mengetik
  sheet.addEventListener('focusout', e => {
    if (!('num' in e.target.dataset)) return;
    const n = L.parseNum(e.target.value);
    if (Number.isFinite(n)) e.target.value = plain(n);
  });

  // Pengaturan
  function settingsSheet() {
    openSheet('Pengaturan', `
      <label class="f"><span>Nama panggilan</span><input name="name" maxlength="30" autocomplete="given-name" value="${esc(state.name)}" placeholder="Mau dipanggil apa?"></label>
      <fieldset><legend>Tampilan</legend>${seg('theme', state.theme, [['auto', 'Ikut perangkat'], ['light', 'Terang'], ['dark', 'Gelap']], '')}</fieldset>
      ${canRemind ? `<fieldset><legend>Pengingat harian</legend>${seg('remind', remindSet().on ? 'on' : 'off', [['off', 'Mati'], ['on', 'Nyala']], '')}
        <label class="f"><span>Jam</span><input type="time" name="remindTime" value="${remindSet().time}"></label>
        <button type="button" class="btn quiet" data-act="testNotif">Coba notifikasi</button></fieldset>` : ''}
      <fieldset><legend>Data kamu</legend><p class="small soft">Impian dan curhatmu hanya tersimpan di perangkat ini. Unduh cadangan sesekali supaya aman saat ganti HP, menghapus aplikasi, atau membersihkan browser.</p>
        <button type="button" class="btn quiet" data-act="export">Unduh cadangan</button>
        <label class="btn quiet" style="cursor:pointer">Pulihkan dari cadangan<input type="file" id="restore" accept="application/json,.json" style="position:absolute;opacity:0;width:1px;height:1px"></label>
        <button type="button" class="btn danger" data-act="reset">Hapus semua data</button></fieldset>
      ${installed() || self !== top ? '' : `<fieldset><legend>Pasang di HP</legend>${canOffer() ? '<button type="button" class="btn quiet" data-act="install">Pasang Asa</button>' : '<p class="small soft">Buka menu browser, lalu pilih Instal aplikasi atau Tambahkan ke layar utama.</p>'}</fieldset>`}
      <p class="small soft">Asa versi ${VERSION}</p>`,
      'Simpan pengaturan', f => { state.name = f.get('name').trim(); state.theme = f.get('theme'); setTheme();
        if (canRemind) { state.remind = { on: f.get('remind') === 'on', time: f.get('remindTime') }; if (state.remind.on) native.allowNotif(false); }
        closeSheet(true); commit(); toast('Pengaturan tersimpan'); });
  }
  function setTheme() {
    if (state.theme === 'light' || state.theme === 'dark') document.documentElement.dataset.theme = state.theme;
    else delete document.documentElement.dataset.theme;
    tellTheme();
  }
  /** Samakan warna bilah atas dan bawah HP dengan langit Asa. */
  const darkMode = matchMedia('(prefers-color-scheme: dark)');
  function tellTheme() { if (native) native.theme(state.theme === 'dark' || (state.theme !== 'light' && darkMode.matches)); }
  darkMode.addEventListener('change', tellTheme);
  sheet.addEventListener('change', async e => {
    if (e.target.id !== 'restore' || !e.target.files[0]) return;
    let data = null;
    try { data = S.clean(JSON.parse(await e.target.files[0].text())); } catch (err) { /* ditangani di bawah */ }
    e.target.value = '';
    if (!data) return fail('File ini bukan cadangan Asa. Pilih file asa-cadangan yang berakhiran .json.');
    ask('Pulihkan cadangan ini?', `Berisi ${data.dreams.length} impian dan ${data.notes.length} catatan. Data yang ada sekarang akan diganti.`, 'Pulihkan', () => {
      state = data; setTheme(); closeSheet(true); commit(); toast('Data berhasil dipulihkan');
    });
  });

  // ---------- Semua tombol ----------
  const ACTS = {
    close: () => closeSheet(),
    install: async () => {
      if (installer) {
        const p = installer; installer = null; // satu tawaran hanya bisa dipakai sekali
        if (sheet.open) closeSheet(true);
        p.prompt(); await p.userChoice; render();
      } else if (isApple) ask('Pasang di iPhone', 'Buka halaman ini di Safari, tekan tombol Bagikan, lalu pilih Tambah ke Layar Utama.', 'Mengerti', () => {});
    },
    testNotif: () => native.allowNotif(true),
    installLater: () => { hideOffer = true; try { localStorage.setItem('asa-pasang', 'nanti'); } catch (e) { /* tidak apa-apa */ } render(); toast('Oke. Kapan saja bisa dari Pengaturan.'); },
    newDream: () => dreamSheet(), editDream: b => dreamSheet(findDream(b.dataset.id)), settings: settingsSheet,
    sample: () => { state = S.sample(); commit(); toast('Ini data contoh. Hapus lewat Pengaturan kalau sudah siap mulai.'); },
    log: b => { const x = findTarget(b.dataset.id); logSheet(x.dream, x.kr, x.target); },
    logKr: b => { const x = findKr(b.dataset.id); logSheet(x.dream, x.kr, null); },
    tick: b => { const x = findTarget(b.dataset.id); addLog(x.dream, x.kr, x.target, L.today(), 1); },
    finish: b => { const x = findKr(b.dataset.id); addLog(x.dream, x.kr, null, L.today(), 1); },
    fill: b => { $('[name=amount]', sheet).value = plain(Number(b.dataset.n)); dirty = true; },
    delLog: b => { const l = state.logs.find(l => l.id === b.dataset.id); state.logs = state.logs.filter(x => x !== l); commit(); toast('Catatan progres dihapus', () => { state.logs.push(l); commit(); }); },
    delDream: b => ask('Hapus impian ini?', 'KR, target, dan riwayat progresnya ikut terhapus. Catatan curhatmu tetap ada.', 'Hapus', () => {
      state.dreams = state.dreams.filter(d => d.id !== b.dataset.id); dropOrphans(); S.save(state); closeSheet(true); go('impian', () => { commit(); toast('Impian dihapus'); });
    }),
    review: b => { const r = L.pendingReviews(state, L.today()).find(r => r.key === b.dataset.key); if (r) reviewSheet(r); else render(); },
    newNote: b => noteSheet(null, b.dataset.dream), editNote: b => noteSheet(state.notes.find(n => n.id === b.dataset.id)),
    delNote: b => { const n = state.notes.find(n => n.id === b.dataset.id); state.notes = state.notes.filter(x => x !== n); closeSheet(true); commit(); toast('Catatan dihapus', () => { state.notes.push(n); commit(); }); },
    filter: b => { if (noteFilter === b.dataset.id) return;
      const old = $('[data-act=filter][aria-pressed=true]', view);
      if (old && !matchMedia('(prefers-reduced-motion: reduce)').matches) M.morph(M.shape(old), M.shape(b), { tint: true, ms: 480, hold: .55 });
      noteFilter = b.dataset.id;
      view.querySelectorAll('[data-act=filter]').forEach(c => c.setAttribute('aria-pressed', c === b));
      $('#noteList').innerHTML = noteList();
      M.enter([...view.querySelectorAll('.note, #noteList > .empty')], 'translateY(24px) scale(.92)'); },
    stepBack: () => { step--; slideDir = -1; drawStep(); },
    addKr: () => { draft.krs.push(newKr()); dirty = true; redraw('#kt' + (draft.krs.length - 1)); },
    rmKr: b => { draft.krs.splice(b.dataset.i, 1); dirty = true; redraw(); },
    addTarget: b => { const k = draft.krs[b.dataset.i]; k.targets.push(makeTarget(k, b.dataset.kind)); dirty = true; redraw(b.dataset.kind === 'habit' ? `#h${b.dataset.i}_${k.targets.length - 1}` : ''); },
    rmTarget: b => { draft.krs[b.dataset.i].targets.splice(b.dataset.j, 1); dirty = true; redraw(); },
    export: () => {
      if (native) return native.save(`asa-cadangan-${L.today()}.json`, JSON.stringify(state, null, 2));
      const a = document.createElement('a'), url = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }));
      a.href = url; a.download = `asa-cadangan-${L.today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000);
    },
    reset: () => ask('Hapus semua data?', 'Impian, progres, dan catatanmu hilang permanen dari perangkat ini.', 'Hapus semua', () => {
      state = S.empty(); setTheme(); closeSheet(true); S.save(state); syncRemind(); go('beranda', () => { render(); toast('Semua data dihapus'); });
    })
  };
  document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b || !ACTS[b.dataset.act]) return; if (b.dataset.act !== 'close') M.setOrigin(b); ACTS[b.dataset.act](b); });
  view.addEventListener('input', e => { if (e.target.id === 'noteSearch') { noteQuery = e.target.value; $('#noteList').innerHTML = noteList(); } });

  // Hari berganti atau tab lain mengubah data
  let shown = L.today();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && shown !== L.today()) { shown = L.today(); render(); } });
  addEventListener('storage', e => { if (e.key && e.key.startsWith('asa-')) { state = S.load(); render(); } });

  // Tombol back di aplikasi Android: tutup jendela dulu, lalu kembali dari detail. Selain itu keluar.
  window.asaBack = () => {
    if (askBox.open) M.close(askBox); else if (cheerBox.open) M.close(cheerBox); else if (sheet.open) closeSheet();
    else if (isDeep()) history.back(); else return false;
    return true;
  };
  window.asaSaved = ok => toast(ok ? 'Cadangan tersimpan' : 'Cadangan belum tersimpan. Coba pilih folder lain.');

  if (state.theme !== 'auto') setTheme(); else tellTheme();
  render(); syncRemind();
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
})();
