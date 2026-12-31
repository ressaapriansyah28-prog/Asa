/* Asa: semua hitungan OKR ada di sini. Tidak menyentuh tampilan, jadi mudah dites.
 *
 * Bentuk data:
 *   dream  { id, title, why, icon, color, start, end, krs: [kr] }
 *   kr     { id, title, type: 'number' | 'done', unit, from, to, targets: [target] }
 *   target { id, kind: 'kr' | 'habit', title, cadence: 'daily' | 'weekly' | 'monthly', created, hist: [{ from, amount }] }
 *   log    { id, ref, date, amount }   ref = id KR (progres) atau id target kebiasaan
 *
 * Tanggal selalu berupa teks 'YYYY-MM-DD' waktu setempat.
 */
(function (root) {
  'use strict';

  const DAY = 86400000;
  const CADENCES = ['daily', 'weekly', 'monthly'];

  // ---------- Tanggal ----------
  const toDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const toStr = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const today = () => toStr(new Date());
  const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return toStr(d); };
  const addMonths = (s, n) => {
    const d = toDate(s), day = d.getDate();
    d.setDate(1); d.setMonth(d.getMonth() + n);
    d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
    return toStr(d);
  };
  const diffDays = (a, b) => Math.round((toDate(b) - toDate(a)) / DAY);

  /** Periode (hari, minggu mulai Senin, atau bulan) yang memuat tanggal s. */
  function period(cadence, s) {
    if (cadence === 'daily') return { start: s, end: s };
    if (cadence === 'weekly') {
      const start = addDays(s, -((toDate(s).getDay() + 6) % 7));
      return { start, end: addDays(start, 6) };
    }
    const start = s.slice(0, 8) + '01';
    return { start, end: addDays(addMonths(start, 1), -1) };
  }

  // ---------- Progres ----------
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const round = n => Math.round(n * 100) / 100;
  const sum = (logs, ref, from, to) => round(logs.reduce((t, l) =>
    l.ref === ref && (!from || l.date >= from) && (!to || l.date <= to) ? t + l.amount : t, 0));

  /** Jarak dari titik awal ke target. Bisa naik (0 ke 12 buku) atau turun (hutang 5 juta ke 0). */
  const krSpan = kr => kr.type === 'done' ? 1 : Math.abs(kr.to - kr.from);
  const krDown = kr => kr.type !== 'done' && kr.to < kr.from;
  const krMoved = (kr, logs) => sum(logs, kr.id);
  const krNow = (kr, logs) => round((kr.type === 'done' ? 0 : kr.from) + (krDown(kr) ? -1 : 1) * krMoved(kr, logs));
  const krLeft = (kr, logs) => round(Math.max(0, krSpan(kr) - krMoved(kr, logs)));
  const krProgress = (kr, logs) => { const s = krSpan(kr); return s ? clamp(krMoved(kr, logs) / s, 0, 1) : 0; };

  /** Tanggal KR tercapai, atau null. */
  function krDoneDate(kr, logs) {
    if (krProgress(kr, logs) < 1) return null;
    let t = 0;
    const mine = logs.filter(l => l.ref === kr.id).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
    for (const l of mine) { t = round(t + l.amount); if (t >= krSpan(kr)) return l.date; }
    return null;
  }

  const dreamProgress = (dream, logs) => dream.krs.length
    ? dream.krs.reduce((t, k) => t + krProgress(k, logs), 0) / dream.krs.length : 0;

  /** Bagian waktu yang sudah lewat, 0 sampai 1. */
  const elapsed = (dream, now) => clamp(diffDays(dream.start, now) / Math.max(1, diffDays(dream.start, dream.end)), 0, 1);

  /** Bandingkan progres dengan waktu yang sudah lewat. */
  function pace(progress, dream, now) {
    if (progress >= 1) return 'done';
    if (now > dream.end) return 'late';
    const gap = elapsed(dream, now) - progress;
    return gap <= 0.05 ? 'good' : gap <= 0.2 ? 'slow' : 'behind';
  }

  // ---------- Saran target ----------
  function periodsLeft(cadence, now, end) {
    const days = Math.max(1, diffDays(now, end) + 1);
    return cadence === 'daily' ? days : Math.max(1, Math.ceil(days / (cadence === 'weekly' ? 7 : 30.44)));
  }

  /** Bulatkan ke atas menjadi angka yang enak diingat: 48.077 menjadi 49.000. */
  function niceCeil(x, whole) {
    if (x <= 0) return 0;
    const mag = Math.pow(10, Math.floor(Math.log10(x)) - 1);
    const n = Math.ceil(round(x / mag)) * mag;
    return whole ? Math.max(1, Math.ceil(round(n))) : Math.max(0.01, round(n));
  }

  /** Jumlah per periode supaya sisa KR selesai tepat waktu. */
  function suggest(kr, logs, cadence, now, end) {
    const left = krLeft(kr, logs);
    const whole = Number.isInteger(kr.from) && Number.isInteger(kr.to);
    return Math.min(left, niceCeil(left / periodsLeft(cadence, now, end), whole));
  }

  /** Irama yang paling masuk akal: yang paling sering, asal jumlahnya minimal 1. */
  function suggestCadence(kr, logs, now, end) {
    const left = krLeft(kr, logs);
    return CADENCES.find(c => left / periodsLeft(c, now, end) >= 1) || 'monthly';
  }

  // ---------- Target berkala ----------
  /** Jumlah target yang berlaku pada tanggal s. Mengubah target tidak mengubah riwayat. */
  function amountAt(t, s) {
    let a = t.hist[0].amount;
    for (const h of t.hist) if (h.from <= s) a = h.amount;
    return a;
  }

  const refOf = (kr, t) => t.kind === 'kr' ? kr.id : t.id;

  function targetIn(kr, t, logs, p) {
    const amount = amountAt(t, p.end), got = sum(logs, refOf(kr, t), p.start, p.end);
    return { ...p, amount, got, hit: got >= amount, ratio: amount ? clamp(got / amount, 0, 1) : 1 };
  }

  const targetNow = (kr, t, logs, now) => targetIn(kr, t, logs, period(t.cadence, now));

  /** Periode yang sudah selesai, terbaru dulu. Periode pertama yang tidak penuh dilewati. */
  function closedPeriods(dream, kr, t, logs, now, max) {
    const out = [], done = krDoneDate(kr, logs);
    let p = period(t.cadence, addDays(period(t.cadence, now).start, -1));
    while (out.length < max && p.start >= t.created) {
      if (p.end <= dream.end && !(done && done <= p.end)) out.push(targetIn(kr, t, logs, p));
      p = period(t.cadence, addDays(p.start, -1));
    }
    return out;
  }

  function eachTarget(dreams, fn) {
    for (const dream of dreams) for (const kr of dream.krs) for (const t of kr.targets) fn(dream, kr, t);
  }

  /** Target yang perlu dievaluasi. Target harian dinilai per minggu supaya tidak ditagih tiap hari. */
  function pendingReviews(state, now) {
    const out = [];
    eachTarget(state.dreams, (dream, kr, t) => {
      if (krProgress(kr, state.logs) >= 1) return;
      let r;
      if (t.cadence === 'daily') {
        const w = period('weekly', addDays(period('weekly', now).start, -1));
        const days = closedPeriods(dream, kr, t, state.logs, now, 14).filter(d => d.start >= w.start && d.end <= w.end);
        if (days.length < 3) return;
        const hits = days.filter(d => d.hit).length;
        if (hits / days.length >= 0.7) return;
        r = { ...w, hits, of: days.length, avg: round(days.reduce((s, d) => s + d.got, 0) / days.length), amount: amountAt(t, w.end) };
      } else {
        const last = closedPeriods(dream, kr, t, state.logs, now, 1)[0];
        // Hanya periode yang tepat sebelum sekarang, supaya yang lama tidak menumpuk.
        if (!last || last.hit || addDays(last.end, 1) !== period(t.cadence, now).start) return;
        r = { ...last, avg: last.got };
      }
      const key = t.id + ':' + r.start;
      if (!state.reviews.some(v => v.key === key)) out.push({ key, dream, kr, target: t, ...r });
    });
    return out;
  }

  /** Persentase target tercapai dari semua periode yang selesai dalam n hari terakhir. */
  function hitRate(state, now, n) {
    let hit = 0, all = 0;
    const since = addDays(now, -n);
    eachTarget(state.dreams, (dream, kr, t) => {
      for (const p of closedPeriods(dream, kr, t, state.logs, now, n)) if (p.end >= since) { all++; if (p.hit) hit++; }
    });
    return { hit, all };
  }

  /** Hari berturut-turut dengan catatan progres. Hari ini belum mencatat tidak memutus. */
  function streak(logs, now) {
    const days = new Set(logs.filter(l => l.amount > 0).map(l => l.date));
    let d = days.has(now) ? now : addDays(now, -1), n = 0;
    while (days.has(d)) { n++; d = addDays(d, -1); }
    return n;
  }

  // ---------- Apresiasi ----------
  const BADGES = [
    { id: 'dream', name: 'Berani bermimpi', how: 'Tulis impian pertama', test: s => s.dreams.length > 0 },
    { id: 'step', name: 'Langkah pertama', how: 'Catat progres pertama', test: s => s.logs.length > 0 },
    { id: 'streak7', name: 'Seminggu konsisten', how: 'Catat progres 7 hari berturut-turut', test: (s, n) => streak(s.logs, n) >= 7 },
    { id: 'streak30', name: 'Sebulan konsisten', how: 'Catat progres 30 hari berturut-turut', test: (s, n) => streak(s.logs, n) >= 30 },
    { id: 'half', name: 'Setengah jalan', how: 'Bawa satu impian ke 50%', test: s => s.dreams.some(d => dreamProgress(d, s.logs) >= 0.5) },
    { id: 'kr', name: 'KR pertama tercapai', how: 'Selesaikan satu Key Result', test: s => s.dreams.some(d => d.krs.some(k => krProgress(k, s.logs) >= 1)) },
    { id: 'honest', name: 'Jujur pada diri', how: 'Evaluasi satu target yang terlewat', test: s => s.reviews.length > 0 },
    { id: 'notes', name: 'Pendengar diri', how: 'Tulis 10 catatan', test: s => s.notes.length >= 10 },
    { id: 'reached', name: 'Impian terwujud', how: 'Selesaikan semua KR satu impian', test: s => s.dreams.some(d => d.krs.length && dreamProgress(d, s.logs) >= 1) }
  ];

  // ---------- Angka ----------
  /** Baca angka gaya Indonesia: "1.500.000" jadi 1500000, "2,5" jadi 2.5. Tidak valid jadi NaN. */
  function parseNum(v) {
    let s = String(v).replace(/rp/i, '').replace(/\s/g, '');
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
  }

  const Logic = {
    CADENCES, BADGES, toDate, toStr, today, addDays, addMonths, diffDays, period, clamp, round, sum,
    krSpan, krDown, krMoved, krNow, krLeft, krProgress, krDoneDate, dreamProgress, elapsed, pace,
    periodsLeft, niceCeil, suggest, suggestCadence, amountAt, refOf, targetIn, targetNow, closedPeriods,
    eachTarget, pendingReviews, hitRate, streak, parseNum
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Logic;
  else root.Logic = Logic;
})(typeof self !== 'undefined' ? self : this);
