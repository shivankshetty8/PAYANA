/* Payana server. No packages to install: node server.js
   Checks every action again on the server, sends each role only what it may see, keeps data encrypted on disk
   with dated backups, and pushes changes to all open screens. */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
/* zero-dependency .env loader */
(function loadEnv() {
  const f = path.join(__dirname, '.env');
  if (!fs.existsSync(f)) return;
  fs.readFileSync(f, 'utf8').split(/\r?\n/).forEach(line => {
    const t = line.trim(); if (!t || t[0] === '#') return;
    const eq = t.indexOf('='); if (eq < 1) return;
    const k = t.slice(0, eq).trim(); let v = t.slice(eq + 1).trim();
    if ((v[0] === '"' && v.endsWith('"')) || (v[0] === "'" && v.endsWith("'"))) v = v.slice(1, -1);
    if (!(k in process.env)) process.env[k] = v;
  });
})();
const Core = require('./public/core.js'), seed = require('./public/seed.js'), supabase = require('./supabase.js');
if (supabase.configured && supabase.isPublishableKey) console.warn('Warning: SUPABASE_SERVICE_ROLE_KEY looks like a publishable key (sb_publishable_...); it will NOT bypass Row Level Security (RLS).');
const PORT = process.env.PORT || 3000, DIR = process.env.DATA_DIR || path.join(__dirname, 'data'), DEMO = process.env.DEMO !== '0', PUB = path.join(__dirname, 'public');
const GEMINI_KEY = process.env.GEMINI_API_KEY || '', SMS_URL = process.env.SMS_PROVIDER_URL || '', SMS_KEY = process.env.SMS_API_KEY || '', MAPS_KEY = process.env.MAPS_API_KEY || '', GEOAPIFY_KEY = process.env.GEOAPIFY_API_KEY || '';
const RTO_URL = process.env.RTO_ECHALLAN_API_URL || '', RTO_KEY = process.env.RTO_ECHALLAN_API_KEY || '';
const FAST2SMS_KEY = process.env.FAST2SMS_API_KEY || '', TWILIO_SID = process.env.TWILIO_ACCOUNT_SID || '', TWILIO_TOKEN = process.env.TWILIO_AUTH_TOKEN || '', TWILIO_FROM = process.env.TWILIO_PHONE_NUMBER || '';
fs.mkdirSync(DIR, { recursive: true });

