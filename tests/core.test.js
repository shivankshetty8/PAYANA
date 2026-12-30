'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), Core = require('../public/core.js'), seed = require('../public/seed.js');
const P = { role: 'passenger', id: 'P-0001' }, D1 = { role: 'driver', id: 'D-0001' }, RAVI = { role: 'driver', id: 'D-0002' }, O = { role: 'officer', id: 'SMG-TP-101' }, AD = { role: 'admin', id: 'SMG-TA-001' }, NOW = Date.now();
const make = at => { const s = seed(NOW); if (at) Core.apply(s, O, 'demoClock', { at }, { now: NOW }); return s; };
const act = (s, a, t, p) => Core.apply(s, a, t, p, { now: NOW }), fails = (key, f) => assert.throws(f, e => e.key === key);
const KSR = { to: [13.92892, 75.56818], toName: 'KSRTC Bus Stand' };

test('fare: minimum, distance, night 1.5 times, no surge', () => {
  const s = make('15:00'), q = { standId: 'rly', from: [13.94365, 75.58346], to: KSR.to }, day = Core.fare(s, { ...q, at: Core.clock(s, NOW) }), n = make('23:30'), night = Core.fare(n, { ...q, at: Core.clock(n, NOW) });
  assert.equal(day.total, Math.round(40 + day.extraKm * 20)); assert.equal(night.total, day.day + Math.round(day.day * .5));
  assert.equal(Core.fare(s, { ...q, to: q.from, at: NOW }).day, 40);
});
test('night hours run from 22:00 to 05:00', () => { const s = make(), at = h => Core.isNight(s, Date.parse('2026-12-29T' + h + ':00+05:30')); assert.deepEqual(['21:59', '22:00', '04:59', '05:00'].map(at), [false, true, true, false]); });
test('only autos with a night permit can be booked at night', () => { const s = make('23:30'); assert.ok(Core.view(s, P).cards.every(c => c.night)); fails('autoGone', () => act(s, P, 'book', { standId: 'rly', driverId: 'D-0002', ...KSR })); });
test('lapsed documents take an auto off the list', () => { const s = make('15:00'); assert.ok(!Core.view(s, P).cards.some(c => c.id === 'D-0003')); assert.equal(Core.lookup(s, 'KA-14-ZY-1111', NOW).result, 'docs'); });
test('challan unpaid over 30 days rejects a night permit; contesting or paying clears it', () => {
  const s = make('15:00'), ask = { days: 30, sign: { how: 'aadhaar' } }; assert.equal(act(s, RAVI, 'applyPermit', ask).status, 'rejected'); act(s, RAVI, 'contestChallan', { id: 'CH-0053', text: 'Not my auto that day' }); assert.equal(act(s, RAVI, 'applyPermit', ask).status, 'pending');
});
test('a TUID changes with the auto and the old one stops working', () => { const s = make('15:00'), old = Core.view(s, RAVI).me.tuid, n = act(s, RAVI, 'rentAuto', { plate: 'KA-14-ZY-1777' }).tuid; assert.notEqual(old, n); assert.equal(Core.lookup(s, old, NOW).result, 'retired'); fails('hasUid', () => act(s, D1, 'rentAuto', { plate: 'KA-14-ZY-1814' })); });
test('a wrong auto opens an urgent dispute by itself', () => { const s = make('15:00'), { id } = act(s, P, 'book', { standId: 'rly', driverId: 'D-0001', ...KSR }), r = act(s, P, 'checkAuto', { id, code: 'KA-14-ZY-1074' }); assert.equal(r.ok, false); const c = Core.view(s, O).cases.find(x => x.id === r.caseId); assert.equal(c.kind, 'mismatch'); assert.equal(c.prio, 1); });
test('ride needs the passenger code; overcharge is worked out', () => {
  const s = make('15:00'), { id } = act(s, P, 'book', { standId: 'rly', driverId: 'D-0001', ...KSR }), t = () => s.trips.find(x => x.id === id); assert.equal(Core.view(s, D1).trips[0].otp, undefined);
  ['accept', 'move', 'arrive'].forEach(d => act(s, D1, 'tripStep', { id, do: d })); fails('badOtp', () => act(s, D1, 'tripStep', { id, do: 'start', otp: '1' })); act(s, D1, 'tripStep', { id, do: 'start', otp: t().otp }); act(s, D1, 'tripStep', { id, do: 'end' });
  act(s, P, 'complain', { tripId: id, kind: 'overcharge', paid: t().fare.total + 30, text: 'asked more' }); assert.equal(s.cases[0].excess, 30);
});
test('roles: nobody can do another role\'s work', () => { const s = make(); fails('forbidden', () => act(s, P, 'decidePermit', { id: 'NP-0021', do: 'approve' })); fails('forbidden', () => act(s, O, 'saveFare', { min: 1 })); fails('forbidden', () => act(s, { role: 'public' }, 'addChallans', { rows: [] })); act(s, AD, 'saveFare', { min: 45 }); assert.equal(s.settings.fare.min, 45); });
test('public check shows no phone, Aadhaar or document number', () => { const s = make(), d = s.drivers[0], out = JSON.stringify(Core.lookup(s, d.uid, NOW)); [d.phone, d.docs.dl.no, d.docs.pvc.no].forEach(x => assert.ok(!out.includes(x))); assert.equal(Core.view(s, { role: 'public' }).drivers, undefined); });
test('deleting data removes the person', () => { const s = make(); act(s, P, 'eraseMe'); assert.ok(!JSON.stringify(s).includes('5550020001')); assert.ok(!s.trips.some(t => t.passengerId === 'P-0001')); fails('eraseChallan', () => act(s, RAVI, 'eraseMe')); });
test('activity log shows tampering', () => { const s = make(); act(s, O, 'decidePermit', { id: 'NP-0020', do: 'suspend', note: 'Test audit' }); act(s, O, 'setChallan', { id: 'CH-0058', st: 'paid' }); assert.ok(Core.auditCheck(s).ok); s.audit[0].detail = 'changed'; assert.equal(Core.auditCheck(s).ok, false); });
test('complaints are sorted from English and Kannada words', () => { assert.deepEqual(['driver was drunk', 'asked ₹30 extra', 'ಹೆಚ್ಚು ಹಣ ಕೇಳಿದರು', 'ಕುಡಿದು ಓಡಿಸಿದರು', 'left my bag'].map(Core.sortText), ['unsafe', 'overcharge', 'overcharge', 'unsafe', 'lost']); });
test('swapping a wrong auto gives a new driver and a new ride code', () => { const s = make('15:00'), { id } = act(s, P, 'book', { standId: 'rly', driverId: 'D-0001', ...KSR }), t = () => s.trips.find(x => x.id === id), old = t().otp; act(s, P, 'checkAuto', { id, code: 'KA-14-ZY-1074' }); act(s, P, 'reassign', { id }); assert.notEqual(t().driverId, 'D-0001'); assert.notEqual(t().otp, old); assert.equal(t().checked, null); });
test('expired, suspended, cancelled and missing night permits are told apart', () => { const s = make('23:30'), see = pl => Core.lookup(s, pl, Core.clock(s, NOW)).result; assert.equal(see('KA-14-ZY-1185'), 'permit_expired'); assert.equal(see('KA-14-ZY-1074'), 'nonight'); assert.equal(see('KA-14-ZY-1037'), 'ok'); const p = s.permits.find(x => x.driverId === 'D-0001' && Core.permitState(x, NOW) === 'active'); act(s, O, 'decidePermit', { id: p.id, do: 'suspend', note: 'Test' }); assert.equal(see('KA-14-ZY-1037'), 'permit_suspended'); });
test('a driver marks a spot, keeps the place in line, and drops off when the mark is old', () => {
  const s = make('15:00'), see = t => { const v = structuredClone(s); v.demo.clock = null; return Core.view(v, P, t).cards; }, mark = at => Core.apply(s, D1, 'setOnline', { on: true, standId: 'std' }, { now: at });
  s.demo.clock = null; mark(NOW); const d = s.drivers.find(x => x.id === 'D-0001'), q = d.queued; assert.equal(d.standId, 'std'); mark(NOW + 10 * 6e4); assert.equal(d.queued, q); assert.equal(d.markAt, NOW + 10 * 6e4);
  assert.equal(Core.stale(s, d, NOW + 50 * 6e4), false); assert.equal(Core.stale(s, d, NOW + 56 * 6e4), true); act(s, D1, 'setOnline', { on: false }); assert.equal(d.online, false);
});
test('routes follow the street network', () => { const r = Core.route([13.94365, 75.58346], KSR.to); assert.ok(r.km > 2.6 && r.km < 3.4); assert.ok(r.path.length > 20); });
test('AI training is off unless the person says yes, and a withdrawn yes removes what was learned', () => {
  const s = make(), g = { role: 'guest', phone: '9812345678' }, { id } = act(s, g, 'registerPassenger', { name: 'Test', consent: true }), me = { role: 'passenger', id }; assert.equal(s.passengers.find(x => x.id === id).train, false);
  const said = 'driver again took the long way round'; assert.deepEqual(Core.suggest(s, said).by, 'learned'); assert.equal(Core.suggest(s, said).kind, 'overcharge');
  act(s, P, 'setTrain', { on: false }); assert.equal(Core.learned(s).n, 0); assert.equal(Core.suggest(s, said).kind, 'other');
  act(s, me, 'setTrain', { on: true }); assert.equal(s.passengers.find(x => x.id === id).train, true); act(s, P, 'setTrain', { on: true }); assert.equal(Core.learned(s).n, 3); act(s, P, 'eraseMe'); assert.equal(Core.learned(s).n, 0);
});
test('names, plates and digits never reach the learner', () => { const s = make(); s.cases.find(c => c.id === 'SC-0011').text = 'Manjunath KA-14-ZY-1037 9812345678 took the long way'; const words = JSON.stringify(Core.learned(s).v); ['manjunath', '1037', '9812345678', 'ka-14'].forEach(w => assert.ok(!words.includes(w), w)); });
test('sign-up needs consent; terms can be accepted again later', () => { const s = make(), g = { role: 'guest', phone: '9812345679' }; fails('needConsent', () => act(s, g, 'registerPassenger', { name: 'Test' })); delete s.passengers[0].terms; fails('needConsent', () => act(s, P, 'setConsent', { train: true })); act(s, P, 'setConsent', { ok: true }); assert.equal(s.passengers[0].terms, Core.TERMS); assert.equal(s.passengers[0].train, false); });
test('names come off rides after the set number of days', () => { const s = make(), t = s.trips.find(x => x.passengerId); t.at = NOW - 181 * Core.DAY; assert.equal(Core.retain(s, NOW), 1); assert.equal(t.passengerId, null); });
test('complaints are sorted from Hindi and Urdu words too', () => { assert.deepEqual(['चालक ने ज़्यादा माँगे', 'शराब पीकर चला रहा था', 'ڈرائیور نے زیادہ مانگے', 'میٹر نہیں چلایا'].map(Core.sortText), ['overcharge', 'unsafe', 'overcharge', 'nometer']); });
test('every Hindi and Urdu line keeps the numbers of the English one', () => { const TR = new Function(require('fs').readFileSync(require('path').join(__dirname, '../public/lang.js'), 'utf8') + ';return TR')(), ph = s => (s.match(/\{\d\}/g) || []).sort().join(); Object.entries(TR).forEach(([k, v]) => { assert.equal(v.length, 2); assert.equal(ph(k), ph(v[0]), k); assert.equal(ph(k), ph(v[1]), k); }); });

