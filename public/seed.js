/* Sample data for the demo. People, plates, licences and challans here are invented.
   Plates use the made-up ZY series and phone numbers start with 5, which no Indian mobile does. */
(function (root) {
'use strict';
const C = typeof module !== 'undefined' ? require('./core.js') : root.Core, DAY = C.DAY;
function seed(now) {
  let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647, pickOf = a => a[Math.floor(rnd() * a.length)], D = n => C.dateStr(now + n * DAY);
  const stands = C.GEO.stands.map(s => Object.assign({ open: true }, s)); stands.find(x => x.id === 'kot').open = false;
  const s = { v: 4, rev: 1, seq: { SMG: 40, D: 40, V: 40, P: 10, TR: 60, SC: 20, CH: 60, NP: 30, IN: 20, N: 0, RT: 3, ST: 0 }, demo: { clock: null },
    settings: { demo: true, fare: { min: 40, minKm: 1.5, perKm: 20, nightMult: 1.5, nightStart: '22:00', nightEnd: '05:00', homePerKm: 10, homeMin: 10, homeCap: 40, zoneM: 250, ver: 1 }, challanLimitDays: 30, payDays: 45, stallSec: 180, keepDays: 180, wa: '', helpline: '8277983404' },
    stands, routes: [], users: [
      { id: 'SMG-TP-101', name: 'Traffic officer', role: 'officer', station: 'East', phone: '5000000101', active: true },
      { id: 'SMG-TA-001', name: 'Traffic administrator', role: 'admin', station: 'East', phone: '5000000001', active: true }],
    drivers: [], vehicles: [], passengers: [
      { id: 'P-0001', name: 'Ananya', kn: 'ಅನನ್ಯ', phone: '5550020001', women: true, at: now - 40 * DAY, consentAt: now - 40 * DAY, terms: 1, train: true }],
    permits: [], challans: [], cases: [], inspections: [], trips: [], rentalRequests: [], policeComplaints: [], notes: [], audit: [] };
  /* Exactly 4 seeded drivers: 2 UID (Owner-Driver) + 2 TUID (Rented Auto with named Vehicle Owner)
     [idNum, name, kn, gender, owns, stand, phone, ownerName, ownerPhone, rating, overrides] */
  const L = [
    [1, 'Manjunath H', 'ಮಂಜುನಾಥ್ ಹೆಚ್', 'M', 1, 'rly', '5550010001', null, null, [4.9, 4.8, 4.9, 212, 640], {}],
    [2, 'Ravi Shankar', 'ರವಿ ಶಂಕರ್', 'M', 0, 'rly', '5550010004', 'Ramesh Shetty', '90000-00022', [4.4, 4.2, 4.4, 96, 280], {}],
    [3, 'Imran Pasha', 'ಇಮ್ರಾನ್ ಪಾಷಾ', 'M', 0, 'ksr', '5550010002', 'Suresh Gowda', '90000-00021', [4.6, 4.1, 4.5, 130, 402], { fc: -12 }],
    [5, 'Prakash Naik', 'ಪ್ರಕಾಶ್ ನಾಯ್ಕ್', 'M', 1, 'pvt', '5550010003', null, null, [4.5, 4.4, 4.6, 88, 260], {}]];
  L.forEach(x => {
    const [n, name, kn, gender, owns, stand, phone, ownerName, ownerPhone, b, o] = x, id = 'D-' + String(n).padStart(4, '0'), vid = 'V-' + String(n).padStart(4, '0'), st = o.status || 'approved', pend = st === 'pending', q = 'SMPL', ds = pend ? 'pending' : 'ok';
    const plate = 'KA-14-ZY-' + (1000 + n * 37), v = { id: vid, plate, model: pickOf(['Bajaj RE CNG', 'Bajaj RE LPG', 'Piaggio Ape City', 'TVS King', 'Mahindra Treo (electric)']), ownerId: owns ? id : 'D-0001', ownerName: owns ? name : ownerName, ownerPhone: owns ? phone : ownerPhone, status: pend ? 'pending' : 'approved', at: now - 200 * DAY, code: C.code('V', vid + plate),
      docs: { rc: { no: 'RC-' + q + '-' + (4100 + n), exp: D(900 + n * 20), status: ds, imageUrl: `/assets/drivers/${id}/rc.svg` }, fc: { no: 'FC-' + q + '-' + (5100 + n), exp: D(o.fc != null ? o.fc : 90 + n * 13), status: ds, imageUrl: `/assets/drivers/${id}/fc.svg` }, ins: { no: 'INS-' + q + '-' + (6100 + n), exp: D(o.ins != null ? o.ins : 70 + n * 11), status: ds, imageUrl: `/assets/drivers/${id}/insurance.svg` }, permit: { no: 'CP-' + q + '-' + (7100 + n), exp: D(400 + n * 15), status: ds, imageUrl: `/assets/drivers/${id}/permit.svg` }, puc: { no: 'PUC-' + q + '-' + (8100 + n), exp: D(o.puc != null ? o.puc : 45 + n * 7), status: ds, imageUrl: `/assets/drivers/${id}/puc.svg` } } };
    s.vehicles.push(v);
    const pFile = { 1: 'manjunath.png', 2: 'ravi.png', 3: 'imran.png', 5: 'prakash.png' }[n];
    const pUrl = pFile ? `/assets/drivers/${pFile}` : `/assets/drivers/${id}/photo.svg`;
    s.drivers.push({ id, name, kn, phone, aadhaar4: String(1200 + n * 31), gender, photo: pUrl, photoUrl: pUrl, look: n * 5, owns: !!owns, ownerName: owns ? null : ownerName, ownerPhone: owns ? null : ownerPhone, status: st, note: o.note || '', at: now - (pend ? 0.2 : 190) * DAY, consentAt: now - 190 * DAY, terms: 1, train: n !== 2, sample: true, online: st === 'approved' && name !== 'Prakash Naik', queued: n, standId: stand, vehicleId: vid, smg: pend ? null : 'SMG ' + (2000 + n), uid: owns && !pend ? C.code('U', id + '|seed') : null, tuid: owns ? null : C.code('T', id + '|' + vid + '|seed'), since: now - 2 * DAY, oldIds: owns ? [] : [{ code: C.code('T', id + '|old|seed'), vehicleId: 'V-0022', till: now - 2 * DAY }],
      base: b[3] ? { driver: b[0], vehicle: b[1], safety: b[2], n: b[3], trips: b[4] } : null, docs: { dl: { no: 'DL-' + q + '-' + (2100 + n), exp: D(500 + n * 40), status: ds, imageUrl: `/assets/drivers/${id}/dl.svg` }, badge: { no: 'BDG-' + q + '-' + (3100 + n), exp: D(300 + n * 9), status: ds, imageUrl: `/assets/drivers/${id}/psv_badge.svg` }, pvc: pend ? null : { no: 'PVC-' + q + '-' + (9100 + n), exp: D(120 + n * 10), status: 'ok' } } });
  });
  /* two autos for hire, for the renting flow */
  [[21, 'Bajaj RE CNG'], [22, 'TVS King']].forEach(([n, model]) => { const id = 'V-' + String(n).padStart(4, '0'), plate = 'KA-14-ZY-' + (1000 + n * 37), q = 'SMPL', k = { status: 'ok' }; s.vehicles.push({ id, plate, model, ownerId: 'D-0001', ownerName: 'Manjunath H', ownerPhone: '5550010001', status: 'approved', at: now - 100 * DAY, code: C.code('V', id + plate), docs: { rc: { no: 'RC-' + q + '-41' + n, exp: D(1000), ...k }, fc: { no: 'FC-' + q + '-51' + n, exp: D(200), ...k }, ins: { no: 'INS-' + q + '-61' + n, exp: D(150), ...k }, permit: { no: 'CP-' + q + '-71' + n, exp: D(500), ...k }, puc: { no: 'PUC-' + q + '-81' + n, exp: D(90), ...k } } }); });
  const d = n => s.drivers.find(x => x.id === 'D-' + String(n).padStart(4, '0'));
  const vOf = n => s.vehicles.find(x => x.id === 'V-' + String(n).padStart(4, '0'));
  /* night permits: one active (D-0001), one expired (D-0005) */
  const np = (n, i, from, to, status, note) => { const dr = d(n); if (!dr) return; const x = { id: 'NP-' + String(i).padStart(4, '0'), driverId: dr.id, vehicleId: dr.vehicleId, at: now + (from - 1) * DAY, from: D(from), to: D(to), hours: '22:00 - 05:00', area: 'Railway Station and bus stands', reason: 'Passengers from late trains and early buses need autos.', letter: 'To the Traffic Police, Shivamogga. I request permission to run my auto at night at the railway station and bus stands. I will charge only the approved night fare and carry all my documents.', lang: 'en', sign: { how: 'aadhaar', at: now + (from - 1) * DAY }, status, note: note || '', verdict: 'eligible' }; x.no = 'NP-' + x.from.slice(0, 4) + '-' + x.id.slice(3); if (!['pending', 'rejected'].includes(status)) { x.code = C.code('P', x.id); x.by = 'SMG-TP-101'; x.decidedAt = x.at + 36e5; x.hash = C.sha256([x.no, x.driverId, x.vehicleId, x.from, x.to, x.hours, x.code].join('|')).slice(0, 24); } s.permits.push(x); };
  np(1, 20, -10, 19, 'approved'); np(5, 14, -33, -3, 'approved');
  /* challans (official Karnataka / Shivamogga RTO fine schedule) */
  const ch = (n, i, days, offence, amount, status, x) => { const dr = d(n), vh = vOf(n); if (!dr || !vh) return; s.challans.push(Object.assign({ id: 'CH-' + String(i).padStart(4, '0'), driverId: dr.id, vehicleId: dr.vehicleId, plate: vh.plate, offence, amount, at: now - days * DAY, status, src: 'import', by: 'SMG-TP-101', notices_sent: 0, notice_history: [] }, x)); };
  ch(5, 58, 4, 'overcharge', 500, 'unpaid'); ch(1, 55, 21, 'nometer', 500, 'contested', { contest: { text: 'My meter was at the repair shop. I have the receipt.', at: now - 19 * DAY } }); ch(2, 53, 41, 'parking', 1000, 'unpaid'); ch(2, 52, 18, 'nometer', 500, 'unpaid'); ch(3, 49, 12, 'docs', 2000, 'unpaid');
  s.challans.sort((a, b) => b.at - a.at);
  /* finished rides over two weeks */
  const W = { rly: 13, ksr: 11, pvt: 8, shi: 6, ame: 3, gop: 3, gan: 4, mcg: 5, amb: 5, std: 1, ush: 2, cho: 2, apm: 1, gpl: 1, sme: 2, sah: 3, jnn: 3 }, bag = Object.entries(W).flatMap(([k, n]) => Array(n).fill(k)), places = C.GEO.places, good = s.drivers.filter(x => x.status === 'approved');
  for (let i = 0; i < 46; i++) {
    const sid = pickOf(bag), st = stands.find(x => x.id === sid), to = pickOf(places), here = good.filter(x => x.standId === st.id), dr = here.length ? pickOf(here) : pickOf(good), base = Math.floor((now + 5.5 * 36e5) / DAY) * DAY - 5.5 * 36e5, at = base - Math.ceil(rnd() * 13) * DAY + pickOf([4.75, 5.5, 8, 9.5, 11, 11.3, 13, 16, 17.5, 19.5, 19.8, 21.5, 21.7]) * 36e5 + Math.floor(rnd() * 25) * 6e4;
    const f = C.fare({ settings: s.settings, routes: [] }, { standId: st.id, from: [st.lat, st.lon], to: [to.lat, to.lon], at }); delete f.path; const id = 'TR-' + String(i + 1).padStart(5, '0');
    s.trips.push({ id, at, standId: st.id, driverId: dr.id, vehicleId: dr.vehicleId, passengerId: i === 40 ? 'P-0001' : null, walkin: i !== 40 ? 'Walk-in' : undefined, from: [st.lat, st.lon], to: [to.lat, to.lon], fromName: st.id, toName: to.en, fare: f, status: 'completed', otp: '0000', expect: { code: C.idCode(dr), plate: s.vehicles.find(v => v.id === dr.vehicleId).plate, name: dr.name, smg: dr.smg, auto: s.vehicles.find(v => v.id === dr.vehicleId).code }, log: [{ at, st: 'requested' }, { at: at + 6e5, st: 'riding' }, { at: at + 18e5, st: 'completed' }], pay: { how: rnd() < .55 ? 'upi' : 'cash', at: at + 18e5, amount: f.total, ref: 'DEMO' + (i + 100) }, receipt: 'SR-' + id.slice(3) });
  }
  s.trips.sort((a, b) => b.at - a.at);
  /* complaints */
  const ca = (i, n, days, kind, status, prio, text, x) => { const dr = n ? d(n) : null, vh = n ? vOf(n) : null; s.cases.push(Object.assign({ id: 'SC-' + String(i).padStart(4, '0'), at: now - days * DAY, kind, auto: kind, status, prio, driverId: dr ? dr.id : null, plate: vh ? vh.plate : '', standId: dr ? dr.standId : 'ksr', station: 'East', assigned: 'SMG-TP-101', passengerId: null, text, channel: 'app', repeat: 0, log: [{ at: now - days * DAY, st: 'new', by: 'system' }] }, x)); };
  ca(18, 5, 0.1, 'overcharge', 'new', 1, 'Asked for ₹30 more than the ticket at the bus stand.', { approved: 70, paid: 100, excess: 30, repeat: 1 });
  ca(17, null, 0.6, 'unregistered', 'new', 2, 'Auto without any ID sticker near the private bus stand at 11 pm.', { plate: 'KA-14-ZY-9999', station: 'West' });
  ca(15, 5, 6, 'overcharge', 'investigating', 2, 'Asked for ₹20 more than the ticket fare.', { kn: 'ಟಿಕೆಟ್ ದರಕ್ಕಿಂತ ₹20 ಹೆಚ್ಚು ಕೇಳಿದರು.', approved: 60, paid: 80, excess: 20 });
  ca(12, 1, 15, 'lost', 'closed', 2, 'Left a black bag on the seat.', { finding: 'settled', closedAt: now - 15 * DAY });
  /* Ananya allowed learning, so the sorter knows these two wordings */
  [[11, 9, 'overcharge', 'Took the long way round to raise the bill.'], [10, 11, 'overcharge', 'Went the long way round again, so the bill was bigger.'], [9, 13, 'misconduct', 'Kept staring in the mirror and asking personal questions.']].forEach(x => ca(x[0], null, x[1], x[2], 'closed', 2, x[3], { passengerId: 'P-0001', finding: 'settled', closedAt: now - (x[1] - 1) * DAY, log: [{ at: now - x[1] * DAY, st: 'new', by: 'system' }, { at: now - (x[1] - 1) * DAY, st: 'closed', by: 'SMG-TP-101', note: 'Driver spoken to.' }] }));
  /* inspections */
  const ins = (i, n, days, vio, action, place, note) => { const dr = d(n), vh = vOf(n); if (!dr || !vh) return; s.inspections.push({ id: 'IN-' + String(i).padStart(4, '0'), at: now - days * DAY, officer: 'SMG-TP-101', driverId: dr.id, vehicleId: dr.vehicleId, plate: vh.plate, code: C.idCode(dr), standId: dr.standId, place, night: i % 3 === 0, result: vio.length ? 'violation' : 'ok', violations: vio, action, note }); };
  ins(18, 1, 1, [], 'none', 'Railway Station', 'All documents current.'); ins(17, 5, 4, ['overcharge'], 'challan', 'Private Bus Stand', 'Fare above ticket confirmed.'); ins(16, 3, 6, ['docs'], 'notice', 'KSRTC Bus Stand', 'Fitness certificate lapsed.');
  C.apply(s, { role: 'admin', id: 'SMG-TA-001' }, 'demoClock', { at: null }, { now });
  return s;
}
/* Saved data from an older version: the extra sample people go, everyone who signed up stays with their own records. */
seed.trim = (o, now) => {
  if ((o.v || 0) >= 4) return C.upgrade(o);
  const f = seed(now), own = p => !/^55500[12]00/.test(p.phone || ''), P = (o.passengers || []).filter(own), D = (o.drivers || []).filter(own), pid = P.map(x => x.id), did = D.map(x => x.id), mine = x => did.includes(x.driverId), has = (a, x) => a.some(y => y.id === x.id), add = (k, L) => { f[k] = L.filter(x => !has(f[k], x)).concat(f[k]); };
  add('passengers', P); add('drivers', D); add('vehicles', (o.vehicles || []).filter(v => did.includes(v.ownerId))); ['permits', 'challans', 'inspections'].forEach(k => add(k, (o[k] || []).filter(mine)));
  add('trips', (o.trips || []).filter(t => t.status === 'completed' && (pid.includes(t.passengerId) || mine(t)))); add('cases', (o.cases || []).filter(c => pid.includes(c.passengerId) || mine(c)));
  add('users', (o.users || []).filter(u => !/^SMG-(TP-10[12]|TA-001)$/.test(u.id))); f.notes = (o.notes || []).filter(n => pid.includes(n.to) || did.includes(n.to)); f.audit = o.audit || []; f.settings = Object.assign(f.settings, o.settings); f.routes = o.routes || [];
  Object.keys(o.seq || {}).forEach(k => { f.seq[k] = Math.max(f.seq[k] || 0, o.seq[k]); }); f.born = o.born; f.rev = (o.rev || 1) + 1; return C.upgrade(f);
};
if (typeof module !== 'undefined') module.exports = seed; else root.Seed = seed;
})(typeof window !== 'undefined' ? window : globalThis);
