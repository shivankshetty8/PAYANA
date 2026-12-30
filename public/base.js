/* Shared pieces: language, icons, storage (this browser, shared cloud page or your own server), voice, QR, PDF, map. */
'use strict';
const PUBLIC_URL = 'https://claude.ai/artifact/TFd2ouPNyGfSapQRmN1tCc'; /* set to the live address so that printed QR codes open the right page */
const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mem = {}, keep = { get(k, d) { try { const v = localStorage.getItem('sari.' + k); return v == null ? (k in mem ? mem[k] : d) : JSON.parse(v); } catch (e) { return k in mem ? mem[k] : d; } }, set(k, v) { mem[k] = v; try { localStorage.setItem('sari.' + k, JSON.stringify(v)); } catch (e) { } } };
const tabKeep = {
  get(k) {
    try { const l = localStorage.getItem('sari.' + k); if (l != null) return JSON.parse(l); } catch (e) { }
    try { const s = sessionStorage.getItem('sari.' + k); if (s != null) return JSON.parse(s); } catch (e) { }
    return mem['t.' + k] || null;
  },
  set(k, v, persist) {
    mem['t.' + k] = v;
    try {
      if (v == null) { localStorage.removeItem('sari.' + k); sessionStorage.removeItem('sari.' + k); }
      else if (persist === false) { localStorage.removeItem('sari.' + k); sessionStorage.setItem('sari.' + k, JSON.stringify(v)); }
      else { sessionStorage.removeItem('sari.' + k); localStorage.setItem('sari.' + k, JSON.stringify(v)); }
    } catch (e) { }
  }
};

/* ---------- language: English and Kannada are written side by side in the code; Hindi and Urdu come from lang.js, looked up by the English line ---------- */
const LANGS = [['en', 'English', 'en-IN'], ['kn', 'ಕನ್ನಡ', 'kn-IN'], ['hi', 'हिन्दी', 'hi-IN'], ['ur', 'اردو', 'ur-IN']], TRX = typeof TR === 'undefined' ? {} : TR;
let LANG = keep.get('lang', 'en'); if (!LANGS.some(x => x[0] === LANG)) LANG = 'en';
/* lines with a number or name inside are kept as "First {1} km" and matched piece by piece */
const PATS = Object.keys(TRX).filter(k => /\{\d\}/.test(k)).sort((a, b) => b.replace(/\{\d\}/g, '').length - a.replace(/\{\d\}/g, '').length).map(k => [new RegExp('^' + k.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{\d\}/g, '([\\s\\S]*?)') + '$'), TRX[k], (k.match(/\{\d\}/g) || []).map(x => +x[1])]);
const seenT = { hi: new Map(), ur: new Map() }, missT = new Set();
function other(en, quiet) {
  const s = String(en == null ? '' : en), i = LANG === 'ur' ? 1 : 0, x = TRX[s]; if (x) return x[i]; if (!/[A-Za-z]/.test(s)) return s;
  const m = seenT[LANG]; if (m.has(s)) return m.get(s); let out = null;
  for (const [re, v, n] of PATS) { const g = re.exec(s); if (g) { out = v[i].replace(/\{(\d)\}/g, (_, d) => other(g[n.indexOf(+d) + 1], 1)); break; } }
  if (out == null) { out = s; if (!quiet) missT.add(s); } if (m.size > 3000) m.clear(); m.set(s, out); return out;
}
const L = (en, kn) => LANG === 'en' ? en : LANG === 'kn' ? kn : other(en), nm = o => o ? (LANG === 'kn' && o.kn ? o.kn : LANG === 'hi' || LANG === 'ur' ? other(o.en || o.name, 1) : o.en || o.name) : '';
const inKn = f => { const was = LANG; LANG = 'kn'; try { return f(); } finally { LANG = was; } };