test('pickup distance compensation adds deadhead pay and matching free distance buffer', () => {
  const s = make('15:00'), standPt = [13.94365, 75.58346], farPickup = [14.01365, 75.63346], dropPt = KSR.to;
  const fr = Core.fare(s, { standId: 'rly', from: farPickup, to: dropPt, homeFrom: standPt, at: Core.clock(s, NOW) });
  assert.ok(fr.homeKm > 5, 'pickup distance should be multi-km');
  assert.equal(fr.home, Math.max(s.settings.fare.homeMin, Math.round(fr.homeKm * s.settings.fare.homePerKm)));
  assert.equal(fr.freeBufferKm, fr.homeKm);
  assert.equal(fr.freeKm, Math.round((s.settings.fare.minKm + fr.homeKm) * 10) / 10);
  assert.equal(fr.extraKm, Math.max(0, Math.round((fr.km - fr.freeKm) * 10) / 10));
  assert.equal(fr.total, fr.day + fr.nightExtra + fr.home);
});

test('compliance override requires consent and sends dual notices to police and driver', () => {
  const s = make('23:30');
  fails('autoGone', () => act(s, P, 'book', { standId: 'rly', driverId: 'D-0002', ...KSR }));
  const { id } = act(s, P, 'book', { standId: 'rly', driverId: 'D-0002', ...KSR, consentRisks: true });
  const polNotes = Core.view(s, O).notes.filter(n => n.compliance && n.tripId === id);
  const drvNotes = Core.view(s, RAVI).notes.filter(n => n.warning && n.tripId === id);
  assert.equal(polNotes.length, 1);
  assert.ok(/CONSENT/i.test(polNotes[0].en));
  assert.ok(polNotes[0].passengerConsented);
  assert.equal(drvNotes.length, 1);
  assert.ok(/illegal/i.test(drvNotes[0].en));
  assert.equal(s.drivers.find(d => d.id === 'D-0002').warnings, 1);
  const sDay = make('15:00');
  fails('needConsent', () => act(sDay, P, 'book', { standId: 'rly', driverId: 'D-0002', ...KSR }));
});

