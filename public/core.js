/* Payana core: every rule of the system in one file.
   The browser and the server both run this same code, so a rule cannot differ between them.
   apply(state, actor, action, payload, ctx) changes the state or throws; view(state, actor) decides who sees what. */
(function (root) {
'use strict';
const GEO = typeof module !== 'undefined' ? require('./geo.js') : root.GEO, NETD = typeof module !== 'undefined' ? require('./net.js') : root.NET;
const DAY = 864e5, IST = 5.5 * 36e5;

/* ---------- small tools ---------- */
function sha256(msg) {
  const K = sha256.K || (sha256.K = (() => { const p = [], k = []; for (let n = 2; p.length < 64; n++) if (p.every(q => n % q)) { p.push(n); k.push((Math.cbrt(n) % 1 * 4294967296) | 0); } return k; })());
  let H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19].map(x => x | 0);
  const b = Array.from(unescape(encodeURIComponent(msg)), c => c.charCodeAt(0)), L = b.length * 8;
  b.push(128); while (b.length % 64 !== 56) b.push(0);
  for (let i = 7; i >= 0; i--) b.push(i > 3 ? 0 : (L >>> (i * 8)) & 255);
  const r = (x, n) => (x >>> n) | (x << (32 - n));
  for (let o = 0; o < b.length; o += 64) {
    const w = []; for (let i = 0; i < 64; i++) w[i] = i < 16 ? (b[o + i * 4] << 24) | (b[o + i * 4 + 1] << 16) | (b[o + i * 4 + 2] << 8) | b[o + i * 4 + 3]
      : (w[i - 16] + (r(w[i - 15], 7) ^ r(w[i - 15], 18) ^ (w[i - 15] >>> 3)) + w[i - 7] + (r(w[i - 2], 17) ^ r(w[i - 2], 19) ^ (w[i - 2] >>> 10))) | 0;
    let [a, c, d, e, f, g, h, j] = H;
    for (let i = 0; i < 64; i++) {
      const t = (j + (r(f, 6) ^ r(f, 11) ^ r(f, 25)) + ((f & g) ^ (~f & h)) + K[i] + w[i]) | 0;
      const u = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & c) ^ (a & d) ^ (c & d))) | 0;
      j = h; h = g; g = f; f = (e + t) | 0; e = d; d = c; c = a; a = (t + u) | 0;
    }
    H = [a, c, d, e, f, g, h, j].map((x, i) => (x + H[i]) | 0);
  }
  return H.map(x => (x >>> 0).toString(16).padStart(8, '0')).join('');
}
const ABC = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const code = (prefix, seed) => { const h = sha256('sari|' + seed); let s = ''; for (let i = 0; i < 7; i++) s += ABC[parseInt(h.substr(i * 4, 4), 16) % ABC.length]; return prefix + '-' + s; };
const err = (key, extra) => { const e = new Error(key); e.key = key; Object.assign(e, extra); return e; };
const need = (ok, key, extra) => { if (!ok) throw err(key, extra); };
const clip = (s, n) => String(s == null ? '' : s).slice(0, n || 200);
const by = (a, id) => a.find(x => x.id === id);
const sum = a => a.reduce((x, y) => x + y, 0);
const avg = a => a.length ? sum(a) / a.length : 0;

/* Demo clock: the hour can be set to show night features in the daytime. The date stays real. */
function clock(state, real) {
  const c = state.demo && state.demo.clock; if (!c) return real;
  const at = state.demo.setAt || real, d = Math.floor((at + IST) / DAY) * DAY - IST, [h, m] = c.split(':').map(Number);
  return d + h * 36e5 + m * 6e4 + (real - at);
}
const hm = t => { const m = Math.floor(((t + IST) % DAY) / 6e4); return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
const dateStr = t => new Date(t + IST).toISOString().slice(0, 10);
const fromDate = s => Date.parse(s + 'T00:00:00Z') - IST;
const endOf = s => fromDate(s) + DAY - 1;
function isNight(state, t) { const f = state.settings.fare, x = hm(t); return f.nightStart > f.nightEnd ? x >= f.nightStart || x < f.nightEnd : x >= f.nightStart && x < f.nightEnd; }
/* Shared helper: auto-detect day vs. night rate strictly from IST (Asia/Kolkata) 24-hour clock */
function isNightRate(date) {
  const d = date instanceof Date ? date : new Date(date != null ? date : Date.now());
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(d);
  const hPart = parts.find(p => p.type === 'hour');
  const mPart = parts.find(p => p.type === 'minute');
  const hour = hPart ? parseInt(hPart.value, 10) % 24 : new Date(d.getTime() + IST).getUTCHours();
  const minute = mPart ? parseInt(mPart.value, 10) : new Date(d.getTime() + IST).getUTCMinutes();
  return hour >= 22 || hour < 5 || (hour === 5 && minute < 30);
}

/* ---------- distance along Shivamogga's streets ---------- */
function crow(a, b) { const R = 6371, p = Math.PI / 180, x = (b[1] - a[1]) * p * Math.cos((a[0] + b[0]) / 2 * p), y = (b[0] - a[0]) * p; return Math.sqrt(x * x + y * y) * R; }
/* Routes run on the street network in net.js. Main roads are preferred, small lanes count a quarter more when choosing. */
const NET = (() => {
  const S = 256 * 65536, ll = (x, y) => [Math.atan(Math.sinh(Math.PI * (1 - 2 * y / S))) * 180 / Math.PI, x / S * 360 - 180], n = s => parseInt(s, 36), P = NETD.n.split(' ').map(s => { const [x, y] = s.split(','); return [n(x) + NETD.x, n(y) + NETD.y]; }), adj = P.map(() => []), cell = {}, key = (x, y) => (x >> 6) + '_' + (y >> 6);
  const E = NETD.e.split(' ').map((s, e) => { const big = s[0] === '!', [ab, ...d] = (big ? s.slice(1) : s).split(';'), [a, b] = ab.split(',').map(n), L = [P[a]]; let [x, y] = P[a]; d.forEach(q => { const [u, v] = q.split(',').map(n); L.push([x += u, y += v]); }); L.push(P[b]); const at = [0]; for (let i = 1; i < L.length; i++) at.push(at[i - 1] + Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1])); const o = { a, b, L, at, len: at[at.length - 1], w: big ? 1 : 1.25 }; adj[a].push([b, e]); adj[b].push([a, e]); for (let i = 1; i < L.length; i++) { const k = Math.ceil((at[i] - at[i - 1]) / 40); for (let t = 0; t <= k; t++) { const c = key(Math.round(L[i - 1][0] + (L[i][0] - L[i - 1][0]) * t / k), Math.round(L[i - 1][1] + (L[i][1] - L[i - 1][1]) * t / k)); (cell[c] = cell[c] || new Set()).add(e); } } return o; });
  const px = p => { const s = Math.sin(p[0] * Math.PI / 180); return [(p[1] + 180) / 360 * S, (1 - Math.log((1 + s) / (1 - s)) / (2 * Math.PI)) / 2 * S]; };
  /* the closest point on any street */
  function snap(p) {
    const [x, y] = px(p); let best = null;
    for (let r = 1; r < 9 && !(best && best.d < (r - 1) * 64); r++) for (let i = -r; i <= r; i++) for (let k = -r; k <= r; k++) { if (r > 1 && Math.max(Math.abs(i), Math.abs(k)) < r) continue; (cell[((x >> 6) + i) + '_' + ((y >> 6) + k)] || []).forEach(e => { const o = E[e]; for (let q = 1; q < o.L.length; q++) { const A = o.L[q - 1], B = o.L[q], vx = B[0] - A[0], vy = B[1] - A[1], l = vx * vx + vy * vy, t = l ? Math.max(0, Math.min(1, ((x - A[0]) * vx + (y - A[1]) * vy) / l)) : 0, X = A[0] + vx * t, Y = A[1] + vy * t, d = Math.hypot(x - X, y - Y) * (o.w > 1 ? 1.15 : 1); if (!best || d < best.d) best = { d, e, q, at: o.at[q - 1] + Math.sqrt(l) * t, p: [X, Y] }; } }); }
    return best;
  }
  return { P, E, adj, snap, ll, m: lat => 156543.03392 * Math.cos(lat * Math.PI / 180) / 65536 };
})();
const RC = new Map();
function route(a, b) {
  const ck = a.concat(b).map(x => (+x).toFixed(5)).join(); if (RC.has(ck)) return RC.get(ck);
  const s = NET.snap(a), t = NET.snap(b), m = NET.m(a[0]) / 1e3; let out;
  const cut = (o, from, to) => { const r = []; if (from <= to) { for (let i = 0; i < o.L.length; i++) if (o.at[i] > from && o.at[i] < to) r.push(o.L[i]); } else for (let i = o.L.length - 1; i >= 0; i--) if (o.at[i] < from && o.at[i] > to) r.push(o.L[i]); return r; };
  if (!s || !t || s.d > 420 || t.d > 420) out = { km: Math.max(.2, crow(a, b) * 1.3), path: [a, b] };
  else {
    const A = NET.E[s.e], B = NET.E[t.e], g = {}, prev = {}, H = [], T = NET.P[B.a], h = k => Math.hypot(NET.P[k][0] - T[0], NET.P[k][1] - T[1]) - B.len;
    const push = x => { H.push(x); let i = H.length - 1; while (i) { const p = (i - 1) >> 1; if (H[p][0] <= H[i][0]) break; [H[p], H[i]] = [H[i], H[p]]; i = p; } }, pop = () => { const r = H[0], l = H.pop(); if (H.length) { H[0] = l; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= H.length) break; if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++; if (H[i][0] <= H[c][0]) break; [H[c], H[i]] = [H[i], H[c]]; i = c; } } return r; };
    let best = s.e === t.e ? { c: Math.abs(s.at - t.at) * A.w, k: null } : { c: Infinity };
    [[A.a, s.at], [A.b, A.len - s.at]].forEach(([k, d]) => { d *= A.w; if (g[k] == null || d < g[k]) { g[k] = d; prev[k] = null; push([d + h(k), k]); } });
    while (H.length) { const [f, u] = pop(); if (f >= best.c) break; [[B.a, t.at], [B.b, B.len - t.at]].forEach(([k, d]) => { if (k === u && g[u] + d * B.w < best.c) best = { c: g[u] + d * B.w, k: u }; }); NET.adj[u].forEach(([v, e]) => { const c = g[u] + NET.E[e].len * NET.E[e].w; if (g[v] == null || c < g[v] - 1e-9) { g[v] = c; prev[v] = [u, e]; push([c + h(v), v]); } }); }
    if (best.c === Infinity) out = { km: Math.max(.2, crow(a, b) * 1.3), path: [a, b] };
    else {
      let L = [];
      if (best.k == null) L = cut(A, s.at, t.at); else { const seq = []; let k = best.k; while (prev[k]) { seq.unshift([prev[k][0], k, prev[k][1]]); k = prev[k][0]; } L = cut(A, s.at, k === A.a && (k !== A.b || s.at < A.len / 2) ? -1 : A.len + 1); seq.forEach(([u, v, e]) => { const o = NET.E[e]; L.push(...(o.a === u ? o.L : [...o.L].reverse())); }); L.push(...cut(B, best.k === B.a && (best.k !== B.b || t.at < B.len / 2) ? -1 : B.len + 1, t.at)); }
      L = [s.p, ...L, t.p].filter((p, i, q) => !i || Math.hypot(p[0] - q[i - 1][0], p[1] - q[i - 1][1]) > .5); let px_ = 0; for (let i = 1; i < L.length; i++) px_ += Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]);
      const path = [a, ...L.map(p => NET.ll(...p)), b].map(p => [+(+p[0]).toFixed(5), +(+p[1]).toFixed(5)]); out = { km: Math.max(.2, (px_ + s.d + t.d) * m), path };
    }
  }
  if (RC.size > 400) RC.clear(); RC.set(ck, out); return out;
}

/* ---------- nearest auto stand & transparent convenience fee ---------- */
function nearestStandInfo(state, pt) {
  const stands = (state.stands || []).filter(s => s.open);
  const pool = stands.length ? stands : (state.stands || []);
  let best = null, bd = Infinity;
  pool.forEach(s => { const d = crow(pt, [s.lat, s.lon]); if (d < bd) { bd = d; best = s; } });
  return { stand: best, standDistanceKm: best ? Math.round(bd * 10) / 10 : 0 };
}
function calcConvenienceFee(standDistanceKm, atStand) {
  if (atStand || !(standDistanceKm > 0.2)) return 0;
  if (standDistanceKm <= 1.0) return 10;
  if (standDistanceKm <= 2.0) return 15;
  return Math.min(35, Math.round((15 + (standDistanceKm - 2.0) * 5) / 5) * 5);
}
/* ---------- fare: approved table only, no surge ---------- */
function fare(state, q) {
  const f = state.settings.fare;
  const r = q.kmOverride != null && isFinite(q.kmOverride) ? { km: +q.kmOverride, path: q.pathOverride || [q.from, q.to] } : route(q.from, q.to);
  const km = Math.round(r.km * 10) / 10;
  const fixed = (state.routes || []).find(x => x.standId === q.standId && crow([x.lat, x.lon], q.to) * 1000 <= f.zoneM);
  let home = 0, homeKm = 0, freeBufferKm = 0;
  if (q.homeFrom || (q.homeKmOverride != null && +q.homeKmOverride > 0)) {
    homeKm = q.homeKmOverride != null && isFinite(q.homeKmOverride) ? Math.round(+q.homeKmOverride * 10) / 10 : Math.round(route(q.homeFrom, q.from).km * 10) / 10;
    if (homeKm > 0) {
      home = Math.max(f.homeMin, Math.round(homeKm * f.homePerKm));
      freeBufferKm = homeKm;
    }
  }
  const ns = q.from ? nearestStandInfo(state, q.from) : { stand: by(state.stands || [], q.standId), standDistanceKm: 0 };
  const standDistanceKm = q.standDistanceKm != null && isFinite(q.standDistanceKm) ? Math.round(+q.standDistanceKm * 10) / 10 : ns.standDistanceKm;
  const useConv = !!q.convenienceFromStand;
  const convenienceFee = calcConvenienceFee(standDistanceKm, !q.from || (q.atStand && standDistanceKm <= 0.2));
  const freeKm = Math.round((f.minKm + freeBufferKm) * 10) / 10;
  const extraKm = Math.max(0, Math.round((km - freeKm) * 10) / 10);
  const day = fixed ? fixed.fare : Math.round(f.min + extraKm * f.perKm);
  const night = isNight(state, q.at), nightExtra = night ? Math.round(day * (f.nightMult - 1)) : 0;
  const durationMin = q.durationMin != null && isFinite(q.durationMin) ? Math.max(1, Math.round(+q.durationMin)) : Math.max(2, Math.round(km / 22 * 60));
  const pickupAdd = useConv ? convenienceFee : home;
  return { km, durationMin, minKm: f.minKm, min: f.min, perKm: f.perKm, homePerKm: f.homePerKm, freeBufferKm, freeKm, extraKm, day, fixed: !!fixed, night, nightExtra, home: useConv ? 0 : home, homeKm, nearestStand: ns.stand ? { id: ns.stand.id, en: ns.stand.en, kn: ns.stand.kn } : null, standDistanceKm, convenienceFee, total: day + nightExtra + pickupAdd, path: r.path };
}