/* ---------- how the page looks: text size, layout, light or dark, reading direction ---------- */
function look() {
  const th = keep.get('theme', 'light'), dark = th === 'dark' || (th === 'auto' && matchMedia('(prefers-color-scheme:dark)').matches), h = document.documentElement;
  h.className = [keep.get('size', ''), keep.get('layout', '') === 'phone' ? 'ph' : 'wd', dark ? 'dark' : ''].join(' ').trim(); h.lang = LANG; h.dir = LANG === 'ur' ? 'rtl' : 'ltr'; const m = $('meta[name=theme-color]'); if (m) m.content = dark ? '#0A1424' : '#0B2E63';
}
try { matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => look()); } catch (e) { }
look();
const D = {
  docs: { dl: ['Driving licence', 'ಚಾಲನಾ ಪರವಾನಗಿ'], badge: ['Driver badge', 'ಚಾಲಕರ ಬ್ಯಾಡ್ಜ್'], pvc: ['Police verification', 'ಪೊಲೀಸ್ ಪರಿಶೀಲನೆ'], rc: ['Registration (RC)', 'ನೋಂದಣಿ ಪತ್ರ (ಆರ್‌ಸಿ)'], fc: ['Fitness (FC)', 'ಫಿಟ್‌ನೆಸ್ (ಎಫ್‌ಸಿ)'], ins: ['Insurance', 'ವಿಮೆ'], permit: ['Auto permit', 'ಆಟೋ ಪರ್ಮಿಟ್'], puc: ['Pollution (PUC)', 'ಮಾಲಿನ್ಯ ಪ್ರಮಾಣಪತ್ರ'] },
  st: { valid: ['Valid', 'ಚಾಲ್ತಿಯಲ್ಲಿದೆ', 'o'], soon: ['Renew soon', 'ಶೀಘ್ರ ನವೀಕರಿಸಿ', 'w'], expired: ['Expired', 'ಅವಧಿ ಮುಗಿದಿದೆ', 'x'], pending: ['Being checked', 'ಪರಿಶೀಲನೆಯಲ್ಲಿದೆ', 'w'], rejected: ['Rejected', 'ತಿರಸ್ಕೃತ', 'x'], missing: ['Missing', 'ಇಲ್ಲ', 'x'], active: ['Active', 'ಸಕ್ರಿಯ', 'o'], approved: ['Approved', 'ಅನುಮೋದಿತ', 'o'], upcoming: ['Starts later', 'ನಂತರ ಆರಂಭ', 'i'], suspended: ['Suspended', 'ಅಮಾನತು', 'x'], cancelled: ['Cancelled', 'ರದ್ದು', 'x'], unpaid: ['Unpaid', 'ಬಾಕಿ', 'x'], paid: ['Paid', 'ಪಾವತಿಯಾಗಿದೆ', 'o'], contested: ['Contested', 'ಪ್ರಶ್ನಿಸಲಾಗಿದೆ', 'w'], dropped: ['Dropped', 'ಕೈಬಿಡಲಾಗಿದೆ', 'i'],
    new: ['New', 'ಹೊಸದು', 'x'], ack: ['Received', 'ಸ್ವೀಕರಿಸಲಾಗಿದೆ', 'w'], investigating: ['Under inquiry', 'ತನಿಖೆಯಲ್ಲಿದೆ', 'w'], closed: ['Closed', 'ಮುಕ್ತಾಯ', 'o'], inspected: ['Auto inspected', 'ಆಟೋ ತಪಾಸಣೆ', 'i'], found: ['Item found', 'ವಸ್ತು ಸಿಕ್ಕಿದೆ', 'o'], notfound: ['Item not found', 'ವಸ್ತು ಸಿಕ್ಕಿಲ್ಲ', 'x'], returned: ['Item returned', 'ವಸ್ತು ಹಿಂತಿರುಗಿಸಲಾಗಿದೆ', 'o'], asked: ['Driver asked', 'ಚಾಲಕರನ್ನು ಕೇಳಲಾಗಿದೆ', 'w'],
    requested: ['Asking the driver', 'ಚಾಲಕರನ್ನು ಕೇಳಲಾಗುತ್ತಿದೆ', 'w'], accepted: ['Driver accepted', 'ಚಾಲಕರು ಒಪ್ಪಿದ್ದಾರೆ', 'i'], arriving: ['Auto is coming', 'ಆಟೋ ಬರುತ್ತಿದೆ', 'i'], arrived: ['Auto has arrived', 'ಆಟೋ ಬಂದಿದೆ', 'o'], riding: ['On the way', 'ಪ್ರಯಾಣದಲ್ಲಿ', 'i'], completed: ['Ride finished', 'ಪ್ರಯಾಣ ಮುಗಿದಿದೆ', 'o'],
    pending_owner: ['Waiting for owner', 'ಮಾಲೀಕರ ಅನುಮತಿ ಬಾಕಿ', 'w'], owner_approved: ['Owner approved', 'ಮಾಲೀಕರು ಒಪ್ಪಿದ್ದಾರೆ', 'i'], owner_rejected: ['Owner rejected', 'ಮಾಲೀಕರು ತಿರಸ್ಕರಿಸಿದ್ದಾರೆ', 'x'], police_notified: ['Police notified', 'ಪೊಲೀಸರಿಗೆ ತಿಳಿಸಲಾಗಿದೆ', 'o'] },
  kind: { overcharge: ['Overcharged', 'ಹೆಚ್ಚು ಹಣ ವಸೂಲಿ'], mismatch: ['ID or auto did not match', 'ಐಡಿ ಅಥವಾ ಆಟೋ ಹೊಂದಿಕೆಯಾಗಿಲ್ಲ'], refusal: ['Refused the ride', 'ಬರಲು ನಿರಾಕರಣೆ'], misconduct: ['Bad behaviour', 'ಅನುಚಿತ ವರ್ತನೆ'], unsafe: ['Unsafe driving', 'ಅಪಾಯಕಾರಿ ಚಾಲನೆ'], nometer: ['Meter not used', 'ಮೀಟರ್ ಬಳಸಿಲ್ಲ'], unregistered: ['Unregistered auto', 'ನೋಂದಣಿ ಇಲ್ಲದ ಆಟೋ'], lost: ['Item left in the auto', 'ಆಟೋದಲ್ಲಿ ಬಿಟ್ಟ ವಸ್ತು'], sos: ['SOS', 'ತುರ್ತು ನೆರವು'], other: ['Other', 'ಇತರೆ'] },
  off: { overcharge: ['Charged above approved fare / Overcharging', 'ನಿಗದಿತ ದರಕ್ಕಿಂತ ಹೆಚ್ಚು ವಸೂಲಿ'], nometer: ['Meter not used / Refusal to ply', 'ಮೀಟರ್ ಬಳಸಿಲ್ಲ / ಸವಾರಿ ನಿರಾಕರಣೆ'], parking: ['Wrong parking / No-parking zone', 'ತಪ್ಪು ನಿಲುಗಡೆ / ನೋ-ಪಾರ್ಕಿಂಗ್ ವಲಯ'], signal: ['Signal jumping / One-way offence', 'ಸಿಗ್ನಲ್ ಜಂಪ್ / ಏಕಮುಖ ಉಲ್ಲಂಘನೆ'], mobile: ['Using mobile phone while driving', 'ಚಾಲನೆ ವೇಳೆ ಮೊಬೈಲ್ ಬಳಕೆ'], overspeed: ['Overspeeding / Dangerous driving', 'ಅತಿವೇಗ / ಅಪಾಯಕಾರಿ ಚಾಲನೆ'], noinsurance: ['Driving without valid Insurance', 'ಮಾನ್ಯ ವಿಮೆ ಇಲ್ಲದೆ ಚಾಲನೆ'], nodl: ['Driving without valid Driving Licence', 'ಮಾನ್ಯ ಚಾಲನಾ ಪರವಾನಗಿ ಇಲ್ಲದೆ ಚಾಲನೆ'], docs: ['Lapsed documents (FC / PUC / Permit)', 'ಅವಧಿ ಮುಗಿದ ದಾಖಲೆಗಳು (FC / PUC / ಪರ್ಮಿಟ್)'], misbehaving: ['Misbehaving with Traffic Police', 'ಸಂಚಾರ ಪೊಲೀಸರೊಂದಿಗೆ ಅನುಚಿತ ವರ್ತನೆ'], nopermit: ['No auto permit', 'ಆಟೋ ಪರ್ಮಿಟ್ ಇಲ್ಲ'], nonight: ['No night permission', 'ರಾತ್ರಿ ಅನುಮತಿ ಇಲ್ಲ'], unsafe: ['Unsafe driving', 'ಅಪಾಯಕಾರಿ ಚಾಲನೆ'], refusal: ['Refused a ride', 'ಸವಾರಿ ನಿರಾಕರಣೆ'], wrongid: ['Wrong or old ID shown', 'ತಪ್ಪು ಅಥವಾ ಹಳೆಯ ಐಡಿ'] },
  chk: { reg: ['Registered and approved', 'ನೋಂದಣಿ ಅನುಮೋದಿತ'], docs: ['All documents valid', 'ಎಲ್ಲ ದಾಖಲೆಗಳು ಚಾಲ್ತಿಯಲ್ಲಿವೆ'], challan: ['Challans within the limit', 'ಚಲನ್ ಮಿತಿಯೊಳಗಿದೆ'], contested: ['Contested challans (not counted)', 'ಪ್ರಶ್ನಿಸಿದ ಚಲನ್ (ಲೆಕ್ಕಕ್ಕಿಲ್ಲ)'], history: ['Challans in the past year', 'ಕಳೆದ ವರ್ಷದ ಚಲನ್‌ಗಳು'], cases: ['Complaints proved in 6 months', '6 ತಿಂಗಳಲ್ಲಿ ಸಾಬೀತಾದ ದೂರುಗಳು'] },
  verdict: { eligible: ['Eligible', 'ಅರ್ಹ', 'o'], review: ['Officer to decide', 'ಅಧಿಕಾರಿ ನಿರ್ಧರಿಸಬೇಕು', 'w'], blocked: ['Blocked by rule', 'ನಿಯಮದಿಂದ ತಡೆ', 'x'] },
  act: { none: ['No action', 'ಕ್ರಮವಿಲ್ಲ'], warning: ['Warning', 'ಎಚ್ಚರಿಕೆ'], notice: ['Notice', 'ನೋಟಿಸ್'], challan: ['Challan', 'ಚಲನ್'], seized: ['Auto seized', 'ಆಟೋ ವಶ'] },
  find: { upheld: ['Proved', 'ಸಾಬೀತಾಗಿದೆ'], notproved: ['Not proved', 'ಸಾಬೀತಾಗಿಲ್ಲ'], settled: ['Settled', 'ಇತ್ಯರ್ಥ'] },
  badge: { fair_fare: ['Fair Fare', 'ನ್ಯಾಯಯುತ ದರ'], safe_driving: ['Safe Driving', 'ಸುರಕ್ಷಿತ ಚಾಲನೆ'], polite: ['Polite', 'ಸೌಜನ್ಯ'], clean_auto: ['Clean Auto', 'ಸ್ವಚ್ಛ ಆಟೋ'] }
};
const tr = (g, k) => { const x = D[g][k]; return x ? L(x[0], x[1]) : k; };
const chip = (k, g) => { const x = D[g || 'st'][k] || [k, k, '']; return `<span class="chip ${x[2] || ''}">${esc(L(x[0], x[1]))}</span>`; };
const ERR = { notFound: ['No account found for this phone number. Please Sign Up first.', 'ಈ ಫೋನ್ ಸಂಖ್ಯೆಗೆ ಯಾವುದೇ ಖಾತೆ ಕಂಡುಬಂದಿಲ್ಲ. ಮೊದಲು ಸೈನ್ ಅಪ್ ಮಾಡಿ.'], forbidden: ['You are not allowed to do this.', 'ಇದಕ್ಕೆ ನಿಮಗೆ ಅನುಮತಿ ಇಲ್ಲ.'], badPhone: ['Enter a 10-digit mobile number.', '10 ಅಂಕಿಯ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ನಮೂದಿಸಿ.'], noBadge: ['This badge number is not registered.', 'ಈ ಬ್ಯಾಡ್ಜ್ ಸಂಖ್ಯೆ ನೋಂದಣಿಯಾಗಿಲ್ಲ.'], badCode: ['Wrong code. Try again.', 'ತಪ್ಪು ಕೋಡ್. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.'], slow: ['Too many tries. Wait a minute.', 'ಹಲವು ಪ್ರಯತ್ನಗಳಾಗಿವೆ. ಒಂದು ನಿಮಿಷ ಕಾಯಿರಿ.'], already: ['This number is already registered. Log in.', 'ಈ ಸಂಖ್ಯೆ ಈಗಾಗಲೇ ನೋಂದಣಿಯಾಗಿದೆ. ಲಾಗಿನ್ ಮಾಡಿ.'], needName: ['Enter the name.', 'ಹೆಸರು ನಮೂದಿಸಿ.'], needConsent: ['Tick the consent box to go on.', 'ಮುಂದುವರಿಯಲು ಒಪ್ಪಿಗೆ ನೀಡಿ.'], needAadhaar: ['Enter the last 4 digits of Aadhaar.', 'ಆಧಾರ್‌ನ ಕೊನೆಯ 4 ಅಂಕಿ ನಮೂದಿಸಿ.'], needNo: ['Enter the number.', 'ಸಂಖ್ಯೆ ನಮೂದಿಸಿ.'], badPlate: ['Enter the plate like KA-14-ZY-1234.', 'ನಂಬರ್ ಪ್ಲೇಟ್ ಹೀಗೆ ನಮೂದಿಸಿ: KA-14-ZY-1234.'], plateUsed: ['This auto is already registered.', 'ಈ ಆಟೋ ಈಗಾಗಲೇ ನೋಂದಣಿಯಾಗಿದೆ.'], oneTrip: ['Finish or cancel your current ride first.', 'ಮೊದಲು ಈಗಿನ ಸವಾರಿ ಮುಗಿಸಿ ಅಥವಾ ರದ್ದು ಮಾಡಿ.'], standClosed: ['This pickup point is closed now.', 'ಈ ಪಿಕಪ್ ಸ್ಥಳ ಈಗ ಮುಚ್ಚಿದೆ.'], pickDrop: ['Choose where you are going.', 'ಎಲ್ಲಿಗೆ ಹೋಗಬೇಕು ಆಯ್ಕೆ ಮಾಡಿ.'], autoGone: ['That auto was just taken. Choose another.', 'ಆ ಆಟೋ ಈಗಷ್ಟೇ ಬುಕ್ ಆಗಿದೆ. ಬೇರೆ ಆಯ್ಕೆ ಮಾಡಿ.'], noAuto: ['No permitted auto is free right now. Try another point.', 'ಈಗ ಅನುಮತಿ ಇರುವ ಆಟೋ ಖಾಲಿ ಇಲ್ಲ. ಬೇರೆ ಸ್ಥಳ ನೋಡಿ.'], tooLate: ['This has already moved on. Refresh and look again.', 'ಇದರ ಸ್ಥಿತಿ ಈಗಾಗಲೇ ಬದಲಾಗಿದೆ.'], tooSoon: ['Wait until the ride ends.', 'ಪ್ರಯಾಣ ಮುಗಿಯುವವರೆಗೆ ಕಾಯಿರಿ.'], needText: ['Write a few words about it.', 'ಇದರ ಬಗ್ಗೆ ಸ್ವಲ್ಪ ಬರೆಯಿರಿ.'], pickStand: ['Choose your stand first.', 'ಮೊದಲು ನಿಮ್ಮ ನಿಲ್ದಾಣ ಆಯ್ಕೆ ಮಾಡಿ.'], why_notApproved: ['Your registration is not active.', 'ನಿಮ್ಮ ನೋಂದಣಿ ಸಕ್ರಿಯವಾಗಿಲ್ಲ.'], why_noAuto: ['Add the auto you are driving first.', 'ಮೊದಲು ನೀವು ಓಡಿಸುವ ಆಟೋ ಸೇರಿಸಿ.'], why_docs: ['A document has lapsed. Renew it to take rides.', 'ದಾಖಲೆಯ ಅವಧಿ ಮುಗಿದಿದೆ. ಸವಾರಿ ಪಡೆಯಲು ನವೀಕರಿಸಿ.'], why_night: ['You need a night permit at this hour.', 'ಈ ಸಮಯದಲ್ಲಿ ರಾತ್ರಿ ಪರವಾನಗಿ ಬೇಕು.'], why_stale: ['Your spot mark is old. Mark your spot again.', 'ನಿಮ್ಮ ಸ್ಥಳ ಗುರುತು ಹಳೆಯದು. ಮತ್ತೆ ಗುರುತಿಸಿ.'], why_busy: ['Finish the current ride first.', 'ಮೊದಲು ಈಗಿನ ಸವಾರಿ ಮುಗಿಸಿ.'], badOtp: ['Wrong ride code. Ask the passenger again.', 'ತಪ್ಪು ಸವಾರಿ ಕೋಡ್. ಪ್ರಯಾಣಿಕರನ್ನು ಮತ್ತೆ ಕೇಳಿ.'], noSuchAuto: ['No registered auto has this plate.', 'ಈ ನಂಬರ್‌ನ ನೋಂದಾಯಿತ ಆಟೋ ಇಲ್ಲ.'], autoTaken: ['Another driver is using this auto.', 'ಈ ಆಟೋವನ್ನು ಬೇರೆ ಚಾಲಕರು ಬಳಸುತ್ತಿದ್ದಾರೆ.'], hasUid: ['You own an auto, so your UID is permanent.', 'ನಿಮ್ಮದೇ ಆಟೋ ಇರುವುದರಿಂದ ಯುಐಡಿ ಶಾಶ್ವತ.'], needSign: ['Sign the letter first.', 'ಮೊದಲು ಪತ್ರಕ್ಕೆ ಸಹಿ ಮಾಡಿ.'], permitWaiting: ['A request is already waiting with the police.', 'ಒಂದು ಅರ್ಜಿ ಈಗಾಗಲೇ ಪೊಲೀಸರ ಬಳಿ ಇದೆ.'], permitBlocked: ['A rule blocks this permit. See the red lines.', 'ನಿಯಮದಿಂದ ಈ ಪರವಾನಗಿ ತಡೆಯಲಾಗಿದೆ. ಕೆಂಪು ಸಾಲು ನೋಡಿ.'], autoChanged: ['The driver has changed autos since applying.', 'ಅರ್ಜಿ ಸಲ್ಲಿಸಿದ ನಂತರ ಚಾಲಕರು ಆಟೋ ಬದಲಿಸಿದ್ದಾರೆ.'], needNote: ['Write a reason.', 'ಕಾರಣ ಬರೆಯಿರಿ.'], needPvc: ['Enter the police verification number.', 'ಪೊಲೀಸ್ ಪರಿಶೀಲನಾ ಸಂಖ್ಯೆ ನಮೂದಿಸಿ.'], pickViolation: ['Tick at least one violation.', 'ಕನಿಷ್ಠ ಒಂದು ಉಲ್ಲಂಘನೆ ಆಯ್ಕೆ ಮಾಡಿ.'], needFinding: ['Choose the finding.', 'ತೀರ್ಮಾನ ಆಯ್ಕೆ ಮಾಡಿ.'], badBadge: ['Badge looks like SMG-TP-103.', 'ಬ್ಯಾಡ್ಜ್ ಮಾದರಿ: SMG-TP-103.'], tripOpen: ['Finish your current ride first.', 'ಮೊದಲು ಈಗಿನ ಸವಾರಿ ಮುಗಿಸಿ.'], eraseChallan: ['Pay or contest your challans first. The law lets the police keep them.', 'ಮೊದಲು ಚಲನ್ ಪಾವತಿಸಿ ಅಥವಾ ಪ್ರಶ್ನಿಸಿ. ಅವನ್ನು ಉಳಿಸಿಕೊಳ್ಳಲು ಪೊಲೀಸರಿಗೆ ಕಾನೂನು ಅವಕಾಶವಿದೆ.'], eraseCase: ['A complaint is still open. Data can be deleted after it closes.', 'ಒಂದು ದೂರು ಇನ್ನೂ ಬಾಕಿ ಇದೆ. ಅದು ಮುಗಿದ ನಂತರ ಡೇಟಾ ಅಳಿಸಬಹುದು.'], notYours: ['This is not yours.', 'ಇದು ನಿಮ್ಮದಲ್ಲ.'], net: ['No connection. Try again.', 'ಸಂಪರ್ಕ ಇಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.'], bad: ['Check what you entered.', 'ನಮೂದಿಸಿದ್ದನ್ನು ಪರಿಶೀಲಿಸಿ.'], needRental: ['Get owner approval and notify Traffic Police before going on duty.', 'ಕರ್ತವ್ಯ ಆರಂಭಿಸುವ ಮೊದಲು ಮಾಲೀಕರ ಒಪ್ಪಿಗೆ ಪಡೆದು ಪೊಲೀಸರಿಗೆ ತಿಳಿಸಿ.'], needOwnerApproval: ['Owner must approve this rental before you can notify Traffic Police.', 'ಪೊಲೀಸರಿಗೆ ತಿಳಿಸುವ ಮೊದಲು ಮಾಲೀಕರು ಈ ಬಾಡಿಗೆಗೆ ಒಪ್ಪಿಗೆ ನೀಡಬೇಕು.'], badDates: ['End date must be on or after the start date.', 'ಅಂತ್ಯ ದಿನಾಂಕ ಆರಂಭ ದಿನಾಂಕದ ನಂತರ ಇರಬೇಕು.'], noOwner: ['This auto has no registered owner account to approve.', 'ಈ ಆಟೋಗೆ ಅನುಮೋದಿಸಲು ನೋಂದಾಯಿತ ಮಾಲೀಕರಿಲ್ಲ.'], uidOnlyRating: ['Ratings and badges are only available for permanent UID drivers.', 'ರೇಟಿಂಗ್ ಮತ್ತು ಬ್ಯಾಡ್ಜ್‌ಗಳು ಶಾಶ್ವತ ಯುಐಡಿ ಚಾಲಕರಿಗೆ ಮಾತ್ರ ಲಭ್ಯ.'], maxNotices: ['All 3 formal warning notices have already been sent.', 'ಈಗಾಗಲೇ 3 ಔಪಚಾರಿಕ ನೋಟಿಸ್ ಕಳುಹಿಸಲಾಗಿದೆ.'], suspendLocked: ['Suspend requires ≥15 days unpaid & 3 formal notices sent.', 'ಅಮಾನತು ಮಾಡಲು ≥15 ದಿನ ಬಾಕಿ ಮತ್ತು 3 ನೋಟಿಸ್ ಕಡ್ಡಾಯ.'] };
const errText = e => { const x = ERR[e && e.key]; if (!x) console.error(e); return x ? L(x[0], x[1]) : L('Something went wrong. Try again.', 'ಏನೋ ತಪ್ಪಾಗಿದೆ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.'); };
const inr = n => '₹' + Number(n || 0).toLocaleString('en-IN');
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], MONH = ['जन', 'फ़र', 'मार्च', 'अप्रै', 'मई', 'जून', 'जुल', 'अग', 'सित', 'अक्टू', 'नव', 'दिस'], MONU = ['جنوری', 'فروری', 'مارچ', 'اپریل', 'مئی', 'جون', 'جولائی', 'اگست', 'ستمبر', 'اکتوبر', 'نومبر', 'دسمبر'], MONK = ['ಜನ', 'ಫೆಬ್ರ', 'ಮಾರ್ಚ್', 'ಏಪ್ರಿ', 'ಮೇ', 'ಜೂನ್', 'ಜುಲೈ', 'ಆಗ', 'ಸೆಪ್ಟೆಂ', 'ಅಕ್ಟೋ', 'ನವೆಂ', 'ಡಿಸೆಂ'];
const day = t => { const s = typeof t === 'string' ? t : Core.dateStr(t), [y, m, d] = s.split('-'); return +d + ' ' + ({ kn: MONK, hi: MONH, ur: MONU }[LANG] || MON)[m - 1] + ' ' + y; };
const when = t => day(t) + ', ' + Core.hm(t);
const ago = (t, now) => { const m = Math.max(0, Math.round((now - t) / 6e4)); return m < 1 ? L('just now', 'ಈಗಷ್ಟೇ') : m < 60 ? L(m + ' min ago', m + ' ನಿಮಿಷದ ಹಿಂದೆ') : m < 1440 ? L(Math.round(m / 60) + ' h ago', Math.round(m / 60) + ' ಗಂಟೆ ಹಿಂದೆ') : L(Math.round(m / 1440) + ' days ago', Math.round(m / 1440) + ' ದಿನಗಳ ಹಿಂದೆ'); };