test('live GPS updates and police fleet telemetry red-flag autos without valid night permit', () => {
  const s = make('23:30');
  act(s, D1, 'updateGps', { lat: 13.94512, lon: 75.58123, src: 'device' });
  const fl = Core.view(s, O).fleet;
  assert.ok(fl.total >= 2);
  assert.equal(fl.withPermit, 1);
  const m = fl.autos.find(a => a.id === 'D-0001'), r = fl.autos.find(a => a.id === 'D-0002');
  assert.equal(m.lat, 13.94512);
  assert.equal(m.gpsSrc, 'device');
  assert.equal(m.nightPermit, true);
  assert.equal(m.redFlag, false);
  assert.equal(r.nightPermit, false);
  assert.equal(r.redFlag, true);
  assert.ok(fl.redFlags >= 1);
});

test('book for someone else stores rider details shown to driver while keeping OTP hidden', () => {
  const s = make('15:00');
  fails('needName', () => act(s, P, 'book', { standId: 'rly', driverId: 'D-0001', ...KSR, forOther: true, riderName: '', riderPhone: '9876543210' }));
  fails('badPhone', () => act(s, P, 'book', { standId: 'rly', driverId: 'D-0001', ...KSR, forOther: true, riderName: 'Kiran', riderPhone: '1234' }));
  const { id } = act(s, P, 'book', { standId: 'rly', driverId: 'D-0001', ...KSR, forOther: true, riderName: 'Kiran Rao', riderPhone: '9876543210' });
  const dt = Core.view(s, D1).trips.find(t => t.id === id);
  assert.equal(dt.forOther, true);
  assert.equal(dt.rider, 'Kiran Rao');
  assert.equal(dt.riderPhone, '9876543210');
  assert.equal(dt.otp, undefined);
});