/* ---------- documents, identity, eligibility ---------- */
const DOCS = { driver: ['dl', 'badge', 'pvc'], vehicle: ['rc', 'fc', 'ins', 'permit', 'puc'] };
function docState(d, now) {
  if (!d || !d.no) return 'missing';
  if (d.status === 'pending') return 'pending';
  if (d.status === 'rejected') return 'rejected';
  if (d.exp) { const e = endOf(d.exp); if (e < now) return 'expired'; if (e - now < 30 * DAY) return 'soon'; }
  return 'valid';
}
const daysLeft = (d, now) => d && d.exp ? Math.ceil((endOf(d.exp) - now) / DAY) - 1 : null;
const vehOf = (s, d) => by(s.vehicles, d.vehicleId) || null;
const idCode = d => d.uid || d.tuid || '';
function docList(s, d, now) {
  const v = vehOf(s, d), out = DOCS.driver.map(k => ({ k, who: 'driver', doc: d.docs[k], st: docState(d.docs[k], now) }));
  DOCS.vehicle.forEach(k => out.push({ k, who: 'vehicle', doc: v && v.docs[k], st: v ? docState(v.docs[k], now) : 'missing' }));
  return out;
}
const docsOk = (s, d, now) => docList(s, d, now).every(x => x.st === 'valid' || x.st === 'soon');
function permitState(p, now) {
  if (p.status !== 'approved') return p.status;
  if (now > endOf(p.to)) return 'expired';
  if (now < fromDate(p.from)) return 'upcoming';
  return 'active';
}
const activePermit = (s, d, now) => s.permits.find(p => p.driverId === d.id && p.vehicleId === d.vehicleId && permitState(p, now) === 'active');
function challanAge(c, now) { return Math.floor((now - c.at) / DAY); }
function permitCheck(s, d, now) {
  const set = s.settings, out = [], add = (k, st, x) => out.push(Object.assign({ k, st }, x));
  add('reg', d.status === 'approved' ? 'ok' : 'bad');
  const bad = docList(s, d, now).filter(x => !['valid', 'soon'].includes(x.st));
  add('docs', bad.length ? 'bad' : 'ok', { list: bad.map(x => x.k) });
  const un = s.challans.filter(c => c.driverId === d.id && c.status === 'unpaid'), old = un.filter(c => challanAge(c, now) > set.challanLimitDays);
  add('challan', old.length ? 'bad' : un.length ? 'warn' : 'ok', { n: un.length, old: old.length, days: un.length ? Math.max(...un.map(c => challanAge(c, now))) : 0, limit: set.challanLimitDays });
  const cont = s.challans.filter(c => c.driverId === d.id && c.status === 'contested').length; if (cont) add('contested', 'info', { n: cont });
  const yr = s.challans.filter(c => c.driverId === d.id && now - c.at < 365 * DAY).length; add('history', yr >= 5 ? 'bad' : yr >= 3 ? 'warn' : 'ok', { n: yr });
  const up = s.cases.filter(c => c.driverId === d.id && c.finding === 'upheld' && now - c.at < 180 * DAY).length; add('cases', up >= 2 ? 'warn' : 'ok', { n: up });
  const verdict = out.some(x => x.st === 'bad') ? 'blocked' : out.some(x => x.st === 'warn') ? 'review' : 'eligible';
  return { list: out, verdict };
}
function stats(s, d) {
  const t = s.trips.filter(x => x.driverId === d.id && x.rating);
  const n = t.length + (d.base ? d.base.n : 0), m = k => n ? (sum(t.map(x => x.rating[k])) + (d.base ? d.base[k] * d.base.n : 0)) / n : 0;
  return { n, driver: m('driver'), vehicle: m('vehicle'), safety: m('safety'), trips: s.trips.filter(x => x.driverId === d.id && x.status === 'completed').length + (d.base ? d.base.trips : 0), returned: s.trips.filter(x => x.driverId === d.id && x.lost && x.lost.status === 'returned').length };
}
const busy = (s, d) => s.trips.some(t => t.driverId === d.id && ['requested', 'accepted', 'arriving', 'arrived', 'riding'].includes(t.status));
/* A driver marks the spot where he is waiting. A mark that is not confirmed for 45 minutes drops off the map.
   Sample drivers have no person behind them, so in demo mode their marks renew by themselves. */