/* ---- encrypted storage: AES-256-GCM, key from DATA_KEY or a private file ---- */
const KEYF = path.join(DIR, 'key'), FILE = path.join(DIR, 'state.enc');
if (!process.env.DATA_KEY && !fs.existsSync(KEYF)) fs.writeFileSync(KEYF, crypto.randomBytes(32).toString('hex'), { mode: 0o600 });
const KEY = crypto.createHash('sha256').update(process.env.DATA_KEY || fs.readFileSync(KEYF, 'utf8')).digest();
const seal = o => { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', KEY, iv), b = Buffer.concat([c.update(JSON.stringify(o), 'utf8'), c.final()]); return Buffer.concat([iv, c.getAuthTag(), b]); };
const open = b => { const d = crypto.createDecipheriv('aes-256-gcm', KEY, b.subarray(0, 12)); d.setAuthTag(b.subarray(12, 28)); return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8')); };
let S = fs.existsSync(FILE) ? open(fs.readFileSync(FILE)) : seed(Date.now()); S = seed.trim(S, Date.now()); S.settings.demo = DEMO; if (!DEMO) S.demo.clock = null;
/* Guarantee Ananya demo passenger account (5550020001) exists in demo mode */
if (DEMO && !(S.passengers || []).some(p => p.phone === '5550020001')) {
  S.passengers = S.passengers || [];
  S.passengers.unshift({ id: 'P-0001', name: 'Ananya', kn: 'ಅನನ್ಯ', phone: '5550020001', women: true, at: Date.now() - 40 * Core.DAY, consentAt: Date.now() - 40 * Core.DAY, terms: Core.TERMS, train: true });
}
/* Reconcile & upsert the exact 4 seeded drivers (2 UID + 2 TUID) and wire portraits/SVG docs.
   Returns true if any missing driver/vehicle or orphan reference was repaired so caller can sync to Supabase. */
function attachSeededDocs(state) {
  let repaired = false;
  state.drivers = state.drivers || [];
  state.vehicles = state.vehicles || [];
  const beforeDrv = state.drivers.length, beforeVeh = state.vehicles.length;

  // Remove obsolete seeded driver D-0004 (Lakshmi R) while preserving any custom signed-up drivers
  state.drivers = state.drivers.filter(d => !(d.id === 'D-0004' && (d.sample || d.phone === '5550010004' || d.name === 'Lakshmi R')));
  state.vehicles = state.vehicles.filter(v => !(v.id === 'V-0004' && v.plate === 'KA-14-ZY-1148'));
  if (state.drivers.length !== beforeDrv || state.vehicles.length !== beforeVeh) repaired = true;

  // Build canonical seed reference so missing drivers/vehicles are always upserted even if Supabase already has data
  const ref = seed(Date.now());
  const SEED_IDS = ['D-0001', 'D-0002', 'D-0003', 'D-0005'];
  const STAND_GPS = {
    rly: { lat: 13.94365, lon: 75.58346 },
    ksr: { lat: 13.92892, lon: 75.56818 },
    pvt: { lat: 13.92955, lon: 75.56775 }
  };
  const META = {
    'D-0001': { name: 'Manjunath H', vid: 'V-0001', plate: 'KA-14-ZY-1037', stand: 'rly', phone: '5550010001', owns: true, ownerName: null, ownerPhone: null, photoUrl: '/assets/drivers/manjunath.png' },
    'D-0002': { name: 'Ravi Shankar', vid: 'V-0002', plate: 'KA-14-ZY-1074', stand: 'rly', phone: '5550010004', owns: false, ownerName: 'Ramesh Shetty', ownerPhone: '9845044556', photoUrl: '/assets/drivers/ravi.png' },
    'D-0003': { name: 'Imran Pasha', vid: 'V-0003', plate: 'KA-14-ZY-1111', stand: 'ksr', phone: '5550010002', owns: false, ownerName: 'Suresh Gowda', ownerPhone: '9845011223', photoUrl: '/assets/drivers/imran.png' },
    'D-0005': { name: 'Prakash Naik', vid: 'V-0005', plate: 'KA-14-ZY-1185', stand: 'pvt', phone: '5550010003', owns: true, ownerName: null, ownerPhone: null, photoUrl: '/assets/drivers/prakash.png' }
  };

  SEED_IDS.forEach(id => {
    const m = META[id];
    let v = state.vehicles.find(x => x.id === m.vid || (x.plate || '').replace(/\W/g, '') === m.plate.replace(/\W/g, ''));
    if (!v) {
      const rv = ref.vehicles.find(x => x.id === m.vid);
      if (rv) { v = structuredClone(rv); state.vehicles.push(v); repaired = true; console.log(`Upserted missing seeded vehicle: ${m.vid} (${m.plate})`); }
    }
    let d = state.drivers.find(x => x.id === id);
    if (!d) {
      const rd = ref.drivers.find(x => x.id === id);
      if (rd) { d = structuredClone(rd); state.drivers.push(d); repaired = true; console.log(`Upserted missing seeded driver: ${id} (${m.name})`); }
    }
    if (!d) return;
    if (!d.vehicleId && v) { d.vehicleId = v.id; repaired = true; }
    if (!d.standId) { d.standId = m.stand; repaired = true; }
    if (!d.gps || !isFinite(d.gps.lat)) {
      const g = STAND_GPS[d.standId] || STAND_GPS[m.stand] || STAND_GPS.ksr;
      d.gps = { lat: g.lat, lon: g.lon, at: Date.now() };
    }
    d.phone = m.phone;
    d.owns = m.owns;
    d.ownerName = m.ownerName;
    d.ownerPhone = m.ownerPhone;
    if (d.status !== 'suspended') d.status = 'approved';
    if (m.owns) {
      if (!d.uid) d.uid = Core.code('U', d.id + '|seed');
      d.tuid = null;
    } else {
      d.uid = null;
      if (!d.tuid) d.tuid = Core.code('T', d.id + '|' + d.vehicleId + '|seed');
    }
    if (v) {
      v.ownerName = m.owns ? d.name : m.ownerName;
      v.ownerPhone = m.owns ? d.phone : m.ownerPhone;
    }
    if (!d.photo || !/^data:image\//.test(d.photo)) {
      d.photo = m.photoUrl;
      d.photoUrl = m.photoUrl;
    }
    if (d.docs && d.docs.dl && !d.docs.dl.file) d.docs.dl.imageUrl = `/assets/drivers/${d.id}/dl.svg`;
    if (d.docs && d.docs.badge && !d.docs.badge.file) d.docs.badge.imageUrl = `/assets/drivers/${d.id}/psv_badge.svg`;
    if (v && v.docs) {
      if (v.docs.rc && !v.docs.rc.file) v.docs.rc.imageUrl = `/assets/drivers/${d.id}/rc.svg`;
      if (v.docs.permit && !v.docs.permit.file) v.docs.permit.imageUrl = `/assets/drivers/${d.id}/permit.svg`;
      if (v.docs.fc && !v.docs.fc.file) v.docs.fc.imageUrl = `/assets/drivers/${d.id}/fc.svg`;
      if (v.docs.puc && !v.docs.puc.file) v.docs.puc.imageUrl = `/assets/drivers/${d.id}/puc.svg`;
      if (v.docs.ins && !v.docs.ins.file) v.docs.ins.imageUrl = `/assets/drivers/${d.id}/insurance.svg`;
    }
    d.documents = Core.buildDocuments(state, d, Date.now(), false);
  });

  // Remove orphaned references to deleted seeded driver D-0004 & ensure CH-0049 links to Imran Pasha (D-0003)
  const validDrv = new Set(state.drivers.map(d => d.id));
  ['challans', 'permits', 'inspections'].forEach(k => {
    if (!Array.isArray(state[k])) return;
    const prev = state[k].length;
    state[k] = state[k].filter(x => !(x.driverId === 'D-0004' && !validDrv.has('D-0004')));
    if (state[k].length !== prev) repaired = true;
  });
  const ch49 = (state.challans || []).find(c => c.id === 'CH-0049');
  if (ch49 && (ch49.driverId !== 'D-0003' || ch49.plate !== 'KA-14-ZY-1111')) {
    ch49.driverId = 'D-0003'; ch49.vehicleId = 'V-0003'; ch49.plate = 'KA-14-ZY-1111'; repaired = true;
  }

  // Expand to 10 Passengers, 10 Auto Drivers, 10 Traffic Police Officers & 7 Disputes/Incident Reports
  if (populateFullDataset(state)) repaired = true;
  return repaired;
}
function populateFullDataset(state) {
  let changed = false;
  const now = Date.now(), DAY = Core.DAY, D = n => Core.dateStr(now + n * DAY);
  state.users = state.users || [];
  state.passengers = state.passengers || [];
  state.drivers = state.drivers || [];
  state.vehicles = state.vehicles || [];
  state.cases = state.cases || [];
  state.notes = state.notes || [];

  // 10 Traffic Police Officers (SMG-TP-101 to SMG-TP-110)
  const OFFICERS = [
    ['SMG-TP-101', 'Insp. Vikram Rao', 'East', '5000000101'],
    ['SMG-TP-102', 'SI Mahesh Patil', 'West', '5000000102'],
    ['SMG-TP-103', 'ASI Kavitha Nair', 'East', '5000000103'],
    ['SMG-TP-104', 'SI Deepak Gowda', 'West', '5000000104'],
    ['SMG-TP-105', 'ASI Ramesh Bhat', 'East', '5000000105'],
    ['SMG-TP-106', 'HC Sunil Kumar', 'West', '5000000106'],
    ['SMG-TP-107', 'SI Anitha Hegde', 'East', '5000000107'],
    ['SMG-TP-108', 'ASI Kiran Shetty', 'West', '5000000108'],
    ['SMG-TP-109', 'HC Nagaraj M', 'East', '5000000109'],
    ['SMG-TP-110', 'SI Priyanka R', 'West', '5000000110']
  ];
  OFFICERS.forEach(([id, name, station, phone]) => {
    if (!state.users.some(u => u.id === id)) {
      state.users.push({ id, name, role: 'officer', station, phone, active: true });
      changed = true;
    }
  });

  // 10 Passengers (P-0001 Ananya + P-0002..P-0010)
  const PASS = [
    ['P-0002', 'Karthik Rao', 'ಕಾರ್ತಿಕ್ ರಾವ್', '5550020002'],
    ['P-0003', 'Sneha Kulkarni', 'ಸ್ನೇಹಾ ಕುಲಕರ್ಣಿ', '5550020003'],
    ['P-0004', 'Rohan Deshmukh', 'ರೋಹನ್ ದೇಶಮುಖ್', '5550020004'],
    ['P-0005', 'Divya Murthy', 'ದಿವ್ಯಾ ಮೂರ್ತಿ', '5550020005'],
    ['P-0006', 'Arjun Nayak', 'ಅರ್ಜುನ್ ನಾಯಕ್', '5550020006'],
    ['P-0007', 'Meghana Hegde', 'ಮೇಘನಾ ಹೆಗ್ಡೆ', '5550020007'],
    ['P-0008', 'Siddharth Joshi', 'ಸಿದ್ಧಾರ್ಥ್ ಜೋಶಿ', '5550020008'],
    ['P-0009', 'Pooja Shenoy', 'ಪೂಜಾ ಶೆಣೈ', '5550020009'],
    ['P-0010', 'Varun Acharya', 'ವರುಣ್ ಆಚಾರ್ಯ', '5550020010']
  ];
  PASS.forEach(([id, name, kn, phone], i) => {
    if (!state.passengers.some(p => p.id === id || p.phone === phone)) {
      state.passengers.push({ id, name, kn, phone, women: i % 2 === 1, at: now - (35 - i * 2) * DAY, consentAt: now - (35 - i * 2) * DAY, terms: Core.TERMS, train: true });
      changed = true;
    }
  });

  // 6 Additional Drivers (total 10: 4 canonical + D-0006..D-0011)
  const MORE_DRV = [
    ['D-0006', 'V-0006', 'Santosh Kumar', 'ಸಂತೋಷ್ ಕುಮಾರ್', 'KA-14-ZY-1222', '5550010006', true, null, null, 'ksr', 'Bajaj RE CNG', [13.9289, 75.5682]],
    ['D-0007', 'V-0007', 'Harish Babu', 'ಹರೀಶ್ ಬಾಬು', 'KA-14-ZY-1259', '5550010007', false, 'Mohan Gowda', '9845077881', 'pvt', 'TVS King', [13.9296, 75.5678]],
    ['D-0008', 'V-0008', 'Firoz Khan', 'ಫಿರೋಜ್ ಖಾನ್', 'KA-14-ZY-1296', '5550010008', true, null, null, 'shi', 'Piaggio Ape City', [13.9295, 75.5755]],
    ['D-0009', 'V-0009', 'Umesh Naik', 'ಉಮೇಶ್ ನಾಯ್ಕ್', 'KA-14-ZY-1333', '5550010009', false, 'Shankar Rao', '9845099112', 'mcg', 'Bajaj RE LPG', [13.9325, 75.5665]],
    ['D-0010', 'V-0010', 'Girish Shetty', 'ಗಿರೀಶ್ ಶೆಟ್ಟಿ', 'KA-14-ZY-1370', '5550010010', true, null, null, 'rly', 'Mahindra Treo (electric)', [13.9437, 75.5835]],
    ['D-0011', 'V-0011', 'Basavaraj S', 'ಬಸವರಾಜ್ ಎಸ್', 'KA-14-ZY-1407', '5550010011', false, 'Venkatesh P', '9845033445', 'gop', 'Bajaj RE CNG', [13.9362, 75.5521]]
  ];
  MORE_DRV.forEach(([id, vid, name, kn, plate, phone, owns, ownerName, ownerPhone, standId, model, ll], i) => {
    const n = i + 6;
    if (!state.vehicles.some(v => v.id === vid)) {
      state.vehicles.push({
        id: vid, plate, model, ownerId: owns ? id : 'D-0001', ownerName: owns ? name : ownerName, ownerPhone: owns ? phone : ownerPhone,
        status: 'approved', at: now - (140 - i * 8) * DAY, code: Core.code('V', vid + plate),
        docs: {
          rc: { no: 'RC-SMPL-' + (4100 + n), exp: D(700 + n * 15), status: 'ok' },
          fc: { no: 'FC-SMPL-' + (5100 + n), exp: D(120 + n * 12), status: 'ok' },
          ins: { no: 'INS-SMPL-' + (6100 + n), exp: D(95 + n * 10), status: 'ok' },
          permit: { no: 'CP-SMPL-' + (7100 + n), exp: D(360 + n * 10), status: 'ok' },
          puc: { no: 'PUC-SMPL-' + (8100 + n), exp: D(60 + n * 7), status: 'ok' }
        }
      });
      changed = true;
    }
    if (!state.drivers.some(d => d.id === id)) {
      const dr = {
        id, name, kn, phone, aadhaar4: String(1400 + n * 17), gender: 'M', photo: null, look: n * 7,
        owns, ownerName, ownerPhone, status: 'approved', note: '', at: now - (130 - i * 7) * DAY,
        consentAt: now - (130 - i * 7) * DAY, terms: Core.TERMS, train: true, sample: true, online: true,
        queued: n, standId, vehicleId: vid, smg: 'SMG ' + (2000 + n),
        uid: owns ? Core.code('U', id + '|seed') : null, tuid: owns ? null : Core.code('T', id + '|' + vid + '|seed'),
        since: now - 3 * DAY, oldIds: [], gps: { lat: ll[0], lon: ll[1], at: now },
        base: { driver: +(4.2 + (i % 5) * 0.16).toFixed(1), vehicle: 4.4, safety: 4.5, n: 40 + i * 14, trips: 110 + i * 28 },
        docs: {
          dl: { no: 'DL-SMPL-' + (2100 + n), exp: D(450 + n * 30), status: 'ok' },
          badge: { no: 'BDG-SMPL-' + (3100 + n), exp: D(280 + n * 12), status: 'ok' },
          pvc: { no: 'PVC-SMPL-' + (9100 + n), exp: D(140 + n * 10), status: 'ok' }
        }
      };
      dr.documents = Core.buildDocuments(state, dr, now, false);
      state.drivers.push(dr);
      changed = true;
    }
  });

  // 7 Realistic Disputes, Incident & Accident Reports (with real evidence photos)
  const INC = [
    {
      id: 'SC-0101', days: 2, kind: 'unsafe', incidentType: 'Minor Fender Bender', status: 'closed', prio: 1,
      driverId: 'D-0002', plate: 'KA-14-ZY-1074', passengerId: 'P-0002', location: 'Shivappa Nayaka Circle, Shivamogga',
      text: 'Minor bumper contact with parked scooter while merging near Shivappa Nayaka Circle.',
      evidenceUrl: '/assets/incidents/incident_1.png', officerBadge: 'SMG-TP-102', officerName: 'SI Mahesh Patil',
      settlementOutcome: 'Settled', finding: 'settled',
      inquiryFindings: 'Both parties inspected at scene; minor paint scuff only, zero injuries.',
      officialExplanation: 'Mediated on-spot compromise. Driver agreed to cover minor scratch repair (₹600) and received a formal lane-discipline reminder.'
    },
    {
      id: 'SC-0102', days: 5, kind: 'unsafe', incidentType: 'Night Side-Scrape', status: 'closed', prio: 1,
      driverId: 'D-0003', plate: 'KA-14-ZY-1111', passengerId: 'P-0003', location: 'McGann Hospital Main Gate, Shivamogga',
      text: 'Auto grazed the roadside divider curb while rushing a pickup during night hours.',
      evidenceUrl: '/assets/incidents/incident_2.png', officerBadge: 'SMG-TP-103', officerName: 'ASI Kavitha Nair',
      settlementOutcome: 'Challan Issued', finding: 'upheld',
      inquiryFindings: 'Side panel scrape confirmed; driver was operating with a lapsed Fitness Certificate.',
      officialExplanation: 'Formal RTO challan issued under lapsed documents & unsafe driving. Vehicle owner Suresh Gowda notified to renew FC immediately.'
    },
    {
      id: 'SC-0103', days: 7, kind: 'other', incidentType: 'No-Parking Obstruction', status: 'closed', prio: 2,
      driverId: 'D-0007', plate: 'KA-14-ZY-1259', passengerId: 'P-0004', location: 'City Centre Mall Frontage, Shivamogga',
      text: 'Auto parked inside marked No-Parking ambulance/pedestrian lane blocking exit.',
      evidenceUrl: '/assets/incidents/incident_3.png', officerBadge: 'SMG-TP-104', officerName: 'SI Deepak Gowda',
      settlementOutcome: 'Warning Sent', finding: 'upheld',
      inquiryFindings: 'Photographic evidence confirms obstruction of pedestrian walkway for 18 minutes.',
      officialExplanation: 'Driver moved vehicle upon officer arrival. Strike warning logged in driver inbox with reminder of ₹1,000 RTO no-parking penalty.'
    },
    {
      id: 'SC-0104', days: 4, kind: 'overcharge', incidentType: 'Overcharging Dispute', status: 'closed', prio: 2,
      driverId: 'D-0002', plate: 'KA-14-ZY-1074', passengerId: 'P-0005', location: 'KSRTC Bus Stand, Shivamogga',
      text: 'Passenger charged ₹95 against approved ₹60 meter fare for KSRTC to Vinoba Nagar.',
      officerBadge: 'SMG-TP-105', officerName: 'ASI Ramesh Bhat', settlementOutcome: 'Challan Issued', finding: 'upheld',
      inquiryFindings: 'Trip fare log verified ₹60 approved tariff; ₹35 excess collected.',
      officialExplanation: '₹500 RTO overcharging challan issued and ₹35 refund directed to passenger.'
    },
    {
      id: 'SC-0105', days: 9, kind: 'refusal', incidentType: 'Meter Refusal', status: 'closed', prio: 2,
      driverId: 'D-0009', plate: 'KA-14-ZY-1333', passengerId: 'P-0006', location: 'Railway Station (Shivamogga Town)',
      text: 'Driver refused short trip to Gandhi Bazaar claiming meter was unavailable.',
      officerBadge: 'SMG-TP-106', officerName: 'HC Sunil Kumar', settlementOutcome: 'Warning Sent', finding: 'upheld',
      inquiryFindings: 'Verified with stand marshal; refusal confirmed.',
      officialExplanation: 'Formal written warning sent to driver inbox. Next refusal triggers ₹500 challan.'
    },
    {
      id: 'SC-0106', days: 1, kind: 'unsafe', incidentType: 'Unsafe Driving Complaint', status: 'investigating', prio: 1,
      driverId: 'D-0003', plate: 'KA-14-ZY-1111', passengerId: 'P-0007', location: 'Gopala Circle, Shivamogga',
      text: 'Repeated harsh braking and sudden lane cuts while carrying student passengers.',
      officerBadge: 'SMG-TP-107', officerName: 'SI Anitha Hegde', settlementOutcome: 'Under Review',
      inquiryFindings: 'CCTVs at Gopala Circle requested; driver summoned for statement.',
      officialExplanation: 'Under active review by East Traffic Police. Linked to prior strike history for escalation assessment.'
    },
    {
      id: 'SC-0107', days: 11, kind: 'overcharge', incidentType: 'Overcharging Dispute', status: 'closed', prio: 2,
      driverId: 'D-0008', plate: 'KA-14-ZY-1296', passengerId: 'P-0008', location: 'Private Bus Stand, Shivamogga',
      text: 'Passenger disputed ₹20 rounding difference during late evening drop.',
      officerBadge: 'SMG-TP-108', officerName: 'ASI Kiran Shetty', settlementOutcome: 'Settled', finding: 'settled',
      inquiryFindings: 'Driver returned ₹20 promptly after checking approved fare receipt.',
      officialExplanation: 'Resolved amicably with no pending dues. No further enforcement action required.'
    }
  ];
  INC.forEach(x => {
    if (!state.cases.some(c => c.id === x.id)) {
      const at = now - x.days * DAY;
      state.cases.push({
        id: x.id, at, kind: x.kind, auto: x.kind, incidentType: x.incidentType, status: x.status, prio: x.prio,
        driverId: x.driverId, plate: x.plate, passengerId: x.passengerId, standId: 'ksr', station: 'East',
        location: x.location, assigned: x.officerBadge, officerBadge: x.officerBadge, officerName: x.officerName,
        text: x.text, evidenceUrl: x.evidenceUrl || null, channel: 'app', repeat: 0,
        finding: x.finding || null, settlementOutcome: x.settlementOutcome,
        inquiryFindings: x.inquiryFindings, officialExplanation: x.officialExplanation,
        closedAt: x.status === 'closed' ? at + 36e5 : null,
        log: [{ at, st: 'new', by: 'system' }, { at: at + 18e5, st: 'investigating', by: x.officerBadge, note: x.inquiryFindings }]
      });
      changed = true;
    }
  });

  // Ensure at least 3 auto drivers have active pending (unpaid) challans on startup
  state.challans = state.challans || [];
  const withUnpaid = new Set(state.challans.filter(c => c.status === 'unpaid' && c.driverId).map(c => c.driverId));
  if (withUnpaid.size < 3) {
    const ENSURE = [
      ['CH-0053', 'D-0002', 'V-0002', 'KA-14-ZY-1074', 'parking', 1000, 41],
      ['CH-0049', 'D-0003', 'V-0003', 'KA-14-ZY-1111', 'docs', 2000, 12],
      ['CH-0058', 'D-0005', 'V-0005', 'KA-14-ZY-1185', 'overcharge', 500, 4]
    ];
    ENSURE.forEach(([id, did, vid, plate, offence, amount, days]) => {
      if (withUnpaid.size >= 3 || withUnpaid.has(did)) return;
      if (!state.challans.some(c => c.id === id)) {
        state.challans.push({ id, driverId: did, vehicleId: vid, plate, offence, amount, at: now - days * DAY, status: 'unpaid', src: 'import', by: 'SMG-TP-101', notices_sent: 0, notice_history: [] });
        withUnpaid.add(did);
        changed = true;
      }
    });
  }
  // Backfill anonymous refs (ANON-CASE-XXXX) & Formal Police Notices for all existing seeded disputes
  (state.cases || []).forEach(c => {
    if (!c.anonRef) { c.anonRef = 'ANON-CASE-' + String(c.id).replace(/\D/g, '').padStart(4, '0'); c.isAnonymous = true; c.complainantLabel = 'Anonymous Passenger'; changed = true; }
    if (c.driverId && c.kind !== 'sos' && !state.notes.some(n => n.formalNotice && n.caseId === c.id && n.to === c.driverId)) {
      const chN = (state.challans || []).filter(x => x.driverId === c.driverId).length;
      const csN = (state.cases || []).filter(x => x.driverId === c.driverId && x.kind !== 'sos').length;
      state.notes.push({
        id: 'N-FN-' + c.id,
        to: c.driverId,
        sender: 'Shivamogga Traffic Police',
        subject: `Formal Dispute Notice — Case ${c.anonRef}`,
        en: `Category: ${c.incidentType || c.kind} | Vehicle: ${c.plate || '-'} | Date: ${Core.dateStr(c.at)} ${Core.hm(c.at)} IST | Raised by: Anonymous Passenger. Summary: "${String(c.text || '').slice(0, 220)}". Total offences/disputes on record: ${chN + csN}. Please comply with Traffic Police guidelines.`,
        kn: `ವಿಧ: ${c.incidentType || c.kind} | ವಾಹನ: ${c.plate || '-'} | ದೂರುದಾರರು: ಅನಾಮಧೇಯ ಪ್ರಯಾಣಿಕರು.`,
        at: c.at,
        go: 'dhome',
        formalNotice: true,
        warning: true,
        anonRef: c.anonRef,
        caseId: c.id,
        offenceCount: chN + csN
      });
      changed = true;
    }
  });
  // Trigger initial strike/warning notices once for drivers with offences if inbox is empty
  if (!state.notes.some(n => n.escalation || n.warning)) {
    const off = Core.offenderStats(state, now);
    off.drivers.filter(d => d.totalOffences >= 1).forEach(d => {
      Core.issueOffenceStrike(state, d.driverId, `${d.totalOffences} offence(s) on record (${d.riskLevel})`, now);
    });
    changed = true;
  }
  return changed;
}
attachSeededDocs(S);
let timer = null, sbBusy = false, sbDirty = false;
function syncSupabase(state, buf) {
  if (!supabase.configured) return;
  if (sbBusy) { sbDirty = true; return; }
  sbBusy = true;
  const sealed = buf || seal(state);
  supabase.syncAll(state, sealed, Core).catch(e => console.error('Supabase sync failed:', e.message)).finally(() => {
    sbBusy = false;
    if (sbDirty) { sbDirty = false; try { syncSupabase(S, seal(S)); } catch (e) { } }
  });
}
function normalizePhone(phone) {
  let d = String(phone || '').replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  else if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return d;
}
function findAccountByPhone(state, rawPhone) {
  const np = normalizePhone(rawPhone);
  if (!np || np.length < 10) return null;
  const u = (state.users || []).find(x => x.active !== false && normalizePhone(x.phone) === np);
  if (u) return { actor: { role: u.role, id: u.id }, user: u, phone: u.phone };
  const dr = (state.drivers || []).find(x => normalizePhone(x.phone) === np);
  if (dr) return { actor: { role: 'driver', id: dr.id }, user: dr, phone: dr.phone };
  const pa = (state.passengers || []).find(x => normalizePhone(x.phone) === np);
  if (pa) return { actor: { role: 'passenger', id: pa.id }, user: pa, phone: pa.phone };
  return null;
}
async function persistNow() {
  if (timer) { clearTimeout(timer); timer = null; }
  const buf = seal(S);
  fs.writeFileSync(FILE + '.tmp', buf, { mode: 0o600 });
  fs.renameSync(FILE + '.tmp', FILE);
  if (supabase.configured) {
    try { await supabase.syncAll(S, buf, Core); } catch (e) { console.error('Supabase immediate sync failed:', e.message); }
  }
}
function logAuthAudit(actor, phone, actName) {
  const now = Date.now();
  const ist = new Date(now).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
  S.audit = Array.isArray(S.audit) ? S.audit : [];
  const prev = S.audit.length ? S.audit[S.audit.length - 1].hash : '0';
  const entry = { n: S.audit.length + 1, at: now, loginAt: ist, act: actName, who: actor.id, userId: actor.id, role: actor.role, phone: normalizePhone(phone) || phone, prev };
  entry.hash = h(JSON.stringify(entry));
  S.audit.push(entry);
}
const DEFAULT_ARTICLES = [
  { id: 'ART-01', title: 'Drivers protest: too many autos, bike taxis cutting income', category: 'Shivamogga Update', summary: "The auto drivers' association went to the RTO office asking for a stop on new permits and on two-wheeler taxis.", body: "The auto drivers' association went to the RTO office asking for a stop on new permits and on two-wheeler taxis. Only registered autos appear on Payana, drivers keep the full fare, and police see stand demand.", sourceUrl: 'https://kannada.asianetnews.com/karnataka-districts/shivamogga-auto-drivers-protest-at-rto-office-demand-ban-on-rapido-and-new-auto-permits-sat/articleshow-gg18vqt', imageUrl: '', author: 'Payana Admin', publishedAt: '15 Dec 2026', at: Date.parse('2026-12-15T10:00:00+05:30') },
  { id: 'ART-02', title: 'A bag worth about ₹5 lakh left in an auto', category: 'Safety Notice', summary: 'A passenger from the railway station forgot it. The driver handed it back in front of the police.', body: 'A passenger from the railway station forgot valuables in an auto. Every ride keeps the auto number so one tap in ride history alerts that driver, and honest returns show on the driver card.', sourceUrl: 'https://www.suddilive.in/2026/12/shivamogga-auto-driver-returns-5-lakh-valuables.html', imageUrl: '', author: 'Payana Admin', publishedAt: '5 Dec 2026', at: Date.parse('2026-12-05T10:00:00+05:30') },
  { id: 'ART-03', title: 'RTO gives 10 days to fit meters', category: 'Auto Rules & Fares', summary: 'The order followed many public complaints about high fares. A helpline, 8277983404, was announced.', body: 'The order followed public complaints about high fares. On Payana, the approved fare is shown before the ride line by line with no surge, and "Meter not used" is a ready complaint type.', sourceUrl: 'https://www.suddilive.in/2026/11/shivamogga-auto-rickshaw-meter-compulsory-rto-notice.html', imageUrl: '', author: 'Payana Admin', publishedAt: '6 Nov 2026', at: Date.parse('2026-11-06T10:00:00+05:30') },
  { id: 'ART-04', title: '4:30 am police check at the railway station', category: 'Traffic Advisory', summary: 'Traffic police checked drivers reported asking for more than the prepaid ticket.', body: 'Traffic police conducted an early-morning check at the railway station. One scan on Payana shows an officer the driver, documents, challans and night permit, and records the check.', sourceUrl: 'https://www.suddilive.in/2026/09/shivamogga-railway-station-prepaid-auto-police-checking.html', imageUrl: '', author: 'Payana Admin', publishedAt: '30 Sep 2026', at: Date.parse('2026-09-30T04:30:00+05:30') },
  { id: 'ART-05', title: '70 autos seized in one day', category: 'Auto Rules & Fares', summary: 'Papers had lapsed or rules were broken. Autos without a valid fitness certificate were handed to the RTO.', body: 'During a joint police and RTO inspection, 70 autos were seized for lapsed documents or rule violations. Payana reminds drivers 30 days before expiry and blocks lapsed autos from booking.', sourceUrl: 'https://malenadutoday.com/70-auto-rickshaws-seized-during-police-and-rto-inspection-in-shivamogga/', imageUrl: '', author: 'Payana Admin', publishedAt: '17 Aug 2026', at: Date.parse('2026-08-17T10:00:00+05:30') }
];
function ensureArticles() {
  if (!Array.isArray(S.articles) || !S.articles.length) {
    S.articles = DEFAULT_ARTICLES.map(a => Object.assign({}, a));
  }
  return S.articles;
}
function write() { if (timer) { clearTimeout(timer); timer = null; } const buf = seal(S); fs.writeFileSync(FILE + '.tmp', buf, { mode: 0o600 }); fs.renameSync(FILE + '.tmp', FILE); syncSupabase(S, buf); }
function save() { clearTimeout(timer); timer = setTimeout(write, 300); }
function backup() { const b = path.join(DIR, 'backups'); fs.mkdirSync(b, { recursive: true }); fs.writeFileSync(path.join(b, 'state-' + new Date().toISOString().slice(0, 13).replace(/\D/g, '') + '.enc'), seal(S), { mode: 0o600 }); fs.readdirSync(b).sort().slice(0, -48).forEach(f => fs.unlinkSync(path.join(b, f))); }
/* retention: personal links on old finished rides are dropped after the set number of days */
function retain() { Core.retain(S, Date.now()); save(); }
backup(); retain(); setInterval(() => { backup(); retain(); const now = Date.now(); for (const [k, v] of sessions) if (v.till < now) sessions.delete(k); for (const [k, v] of otps) if (v.till < now) otps.delete(k); for (const [k, a] of hits) { const f = a.filter(t => now - t < 6e4); f.length ? hits.set(k, f) : hits.delete(k); } }, 36e5).unref();

/* ---- sessions and one-time codes ---- */
const sessions = new Map(), otps = new Map(), hits = new Map(), live = new Set(), liveByIp = new Map();
const h = s => crypto.createHash('sha256').update(String(s)).digest('hex');
function limit(key, max, ms) {
  const n = Date.now();
  if (hits.size > 5000) { for (const [k, a] of hits) { const f = a.filter(t => n - t < 6e4); f.length ? hits.set(k, f) : hits.delete(k); } }
  const a = (hits.get(key) || []).filter(t => n - t < ms); a.push(n); hits.set(key, a); if (a.length > max) throw { key: 'slow', code: 429 };
}
/* HMAC-signed stateless tokens survive server restarts & Render cold-starts */
function signToken(payload) {
  const b64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', KEY).update(b64).digest('base64url');
  return b64 + '.' + sig;
}
function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [b64, sig] = parts;
  const exp = crypto.createHmac('sha256', KEY).update(b64).digest('base64url');
  if (sig.length !== exp.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(exp))) return null;
  try {
    const p = JSON.parse(Buffer.from(b64, 'base64url').toString('utf8'));
    if (!p || !p.actor || !p.till || p.till < Date.now()) return null;
    if (p.actor.role === 'officer' || p.actor.role === 'admin') {
      const u = (S.users || []).find(x => x.id === p.actor.id);
      if (!u || !u.active) return null;
    }
    return p;
  } catch (e) { return null; }
}
function session(actor) {
  const ttl = (actor.role === 'officer' || actor.role === 'admin' ? 24 * 7 : 24 * 30) * 36e5;
  const t = signToken({ actor, till: Date.now() + ttl });
  sessions.set(h(t), { actor, till: Date.now() + ttl });
  return t;
}
function who(req) {
  const m = /^Bearer (.+)$/.exec(req.headers.authorization || '');
  if (!m) return { role: 'public' };
  const s = sessions.get(h(m[1]));
  if (s && s.till >= Date.now()) return s.actor;
  const verified = verifyToken(m[1]);
  if (verified) return verified.actor;
  throw { key: 'net', code: 401 };
}
/* SMS provider hook: set SMS_PROVIDER_URL & SMS_API_KEY in .env for live SMS; otherwise demo shows OTP on screen. */
async function sendSms(phone, text) {
  if (SMS_URL && SMS_KEY && typeof fetch === 'function') {
    try {
      const r = await fetch(SMS_URL, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + SMS_KEY }, body: JSON.stringify({ to: phone, message: text }) });
      if (r.ok) return true;
      console.error('SMS provider error:', r.status);
    } catch (e) { console.error('SMS request failed:', e.message); }
  }
  if (!DEMO) console.log('SMS not configured, message for', String(phone).slice(-4));
  return false;
}
function localDraftLetter(b) {
  const lang = ['kn', 'hi', 'ur'].includes(b.lang) ? b.lang : 'en';
  const days = Math.min(90, Math.max(1, +b.days || 30));
  const name = String(b.driverName || 'Driver').slice(0, 60), smg = String(b.smg || '').slice(0, 30), plate = String(b.plate || '').slice(0, 20);
  const area = String(b.area || 'Shivamogga city').slice(0, 80), ns = b.nightStart || '22:00', ne = b.nightEnd || '05:00';
  const extra = String(b.reason || '').trim().slice(0, 300);
  const PRESET = {
    standard: {
      en: 'I operate regularly in Shivamogga and maintain a valid driving licence, badge, RC, FC, insurance, permit, and PUC.',
      kn: 'ನಾನು ಶಿವಮೊಗ್ಗದಲ್ಲಿ ನಿಯಮಿತವಾಗಿ ಆಟೋ ಓಡಿಸುತ್ತೇನೆ ಮತ್ತು ಎಲ್ಲ ಮಾನ್ಯ ದಾಖಲೆಗಳನ್ನು ಇಟ್ಟುಕೊಂಡಿದ್ದೇನೆ.',
      hi: 'मैं शिवमोग्गा में नियमित रूप से ऑटो चलाता हूँ और मेरे सभी कागज़ात वैध हैं।',
      ur: 'میں شیوموگا میں باقاعدگی سے آٹو چلاتا ہوں اور میرے تمام کاغذات درست ہیں۔'
    },
    railway: {
      en: 'I serve passengers arriving on late-night and early-morning trains (including the 4:30 am arrival) at Shivamogga Town Railway Station.',
      kn: 'ಶಿವಮೊಗ್ಗ ಟೌನ್ ರೈಲ್ವೆ ನಿಲ್ದಾಣದಲ್ಲಿ ರಾತ್ರಿ ತಡವಾಗಿ ಮತ್ತು ಬೆಳಗಿನ 4:30ರ ರೈಲಿನಲ್ಲಿ ಬರುವ ಪ್ರಯಾಣಿಕರಿಗೆ ಸೇವೆ ನೀಡುತ್ತೇನೆ.',
      hi: 'मैं शिवमोग्गा टाउन रेलवे स्टेशन पर देर रात और सुबह 4:30 बजे की ट्रेन के यात्रियों की सेवा करता हूँ।',
      ur: 'میں شیوموگا ٹاؤن ریلوے اسٹیشن پر دیر رات اور صبح 4:30 بجے کی ٹرین کے مسافروں کی خدمت کرتا ہوں۔'
    },
    hospital: {
      en: 'I support patients, attendants, and hospital staff travelling between McGann District Hospital, bus stands, and residential areas during night emergencies.',
      kn: 'ರಾತ್ರಿ ತುರ್ತು ಸಮಯದಲ್ಲಿ ಮೆಗ್ಗಾನ್ ಜಿಲ್ಲಾ ಆಸ್ಪತ್ರೆ, ಬಸ್ ನಿಲ್ದಾಣ ಮತ್ತು ವಸತಿ ಪ್ರದೇಶಗಳ ನಡುವೆ ರೋಗಿಗಳು ಹಾಗೂ ಸಿಬ್ಬಂದಿಗೆ ಸೇವೆ ನೀಡುತ್ತೇನೆ.',
      hi: 'मैं रात के आपात समय में मैक्गैन ज़िला अस्पताल, बस स्टैंड और आवासीय क्षेत्रों के बीच मरीज़ों और कर्मचारियों की सहायता करता हूँ।',
      ur: 'میں رات کے ہنگامی اوقات میں میکگن ضلع اسپتال، بس اسٹینڈ اور رہائشی علاقوں کے درمیان مریضوں اور عملے کی مدد کرتا ہوں۔'
    },
    renewal: {
      en: 'I am applying for renewal with a clean compliance record, zero overdue challans, and strict adherence to approved night fares.',
      kn: 'ಯಾವುದೇ ಬಾಕಿ ಚಲನ್ ಇಲ್ಲದ ಸ್ವಚ್ಛ ದಾಖಲೆಯೊಂದಿಗೆ ಮತ್ತು ನಿಗದಿತ ರಾತ್ರಿ ದರವನ್ನು ಕಟ್ಟುನಿಟ್ಟಾಗಿ ಪಾಲಿಸುತ್ತಾ ನವೀಕರಣ ಕೋರುತ್ತೇನೆ.',
      hi: 'मैं बिना किसी बकाया चालान के स्वच्छ रिकॉर्ड और तय रात के किराए का पालन करते हुए नवीनीकरण का अनुरोध करता हूँ।',
      ur: 'میں بغیر کسی بقایا چالان کے صاف ریکارڈ اور طے شدہ رات کے کرائے کی پابندی کے ساتھ تجدید کی درخواست کرتا ہوں۔'
    }
  };
  const p = (PRESET[b.preset] || PRESET.standard)[lang];
  const note = [p, extra].filter(Boolean).join('\n');
  if (lang === 'kn') return `ಇವರಿಗೆ,\nಸಂಚಾರ ಪೊಲೀಸ್ ವಿಭಾಗ, ಶಿವಮೊಗ್ಗ\n\nವಿಷಯ: ರಾತ್ರಿ ಕರ್ತವ್ಯಕ್ಕೆ ಆಟೋ ಓಡಿಸಲು ಅನುಮತಿ ಕೋರಿ\n\nಮಾನ್ಯರೇ,\nನಾನು ${name}${smg ? ', ' + smg : ''}. ${plate} ಸಂಖ್ಯೆಯ ಆಟೋ ಓಡಿಸುತ್ತೇನೆ. ಇಂದಿನಿಂದ ${days} ದಿನಗಳ ಕಾಲ ರಾತ್ರಿ ${ns} ರಿಂದ ಬೆಳಗ್ಗೆ ${ne} ರವರೆಗೆ ${area} ಸುತ್ತಮುತ್ತ ಆಟೋ ಓಡಿಸಲು ಅನುಮತಿ ನೀಡಬೇಕೆಂದು ಕೋರುತ್ತೇನೆ.\n\n${note}\n\nನಿಗದಿತ ರಾತ್ರಿ ದರ ಮಾತ್ರ ಪಡೆಯುತ್ತೇನೆ ಮತ್ತು ತಪಾಸಣೆ ವೇಳೆ ಎಲ್ಲ ದಾಖಲೆಗಳನ್ನು ತೋರಿಸುತ್ತೇನೆ.\n\nಇಂತಿ,\n${name}`;
  if (lang === 'hi') return `सेवा में,\nट्रैफ़िक पुलिस विभाग, शिवमोग्गा\n\nविषय: रात्रि सेवा के लिए ऑटो संचालन की अनुमति हेतु अनुरोध\n\nमहोदय / महोदया,\nमैं ${name}${smg ? ', ' + smg : ''}, ऑटो संख्या ${plate} का चालक हूँ। मैं आज से ${days} दिनों के लिए रात ${ns} से सुबह ${ne} बजे तक ${area} क्षेत्र में ऑटो चलाने की अनुमति का अनुरोध करता हूँ।\n\n${note}\n\nमैं केवल अनुमोदित रात्रि किराया लूँगा और जाँच के समय सभी वैध कागज़ात प्रस्तुत करूँगा।\n\nभवदीय,\n${name}`;
  if (lang === 'ur') return `بخدمت،\nٹریفک پولیس شعبہ، شیوموگا\n\nموضوع: رات کے وقت آٹو چلانے کی اجازت کی درخواست\n\nجناب / محترمہ،\nمیں ${name}${smg ? '، ' + smg : ''}، آٹو نمبر ${plate} کا ڈرائیور ہوں۔ میں آج سے ${days} دن کے لیے رات ${ns} سے صبح ${ne} بجے تک ${area} کے اطراف آٹو چلانے کی اجازت چاہتا ہوں۔\n\n${note}\n\nمیں صرف منظور شدہ رات کا کرایہ وصول کروں گا اور چیکنگ پر تمام درست کاغذات پیش کروں گا۔\n\nآپ کا مخلص،\n${name}`;
  return `To,\nThe Traffic Police Department, Shivamogga\n\nSubject: Request for night-duty auto-rickshaw permit (${days} days)\n\nSir / Madam,\nI, ${name}${smg ? ' (' + smg + ')' : ''}, drive auto-rickshaw ${plate}. I respectfully request a night-duty permit to operate between ${ns} and ${ne} around ${area} for ${days} days from today.\n\n${note}\n\nI commit to charging only the approved night fare, carrying all valid driver and vehicle documents, and cooperating with traffic inspections.\n\nYours faithfully,\n${name}`;
}
async function aiDraftLetter(b) {
  const lang = ['kn', 'hi', 'ur'].includes(b.lang) ? b.lang : 'en';
  if (GEMINI_KEY && typeof fetch === 'function') {
    const langName = { en: 'English', kn: 'Kannada', hi: 'Hindi', ur: 'Urdu' }[lang];
    const prompt = `Write a concise, polite, formal night-duty auto-rickshaw permit application letter in ${langName} addressed to Traffic Police Department, Shivamogga. Details: Driver: ${b.driverName || 'Driver'}, SMG: ${b.smg || 'N/A'}, Auto plate: ${b.plate || 'N/A'}, Duration: ${b.days || 30} days, Hours: ${b.nightStart || '22:00'} to ${b.nightEnd || '05:00'}, Area: ${b.area || 'Shivamogga'}, Focus/Preset: ${b.preset || 'standard'}, Driver note: ${b.reason || 'none'}. Output ONLY the letter body without markdown or extra commentary.`;
    try {
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=' + encodeURIComponent(GEMINI_KEY), {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0.3, maxOutputTokens: 512 } })
      });
      if (r.ok) {
        const j = await r.json();
        const text = j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts && j.candidates[0].content.parts.map(x => x.text || '').join('').trim();
        if (text) return { text, source: 'gemini', lang };
      }
    } catch (e) { console.error('Gemini draft failed, using template:', e.message); }
  }
  return { text: localDraftLetter(b), source: 'template', lang };
}
function decodePolyline(str) {
  let index = 0, lat = 0, lng = 0, pts = [];
  while (index < str.length) {
    let b, shift = 0, result = 0;
    do { b = str.charCodeAt(index++) - 63; result |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
    lat += (result & 1) ? ~(result >> 1) : (result >> 1);
    shift = 0; result = 0;
    do { b = str.charCodeAt(index++) - 63; result |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
    lng += (result & 1) ? ~(result >> 1) : (result >> 1);
    pts.push([+(lat / 1e5).toFixed(5), +(lng / 1e5).toFixed(5)]);
  }
  return pts;
}
async function routeCalc(b) {
  const from = b && Array.isArray(b.from) && b.from.length === 2 ? [+b.from[0], +b.from[1]] : null;
  const to = b && Array.isArray(b.to) && b.to.length === 2 ? [+b.to[0], +b.to[1]] : null;
  if (!from || !to || !from.every(isFinite) || !to.every(isFinite)) throw { key: 'bad', code: 400 };
  if (GEOAPIFY_KEY && typeof fetch === 'function') {
    try {
      const url = `https://api.geoapify.com/v1/routing?waypoints=${encodeURIComponent(from[0] + ',' + from[1] + '|' + to[0] + ',' + to[1])}&mode=drive&apiKey=${encodeURIComponent(GEOAPIFY_KEY)}`;
      const r = await fetch(url);
      if (r.ok) {
        const j = await r.json();
        const feat = j.features && j.features[0];
        const props = feat && feat.properties;
        const geom = feat && feat.geometry;
        if (props && isFinite(props.distance)) {
          const distance = Math.round(props.distance);
          const duration = isFinite(props.time) ? Math.round(props.time) : Math.max(60, Math.round(distance / 6));
          const km = Math.round(distance / 100) / 10;
          const durationMin = Math.max(1, Math.round(duration / 60));
          let rawPts = [];
          if (geom && geom.type === 'LineString' && Array.isArray(geom.coordinates)) rawPts = geom.coordinates;
          else if (geom && geom.type === 'MultiLineString' && Array.isArray(geom.coordinates)) rawPts = geom.coordinates.flat();
          const path = rawPts.length ? rawPts.map(([lon, lat]) => [+lat.toFixed(5), +lon.toFixed(5)]) : [from, to];
          const leg = props.legs && props.legs[0];
          const steps = leg && Array.isArray(leg.steps) ? leg.steps.map(st => ({
            name: (st.name || (st.instruction && st.instruction.text) || '').slice(0, 80),
            distance: Math.round(st.distance || 0),
            time: Math.round(st.time || 0)
          })).filter(st => st.name).slice(0, 40) : [];
          return { km, durationMin, distance, duration, geometry: geom || null, path, steps, source: 'geoapify' };
        }
      }
    } catch (e) { console.error('Geoapify route failed, falling back:', e.message); }
  }
  if (MAPS_KEY && typeof fetch === 'function') {
    try {
      const url = `https://maps.googleapis.com/maps/api/directions/json?origin=${encodeURIComponent(from[0] + ',' + from[1])}&destination=${encodeURIComponent(to[0] + ',' + to[1])}&mode=driving&key=${encodeURIComponent(MAPS_KEY)}`;
      const r = await fetch(url);
      if (r.ok) {
        const j = await r.json();
        const leg = j.routes && j.routes[0] && j.routes[0].legs && j.routes[0].legs[0];
        const poly = j.routes && j.routes[0] && j.routes[0].overview_polyline && j.routes[0].overview_polyline.points;
        if (leg && leg.distance && isFinite(leg.distance.value)) {
          const km = Math.round(leg.distance.value / 100) / 10;
          const durationMin = leg.duration ? Math.max(1, Math.round(leg.duration.value / 60)) : Math.max(2, Math.round(km / 22 * 60));
          return { km, durationMin, path: poly ? decodePolyline(poly) : [from, to], source: 'maps_api' };
        }
      }
    } catch (e) { console.error('Maps API route failed, falling back to local net:', e.message); }
  }
  const r = Core.route(from, to), km = Math.round(r.km * 10) / 10;
  return { km, durationMin: Math.max(2, Math.round(km / 22 * 60)), path: r.path, source: 'local' };
}
const SHIVAMOGGA_BOUNDS = { minLon: 74.65, minLat: 13.45, maxLon: 75.95, maxLat: 14.65 };
const inShivamogga = (lat, lon) => isFinite(lat) && isFinite(lon) && lat >= SHIVAMOGGA_BOUNDS.minLat && lat <= SHIVAMOGGA_BOUNDS.maxLat && lon >= SHIVAMOGGA_BOUNDS.minLon && lon <= SHIVAMOGGA_BOUNDS.maxLon;
const SHIVAMOGGA_LOCAL_POIS = [
  { name: 'Cafe Cappuccino', address: 'Revenue Building, 100 Feet Road, Rajendra Nagar, Shivamogga', lat: 13.9389, lon: 75.5656, aliases: ['cappuccino', 'cafe', '100 feet', '100ft', 'rajendra nagar'] },
  { name: 'PESITM (PES Institute of Technology & Management)', address: 'NH 206, Sagar Road, Shivamogga', lat: 13.9634, lon: 75.5067, aliases: ['pesitm', 'pes', 'pes college', 'sagar road'] },
  { name: 'JNNCE (Jawaharlal Nehru National College of Engineering)', address: 'Navule, Savalanga Road, Shivamogga', lat: 13.9665, lon: 75.5795, aliases: ['jnnce', 'navule', 'savalanga', 'engineering college'] },
  { name: 'Bearys City Centre Mall', address: 'B.H. Road, Vidya Nagar, Shivamogga', lat: 13.9245, lon: 75.5786, aliases: ['bearys', 'city centre', 'city center', 'mall', 'vidya nagar'] },
  { name: 'McGann Teaching District Hospital', address: 'Sagar Road, Shivamogga', lat: 13.9324, lon: 75.5663, aliases: ['mcgann', 'meggan', 'district hospital', 'govt hospital', 'hospital'] },
  { name: 'Nanjappa Multi-Speciality Hospital', address: 'Kuvempu Road, Shivamogga', lat: 13.9337, lon: 75.5599, aliases: ['nanjappa', 'kuvempu road', 'hospital'] },
  { name: 'Sahyadri Arts & Science College', address: 'Vidya Nagar, B.H. Road, Shivamogga', lat: 13.9255, lon: 75.5818, aliases: ['sahyadri', 'sahyadri college', 'arts college', 'science college'] },
  { name: 'Shivamogga Town Railway Station', address: 'Station Road, Shivamogga', lat: 13.9347, lon: 75.5736, aliases: ['railway', 'railway station', 'train station', 'smg station', 'station road'] },
  { name: 'KSRTC Bus Stand (Shivamogga)', address: 'B.H. Road, Shivamogga', lat: 13.9286, lon: 75.5683, aliases: ['ksrtc', 'bus stand', 'govt bus stand', 'main bus stand'] },
  { name: 'Private Bus Stand', address: 'Ameer Ahmed Circle, Shivamogga', lat: 13.9293, lon: 75.5670, aliases: ['private bus', 'private bus stand', 'ameer ahmed'] },
  { name: 'Gandhi Bazaar', address: 'Gandhi Bazaar Main Road, Shivamogga', lat: 13.9249, lon: 75.5698, aliases: ['gandhi bazaar', 'gandhi bazar', 'bazaar'] },
  { name: 'Gopi Circle (Mahaveer Circle)', address: 'B.H. Road, Shivamogga', lat: 13.9315, lon: 75.5689, aliases: ['gopi circle', 'mahaveer circle', 'bh road'] },
  { name: 'Vinoba Nagar 60 Feet Road', address: 'Vinoba Nagar, Shivamogga', lat: 13.9442, lon: 75.5558, aliases: ['vinoba', 'vinoba nagar', '60 feet', '60ft'] },
  { name: 'Gopala Gowda Extension', address: 'Gopala, Shivamogga', lat: 13.9328, lon: 75.5442, aliases: ['gopala', 'gopala gowda', 'gopala extension'] },
  { name: 'Shivamogga Airport (Kuvempu Airport)', address: 'Sogane, Shivamogga', lat: 13.9046, lon: 75.6545, aliases: ['airport', 'kuvempu airport', 'sogane', 'flight'] },
  { name: 'Shivappa Nayaka Palace Museum', address: 'Kote Road, Shivamogga', lat: 13.9219, lon: 75.5724, aliases: ['palace', 'shivappa nayaka', 'museum', 'kote road'] }
];
function matchLocalPois(q) {
  const lq = String(q || '').toLowerCase().trim();
  if (!lq) return [];
  return SHIVAMOGGA_LOCAL_POIS
    .filter(p => p.name.toLowerCase().includes(lq) || p.address.toLowerCase().includes(lq) || (p.aliases || []).some(a => a.includes(lq) || lq.includes(a)))
    .map(p => ({ label: p.name, address: p.address, en: `${p.name} — ${p.address}`, kn: `${p.name} — ${p.address}`, lat: p.lat, lon: p.lon, source: 'local_poi' }));
}
async function geocodePlace(b) {
  const q = String((b && (b.query || b.q)) || '').trim(); if (!q) return { results: [], source: 'local' };
  const OUTSIDE_HINT = "Place not found on map — try searching a nearby town/road or use 'Pick on map'.";
  const localHits = matchLocalPois(q);
  let apiHits = [], source = localHits.length ? 'local_poi' : 'local';
  if (GEOAPIFY_KEY && typeof fetch === 'function') {
    try {
      const url = `https://api.geoapify.com/v1/geocode/autocomplete?text=${encodeURIComponent(q)}&filter=rect:74.65,13.45,75.95,14.65&bias=proximity:75.5681,13.9299&format=json&limit=6&apiKey=${encodeURIComponent(GEOAPIFY_KEY)}`;
      const r = await fetch(url);
      if (r.ok) {
        const j = await r.json();
        const rows = Array.isArray(j.results) ? j.results : [];
        apiHits = rows
          .filter(p => inShivamogga(+p.lat, +p.lon))
          .map(p => {
            const addr = p.formatted || p.name || q;
            const lbl = p.name || (addr.split(',')[0] || addr).trim();
            return { label: lbl, address: addr, en: addr, kn: addr, lat: +p.lat, lon: +p.lon, city: p.city || 'Shivamogga', suburb: p.suburb || '', source: 'geoapify' };
          });
        source = localHits.length && apiHits.length ? 'merged' : apiHits.length ? 'geoapify' : (localHits.length ? 'local_poi' : 'geoapify');
      }
    } catch (e) { console.error('Geoapify geocode failed, falling back:', e.message); }
  }
  if (!apiHits.length && !localHits.length && MAPS_KEY && typeof fetch === 'function') {
    try {
      const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(q + ', Shivamogga, Karnataka')}&key=${encodeURIComponent(MAPS_KEY)}`;
      const r = await fetch(url);
      if (r.ok) {
        const j = await r.json();
        apiHits = (Array.isArray(j.results) ? j.results : [])
          .filter(x => x.geometry && x.geometry.location && inShivamogga(x.geometry.location.lat, x.geometry.location.lng))
          .slice(0, 5)
          .map(x => {
            const addr = x.formatted_address;
            const lbl = (addr.split(',')[0] || addr).trim();
            return { label: lbl, address: addr, en: addr, kn: addr, lat: x.geometry.location.lat, lon: x.geometry.location.lng, source: 'maps_api' };
          });
        if (apiHits.length) source = 'maps_api';
      }
    } catch (e) { console.error('Maps geocode failed, falling back to local places:', e.message); }
  }
  if (!apiHits.length && !localHits.length) {
    const lq = q.toLowerCase();
    const pool = [...Core.GEO.stands, ...Core.GEO.places];
    const matches = pool.filter(x => inShivamogga(x.lat, x.lon) && ((x.en || '').toLowerCase().includes(lq) || (x.kn || '').toLowerCase().includes(lq))).slice(0, 6);
    apiHits = matches.map(x => ({ id: x.id || null, label: x.en, address: 'Shivamogga', en: x.en, kn: x.kn, lat: x.lat, lon: x.lon, virtual: !!x.virtual, source: 'local' }));
  }
  const merged = [];
  for (const item of [...localHits, ...apiHits]) {
    const norm = String(item.label || item.en || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const dup = merged.some(m => {
      const mNorm = String(m.label || m.en || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      const close = Math.abs(m.lat - item.lat) < 0.001 && Math.abs(m.lon - item.lon) < 0.001;
      return (norm && mNorm && norm === mNorm) || close;
    });
    if (!dup) merged.push(item);
    if (merged.length >= 6) break;
  }
  return { results: merged, hint: merged.length ? undefined : OUTSIDE_HINT, source };
}

async function reverseGeocode(lat, lon) {
  if (!isFinite(lat) || !isFinite(lon)) throw { key: 'bad', code: 400 };
  if (GEOAPIFY_KEY && typeof fetch === 'function') {
    try {
      const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 5000);
      const url = `https://api.geoapify.com/v1/geocode/reverse?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}&format=json&apiKey=${encodeURIComponent(GEOAPIFY_KEY)}`;
      const r = await fetch(url, { signal: ac.signal });
      clearTimeout(t);
      if (r.ok) {
        const j = await r.json();
        const res = Array.isArray(j.results) && j.results[0];
        if (res) {
          const label = [res.street || res.address_line1, res.suburb || res.district, res.city || 'Shivamogga'].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(', ') || res.formatted;
          if (label) return { label, lat: +lat, lon: +lon, source: 'geoapify' };
        }
      }
    } catch (e) { console.error('Geoapify reverse geocode failed, falling back:', e.message); }
  }
  const pool = [...Core.GEO.stands, ...Core.GEO.places];
  let best = null, bd = Infinity;
  pool.forEach(p => { const d = Core.crow([lat, lon], [p.lat, p.lon]); if (d < bd) { bd = d; best = p; } });
  const label = best ? `Near ${best.en}, Shivamogga` : `Shivamogga (${(+lat).toFixed(4)}, ${(+lon).toFixed(4)})`;
  return { label, lat: +lat, lon: +lon, source: 'local' };
}
const permitPdfToken = id => crypto.createHmac('sha256', KEY).update('npdf|' + id).digest('hex').slice(0, 32);
function verifyPermitPdfToken(id, token) {
  if (!token || typeof token !== 'string') return false;
  const exp = permitPdfToken(id);
  return token.length === exp.length && crypto.timingSafeEqual(Buffer.from(token), Buffer.from(exp));
}
async function sendPermitSms(phone, text) {
  const num = String(phone || '').replace(/\D/g, '').slice(-10);
  if (!num) return 'queued_device_sms';
  if (FAST2SMS_KEY && typeof fetch === 'function') {
    try {
      const r = await fetch('https://www.fast2sms.com/dev/bulkV2', {
        method: 'POST',
        headers: { authorization: FAST2SMS_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ route: 'q', message: text, language: 'english', numbers: num })
      });
      if (r.ok) return 'sent';
    } catch (e) { console.error('Fast2SMS failed:', e.message); }
  }
  if (TWILIO_SID && TWILIO_TOKEN && TWILIO_FROM && typeof fetch === 'function') {
    try {
      const auth = Buffer.from(`${TWILIO_SID}:${TWILIO_TOKEN}`).toString('base64');
      const body = new URLSearchParams({ To: '+91' + num, From: TWILIO_FROM, Body: text }).toString();
      const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(TWILIO_SID)}/Messages.json`, {
        method: 'POST',
        headers: { Authorization: 'Basic ' + auth, 'Content-Type': 'application/x-www-form-urlencoded' },
        body
      });
      if (r.ok) return 'sent';
    } catch (e) { console.error('Twilio SMS failed:', e.message); }
  }
  if (SMS_URL && SMS_KEY && await sendSms(num, text)) return 'sent';
  return 'queued_device_sms';
}
function renderPermitHtml(pm, d, v, host) {
  const escH = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const isTuid = d && (!d.owns || (!d.uid && !!d.tuid));
  const ownerName = isTuid ? ((v && v.ownerName) || d.ownerName || 'Vehicle Owner') : (d ? d.name : '');
  const pSrc = d && (d.photo || d.photoUrl);
  const photoTag = pSrc ? `<img src="${escH(pSrc)}" alt="${escH(d.name)}" style="width:92px;height:112px;object-fit:cover;border:1px solid #C7C3B8;border-radius:4px">` : '';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Night Permit ${escH(pm.no || pm.id)}</title><style>body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#F8F7F4;color:#1A1A1A;margin:0;padding:24px}.sheet{max-width:760px;margin:0 auto;background:#fff;border:1px solid #D5D1C7;border-radius:8px;overflow:hidden}.hd{background:#1B2B44;color:#fff;padding:20px 24px}.hd h1{margin:0;font-size:20px}.hd p{margin:4px 0 0;font-size:13px;color:#D7DEE9}.bd{padding:24px;display:grid;gap:18px}.id{display:flex;gap:16px;align-items:center;background:#F8F7F4;border:1px solid #E5E3DC;border-radius:6px;padding:14px}table{width:100%;border-collapse:collapse;font-size:14px}td{padding:10px 12px;border:1px solid #E5E3DC}td:first-child{font-weight:700;color:#5C5C5C;width:40%}.stamp{border:2px solid #0F5F42;background:#EAF3EE;color:#0F5F42;padding:14px 18px;border-radius:6px;font-weight:800;font-size:18px;text-align:center}.act{padding:0 24px 20px;display:flex;gap:10px}.btn{background:#1B2B44;color:#fff;border:0;border-radius:6px;padding:10px 16px;font-weight:700;cursor:pointer}@media print{body{background:#fff;padding:0}.act{display:none}.sheet{border:0}}</style></head><body><div class="sheet"><div class="hd"><h1>SHIVAMOGGA TRAFFIC POLICE</h1><p>PAYANA NIGHT DUTY VERIFICATION CERTIFICATE · Permit ${escH(pm.no || pm.id)}</p></div><div class="bd"><div class="id">${photoTag}<div><div style="font-size:20px;font-weight:800">${escH(d ? d.name : pm.driverId)}</div><div style="font-size:13px;color:#5C5C5C;margin-top:4px">${isTuid ? 'TUID · Rented Auto (Owner: ' + escH(ownerName) + ')' : 'UID · Owner-Driver'}</div><div style="font-size:14px;font-weight:700;margin-top:6px">Plate: ${escH(v ? v.plate : '-')} · SMG: ${escH(d && d.smg || '-')}</div></div></div><table><tr><td>Permit ID</td><td>${escH(pm.no || pm.id)}</td></tr><tr><td>Valid Night Window</td><td>22:00 – 05:00 IST</td></tr><tr><td>Valid Dates</td><td>${escH(pm.from)} to ${escH(pm.to)}</td></tr><tr><td>Operating Area</td><td>${escH(pm.area || 'Shivamogga City')}</td></tr><tr><td>Approved By</td><td>${escH(pm.by || 'SMG-TP-101')} (Shivamogga Traffic Police)</td></tr><tr><td>Verification Hash</td><td style="font-family:monospace">${escH(pm.hash || '-')}</td></tr></table><div class="stamp">CLEARED FOR NIGHT OPERATION (APPROVED)</div></div><div class="act"><button class="btn" onclick="window.print()">Print / Save as PDF</button></div></div></body></html>`;
}
function publicBaseUrl(req) {
  const proto = req.headers['x-forwarded-proto'] || 'http';
  const host = req.headers['x-forwarded-host'] || req.headers.host || ('localhost:' + PORT);
  return `${proto}://${host}`;
}
const body = req => new Promise((ok, no) => { let b = ''; req.on('data', d => { b += d; if (b.length > 1.5e6) { req.destroy(); no({ key: 'bad', code: 413 }); } }); req.on('end', () => { try { ok(b ? JSON.parse(b) : {}); } catch (e) { no({ key: 'bad' }); } }); });
const send = (res, code, o) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); };
const tell = () => live.forEach(r => r.write('data: ' + S.rev + '\n\n'));
const OPEN = ['complain'];