test('layered SOS alert notifies Tier 1 nearest officers, Tier 2 control room, and returns tel:112', () => {
  const s = make('15:00');
  const { id } = act(s, P, 'book', { standId: 'rly', driverId: 'D-0001', ...KSR, forOther: true, riderName: 'Meera', riderPhone: '9876500001' });
  act(s, D1, 'updateGps', { lat: 13.9399, lon: 75.5755, src: 'device' });
  const res = act(s, P, 'sos', { tripId: id });
  assert.equal(res.dial, 'tel:112');
  assert.deepEqual(res.gps, [13.9399, 75.5755]);
  assert.ok(res.tiers.tier1.length >= 1);
  assert.ok(res.tiers.tier2.includes('control-room'));
  const c = Core.view(s, O).cases.find(x => x.id === res.id);
  assert.equal(c.kind, 'sos');
  assert.ok(c.text.includes('Meera'));
  assert.ok(c.text.includes('13.93990'));
  const oNotes = Core.view(s, O).notes.filter(n => n.sos && n.caseId === res.id);
  assert.ok(oNotes.some(n => n.tier === 1) && oNotes.some(n => n.tier === 2));
});

test('QR lookup displays pending challans summary without leaking PII', () => {
  const s = make('15:00'), ravi = s.drivers.find(d => d.id === 'D-0002');
  const res = Core.lookup(s, ravi.tuid, NOW);
  assert.equal(res.challans.count, 2);
  assert.equal(res.challans.total, 1500);
  assert.equal(res.challans.overdue, 1);
  assert.equal(res.challans.items.length, 2);
  const rawJson = JSON.stringify(res);
  [ravi.phone, ravi.docs.dl.no, ravi.docs.pvc.no, ravi.aadhaar4].forEach(x => assert.ok(!rawJson.includes(x), x));
});

test('TUID rental workflow auto-notifies police on owner approval in one step', () => {
  const s = make('15:00'), today = Core.dateStr(NOW), end = Core.dateStr(NOW + 4 * Core.DAY);
  fails('needRental', () => act(s, RAVI, 'setOnline', { on: true, standId: 'rly' }));
  const r = act(s, RAVI, 'requestRental', { vehicleId: 'V-0002', fromDate: today, toDate: end });
  assert.equal(r.status, 'pending_owner');
  assert.equal(r.ownerId, 'D-0001');
  fails('notYours', () => act(s, RAVI, 'decideRental', { id: r.id, ok: true }));
  const d1View = Core.view(s, D1);
  assert.ok(d1View.rentalRequests.some(x => x.id === r.id && x.status === 'pending_owner'));
  const app = act(s, D1, 'decideRental', { id: r.id, ok: true });
  assert.equal(app.status, 'police_notified');
  const rec = s.rentalRequests.find(x => x.id === r.id);
  assert.ok(rec.ownerApprovedAt);
  assert.ok(rec.policeNotifiedAt);
  assert.ok(Core.auditCheck(s).ok);
  assert.ok(s.audit.some(e => e.act === 'decideRental' && e.target === r.id));
  assert.ok(s.audit.some(e => e.act === 'rentalPoliceNotified' && e.target === r.id));
  const oView = Core.view(s, O);
  assert.ok(oView.rentalRequests.some(x => x.id === r.id && x.status === 'police_notified' && x.days === 5));
  assert.ok(oView.notes.some(n => n.rental && n.autoNotified && n.requestId === r.id && n.en.includes(today) && n.en.includes(end)));
  assert.ok(Core.view(s, RAVI).notes.some(n => n.rental && n.autoNotified && n.requestId === r.id));
  act(s, RAVI, 'setOnline', { on: true, standId: 'rly' });
  assert.equal(s.drivers.find(d => d.id === 'D-0002').online, true);
});