/* ---------- icons: one 24px line set ---------- */
const IC = { share: '<circle cx="6" cy="12" r="2.5"/><circle cx="17.5" cy="5.5" r="2.5"/><circle cx="17.5" cy="18.5" r="2.5"/><path d="M8.2 10.800l7-4M8.2 13.200l7 4"/>', search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.500"/>', auto: '<path d="M3 15V9.5C3 7 5 5 7.5 5H14l4.5 5H21v5h-2"/><path d="M3 15h2M9 15h6M14 5v5h4.5M3.5 10H14"/><circle cx="7" cy="16" r="2"/><circle cx="17" cy="16" r="2"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>', shield: '<path d="M12 3l8 3v6c0 5-3.4 8-8 9-4.6-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>', wheel: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/><path d="M12 14.5V21M9.7 11L3.5 9M14.3 11l6.2-2"/>', qr: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2M14 18v2h2M18 18h2v2"/>', pin: '<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>', home: '<path d="M3 11l9-8 9 8M5 10v10h14V10"/>', moon: '<path d="M20 14.500A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.500z"/>', bell: '<path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4zM10 21h4"/>', say: '<path d="M4 9v6h4l5 4V5L8 9zM16.5 8.500a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>', stop: '<path d="M7 7h10v10H7z"/>', menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>', doc: '<path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6"/>', flag: '<path d="M5 21V4h12l-2 4 2 4H5"/>', rupee: '<path d="M7 4h11M7 8h11M7 4h4a4 4 0 0 1 0 8H7l8 8"/>', chart: '<path d="M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.650 1.650 0 0 0 .330 1.820l.060.060a2 2 0 0 1-2.830 2.830l-.060-.060a1.650 1.650 0 0 0-1.820-.330 1.650 1.650 0 0 0-1 1.510V21a2 2 0 0 1-4 0v-.090A1.650 1.650 0 0 0 9 19.4a1.650 1.650 0 0 0-1.820.330l-.060.060a2 2 0 0 1-2.830-2.830l.060-.060a1.650 1.650 0 0 0 .330-1.820 1.650 1.650 0 0 0-1.510-1H3a2 2 0 0 1 0-4h.090A1.650 1.650 0 0 0 4.6 9a1.650 1.650 0 0 0-.330-1.820l-.060-.060a2 2 0 0 1 2.830-2.830l.060.060a1.650 1.650 0 0 0 1.820.330H9a1.650 1.650 0 0 0 1-1.510V3a2 2 0 0 1 4 0v.090a1.650 1.650 0 0 0 1 1.510 1.650 1.650 0 0 0 1.820-.330l.060-.060a2 2 0 0 1 2.830 2.830l-.060.060a1.650 1.650 0 0 0-.330 1.820V9a1.650 1.650 0 0 0 1.510 1H21a2 2 0 0 1 0 4h-.090a1.650 1.650 0 0 0-1.510 1z"/>', sos: '<path d="M12 3l10 18H2zM12 10v5M12 18h.01"/>', bag: '<path d="M5 8h14l1 13H4zM9 8V6a3 3 0 0 1 6 0v2"/>', back: '<path d="M15 5l-7 7 7 7"/>', go: '<path d="M9 5l7 7-7 7"/>', check: '<path d="M5 12l5 5L20 7"/>', star: '<path d="M12 3l2.7 5.8 6.3.800-4.6 4.4 1.2 6.300L12 17.2 6.4 20.300l1.2-6.300L3 9.600l6.3-.800z" fill="currentColor"/>', wa: '<path d="M4 20l1.3-4A8 8 0 1 1 8.5 19z"/><path d="M9 9c0 3.5 2.5 6 6 6l1-2-2-1-1 1c-1-.400-1.6-1-2-2l1-1-1-2z"/>', cam: '<path d="M4 8h4l1.5-2h5L16 8h4v11H4z"/><circle cx="12" cy="13" r="3.5"/>', mic: '<path d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v4"/>', down: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>', walk: '<circle cx="13" cy="4" r="1.5"/><path d="M12 8l-3 3 3 3v6M12 14l-3 6M12 8l3 3h3M9 11H7"/>', globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.600l1.4 1.400M17 17l1.4 1.400M5.6 18.400L7 17M17 7l1.4-1.4"/>', phone: '<path d="M8 3h8a1.500 1.500 0 0 1 1.5 1.500v15A1.500 1.500 0 0 1 16 21H8a1.500 1.500 0 0 1-1.5-1.500v-15A1.500 1.500 0 0 1 8 3zM11 18h2"/>', brain: '<path d="M4 18V9l4-4h8l4 4v9M8 14h.01M12 14h.01M16 14h.01M4 18h16M12 5V2.500"/>', out: '<path d="M10 4H5v16h5M14 8l4 4-4 4M8 12h10"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/>', bin: '<path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13"/>', news: '<path d="M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2M7 9h7M7 12.500h7M7 16h4"/>', more: '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', woman: '<circle cx="12" cy="7" r="4"/><path d="M12 11v10M9 17h6"/>', lock: '<path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3"/>', ticket: '<path d="M4 7h16v4a2 2 0 0 0 0 3v3H4v-3a2 2 0 0 0 0-3zM14 7v10"/>' };
const ic = (n, s) => `<svg ${n === 'go' || n === 'back' || n === 'out' ? 'class="flip"' : ''} width="${s || 22}" height="${s || 22}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n] || ''}</svg>`;
const LOGO = '<svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="10" fill="#fff"/><path d="M7 26v-8c0-4 3-7 7-7h9l7 8h3v7h-3" fill="none" stroke="#0B2E63" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><circle cx="13" cy="27" r="3.2" fill="#0B2E63"/><path d="M19 25l3.5 3.500L30 21" fill="none" stroke="#05704A" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
/* sample portrait, drawn from the driver's number, used until a real photo is added */
function face(o, s) {
  s = s || 52;
  const src = o && (o.photo || o.photoUrl);
  if (src && /^(data:image\/|\/assets\/)/.test(src)) return `<img class="face" src="${esc(src)}" width="${s}" height="${s}" alt="${esc((o.name || '').trim())}">`;
  const rawName = (o && (o.name || o.kn || '')) || 'DR';
  const parts = String(rawName).trim().split(/\s+/).filter(Boolean);
  const init = (parts.length >= 2 ? parts[0][0] + parts[1][0] : rawName.slice(0, 2)).toUpperCase();
  const fs = Math.max(12, Math.round(s * 0.36));
  return `<span class="face face-init" style="width:${s}px;height:${s}px;font-size:${fs}px" aria-label="${esc(rawName)}">${esc(init)}</span>`;
}

/* ---------- storage: the page finds out by itself where it is running ---------- */
const Store = {
  mode: 'local', S: null, V: null, actor: { role: 'public' }, token: null, cloud: null, subs: [], otps: {},
  async start() {
    const s = tabKeep.get('session'); if (s && s.actor) { this.actor = s.actor; this.token = s.token; }
    if (/^https?:$/.test(location.protocol) && !window.claude) { try { const r = await fetch('api/ping', { cache: 'no-store' }); if (r.ok) { const j = await r.json(); if (j.sari) { this.mode = 'server'; this.caps = j; } } } catch (e) { } }
    if (this.mode === 'server') { await this.pull(); this.openEvents(); return; }
    this.S = Seed.trim(keep.get('state.v1') || this.fresh(), Date.now()); Core.retain(this.S, Date.now()); this.refresh();
    window.addEventListener('storage', e => { if (e.key === 'sari.state.v1' && this.mode === 'local') { this.S = Seed.trim(keep.get('state.v1') || this.S, Date.now()); this.refresh(); this.tell(); } });
    if (window.claude && claude.use) claude.use('db').then(db => { if (!db) return; const ref = db.doc('app/state'); this.cloud = ref; ref.onSnapshot(sn => { if (sn.exists) { const x = Seed.trim(JSON.parse(sn.data().json), Date.now()); Core.retain(x, Date.now()); if (this.busy && x.born === this.S.born && x.rev < this.S.rev) return; if (this.mode !== 'cloud' || x.rev >= this.S.rev || x.born !== this.S.born) { this.S = x; this.mode = 'cloud'; this.refresh(); this.tell(); } } else if (!sn.metadata || !sn.metadata.fromCache) this.mode = 'cloud'; }, () => { this.cloud = null; this.mode = 'local'; }); }).catch(() => { });
  },
  openEvents() {
    if (this.es) return;
    const connect = () => {
      if (this.es) return;
      try {
        const es = this.es = new EventSource('api/events');
        es.onmessage = () => this.pull().then(() => this.tell());
        const bye = () => { if (this.es) { try { this.es.close(); } catch (e) { } this.es = null; } };
        window.addEventListener('pagehide', bye, { once: true });
        window.addEventListener('beforeunload', bye, { once: true });
      } catch (e) { }
    };
    const later = () => setTimeout(connect, 0);
    if (document.readyState === 'complete') later();
    else window.addEventListener('load', later, { once: true });
  },
  fresh() { const s = Seed(Date.now()); s.born = Date.now(); return s; },
  refresh() { this.V = Core.view(this.S, this.actor); if (this.actor.id && !this.V.me) { this.setActor({ role: 'public' }); } },
  tell() { this.subs.forEach(f => f()); },
  gen: 0,
  setActor(a, token, remember) {
    this.gen++; this.actor = a; this.token = token || null;
    const rem = remember !== undefined ? !!remember : (this.remember !== false);
    this.remember = rem;
    if (a.role === 'public') tabKeep.set('session', null);
    else tabKeep.set('session', { actor: a, token: this.token, dpdpAt: this.dpdpAt || null, dpdpVer: this.dpdpVer || null, remember: rem }, rem);
    if (this.mode !== 'server') this.V = Core.view(this.S, a);
  },
  async api(path, body) { let r; try { r = await fetch('api/' + path, { method: body ? 'POST' : 'GET', headers: Object.assign({ 'Content-Type': 'application/json' }, this.token ? { Authorization: 'Bearer ' + this.token } : {}), body: body ? JSON.stringify(body) : undefined, cache: 'no-store' }); } catch (e) { throw { key: 'net' }; } const j = await r.json().catch(() => ({})); if (!r.ok) { if (r.status === 401) { this.setActor({ role: 'public' }); } throw { key: j.error || 'net' }; } return j; },
  /* an answer asked for before a log in or log out is thrown away and asked again */
  async pull() { const g = this.gen; const v = await this.api('me/view'); if (g !== this.gen) return this.pull(); this.V = v; if (this.actor.id && !v.me) this.setActor({ role: 'public' }); },
  async act(type, p) {
    if (this.mode === 'server') { const o = await this.api('act', { type, p }); if (o.actor) this.setActor(o.actor, o.token || this.token); await this.pull(); this.tell(); return o; }
    const next = JSON.parse(JSON.stringify(this.S)), out = Core.apply(next, this.actor, type, p, { now: Date.now() }); this.S = next;
    if (type.startsWith('register')) { this.setActor({ role: out.role, id: out.id }); out.actor = this.actor; }
    if (type === 'eraseMe') this.setActor({ role: 'public' });
    this.save(); this.refresh(); this.tell(); return out;
  },
  save() { keep.set('state.v1', this.S); if (this.cloud && JSON.stringify(this.S).length > 2e5) { /* the shared page holds 256 KB, so the oldest photos go first */ [...this.S.cases].reverse().concat([...this.S.inspections].reverse()).forEach(x => { if (x.photo && JSON.stringify(this.S).length > 1.6e5) x.photo = null; }); this.S.drivers.concat(this.S.vehicles).forEach(o => Object.values(o.docs).forEach(d => { if (d && d.file && JSON.stringify(this.S).length > 1.6e5) d.file = null; })); this.S.trips = this.S.trips.slice(0, 90); } if (this.cloud && this.mode === 'cloud') this.push(); },
  /* one write at a time, always the newest state */
  async push() { if (this.busy) { this.again = true; return; } this.busy = true; try { do { this.again = false; await this.cloud.set({ json: JSON.stringify(this.S), at: Date.now() }); } while (this.again); } catch (e) { this.cloud = null; this.mode = 'local'; } this.busy = false; },
  async reset() { if (this.mode === 'server') { await this.api('reset', {}); this.setActor({ role: 'public' }); await this.pull(); } else { this.S = this.fresh(); this.setActor({ role: 'public' }); this.save(); this.refresh(); } this.tell(); },
  async otp(role, id, dpdp) { if (this.mode === 'server') return this.api('otp', { role, id, dpdp: !!dpdp }); const x = Core.login(this.S, role, id), c = String(100000 + Math.floor(Math.random() * 9e5)); this.otps[role + id] = { c, actor: x.actor, t: Date.now(), n: 0, dpdpAt: dpdp ? Date.now() : null, dpdpVer: dpdp ? Core.TERMS : null }; return { to: '••••• •' + x.phone.slice(-4), demo: c }; },
  async verify(role, id, c, remember) { const rem = remember !== false; if (this.mode === 'server') { const o = await this.api('verify', { role, id, code: c }); this.dpdpAt = o.dpdpAt; this.dpdpVer = o.dpdpVer; this.setActor(o.actor, o.token, rem); await this.pull(); return o.actor; } const x = this.otps[role + id]; if (!x || x.n > 5) throw { key: 'slow' }; if (x.c !== String(c).trim()) { x.n++; throw { key: 'badCode' }; } delete this.otps[role + id]; this.dpdpAt = x.dpdpAt; this.dpdpVer = x.dpdpVer; this.setActor(x.actor, null, rem); this.refresh2(x.actor); return x.actor; },
  refresh2(a) { this.V = Core.view(this.S, a); },
  async lookup(c) { return this.mode === 'server' ? this.api('lookup?c=' + encodeURIComponent(c)) : Core.lookup(this.S, c, Core.clock(this.S, Date.now())); },
  async track(id) { return this.mode === 'server' ? this.api('track?id=' + encodeURIComponent(id)) : Core.track(this.S, id); },
  async aiDraft(p) {
    if (this.mode === 'server') try { return await this.api('ai-draft', p); } catch (e) { }
    return { text: localClientDraft(p), source: 'template', lang: p.lang || 'en' };
  },
  async route(from, to) {
    if (this.mode === 'server') try { return await this.api('route', { from, to }); } catch (e) { }
    const r = Core.route(from, to), km = Math.round(r.km * 10) / 10;
    return { km, durationMin: Math.max(2, Math.round(km / 22 * 60)), path: r.path, source: 'local' };
  },
  async availableDrivers() {
    if (this.mode === 'server') {
      try { const r = await fetch('/api/drivers/available?t=' + Date.now(), { cache: 'no-store', headers: this.token ? { Authorization: 'Bearer ' + this.token } : {} }); if (r.ok) return (await r.json()).drivers || []; } catch (e) { }
    }
    return (this.V.cards || []).map(c => ({
      id: c.id, name: c.name, kn: c.kn, smg: c.smg || '', plate: c.plate, model: c.model, photoUrl: c.photo,
      uidType: c.idType || 'UID', ownerName: c.isTuid ? c.ownerName : null, stand: 'Shivamogga', isVerified: true,
      pendingChallansCount: c.challans ? c.challans.count : 0, pendingFineTotal: c.challans ? c.challans.total : 0,
      disputesCount: 0, incidentsCount: 0, offenceStrikes: 0,
      trustBadge: c.challans && c.challans.count > 0 ? 'Watchlist' : 'Clean Record', recentIncidentTypes: [], docs: c.docs || []
    }));
  },
  async demoAccounts() {
    if (this.mode === 'server') return this.api('demo-accounts');
    const off = Core.offenderStats(this.S, Date.now()).drivers;
    return {
      passengers: this.S.passengers.map(x => ({ id: x.id, name: x.name, phone: x.phone })),
      drivers: this.S.drivers.map(d => { const v = this.S.vehicles.find(x => x.id === d.vehicleId), o = off.find(y => y.driverId === d.id) || {}; return { id: d.id, name: d.name, phone: d.phone, plate: v ? v.plate : '-', uidType: d.uid ? 'UID' : 'TUID', photo: d.photo, offenceCount: o.totalOffences || 0, strikes: o.strikes || 0, noticeCount: (this.S.notes || []).filter(n => n.to === d.id).length }; }),
      police: this.S.users.filter(u => u.role === 'officer' && u.active).map(u => ({ id: u.id, name: u.name, badgeId: u.id, station: u.station })),
      admin: this.S.users.filter(u => u.role === 'admin' && u.active).map(u => ({ id: u.id, name: u.name, badgeId: u.id, station: u.station }))
    };
  },
  async demoLogin(role, id, remember) {
    const rem = remember !== false;
    if (this.mode === 'server') {
      const o = await this.api('demo-login', { role, id });
      this.setActor(o.actor, o.token, rem); await this.pull(); return o.actor;
    }
    const x = Core.login(this.S, role === 'admin' ? 'police' : role, id);
    this.setActor(x.actor, null, rem); this.refresh2(x.actor); return x.actor;
  },
  async reverseGeocode(lat, lon) {
    if (this.mode === 'server') try { return await this.api(`reverse-geocode?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`); } catch (e) { }
    const pool = [...Core.GEO.stands, ...Core.GEO.places];
    let best = null, bd = Infinity;
    pool.forEach(p => { const d = Core.crow([lat, lon], [p.lat, p.lon]); if (d < bd) { bd = d; best = p; } });
    return { label: best ? `Near ${best.en}, Shivamogga` : `Shivamogga (${(+lat).toFixed(4)}, ${(+lon).toFixed(4)})`, lat, lon, source: 'local' };
  },
  async geocode(query) {
    if (this.mode === 'server') try { return await this.api('geocode', { query }); } catch (e) { }
    const lq = String(query || '').toLowerCase();
    return { results: [...Core.GEO.stands, ...Core.GEO.places].filter(x => (x.en || '').toLowerCase().includes(lq) || (x.kn || '').toLowerCase().includes(lq)).slice(0, 6), source: 'local' };
  },
  now() { return Core.clock({ demo: this.V.demo }, Date.now()); }
};
function localClientDraft(b) {
  const l = ['kn', 'hi', 'ur'].includes(b.lang) ? b.lang : 'en', days = b.days || 30, area = b.area || 'Shivamogga', ns = b.nightStart || '22:00', ne = b.nightEnd || '05:00', name = b.driverName || 'Driver', plate = b.plate || '';
  if (l === 'kn') return `ಇವರಿಗೆ,\nಸಂಚಾರ ಪೊಲೀಸ್ ವಿಭಾಗ, ಶಿವಮೊಗ್ಗ\n\nವಿಷಯ: ರಾತ್ರಿ ಪರವಾನಗಿ ಅರ್ಜಿ (${days} ದಿನ)\n\nಮಾನ್ಯರೇ,\nನಾನು ${name}, ${plate} ಆಟೋ ಚಾಲಕ. ${ns} ರಿಂದ ${ne} ರವರೆಗೆ ${area} ಸುತ್ತಮುತ್ತ ಆಟೋ ಓಡಿಸಲು ಅನುಮತಿ ಕೋರುತ್ತೇನೆ.\n${b.reason || ''}\n\nಇಂತಿ,\n${name}`;
  if (l === 'hi') return `सेवा में,\nट्रैफ़िक पुलिस विभाग, शिवमोग्गा\n\nविषय: रात्रि परमिट अनुरोध (${days} दिन)\n\nमहोदय,\nमैं ${name}, ऑटो ${plate}। मैं ${ns} से ${ne} तक ${area} क्षेत्र में संचालन की अनुमति चाहता हूँ।\n${b.reason || ''}\n\nभवदीय,\n${name}`;
  if (l === 'ur') return `بخدمت،\nٹریفک پولیس، شیوموگا\n\nموضوع: رات کے پرمٹ کی درخواست (${days} دن)\n\nجناب،\nمیں ${name}، آٹو ${plate}۔ میں ${ns} سے ${ne} تک ${area} کے اطراف چلانے کی اجازت چاہتا ہوں۔\n${b.reason || ''}\n\nمخلص،\n${name}`;
  return `To,\nThe Traffic Police Department, Shivamogga\n\nSubject: Night-duty permit request (${days} days)\n\nSir / Madam,\nI, ${name}, drive auto ${plate}. I request permission to operate between ${ns} and ${ne} around ${area} for ${days} days.\n${b.reason || ''}\n\nYours faithfully,\n${name}`;
}

/* ---------- read aloud: the voice chosen in Settings, else the device's own voice for the language, else the page's ---------- */
const PAGEV = [['buttery', 'Buttery'], ['airy', 'Airy'], ['glassy', 'Glassy'], ['rounded', 'Rounded']];
const Voice = {
  on: false, tts: null,
  init() { if (window.speechSynthesis) { speechSynthesis.getVoices(); speechSynthesis.onvoiceschanged = () => { if (ui.view === 'settings' && !this.on) soft(); }; } if (window.claude && claude.use) claude.use('tts').then(t => { this.tts = t; if (t && ui.view === 'settings') soft(); }).catch(() => { }); },
  list(l) { return window.speechSynthesis ? speechSynthesis.getVoices().filter(v => v.lang.toLowerCase().startsWith(l)) : []; },
  device(l) { const a = this.list(l), c = keep.get('voice.' + l, ''); return a.find(v => v.voiceURI === c) || a.find(v => /[-_]IN/i.test(v.lang)) || a[0] || null; },
  /* what will speak: the device in this language, the device in Hindi for Urdu, the page, or nothing */
  plan(l) { l = l || LANG; const c = keep.get('voice.' + l, ''); if (/^page:/.test(c) && this.tts) return { how: 'page', name: c.slice(5) }; const v = this.device(l); if (v) return { how: 'device', v }; if (l === 'ur') { const h = this.device('hi'); if (h) return { how: 'hindi', v: h }; } return this.tts ? { how: 'page' } : { how: 'none' }; },
  stop() { this.on = false; this.id = 0; try { speechSynthesis.cancel(); } catch (e) { } if (this.tts) try { this.tts.stop(); } catch (e) { } mark(); },
  /* text is a function, so an Urdu page can be read by a Hindi voice when the device has no Urdu one */
  say(text) {
    this.stop(); const get = typeof text === 'function' ? text : () => text, p = this.plan(), rate = +keep.get('rate', .95) || .95, l = LANG; let t; if (p.how === 'hindi') { LANG = 'hi'; try { t = get(); } finally { LANG = l; } } else t = get();
    t = String(t || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); if (!t) return; const id = this.id = Date.now() + Math.random(), end = () => { if (this.id === id) { this.on = false; mark(); } };
    if (p.how === 'device' || p.how === 'hindi') { this.on = true; mark(); const parts = t.match(/[^.?!।۔؟]+[.?!।۔؟]*/g) || [t]; parts.forEach((x, i) => { const u = new SpeechSynthesisUtterance(x); u.voice = p.v; u.lang = p.v.lang; u.rate = rate; if (i === parts.length - 1) { u.onend = end; u.onerror = end; } speechSynthesis.speak(u); }); return; }
    if (p.how === 'page') { this.on = true; mark(); const o = { language: LANGS.find(x => x[0] === l)[0], rate: Math.max(.7, Math.min(1.5, rate)) }; if (p.name) o.voice = p.name; this.tts.speak(t.slice(0, 1900), o).catch(e => { if (this.id === id && e && !/stop|cancel|abort/i.test(e.code || '')) toast(L('The voice did not start. Try again.', 'ಧ್ವನಿ ಆರಂಭವಾಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.'), 1); }).then(end); return; }
    toast(L('This browser has no voice for this language. Chrome on Android and Microsoft Edge have one.', 'ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಈ ಭಾಷೆಯ ಧ್ವನಿ ಇಲ್ಲ. ಆಂಡ್ರಾಯ್ಡ್ ಕ್ರೋಮ್ ಮತ್ತು ಮೈಕ್ರೋಸಾಫ್ಟ್ ಎಡ್ಜ್‌ನಲ್ಲಿ ಇದೆ.'), 1);
  }
};
/* clean editorial document flashcard & full-screen document reader preview */
function docFlashcard(doc, driverId) {
  if (!doc) return '';
  const titles = { dl: 'Driving Licence', rc: 'Registration (RC)', permit: 'Auto Permit', fc: 'Fitness (FC)', puc: 'Pollution (PUC)', insurance: 'Motor Insurance', psv_badge: 'PSV Driver Badge' };
  const title = titles[doc.key] || doc.label || 'Document';
  const hasPhoto = !!(doc.imageUrl && /^(data:image\/|\/assets\/)/.test(doc.imageUrl));
  const st = doc.status || 'missing';
  const pillCls = ['valid', 'soon', 'ok', 'active'].includes(st) ? (hasPhoto ? 'o' : 'w') : st === 'pending' ? 'w' : 'x';
  const pillTxt = !hasPhoto && ['valid', 'soon', 'ok', 'active'].includes(st) ? L('Photo Needed', 'ಫೋಟೋ ಬೇಕು') : tr('st', st);
  const expStr = doc.expiry ? day(doc.expiry) : (st === 'missing' ? L('Not uploaded', 'ಅಪ್‌ಲೋಡ್ ಆಗಿಲ್ಲ') : '—');
  const holderLine = doc.holderType === 'owner'
    ? `<span class="ty b" style="color:var(--amber)">${L('Owner', 'ಮಾಲೀಕ')}: ${esc(doc.holderName || 'Vehicle Owner')}</span>`
    : `<span class="ty">${L('Issued to Driver', 'ಚಾಲಕರ ಹೆಸರಿನಲ್ಲಿ')}: ${esc(doc.holderName || '')}</span>`;
  return `<button type="button" class="flash-card" data-a="openDoc" data-d="${esc(driverId)}" data-k="${esc(doc.key)}"><div class="row bt wr" style="gap:.5rem"><b class="flash-title">${esc(title)}</b><span class="chip ${pillCls}">${esc(pillTxt)}</span></div><div class="flash-num ltr">${esc(doc.number || '—')}</div>${holderLine}<div class="row bt" style="gap:.5rem"><span class="ty">${L('Valid till', 'ಮಾನ್ಯತೆ')}: ${esc(expStr)}</span><span class="flash-open">${L('Open →', 'ತೆರೆಯಿರಿ →')}</span></div></button>`;
}
function docSectionsHtml(docsObj, driver, vehicle) {
  const all = Object.values(docsObj || {});
  const isTuid = !!(driver && (!driver.owns || (!driver.uid && driver.tuid)));
  if (!isTuid) {
    return `<div class="flash-grid">${all.map(dc => docFlashcard(dc, driver.id)).join('')}</div>`;
  }
  const drvDocs = all.filter(x => x.holderType !== 'owner');
  const ownDocs = all.filter(x => x.holderType === 'owner');
  const ownerName = (vehicle && vehicle.ownerName) || (driver && driver.ownerName) || 'Vehicle Owner';
  const ownerPhone = (vehicle && vehicle.ownerPhone) || (driver && driver.ownerPhone) || '';
  return `<div class="st"><div class="st0"><h4 class="h3">${L("Driver's Documents", 'ಚಾಲಕರ ದಾಖಲೆಗಳು')}</h4><span class="ty">${L('Issued to Driver', 'ಚಾಲಕರ ಹೆಸರಿನಲ್ಲಿ')}: <b>${esc(nm(driver))}</b></span></div><div class="flash-grid">${drvDocs.map(dc => docFlashcard(dc, driver.id)).join('')}</div><div class="st0" style="margin-top:.5rem"><h4 class="h3">${L("Vehicle Owner's Documents", 'ವಾಹನ ಮಾಲೀಕರ ದಾಖಲೆಗಳು')}</h4><span class="ty">${L('Registered Owner', 'ನೋಂದಾಯಿತ ಮಾಲೀಕರು')}: <b>${esc(ownerName)}</b>${ownerPhone ? ' · ' + esc(ownerPhone) : ''}</span></div><div class="flash-grid">${ownDocs.map(dc => docFlashcard(dc, driver.id)).join('')}</div></div>`;
}
function docPreviewCard(doc, driver, plate, opts) {
  opts = opts || {}; const masked = !!opts.masked, canUpload = !!opts.canUpload;
  if (!doc) return '';
  if (doc.imageUrl && /^(data:image\/|\/assets\/)/.test(doc.imageUrl)) {
    const maskBar = masked && doc.key === 'dl' ? `<div class="doc-mask-bar" aria-hidden="true">${L('DOB & Residential Address Masked (DPDP Act)', 'ಜನ್ಮ ದಿನಾಂಕ ಮತ್ತು ವಿಳಾಸ ಮರೆಯಾಗಿದೆ (DPDP)')}</div>` : '';
    const uploadCtrl = canUpload ? `<label class="btn s m" style="cursor:pointer;margin-top:.35rem">${ic('cam', 18)} ${L('Upload Real Photo (Replace)', 'ನೈಜ ಫೋಟೋ ಬದಲಿಸಿ')}<input type="file" accept="image/*" capture="environment" data-file="docQuick" data-k="${esc(doc.coreKey || doc.key)}" hidden></label>` : '';
    return `<div class="doc-photo-box"><div class="doc-mask-wrap"><img class="pcard-img" data-a="zoomDoc" src="${esc(doc.imageUrl)}" alt="${esc(doc.label)}">${maskBar}</div><span class="ty">${L('Tap photo to zoom in / out', 'ಜೂಮ್ ಮಾಡಲು ಫೋಟೋ ಒತ್ತಿ')}</span>${uploadCtrl}</div>`;
  }
  const st = doc.status || 'missing';
  const uploadCtrl = canUpload ? `<label class="btn s m" style="cursor:pointer;margin-top:.5rem">${ic('cam', 18)} ${L('Upload Real Document Photo', 'ನೈಜ ದಾಖಲೆ ಫೋಟೋ ಅಪ್‌ಲೋಡ್')}<input type="file" accept="image/*" capture="environment" data-file="docQuick" data-k="${esc(doc.coreKey || doc.key)}" hidden></label>` : '';
  return `<div class="doc-empty-frame"><b style="font-size:.95rem">${L('No photo uploaded — Upload real document', 'ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಆಗಿಲ್ಲ — ನೈಜ ದಾಖಲೆ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ')}</b><span class="ty">${esc(doc.label || '')}${plate ? ' · ' + esc(plate) : ''}${masked ? ' · ' + L('Address masked for privacy', 'ಗೌಪ್ಯತೆಗಾಗಿ ವಿಳಾಸ ಮರೆಯಾಗಿದೆ') : ''}</span>${st === 'missing' ? '' : `<span class="ty ltr">${esc(doc.number || '—')}</span>`}${uploadCtrl}</div>`;
}
const mark = () => $$('[data-a=say]').forEach(b => { b.innerHTML = ic(Voice.on ? 'stop' : 'say'); b.setAttribute('aria-pressed', Voice.on); });

/* ---------- small interface tools ---------- */
let toastT; function toast(m, bad) { let t = $('#toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); } t.textContent = m; t.className = bad ? 'x' : ''; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 4200); }
function qrSvg(text) { const q = qrcode(0, 'M'); q.addData(text); q.make(); const n = q.getModuleCount(); let p = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) p += `M${x} ${y}h1v1h-1z`; return `<svg viewBox="-1 -1 ${n + 2} ${n + 2}" shape-rendering="crispEdges" role="img" aria-label="QR"><path d="${p}" fill="#0A1B33"/></svg>`; }
const codeUrl = c => (window.claude ? PUBLIC_URL : /^https?:$/.test(location.protocol) ? location.origin + location.pathname : PUBLIC_URL) + '#v-' + c;
function shrink(file, max, q) { max = max || 900; q = typeof q === 'number' ? q : 0.75; return new Promise((ok, no) => { if (!file) return ok(null); if (!/^image\//.test(file.type)) return no({ key: 'bad' }); const i = new Image(), u = URL.createObjectURL(file); i.onload = () => { const k = Math.min(1, max / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = Math.round(i.width * k); c.height = Math.round(i.height * k); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', q)); }; i.onerror = () => no({ key: 'bad' }); i.src = u; }); }
function parseQrCode(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (s[0] === '{') {
    try { const j = JSON.parse(s); const v = j.plate || j.code || j.q || j.c || j.id; if (v) return String(v).trim(); } catch (e) { }
  }
  const hashM = /#v-([A-Za-z0-9-]+)/i.exec(s);
  if (hashM) return hashM[1].trim();
  if (/^https?:\/\//i.test(s) || s.includes('?')) {
    try {
      const qs = s.includes('?') ? s.slice(s.indexOf('?') + 1).split('#')[0] : '';
      const p = new URLSearchParams(qs);
      const v = p.get('plate') || p.get('q') || p.get('c') || p.get('code') || p.get('id');
      if (v) return v.trim();
    } catch (e) { }
  }
  const plateM = /KA[\s-]?\d{2}[\s-]?[A-Z]{1,2}[\s-]?\d{4}/i.exec(s);
  if (plateM) return plateM[0].toUpperCase().replace(/\s+/g, '-');
  return s;
}
async function readQr(file) {
  const i = new Image(), u = URL.createObjectURL(file);
  await new Promise((ok, no) => { i.onload = ok; i.onerror = () => no({ key: 'bad' }); i.src = u; });
  try {
    if (window.BarcodeDetector) {
      try {
        const bd = new BarcodeDetector({ formats: ['qr_code'] });
        const found = await bd.detect(i);
        if (found && found.length && found[0].rawValue) { URL.revokeObjectURL(u); return found[0].rawValue; }
      } catch (e) { }
    }
    for (const m of [1280, 900, 1600, 600]) {
      const k = Math.min(1, m / Math.max(i.width, i.height)), c = document.createElement('canvas');
      c.width = Math.round(i.width * k); c.height = Math.round(i.height * k);
      const g = c.getContext('2d'); g.drawImage(i, 0, 0, c.width, c.height);
      const r = window.jsQR && jsQR(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height, { inversionAttempts: 'attemptBoth' });
      if (r && r.data) { URL.revokeObjectURL(u); return r.data; }
    }
    return null;
  } finally { URL.revokeObjectURL(u); }
}
/* ---------- live camera: dual-engine BarcodeDetector + jsQR (attemptBoth). Nothing is saved or sent. ---------- */
const Cam = {
  st: null, el: null, t: null, raf: null,
  close() {
    if (this.raf) { cancelAnimationFrame(this.raf); this.raf = null; }
    if (this.t) { clearTimeout(this.t); this.t = null; }
    if (this.st) this.st.getTracks().forEach(t => t.stop());
    this.st = null;
    if (this.el) this.el.remove();
    this.el = null;
  },
  hit(raw) {
    const parsed = parseQrCode(raw);
    const f = this.cb;
    this.close();
    if (navigator.vibrate) try { navigator.vibrate(60); } catch (e) { }
    if (f) f(parsed);
  },
  async open(cb, ph) {
    this.close(); this.cb = cb; Voice.stop();
    const d = this.el = document.createElement('div');
    d.className = 'camw'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', L('Scan the QR', 'ಕ್ಯೂಆರ್ ಸ್ಕ್ಯಾನ್ ಮಾಡಿ'));
    d.innerHTML = `<div class="camb"><div class="row bt"><h2 class="h2">${L('Scan the QR', 'ಕ್ಯೂಆರ್ ಸ್ಕ್ಯಾನ್ ಮಾಡಿ')}</h2><button class="ib" data-c="x" aria-label="${L('Close', 'ಮುಚ್ಚಿ')}">${ic('x')}</button></div><div class="camv"><video playsinline muted autoplay></video><i></i><span class="live" hidden>${L('Camera is on', 'ಕ್ಯಾಮೆರಾ ಆನ್ ಆಗಿದೆ')}</span></div><p class="camt" role="status">${L('Opening the camera', 'ಕ್ಯಾಮೆರಾ ತೆರೆಯುತ್ತಿದೆ')}</p><div class="cama"><label class="btn s f" style="cursor:pointer;margin-bottom:.5rem">${ic('cam', 20)} ${L('Take Photo / Upload QR', 'ಫೋಟೋ ತೆಗೆಯಿರಿ / ಕ್ಯೂಆರ್ ಅಪ್‌ಲೋಡ್')}<input type="file" accept="image/*" capture="environment" hidden></label></div><label class="fl"><span>${L('Or type the number', 'ಅಥವಾ ಸಂಖ್ಯೆ ನಮೂದಿಸಿ')}</span><span class="row"><input class="in" id="camno" autocomplete="off" autocapitalize="characters" placeholder="${esc(ph || 'KA-14-ZY-1074')}"><button class="btn" data-c="no">${L('Check', 'ಪರಿಶೀಲಿಸಿ')}</button></span></label></div>`;
    document.body.append(d);
    const no = $('#camno', d), typed = () => no.value.trim() ? this.hit(no.value.trim()) : toast(errText({ key: 'needNo' }), 1);
    d.addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (b) b.dataset.c === 'x' ? this.close() : typed(); });
    d.addEventListener('keydown', e => { if (e.key === 'Escape') this.close(); if (e.key === 'Enter' && e.target === no) typed(); });
    d.addEventListener('change', async e => {
      const f = e.target.files && e.target.files[0]; if (!f) return; e.target.value = '';
      try {
        const c = await readQr(f);
        if (c) this.hit(c); else toast(L('No QR seen. Go closer and try again.', 'ಕ್ಯೂಆರ್ ಕಾಣಲಿಲ್ಲ. ಹತ್ತಿರದಿಂದ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.'), 1);
      } catch (x) { toast(errText(x), 1); }
    });
    const md = navigator.mediaDevices; if (!md || !md.getUserMedia) return this.fail(d);
    tabKeep.set('cam', { at: Date.now(), view: ui.view, sub: ui.sub, mode: ui.mode });
    let st;
    try {
      st = await md.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 }, advanced: [{ focusMode: 'continuous' }] }, audio: false });
    } catch (e) {
      try { st = await md.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }); }
      catch (e2) { return this.fail(d, e2 && e2.name); }
    }
    tabKeep.set('cam', null);
    if (this.el !== d) return st.getTracks().forEach(t => t.stop());
    this.st = st;
    const v = $('video', d); v.srcObject = st; v.setAttribute('playsinline', ''); v.muted = true;
    try { await v.play(); } catch (e) { }
    $('.live', d).hidden = false;
    $('.camt', d).textContent = L('Point the camera at the QR on the auto. It reads by itself.', 'ಆಟೋದಲ್ಲಿರುವ ಕ್ಯೂಆರ್ ಕಡೆ ಕ್ಯಾಮೆರಾ ಹಿಡಿಯಿರಿ. ತಾನಾಗಿ ಓದುತ್ತದೆ.');
    const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
    let bd = null;
    if (window.BarcodeDetector) { try { bd = new BarcodeDetector({ formats: ['qr_code'] }); } catch (e) { bd = null; } }
    let busy = false;
    const look1 = async () => {
      if (this.el !== d) return;
      if (!busy && v.videoWidth > 0 && v.videoHeight > 0) {
        busy = true;
        try {
          if (bd) {
            const res = await bd.detect(v);
            if (res && res.length && res[0].rawValue) return this.hit(res[0].rawValue);
          }
          c.width = v.videoWidth; c.height = v.videoHeight;
          g.drawImage(v, 0, 0, c.width, c.height);
          const imgData = g.getImageData(0, 0, c.width, c.height);
          const r = window.jsQR && jsQR(imgData.data, c.width, c.height, { inversionAttempts: 'attemptBoth' });
          if (r && r.data) return this.hit(r.data);
        } catch (e) { }
        busy = false;
      }
      this.t = setTimeout(() => { this.raf = requestAnimationFrame(look1); }, 150);
    };
    look1();
  },
  fail(d, why) {
    if (this.el !== d) return;
    $('.camv', d).hidden = true;
    $('.camt', d).textContent = why === 'NotFoundError'
      ? L('No camera was found on this device. Use "Take Photo / Upload QR" or type the number.', 'ಈ ಸಾಧನದಲ್ಲಿ ಕ್ಯಾಮೆರಾ ಇಲ್ಲ. ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ ಅಥವಾ ಸಂಖ್ಯೆ ನಮೂದಿಸಿ.')
      : L('Live camera is blocked here. Use "Take Photo / Upload QR" below or type the number.', 'ಇಲ್ಲಿ ಲೈವ್ ಕ್ಯಾಮೆರಾ ತಡೆಯಲಾಗಿದೆ. ಕೆಳಗಿನ ಫೋಟೋ ಬಟನ್ ಬಳಸಿ ಅಥವಾ ಸಂಖ್ಯೆ ನಮೂದಿಸಿ.');
  }
};
let saver = null; if (window.claude && claude.use) claude.use('downloads').then(d => { saver = d; }).catch(() => { });
async function saveFile(name, blob) { if (window.claude) { if (!saver) return toast(L('Downloads are not available in this view. Open the page in a browser.', 'ಇಲ್ಲಿ ಡೌನ್‌ಲೋಡ್ ಲಭ್ಯವಿಲ್ಲ. ಬ್ರೌಸರ್‌ನಲ್ಲಿ ತೆರೆಯಿರಿ.'), 1); try { await saver.save({ filename: name, data: blob }); } catch (e) { } return; } const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
const csv = (name, rows) => saveFile(name, new Blob(['\ufeff' + rows.map(r => r.map(c => { let s = String(c == null ? '' : c); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; }).join(',')).join('\r\n')], { type: 'text/csv' }));

/* A4 page drawn on a canvas, so Kannada prints correctly in the PDF */
async function pdfPage(name, draw) {
  try { await Promise.all([document.fonts.load('700 30px "Noto Sans Kannada"', 'ಕ'), document.fonts.load('400 30px "Noto Sans Kannada"', 'ಕ'), document.fonts.load('400 30px "Noto Sans Devanagari"', 'क'), document.fonts.load('400 30px "Noto Sans Arabic"', 'ا'), document.fonts.load('700 30px Inter')]); } catch (e) { }
  const c = document.createElement('canvas'); c.width = 1240; c.height = 1754; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 1240, 1754);
  const T = (s, x, y, size, w, col, max) => { g.font = `${w || 400} ${size}px Inter,"Noto Sans Kannada","Noto Sans Devanagari","Noto Sans Arabic",sans-serif`; g.fillStyle = col || '#0A1B33'; if (!max) { g.fillText(s, x, y); return y; } let line = ''; for (const wd of String(s).split(/\s+/)) { if (g.measureText(line + ' ' + wd).width > max && line) { g.fillText(line, x, y); y += size * 1.5; line = wd; } else line = line ? line + ' ' + wd : wd; } g.fillText(line, x, y); return y; };
  const img = src => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
  const svg = s => img('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" ')));
  await draw(g, T, img, svg); const { jsPDF } = window.jspdf, p = new jsPDF({ unit: 'pt', format: 'a4' }); p.addImage(c.toDataURL('image/jpeg', .9), 'JPEG', 0, 0, 595.28, 841.89); await saveFile(name, p.output('blob'));
}
async function nightVerifyPdf(d, v, officer, state) {
  const now = Date.now(), nowIso = new Date(now).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
  const certId = 'SMG-NV-2026-' + String(Math.abs(parseInt(Core.sha256(d.id + now).slice(0, 6), 16) % 9000) + 1000);
  const docs = Core.buildDocuments(state, d, now, false);
  const un = (state.challans || []).filter(c => c.driverId === d.id && c.status === 'unpaid');
  const offRow = (Core.offenderStats(state, now).drivers || []).find(x => x.driverId === d.id) || { totalOffences: un.length, strikes: un.length };
  const pm = Core.activePermit(state, d, now);
  const docsValid = ['dl', 'rc', 'permit', 'fc', 'puc', 'insurance'].every(k => docs[k] && ['valid', 'soon'].includes(docs[k].status));
  const cleared = d.status === 'approved' && docsValid && !!pm && offRow.strikes < 3;
  const isTuid = !d.owns || (!d.uid && !!d.tuid);
  const ownerStr = isTuid ? ((v && v.ownerName) || d.ownerName || 'Vehicle Owner') : d.name;

  await pdfPage(certId + '.pdf', async (g, T, img, svg) => {
    g.fillStyle = '#1B2B44'; g.fillRect(0, 0, 1240, 196);
    T('SHIVAMOGGA TRAFFIC POLICE', 72, 74, 40, 800, '#FFFFFF');
    T('PAYANA NIGHT VERIFICATION CERTIFICATE', 72, 124, 28, 700, '#D7DEE9');
    T('Certificate ID: ' + certId, 72, 166, 22, 600, '#FFFFFF');
    T('IST: ' + nowIso, 820, 166, 20, 500, '#D7DEE9');

    // Driver Identity Block
    g.fillStyle = '#F8F7F4'; g.fillRect(60, 232, 1120, 250);
    g.strokeStyle = '#D5D1C7'; g.lineWidth = 2; g.strokeRect(60, 232, 1120, 250);
    const pSrc = d.photo || d.photoUrl;
    const pImg = pSrc && await img(pSrc);
    if (pImg) { g.drawImage(pImg, 90, 260, 150, 190); g.strokeRect(90, 260, 150, 190); }
    else { g.fillStyle = '#E7E4DC'; g.fillRect(90, 260, 150, 190); T((d.name || 'DR').slice(0, 2).toUpperCase(), 132, 370, 52, 700, '#1A1A1A'); }

    T(d.name, 276, 294, 38, 800, '#1A1A1A');
    T(isTuid ? `TUID · Rented Auto (Owner: ${ownerStr})` : 'UID · Owner-Driver', 276, 336, 24, 700, '#5C5C5C');
    T('ID: ' + (Core.idCode(d) || '-') + '   ·   SMG: ' + (d.smg || '-'), 276, 378, 24, 600, '#1A1A1A');
    T('Vehicle Reg No: ' + (v ? v.plate : '-') + '   ·   Mobile: ' + (d.phone || '-'), 276, 420, 24, 600, '#1A1A1A');
    T('Model: ' + (v ? v.model : '-'), 276, 458, 21, 500, '#5C5C5C');

    const q = await svg(qrSvg(codeUrl(Core.idCode(d) || d.id)));
    if (q) g.drawImage(q, 990, 272, 160, 160);

    // Verification Checklist Table
    T('VERIFICATION CHECKLIST', 60, 540, 24, 800, '#1B2B44');
    const rows = [
      ['Night Duty Window', '22:00 – 05:30 IST'],
      ['Active Night Permit', pm ? `VALID (${pm.from} to ${pm.to})` : 'NOT ISSUED / EXPIRED'],
      ['Driving Licence (DL)', docs.dl ? `${docs.dl.status.toUpperCase()} (${docs.dl.number || '-'})` : 'MISSING'],
      ['RC / Permit / FC / PUC / Ins.', ['rc', 'permit', 'fc', 'puc', 'insurance'].map(k => `${k.toUpperCase()}: ${docs[k] ? docs[k].status.toUpperCase() : 'N/A'}`).join('  |  ')],
      ['Pending Challans', `${un.length} unpaid (₹${un.reduce((a, c) => a + c.amount, 0)})`],
      ['Offence Strike Count', `${Math.min(3, offRow.strikes || 0)} / 3 (${offRow.totalOffences || 0} total offences)`]
    ];
    let y = 570;
    rows.forEach(([k, val]) => {
      g.fillStyle = '#FFFFFF'; g.fillRect(60, y, 1120, 68);
      g.strokeStyle = '#E5E3DC'; g.lineWidth = 1.5; g.strokeRect(60, y, 1120, 68);
      T(k, 84, y + 42, 23, 700, '#5C5C5C');
      T(val, 420, y + 42, 22, 700, '#1A1A1A', 730);
      y += 68;
    });

    // Final Verdict Stamp
    const vy = y + 60;
    g.fillStyle = cleared ? '#EAF3EE' : '#FAECEC';
    g.strokeStyle = cleared ? '#0F5F42' : '#A6261E';
    g.lineWidth = 4; g.fillRect(60, vy, 1120, 112); g.strokeRect(60, vy, 1120, 112);
    T(cleared ? 'CLEARED FOR NIGHT OPERATION' : 'RESTRICTED / ACTION REQUIRED', 100, vy + 68, 40, 800, cleared ? '#0F5F42' : '#A6261E');

    // Verifying Officer Block
    const oy = vy + 185;
    T('VERIFYING TRAFFIC POLICE OFFICER', 60, oy, 20, 700, '#5C5C5C');
    T(`${officer ? officer.name : 'Traffic Officer'}  ·  Badge: ${officer ? officer.id : 'SMG-TP-101'}  ·  Station: ${officer ? officer.station : 'East'}, Shivamogga`, 60, oy + 42, 24, 700, '#1A1A1A');
    g.strokeStyle = '#1A1A1A'; g.lineWidth = 2; g.beginPath(); g.moveTo(60, oy + 128); g.lineTo(420, oy + 128); g.stroke();
    T('Digital Verification Signature', 60, oy + 158, 19, 600, '#5C5C5C');
    T('Payana · Shivamogga Traffic Police (KA-14) · Official Verification Record', 60, 1690, 20, 500, '#5C5C5C');
  });
}
async function permitPdf(x, d, v, off) {
  await pdfPage(x.no + '.pdf', async (g, T, img, svg) => {
    g.fillStyle = '#0B2E63'; g.fillRect(0, 0, 1240, 190); T('Night duty permit', 80, 95, 52, 800, '#fff'); T('ರಾತ್ರಿ ಕರ್ತವ್ಯ ಪರವಾನಗಿ', 80, 150, 34, 600, '#C4CCDA'); T(x.no, 860, 110, 36, 800, '#fff');
    g.fillStyle = '#E9EEF7'; g.fillRect(0, 190, 1240, 54); T('Official Payana digital permit record. Verify live status via QR.', 80, 226, 24, 600, '#0B2E63');
    const rows = [['Driver', 'ಚಾಲಕ', d.name + (d.kn ? '  ' + d.kn : '')], ['SMG number', 'ಎಸ್‌ಎಂಜಿ ಸಂಖ್ಯೆ', d.smg || ''], ['ID', 'ಐಡಿ', Core.idCode(d)], ['Auto', 'ಆಟೋ', v ? v.plate + ', ' + v.model : ''], ['Valid from', 'ಆರಂಭ', x.from], ['Valid to', 'ಅಂತ್ಯ', x.to], ['Hours', 'ಸಮಯ', x.hours], ['Area', 'ಪ್ರದೇಶ', x.area || 'Shivamogga city'], ['Approved by', 'ಅನುಮೋದಿಸಿದವರು', (x.by || '') + (x.decidedAt ? ', ' + Core.dateStr(x.decidedAt) + ' ' + Core.hm(x.decidedAt) : '')]]; let y = 330;
    rows.forEach(r => { T(r[0], 80, y, 26, 600, '#56647A'); T(r[1], 80, y + 32, 21, 400, '#56647A'); const e = T(r[2], 330, y + 12, 30, 700, '#0A1B33', 480); y = Math.max(y + 90, e + 74); });
    const q = await svg(qrSvg(codeUrl(x.code || x.id))); if (q) g.drawImage(q, 860, 300, 300, 300); T('Scan to check live status', 870, 640, 23, 600); T('ಸ್ಥಿತಿ ನೋಡಲು ಸ್ಕ್ಯಾನ್ ಮಾಡಿ', 880, 674, 22, 400); T(x.code || '', 905, 722, 30, 800);
    T('Conditions', 80, 1210, 30, 800); let z = 1258; ['Charge only the approved fare. Night rate applies in the hours above.', 'Carry the licence, badge, RC, FC, insurance, permit and PUC.', 'This permit is for this driver with this auto only. It stops if the auto changes.', 'Unpaid challans beyond the limit stop renewal.'].forEach((s, i) => { z = T((i + 1) + '. ' + s, 80, z, 25, 400, '#2B3A52', 1060) + 42; });
    if (x.sign) { T('Applicant signature', 80, 1480, 23, 600, '#56647A'); const si = x.sign.img && await img(x.sign.img); if (si) g.drawImage(si, 80, 1494, 300, 100); else T(d.name + ' (OTP confirmed)', 80, 1534, 27, 700); }
    T('Check value: ' + (x.hash || ''), 80, 1660, 22, 400, '#56647A'); T('If the QR status differs from this paper, the QR status is right.', 80, 1696, 22, 600, '#56647A');
  });
}

