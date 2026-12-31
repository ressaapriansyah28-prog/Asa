/* Asa: semua gerakan. Hanya mengurus animasi, tidak pernah mengubah data.
 * Tampilan akhir selalu sudah benar tanpa animasi, jadi aman kalau animasi dimatikan
 * lewat pengaturan "Kurangi gerakan" di perangkat.
 */
(function () {
  'use strict';
  /** Atur kecepatan semua gerakan di sini. Lebih kecil = lebih cepat, 1 = santai. */
  const SPEED = .6;
  const wait = (fn, ms) => setTimeout(fn, ms * SPEED + 20);

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => calm.matches || !Element.prototype.animate;

  // ---------- Pegas ----------
  /** Kurva pegas sungguhan untuk CSS linear(). damp kecil = makin memantul. */
  function spring(damp, turns) {
    if (!CSS.supports('transition-timing-function', 'linear(0, 1)')) return `cubic-bezier(.25, ${damp < .7 ? 1.35 : 1.1}, .35, 1)`;
    const w = turns * 2 * Math.PI, d = w * Math.sqrt(1 - damp * damp), out = [];
    for (let i = 0; i <= 44; i++) {
      const t = i / 44;
      out.push(i === 44 ? 1 : (1 - Math.exp(-damp * w * t) * (Math.cos(d * t) + damp * w / d * Math.sin(d * t))).toFixed(4));
    }
    return `linear(${out.join(', ')})`;
  }
  const BOUNCE = spring(.5, 1.7), SOFT = spring(.72, 1.35), FIRM = spring(.88, 1.2);
  document.documentElement.style.setProperty('--bounce', BOUNCE);
  document.documentElement.style.setProperty('--soft-spring', SOFT);

  const run = (el, frames, o) => {
    const t = { fill: 'backwards', easing: SOFT, duration: 520, delay: 0, ...o };
    t.duration *= SPEED; t.delay *= SPEED;
    return el.animate(frames, t);
  };
  const seen = r => r.width > 0 && r.bottom > -40 && r.top < innerHeight + 40;

  /** Kotak dan lengkung sebuah elemen, untuk titik awal atau akhir gelembung. */
  function shape(el) {
    const r = el.getBoundingClientRect(), s = getComputedStyle(el);
    const round = parseFloat(s.borderTopLeftRadius) || 14;
    return { left: r.left, top: r.top, width: r.width, height: r.height, bottom: r.bottom, radius: Math.min(round, r.height / 2) + 'px' };
  }

  // Semua gerakan di bawah hanya memakai transform dan opacity. Keduanya dikerjakan GPU,
  // jadi tetap mulus di HP. Jangan animasikan width, height, left, top, atau blur.
  let busyUntil = 0;

  // ---------- Gelembung ----------
  function float(cls, s) {
    const el = document.createElement('div');
    el.className = cls; el.inert = true; el.setAttribute('aria-hidden', 'true');
    el.style.cssText = `left:${s.left}px;top:${s.top}px;width:${s.width}px;height:${s.height}px;border-radius:${s.radius}`;
    return el;
  }
  /** Tempelkan di lapisan paling atas, di atas jendela yang terbuka. */
  function raise(el) {
    document.body.append(el);
    if (el.showPopover) { el.popover = 'manual'; el.showPopover(); }
  }

  /** Gelembung kaca mengalir dari kotak a ke kotak b, lalu larut. */
  function morph(a, b, o = {}) {
    const el = float('bubble' + (o.tint ? ' tint' : ''), b), ms = o.ms || 520, hold = o.hold || .5;
    document.body.append(el);
    run(el, [{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width}, ${a.height / b.height})` }, { transform: 'none' }], { duration: ms, fill: 'both' });
    run(el, [{ opacity: 1 }, { opacity: 0 }], { duration: 200, delay: ms * hold, easing: 'ease-out', fill: 'both' });
    wait(() => el.remove(), ms * hold + 220);
  }

  // ---------- Jendela ----------
  let origin = null;
  const setOrigin = el => { origin = el && el.isConnected ? shape(el) : null; };

  /** Transform yang menaruh jendela kecil tepat di titik asal. */
  const shrink = (box, from, k) => `translate(${from.left + from.width / 2 - box.left - box.width / 2}px, ${from.top + from.height / 2 - box.top - box.height / 2}px) scale(${k})`;

  /** Jendela tumbuh dari tombol yang disentuh. Dipanggil sesudah showModal(). */
  function open(dlg) {
    dlg._from = origin;
    if (still()) return;
    const to = shape(dlg), from = origin && seen(origin) ? origin : null;
    if (!from) { run(dlg, [{ transform: 'translateY(50px) scale(.94)', opacity: 0 }, { transform: 'none', opacity: 1 }]); return; }
    run(dlg, [{ transform: shrink(to, from, .14) }, { transform: 'none' }], { duration: 560, easing: SOFT });
    run(dlg, [{ opacity: 0 }, { opacity: 1 }], { duration: 170, easing: 'ease-out' });
    // Gelembung bulat membesar dari tombol sebagai awal mekarnya jendela
    const d = 240, cx = from.left + from.width / 2, cy = from.top + from.height / 2;
    const b = float('bubble', { left: cx - d / 2, top: cy - d / 2, width: d, height: d, radius: '50%' });
    raise(b);
    run(b, [{ transform: `scale(${Math.min(from.height, 60) / d})`, opacity: 1 }, { transform: 'scale(1)', opacity: 0 }], { duration: 380, easing: 'ease-out', fill: 'both' });
    wait(() => b.remove(), 390);
  }

  /** Jendela menyusut kembali ke tombol asalnya. Penutupan aslinya tetap seketika. */
  function close(dlg) {
    if (!dlg.open) return;
    if (still()) { dlg.close(); return; }
    const a = shape(dlg), css = getComputedStyle(dlg);
    a.radius = css.borderRadius;
    const el = float('bubble dim', a);
    el.style.background = css.backgroundColor;
    const inside = dlg.firstElementChild && dlg.firstElementChild.cloneNode(true);
    if (inside) { inside.style.cssText += `;position:absolute;top:${-dlg.scrollTop}px;left:0;width:${a.width}px`; el.append(inside); }
    const from = dlg._from && seen(dlg._from) ? dlg._from : null;
    dlg.close();
    raise(el);
    run(el, [{ transform: 'none' }, { transform: from ? shrink(a, from, .12) : 'translateY(60px) scale(.8)' }], { duration: 400, easing: 'cubic-bezier(.4, 0, .3, 1)', fill: 'both' });
    run(el, [{ opacity: 1 }, { opacity: 0 }], { duration: 220, delay: 160, easing: 'ease-in', fill: 'both' });
    wait(() => el.remove(), 400);
    busyUntil = performance.now() + 400 * SPEED;
  }

  /** Pindah langkah di dalam jendela yang sama: isi bergeser, tingginya ikut mengalir. */
  function step(dlg, oldHeight, dir) {
    if (still() || !dir) return;
    const h = dlg.getBoundingClientRect().height, low = innerWidth < 640;
    if (low && Math.abs(h - oldHeight) > 2) run(dlg, [{ transform: `translateY(${Math.max(-24, Math.min(h - oldHeight, 160))}px)` }, { transform: 'none' }], { duration: 420, easing: FIRM });
    [...dlg.querySelectorAll('form > :not(.bar-top, .actions, .steps, .err)')].slice(0, 7).forEach((el, i) =>
      run(el, [{ transform: `translateX(${dir * 70}px) scale(.95)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { delay: i * 35 }));
  }

  // ---------- Pindah halaman ----------
  const keyed = (root, name) => new Map([...root.querySelectorAll(`[data-${name}]`)].map(el => [el.dataset[name], el]));

  /** Potret halaman sebelum isinya diganti. */
  function before(view, moving) {
    if (still()) return null;
    const rects = m => new Map([...m].map(([k, el]) => [k, { el, ...shape(el) }]));
    return { share: rects(keyed(view, 'share')), flip: rects(keyed(view, 'flip')), y: scrollY, ghost: moving ? view.cloneNode(true) : null };
  }

  /** Bagian terluar halaman yang bergerak satu per satu. */
  function blocks(root) {
    const q = '.top, .rise, .card, .list, .chips, .btn, h1, h2, p, input';
    return [...root.querySelectorAll(q)].filter(el => { const p = el.parentElement.closest(q); return !p || !root.contains(p) || p === root; })
      .filter(el => seen(el.getBoundingClientRect()));
  }

  function enter(els, frame, gap = 32) {
    if (still()) return;
    els.slice(0, 16).forEach((el, i) => run(el, [{ transform: frame, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 620, delay: 50 + Math.min(i, 9) * gap }));
  }

  /** kind: 'side' antar menu, 'in' masuk ke detail, 'out' kembali, 'first' pertama dibuka, '' halaman yang sama. */
  function after(view, was, kind, dir) {
    if (still()) return;
    if (kind === 'first') return enter(blocks(view), 'translateY(46px) scale(.94)', 55);
    if (!was) return;
    if (!kind) return settle(view, was);

    const now = keyed(view, 'share'), pairs = [...now].filter(([k]) => was.share.has(k));
    // Halaman lama keluar sebagai bayangan
    document.querySelectorAll('.ghost').forEach(g => g.remove());
    const g = document.createElement('div');
    g.className = 'ghost'; g.inert = true; g.setAttribute('aria-hidden', 'true');
    was.ghost.removeAttribute('id'); was.ghost.style.marginTop = -was.y + 'px';
    const old = keyed(was.ghost, 'share');
    pairs.forEach(([k]) => { old.get(k).style.visibility = 'hidden'; });
    g.append(was.ghost); document.body.append(g);
    const out = kind === 'side' ? `translateX(${-dir * 70}px) scale(.95)` : kind === 'in' ? 'scale(.92)' : 'scale(1.05)';
    run(g, [{ transform: 'none', opacity: 1 }, { transform: out, opacity: 0 }], { duration: 170, easing: 'ease-out', fill: 'both' });
    wait(() => g.remove(), 190);

    // Benda yang sama di dua halaman terbang ke tempat barunya
    const flying = new Set();
    pairs.forEach(([k, el]) => {
      const a = was.share.get(k), b = shape(el);
      if (!seen(a) || !seen(b)) return;
      flying.add(el);
      if (k.startsWith('box')) {
        morph(a, b, { ms: 600, hold: .45 });
        run(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 240, delay: 200, easing: 'ease-out' });
      } else {
        const s = parseFloat(getComputedStyle(a.el).fontSize) / parseFloat(getComputedStyle(el).fontSize) || a.size / b.size || 1;
        run(el, [{ transformOrigin: '0 0', transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${s})` }, { transformOrigin: '0 0', transform: 'none' }], { duration: 600 });
      }
    });
    const rest = blocks(view).filter(el => ![...flying].some(f => f === el || el.contains(f) || f.contains(el)));
    enter(rest, kind === 'side' ? `translateX(${dir * 90}px) scale(.93)` : kind === 'in' ? 'translateY(50px) scale(.92)' : 'scale(.92)');
  }

  /** Halaman yang sama: yang bergeser meluncur, yang baru muncul, yang dihapus mengecil. */
  function settle(view, was) {
    const now = keyed(view, 'flip');
    now.forEach((el, k) => {
      const a = was.flip.get(k), b = el.getBoundingClientRect();
      if (!seen(b)) return;
      if (!a) run(el, [{ transform: 'scale(.7)', opacity: 0 }, { transform: 'none', opacity: 1 }], { easing: BOUNCE, duration: 700 });
      else if (Math.abs(a.left - b.left) > 1 || Math.abs(a.top - b.top) > 1) run(el, [{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px)` }, { transform: 'none' }]);
    });
    was.flip.forEach((a, k) => {
      if (now.has(k) || !seen(a)) return;
      const el = a.el;
      el.classList.add('leaving'); el.inert = true;
      el.style.cssText += `;left:${a.left}px;top:${a.top}px;width:${a.width}px;height:${a.height}px`;
      document.body.append(el);
      run(el, [{ transform: 'none', opacity: 1 }, { transform: 'scale(.75)', opacity: 0 }], { duration: 240, easing: 'ease-in', fill: 'both' });
      wait(() => el.remove(), 250);
    });
  }

  // ---------- Menu bawah ----------
  /** Gelembung menu: meluncur, melar di tengah jalan, lalu memantul pas. Bisa juga digeser dengan jari. */
  function tabs(nav, go) {
    const blob = nav.querySelector('.blob'), links = [...nav.querySelectorAll('a')];
    let at = 0, x = null, drag = null, block = false;
    const spot = i => links[i].offsetLeft;
    const place = v => { x = v; blob.style.transform = `translateX(${v}px)`; };
    const size = () => { blob.style.width = links[0].offsetWidth + 'px'; };

    function to(i, quiet) {
      at = i; size();
      const from = x, end = spot(i);
      nav.classList.remove('dragging');
      place(end);
      if (quiet || from === null || from === end || still()) return;
      const lift = blob.classList.contains('lift'); blob.classList.remove('lift');
      const far = Math.min(1, Math.abs(end - from) / 220);
      blob.getAnimations().forEach(a => a.cancel());
      run(blob, [{ transform: `translateX(${from}px)` }, { transform: `translateX(${end}px)` }], { duration: 640 });
      run(blob, [{ scale: lift ? '1.12 1.2' : '1' }, { scale: `${1.22 + far * .22} ${1.12 - far * .06}`, offset: .24 }, { scale: '.94 1.07', offset: .55 }, { scale: '1.02 .98', offset: .78 }, { scale: '1' }], { duration: 640, easing: 'ease-in-out' });
      run(links[i].querySelector('svg'), [{ scale: '.8' }, { scale: '1' }], { easing: BOUNCE, duration: 750, delay: 90 });
    }

    nav.addEventListener('pointerdown', e => { if (e.button === 0) drag = { id: e.pointerId, x0: e.clientX, on: false }; });
    nav.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id) return;
      if (!drag.on) {
        if (Math.abs(e.clientX - drag.x0) < 7) return;
        drag.on = true; nav.setPointerCapture(e.pointerId); nav.classList.add('dragging'); blob.classList.add('lift');
        blob.getAnimations().forEach(a => a.cancel());
      }
      const w = links[0].offsetWidth, left = nav.getBoundingClientRect().left;
      place(Math.max(spot(0), Math.min(spot(links.length - 1), e.clientX - left - w / 2)));
      const near = Math.round((x - spot(0)) / w);
      links.forEach((a, i) => a.classList.toggle('near', i === near));
      drag.near = near;
    });
    const end = e => {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag; drag = null;
      links.forEach(a => a.classList.remove('near'));
      if (!d.on) return;
      block = true; setTimeout(() => { block = false; }, 60);
      if (e.type === 'pointerup' && d.near !== at) go(d.near); else to(at);
    };
    nav.addEventListener('pointerup', end);
    nav.addEventListener('pointercancel', end);
    nav.addEventListener('click', e => { if (block) { e.preventDefault(); e.stopPropagation(); } }, true);
    new ResizeObserver(() => { if (!drag) { size(); place(spot(at)); } }).observe(nav);
    return to;
  }

  // ---------- Sentuhan ----------
  const PRESS = '.btn, .chip, .plus, .icon, .link, .dream, .note, .opt, .seg label, .pick label, a.card, summary, #tabs a';
  let held = null;
  function letGo() {
    if (!held) return;
    const { el, drop } = held; held = null;
    el.classList.remove('press');
    if (!drop) return;
    run(drop, [{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(1.9)', opacity: 0 }], { duration: 380, easing: 'ease-out', fill: 'both' });
    wait(() => drop.remove(), 390);
  }
  document.addEventListener('pointerdown', e => {
    letGo();
    const el = e.target.closest && e.target.closest(PRESS);
    if (!el || e.button || still()) return;
    el.classList.add('press');
    let drop = null;
    if (!el.closest('#tabs')) {
      drop = document.createElement('span');
      drop.className = 'drop'; drop.style.left = e.clientX + 'px'; drop.style.top = e.clientY + 'px';
      (el.closest('dialog') || document.body).append(drop);
      run(drop, [{ transform: 'scale(.15)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 420, easing: BOUNCE });
    }
    held = { el, drop, x: e.clientX, y: e.clientY };
  }, { passive: true });
  document.addEventListener('pointermove', e => { if (held && held.drop) { held.drop.style.translate = `${e.clientX - held.x}px ${e.clientY - held.y}px`; } }, { passive: true });
  ['pointerup', 'pointercancel', 'blur'].forEach(n => addEventListener(n, letGo, { passive: true }));

  /** Gelembung kecil naik dari tombol saat progres tercatat. */
  function burst() {
    const r = origin;
    if (still() || !r || !seen(r)) return;
    for (let i = 0; i < 6; i++) {
      const b = document.createElement('span'), s = 9 + Math.random() * 17;
      b.className = 'drop mini';
      b.style.cssText = `width:${s}px;height:${s}px;margin:${-s / 2}px;left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px`;
      document.body.append(b);
      const x = (Math.random() - .5) * 110, y = -60 - Math.random() * 90, ms = 850 + Math.random() * 500;
      run(b, [{ transform: 'scale(.2)', opacity: 0 }, { transform: `translate(${x * .6}px, ${y * .45}px) scale(1)`, opacity: 1, offset: .3 }, { transform: `translate(${x}px, ${y}px) scale(1.25)`, opacity: 0 }], { duration: ms, delay: i * 25, easing: 'ease-out', fill: 'both' });
      wait(() => b.remove(), ms + 260);
    }
  }

  // ---------- Nilai ----------
  function tween(from, to, ms, draw) {
    if (still() || from === to) { draw(to); return; }
    let t0 = performance.now();
    draw(from);
    // Tunggu jendela selesai menutup, supaya dua gerakan besar tidak berebut.
    const late = busyUntil - t0;
    if (late > 0) { setTimeout(start, late); return; }
    start();
    function start() { t0 = performance.now(); requestAnimationFrame(tick); }
    function tick(t) {
      const k = Math.min(1, Math.max(0, (t - t0) / (ms * SPEED)));
      if (draw(from + (to - from) * (1 - Math.pow(1 - k, 4))) !== false && k < 1) requestAnimationFrame(tick);
    }
  }
  const pop = el => { if (el && !still()) run(el, [{ transform: 'scale(.55)' }, { transform: 'none' }], { easing: BOUNCE, duration: 800 }); };
  function slide(el, from, to) { if (!still()) run(el, [{ transform: `translateX(${from * 100}%)` }, { transform: `translateX(${to * 100}%)` }], { duration: 480 }); }
  function toastIn(el) { if (!still()) run(el, [{ transform: 'translateY(46px) scale(.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], { easing: BOUNCE, duration: 680 }); }
  function toastOut(el) {
    if (!el) return;
    if (still()) { el.remove(); return; }
    run(el, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(26px) scale(.8)', opacity: 0 }], { duration: 200, easing: 'ease-in', fill: 'both' });
    wait(() => el.remove(), 210);
  }

  // ---------- Perbarui tanpa menggambar ulang ----------
  /** Samakan isi el dengan next, dan pertahankan elemen lama supaya sentuhan dan animasinya tidak terputus. */
  function patch(el, next) {
    const key = n => n.nodeType === 1 && n.dataset ? n.dataset.flip : undefined;
    const olds = [...el.childNodes], byKey = new Map(olds.filter(key).map(n => [key(n), n])), loose = olds.filter(n => !key(n));
    const keep = new Set();
    let spot = el.firstChild;
    [...next.childNodes].forEach(n => {
      const k = key(n);
      let o = k ? byKey.get(k) : null;
      if (!k) { const i = loose.findIndex(x => x.nodeName === n.nodeName && (n.nodeType !== 1 || x.getAttribute('class')?.split(' ')[0] === n.getAttribute('class')?.split(' ')[0])); if (i >= 0) o = loose.splice(0, i + 1).pop(); }
      if (o && o.nodeName === n.nodeName) {
        if (o.nodeType !== 1) { if (o.data !== n.data) o.data = n.data; }
        else {
          for (const a of [...o.attributes]) if (!n.hasAttribute(a.name) && !(a.name === 'open' && o.nodeName === 'DETAILS')) o.removeAttribute(a.name);
          for (const a of n.attributes) if (o.getAttribute(a.name) !== a.value) o.setAttribute(a.name, a.value);
          patch(o, n);
        }
      } else o = n;
      keep.add(o);
      if (o === spot) spot = spot.nextSibling; else el.insertBefore(o, spot);
    });
    olds.forEach(n => { if (!keep.has(n)) n.remove(); });
  }

  window.Motion = { patch, setOrigin, shape, morph, open, close, step, before, after, enter, blocks, tabs, burst, tween, pop, slide, toastIn, toastOut };
})();