test('all 8 driver/vehicle documents can be uploaded and driver profile photo updates cleanly', () => {
  const s = make('15:00');
  const allDocs = Core.DOCS.driver.concat(Core.DOCS.vehicle);
  assert.equal(allDocs.length, 8);
  allDocs.forEach(k => {
    act(s, RAVI, 'submitDoc', { k, no: k.toUpperCase() + '-TEST-99', exp: '2028-12-31', file: 'data:application/pdf;base64,JVBERi0xLjQK' });
  });
  const ravi = s.drivers.find(d => d.id === 'D-0002');
  assert.equal(ravi.docs.pvc.status, 'pending');
  assert.equal(s.vehicles.find(v => v.id === ravi.vehicleId).docs.puc.status, 'pending');
  act(s, RAVI, 'updateProfile', { name: 'Ravi K', standId: 'pes', lang: 'hi', photo: 'data:image/jpeg;base64,/9j/4AAQ' });
  assert.equal(ravi.name, 'Ravi K');
  assert.equal(ravi.kn, '');
  assert.equal(ravi.standId, 'pes');
  assert.equal(ravi.lang, 'hi');
  assert.equal(ravi.photoStatus, 'pending');
  assert.equal(ravi.pendingPhoto, 'data:image/jpeg;base64,/9j/4AAQ');
  assert.equal(Core.lookup(s, ravi.tuid, NOW).card.photo, '/assets/drivers/ravi.png');
  fails('forbidden', () => act(s, RAVI, 'decidePhoto', { id: 'D-0002', ok: true }));
  act(s, O, 'decidePhoto', { id: 'D-0002', ok: true });
  assert.equal(ravi.photoStatus, 'approved');
  assert.equal(ravi.pendingPhoto, null);
  assert.equal(Core.lookup(s, ravi.tuid, NOW).card.photo, 'data:image/jpeg;base64,/9j/4AAQ');
});

test('virtual auto stands include key Shivamogga pickup points', () => {
  const ids = Core.GEO.stands.map(x => x.id);
  ['ksr', 'pvt', 'rly', 'mcg', 'ame', 'pes', 'sah', 'vin', 'gpl', 'sme', 'gan', 'bhr', 'shi'].forEach(id => assert.ok(ids.includes(id), id));
  assert.equal(Core.GEO.stands.find(x => x.id === 'rly').virtual, false);
  assert.equal(Core.GEO.stands.find(x => x.id === 'pes').virtual, true);
  assert.equal(Core.GEO.stands.find(x => x.id === 'mcg').virtual, true);
});

test('police can award milestones/rewards visible on driver profile and QR lookup', () => {
  const s = make('15:00'), d1 = s.drivers.find(d => d.id === 'D-0001');
  fails('forbidden', () => act(s, P, 'awardMilestone', { driverId: 'D-0001', title: 'Test' }));
  fails('forbidden', () => act(s, D1, 'awardMilestone', { driverId: 'D-0001', title: 'Test' }));
  const res = act(s, O, 'awardMilestone', { driverId: 'D-0001', title: '100 Safe Rides', note: 'Commendation certificate', preset: '100 Safe Rides' });
  assert.ok(res.id);
  assert.ok(Core.auditCheck(s).ok);
  assert.ok(s.audit.some(e => e.act === 'awardMilestone' && e.target === 'D-0001'));
  assert.ok(Core.view(s, D1).milestones.some(m => m.id === res.id && m.title === '100 Safe Rides'));
  const qr = Core.lookup(s, d1.uid, NOW);
  assert.ok(qr.milestones.some(m => m.id === res.id && m.title === '100 Safe Rides'));
  const rawJson = JSON.stringify(qr);
  [d1.phone, d1.docs.dl.no, d1.docs.pvc.no, d1.aadhaar4].forEach(x => assert.ok(!rawJson.includes(x), x));
});

test('passenger ratings and badges succeed for UID drivers and are rejected for TUID drivers', () => {
  const s = make('15:00');
  const d1 = s.drivers.find(d => d.id === 'D-0001'), ravi = s.drivers.find(d => d.id === 'D-0002');
  // UID ride
  const t1 = act(s, P, 'book', { standId: 'rly', driverId: 'D-0001', ...KSR });
  ['accept', 'move', 'arrive'].forEach(st => act(s, D1, 'tripStep', { id: t1.id, do: st }));
  act(s, D1, 'tripStep', { id: t1.id, do: 'start', otp: s.trips.find(x => x.id === t1.id).otp });
  act(s, D1, 'tripStep', { id: t1.id, do: 'end' });
  act(s, P, 'rateTrip', { id: t1.id, driver: 5, vehicle: 5, safety: 5, badges: ['fair_fare', 'polite', 'invalid_badge'] });
  const ur = Core.view(s, D1).uidRatings;
  assert.ok(ur && ur.count > 0 && ur.avg > 0);
  assert.deepEqual(ur.badges.map(b => b.k).sort(), ['fair_fare', 'polite']);
  const qrUid = Core.lookup(s, d1.uid, NOW);
  assert.ok(qrUid.uidRatings && qrUid.uidRatings.badges.length === 2);
  // TUID ride (rejects ratings/badges)
  const t2 = act(s, P, 'book', { standId: 'rly', driverId: 'D-0002', ...KSR, consentRisks: true });
  ['accept', 'move', 'arrive'].forEach(st => act(s, RAVI, 'tripStep', { id: t2.id, do: st }));
  act(s, RAVI, 'tripStep', { id: t2.id, do: 'start', otp: s.trips.find(x => x.id === t2.id).otp });
  act(s, RAVI, 'tripStep', { id: t2.id, do: 'end' });
  fails('uidOnlyRating', () => act(s, P, 'rateTrip', { id: t2.id, driver: 5, badges: ['safe_driving'] }));
  const qrTuid = Core.lookup(s, ravi.tuid, NOW);
  assert.equal(qrTuid.uidRatings, null);
  const rawUid = JSON.stringify(qrUid);
  [d1.phone, d1.docs.dl.no, d1.docs.pvc.no, d1.aadhaar4].forEach(x => assert.ok(!rawUid.includes(x), x));
});

