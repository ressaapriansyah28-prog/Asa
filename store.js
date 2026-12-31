/* Asa: penyimpanan. Data hanya ada di browser pengguna (localStorage), tidak dikirim ke mana pun. */
(function () {
  'use strict';
  const L = window.Logic, KEY = 'asa-data-v1';

  const empty = () => ({ v: 1, name: '', theme: 'auto', dreams: [], logs: [], notes: [], reviews: [], badges: {} });
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  /** Terima hanya data dengan bentuk yang benar, supaya file cadangan yang rusak tidak merusak aplikasi. */
  function clean(d) {
    if (!d || typeof d !== 'object' || !['dreams', 'logs', 'notes', 'reviews'].every(k => Array.isArray(d[k]))) return null;
    const id = s => typeof s === 'string' && /^[\w-]+$/.test(s);
    const day = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
    const num = Number.isFinite;
    const okTarget = t => t && id(t.id) && L.CADENCES.includes(t.cadence) && day(t.created) && Array.isArray(t.hist)
      && t.hist.length && t.hist.every(h => h && day(h.from) && num(h.amount));
    const okKr = k => k && id(k.id) && num(k.from) && num(k.to) && Array.isArray(k.targets) && k.targets.every(okTarget);
    if (!d.dreams.every(o => o && id(o.id) && day(o.start) && day(o.end) && Array.isArray(o.krs) && o.krs.every(okKr))) return null;
    if (!d.logs.every(l => l && id(l.id) && id(l.ref) && day(l.date) && num(l.amount))) return null;
    if (!d.notes.every(n => n && id(n.id) && day(n.date) && typeof n.text === 'string')) return null;
    if (!d.reviews.every(r => r && typeof r.key === 'string' && day(r.date))) return null;
    return Object.assign(empty(), d, { badges: d.badges && typeof d.badges === 'object' ? d.badges : {} });
  }

  let failed = false;
  function load() {
    try { return clean(JSON.parse(localStorage.getItem(KEY))) || empty(); }
    catch (e) { return empty(); }
  }
  function save(state) {
    try { localStorage.setItem(KEY, JSON.stringify(state)); failed = false; }
    catch (e) { failed = true; }
    return !failed;
  }

  /** Data contoh, supaya pengguna bisa mencoba dulu sebelum mengisi sendiri. */
  function sample() {
    const now = L.today(), s = empty(), ago = n => L.addDays(now, -n);
    const target = (kind, title, cadence, amount) => ({ id: uid(), kind, title, cadence, created: ago(60), hist: [{ from: ago(60), amount }] });
    const kr = (title, type, unit, from, to, targets) => ({ id: uid(), title, type, unit, from, to, targets });
    const add = (ref, n, amount) => s.logs.push({ id: uid(), ref, date: ago(n), amount });
    s.name = 'Nadia';

    const save1 = kr('Dana tabungan terkumpul', 'number', 'Rp', 0, 30000000, [target('kr', '', 'monthly', 2500000), target('kr', '', 'weekly', 600000)]);
    const jlpt = kr('Kosakata yang dikuasai', 'number', 'kata', 0, 1500, [target('kr', '', 'daily', 10)]);
    const pass = kr('Paspor sudah jadi', 'done', '', 0, 1, []);
    s.dreams.push({ id: uid(), title: 'Solo trip ke Jepang musim semi', why: 'Biar berani jalan sendiri dan lihat sakura langsung.', icon: '🌸', color: 'rose', start: ago(120), end: L.addDays(now, 100), krs: [save1, jlpt, pass] });
    [[110, 4000000], [82, 4500000], [55, 5000000], [34, 1500000], [20, 600000], [15, 650000], [8, 250000], [1, 400000]].forEach(a => add(save1.id, ...a));
    for (let i = 100; i > 0; i--) if (i % 6 !== 4) add(jlpt.id, i, i % 3 ? 10 : 12);
    add(jlpt.id, 0, 6);
    add(pass.id, 40, 1);

    const run = kr('Jarak lari terjauh', 'number', 'km', 2, 10, [target('habit', 'Lari santai', 'weekly', 3), target('kr', '', 'monthly', 1)]);
    s.dreams.push({ id: uid(), title: 'Lari 10K pertamaku', why: 'Mau badan lebih segar dan punya cerita finish line.', icon: '🏃', color: 'mint', start: ago(60), end: L.addDays(now, 90), krs: [run] });
    [[48, 1], [30, 1], [12, 1.5]].forEach(a => add(run.id, ...a));
    [38, 36, 33, 30, 26, 24, 19, 17, 15, 9, 1].forEach(n => add(run.targets[0].id, n, 1));

    s.notes.push(
      { id: uid(), date: ago(1), type: 'lesson', mood: 4, dream: s.dreams[1].id, text: 'Ternyata lari pagi lebih gampang kalau sepatunya sudah disiapin dari malam. Yang berat cuma lima menit pertama.' },
      { id: uid(), date: ago(5), type: 'curhat', mood: 2, dream: '', text: 'Minggu ini capek banget, kerjaan numpuk. Nggak apa-apa pelan, yang penting nggak berhenti.' },
      { id: uid(), date: ago(11), type: 'syukur', mood: 5, dream: s.dreams[0].id, text: 'Tadi bisa baca menu bahasa Jepang tanpa lihat kamus. Kecil, tapi seneng banget!' });
    L.BADGES.forEach(b => { if (b.test(s, now)) s.badges[b.id] = ago(3); });
    return s;
  }

  window.Store = { load, save, empty, clean, sample, uid };
})();