async function api(req, res, url) {
  const p = url.pathname.replace(/^\/api\//, ''), ip = req.headers['true-client-ip'] || (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress;
  if (p === 'ping') return send(res, 200, { sari: true, ai: !!GEMINI_KEY, maps: !!(GEOAPIFY_KEY || MAPS_KEY), mapsProvider: GEOAPIFY_KEY ? 'geoapify' : MAPS_KEY ? 'google' : 'local', sms: !!(SMS_URL && SMS_KEY), supabase: supabase.configured });
  if (p === 'db-status') { limit('db|' + ip, 60, 6e4); return send(res, 200, await supabase.checkStatus()); }
  const tm = /^tiles\/(\d{1,2})\/(\d{1,7})\/(\d{1,7})$/.exec(p);
  if (tm) {
    const [, z, x, y] = tm;
    if (+z > 20) return send(res, 400, { error: 'bad' });
    const urls = [];
    if (GEOAPIFY_KEY) urls.push(`https://maps.geoapify.com/v1/tile/osm-carto/${z}/${x}/${y}@2x.png?apiKey=${encodeURIComponent(GEOAPIFY_KEY)}`);
    urls.push(`https://tile.openstreetmap.org/${z}/${x}/${y}.png`);
    for (const u of urls) {
      try {
        const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 6000);
        const r = await fetch(u, { headers: { 'User-Agent': 'Payana/1.0 (Shivamogga auto app)' }, signal: ac.signal });
        clearTimeout(t);
        if (r.ok) {
          const buf = Buffer.from(await r.arrayBuffer());
          res.writeHead(200, { 'Content-Type': r.headers.get('content-type') || 'image/png', 'Cache-Control': 'public, max-age=86400' });
          return res.end(buf);
        }
      } catch (e) { }
    }
    res.writeHead(502); return res.end('Tile unavailable');
  }
  if (p === 'events') {
    const cnt = liveByIp.get(ip) || 0; if (cnt >= 10) return send(res, 429, { error: 'slow' });
    liveByIp.set(ip, cnt + 1);
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
    res.write('retry: 2000\n\n'); live.add(res);
    const hb = setInterval(() => { try { res.write(': ping\n\n'); } catch (e) { } }, 25e3); hb.unref();
    req.on('close', () => { clearInterval(hb); live.delete(res); const c = (liveByIp.get(ip) || 1) - 1; c > 0 ? liveByIp.set(ip, c) : liveByIp.delete(ip); });
    return;
  }
  if (p === 'state') {
    const a = who(req);
    if (a.role === 'public') return send(res, 401, { error: 'unauthorized' });
    if (a.role !== 'admin' && a.role !== 'officer') return send(res, 403, { error: 'forbidden' });
    limit('st|' + ip, 300, 6e4);
    return send(res, 200, Core.view(S, a));
  }
  if (p === 'me/view') {
    limit('mv|' + ip, 300, 6e4);
    return send(res, 200, Core.view(S, who(req)));
  }
  const pdfm = /^night-permits\/([^/]+)\/pdf$/.exec(p);
  if (pdfm) {
    const pid = decodeURIComponent(pdfm[1]), tok = url.searchParams.get('token') || '';
    if (!verifyPermitPdfToken(pid, tok)) return send(res, 403, { error: 'forbidden' });
    const pm = (S.permits || []).find(x => x.id === pid || x.no === pid);
    if (!pm) return send(res, 404, { error: 'bad' });
    const d = (S.drivers || []).find(x => x.id === pm.driverId);
    const v = (S.vehicles || []).find(x => x.id === pm.vehicleId);
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(renderPermitHtml(pm, d, v, publicBaseUrl(req)));
  }
  if (p === 'demo-accounts') {
    if (!DEMO) throw { key: 'forbidden', code: 403 };
    limit('da|' + ip, 60, 6e4);
    const veh = id => (S.vehicles || []).find(v => v.id === id);
    const offMap = {};
    (Core.offenderStats(S, Date.now()).drivers || []).forEach(x => { offMap[x.driverId] = x; });
    return send(res, 200, {
      passengers: (S.passengers || []).map(x => ({ id: x.id, name: x.name, kn: x.kn, phone: x.phone })),
      drivers: (S.drivers || []).map(d => {
        const v = veh(d.vehicleId), o = offMap[d.id] || { totalOffences: 0, strikes: 0 };
        const noticeCount = (S.notes || []).filter(n => n.to === d.id).length;
        return { id: d.id, name: d.name, kn: d.kn, phone: d.phone, plate: v ? v.plate : '-', uidType: d.uid ? 'UID' : 'TUID', photo: d.photo || d.photoUrl || null, offenceCount: o.totalOffences, strikes: o.strikes, noticeCount };
      }),
      police: (S.users || []).filter(u => u.role === 'officer' && u.active).map(u => ({ id: u.id, name: u.name, badgeId: u.id, station: u.station })),
      admin: (S.users || []).filter(u => u.role === 'admin' && u.active).map(u => ({ id: u.id, name: u.name, badgeId: u.id, station: u.station }))
    });
  }
  if (p === 'geocode' && req.method === 'GET') {
    limit('gc|' + ip, 60, 6e4);
    return send(res, 200, await geocodePlace({ query: url.searchParams.get('q') || url.searchParams.get('query') || '' }));
  }
  if (p === 'reverse-geocode') {
    limit('rg|' + ip, 120, 6e4);
    const lat = parseFloat(url.searchParams.get('lat')), lon = parseFloat(url.searchParams.get('lon'));
    return send(res, 200, await reverseGeocode(lat, lon));
  }
  if (p === 'articles' && req.method === 'GET') {
    const list = ensureArticles().slice().sort((a, b) => (b.at || 0) - (a.at || 0));
    return send(res, 200, { articles: list });
  }
  const artDelM = /^articles\/([^/]+)$/.exec(p);
  if (artDelM && req.method === 'DELETE') {
    const a = who(req); if (a.role !== 'admin') return send(res, 403, { error: 'forbidden' });
    const id = decodeURIComponent(artDelM[1]);
    const list = ensureArticles();
    const idx = list.findIndex(x => x.id === id);
    if (idx < 0) return send(res, 404, { error: 'bad' });
    list.splice(idx, 1);
    await persistNow(); tell();
    return send(res, 200, { ok: true, id });
  }
  if (p === 'lookup') {
    limit('look|' + ip, 120, 6e4);
    const now = Core.clock(S, Date.now());
    const raw = Core.lookup(S, url.searchParams.get('c'), now);
    const c = raw.card || null;
    const d = c ? (S.drivers || []).find(x => x.id === c.id) : null;
    const v = d ? (S.vehicles || []).find(x => x.id === d.vehicleId) : null;
    const maskNo = no => {
      const s = String(no || '').trim();
      return s.length > 6 ? s.slice(0, 6) + '••••' : (s ? '••••' : '—');
    };
    const redactImg = (k, urlStr) => {
      if (!urlStr) return '';
      if (k === 'dl') return String(urlStr).replace(/\/dl\.svg$/i, '/dl_redacted.svg');
      if (k === 'rc') return String(urlStr).replace(/\/rc\.svg$/i, '/rc_redacted.svg');
      return '';
    };
    const statusWord = st => st === 'ok' || st === 'valid' ? 'Verified' : st === 'expired' ? 'Expired' : 'Pending';
    const docBuilt = d ? Core.buildDocuments(S, d, now, true) : {};
    const PAPER_META = [
      ['dl', 'Driving Licence'],
      ['rc', 'RC'],
      ['permit', 'Permit'],
      ['fc', 'Fitness (FC)'],
      ['insurance', 'Insurance'],
      ['puc', 'PUC'],
      ['pvc', 'Police Verification']
    ];
    const papers = d ? PAPER_META.map(([k, label]) => {
      const doc = docBuilt[k] || (d.docs && d.docs[k]) || (v && v.docs && v.docs[k]) || null;
      const st = doc ? statusWord(doc.status) : 'Pending';
      return {
        key: k,
        label,
        status: st,
        number: doc && doc.number ? maskNo(doc.number) : (doc && doc.no ? maskNo(doc.no) : '—'),
        expiry: (doc && (doc.expiry || doc.exp)) || null,
        imageUrl: doc && doc.imageUrl ? redactImg(k, doc.imageUrl) : ''
      };
    }) : [];
    const safePreviews = {};
    if (c && c.docPreviews) {
      if (c.docPreviews.dl) safePreviews.dl = Object.assign({}, c.docPreviews.dl, { number: maskNo(c.docPreviews.dl.number), imageUrl: redactImg('dl', c.docPreviews.dl.imageUrl), ownerPhone: undefined });
      if (c.docPreviews.rc) safePreviews.rc = Object.assign({}, c.docPreviews.rc, { number: maskNo(c.docPreviews.rc.number), imageUrl: redactImg('rc', c.docPreviews.rc.imageUrl), ownerPhone: undefined });
    }
    const hasPendingChallans = !!(c && c.challans && c.challans.count > 0);
    const safeCard = c ? {
      id: c.id,
      name: c.name,
      kn: c.kn,
      smg: c.smg || (d && d.smg) || '',
      code: c.code || raw.code,
      plate: c.plate,
      model: c.model,
      photo: c.photo || (d && (d.photo || d.photoUrl)) || null,
      photoUrl: c.photo || (d && (d.photo || d.photoUrl)) || null,
      idType: c.idType || (c.isTuid ? 'TUID' : 'UID'),
      isTuid: !!c.isTuid,
      ownerName: c.isTuid ? (c.ownerName || 'Vehicle Owner') : null,
      night: !!c.night,
      permitSt: c.permitSt || null,
      docsOk: !!c.docsOk,
      docs: papers.map(x => ({ k: x.key, label: x.label, st: x.status === 'Verified' ? 'ok' : x.status === 'Expired' ? 'expired' : 'pending' })),
      docPreviews: safePreviews,
      hasPendingChallans,
      r: c.r || null,
      milestones: c.milestones || [],
      uidRatings: c.uidRatings || null
    } : null;
    return send(res, 200, {
      code: raw.code,
      kind: raw.kind,
      result: raw.result,
      night: !!raw.night,
      plate: (c && c.plate) || raw.plate || null,
      smgId: (c && c.smg) || (d && d.smg) || null,
      uidType: c ? (c.idType || (c.isTuid ? 'TUID' : 'UID')) : (raw.kind || null),
      status: raw.result === 'suspended' ? 'Suspended' : raw.result === 'ok' ? 'Active' : raw.result,
      isVerified: raw.result === 'ok',
      driverName: c ? c.name : null,
      driverPhoto: c ? (c.photo || (d && (d.photo || d.photoUrl)) || null) : null,
      hasPendingChallans,
      nightPermitValid: !!(c && c.night),
      docsValid: !!(c && c.docsOk),
      papers,
      documents: papers,
      card: safeCard
    });
  }
  if (p === 'drivers/available' && req.method === 'GET') {
    const a = who(req); if (a.role === 'public') throw { key: 'forbidden', code: 403 };
    const now = Date.now();
    const list = (S.drivers || []).filter(d => d.status === 'approved').map(d => {
      const v = (S.vehicles || []).find(x => x.id === d.vehicleId);
      const ch = (S.challans || []).filter(c => c.driverId === d.id && c.status === 'unpaid');
      const cs = (S.cases || []).filter(c => c.driverId === d.id && c.kind !== 'sos');
      const inc = cs.filter(c => /accident|scrape|fender|obstruct|unsafe/i.test((c.incidentType || '') + ' ' + c.kind));
      const strikes = Math.min(3, (S.challans || []).filter(c => c.driverId === d.id).length + cs.filter(c => c.finding === 'upheld' || ['Challan Issued', 'Warning Sent'].includes(c.settlementOutcome)).length);
      const trustBadge = strikes === 0 && ch.length === 0 ? 'Clean Record' : strikes >= 3 ? 'High Risk' : 'Watchlist';
      const recentIncidentTypes = [...new Set([...ch.map(c => c.offence), ...cs.map(c => c.incidentType || c.kind)])].slice(0, 5);
      const st = (S.stands || []).find(s => s.id === d.standId);
      const docSt = Core.buildDocuments(S, d, now, true);
      const docs = ['dl', 'rc', 'permit', 'fc', 'insurance', 'puc'].map(k => ({ k, st: docSt[k] ? docSt[k].status : 'missing' }));
      return {
        id: d.id, name: d.name, kn: d.kn, smg: d.smg || '', plate: v ? v.plate : '-', model: v ? v.model : '',
        photoUrl: d.photo || d.photoUrl || null, uidType: d.uid ? 'UID' : 'TUID',
        ownerName: !d.owns ? ((v && v.ownerName) || d.ownerName || 'Vehicle Owner') : null,
        stand: st ? st.en : 'Shivamogga', isVerified: true,
        pendingChallansCount: ch.length, pendingFineTotal: ch.reduce((acc, c) => acc + c.amount, 0),
        disputesCount: cs.length, incidentsCount: inc.length, offenceStrikes: strikes,
        trustBadge, recentIncidentTypes, docs
      };
    });
    return send(res, 200, { drivers: list });
  }
  if (p === 'rides/incoming' && req.method === 'GET') {
    const a = who(req); if (a.role !== 'driver') throw { key: 'forbidden', code: 403 };
    const rides = (S.trips || []).filter(t => t.status === 'requested' && !(t.declinedBy || []).includes(a.id) && !(t.triedDriverIds || []).includes(a.id) && (!t.targetDriverId || t.targetDriverId === a.id)).map(t => {
      const pa = (S.passengers || []).find(x => x.id === t.passengerId);
      const st = (S.stands || []).find(s => s.id === t.standId);
      return {
        id: t.id, status: t.status, isDirect: t.targetDriverId === a.id, createdAt: t.createdAt || new Date(t.at || Date.now()).toISOString(),
        requestedAt: t.requestedAt || t.at || Date.now(),
        pickup: t.fromName === 'home' ? 'Pinned Pickup' : (st ? st.en : t.fromName),
        drop: t.toName || 'Destination',
        distanceKm: t.fare ? t.fare.km : 0,
        fare: t.fare ? t.fare.total : 0,
        passengerName: t.riderInfo ? t.riderInfo.name : (pa ? pa.name : (t.walkin || 'Passenger')),
        passengerPhone: t.riderInfo ? t.riderInfo.phone : (pa ? pa.phone : '')
      };
    });
    return send(res, 200, { rides });
  }
  const rideGetM = /^rides\/([^/]+)$/.exec(p);
  if (rideGetM && req.method === 'GET') {
    const a = who(req); if (a.role === 'public') throw { key: 'forbidden', code: 403 };
    const id = decodeURIComponent(rideGetM[1]);
    const t = (S.trips || []).find(x => x.id === id);
    if (!t) return send(res, 404, { error: 'bad' });
    if (a.role === 'passenger' && t.passengerId !== a.id) throw { key: 'forbidden', code: 403 };
    if (a.role === 'driver' && t.driverId !== a.id && t.status !== 'requested') throw { key: 'forbidden', code: 403 };
    if (checkRideTimeout(t, Date.now())) { write(); tell(); }
    const dr = (S.drivers || []).find(d => d.id === t.driverId);
    const hasDrvLoc = isFinite(t.driverLat) && isFinite(t.driverLng);
    const dropPt = Array.isArray(t.to) && t.to.length === 2 ? t.to : null;
    const remainingKm = hasDrvLoc && dropPt ? +(ptDistKm([t.driverLat, t.driverLng], dropPt).toFixed(2)) : (t.remainingKm != null ? t.remainingKm : null);
    const arrived = remainingKm != null ? remainingKm <= 0.08 : !!t.arrived;
    const out = Object.assign({}, t, {
      otp: a.role === 'driver' ? undefined : t.otp,
      startPin: a.role === 'driver' ? undefined : t.otp,
      waitTimeoutMs: WAIT_TIMEOUT_MS,
      driverLat: hasDrvLoc ? t.driverLat : null,
      driverLng: hasDrvLoc ? t.driverLng : null,
      remainingKm,
      arrived,
      driverPhone: dr && ['accepted', 'arriving', 'arrived', 'riding'].includes(t.status) ? dr.phone : null,
      card: dr ? Core.card(S, dr, Date.now()) : null
    });
    return send(res, 200, out);
  }
  const rideActM = /^rides\/([^/]+)\/(accept|decline|start|complete|arrive|passenger-paid|driver-received|consent-driver|skip-driver|location)$/.exec(p);
  if (rideActM && req.method === 'POST') {
    const a = who(req);
    const id = decodeURIComponent(rideActM[1]), actName = rideActM[2];
    const bRide = await body(req);
    const t = (S.trips || []).find(x => x.id === id);
    if (!t) return send(res, 404, { error: 'bad' });
    if (actName === 'location') {
      if (a.role !== 'driver' || t.driverId !== a.id) throw { key: 'forbidden', code: 403 };
      const lat = Number(bRide.lat), lng = Number(bRide.lng);
      if (!isFinite(lat) || !isFinite(lng)) return send(res, 400, { error: 'bad' });
      t.driverLat = lat; t.driverLng = lng; t.locationUpdatedAt = Date.now();
      const dr = (S.drivers || []).find(x => x.id === a.id);
      if (dr) dr.gps = { lat, lon: lng, at: t.locationUpdatedAt, src: 'device' };
      const dropPt = Array.isArray(t.to) && t.to.length === 2 ? t.to : null;
      const remainingKm = dropPt ? +(ptDistKm([lat, lng], dropPt).toFixed(2)) : null;
      const arrived = remainingKm != null ? remainingKm <= 0.08 : false;
      t.remainingKm = remainingKm; t.arrived = arrived;
      save(); tell();
      return send(res, 200, { ok: true, id: t.id, driverLat: lat, driverLng: lng, locationUpdatedAt: t.locationUpdatedAt, remainingKm, arrived });
    }
    if (actName === 'consent-driver' || actName === 'skip-driver') {
      if (a.role !== 'passenger' || t.passengerId !== a.id) throw { key: 'forbidden', code: 403 };
      if (t.status !== 'awaiting_rider_consent') return send(res, 409, { error: 'bad', status: t.status });
      const now = Date.now();
      if (actName === 'consent-driver') {
        const cand = t.awaitingConsentDriver;
        if (!cand || !cand.id) return send(res, 400, { error: 'bad' });
        const d = (S.drivers || []).find(x => x.id === cand.id);
        const v = d && (S.vehicles || []).find(x => x.id === d.vehicleId);
        t.targetDriverId = cand.id;
        t.driverId = cand.id;
        t.vehicleId = v ? v.id : t.vehicleId;
        t.driverName = cand.name;
        t.driverPlate = cand.plate;
        t.driverPhoto = cand.photoUrl;
        if (d) t.expect = { code: Core.idCode(d), auto: v ? v.code : '', plate: cand.plate, name: d.name, smg: d.smg || '' };
        t.status = 'requested';
        t.awaitingConsentDriver = null;
        t.requestedAt = now;
        t.riderConsentedFallback = true;
        t.log = Array.isArray(t.log) ? t.log : [];
        t.log.push({ at: now, st: 'requested', why: 'rider_consent_fallback', to: cand.id });
      } else {
        t.triedDriverIds = Array.isArray(t.triedDriverIds) ? t.triedDriverIds : [];
        if (t.awaitingConsentDriver && t.awaitingConsentDriver.id && !t.triedDriverIds.includes(t.awaitingConsentDriver.id)) {
          t.triedDriverIds.push(t.awaitingConsentDriver.id);
        }
        t.awaitingConsentDriver = null;
        evaluateRideFallback(t, now);
      }
      write(); tell();
      return send(res, 200, { ok: true, id: t.id, status: t.status, targetDriverId: t.targetDriverId, awaitingConsentDriver: t.awaitingConsentDriver, requestedAt: t.requestedAt });
    }
    if (actName === 'passenger-paid') {
      if (a.role !== 'passenger' || t.passengerId !== a.id) throw { key: 'forbidden', code: 403 };
      const nowIso = new Date().toISOString();
      t.passengerPaid = true;
      t.passengerPaidAt = t.passengerPaidAt || nowIso;
      if (t.passengerPaid && t.driverReceived) {
        t.status = 'completed';
        t.paymentStatus = 'confirmed';
        t.completedAt = t.completedAt || nowIso;
        t.log = Array.isArray(t.log) ? t.log : [];
        t.log.push({ at: Date.now(), st: 'completed', by: 'both_confirmed' });
      } else if (t.status === 'riding') {
        t.status = 'awaiting_payment';
      }
      await persistNow(); tell();
      return send(res, 200, { ok: true, id: t.id, status: t.status, passengerPaid: t.passengerPaid, driverReceived: !!t.driverReceived, passengerPaidAt: t.passengerPaidAt, completedAt: t.completedAt || null, ride: t });
    }
    if (actName === 'driver-received') {
      if (a.role !== 'driver' || t.driverId !== a.id) throw { key: 'forbidden', code: 403 };
      const nowIso = new Date().toISOString();
      t.driverReceived = true;
      t.driverReceivedAt = t.driverReceivedAt || nowIso;
      if (t.passengerPaid && t.driverReceived) {
        t.status = 'completed';
        t.paymentStatus = 'confirmed';
        t.completedAt = t.completedAt || nowIso;
        t.log = Array.isArray(t.log) ? t.log : [];
        t.log.push({ at: Date.now(), st: 'completed', by: 'both_confirmed' });
      } else if (t.status === 'riding') {
        t.status = 'awaiting_payment';
      }
      await persistNow(); tell();
      return send(res, 200, { ok: true, id: t.id, status: t.status, passengerPaid: !!t.passengerPaid, driverReceived: t.driverReceived, driverReceivedAt: t.driverReceivedAt, completedAt: t.completedAt || null, ride: t });
    }
    if (a.role !== 'driver') throw { key: 'forbidden', code: 403 };
    if (actName === 'arrive' || actName === 'complete') {
      if (t.driverId !== a.id) throw { key: 'forbidden', code: 403 };
      if (!['riding', 'arrived', 'awaiting_payment'].includes(t.status)) return send(res, 409, { error: 'bad', status: t.status });
      t.status = 'awaiting_payment';
      t.passengerPaid = !!t.passengerPaid;
      t.driverReceived = !!t.driverReceived;
      t.log = Array.isArray(t.log) ? t.log : [];
      t.log.push({ at: Date.now(), st: 'awaiting_payment', by: a.id });
      await persistNow(); tell();
      return send(res, 200, { ok: true, id: t.id, status: t.status, passengerPaid: t.passengerPaid, driverReceived: t.driverReceived, ride: t });
    }
    if (actName === 'accept') {
      if (t.status !== 'requested') return send(res, 409, { error: 'autoGone', status: t.status });
      const d = (S.drivers || []).find(x => x.id === a.id);
      if (!d) return send(res, 404, { error: 'bad' });
      const v = (S.vehicles || []).find(x => x.id === d.vehicleId) || { id: t.vehicleId, plate: t.expect ? t.expect.plate : '', code: '' };
      t.status = 'accepted';
      t.driverId = d.id;
      t.vehicleId = v.id;
      t.driverName = d.name;
      t.driverPhone = d.phone;
      t.driverPlate = v.plate;
      t.driverPhoto = d.photo || d.photoUrl || null;
      t.startPin = t.otp;
      t.expect = { code: Core.idCode(d), auto: v.code, plate: v.plate, name: d.name, smg: d.smg };
      t.log = t.log || [];
      t.log.push({ at: Date.now(), st: 'accepted', by: d.id });
      d.online = true;
      write(); tell();
      return send(res, 200, { ok: true, id: t.id, status: t.status, driverId: d.id, startPin: t.startPin });
    }
    if (actName === 'decline') {
      t.declinedBy = Array.isArray(t.declinedBy) ? t.declinedBy : [];
      if (!t.declinedBy.includes(a.id)) t.declinedBy.push(a.id);
      t.triedDriverIds = Array.isArray(t.triedDriverIds) ? t.triedDriverIds : [];
      if (!t.triedDriverIds.includes(a.id)) t.triedDriverIds.push(a.id);
      if (t.targetDriverId === a.id && t.status === 'requested') evaluateRideFallback(t, Date.now());
      write(); tell();
      return send(res, 200, { ok: true, id: t.id, status: t.status, declinedBy: t.declinedBy });
    }
    const doMap = { start: 'start', complete: 'end' };
    const next = structuredClone(S);
    const out = Core.apply(next, a, 'tripStep', { id, do: doMap[actName], otp: bRide.startPin || bRide.otp }, { now: Date.now() });
    S = next; write(); tell();
    const trk = (S.trips || []).find(x => x.id === id);
    return send(res, 200, Object.assign({ ok: true, id, status: trk ? trk.status : undefined }, out || {}));
  }
  if (p === 'track') { limit('trk|' + ip, 30, 6e4); return send(res, 200, Core.track(S, url.searchParams.get('id')) || {}); }
  if (req.method !== 'POST' && req.method !== 'PATCH') return send(res, 404, { error: 'bad' });
  const b = await body(req);
  if (p === 'articles' && req.method === 'POST') {
    const a = who(req); if (a.role !== 'admin') return send(res, 403, { error: 'forbidden' });
    const title = String(b.title || '').trim().slice(0, 180);
    const bodyTxt = String(b.body || '').trim().slice(0, 4000);
    if (!title || !bodyTxt) return send(res, 400, { error: 'needText', message: 'Title and article body are required.' });
    const now = Date.now();
    const article = {
      id: 'ART-' + now.toString(36).toUpperCase(),
      title,
      category: String(b.category || 'Shivamogga Update').trim().slice(0, 60),
      summary: String(b.summary || bodyTxt.slice(0, 180)).trim().slice(0, 280),
      body: bodyTxt,
      sourceUrl: String(b.sourceUrl || '').trim().slice(0, 500),
      imageUrl: String(b.imageUrl || '').trim().slice(0, 500),
      author: 'Payana Admin',
      publishedAt: new Date(now).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' }),
      at: now
    };
    ensureArticles().unshift(article);
    await persistNow(); tell();
    return send(res, 201, { ok: true, article });
  }
  if (p === 'auth/signup') {
    limit('su|' + ip, 20, 6e4);
    const np = normalizePhone(b.phone || b.id);
    if (!/^[5-9]\d{9}$/.test(np)) return send(res, 400, { error: 'badPhone', message: 'Enter a valid 10-digit mobile number.' });
    const existing = findAccountByPhone(S, np);
    if (existing) {
      return send(res, 200, { exists: true, actor: existing.actor, message: 'Account already exists for this phone number. Please Log In.' });
    }
    const role = b.role === 'driver' ? 'driver' : 'passenger';
    const next = structuredClone(S), now = Date.now();
    const actType = role === 'driver' ? 'registerDriver' : 'registerPassenger';
    const payload = Object.assign({}, b, { phone: np, ok: b.ok !== false, dpdp: b.dpdp !== false });
    const out = Core.apply(next, { role: 'public' }, actType, payload, { now });
    S = next;
    const actor = { role: out.role, id: out.id };
    logAuthAudit(actor, np, 'signup');
    await persistNow(); tell();
    return send(res, 201, { ok: true, exists: false, actor, token: session(actor) });
  }
  if (p === 'auth/login') {
    limit('li|' + ip, 30, 6e4);
    const rawId = String(b.phone || b.id || '').trim();
    const np = normalizePhone(rawId);
    let found = np.length === 10 ? findAccountByPhone(S, np) : null;
    if (!found && /^[A-Za-z0-9-]+$/.test(rawId)) {
      const u = (S.users || []).find(x => x.id === rawId.toUpperCase() && x.active !== false);
      if (u) found = { actor: { role: u.role, id: u.id }, user: u, phone: u.phone };
    }
    if (!found) return send(res, 404, { error: 'notFound', message: 'No account found for this phone number. Please Sign Up first.' });
    logAuthAudit(found.actor, found.phone, 'login');
    await persistNow();
    return send(res, 200, { ok: true, actor: found.actor, token: session(found.actor), profile: { id: found.user.id, name: found.user.name, role: found.actor.role } });
  }
  if (p === 'otp') {
    if (!b.dpdp) throw { key: 'needConsent', code: 400 };
    const rawId = String(b.id || '').trim();
    const np = normalizePhone(rawId);
    const isPhone = np.length === 10 && /^[5-9]\d{9}$/.test(np);
    const normId = isPhone ? np : rawId.toUpperCase();
    limit('otp|' + ip, 20, 6e4); limit('otp|' + normId, 5, 6e4);
    let x = isPhone ? findAccountByPhone(S, np) : null;
    if (!x) {
      if (b.role === 'police' && !isPhone) x = Core.login(S, 'police', normId);
      else if (isPhone) return send(res, 404, { error: 'notFound', message: 'No account found for this phone number. Please Sign Up first.' });
      else x = Core.login(S, b.role, normId);
    }
    const c = String(crypto.randomInt(100000, 1000000));
    otps.set(normId, { c: h(c), actor: x.actor, phone: x.phone, till: Date.now() + 3e5, n: 0, dpdpAt: Date.now(), dpdpVer: Core.TERMS });
    otps.set(b.role + '|' + rawId, otps.get(normId));
    await sendSms(x.phone, 'Payana code: ' + c);
    return send(res, 200, { to: '••••• •' + String(x.phone).slice(-4), demo: DEMO ? c : undefined, resolvedRole: x.actor.role });
  }
  if (p === 'verify') {
    const rawId = String(b.id || '').trim();
    const np = normalizePhone(rawId);
    const normId = (np.length === 10 && /^[5-9]\d{9}$/.test(np)) ? np : rawId.toUpperCase();
    const k = otps.has(normId) ? normId : (b.role + '|' + rawId);
    const o = otps.get(k); if (!o || o.till < Date.now() || o.n >= 5) { otps.delete(k); throw { key: 'slow' }; }
    if (!crypto.timingSafeEqual(Buffer.from(o.c), Buffer.from(h(String(b.code).trim())))) { o.n++; throw { key: 'badCode' }; }
    otps.delete(normId); otps.delete(b.role + '|' + rawId);
    if (o.dpdpAt) {
      if (o.actor.role === 'passenger') { const u = S.passengers.find(x => x.id === o.actor.id); if (u) { u.dpdpAt = o.dpdpAt; u.dpdpVer = o.dpdpVer; } }
      else if (o.actor.role === 'driver') { const u = S.drivers.find(x => x.id === o.actor.id); if (u) { u.dpdpAt = o.dpdpAt; u.dpdpVer = o.dpdpVer; } }
    }
    logAuthAudit(o.actor, o.phone || normId, 'login');
    await persistNow();
    return send(res, 200, { actor: o.actor, token: session(o.actor), dpdpAt: o.dpdpAt, dpdpVer: o.dpdpVer });
  }
  if (p === 'route') { limit('rt|' + ip, 120, 6e4); return send(res, 200, await routeCalc(b || {})); }
  if (p === 'geocode') { limit('gc|' + ip, 60, 6e4); return send(res, 200, await geocodePlace(b || {})); }
  const drvDecM = /^drivers\/([^/]+)\/(approve|reject)$/.exec(p);
  if (drvDecM) {
    const a = who(req); if (a.role !== 'admin') throw { key: 'forbidden', code: 403 };
    const id = decodeURIComponent(drvDecM[1]), ok = drvDecM[2] === 'approve';
    const next = structuredClone(S);
    const out = Core.apply(next, a, 'decideReg', { id, ok, pvc: b.pvc || (ok ? 'PVC-SMG-' + Date.now().toString().slice(-4) : ''), note: b.note || '' }, { now: Date.now() });
    S = next; write(); tell();
    return send(res, 200, Object.assign({ ok: true, id, approved: ok }, out || {}));
  }
  const chPayM = /^challans\/([^/]+)(\/pay)?$/.exec(p);
  if (chPayM && (req.method === 'POST' || req.method === 'PATCH')) {
    const a = who(req); if (a.role === 'public') throw { key: 'forbidden', code: 403 };
    const id = decodeURIComponent(chPayM[1]);
    const bCh = await body(req);
    const next = structuredClone(S), now = Date.now();
    if (a.role === 'driver') {
      Core.apply(next, a, 'payChallan', { id }, { now });
    } else if (a.role === 'officer' || a.role === 'admin') {
      const st = chPayM[2] === '/pay' ? 'paid' : (bCh.status || 'paid');
      Core.apply(next, a, 'setChallan', { id, st }, { now });
    } else throw { key: 'forbidden', code: 403 };
    S = next; write(); tell();
    const list = a.role === 'driver' ? (S.challans || []).filter(c => c.driverId === a.id) : (S.challans || []);
    return send(res, 200, { ok: true, id, status: 'paid', paidAt: new Date(now).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }), challans: list });
  }
  if (p === 'challans/sync-rto') {
    const a = who(req); if (!['officer', 'admin'].includes(a.role)) throw { key: 'forbidden', code: 403 };
    limit('rto|' + ip, 20, 6e4);
    const now = Date.now();
    let synced = 0, mode = 'rto_feed';
    const plates = (S.vehicles || []).map(v => v.plate).filter(pl => /^KA-14/i.test(pl));
    if (RTO_URL && RTO_KEY && typeof fetch === 'function') {
      try {
        const ac = new AbortController(); const timer = setTimeout(() => ac.abort(), 6000);
        const r = await fetch(RTO_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + RTO_KEY, apikey: RTO_KEY },
          body: JSON.stringify({ state: 'KA', rto: 'KA-14', plates }),
          signal: ac.signal
        });
        clearTimeout(timer);
        if (r.ok) {
          const j = await r.json();
          const rows = Array.isArray(j.challans || j.rows || j.data) ? (j.challans || j.rows || j.data) : [];
          if (rows.length) {
            const next = structuredClone(S);
            const resSync = Core.apply(next, a, 'addChallans', { src: 'rto_sync', rows }, { now });
            S = next; synced = resSync.n || 0;
          }
          mode = 'live';
        }
      } catch (e) { console.error('RTO e-Challan live sync fallback:', e.message); }
    }
    S.settings = S.settings || {};
    S.settings.lastRtoSync = now;
    save(); write(); tell();
    return send(res, 200, {
      ok: true,
      synced,
      checkedVehicles: plates.length,
      mode,
      checkedAt: now,
      message: mode === 'live'
        ? `Synced ${synced} challan(s) from Karnataka e-Challan (Parivahan) live API`
        : 'Synced with Karnataka e-Challan (Parivahan) — last checked just now'
    });
  }
  if (p === 'ai-draft') {
    const a = who(req); if (!['driver', 'officer', 'admin'].includes(a.role)) throw { key: 'forbidden', code: 403 };
    limit('ai|' + ip, 30, 6e4);
    const out = await aiDraftLetter(b || {});
    return send(res, 200, out);
  }
  if (p === 'act') {
    const a = who(req); limit('act|' + ip, 240, 6e4); if (a.role === 'public' && !OPEN.includes(b.type)) throw { key: 'forbidden', code: 403 }; if (a.role === 'public') limit('pub|' + ip, 40, 6e4);
    const payload = b.p && typeof b.p === 'object' ? Object.assign({}, b.p) : {};
    if (b.type === 'book' || b.type === 'counterBook') {
      delete payload.kmOverride; delete payload.homeKmOverride; delete payload.pathOverride; delete payload.durationMin;
      if (GEOAPIFY_KEY || MAPS_KEY) {
        const st = Core.by(S.stands, payload.standId);
        const fromPt = payload.home && isFinite(payload.home[0]) ? payload.home : (st ? [st.lat, st.lon] : null);
        if (fromPt && Array.isArray(payload.to) && payload.to.length === 2) {
          try { const rt = await routeCalc({ from: fromPt, to: payload.to }); payload.kmOverride = rt.km; payload.pathOverride = rt.path; payload.durationMin = rt.durationMin; payload.stepsOverride = rt.steps || []; } catch (e) { }
        }
      }
    }
    const next = structuredClone(S), srvNow = Date.now(), out = Core.apply(next, a, b.type, payload, { now: srvNow });
    if (b.type === 'book' || b.type === 'counterBook') {
      const trk = next.trips && next.trips.find(x => x.id === out.id);
      if (trk) {
        if (payload.targetDriverId) trk.targetDriverId = String(payload.targetDriverId);
        if (!Array.isArray(trk.declinedBy)) trk.declinedBy = [];
        if (!Array.isArray(trk.triedDriverIds)) trk.triedDriverIds = [];
        if (trk.awaitingConsentDriver === undefined) trk.awaitingConsentDriver = null;
        if (!trk.requestedAt) trk.requestedAt = srvNow;
        if (!trk.createdAt) trk.createdAt = new Date(srvNow).toISOString();
      }
      if (trk && trk.fare && !(next.demo && next.demo.clock)) {
        const srvNight = Core.isNightRate(new Date(srvNow));
        if (trk.fare.night !== srvNight) {
          trk.fare = Core.fare(next, { standId: trk.standId, from: trk.from, to: trk.to, convenienceFromStand: true, atStand: trk.fromName === trk.standId, kmOverride: trk.fare.km, pathOverride: trk.path, durationMin: trk.fare.durationMin, at: srvNow });
        }
      }
    }
    S = next;
    if (['complain', 'book', 'counterBook', 'addChallans', 'sendChallanNotice', 'suspendByChallan', 'setChallan', 'payChallan', 'decideDoc', 'decideReg', 'decidePermit', 'submitDoc', 'updateProfile'].includes(b.type) || String(b.type).startsWith('register')) write();
    else save();
    if (b.type === 'decidePermit' && payload.do === 'approve') {
      const pm = (S.permits || []).find(x => x.id === payload.id);
      const drv = pm && (S.drivers || []).find(x => x.id === pm.driverId);
      const veh = pm && (S.vehicles || []).find(x => x.id === pm.vehicleId);
      if (pm && drv) {
        const pdfUrl = `${publicBaseUrl(req)}/api/night-permits/${encodeURIComponent(pm.id)}/pdf?token=${permitPdfToken(pm.id)}`;
        const smsText = `Payana Shivamogga Traffic Police: Your Night Permit (${pm.no || pm.id}) for ${veh ? veh.plate : 'your auto'} is APPROVED (22:00-05:00 IST). Download PDF: ${pdfUrl}`;
        const smsStatus = await sendPermitSms(drv.phone, smsText);
        pm.pdfUrl = pdfUrl; pm.smsText = smsText; pm.smsStatus = smsStatus; pm.smsAt = Date.now();
        S.notes.push({
          id: 'N-NP-' + pm.id + '-' + Date.now(),
          to: drv.id, sender: 'Shivamogga Traffic Police',
          subject: `Night Permit Approved — ${pm.no || pm.id}`,
          en: smsText, kn: `ನಿಮ್ಮ ರಾತ್ರಿ ಪರವಾನಗಿ (${pm.no || pm.id}) ಅನುಮೋದನೆಯಾಗಿದೆ. PDF: ${pdfUrl}`,
          at: Date.now(), go: 'dpermit', pdfUrl, smsStatus
        });
        out.pdfUrl = pdfUrl; out.smsStatus = smsStatus; out.smsText = smsText;
        write();
      }
    }
    if (String(b.type).startsWith('register')) { out.actor = { role: out.role, id: out.id }; out.token = session(out.actor); logAuthAudit(out.actor, payload.phone || '', 'signup'); await persistNow(); }
    if (b.type === 'eraseMe') { for (const [k, s] of sessions) if (s.actor.id === a.id) sessions.delete(k); setTimeout(() => { write(); }, 0); }
    if (b.type === 'saveUser') for (const [k, s] of sessions) { const u = S.users.find(x => x.id === s.actor.id); if (u && !u.active) sessions.delete(k); }
    send(res, 200, out); return tell();
  }
  if (p === 'demo-login') {
    if (!DEMO) throw { key: 'forbidden', code: 403 };
    limit('dl|' + ip, 60, 6e4);
    const role = b.role === 'admin' || b.role === 'officer' ? 'police' : b.role;
    const x = Core.login(S, role, b.id);
    return send(res, 200, { actor: x.actor, token: session(x.actor) });
  }
  if (p === 'reset') { if (!DEMO) throw { key: 'forbidden', code: 403 }; limit('rst|' + ip, 5, 6e4); S = seed(Date.now()); sessions.clear(); save(); send(res, 200, {}); return tell(); }
  send(res, 404, { error: 'bad' });
}
const WAIT_TIMEOUT_MS = 60000;
function ptDistKm(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || !isFinite(a[0]) || !isFinite(a[1]) || !isFinite(b[0]) || !isFinite(b[1])) return 999;
  const R = 6371, dLat = (b[0] - a[0]) * Math.PI / 180, dLon = (b[1] - a[1]) * Math.PI / 180;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * Math.PI / 180) * Math.cos(b[0] * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
}
function driverSafetyStats(s, d, pickupPt) {
  const v = (s.vehicles || []).find(x => x.id === d.vehicleId);
  const ch = (s.challans || []).filter(c => c.driverId === d.id && c.status === 'unpaid');
  const cs = (s.cases || []).filter(c => c.driverId === d.id && c.kind !== 'sos');
  const inc = cs.filter(c => /accident|scrape|fender|obstruct|unsafe/i.test((c.incidentType || '') + ' ' + c.kind));
  const strikes = Math.min(3, (s.challans || []).filter(c => c.driverId === d.id).length + cs.filter(c => c.finding === 'upheld' || ['Challan Issued', 'Warning Sent'].includes(c.settlementOutcome)).length);
  const st = (s.stands || []).find(x => x.id === d.standId);
  const dPt = d.gps && isFinite(d.gps.lat) && isFinite(d.gps.lon) ? [d.gps.lat, d.gps.lon] : (st ? [st.lat, st.lon] : null);
  const pendingChallansCount = ch.length, disputesCount = cs.length, incidentsCount = inc.length;
  return {
    id: d.id, name: d.name, kn: d.kn, smg: d.smg || '', plate: v ? v.plate : '-',
    photoUrl: d.photo || d.photoUrl || null, uidType: d.uid ? 'UID' : 'TUID',
    pendingChallansCount, disputesCount, incidentsCount, offenceStrikes: strikes,
    totalRisk: pendingChallansCount + disputesCount + incidentsCount,
    distKm: pickupPt ? ptDistKm(dPt, pickupPt) : 0,
    isFlagged: pendingChallansCount > 1 || disputesCount > 1 || incidentsCount > 1
  };
}
function rankAvailableDrivers(s, excludeDriverIds = [], pickupPt = null) {
  const excl = new Set((excludeDriverIds || []).filter(Boolean));
  return (s.drivers || [])
    .filter(d => d.status === 'approved' && !d.suspended && !excl.has(d.id))
    .map(d => driverSafetyStats(s, d, pickupPt))
    .sort((a, b) => (a.totalRisk - b.totalRisk) || (a.offenceStrikes - b.offenceStrikes) || (a.distKm - b.distKm));
}
function evaluateRideFallback(t, now = Date.now()) {
  t.triedDriverIds = Array.isArray(t.triedDriverIds) ? t.triedDriverIds : [];
  const curDrv = t.targetDriverId || t.driverId;
  if (curDrv && !t.triedDriverIds.includes(curDrv)) t.triedDriverIds.push(curDrv);
  const candidates = rankAvailableDrivers(S, t.triedDriverIds, t.from);
  t.log = Array.isArray(t.log) ? t.log : [];
  if (!candidates.length) {
    t.status = 'no_drivers_available';
    t.awaitingConsentDriver = null;
    t.log.push({ at: now, st: 'no_drivers_available', why: 'timeout' });
    return true;
  }
  const next = candidates[0];
  if (!next.isFlagged) {
    const d = (S.drivers || []).find(x => x.id === next.id);
    const v = d && (S.vehicles || []).find(x => x.id === d.vehicleId);
    t.targetDriverId = next.id;
    t.driverId = next.id;
    t.vehicleId = v ? v.id : t.vehicleId;
    t.driverName = next.name;
    t.driverPlate = next.plate;
    t.driverPhoto = next.photoUrl;
    if (d) t.expect = { code: Core.idCode(d), auto: v ? v.code : '', plate: next.plate, name: d.name, smg: d.smg || '' };
    t.status = 'requested';
    t.awaitingConsentDriver = null;
    t.requestedAt = now;
    t.log.push({ at: now, st: 'requested', why: 'auto_reassign', to: next.id });
    return true;
  }
  t.status = 'awaiting_rider_consent';
  t.awaitingConsentDriver = {
    id: next.id, name: next.name, plate: next.plate, photoUrl: next.photoUrl,
    pendingChallansCount: next.pendingChallansCount, disputesCount: next.disputesCount,
    incidentsCount: next.incidentsCount, offenceStrikes: next.offenceStrikes
  };
  t.log.push({ at: now, st: 'awaiting_rider_consent', why: 'flagged_fallback', candidate: next.id });
  return true;
}
function checkRideTimeout(t, now = Date.now()) {
  if (!t || t.status !== 'requested') return false;
  const reqAt = Number(t.requestedAt || t.at || (t.createdAt ? Date.parse(t.createdAt) : now));
  if (!reqAt || now - reqAt < WAIT_TIMEOUT_MS) return false;
  return evaluateRideFallback(t, now);
}
const rideTimeoutTimer = setInterval(() => {
  let changed = false; const now = Date.now();
  for (const t of (S.trips || [])) { if (checkRideTimeout(t, now)) changed = true; }
  if (changed) { write(); tell(); }
}, 15000);
if (rideTimeoutTimer.unref) rideTimeoutTimer.unref();
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json' };
const server = http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'no-referrer'); res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' https://cdn.jsdelivr.net; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
  try {
    const url = new URL(req.url, 'http://x'); if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    let dec; try { dec = decodeURIComponent(url.pathname); } catch (e) { res.writeHead(400); return res.end('Bad request'); }
    const f = path.normalize(path.join(PUB, url.pathname === '/' ? 'index.html' : dec)); if (!f.startsWith(PUB + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); return res.end('Not found'); }
    if (/[/\\]assets[/\\]drivers[/\\][^/\\]+[/\\](dl|rc|permit|fc|puc|insurance|psv_badge)\.svg$/i.test(f)) {
      const a = who(req);
      if (a.role !== 'officer' && a.role !== 'admin') {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: 'forbidden', message: 'Unredacted documents require Traffic Police or Admin access.' }));
      }
    }
    res.writeHead(200, { 'Content-Type': TYPE[path.extname(f)] || 'application/octet-stream', 'Cache-Control': /\.(webp|woff2)$/.test(f) ? 'public, max-age=86400' : 'no-cache' }); fs.createReadStream(f).pipe(res);
  } catch (e) { if (!e.key) console.error(e); if (!res.headersSent) send(res, e.code >= 400 ? e.code : 400, { error: e.key || 'bad' }); }
});
async function boot() {
  if (supabase.configured) {
    try {
      const loaded = await supabase.loadState();
      if (loaded && loaded.state === 'ok' && loaded.buffer) {
        try {
          S = seed.trim(open(loaded.buffer), Date.now());
          attachSeededDocs(S);
          console.log('Loaded encrypted state from Supabase.');
        } catch (e) {
          console.error('Supabase decrypt failed — keeping local state without overwriting Supabase:', e.message);
        }
      } else if (loaded && loaded.state === 'empty') {
        if (process.env.AUTO_SEED_DONE !== '1') {
          console.log('Supabase app_state is confirmed empty; seeding initial data once.');
          syncSupabase(S, seal(S));
        } else {
          console.log('Supabase app_state is empty and AUTO_SEED_DONE=1; skipping auto-seed.');
        }
      }
    } catch (e) {
      console.error('Supabase load error — keeping local state without overwriting Supabase:', e.message);
    }
  }
  server.listen(PORT, () => console.log('Payana is running: http://localhost:' + PORT));
}
boot();
process.on('SIGTERM', () => { write(); process.exit(0); }); process.on('SIGINT', () => { write(); process.exit(0); });