test('end-to-end pickup->drop->fare->OTP->complete->UID rating flow updates leaderboard and supports kmOverride', () => {
  const s = make('15:00');
  const fareOverride = Core.fare(s, { standId: 'rly', from: [13.94365, 75.58346], to: KSR.to, kmOverride: 5.5, durationMin: 16, homeKmOverride: 3.0, at: Core.clock(s, NOW) });
  assert.equal(fareOverride.km, 5.5);
  assert.equal(fareOverride.durationMin, 16);
  assert.equal(fareOverride.homeKm, 3);
  assert.equal(fareOverride.freeBufferKm, 3);
  assert.equal(fareOverride.freeKm, 4.5);
  assert.equal(fareOverride.extraKm, 1);
  assert.equal(fareOverride.home, 30);
  assert.equal(fareOverride.day, 60);
  assert.equal(fareOverride.total, 90);
  const { id } = act(s, P, 'book', { standId: 'rly', driverId: 'D-0001', ...KSR, kmOverride: 5.5, durationMin: 16, homeKmOverride: 3.0 });
  const trip = () => s.trips.find(x => x.id === id);
  assert.equal(trip().fare.total, 90);
  ['accept', 'move', 'arrive'].forEach(st => act(s, D1, 'tripStep', { id, do: st }));
  fails('badOtp', () => act(s, D1, 'tripStep', { id, do: 'start', otp: '0000' }));
  act(s, D1, 'tripStep', { id, do: 'start', otp: trip().otp });
  act(s, D1, 'tripStep', { id, do: 'end' });
  act(s, P, 'rateTrip', { id, driver: 5, vehicle: 5, safety: 5, badges: ['clean_auto', 'safe_driving'] });
  const top = Core.view(s, O).topUid;
  assert.ok(top.length >= 1);
  assert.ok(top.every(x => !!x.uid && !/^T-/.test(x.uid)));
  assert.ok(!top.some(x => x.id === 'D-0002'), 'TUID driver must be excluded from Top-Rated UID leaderboard');
  const m = top.find(x => x.id === 'D-0001');
  assert.ok(m.rank >= 1 && m.count >= 213);
  assert.ok(m.badges.some(b => b.k === 'clean_auto') && m.badges.some(b => b.k === 'safe_driving'));
});

test('small overcharge refund flow flags driver and clears when settled', () => {
  const s = make('15:00'), d1 = s.drivers.find(d => d.id === 'D-0001');
  const { id } = act(s, P, 'book', { standId: 'rly', driverId: 'D-0001', ...KSR });
  ['accept', 'move', 'arrive'].forEach(st => act(s, D1, 'tripStep', { id, do: st }));
  act(s, D1, 'tripStep', { id, do: 'start', otp: s.trips.find(x => x.id === id).otp });
  act(s, D1, 'tripStep', { id, do: 'end' });
  const proof = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
  const req = act(s, P, 'requestRefund', { id, amount: 40, proof, note: 'Extra ₹40 paid via UPI' });
  assert.equal(req.status, 'pending');
  assert.equal(Core.refundSummary(s, d1).count, 1);
  assert.equal(Core.refundSummary(s, d1).total, 40);
  assert.equal(Core.card(s, d1, NOW).pendingRefund.total, 40);
  assert.ok(s.notes.some(n => n.to === 'D-0001' && n.refund));
  assert.ok(s.notes.some(n => n.to === 'police' && n.refund));
  fails('forbidden', () => act(s, P, 'settleRefund', { id }));
  const done = act(s, D1, 'settleRefund', { id });
  assert.equal(done.status, 'settled');
  assert.ok(done.settledAt);
  assert.equal(Core.refundSummary(s, d1).count, 0);
  assert.equal(Core.card(s, d1, NOW).pendingRefund.total, 0);
  assert.ok(Core.auditCheck(s).ok);
  assert.ok(s.audit.some(e => e.act === 'settleRefund' && e.target === id));
  assert.ok(s.notes.some(n => n.to === 'P-0001' && n.refund && /settled/i.test(n.en)));
});