const markAt = (s, d, now) => d.sample && s.settings.demo ? now - ((d.look * 3 + Math.floor(now / 6e4)) % 19) * 6e4 : d.markAt || d.queued || 0;
const stale = (s, d, now) => now - markAt(s, d, now) > (s.settings.markMin || 45) * 6e4;
/* why an auto cannot be offered right now; null means it can */
function whyNot(s, d, now) {
  if (d.status !== 'approved') return 'notApproved'; if (!d.vehicleId) return 'noAuto'; if (!docsOk(s, d, now)) return 'docs';
  if (isNight(s, now) && !activePermit(s, d, now)) return 'night'; if (!d.online) return 'offline'; if (stale(s, d, now)) return 'stale'; if (busy(s, d)) return 'busy'; return null;
}
const upheld = (s, d) => s.cases.filter(c => c.driverId === d.id && c.finding === 'upheld').length;
function womenOk(s, d, now) { const r = stats(s, d); return docsOk(s, d, now) && d.docs.pvc && r.safety >= 4.5 && !s.cases.some(c => c.driverId === d.id && c.finding === 'upheld' && ['misconduct', 'unsafe'].includes(c.kind)); }
function challanSummary(s, d, now) {
  const lim = (s.settings && s.settings.challanLimitDays) || 30;
  const unpaid = d ? (s.challans || []).filter(c => c.driverId === d.id && c.status === 'unpaid') : [];
  const total = sum(unpaid.map(c => c.amount));
  const overdue = unpaid.filter(c => challanAge(c, now) > lim).length;
  return { count: unpaid.length, total, overdue, items: unpaid.map(c => ({ id: c.id, offence: c.offence, amount: c.amount, at: c.at, age: challanAge(c, now), over: challanAge(c, now) > lim, notices_sent: c.notices_sent || 0, notice_history: c.notice_history || [] })) };
}
function lastPermitState(s, d, now) {
  const p = activePermit(s, d, now); if (p) return 'active';
  const last = (s.permits || []).filter(x => x.driverId === d.id && ['active', 'upcoming', 'expired', 'suspended', 'cancelled'].includes(permitState(x, now))).sort((x, y) => String(y.to).localeCompare(String(x.to)))[0];
  return last ? permitState(last, now) : 'none';
}
function complianceFlags(s, d, now) {
  const ch = challanSummary(s, d, now), night = isNight(s, now), p = activePermit(s, d, now), permitSt = lastPermitState(s, d, now), noNightPermit = night && !p;
  return { hasFlags: ch.count > 0 || noNightPermit, challanCount: ch.count, challanTotal: ch.total, challanOverdue: ch.overdue, noNightPermit, permitSt, night };
}
const BADGES = ['fair_fare', 'safe_driving', 'polite', 'clean_auto'];
const MILESTONE_PRESETS = ['100 Safe Rides', 'Zero Violations (6 Months)', 'Night-Duty Excellence', 'Commuter Choice'];
function topUidDrivers(s, now) {
  return (s.drivers || []).filter(d => !!d.uid && d.status !== 'rejected').map(d => {
    const r = stats(s, d), v = vehOf(s, d), badges = badgeSummary(s, d), ms = d.milestones || [];
    return { id: d.id, name: d.name, kn: d.kn, photo: d.photo, look: d.look, gender: d.gender, uid: d.uid, smg: d.smg, plate: v ? v.plate : '', avg: +(r.driver.toFixed(2)), count: r.n, trips: r.trips, badges, milestoneCount: ms.length, verified: d.status === 'approved' && docsOk(s, d, now || Date.now()) };
  }).sort((a, b) => b.avg - a.avg || b.count - a.count || b.trips - a.trips).map((x, i) => Object.assign({ rank: i + 1 }, x));
}
function badgeSummary(s, d) {
  if (!d || !d.uid) return [];
  const cnt = {};
  (s.trips || []).forEach(t => { if (t.driverId === d.id && t.rating && Array.isArray(t.rating.badges)) t.rating.badges.forEach(b => { if (BADGES.includes(b)) cnt[b] = (cnt[b] || 0) + 1; }); });
  return Object.entries(cnt).sort((a, b) => b[1] - a[1]).map(([k, count]) => ({ k, count }));
}
function refundSummary(s, d) {
  const pend = d ? (s.trips || []).filter(t => t.driverId === d.id && t.refund && t.refund.status === 'pending') : [];
  return { count: pend.length, total: sum(pend.map(t => t.refund.amount)) };
}
const maskDocNo = n => { const s = String(n || '').trim(); return s.length <= 4 ? s : '••••' + s.slice(-4); };
function buildDocuments(s, d, now, masked) {
  const v = vehOf(s, d);
  const map = [
    ['dl', 'Driving License', d && d.docs && d.docs.dl, 'driver'],
    ['rc', 'RC Card', v && v.docs && v.docs.rc, 'vehicle'],
    ['permit', 'Auto Permit', v && v.docs && v.docs.permit, 'vehicle'],
    ['fc', 'Fitness Certificate', v && v.docs && v.docs.fc, 'vehicle'],
    ['puc', 'PUC Certificate', v && v.docs && v.docs.puc, 'vehicle'],
    ['insurance', 'Insurance', v && v.docs && v.docs.ins, 'vehicle'],
    ['psv_badge', 'PSV Badge', d && d.docs && d.docs.badge, 'driver']
  ];
  const isSeeded = !!(d && (d.sample || /^D-000[1235]$/.test(d.id || '')));
  const isTuid = !!(d && (!d.owns || (!d.uid && d.tuid)));
  const ownerName = (v && v.ownerName) || (d && d.ownerName) || (d ? d.name : '');
  const ownerPhone = (v && v.ownerPhone) || (d && d.ownerPhone) || '';
  const isImg = u => typeof u === 'string' && /^(data:image\/|\/assets\/)/.test(u);
  const out = {};
  map.forEach(([key, label, doc, who]) => {
    const rawNo = doc && doc.no ? doc.no : '';
    const st = docState(doc, now);
    const uploadedImg = doc && isImg(doc.file) ? doc.file : null;
    const seedImg = doc && isImg(doc.imageUrl) ? doc.imageUrl : (isSeeded ? `/assets/drivers/${d.id}/${key}.svg` : null);
    const holderType = isTuid && who === 'vehicle' ? 'owner' : 'driver';
    const holderName = holderType === 'owner' ? (ownerName || 'Vehicle Owner') : (d ? d.name : '');
    out[key] = {
      key, label, who, holderType, holderName,
      ownerPhone: holderType === 'owner' ? ownerPhone : null,
      coreKey: key === 'insurance' ? 'ins' : key === 'psv_badge' ? 'badge' : key,
      targetId: who === 'vehicle' ? (v ? v.id : null) : (d ? d.id : null),
      number: masked ? maskDocNo(rawNo) : rawNo,
      expiry: doc && doc.exp ? doc.exp : null,
      status: st,
      imageUrl: uploadedImg || seedImg,
      isUploaded: !!uploadedImg,
      isPdf: !!(doc && doc.file && /^data:application\/pdf/.test(doc.file))
    };
  });
  return out;
}
function card(s, d, now) {
  const v = vehOf(s, d), r = stats(s, d), p = activePermit(s, d, now), challans = challanSummary(s, d, now), flags = complianceFlags(s, d, now), pendingRefund = refundSummary(s, d);
  const milestones = (d.milestones || []).map(m => ({ id: m.id, title: m.title, note: m.note, at: m.at }));
  const uidRatings = d.uid ? { avg: +(r.driver.toFixed(1)), count: r.n, badges: badgeSummary(s, d) } : null;
  const fullDocs = buildDocuments(s, d, now, true);
  const maskedPreview = { dl: fullDocs.dl, rc: fullDocs.rc };
  const isTuid = !d.owns || (!d.uid && !!d.tuid);
  const ownerName = isTuid ? ((v && v.ownerName) || d.ownerName || 'Vehicle Owner') : d.name;
  const ownerPhone = isTuid ? ((v && v.ownerPhone) || d.ownerPhone || '') : '';
  return { id: d.id, name: d.name, kn: d.kn, photo: d.photo, look: d.look, gender: d.gender, smg: d.smg, idType: d.uid ? 'UID' : 'TUID', isTuid, ownerName, ownerPhone, plate: v ? v.plate : '', model: v ? v.model : '', standId: d.standId, online: d.online, status: d.status, markAt: markAt(s, d, now), q: d.queued || 0,
    docs: docList(s, d, now).map(x => ({ k: x.k, who: x.who, st: x.st })), docPreviews: maskedPreview, docsOk: docsOk(s, d, now), night: !!p, permitSt: flags.permitSt, challans, flags, pendingRefund, milestones, uidRatings, gps: d.gps || null, r, why: whyNot(s, d, now), women: womenOk(s, d, now) };
}
/* what anyone sees after scanning a code: no phone, address or document numbers */
function lookup(s, raw, now) {
  const c = String(raw || '').toUpperCase().replace(/^.*#V-/, '').trim(), night = isNight(s, now);
  let d = s.drivers.find(x => idCode(x) === c), v, p, kind;
  if (d) kind = d.uid ? 'UID' : 'TUID';
  else if ((v = s.vehicles.find(x => x.code === c || x.plate.replace(/\W/g, '') === c.replace(/\W/g, '')))) { kind = 'AUTO'; d = s.drivers.find(x => x.vehicleId === v.id); }
  else if ((p = s.permits.find(x => x.code === c))) { kind = 'PERMIT'; d = by(s.drivers, p.driverId); }
  else { const o = s.drivers.find(x => (x.oldIds || []).some(y => y.code === c)); return o ? { code: c, result: 'retired', night } : { code: c, result: 'unknown', night }; }
  const out = { code: c, kind, night };
  if (p) { const ps = permitState(p, now); out.permit = { no: p.no, st: ps, from: p.from, to: p.to, hours: p.hours, hash: p.hash }; }
  if (!d) { out.result = 'noDriver'; out.plate = v.plate; return out; }
  out.card = card(s, d, now); out.challans = out.card.challans; out.milestones = out.card.milestones; out.uidRatings = d.uid ? out.card.uidRatings : null; out.permitNo = (activePermit(s, d, now) || {}).no;
  out.night_st = out.card.permitSt;
  out.result = d.status === 'suspended' ? 'suspended' : d.status !== 'approved' ? 'unapproved' : p && !['active'].includes(out.permit.st) ? 'permit_' + out.permit.st : !out.card.docsOk ? 'docs' : night && !out.card.night ? (['expired', 'suspended', 'cancelled', 'upcoming'].includes(out.night_st) ? 'permit_' + out.night_st : 'nonight') : 'ok';
  return out;
}

/* ---------- complaints: sorted by plain keyword rules, an officer confirms ---------- */
const KINDS = ['overcharge', 'mismatch', 'refusal', 'misconduct', 'unsafe', 'nometer', 'unregistered', 'lost', 'sos', 'other'];
const WORDS = {
  sos: /\b(help me|danger|kidnap|assault|attack)\b|ಅಪಾಯ|ಕಾಪಾಡಿ|ಹಲ್ಲೆ|ख़तरा|खतरा|बचाओ|हमला|خطرہ|بچاؤ|حملہ/i,
  misconduct: /\b(abus\w*|rude|misbehav\w*|harass\w*|touch\w*|shout\w*|threat\w*)\b|ಅನುಚಿತ|ಕಿರುಕುಳ|ಬೈದ|ನಿಂದ|ಬೆದರಿ|बदतमीज़|बदतमीज|गाली|छेड़|धमक|بدتمیز|گالی|چھیڑ|دھمک/i,
  unsafe: /\b(rash|reckless|speed\w*|drunk|drink\w*|wrong side|unsafe|signal)\b|ಅಡ್ಡಾದಿಡ್ಡಿ|ವೇಗ|ಕುಡಿದ|ಅಪಾಯಕಾರಿ|लापरवाह|शराब|तेज़ चला|तेज चला|نشے|شراب|لاپروا|تیز چلا/i,
  overcharge: /\b(extra|over ?charg\w*|more money|demand\w*|double|too much)\b|ಹೆಚ್ಚುವರಿ|ಹೆಚ್ಚು ಹಣ|ಜಾಸ್ತಿ|ದುಬಾರಿ|ज़्यादा|ज्यादा|अधिक पैसे|زیادہ|اضافی/i,
  nometer: /\bmeter\b|ಮೀಟರ್|मीटर|میٹر/i,
  refusal: /\b(refus\w*|not coming|denied|won'?t come|cancel\w*)\b|ನಿರಾಕರ|ಬರಲ್ಲ|ಬರಲಿಲ್ಲ|इनकार|मना कर|नहीं आया|انکار|منع کر|نہیں آیا/i,
  lost: /\b(lost|left|forgot\w*|bag|phone|purse)\b|ಬಿಟ್ಟ|ಮರೆತ|ಕಳೆದು|ಬ್ಯಾಗ್|छूट गया|छूट गई|भूल गया|भूल गई|खो गया|بھول گیا|بھول گئی|رہ گیا|کھو گیا/i,
  unregistered: /\b(fake|no number|unregistered|no permit|without permit)\b|ನಕಲಿ|ನೋಂದಣಿ ಇಲ್ಲ|नकली|बिना नंबर|جعلی|بغیر نمبر/i };
const PRIO = { sos: 1, misconduct: 1, unsafe: 1, mismatch: 1, unregistered: 2, overcharge: 2, nometer: 2, refusal: 3, lost: 2, other: 3 };
function sortText(t) { for (const k of ['sos', 'misconduct', 'unsafe', 'overcharge', 'nometer', 'unregistered', 'refusal', 'lost']) if (WORDS[k].test(t || '')) return k; return 'other'; }
/* ---------- learning, only from people who said yes ----------
   1. The complaint sorter learns from a complaint after its writer allowed it and an officer closed it.
   2. The busy-spot forecast counts rides of drivers and passengers who allowed it.
   Both are worked out fresh from the records each time. So when someone takes the yes back, or deletes the account, nothing learned from them is left. */
const TERMS = 1;
const SKIP = new Set('the and was were that this for with from has had have not but him his her she they them then than when driver auto rickshaw near'.split(' '));
const toks = t => String(t || '').toLowerCase().replace(/[a-z]{2}[- ]?\d{1,2}[- ]?[a-z]{1,3}[- ]?\d{1,4}/g, ' ').split(/[^\p{L}\p{M}]+/u).filter(w => w.length > 2 && !SKIP.has(w));
function learned(s) {
  const yes = new Set(s.passengers.filter(p => p.train).map(p => p.id)), names = new Set(s.drivers.concat(s.passengers).flatMap(x => toks(x.name))), m = { yes: yes.size + s.drivers.filter(d => d.train).length, n: 0, k: {}, v: {}, w: {}, all: new Set() };
  s.cases.forEach(c => { if (!yes.has(c.passengerId) || c.status !== 'closed' || ['sos', 'mismatch', 'lost', 'other'].includes(c.kind)) return; m.n++; m.k[c.kind] = (m.k[c.kind] || 0) + 1; const v = m.v[c.kind] = m.v[c.kind] || {}; toks(c.text).filter(w => !names.has(w)).forEach(w => { v[w] = (v[w] || 0) + 1; m.w[c.kind] = (m.w[c.kind] || 0) + 1; m.all.add(w); }); });
  return m;
}
function suggest(s, text) {
  const k = sortText(text); if (k !== 'other') return { kind: k, by: 'words' }; const m = learned(s), T = [...new Set(toks(text))]; let best = null;
  Object.keys(m.k).forEach(x => { if (T.filter(w => m.v[x][w]).length < 2) return; const p = T.reduce((a, w) => a + Math.log(((m.v[x][w] || 0) + .3) / (m.w[x] + .3 * m.all.size)), Math.log(m.k[x] / m.n)); if (!best || p > best.p) best = { x, p }; });
  return best ? { kind: best.x, by: 'learned', n: m.n } : { kind: 'other', by: 'words' };
}
function forecast(s, now) {
  const ok = new Set(s.drivers.concat(s.passengers).filter(x => x.train).map(x => x.id)), hr = t => +hm(t).slice(0, 2), h = hr(now), c = {}; let n = 0;
  s.trips.forEach(t => { if (t.status !== 'completed' || now - t.at > 28 * DAY || !(ok.has(t.driverId) || ok.has(t.passengerId))) return; const g = Math.abs(hr(t.at) - h); if (Math.min(g, 24 - g) > 1) return; n++; c[t.standId] = (c[t.standId] || 0) + 1; });
  return { n, top: Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 3) };
}
/* names come off old finished rides after the set number of days */
function retain(s, now) { const lim = now - s.settings.keepDays * DAY; let n = 0; s.trips.forEach(t => { if (t.at < lim && t.passengerId) { t.passengerId = null; t.path = null; if (t.fromName === 'home') t.from = null; n++; } }); return n; }
const RTO_VIOLATIONS = {
  overcharge: { key: 'overcharge', label: 'Charged above approved fare / Overcharging', kn: 'ನಿಗದಿತ ದರಕ್ಕಿಂತ ಹೆಚ್ಚು ವಸೂಲಿ', fine: 500 },
  nometer: { key: 'nometer', label: 'Meter not used / Refusal to ply', kn: 'ಮೀಟರ್ ಬಳಸಿಲ್ಲ / ಸವಾರಿ ನಿರಾಕರಣೆ', fine: 500 },
  parking: { key: 'parking', label: 'Wrong parking / No-parking zone', kn: 'ತಪ್ಪು ನಿಲುಗಡೆ / ನೋ-ಪಾರ್ಕಿಂಗ್ ವಲಯ', fine: 1000 },
  signal: { key: 'signal', label: 'Signal jumping / One-way offence', kn: 'ಸಿಗ್ನಲ್ ಜಂಪ್ / ಏಕಮುಖ ಉಲ್ಲಂಘನೆ', fine: 500 },
  mobile: { key: 'mobile', label: 'Using mobile phone while driving', kn: 'ಚಾಲನೆ ವೇಳೆ ಮೊಬೈಲ್ ಬಳಕೆ', fine: 1000 },
  overspeed: { key: 'overspeed', label: 'Overspeeding / Dangerous driving', kn: 'ಅತಿವೇಗ / ಅಪಾಯಕಾರಿ ಚಾಲನೆ', fine: 1000 },
  noinsurance: { key: 'noinsurance', label: 'Driving without valid Insurance', kn: 'ಮಾನ್ಯ ವಿಮೆ ಇಲ್ಲದೆ ಚಾಲನೆ', fine: 1000 },
  nodl: { key: 'nodl', label: 'Driving without valid Driving Licence', kn: 'ಮಾನ್ಯ ಚಾಲನಾ ಪರವಾನಗಿ ಇಲ್ಲದೆ ಚಾಲನೆ', fine: 1000 },
  docs: { key: 'docs', label: 'Lapsed documents (FC / PUC / Permit)', kn: 'ಅವಧಿ ಮುಗಿದ ದಾಖಲೆಗಳು (FC / PUC / ಪರ್ಮಿಟ್)', fine: 2000 },
  misbehaving: { key: 'misbehaving', label: 'Misbehaving with Traffic Police', kn: 'ಸಂಚಾರ ಪೊಲೀಸರೊಂದಿಗೆ ಅನುಚಿತ ವರ್ತನೆ', fine: 2000 }
};
const OFFENCES = { overcharge: 500, nometer: 500, parking: 1000, signal: 500, mobile: 1000, overspeed: 1000, noinsurance: 1000, nodl: 1000, docs: 2000, misbehaving: 2000, nopermit: 5000, nonight: 1000, unsafe: 1000, refusal: 500, wrongid: 1000 };
const rtoFine = k => { if (RTO_VIOLATIONS[k]) return RTO_VIOLATIONS[k].fine; if (OFFENCES[k] != null) return OFFENCES[k]; const f = Object.values(RTO_VIOLATIONS).find(v => v.label.toLowerCase() === String(k || '').toLowerCase()); return f ? f.fine : 0; };

/* ---------- audit trail: each entry carries the hash of the one before it ---------- */
function audit(s, actor, act, target, detail, now) {
  const last = s.audit[s.audit.length - 1], e = { n: (last ? last.n : 0) + 1, at: now, who: actor.id || actor.role, role: actor.role, act, target: target || '', detail: clip(detail, 160), prev: last ? last.hash : 'start' };
  e.hash = sha256([e.n, e.at, e.who, e.role, e.act, e.target, e.detail, e.prev].join('|')); s.audit.push(e); if (s.audit.length > 600) { s.audit.shift(); }
}
function auditCheck(s) { for (let i = 0; i < s.audit.length; i++) { const e = s.audit[i]; if (e.hash !== sha256([e.n, e.at, e.who, e.role, e.act, e.target, e.detail, e.prev].join('|')) || (i && e.prev !== s.audit[i - 1].hash)) return { ok: false, n: e.n }; } return { ok: true, n: s.audit.length }; }

/* ---------- actions ---------- */
const nextNo = (s, k) => (s.seq[k] = (s.seq[k] || 0) + 1);
const nid = (s, k, w) => k + '-' + String(nextNo(s, k)).padStart(w || 4, '0');
function notify(s, to, en, kn, now, go, meta) { s.notes.push(Object.assign({ id: nid(s, 'N'), to, en, kn, at: now, go }, meta || {})); if (s.notes.length > 200) s.notes.shift(); }
const mine = (a, o, k) => need(o && o[k] === a.id, 'notYours');
const isPolice = a => a.role === 'officer' || a.role === 'admin';
function setAuto(s, d, vid, now) { /* renters get a new temporary ID each time the auto changes */
  if (d.tuid) (d.oldIds = d.oldIds || []).unshift({ code: d.tuid, vehicleId: d.vehicleId, till: now }); d.oldIds = (d.oldIds || []).slice(0, 10);
  d.vehicleId = vid; d.tuid = vid ? code('T', d.id + '|' + vid + '|' + now) : null; d.since = now; if (!vid) d.online = false;
}
function openCase(s, c, now) {
  const d = c.driverId && by(s.drivers, c.driverId), st = by(s.stands, c.standId || (d && d.standId) || 'ksr'), station = st ? st.station : 'West';
  const officer = s.users.find(u => u.role === 'officer' && u.station === station && u.active) || s.users.find(u => u.role === 'officer');
  const x = Object.assign({ id: nid(s, 'SC'), at: now, status: 'new', prio: PRIO[c.kind] || 3, station, assigned: officer && officer.id, log: [{ at: now, st: 'new', by: 'system' }], channel: 'app' }, c);
  x.repeat = c.driverId ? s.cases.filter(o => o.driverId === c.driverId && o.kind === c.kind && now - o.at < 30 * DAY).length : 0;
  if (x.repeat >= 2) x.prio = 1; s.cases.unshift(x); return x;
}
function newTrip(s, p, now, extra) {
  const st = by(s.stands, p.standId); need(st && st.open, 'standClosed');
  need(p.to && isFinite(p.to[0]) && isFinite(p.to[1]), 'pickDrop');
  const home = p.home && isFinite(p.home[0]) ? p.home : null, from = home || [st.lat, st.lon];
  let riderInfo = null;
  if (p.forOther) {
    const rName = clip(p.riderName, 60).trim(), rPhone = String(p.riderPhone || '').replace(/\D/g, '');
    need(rName, 'needName'); need(/^[5-9]\d{9}$/.test(rPhone), 'badPhone');
    riderInfo = { name: rName, phone: rPhone };
  }
  let d = p.driverId && by(s.drivers, p.driverId);
  const consentRisks = !!p.consentRisks;
  if (d) {
    const w = whyNot(s, d, now);
    if (w === 'night') need(consentRisks, 'autoGone');
    else need(!w, 'autoGone');
  } else d = pick(s, st.id, now, p.women, p.skip);
  need(d, 'noAuto');
  const flags = complianceFlags(s, d, now);
  if (flags.hasFlags && !consentRisks) throw err('needConsent');
  const drvStand = by(s.stands, d.standId);
  const deadheadFrom = home ? (drvStand ? [drvStand.lat, drvStand.lon] : [st.lat, st.lon]) : (drvStand && drvStand.id !== st.id && crow([drvStand.lat, drvStand.lon], [st.lat, st.lon]) > 0.2 ? [drvStand.lat, drvStand.lon] : null);
  const v = vehOf(s, d), f = fare(s, { standId: st.id, from, to: p.to, homeFrom: deadheadFrom, kmOverride: p.kmOverride, pathOverride: p.pathOverride, durationMin: p.durationMin, homeKmOverride: p.homeKmOverride, at: now }), path = f.path; delete f.path;
  const tid = nid(s, 'TR', 5);
  const t = Object.assign({ id: tid, at: now, standId: st.id, driverId: d.id, vehicleId: v.id, from, to: p.to, fromName: home ? (clip(p.pickupLabel, 80) || 'home') : st.id, toName: clip(p.toName, 80), women: !!p.women, forOther: !!riderInfo, riderInfo, fare: f, nearestStand: f.nearestStand || p.nearestStand || null, standDistanceKm: f.standDistanceKm || 0, convenienceFee: f.convenienceFee || 0, path, routeSteps: Array.isArray(p.stepsOverride) ? p.stepsOverride.slice(0, 40) : [],
    status: 'requested', otp: String(1000 + parseInt(sha256(now + '|' + d.id + '|' + tid).slice(0, 6), 16) % 9000), expect: { code: idCode(d), auto: v.code, plate: v.plate, name: d.name, smg: d.smg }, consent: flags.hasFlags ? { at: now, flags } : null, gps: d.gps || null, log: [{ at: now, st: 'requested' }] }, extra);
  s.trips.unshift(t);
  if (flags.hasFlags && consentRisks) {
    const reasons = [];
    if (flags.noNightPermit) reasons.push(flags.permitSt === 'expired' ? 'expired night permit' : 'missing night permit');
    if (flags.challanCount > 0) reasons.push(flags.challanCount + ' pending challan(s) totaling ₹' + flags.challanTotal + (flags.challanOverdue ? ' (' + flags.challanOverdue + ' overdue)' : ''));
    const rStr = reasons.join(' and ');
    const rKn = (flags.noNightPermit ? (flags.permitSt === 'expired' ? 'ಅವಧಿ ಮುಗಿದ ರಾತ್ರಿ ಪರವಾನಗಿ' : 'ರಾತ್ರಿ ಪರವಾನಗಿ ಇಲ್ಲ') : '') + (flags.noNightPermit && flags.challanCount > 0 ? ' ಮತ್ತು ' : '') + (flags.challanCount > 0 ? `${flags.challanCount} ಬಾಕಿ ಚಲನ್ (₹${flags.challanTotal})` : '');
    notify(s, 'police', `Compliance override (${t.id}): ${d.name} (${v.plate}) — ${rStr}. PASSENGER GAVE EXPLICIT CONSENT.`, `ನಿಯಮ ಉಲ್ಲಂಘನೆ ಎಚ್ಚರಿಕೆ (${t.id}): ${d.kn || d.name} (${v.plate}) — ${rKn}. ಪ್ರಯಾಣಿಕರು ಸ್ಪಷ್ಟ ಒಪ್ಪಿಗೆ ನೀಡಿದ್ದಾರೆ.`, now, 'drivers', { compliance: true, tripId: t.id, driverId: d.id, passengerConsented: true });
    notify(s, d.id, `Formal warning (${t.id}): Operating with ${rStr} is illegal. This has been logged as a formal warning.`, `ಔಪಚಾರಿಕ ಎಚ್ಚರಿಕೆ (${t.id}): ${rKn} ಇದ್ದು ಆಟೋ ಓಡಿಸುವುದು ಕಾನೂನುಬಾಹಿರ. ಇದನ್ನು ಎಚ್ಚರಿಕೆಯಾಗಿ ದಾಖಲಿಸಲಾಗಿದೆ.`, now, 'dchallan', { warning: true, tripId: t.id });
    d.warnings = (d.warnings || 0) + 1;
    audit(s, { role: 'system', id: 'compliance' }, 'driverWarning', d.id, t.id + ': ' + rStr + ' (passenger consented)', now);
  }
  return t;
}
/* nearest stand first, then the driver who has waited longest there; women's mode ranks by safety */
function pick(s, standId, now, women, skip) {
  const st = by(s.stands, standId), ok = s.drivers.filter(d => !whyNot(s, d, now) && !(skip || []).includes(d.id) && (!women || womenOk(s, d, now)));
  const dist = d => { const x = by(s.stands, d.standId); return x ? crow([st.lat, st.lon], [x.lat, x.lon]) : 99; };
  return ok.sort((a, b) => Math.round(dist(a) * 2) - Math.round(dist(b) * 2) || (women ? stats(s, b).safety - stats(s, a).safety : (a.queued || 0) - (b.queued || 0)))[0];
}
const step = (t, st, now, x) => { t.status = st; t.log.push(Object.assign({ at: now, st }, x)); if (st === 'completed' || st === 'cancelled') t.path = null; };
const cleanDoc = p => { need(p.no && String(p.no).trim().length >= 3, 'needNo'); return { no: clip(p.no, 40).toUpperCase(), exp: /^\d{4}-\d\d-\d\d$/.test(p.exp || '') ? p.exp : null, file: clip(p.file, 350000) || null, status: 'pending' }; };
const PLATE = /^[A-Z]{2}[- ]?\d{1,2}[- ]?[A-Z]{1,3}[- ]?\d{1,4}$/;

const hasActiveRental = (s, d, now) => {
  if (!d || d.uid) return true;
  if (!d.vehicleId) return false;
  const today = dateStr(now);
  return (s.rentalRequests || []).some(r => r.driverId === d.id && r.vehicleId === d.vehicleId && r.status === 'police_notified' && today >= r.fromDate && today <= r.toDate);
};
const ACT = {
  /* sign up, after the phone number is confirmed by OTP */
  registerPassenger: ['guest', (s, a, p, now) => {
    need(!s.passengers.some(x => x.phone === a.phone), 'already'); need(clip(p.name).trim(), 'needName'); need(p.consent, 'needConsent');
    const x = { id: nid(s, 'P'), name: clip(p.name, 60), phone: a.phone, women: !!p.women, at: now, consentAt: now, terms: TERMS, train: !!p.train }; s.passengers.push(x); return { id: x.id, role: 'passenger' };
  }],
  registerDriver: ['guest', (s, a, p, now) => {
    need(!s.drivers.some(x => x.phone === a.phone), 'already'); need(clip(p.name).trim(), 'needName'); need(p.consent, 'needConsent'); need(/^\d{4}$/.test(p.aadhaar4 || ''), 'needAadhaar');
    let id = nid(s, 'D'); while (s.drivers.some(x => x.id === id)) id = nid(s, 'D');
    const d = { id, name: clip(p.name, 60).trim(), phone: a.phone, aadhaar4: p.aadhaar4, gender: p.gender === 'F' ? 'F' : 'M', photo: clip(p.photo, 350000) || null, look: Math.floor(now % 97), owns: !!p.owns, status: 'pending', at: now, consentAt: now, terms: TERMS, train: !!p.train, online: false, standId: null, oldIds: [], docs: { dl: cleanDoc(p.dl || {}), badge: cleanDoc(p.badge || {}), pvc: null } };
    if (p.owns) { const v = p.vehicle || {}, plate = clip(v.plate, 16).toUpperCase().trim(); need(PLATE.test(plate), 'badPlate'); need(!s.vehicles.some(x => x.plate.replace(/\W/g, '') === plate.replace(/\W/g, '')), 'plateUsed');
      let vid = nid(s, 'V'); while (s.vehicles.some(x => x.id === vid)) vid = nid(s, 'V');
      const x = { id: vid, plate, model: clip(v.model, 40) || 'Auto-rickshaw', ownerId: d.id, status: 'pending', at: now, docs: {} }; DOCS.vehicle.forEach(k => { x.docs[k] = cleanDoc(v[k] || {}); }); x.code = code('V', x.id + plate); s.vehicles.push(x); d.vehicleId = x.id; }
    s.drivers.push(d);
    const vPlate = d.vehicleId ? (by(s.vehicles, d.vehicleId) || {}).plate : 'Rented Auto (TUID)';
    (s.users || []).filter(u => u.role === 'admin' && u.active).forEach(adm => {
      notify(s, adm.id, `New Driver Approval Request: ${d.name} (${vPlate})`, `ಹೊಸ ಚಾಲಕ ಅನುಮೋದನೆ ವಿನಂತಿ: ${d.name} (${vPlate})`, now, 'approvals', { approvalReq: true, driverId: d.id, prio: 1 });
    });
    return { id: d.id, role: 'driver', name: d.name, phone: d.phone };
  }],

  /* passenger */
  setWomen: ['passenger', (s, a, p) => { by(s.passengers, a.id).women = !!p.on; }],
  book: ['passenger', (s, a, p, now) => {
    need(!s.trips.some(t => t.passengerId === a.id && ['requested', 'accepted', 'arriving', 'arrived', 'riding'].includes(t.status)), 'oneTrip');
    const t = newTrip(s, p, now, { passengerId: a.id }); notify(s, t.driverId, 'New ride request', 'ಹೊಸ ಸವಾರಿ ವಿನಂತಿ', now, 'home'); return { id: t.id };
  }],
  cancelTrip: ['passenger', (s, a, p, now) => { const t = by(s.trips, p.id); mine(a, t, 'passengerId'); need(['requested', 'accepted', 'arriving', 'arrived'].includes(t.status), 'tooLate'); step(t, 'cancelled', now, { by: 'passenger' }); }],
  reassign: ['passenger', (s, a, p, now) => {
    const t = by(s.trips, p.id); mine(a, t, 'passengerId'); const bad = t.checked && !t.checked.ok; need(['requested', 'accepted', 'arriving'].concat(bad ? 'arrived' : []).includes(t.status), 'tooLate');
    const skip = (t.skip || []).concat(t.driverId), old = t.driverId, was = t.status; t.status = 'hold'; const d = pick(s, t.standId, now, t.women, skip); if (!d) { t.status = was; throw err('noAuto'); }
    const v = vehOf(s, d); t.skip = skip; t.driverId = d.id; t.vehicleId = v.id; t.expect = { code: idCode(d), auto: v.code, plate: v.plate, name: d.name, smg: d.smg }; t.stalled = false; t.checked = null; t.otp = String(1000 + parseInt(sha256(now + '|' + d.id + '|' + t.otp).slice(0, 6), 16) % 9000); step(t, 'requested', now, { why: bad ? 'mismatch' : 'stall', from: old });
    const o = by(s.drivers, old); if (o && !bad) o.stalls = (o.stalls || 0) + 1; notify(s, d.id, 'New ride request', 'ಹೊಸ ಸವಾರಿ ವಿನಂತಿ', now, 'home');
  }],
  checkAuto: ['passenger', (s, a, p, now) => {
    const t = by(s.trips, p.id); mine(a, t, 'passengerId'); const seen = String(p.code || '').toUpperCase().replace(/^.*#V-/, '').trim(); need(seen, 'needNo');
    const norm = x => x.replace(/\W/g, ''), ok = [t.expect.code, t.expect.auto, t.expect.plate].some(x => norm(x) === norm(seen)); t.checked = { ok, seen, at: now };
    if (ok) return { ok: true };
    const L = lookup(s, seen, now), c = openCase(s, { kind: 'mismatch', tripId: t.id, passengerId: a.id, driverId: t.driverId, plate: t.expect.plate, standId: t.standId, text: 'Booked ' + t.expect.code + ' (' + t.expect.plate + '), but the auto showed ' + seen + (L.card && L.card.plate !== seen ? ' (' + L.card.plate + ')' : ''), seen }, now);
    notify(s, 'police', 'ID mismatch reported: ' + c.id, 'ಐಡಿ ಹೊಂದಾಣಿಕೆ ಇಲ್ಲ: ' + c.id, now, 'cases'); return { ok: false, caseId: c.id };
  }],
  payTrip: ['passenger', (s, a, p, now) => {
    const t = by(s.trips, p.id); mine(a, t, 'passengerId'); need(t.status === 'completed', 'tooSoon'); need(!t.pay, 'tooLate');
    t.paymentStatus = 'awaiting_driver_confirmation';
    t.pay = { how: p.how === 'cash' ? 'cash' : 'upi', at: now, amount: t.fare.total, ref: 'DEMO' + sha256(t.id + now).slice(0, 8).toUpperCase(), status: 'awaiting_driver_confirmation' };
    notify(s, t.driverId, `Passenger marked ${t.pay.how.toUpperCase()} payment of ₹${t.fare.total} (${t.id}). Please confirm receipt.`, `ಪ್ರಯಾಣಿಕರು ₹${t.fare.total} ಪಾವತಿ ಗುರುತಿಸಿದ್ದಾರೆ (${t.id}). ದಯವಿಟ್ಟು ಖಚಿತಪಡಿಸಿ.`, now, 'dhome', { tripId: t.id });
  }],
  confirmPayment: ['driver', (s, a, p, now) => {
    const t = by(s.trips, p.id); mine(a, t, 'driverId'); need(t.status === 'completed', 'tooSoon'); need(t.pay && t.paymentStatus !== 'confirmed', 'bad');
    t.paymentStatus = 'confirmed';
    t.pay.status = 'confirmed';
    t.pay.confirmedAt = now;
    notify(s, t.passengerId, `Payment of ₹${t.fare.total} confirmed by driver (${t.id}).`, `ಚಾಲಕರು ₹${t.fare.total} ಪಾವತಿಯನ್ನು ಖಚಿತಪಡಿಸಿದ್ದಾರೆ (${t.id}).`, now, 'trips', { tripId: t.id });
    return { tripId: t.id, paymentStatus: 'confirmed' };
  }],
  rateTrip: ['passenger', (s, a, p) => {
    const t = by(s.trips, p.id); mine(a, t, 'passengerId'); need(t.status === 'completed', 'tooSoon'); need(!t.rating, 'tooLate');
    const d = by(s.drivers, t.driverId); need(d && d.uid, 'uidOnlyRating');
    const c = x => Math.min(5, Math.max(1, Math.round(+x || 5)));
    const badges = Array.isArray(p.badges) ? [...new Set(p.badges.filter(b => BADGES.includes(b)))] : [];
    t.rating = { driver: c(p.driver), vehicle: c(p.vehicle), safety: c(p.safety), badges };
  }],
  requestRefund: ['passenger', (s, a, p, now) => {
    const t = by(s.trips, p.id); mine(a, t, 'passengerId'); need(t.status === 'completed', 'tooSoon'); need(!t.refund, 'already');
    const amount = Math.round(+p.amount); need(isFinite(amount) && amount > 0 && amount <= 5000, 'bad');
    t.refund = { amount, proof: clip(p.proof, 250000) || null, note: clip(p.note, 240).trim(), status: 'pending', at: now, settledAt: null };
    notify(s, t.driverId, `Overcharge refund requested (${t.id}): ₹${amount}. Please refund to clear flag.`, `ಹೆಚ್ಚುವರಿ ದರ ಮರುಪಾವತಿ ಕೋರಿಕೆ (${t.id}): ₹${amount}.`, now, 'dhome', { refund: true, tripId: t.id });
    notify(s, 'police', `Small overcharge flagged (${t.id}): ${t.expect.plate}, ₹${amount} refund pending.`, `ಸಣ್ಣ ಹೆಚ್ಚುವರಿ ದರ (${t.id}): ${t.expect.plate}, ₹${amount} ಮರುಪಾವತಿ ಬಾಕಿ.`, now, 'drivers', { refund: true, tripId: t.id, driverId: t.driverId });
    return { tripId: t.id, amount, status: 'pending' };
  }],
  settleRefund: ['driver', (s, a, p, now) => {
    const t = by(s.trips, p.id); mine(a, t, 'driverId'); need(t.refund && t.refund.status === 'pending', 'tooLate');
    t.refund.status = 'settled'; t.refund.settledAt = now; t.refund.settledBy = a.id;
    if (t.passengerId) notify(s, t.passengerId, `Refund settled (${t.id}): ₹${t.refund.amount} returned by driver.`, `ಮರುಪಾವತಿ ಪೂರ್ಣ (${t.id}): ₹${t.refund.amount} ಮರಳಿಸಲಾಗಿದೆ.`, now, 'rides', { refund: true, tripId: t.id });
    notify(s, 'police', `Overcharge refund settled (${t.id}): ${t.expect.plate}, ₹${t.refund.amount} cleared.`, `ಮರುಪಾವತಿ ಪೂರ್ಣ (${t.id}): ${t.expect.plate}, ₹${t.refund.amount}.`, now, 'drivers', { refund: true, tripId: t.id, driverId: a.id });
    return { tripId: t.id, amount: t.refund.amount, status: 'settled', settledAt: now };
  }],
  reportPolice: ['driver', (s, a, p, now, real) => {
    const text = clip(p.text, 800).trim(); need(text.length >= 5, 'needText');
    const cat = ['bribe', 'misconduct', 'harassment', 'other'].includes(p.category) ? p.category : 'bribe';
    s.policeComplaints = s.policeComplaints || [];
    /* Strict anonymity: NO driverId, driver name, phone, plate, or SMG stored anywhere */
    const rec = { id: nid(s, 'AC'), at: now, category: cat, badge: clip(p.badge, 24).toUpperCase().trim(), location: clip(p.location, 120).trim(), incidentAt: clip(p.incidentAt, 40).trim(), text, evidence: clip(p.evidence, 250000) || null, status: 'new', anonymous: true, log: [{ at: now, st: 'new', by: 'anonymous' }] };
    s.policeComplaints.unshift(rec);
    audit(s, { role: 'anonymous', id: 'anonymous' }, 'reportPolice', rec.id, cat + (rec.badge ? ' / ' + rec.badge : ''), real);
    (s.users || []).filter(u => u.role === 'admin' && u.active).forEach(adm => notify(s, adm.id, `Anonymous police complaint (${rec.id}): ${cat}${rec.badge ? ' — ' + rec.badge : ''}`, `ಅನಾಮಧೇಯ ಪೊಲೀಸ್ ದೂರು (${rec.id}): ${cat}`, now, 'anon', { anonPolice: true, complaintId: rec.id }));
    return { id: rec.id, status: rec.status, anonymous: true };
  }],
  decidePoliceComplaint: ['admin', (s, a, p, now) => {
    const rec = by(s.policeComplaints || [], p.id); need(rec, 'bad');
    need(['investigating', 'closed'].includes(p.st), 'bad');
    rec.status = p.st; rec.note = clip(p.note, 300); rec.log.push({ at: now, st: p.st, by: a.id, note: rec.note });
    if (p.st === 'closed') rec.closedAt = now;
    return { id: rec.id, status: rec.status };
  }],
  complain: ['passenger,guest,public,police', (s, a, p, now) => {
    const t = p.tripId && by(s.trips, p.tripId); if (t) mine(a, t, 'passengerId'); const text = clip(p.text, 600), plate = clip(p.plate, 16).toUpperCase().trim();
    const sg = suggest(s, text), auto = sg.kind, kind = KINDS.includes(p.kind) ? p.kind : auto; need(t || plate || text.length > 4, 'needText');
    const v = t ? by(s.vehicles, t.vehicleId) : s.vehicles.find(x => x.plate.replace(/\W/g, '') === plate.replace(/\W/g, '')), d = t ? by(s.drivers, t.driverId) : v && s.drivers.find(x => x.vehicleId === v.id);
    const c = openCase(s, { kind: !d && plate && kind === 'other' ? 'unregistered' : kind, auto, autoBy: sg.by, tripId: t ? t.id : null, passengerId: a.role === 'passenger' ? a.id : null, driverId: d ? d.id : null, plate: v ? v.plate : plate, standId: t ? t.standId : null, text, photo: clip(p.photo, 60000) || null, channel: p.channel === 'whatsapp' ? 'whatsapp' : 'app', isAnonymous: true }, now);
    c.anonRef = 'ANON-CASE-' + String(c.id).replace(/\D/g, '').padStart(4, '0');
    c.complainantLabel = 'Anonymous Passenger';
    if (t && kind === 'overcharge') { const paid = Math.max(0, Math.min(5000, +p.paid || 0)); c.approved = t.fare.total; c.paid = paid; c.excess = Math.max(0, paid - t.fare.total); }
    notify(s, 'police', `New anonymous complaint ${c.anonRef} (${c.kind}) — ${c.plate || 'Unregistered'}`, `ಹೊಸ ಅನಾಮಧೇಯ ದೂರು ${c.anonRef}`, now, 'cases');
    if (d) {
      const chCount = (s.challans || []).filter(x => x.driverId === d.id).length;
      const csCount = (s.cases || []).filter(x => x.driverId === d.id && x.kind !== 'sos').length;
      const totalCount = chCount + csCount;
      const subject = `Formal Dispute Notice — Case ${c.anonRef}`;
      const bodyEn = `Category: ${c.kind} | Vehicle: ${c.plate || '-'} | Date: ${dateStr(now)} ${hm(now)} IST | Raised by: Anonymous Passenger. Summary: "${clip(text, 220)}". Total offences/disputes on record: ${totalCount}. Please comply with Traffic Police guidelines and respond if summoned.`;
      const bodyKn = `ವಿಧ: ${c.kind} | ವಾಹನ: ${c.plate || '-'} | ದಿನಾಂಕ: ${dateStr(now)} | ದೂರುದಾರರು: ಅನಾಮಧೇಯ ಪ್ರಯಾಣಿಕರು. ಒಟ್ಟು ದೂರು/ಚಲನ್: ${totalCount}. ದಯವಿಟ್ಟು ಸಂಚಾರ ಪೊಲೀಸ್ ನಿಯಮ ಪಾಲಿಸಿ.`;
      notify(s, d.id, bodyEn, bodyKn, now, 'dhome', { formalNotice: true, warning: true, sender: 'Shivamogga Traffic Police', subject, anonRef: c.anonRef, caseId: c.id, offenceCount: totalCount });
      if (totalCount >= 3) issueOffenceStrike(s, d.id, `Dispute ${c.anonRef} (${c.kind}) — reached ${totalCount} total offences/disputes`, now);
    }
    return { id: c.id, anonRef: c.anonRef, kind: c.kind, isAnonymous: true };
  }],
  sos: ['passenger', (s, a, p, now) => {
    const t = p.tripId && by(s.trips, p.tripId); if (t) mine(a, t, 'passengerId');
    const d = t && by(s.drivers, t.driverId), pa = by(s.passengers, a.id);
    const loc = p.loc && isFinite(p.loc[0]) && isFinite(p.loc[1]) ? [+p.loc[0], +p.loc[1]] : (d && d.gps && isFinite(d.gps.lat) ? [d.gps.lat, d.gps.lon] : (t && t.gps && isFinite(t.gps.lat) ? [t.gps.lat, t.gps.lon] : (t ? t.from : null)));
    const st = by(s.stands, (t && t.standId) || (d && d.standId) || 'ksr'), station = st ? st.station : 'West';
    const activePolice = s.users.filter(u => u.active && (u.role === 'officer' || u.role === 'admin'));
    let tier1 = activePolice.filter(u => u.role === 'officer' && u.station === station);
    if (!tier1.length) tier1 = activePolice.slice(0, 1);
    const tier1Ids = tier1.map(u => u.id);
    const tier2Ids = activePolice.filter(u => !tier1Ids.includes(u.id)).map(u => u.id);
    const gpsStr = loc ? (+loc[0]).toFixed(5) + ', ' + (+loc[1]).toFixed(5) : 'unavailable';
    const riderObj = t && t.riderInfo ? t.riderInfo : (pa ? { name: pa.name, phone: pa.phone } : null);
    const riderStr = riderObj ? riderObj.name + ' (' + riderObj.phone + ')' : 'unknown';
    const drvStr = d ? d.name + ' (' + d.id + (d.smg ? ', ' + d.smg : '') + ')' : 'unknown';
    const plate = t ? t.expect.plate : '';
    const detail = `SOS pressed. Driver: ${drvStr}. Plate: ${plate || 'N/A'}. Rider: ${riderStr}. GPS: ${gpsStr}.`;
    const sosTiers = {
      tier1: { label: 'Tier 1: Nearest Traffic Police (' + station + ')', officers: tier1Ids, at: now },
      tier2: { label: 'Tier 2: All Nearby Officers & Control Room', officers: tier2Ids.concat('control-room'), at: now },
      gps: loc ? { lat: +loc[0], lon: +loc[1] } : null,
      driverId: d ? d.id : null,
      plate,
      rider: riderObj,
      bookedBy: pa ? { name: pa.name, phone: pa.phone } : null
    };
    const c = openCase(s, { kind: 'sos', tripId: t ? t.id : null, passengerId: a.id, driverId: d ? d.id : null, plate, standId: t ? t.standId : null, text: detail, at_loc: loc, sosTiers }, now);
    tier1Ids.forEach(uid => notify(s, uid, `[TIER 1 SOS] ${c.id} | ${plate} | ${drvStr} | Rider: ${riderStr} | GPS: ${gpsStr}`, `[ಹಂತ 1 ತುರ್ತು] ${c.id} | ${plate} | GPS: ${gpsStr}`, now, 'incidents', { tier: 1, caseId: c.id, sos: true }));
    notify(s, 'police', `[TIER 2 SOS — Control Room] ${c.id} | ${plate} | ${drvStr} | Rider: ${riderStr} | GPS: ${gpsStr}`, `[ಹಂತ 2 ತುರ್ತು — ನಿಯಂತ್ರಣ ಕೊಠಡಿ] ${c.id} | ${plate} | GPS: ${gpsStr}`, now, 'incidents', { tier: 2, caseId: c.id, sos: true });
    tier2Ids.forEach(uid => notify(s, uid, `[TIER 2 SOS — Nearby] ${c.id} | ${plate} | ${drvStr} | Rider: ${riderStr} | GPS: ${gpsStr}`, `[ಹಂತ 2 ತುರ್ತು] ${c.id} | ${plate} | GPS: ${gpsStr}`, now, 'incidents', { tier: 2, caseId: c.id, sos: true }));
    return { id: c.id, tiers: { tier1: tier1Ids, tier2: tier2Ids.concat('control-room') }, gps: loc, dial: 'tel:112' };
  }],
  lostItem: ['passenger', (s, a, p, now) => { const t = by(s.trips, p.id); mine(a, t, 'passengerId'); need(clip(p.text).trim(), 'needText'); t.lost = { text: clip(p.text, 200), at: now, status: 'asked' }; const c = openCase(s, { kind: 'lost', tripId: t.id, passengerId: a.id, driverId: t.driverId, plate: t.expect.plate, standId: t.standId, text: clip(p.text, 200) }, now); t.lost.caseId = c.id; notify(s, t.driverId, 'A passenger left something in your auto', 'ಪ್ರಯಾಣಿಕರು ನಿಮ್ಮ ಆಟೋದಲ್ಲಿ ವಸ್ತು ಬಿಟ್ಟಿದ್ದಾರೆ', now, 'rides'); return { id: c.id }; }],

  /* driver */
  setOnline: ['driver', (s, a, p, now) => { const d = by(s.drivers, a.id); if (p.on) { need(hasActiveRental(s, d, now), 'needRental'); const st = by(s.stands, p.standId || d.standId); need(st, 'pickStand'); need(st.open, 'standClosed'); const same = d.online && d.standId === st.id && !stale(s, d, now); d.standId = st.id; d.online = true; d.markAt = now; d.sample = false; const w = whyNot(s, d, now); if (w && w !== 'busy') { d.online = false; throw err('why_' + w); } if (!same) d.queued = now; } else d.online = false; }],
  updateGps: ['driver', (s, a, p, now) => {
    const d = by(s.drivers, a.id); need(d, 'bad');
    need(isFinite(p.lat) && isFinite(p.lon) && +p.lat >= -90 && +p.lat <= 90 && +p.lon >= -180 && +p.lon <= 180, 'bad');
    d.gps = { lat: +(+p.lat).toFixed(5), lon: +(+p.lon).toFixed(5), at: now, src: p.src === 'device' ? 'device' : 'sim', consent: true };
    const t = s.trips.find(x => x.driverId === d.id && ['requested', 'accepted', 'arriving', 'arrived', 'riding'].includes(x.status));
    if (t) t.gps = d.gps;
    return { gps: d.gps };
  }],
  tripStep: ['driver', (s, a, p, now) => {
    const t = by(s.trips, p.id), d = by(s.drivers, a.id); mine(a, t, 'driverId');
    const go = { accept: ['requested', 'accepted'], move: ['accepted', 'arriving'], arrive: ['arriving,accepted', 'arrived'], start: ['arrived', 'riding'], end: ['riding', 'completed'] }[p.do]; need(go && go[0].split(',').includes(t.status), 'tooLate');
    if (p.do === 'start') need(String(p.otp) === t.otp, 'badOtp'); step(t, go[1], now); if (p.do === 'end') { d.queued = d.markAt = now; t.receipt = 'SR-' + t.id.slice(3); }
  }],
  declineTrip: ['driver', (s, a, p, now) => { const t = by(s.trips, p.id); mine(a, t, 'driverId'); need(t.status === 'requested', 'tooLate'); const skip = (t.skip || []).concat(a.id); t.status = 'hold'; const d = pick(s, t.standId, now, t.women, skip); t.skip = skip; if (!d) { step(t, 'cancelled', now, { by: 'none' }); return; } const v = vehOf(s, d); t.driverId = d.id; t.vehicleId = v.id; t.expect = { code: idCode(d), auto: v.code, plate: v.plate, name: d.name, smg: d.smg }; step(t, 'requested', now, { why: 'declined' }); }],
  submitDoc: ['driver', (s, a, p, now) => { const d = by(s.drivers, a.id), v = vehOf(s, d), veh = DOCS.vehicle.includes(p.k); need(veh || DOCS.driver.includes(p.k), 'bad'); need(!veh || (v && (v.ownerId === d.id || d.vehicleId === v.id)), 'notYours'); const o = veh ? v.docs : d.docs, old = o[p.k]; o[p.k] = Object.assign(cleanDoc(p), { prev: old ? { no: old.no, exp: old.exp } : null, sent: now }); notify(s, 'police', 'Document to check: ' + d.name + ' (' + p.k.toUpperCase() + ')', 'ಪರಿಶೀಲಿಸಬೇಕಾದ ದಾಖಲೆ: ' + d.name + ' (' + p.k.toUpperCase() + ')', now, 'docs'); }],
  updateProfile: ['driver', (s, a, p, now) => {
    const d = by(s.drivers, a.id); need(d, 'bad');
    if (p.name != null) {
      const nextName = clip(p.name, 60).trim(); need(nextName, 'needName');
      if (nextName !== d.name) { d.name = nextName; d.kn = ''; }
    }
    if (p.standId && by(s.stands, p.standId)) d.standId = p.standId;
    if (p.lang && ['en', 'kn', 'hi', 'ur'].includes(p.lang)) d.lang = p.lang;
    if (p.photo) { need(/^data:image\//.test(p.photo), 'bad'); d.pendingPhoto = clip(p.photo, 350000); d.photoStatus = 'pending'; }
    d.profileUpdatedAt = now;
    notify(s, 'police', 'Driver profile updated: ' + d.name + (p.photo ? ' (photo pending review)' : ''), 'ಚಾಲಕರ ಪ್ರೊಫೈಲ್ ನವೀಕರಿಸಲಾಗಿದೆ: ' + d.name, now, 'drivers');
    return { ok: true, photoStatus: d.photoStatus || null };
  }],
  decidePhoto: ['police', (s, a, p, now) => {
    const d = by(s.drivers, p.id); need(d && d.pendingPhoto && d.photoStatus === 'pending', 'tooLate');
    if (p.ok) { d.photo = d.pendingPhoto; d.photoStatus = 'approved'; } else { d.photoStatus = 'rejected'; }
    d.pendingPhoto = null;
    notify(s, d.id, p.ok ? 'Profile photo approved and live on your QR card.' : 'Profile photo rejected. Please upload a clear photo.', p.ok ? 'ಪ್ರೊಫೈಲ್ ಫೋಟೋ ಅನುಮೋದನೆಯಾಗಿದೆ.' : 'ಪ್ರೊಫೈಲ್ ಫೋಟೋ ತಿರಸ್ಕೃತವಾಗಿದೆ.', now, 'dhome');
    return { ok: true, photoStatus: d.photoStatus };
  }],
  rentAuto: ['driver', (s, a, p, now) => { const d = by(s.drivers, a.id); need(d.status === 'approved', 'why_notApproved'); need(!d.uid, 'hasUid'); const q = String(p.plate || '').toUpperCase().replace(/^.*#V-/, '').replace(/\W/g, ''), v = s.vehicles.find(x => x.plate.replace(/\W/g, '') === q || x.code.replace(/\W/g, '') === q); need(v, 'noSuchAuto'); need(v.status === 'approved', 'why_docs'); need(!s.drivers.some(x => x.id !== d.id && x.vehicleId === v.id), 'autoTaken'); need(!busy(s, d), 'why_busy'); setAuto(s, d, v.id, now); return { tuid: d.tuid }; }],
  returnAuto: ['driver', (s, a, p, now) => { const d = by(s.drivers, a.id); need(!d.uid, 'hasUid'); need(!busy(s, d), 'why_busy'); setAuto(s, d, null, now); }],
  requestRental: ['driver', (s, a, p, now) => {
    const d = by(s.drivers, a.id); need(d.status === 'approved', 'why_notApproved'); need(!d.uid, 'hasUid');
    const q = p.plate ? String(p.plate).toUpperCase().replace(/\W/g, '') : '';
    const v = (p.vehicleId && by(s.vehicles, p.vehicleId)) || (q && s.vehicles.find(x => x.plate.replace(/\W/g, '') === q)) || (d.vehicleId && by(s.vehicles, d.vehicleId));
    need(v, 'noSuchAuto'); need(v.status === 'approved', 'why_docs');
    const owner = by(s.drivers, v.ownerId); need(owner, 'noOwner');
    const fd = String(p.fromDate || dateStr(now)).trim(), td = String(p.toDate || fd).trim();
    need(/^\d{4}-\d\d-\d\d$/.test(fd) && /^\d{4}-\d\d-\d\d$/.test(td) && td >= fd, 'badDates');
    const days = Math.min(90, Math.round((fromDate(td) - fromDate(fd)) / DAY) + 1);
    s.rentalRequests = s.rentalRequests || [];
    const req = { id: nid(s, 'RR'), driverId: d.id, tuid: d.tuid || code('T', d.id + '|' + v.id + '|' + now), ownerId: owner.id, vehicleId: v.id, plate: v.plate, fromDate: fd, toDate: td, days, status: 'pending_owner', createdAt: now, ownerApprovedAt: null, policeNotifiedAt: null };
    s.rentalRequests.unshift(req);
    notify(s, owner.id, `Rental approval request (${req.id}): ${d.name} (${req.tuid}) requests ${v.plate} from ${fd} to ${td} (${days} days).`, `ಬಾಡಿಗೆ ಅನುಮತಿ ಕೋರಿಕೆ (${req.id}): ${d.kn || d.name} ಅವರು ${v.plate} (${fd} - ${td}) ಕೇಳಿದ್ದಾರೆ.`, now, 'dhome', { rental: true, requestId: req.id });
    return { id: req.id, status: req.status, ownerId: owner.id, tuid: req.tuid };
  }],
  decideRental: ['driver', (s, a, p, now, real) => {
    const req = by(s.rentalRequests || [], p.id); need(req, 'bad'); need(req.ownerId === a.id, 'notYours'); need(req.status === 'pending_owner', 'tooLate');
    const owner = by(s.drivers, a.id), drv = by(s.drivers, req.driverId), ownerName = owner ? owner.name : req.ownerId;
    if (p.ok) {
      if (drv && drv.vehicleId !== req.vehicleId) {
        need(!busy(s, drv), 'why_busy');
        need(!s.drivers.some(x => x.id !== drv.id && x.vehicleId === req.vehicleId), 'autoTaken');
        setAuto(s, drv, req.vehicleId, now); req.tuid = drv.tuid;
      }
      req.ownerApprovedAt = now;
      req.policeNotifiedAt = now;
      req.status = 'police_notified';
      const drvName = drv ? drv.name : req.driverId, drvKn = drv ? (drv.kn || drv.name) : req.driverId;
      notify(s, 'police', `TUID Rental Notice (${req.id}): ${drvName} (${req.tuid}) operating ${req.plate} from ${req.fromDate} to ${req.toDate} (${req.days} days). Approved by owner ${ownerName} — Traffic Police notified automatically.`, `ಟಿಯುಐಡಿ ಬಾಡಿಗೆ ಸೂಚನೆ (${req.id}): ${drvKn} (${req.tuid}), ${req.plate} (${req.fromDate} - ${req.toDate}). ಮಾಲೀಕ ${ownerName} ಒಪ್ಪಿದ್ದಾರೆ — ಪೊಲೀಸರಿಗೆ ತಾನಾಗಿ ತಿಳಿಸಲಾಗಿದೆ.`, now, 'drivers', { rental: true, autoNotified: true, requestId: req.id, driverId: req.driverId, ownerId: req.ownerId, plate: req.plate });
      if (drv) notify(s, drv.id, `Approved by Owner • Police Notified Automatically (${req.id}): ${req.plate} (${req.fromDate} to ${req.toDate}). You are cleared to go on duty.`, `ಮಾಲೀಕರು ಒಪ್ಪಿದ್ದಾರೆ • ಪೊಲೀಸರಿಗೆ ತಾನಾಗಿ ತಿಳಿಸಲಾಗಿದೆ (${req.id}): ${req.plate} (${req.fromDate} - ${req.toDate}). ಕರ್ತವ್ಯ ಆರಂಭಿಸಬಹುದು.`, now, 'dhome', { rental: true, autoNotified: true, requestId: req.id });
      audit(s, { role: 'system', id: 'rental-auto-notice' }, 'rentalPoliceNotified', req.id, `${drvName} (${req.tuid}) / ${req.plate} / ${req.fromDate} to ${req.toDate} (approved by ${ownerName})`, real);
    } else {
      req.status = 'owner_rejected'; req.note = clip(p.note, 200);
      if (drv) notify(s, drv.id, `Owner rejected rental (${req.id}): ${req.plate}${req.note ? ' — ' + req.note : ''}.`, `ಮಾಲೀಕರು ಬಾಡಿಗೆ ತಿರಸ್ಕರಿಸಿದ್ದಾರೆ (${req.id}): ${req.plate}.`, now, 'dhome', { rental: true, requestId: req.id });
    }
    return { id: req.id, status: req.status, tuid: req.tuid, ownerApprovedAt: req.ownerApprovedAt, policeNotifiedAt: req.policeNotifiedAt };
  }],
  applyPermit: ['driver', (s, a, p, now) => {
    const d = by(s.drivers, a.id); need(d.status === 'approved', 'why_notApproved'); need(d.vehicleId, 'why_noAuto'); need(p.sign, 'needSign'); need(!s.permits.some(x => x.driverId === d.id && x.status === 'pending'), 'permitWaiting');
    const days = Math.min(90, Math.max(1, +p.days || 30)), from = dateStr(now), chk = permitCheck(s, d, now);
    const x = { id: nid(s, 'NP'), driverId: d.id, vehicleId: d.vehicleId, at: now, from, to: dateStr(now + (days - 1) * DAY), hours: s.settings.fare.nightStart + ' - ' + s.settings.fare.nightEnd, area: clip(p.area, 80), reason: clip(p.reason, 300), letter: clip(p.letter, 4000), lang: ['en', 'kn', 'hi', 'ur'].includes(p.lang) ? p.lang : 'en', sign: { how: p.sign.how === 'aadhaar' ? 'aadhaar' : 'draw', img: clip(p.sign.img, 40000) || null, at: now }, renew: p.renew || null, status: 'pending', verdict: chk.verdict };
    x.no = 'NP-' + from.slice(0, 4) + '-' + x.id.slice(3); if (chk.verdict === 'blocked') { x.status = 'rejected'; x.auto = true; x.note = chk.list.filter(c => c.st === 'bad').map(c => c.k).join(','); x.decidedAt = now; } else notify(s, 'police', 'Night permit request: ' + d.name, 'ರಾತ್ರಿ ಪರವಾನಗಿ ಅರ್ಜಿ: ' + d.name, now, 'permits');
    s.permits.unshift(x); return { id: x.id, status: x.status };
  }],
  payChallan: ['driver', (s, a, p, now) => { const c = by(s.challans, p.id); mine(a, c, 'driverId'); need(c.status === 'unpaid', 'tooLate'); c.status = 'paid'; c.paidAt = now; c.ref = 'DEMO' + sha256(c.id + now).slice(0, 8).toUpperCase(); }],
  contestChallan: ['driver', (s, a, p, now) => { const c = by(s.challans, p.id); mine(a, c, 'driverId'); need(c.status === 'unpaid', 'tooLate'); need(clip(p.text).trim(), 'needText'); c.status = 'contested'; c.contest = { text: clip(p.text, 300), at: now }; notify(s, 'police', 'Challan contested: ' + c.id, 'ಚಲನ್ ಪ್ರಶ್ನಿಸಲಾಗಿದೆ: ' + c.id, now, 'challans'); }],
  returnItem: ['driver', (s, a, p, now) => { const t = by(s.trips, p.id); mine(a, t, 'driverId'); need(t.lost, 'bad'); t.lost.status = p.found ? 'found' : 'notfound'; const c = by(s.cases, t.lost.caseId); if (c) { c.log.push({ at: now, st: p.found ? 'found' : 'notfound', by: a.id }); c.status = 'ack'; } if (t.passengerId) notify(s, t.passengerId, p.found ? 'The driver has your item' : 'The driver did not find your item', p.found ? 'ನಿಮ್ಮ ವಸ್ತು ಚಾಲಕರ ಬಳಿ ಇದೆ' : 'ಚಾಲಕರಿಗೆ ನಿಮ್ಮ ವಸ್ತು ಸಿಕ್ಕಿಲ್ಲ', now, 'rides'); }],

  /* traffic police & admin */
  decideReg: ['admin', (s, a, p, now) => {
    const d = by(s.drivers, p.id); need(d && ['pending', 'pending_approval'].includes(d.status), 'tooLate');
    if (!p.ok) { need(clip(p.note).trim(), 'needNote'); d.status = 'rejected'; d.note = clip(p.note, 200); notify(s, d.id, 'Registration not approved: ' + d.note, 'ನೋಂದಣಿ ಅನುಮೋದನೆ ಆಗಿಲ್ಲ: ' + d.note, now, 'home'); return; }
    need(p.pvc, 'needPvc'); ['dl', 'badge'].forEach(k => { if (d.docs[k]) d.docs[k].status = 'ok'; }); d.docs.pvc = { no: clip(p.pvc, 40).toUpperCase(), exp: dateStr(now + 365 * DAY), status: 'ok' };
    d.status = 'approved'; d.smg = 'SMG ' + (2000 + nextNo(s, 'SMG')); const v = vehOf(s, d);
    if (d.owns && v) { v.status = 'approved'; DOCS.vehicle.forEach(k => { if (v.docs[k]) v.docs[k].status = 'ok'; }); d.uid = code('U', d.id + '|' + d.phone); } else { d.vehicleId = null; d.tuid = null; }
    notify(s, d.id, 'Approved by Payana Admin! Your number is ' + d.smg, 'ಪಯಣ ಆಡಳಿತಾಧಿಕಾರಿ ಅನುಮೋದನೆ! ನಿಮ್ಮ ಸಂಖ್ಯೆ ' + d.smg, now, 'home');
  }],
  decideDoc: ['admin', (s, a, p, now) => { const o = p.who === 'vehicle' ? by(s.vehicles, p.id) : by(s.drivers, p.id), x = o && o.docs[p.k]; need(x, 'tooLate'); x.status = p.ok ? 'ok' : 'rejected'; x.by = a.id; x.checkedAt = now; const d = p.who === 'vehicle' ? by(s.drivers, o.ownerId) : o; if (d) notify(s, d.id, (p.ok ? 'Document verified by Admin: ' : 'Document flagged/revoked by Admin: ') + p.k.toUpperCase(), (p.ok ? 'ದಾಖಲೆ ಅನುಮೋದನೆ: ' : 'ದಾಖಲೆ ತಿರಸ್ಕಾರ: ') + p.k.toUpperCase(), now, 'docs'); }],
  setStatus: ['police', (s, a, p, now) => { const d = by(s.drivers, p.id); need(d && ['approved', 'suspended'].includes(d.status), 'tooLate'); need(p.on || clip(p.note).trim(), 'needNote'); d.status = p.on ? 'approved' : 'suspended'; d.note = clip(p.note, 200); if (!p.on) d.online = false; notify(s, d.id, p.on ? 'Your registration is active again' : 'Your registration is suspended: ' + d.note, p.on ? 'ನಿಮ್ಮ ನೋಂದಣಿ ಮತ್ತೆ ಸಕ್ರಿಯವಾಗಿದೆ' : 'ನಿಮ್ಮ ನೋಂದಣಿ ಅಮಾನತು: ' + d.note, now, 'home'); }],
  awardMilestone: ['police', (s, a, p, now) => {
    const d = by(s.drivers, p.driverId || p.id); need(d, 'bad');
    const title = clip(p.title, 80).trim(); need(title, 'needName');
    const m = { id: nid(s, 'ML'), title, note: clip(p.note, 240).trim(), preset: clip(p.preset, 40) || null, awardedBy: a.id, at: now };
    d.milestones = d.milestones || [];
    d.milestones.unshift(m);
    notify(s, d.id, `Milestone awarded: ${m.title}${m.note ? ' — ' + m.note : ''}`, `ಪೊಲೀಸ್ ಪ್ರಶಸ್ತಿ: ${m.title}`, now, 'dhome', { milestone: true, milestoneId: m.id });
    return { id: m.id, milestone: m };
  }],
  decidePermit: ['police', (s, a, p, now) => {
    const x = by(s.permits, p.id), d = x && by(s.drivers, x.driverId); need(x, 'bad');
    if (p.do === 'approve') { need(x.status === 'pending', 'tooLate'); need(d.vehicleId === x.vehicleId, 'autoChanged'); const chk = permitCheck(s, d, now); need(chk.verdict !== 'blocked', 'permitBlocked'); x.status = 'approved'; x.code = code('P', x.id + '|' + now); x.hash = sha256([x.no, d.id, x.vehicleId, x.from, x.to, x.hours, x.code].join('|')).slice(0, 24); }
    else if (p.do === 'reject') { need(x.status === 'pending', 'tooLate'); need(clip(p.note).trim(), 'needNote'); x.status = 'rejected'; }
    else if (p.do === 'suspend' || p.do === 'cancel') { need(x.status === 'approved' || x.status === 'suspended', 'tooLate'); need(clip(p.note).trim(), 'needNote'); x.status = p.do === 'suspend' ? 'suspended' : 'cancelled'; }
    else if (p.do === 'resume') { need(x.status === 'suspended', 'tooLate'); x.status = 'approved'; } else throw err('bad');
    x.by = a.id; x.decidedAt = now; if (p.note) x.note = clip(p.note, 200); const W = { approve: ['approved', 'ಅನುಮೋದನೆಯಾಗಿದೆ'], reject: ['rejected', 'ತಿರಸ್ಕೃತವಾಗಿದೆ'], suspend: ['suspended', 'ಅಮಾನತಾಗಿದೆ'], cancel: ['cancelled', 'ರದ್ದಾಗಿದೆ'], resume: ['active again', 'ಮತ್ತೆ ಸಕ್ರಿಯವಾಗಿದೆ'] }[p.do];
    notify(s, d.id, 'Night permit ' + x.no + ' ' + W[0], 'ರಾತ್ರಿ ಪರವಾನಗಿ ' + x.no + ' ' + W[1], now, 'permit');
  }],
  inspect: ['police', (s, a, p, now) => {
    const d = by(s.drivers, p.driverId), v = d ? vehOf(s, d) : null, vio = (p.violations || []).filter(k => OFFENCES[k] != null), act = ['none', 'warning', 'notice', 'challan', 'seized'].includes(p.action) ? p.action : 'none'; need(d || p.plate, 'bad'); need(!(act === 'challan') || vio.length, 'pickViolation');
    const x = { id: nid(s, 'IN'), at: now, officer: a.id, driverId: d ? d.id : null, vehicleId: v ? v.id : null, plate: v ? v.plate : clip(p.plate, 16).toUpperCase(), code: clip(p.code, 16), standId: p.standId || null, place: clip(p.place, 80), night: isNight(s, now), result: vio.length ? 'violation' : 'ok', violations: vio, action: act, note: clip(p.note, 300), photo: clip(p.photo, 60000) || null };
    if (act === 'challan' && d) { const c = { id: nid(s, 'CH'), driverId: d.id, vehicleId: v && v.id, plate: x.plate, offence: vio[0], more: vio.slice(1), amount: sum(vio.map(k => OFFENCES[k])), at: now, status: 'unpaid', src: 'inspection', by: a.id, notices_sent: 0, notice_history: [] }; s.challans.unshift(c); x.challanId = c.id; issueOffenceStrike(s, d.id, `Inspection challan ${c.id} (₹${c.amount}): ${vio.join(', ')}`, now); }
    if (act === 'seized' && d) { d.online = false; d.status = 'suspended'; d.note = 'Auto seized ' + x.id; }
    if (d && p.caseId) { const c = by(s.cases, p.caseId); if (c) c.log.push({ at: now, st: 'inspected', by: a.id, note: x.id }); }
    s.inspections.unshift(x); return { id: x.id, challanId: x.challanId };
  }],
  addChallans: ['police', (s, a, p, now) => {
    let n = 0; const bad = [];
    (p.rows || []).slice(0, 500).forEach((r, i) => {
      const pl = String(r.plate || '').toUpperCase().replace(/\W/g, ''), v = s.vehicles.find(x => x.plate.replace(/\W/g, '') === pl);
      const at = /^\d{4}-\d\d-\d\d$/.test(r.date || '') ? fromDate(r.date) + 12 * 36e5 : now;
      const offKey = clip(r.offence, 60) || 'overcharge';
      const official = rtoFine(offKey);
      const amt = p.src === 'officer' ? official : (official > 0 && !(r.amount > 0) ? official : Math.round(+r.amount || official));
      if (!v || !(amt > 0)) { bad.push(i + 1); return; }
      const no = clip(r.no, 24) || nid(s, 'CH');
      if (by(s.challans, no)) { const c = by(s.challans, no); if (/^paid$/i.test(r.status || '') && c.status !== 'paid') { c.status = 'paid'; c.paidAt = now; n++; } return; }
      const d = s.drivers.find(x => x.vehicleId === v.id) || by(s.drivers, v.ownerId);
      s.challans.unshift({ id: no, driverId: d ? d.id : null, vehicleId: v.id, plate: v.plate, offence: offKey, amount: amt, at, status: /^paid$/i.test(r.status || '') ? 'paid' : 'unpaid', src: p.src || 'import', by: a.id, notices_sent: 0, notice_history: [] });
      if (d) issueOffenceStrike(s, d.id, `Challan ${no} (₹${amt}): ${(RTO_VIOLATIONS[offKey] || {}).label || offKey}`, now);
      n++;
    });
    s.challans.sort((x, y) => y.at - x.at); return { n, bad };
  }],
  setChallan: ['police', (s, a, p, now) => { const c = by(s.challans, p.id); need(c, 'bad'); need(['paid', 'unpaid', 'dropped'].includes(p.st), 'bad'); c.status = p.st; if (p.st === 'paid') c.paidAt = now; c.by = a.id; if (c.driverId) notify(s, c.driverId, 'Challan ' + c.id + ' is now ' + p.st, 'ಚಲನ್ ' + c.id + ' ಸ್ಥಿತಿ ಬದಲಾಗಿದೆ', now, 'challans'); }],
  sendChallanNotice: ['police', (s, a, p, now) => {
    const c = by(s.challans, p.id); need(c, 'bad'); need(c.status === 'unpaid', 'tooLate');
    c.notices_sent = c.notices_sent || 0; c.notice_history = Array.isArray(c.notice_history) ? c.notice_history : [];
    need(c.notices_sent < 3, 'maxNotices');
    c.notices_sent += 1;
    c.notice_history.push({ at: now, by: a.id, no: c.notices_sent });
    if (c.driverId) notify(s, c.driverId, `Formal Warning Notice (${c.notices_sent}/3) for Challan ${c.id} (₹${c.amount}): Pay immediately to avoid UID/Permit suspension.`, `ಔಪಚಾರಿಕ ಎಚ್ಚರಿಕೆ ನೋಟಿಸ್ (${c.notices_sent}/3) — ಚಲನ್ ${c.id} (₹${c.amount}): ತಕ್ಷಣ ಪಾವತಿಸಿ.`, now, 'challans', { notice: true, challanId: c.id, noticeNo: c.notices_sent });
    return { id: c.id, notices_sent: c.notices_sent, notice_history: c.notice_history };
  }],
  suspendByChallan: ['police', (s, a, p, now) => {
    const c = by(s.challans, p.id); need(c, 'bad');
    const age = challanAge(c, now), notices = c.notices_sent || 0;
    need(c.status === 'unpaid' && age >= 15 && notices >= 3, 'suspendLocked');
    const d = c.driverId ? by(s.drivers, c.driverId) : null; need(d, 'bad');
    d.status = 'suspended'; d.online = false; d.note = `Suspended for unpaid challan ${c.id} (${age} days, ${notices}/3 formal notices)`;
    (s.permits || []).forEach(pm => { if (pm.driverId === d.id && pm.status === 'approved') { pm.status = 'suspended'; pm.by = a.id; pm.decidedAt = now; pm.note = `Suspended due to unpaid challan ${c.id}`; } });
    notify(s, d.id, `UID & Night Permit SUSPENDED due to unpaid Challan ${c.id} (₹${c.amount}, ${age} days unpaid, ${notices}/3 notices). Clear dues at Traffic Police desk.`, `ಚಲನ್ ${c.id} ಪಾವತಿಸದ ಕಾರಣ ನಿಮ್ಮ ಯುಐಡಿ ಮತ್ತು ಪರ್ಮಿಟ್ ಅಮಾನತುಗೊಂಡಿದೆ.`, now, 'challans', { suspended: true, challanId: c.id });
    return { id: d.id, status: d.status, challanId: c.id };
  }],
  caseStep: ['police', (s, a, p, now) => {
    const c = by(s.cases, p.id); need(c && c.status !== 'closed', 'tooLate'); need(['ack', 'investigating', 'closed'].includes(p.st), 'bad'); if (p.st === 'closed') { need(['upheld', 'notproved', 'settled'].includes(p.finding), 'needFinding'); need(clip(p.note).trim(), 'needNote'); c.finding = p.finding; c.refund = Math.max(0, Math.min(5000, +p.refund || 0)); c.closedAt = now; const t = c.tripId && by(s.trips, c.tripId); if (c.kind === 'lost' && t && t.lost && p.finding === 'settled') t.lost.status = 'returned'; }
    if (p.kind && KINDS.includes(p.kind)) c.kind = p.kind; c.status = p.st; c.log.push({ at: now, st: p.st, by: a.id, note: clip(p.note, 300) });
    if (p.st === 'closed' && p.finding === 'upheld' && c.driverId) issueOffenceStrike(s, c.driverId, `Verified complaint ${c.id} (${c.kind}): ${clip(p.note, 100)}`, now);
    if (c.passengerId) notify(s, c.passengerId, 'Complaint ' + c.id + ' updated', 'ದೂರು ' + c.id + ' ನವೀಕರಿಸಲಾಗಿದೆ', now, 'cases');
  }],
  counterBook: ['police', (s, a, p, now) => { const t = newTrip(s, p, now, { counter: a.id, walkin: clip(p.name, 40) || 'Walk-in' }); step(t, 'accepted', now); t.receipt = 'SR-' + t.id.slice(3); return { id: t.id }; }],
  counterDone: ['police', (s, a, p, now) => { const t = by(s.trips, p.id); need(t && t.counter && t.status !== 'completed', 'tooLate'); step(t, 'completed', now); }],
  setStand: ['police', (s, a, p) => { let x = by(s.stands, p.id); if (!x) { need(a.role === 'admin', 'forbidden'); need(clip(p.en).trim() && isFinite(p.lat), 'needName'); x = { id: 'st' + nextNo(s, 'ST'), en: clip(p.en, 60), kn: clip(p.kn, 60) || clip(p.en, 60), lat: +p.lat, lon: +p.lon, station: p.station === 'East' ? 'East' : 'West', cap: 6, open: true, counter: false }; s.stands.push(x); } if (p.open != null) x.open = !!p.open; if (p.cap) x.cap = Math.min(60, Math.max(1, +p.cap || 6)); if (p.counter != null) x.counter = !!p.counter; }],

  /* administrator */
  saveFare: ['admin', (s, a, p) => { const f = s.settings.fare; ['min', 'minKm', 'perKm', 'nightMult', 'homePerKm', 'homeMin', 'homeCap', 'zoneM'].forEach(k => { if (p[k] !== '' && isFinite(p[k])) { need(+p[k] >= 0 && +p[k] <= 1000, 'bad'); f[k] = +p[k]; } }); need(f.nightMult >= 1 && f.nightMult <= 2, 'bad'); ['nightStart', 'nightEnd'].forEach(k => { if (/^\d\d:\d\d$/.test(p[k] || '')) f[k] = p[k]; }); f.ver = (f.ver || 1) + 1; }],
  saveRules: ['admin', (s, a, p) => { const x = s.settings; if (+p.challanLimitDays >= 1) x.challanLimitDays = Math.min(365, +p.challanLimitDays); if (+p.stallSec >= 5) x.stallSec = Math.min(900, +p.stallSec); if (+p.keepDays >= 30) x.keepDays = Math.min(3650, +p.keepDays); if (p.wa != null) x.wa = String(p.wa).replace(/\D/g, '').slice(0, 13); if (p.helpline) x.helpline = clip(p.helpline, 16); }],
  saveRoute: ['admin', (s, a, p) => { if (p.remove) { s.routes = s.routes.filter(r => r.id !== p.remove); return; } need(by(s.stands, p.standId) && isFinite(p.lat) && +p.fare > 0, 'bad'); s.routes.push({ id: nid(s, 'RT'), standId: p.standId, toName: clip(p.toName, 80), lat: +p.lat, lon: +p.lon, fare: Math.round(+p.fare) }); }],
  saveUser: ['admin', (s, a, p) => { let u = by(s.users, p.id); if (!u) { need(/^SMG-T[PA]-\d{3}$/.test(p.id || ''), 'badBadge'); u = { id: p.id, role: 'officer', active: true }; s.users.push(u); } need(!(u.id === a.id && p.active === false), 'bad'); if (p.name) u.name = clip(p.name, 40); if (p.station) u.station = p.station === 'East' ? 'East' : 'West'; if (p.role) u.role = p.role === 'admin' ? 'admin' : 'officer'; if (p.phone) u.phone = String(p.phone).replace(/\D/g, '').slice(0, 10); if (p.active != null) u.active = !!p.active; }],

  /* privacy: consent can be given, changed and taken back from the app */
  setConsent: ['passenger,driver', (s, a, p, now) => { need(p.ok, 'needConsent'); const x = by(a.role === 'driver' ? s.drivers : s.passengers, a.id); x.consentAt = now; x.terms = TERMS; x.train = !!p.train; }],
  setTrain: ['passenger,driver', (s, a, p) => { by(a.role === 'driver' ? s.drivers : s.passengers, a.id).train = !!p.on; }],
  setName: ['passenger', (s, a, p) => { need(clip(p.name).trim(), 'needName'); by(s.passengers, a.id).name = clip(p.name, 60).trim(); }],
  eraseMe: ['passenger,driver', (s, a, p, now) => {
    if (a.role === 'passenger') { need(!s.trips.some(t => t.passengerId === a.id && ['accepted', 'arriving', 'arrived', 'riding'].includes(t.status)), 'tripOpen'); s.passengers = s.passengers.filter(x => x.id !== a.id); s.trips.forEach(t => { if (t.passengerId === a.id) { t.passengerId = null; if (t.status === 'requested') t.status = 'cancelled'; if (t.fromName === 'home') { t.from = null; t.path = null; } } }); s.cases.forEach(c => { if (c.passengerId === a.id) { c.passengerId = null; c.at_loc = null; } }); }
    else { const d = by(s.drivers, a.id); need(!busy(s, d), 'tripOpen'); need(!s.challans.some(c => c.driverId === d.id && c.status === 'unpaid'), 'eraseChallan'); need(!s.cases.some(c => c.driverId === d.id && c.status !== 'closed'), 'eraseCase'); s.drivers = s.drivers.filter(x => x.id !== d.id); s.permits.forEach(x => { if (x.driverId === d.id) { x.letter = ''; x.sign = null; if (x.status === 'approved' || x.status === 'pending') x.status = 'cancelled'; } }); s.vehicles = s.vehicles.filter(v => v.ownerId !== d.id); }
    s.notes = s.notes.filter(n => n.to !== a.id);
  }],
  readNotes: ['passenger,driver,police', (s, a) => { s.notes.forEach(n => { if (n.to === a.id || (n.to === 'police' && isPolice(a))) (n.read = n.read || []).includes(a.id) || n.read.push(a.id); }); }],

  /* demo helpers, switched off with settings.demo = false */
  demoClock: ['passenger,driver,police', (s, a, p, now, real) => { need(s.settings.demo, 'forbidden'); s.demo.clock = /^\d\d:\d\d$/.test(p.at || '') ? p.at : null; s.demo.setAt = s.demo.clock ? real : null; }],
  demoDriver: ['passenger,police', (s, a, p, now) => { need(s.settings.demo, 'forbidden'); const t = by(s.trips, p.id); if (!t) return; if (a.role === 'passenger') mine(a, t, 'passengerId'); const n = { requested: 'accepted', accepted: 'arriving', arriving: 'arrived', arrived: 'riding', riding: 'completed' }[t.status]; if (!n) return; if (p.stall) { t.stalled = true; if (t.status === 'requested') step(t, 'accepted', now); return; } step(t, n, now); if (n === 'completed') { t.receipt = 'SR-' + t.id.slice(3); const d = by(s.drivers, t.driverId); if (d) d.queued = now; } }]
};
const QUIET = ['readNotes', 'demoDriver', 'demoClock', 'setWomen', 'setTrain', 'setName', 'updateGps', 'reportPolice'];
function allowed(role, spec) { return spec === 'any' || spec.split(',').some(r => r === role || (r === 'police' && (role === 'officer' || role === 'admin'))); }
function apply(s, actor, type, p, ctx) {
  const a = ACT[type]; need(a, 'bad'); need(allowed(actor.role, a[0]), 'forbidden');
  if (isPolice(actor)) { const u = by(s.users, actor.id); need(u && u.active, 'forbidden'); }
  const real = ctx && ctx.now || Date.now(), now = clock(s, real), out = a[1](s, actor, p || {}, now, real) || {};
  if (!QUIET.includes(type)) audit(s, actor, type, (p && (p.id || p.driverId || p.plate)) || out.id || '', [p && p.do, p && p.st, p && p.action, p && p.note, p && p.ok === false ? 'no' : ''].filter(Boolean).join(' / '), real);
  s.rev = (s.rev || 0) + 1; return out;
}

function fleetTelemetry(s, now) {
  const active = s.drivers.filter(d => d.status === 'approved' && (d.online || busy(s, d)));
  const autos = active.map((d, idx) => {
    const v = vehOf(s, d), t = s.trips.find(x => x.driverId === d.id && ['requested', 'accepted', 'arriving', 'arrived', 'riding'].includes(x.status));
    const st = by(s.stands, d.standId || (t && t.standId)), permit = activePermit(s, d, now), permitSt = lastPermitState(s, d, now);
    let lat = null, lon = null, src = 'sim', at = now;
    if (d.gps && isFinite(d.gps.lat) && isFinite(d.gps.lon)) { lat = d.gps.lat; lon = d.gps.lon; src = d.gps.src || 'sim'; at = d.gps.at || now; }
    else if (t && t.from && t.to) { const frac = t.status === 'riding' ? 0.5 : t.status === 'arriving' ? 0.25 : 0.1; lat = +(t.from[0] + (t.to[0] - t.from[0]) * frac).toFixed(5); lon = +(t.from[1] + (t.to[1] - t.from[1]) * frac).toFixed(5); }
    else if (st) { const off = ((idx % 5) - 2) * 0.0007; lat = +(st.lat + off).toFixed(5); lon = +(st.lon + (((idx * 3) % 5) - 2) * 0.0007).toFixed(5); }
    const nightPermit = !!permit;
    return { id: d.id, name: d.name, kn: d.kn, smg: d.smg, plate: v ? v.plate : '', standId: d.standId, standName: st ? st.en : '', travelling: !!t, status: t ? 'travelling' : 'on_duty', tripId: t ? t.id : null, nightPermit, permitSt, redFlag: !nightPermit, lat, lon, gpsSrc: src, gpsAt: at };
  });
  const withPermit = autos.filter(x => x.nightPermit).length, travelling = autos.filter(x => x.travelling).length;
  return { total: autos.length, travelling, onDuty: autos.length - travelling, withPermit, withoutPermit: autos.length - withPermit, redFlags: autos.filter(x => x.redFlag).length, autos };
}
/* ---------- who may see what ---------- */
function view(s, actor, real) {
  const now = clock(s, real || Date.now()), a = actor || { role: 'public' }, base = { rev: s.rev, now, night: isNight(s, now), demo: s.demo, settings: s.settings, stands: s.stands, routes: s.routes, me: null, role: a.role };
  base.cards = s.drivers.filter(d => d.status === 'approved' && d.online).map(d => card(s, d, now)).filter(c => !c.why || c.why === 'busy');
  base.totals = { drivers: s.drivers.filter(d => d.status === 'approved').length, autos: s.vehicles.filter(v => v.status === 'approved').length, online: base.cards.length, closed: s.cases.filter(c => c.status === 'closed').length };
  if (isPolice(a)) { const u = by(s.users, a.id); if (!u || !u.active) return base; const lr = learned(s); return Object.assign(base, { learn: { yes: lr.yes, n: lr.n }, fleet: fleetTelemetry(s, now), topUid: topUidDrivers(s, now), rentalRequests: s.rentalRequests || [], policeComplaints: a.role === 'admin' ? (s.policeComplaints || []) : null, me: u, drivers: s.drivers, vehicles: s.vehicles, permits: s.permits, challans: s.challans, cases: s.cases, inspections: s.inspections, trips: s.trips, passengers: s.passengers.map(p => ({ id: p.id, name: p.name, phone: p.phone })), users: a.role === 'admin' ? s.users : s.users.map(x => ({ id: x.id, name: x.name, station: x.station, role: x.role })), audit: a.role === 'admin' ? s.audit : null, notes: s.notes.filter(n => n.to === 'police' || n.to === a.id) }); }
  if (a.role === 'driver') { const d = by(s.drivers, a.id); if (!d) return base; const v = vehOf(s, d); const rentList = (s.rentalRequests || []).filter(r => r.driverId === d.id || r.ownerId === d.id).map(r => { const rd = by(s.drivers, r.driverId), ow = by(s.drivers, r.ownerId); return Object.assign({}, r, { driverName: rd ? rd.name : r.driverId, driverKn: rd ? rd.kn : '', ownerName: ow ? ow.name : r.ownerId, ownerKn: ow ? ow.kn : '' }); }); const rentableAutos = s.vehicles.filter(x => x.status === 'approved' && x.ownerId !== d.id && by(s.drivers, x.ownerId)).map(x => { const ow = by(s.drivers, x.ownerId); return { id: x.id, plate: x.plate, model: x.model, ownerId: ow.id, ownerName: ow.name, ownerKn: ow.kn, ownerSmg: ow.smg }; }); const drStats = stats(s, d); const uidRatings = d.uid ? { avg: +(drStats.driver.toFixed(1)), count: drStats.n, badges: badgeSummary(s, d) } : null; const isLive = st => ['requested', 'awaiting_payment', 'accepted', 'arriving', 'arrived', 'riding'].includes(st); return Object.assign(base, { fore: forecast(s, now), me: d, uidRatings, milestones: d.milestones || [], rentalCleared: hasActiveRental(s, d, now), rentalRequests: rentList, rentableAutos, drivers: [d], vehicles: v ? [v] : [], permits: s.permits.filter(x => x.driverId === d.id), challans: s.challans.filter(x => x.driverId === d.id), cases: s.cases.filter(x => x.driverId === d.id && x.kind !== 'sos').map(c => ({ id: c.id, kind: c.kind, at: c.at, status: c.status, finding: c.finding, tripId: c.tripId, driverId: d.id })), trips: s.trips.filter(t => t.driverId === d.id).map(t => { const pa = by(s.passengers, t.passengerId); const liveT = isLive(t.status); return Object.assign({}, t, { otp: undefined, passengerId: undefined, rider: t.riderInfo ? t.riderInfo.name : (liveT ? ((pa && pa.name) || t.walkin || '') : ((pa && pa.name) || t.walkin || '').split(' ')[0]), riderPhone: liveT ? (t.riderInfo ? t.riderInfo.phone : (pa && pa.phone) || undefined) : undefined, forOther: !!t.forOther }); }), notes: s.notes.filter(n => n.to === d.id), inspections: s.inspections.filter(i => i.driverId === d.id) }); }
  if (a.role === 'passenger') { const p = by(s.passengers, a.id); if (!p) return base; const T = s.trips.filter(t => t.passengerId === p.id); const nightBlockedCards = isNight(s, now) ? s.drivers.filter(d => d.status === 'approved' && d.online && whyNot(s, d, now) === 'night').map(d => card(s, d, now)) : []; const isLive = st => ['requested', 'awaiting_rider_consent', 'no_drivers_available', 'awaiting_payment', 'accepted', 'arriving', 'arrived', 'riding'].includes(st); return Object.assign(base, { me: p, nightBlockedCards, trips: T.map(t => { const dr = by(s.drivers, t.driverId); return Object.assign({}, t, { driverPhone: ['accepted', 'arriving', 'arrived', 'riding'].includes(t.status) && dr ? dr.phone : null, card: dr ? card(s, dr, now) : null }); }), cases: s.cases.filter(c => c.passengerId === p.id), notes: s.notes.filter(n => n.to === p.id) }); }
  return base;
}
/* complaint status by number, for people without an account */
function track(s, id) { const c = by(s.cases, String(id || '').toUpperCase().trim()); return c ? { id: c.id, kind: c.kind, at: c.at, status: c.status, finding: c.finding, log: c.log.map(l => ({ at: l.at, st: l.st })) } : null; }
function login(s, role, id) {
  const q = String(id || '').trim();
  if (role === 'police') { const u = s.users.find(x => x.id === q.toUpperCase() && x.active); need(u, 'noBadge'); return { actor: { role: u.role, id: u.id }, phone: u.phone }; }
  need(/^[5-9]\d{9}$/.test(q), 'badPhone'); const x = (role === 'driver' ? s.drivers : s.passengers).find(y => y.phone === q); return { actor: x ? { role, id: x.id } : { role: 'guest', phone: q, want: role }, phone: q };
}

/* ---------- stand demand, for planning ---------- */
function demand(s, now) { return s.stands.map(st => { const t = s.trips.filter(x => x.standId === st.id && now - x.at < 14 * DAY), autos = s.drivers.filter(d => d.standId === st.id && d.status === 'approved').length; return { st, trips: t.length, autos, per: autos ? t.length / autos : t.length }; }); }

/* saved data from an earlier version keeps working */
function upgrade(s) {
  (s.drivers || []).forEach(d => { if (d.sample == null && !d.markAt) d.sample = /^55500100/.test(d.phone || ''); });
  s.rentalRequests = s.rentalRequests || [];
  s.policeComplaints = s.policeComplaints || [];
  s.settings = s.settings || {};
  if (s.settings.lastRtoSync === undefined) s.settings.lastRtoSync = null;
  (s.challans || []).forEach(c => {
    if (typeof c.notices_sent !== 'number') c.notices_sent = 0;
    if (!Array.isArray(c.notice_history)) c.notice_history = [];
    if (c.src === 'import' && c.offence === 'parking' && c.amount === 500) c.amount = 1000;
  });
  if ((s.drivers || []).some(d => d.id === 'D-0001')) (s.vehicles || []).forEach(v => { if (v.ownerId === 'OWNER') v.ownerId = 'D-0001'; });
  const existing = new Set((s.stands || []).map(x => x.id));
  GEO.stands.forEach(st => { if (!existing.has(st.id)) s.stands.push(Object.assign({ open: true }, st)); else { const cur = s.stands.find(x => x.id === st.id); if (cur.virtual == null) cur.virtual = !!st.virtual; } });
  return s;
}
/* Automated warning message & 3-offence escalation notice */
function issueOffenceStrike(s, driverId, reason, now) {
  const d = driverId && by(s.drivers, driverId);
  if (!d) return;
  const chCount = (s.challans || []).filter(c => c.driverId === d.id).length;
  const upheldCount = (s.cases || []).filter(c => c.driverId === d.id && (c.finding === 'upheld' || ['Challan Issued', 'Warning Sent'].includes(c.settlementOutcome))).length;
  const strikes = chCount + upheldCount;
  const strikeLabel = `Strike ${Math.min(3, strikes)} of 3`;
  notify(s, d.id, `Formal Warning (${strikeLabel}): ${reason}. Repeated offences may lead to UID/Permit suspension.`, `ಔಪಚಾರಿಕ ಎಚ್ಚರಿಕೆ (${strikeLabel}): ${reason}.`, now, 'dchallan', { warning: true, strike: strikes, date: now });
  if (strikes >= 3) {
    const msg = `3-OFFENCE ESCALATION: ${d.name} (${(vehOf(s, d) || {}).plate || d.id}) has reached ${strikes} offences — latest: ${reason}. Flagged for immediate review/suspension.`;
    notify(s, 'police', msg, msg, now, 'drivers', { escalation: true, driverId: d.id, strikes, prio: 1 });
    (s.users || []).forEach(u => {
      if (u.active && (u.role === 'officer' || u.role === 'admin')) {
        notify(s, u.id, msg, msg, now, 'drivers', { escalation: true, driverId: d.id, strikes, prio: 1 });
      }
    });
    audit(s, { role: 'system', id: 'escalation' }, 'strike3Escalation', d.id, msg, now);
  }
}
/* Repeat-offender analytics & risk classification for Police & Admin */
function offenderStats(s, now) {
  const kinds = {};
  (s.cases || []).forEach(c => { kinds[c.kind] = (kinds[c.kind] || 0) + 1; });
  (s.challans || []).forEach(c => { kinds[c.offence] = (kinds[c.offence] || 0) + 1; });
  const topEntry = Object.entries(kinds).sort((a, b) => b[1] - a[1])[0];
  const drivers = (s.drivers || []).map(d => {
    const v = vehOf(s, d);
    const ch = (s.challans || []).filter(c => c.driverId === d.id);
    const cs = (s.cases || []).filter(c => c.driverId === d.id && c.kind !== 'sos');
    const breakdown = {};
    ch.forEach(c => { breakdown[c.offence] = (breakdown[c.offence] || 0) + 1; });
    cs.forEach(c => { breakdown[c.kind] = (breakdown[c.kind] || 0) + 1; });
    const dates = [...ch.map(c => c.at), ...cs.map(c => c.at)].filter(Boolean).sort((a, b) => b - a);
    const totalOffences = ch.length + cs.length;
    const recent30 = dates.filter(t => now - t < 30 * DAY).length;
    const strikes = ch.length + cs.filter(c => c.finding === 'upheld' || ['Challan Issued', 'Warning Sent'].includes(c.settlementOutcome)).length;
    const riskLevel = strikes >= 3 || totalOffences >= 3 ? '3-Strike Escalated' : totalOffences >= 2 ? 'Repeat Offender' : totalOffences === 1 ? 'Watchlist' : 'Clean';
    return {
      driverId: d.id, name: d.name, kn: d.kn, plate: v ? v.plate : '-', idType: d.uid ? 'UID' : 'TUID',
      totalOffences, strikes, challans: ch.length, cases: cs.length, breakdown,
      lastOffenceAt: dates[0] || null,
      freqLabel: totalOffences ? `${recent30} in 30d (${totalOffences} total)` : 'None',
      riskLevel
    };
  }).sort((a, b) => b.totalOffences - a.totalOffences || b.strikes - a.strikes);
  return {
    totalComplaints: (s.cases || []).length,
    repeatOffenders: drivers.filter(x => x.totalOffences >= 2).length,
    highRisk: drivers.filter(x => x.totalOffences >= 3 || x.strikes >= 3).length,
    mostCommonViolation: topEntry ? { k: topEntry[0], count: topEntry[1] } : null,
    drivers
  };
}
const CORE = { upgrade, markAt, stale, GEO, DAY, sha256, code, clock, hm, dateStr, isNight, isNightRate, route, crow, nearestStandInfo, calcConvenienceFee, fare, DOCS, docState, daysLeft, docList, docsOk, buildDocuments, permitState, activePermit, permitCheck, challanAge, challanSummary, complianceFlags, refundSummary, fleetTelemetry, hasActiveRental, BADGES, MILESTONE_PRESETS, badgeSummary, topUidDrivers, offenderStats, issueOffenceStrike, stats, card, lookup, KINDS, OFFENCES, RTO_VIOLATIONS, rtoFine, sortText, suggest, learned, forecast, retain, TERMS, auditCheck, apply, view, track, login, demand, idCode, whyNot, by, actions: Object.keys(ACT), PLATE };
if (typeof module !== 'undefined') module.exports = CORE; else root.Core = CORE;
})(typeof window !== 'undefined' ? window : globalThis);