/* ---------- map: the real streets of Shivamogga, redrawn from OpenStreetMap in a plain style. Kept with the app, so it works without internet ---------- */
const SHORT = { rly: ['Railway Station', 'ರೈಲ್ವೆ ನಿಲ್ದಾಣ'], ksr: ['KSRTC Bus Stand', 'ಕೆಎಸ್‌ಆರ್‌ಟಿಸಿ'], pvt: ['Private Bus Stand', 'ಖಾಸಗಿ ಬಸ್ ನಿಲ್ದಾಣ'], shi: ['Shivappa Nayaka Circle', 'ಶಿವಪ್ಪ ನಾಯಕ ವೃತ್ತ'], ame: ['City Centre Mall', 'ಸಿಟಿ ಸೆಂಟರ್ ಮಾಲ್'], mcg: ['McGann Hospital', 'ಮೆಗ್ಗಾನ್ ಆಸ್ಪತ್ರೆ'], amb: ['Ambedkar Circle', 'ಅಂಬೇಡ್ಕರ್ ವೃತ್ತ'], ush: ['Usha Circle', 'ಉಷಾ ವೃತ್ತ'], cho: ['Police Chowki', 'ಪೊಲೀಸ್ ಚೌಕಿ'], gpl: ['Gopala', 'ಗೋಪಾಳ'], sme: ['Vidya Nagar', 'ವಿದ್ಯಾನಗರ'], sah: ['Sahyadri College', 'ಸಹ್ಯಾದ್ರಿ ಕಾಲೇಜು'], jnn: ['JNN College', 'ಜೆಎನ್‌ಎನ್ ಕಾಲೇಜು'], kot: ['Kote Road', 'ಕೋಟೆ ರಸ್ತೆ'], pes: ['PESITM College', 'ಪಿಇಎಸ್‌ಐಟಿಎಂ'], vin: ['Vinoba Nagar', 'ವಿನೋಬ ನಗರ'], bhr: ['B.H. Road', 'ಬಿ.ಎಚ್. ರಸ್ತೆ'] };
const sn = s => s ? (SHORT[s.id] ? L(...SHORT[s.id]) : nm(s)) : '';
const AUTO = c => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC.auto}</svg>`;
const Maps = {
  m: {},
  mount(el, key, draw) {
    let o = this.m[key];
    if (!o) {
      const div = document.createElement('div'); el.append(div); const map = L_.map(div, { zoomControl: true, minZoom: 11, maxZoom: 19, zoomSnap: .25, attributionControl: true });
      o = this.m[key] = { div, map, g: L_.layerGroup(), names: L_.layerGroup() }; map.attributionControl.setPrefix('');
      L_.tileLayer('/api/tiles/{z}/{x}/{y}', { maxZoom: 19, tileSize: 256, keepBuffer: 3, attribution: 'Powered by <a href="https://www.geoapify.com/" target="_blank" rel="noopener">Geoapify</a> | <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>' }).addTo(map);
      const z = () => { const n = map.getZoom(); div.dataset.z = n < 13.25 ? 1 : n < 14.75 ? 2 : n < 15.75 ? 3 : 4; if (o.redraw) o.redraw(); }; map.on('zoomend', z); o.g.addTo(map); map.setView([13.9299, 75.5681], 15.5, { animate: false }); z();
    } else el.append(o.div);
    o.lang = LANG;
    o.map.invalidateSize(false); o.redraw = null; o.g.clearLayers(); draw(o); return o;
  },
  dot(cls, name, left) { return L_.divIcon({ className: '', html: `<div class="dot ${cls}"></div>${name ? `<span class="dname ${left ? 'l' : ''}">${esc(name)}</span>` : ''}`, iconSize: [20, 20], iconAnchor: [10, 10] }); },
  car() { return L_.divIcon({ className: 'av', html: `<div class="car">${AUTO('#fff')}</div>`, iconSize: [40, 40], iconAnchor: [20, 20] }); },
  /* corners are rounded for drawing only; the distance uses the real line */
  soft(p) { for (let n = 0; n < 2; n++) { const q = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const a = p[i], c = p[i + 1]; q.push([a[0] * .75 + c[0] * .25, a[1] * .75 + c[1] * .25], [a[0] * .25 + c[0] * .75, a[1] * .25 + c[1] * .75]); } q.push(p[p.length - 1]); p = q; } return p; },
  line(o, path) { path = this.soft(path); L_.polyline(path, { color: '#fff', weight: 9, opacity: 1 }).addTo(o.g); L_.polyline(path, { color: '#0B2E63', weight: 5 }).addTo(o.g); },
  /* spots with the number of autos marked there; spots that would overlap are joined until you zoom in */
  spots(o, sel, onPick) {
    const paint = () => {
      o.sp.clearLayers(); const c = counts(), G = [];
      Store.V.stands.map(s => ({ s, n: s.open ? c[s.id] || 0 : 0, p: o.map.latLngToLayerPoint([s.lat, s.lon]) })).sort((a, b) => (b.s.id === sel) - (a.s.id === sel) || b.n - a.n).forEach(x => { const g = G.find(y => Math.abs(y.p.x - x.p.x) < 50 && Math.abs(y.p.y - x.p.y) < 34); g && x.s.id !== sel ? (g.n += x.n, g.more.push(x.s)) : G.push(Object.assign(x, { more: [] })); });
      G.forEach(x => {
        const on = x.s.id === sel, m = L_.marker([x.s.lat, x.s.lon], { zIndexOffset: on ? 2000 : x.n * 20, title: nm(x.s) + (x.s.virtual ? ' (Virtual)' : '') + ': ' + x.n, icon: L_.divIcon({ className: '', iconSize: [0, 0], html: `<div class="sp ${on ? 'on' : ''} ${x.n ? '' : 'z'} ${x.s.virtual ? 'virt' : ''}"><b>${AUTO(x.n || on ? '#fff' : '#56647A')}<i>${x.s.open ? x.n : '×'}</i></b><span>${esc(sn(x.s))}${x.s.virtual ? ' · V' : ''}${x.more.length ? ' +' + x.more.length : ''}</span></div>` }) });
        if (onPick) m.on('click', () => x.more.length && o.map.getZoom() < 16 ? o.map.setView([x.s.lat, x.s.lon], 16.5) : onPick(x.s)); m.addTo(o.sp);
      });
    };
    o.sp = L_.layerGroup().addTo(o.g); o.redraw = paint; paint();
  },
  fit(o, pts, z) { o.map.fitBounds(L_.latLngBounds(pts), { paddingTopLeft: [48, 56], paddingBottomRight: [48, 60], maxZoom: z || 16, animate: false }); },
  along(path, f) { if (!path || !path.length) return null; const seg = []; let t = 0; for (let i = 1; i < path.length; i++) { const d = Core.crow(path[i - 1], path[i]); seg.push(d); t += d; } let x = Math.max(0, Math.min(1, f)) * t; for (let i = 0; i < seg.length; i++) { if (x <= seg[i]) { const k = seg[i] ? x / seg[i] : 0, a = path[i], b = path[i + 1]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; } x -= seg[i]; } return path[path.length - 1]; }
};