test('anonymous driver complaint against police strips PII and is admin-only', () => {
  const s = make('15:00'), d1 = s.drivers.find(d => d.id === 'D-0001'), v1 = s.vehicles.find(v => v.id === d1.vehicleId);
  fails('forbidden', () => act(s, P, 'reportPolice', { text: 'Demanded bribe at checkpost' }));
  const res = act(s, D1, 'reportPolice', { category: 'bribe', badge: 'SMG-TP-101', location: 'KSRTC stand', incidentAt: '2026-12-29 22:30', text: 'Officer demanded ₹200 cash at checkpost.' });
  assert.equal(res.anonymous, true);
  const rec = s.policeComplaints.find(x => x.id === res.id);
  assert.ok(rec);
  const recJson = JSON.stringify(rec);
  [d1.id, d1.name, d1.phone, d1.smg, v1.plate].forEach(pii => assert.ok(!recJson.includes(pii), 'Leaked PII in complaint: ' + pii));
  const aud = s.audit.find(e => e.act === 'reportPolice' && e.target === res.id);
  assert.ok(aud);
  assert.equal(aud.who, 'anonymous');
  assert.equal(aud.role, 'anonymous');
  const audJson = JSON.stringify(aud);
  [d1.id, d1.name, d1.phone, d1.smg, v1.plate].forEach(pii => assert.ok(!audJson.includes(pii), 'Leaked PII in audit: ' + pii));
  assert.ok(Core.auditCheck(s).ok);
  assert.equal(Core.view(s, O).policeComplaints, null);
  assert.ok(Core.view(s, AD).policeComplaints.some(x => x.id === res.id));
  fails('forbidden', () => act(s, O, 'decidePoliceComplaint', { id: res.id, st: 'investigating', note: 'Checking' }));
  fails('forbidden', () => act(s, D1, 'saveUser', { id: 'SMG-TA-099', role: 'admin', name: 'Fake' }));
  fails('forbidden', () => act(s, O, 'saveUser', { id: 'SMG-TA-099', role: 'admin', name: 'Fake' }));
  act(s, AD, 'decidePoliceComplaint', { id: res.id, st: 'investigating', note: 'Assigned for internal inquiry' });
  assert.equal(s.policeComplaints.find(x => x.id === res.id).status, 'investigating');
});

test('passenger demo account 5550020001 (Ananya) logs in cleanly and loads dashboard', () => {
  const s = make('15:00');
  const res = Core.login(s, 'passenger', '5550020001');
  assert.deepEqual(res.actor, { role: 'passenger', id: 'P-0001' });
  assert.equal(res.phone, '5550020001');
  const v = Core.view(s, res.actor);
  assert.equal(v.me.id, 'P-0001');
  assert.equal(v.me.name, 'Ananya');
  assert.ok(Array.isArray(v.cards) && v.cards.length > 0);
  assert.ok(Array.isArray(v.trips));
  assert.ok(Array.isArray(v.cases));
});

test('security and integrity guards: demo RBAC, duplicate pay/rate/refund, permit lang, rental collision', () => {
  const s = make('15:00');
  fails('forbidden', () => act(s, { role: 'public' }, 'demoClock', { at: '23:30' }));
  fails('forbidden', () => act(s, { role: 'public' }, 'demoDriver', { id: 'TR-00001' }));
  const { id } = act(s, P, 'book', { standId: 'rly', driverId: 'D-0001', ...KSR });
  ['accept', 'move', 'arrive'].forEach(st => act(s, D1, 'tripStep', { id, do: st }));
  act(s, D1, 'tripStep', { id, do: 'start', otp: s.trips.find(x => x.id === id).otp });
  act(s, D1, 'tripStep', { id, do: 'end' });
  act(s, P, 'payTrip', { id, how: 'upi' });
  fails('tooLate', () => act(s, P, 'payTrip', { id, how: 'cash' }));
  act(s, P, 'rateTrip', { id, driver: 5, vehicle: 5, safety: 5, badges: ['polite'] });
  fails('tooLate', () => act(s, P, 'rateTrip', { id, driver: 1, vehicle: 1, safety: 1 }));
  act(s, P, 'requestRefund', { id, amount: 25, note: 'Extra ₹25' });
  fails('already', () => act(s, P, 'requestRefund', { id, amount: 10, note: 'Overwrite attempt' }));
  act(s, D1, 'settleRefund', { id });
  fails('already', () => act(s, P, 'requestRefund', { id, amount: 50, note: 'Re-flag attempt' }));
  // Night permit preserves Hindi and Urdu languages
  act(s, RAVI, 'contestChallan', { id: 'CH-0053', text: 'Disputed' });
  const pr = act(s, RAVI, 'applyPermit', { days: 30, lang: 'hi', letter: 'Hindi letter', sign: { how: 'aadhaar' } });
  assert.equal(s.permits.find(x => x.id === pr.id).lang, 'hi');
  // Rental approval blocks assigning a vehicle currently held by another driver
  const rr = act(s, RAVI, 'requestRental', { vehicleId: 'V-0001', fromDate: Core.dateStr(NOW), toDate: Core.dateStr(NOW + Core.DAY) });
  fails('autoTaken', () => act(s, D1, 'decideRental', { id: rr.id, ok: true }));
});

test('RTO fine schedule, auto-locked officer fines, 3-notice tracking, and 15-day/3-notice suspend lock', () => {
  const s = make('15:00');
  // Exactly 4 seeded drivers (2 UID + 2 TUID) with strict document ownership
  assert.equal(s.drivers.length, 4);
  const imran = s.drivers.find(d => d.id === 'D-0003');
  const imranDocs = Core.buildDocuments(s, imran, NOW, false);
  assert.equal(imranDocs.dl.holderType, 'driver');
  assert.equal(imranDocs.dl.holderName, 'Imran Pasha');
  assert.equal(imranDocs.rc.holderType, 'owner');
  assert.equal(imranDocs.rc.holderName, 'Suresh Gowda');
  assert.equal(imranDocs.permit.holderName, 'Suresh Gowda');
  assert.equal(imranDocs.fc.holderName, 'Suresh Gowda');
  assert.equal(imranDocs.puc.holderName, 'Suresh Gowda');
  assert.equal(imranDocs.insurance.holderName, 'Suresh Gowda');
  const manju = s.drivers.find(d => d.id === 'D-0001');
  const manjuDocs = Core.buildDocuments(s, manju, NOW, false);
  assert.equal(manjuDocs.rc.holderType, 'driver');
  assert.equal(manjuDocs.rc.holderName, 'Manjunath H');
  // Seeded challans match official Karnataka / Shivamogga RTO schedule
  assert.equal(s.challans.find(c => c.id === 'CH-0053').amount, 1000);
  assert.equal(s.challans.find(c => c.id === 'CH-0055').amount, 500);
  assert.equal(s.challans.find(c => c.id === 'CH-0049').amount, 2000);
  assert.equal(s.challans.find(c => c.id === 'CH-0058').amount, 500);
  assert.equal(s.challans.find(c => c.id === 'CH-0052').amount, 500);
  assert.equal(Core.RTO_VIOLATIONS.misbehaving.fine, 2000);
  assert.equal(Core.RTO_VIOLATIONS.mobile.fine, 1000);
  assert.equal(Core.RTO_VIOLATIONS.signal.fine, 500);
  // Officer-issued challan enforces exact official RTO fine (ignores arbitrary override)
  const addRes = act(s, O, 'addChallans', { src: 'officer', rows: [{ plate: 'KA-14-ZY-1037', date: Core.dateStr(NOW), offence: 'parking', amount: 123 }] });
  assert.equal(addRes.n, 1);
  const newest = s.challans[0];
  assert.equal(newest.amount, 1000);
  assert.equal(newest.notices_sent, 0);
  assert.deepEqual(newest.notice_history, []);
  // Suspend locked on CH-0049 (<15 days unpaid) even if 3 notices sent
  for (let i = 1; i <= 3; i++) {
    const r = act(s, O, 'sendChallanNotice', { id: 'CH-0049' });
    assert.equal(r.notices_sent, i);
  }
  fails('maxNotices', () => act(s, O, 'sendChallanNotice', { id: 'CH-0049' }));
  fails('suspendLocked', () => act(s, O, 'suspendByChallan', { id: 'CH-0049' }));
  // Suspend locked on CH-0053 (>15 days unpaid) until 3 notices sent
  fails('suspendLocked', () => act(s, O, 'suspendByChallan', { id: 'CH-0053' }));
  act(s, O, 'sendChallanNotice', { id: 'CH-0053' });
  fails('suspendLocked', () => act(s, O, 'suspendByChallan', { id: 'CH-0053' }));
  act(s, O, 'sendChallanNotice', { id: 'CH-0053' });
  fails('suspendLocked', () => act(s, O, 'suspendByChallan', { id: 'CH-0053' }));
  act(s, O, 'sendChallanNotice', { id: 'CH-0053' });
  // Both conditions met -> suspend succeeds
  const sr = act(s, O, 'suspendByChallan', { id: 'CH-0053' });
  assert.equal(sr.status, 'suspended');
  assert.equal(s.drivers.find(d => d.id === sr.id).status, 'suspended');
});

test('distance-based pickup convenience fee tiers and ride persistence', () => {
  assert.equal(Core.calcConvenienceFee(0.1, false), 0);
  assert.equal(Core.calcConvenienceFee(0.2, false), 0);
  assert.equal(Core.calcConvenienceFee(0.6, true), 0);
  assert.equal(Core.calcConvenienceFee(0.5, false), 10);
  assert.equal(Core.calcConvenienceFee(1.0, false), 10);
  assert.equal(Core.calcConvenienceFee(1.5, false), 15);
  assert.equal(Core.calcConvenienceFee(2.0, false), 15);
  assert.equal(Core.calcConvenienceFee(3.0, false), 20);
  assert.equal(Core.calcConvenienceFee(4.0, false), 25);
  assert.equal(Core.calcConvenienceFee(10.0, false), 35);
  const s = make('15:00');
  const home = [13.952, 75.592]; // away from railway stand
  const f = Core.fare(s, { standId: 'rly', from: home, to: KSR.to, convenienceFromStand: true, atStand: false, at: NOW });
  assert.ok(f.nearestStand && f.standDistanceKm > 0.2);
  assert.equal(f.convenienceFee, Core.calcConvenienceFee(f.standDistanceKm, false));
  const { id } = act(s, P, 'book', { standId: 'rly', home, pickupLabel: '4th Cross, Vinoba Nagar', convenienceFromStand: true, atStand: false, ...KSR });
  const t = s.trips.find(x => x.id === id);
  assert.equal(t.convenienceFee, f.convenienceFee);
  assert.ok(t.nearestStand && t.standDistanceKm === f.standDistanceKm);
});
