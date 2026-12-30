/* First page, side menu, how-to popup, local cases, fare check, auto check and sign up. */
'use strict';
const ui = { view: 'login', hist: [], tab: {}, f: {}, sheet: null, otp: null, res: null };
const A = {}; let SAY = '';
const F = (id, d) => id in ui.f ? ui.f[id] : d == null ? '' : d;
const inp = (id, label, o) => { o = o || {}; const v = F(id, o.val), at = `class="in ${o.cls || ''} ${o.err ? 'in-err' : ''}" id="${id}" data-f="${id}" ${o.at || ''}`; return `<label class="fl">${label ? `<span>${esc(label)}</span>` : ''}${o.opts ? `<select ${at}>${o.opts.map(([k, t]) => `<option value="${esc(k)}" ${String(v) === String(k) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>` : o.area ? `<textarea ${at} ${o.rows ? `rows="${o.rows}"` : ''} placeholder="${esc(o.ph || '')}">${esc(v)}</textarea>` : `<input ${at} type="${o.type || 'text'}" value="${esc(v)}" placeholder="${esc(o.ph || '')}" autocomplete="off">`}${o.err ? `<span class="ferr" role="alert" id="${id}_err">${esc(o.err)}</span>` : ''}${o.hint ? `<span class="ty" style="font-weight:400">${esc(o.hint)}</span>` : ''}</label>`; };
const btn = (a, t, c, x) => `<button class="btn ${c || ''}" data-a="${a}" ${x || ''}>${t}</button>`;
const seg = (a, cur, opts) => `<div class="seg" role="group">${opts.map(([k, t]) => `<button data-a="${a}" data-v="${k}" aria-pressed="${String(cur) === String(k)}">${t}</button>`).join('')}</div>`;
const fileBtn = (a, t, x) => `<label class="btn s m" style="cursor:pointer">${ic('cam', 20)} ${esc(t)}<input type="file" accept="image/*" data-file="${a}" ${x || ''} hidden></label>`;

/* Reported events in Shivamogga, each with its source, and the part of this app that answers it */
const CASES = [
  { d: '15 Dec 2026', k: '15 ಡಿಸೆಂ 2026', t: ['Drivers protest: too many autos, bike taxis cutting income', 'ಚಾಲಕರ ಪ್ರತಿಭಟನೆ: ಆಟೋ ಹೆಚ್ಚಳ, ಬೈಕ್ ಟ್ಯಾಕ್ಸಿಯಿಂದ ದುಡಿಮೆಗೆ ಹೊಡೆತ'], b: ['The auto drivers\' association went to the RTO office asking for a stop on new permits and on two-wheeler taxis.', 'ಹೊಸ ಪರ್ಮಿಟ್ ಮತ್ತು ದ್ವಿಚಕ್ರ ಟ್ಯಾಕ್ಸಿ ನಿಲ್ಲಿಸುವಂತೆ ಆಟೋ ಚಾಲಕರ ಸಂಘ ಆರ್‌ಟಿಒ ಕಚೇರಿ ಎದುರು ಪ್ರತಿಭಟಿಸಿತು.'], f: ['Only registered autos appear here, drivers keep the full fare, and the police see which stands have too many or too few autos.', 'ಇಲ್ಲಿ ನೋಂದಾಯಿತ ಆಟೋ ಮಾತ್ರ. ಪೂರ್ಣ ಬಾಡಿಗೆ ಚಾಲಕರಿಗೆ. ಯಾವ ನಿಲ್ದಾಣದಲ್ಲಿ ಆಟೋ ಹೆಚ್ಚು ಅಥವಾ ಕಡಿಮೆ ಎಂದು ಪೊಲೀಸರಿಗೆ ಕಾಣುತ್ತದೆ.'], s: ['Asianet Suvarna News', 'https://kannada.asianetnews.com/karnataka-districts/shivamogga-auto-drivers-protest-at-rto-office-demand-ban-on-rapido-and-new-auto-permits-sat/articleshow-gg18vqt'], go: ['tryStands', 'See stand demand', 'ನಿಲ್ದಾಣ ಬೇಡಿಕೆ ನೋಡಿ'] },
  { d: '5 Dec 2026', k: '5 ಡಿಸೆಂ 2026', t: ['A bag worth about ₹5 lakh left in an auto', 'ಆಟೋದಲ್ಲಿ ಉಳಿದ ಸುಮಾರು ₹5 ಲಕ್ಷ ಮೌಲ್ಯದ ಬ್ಯಾಗ್'], b: ['A passenger from the railway station forgot it. The driver handed it back in front of the police.', 'ರೈಲ್ವೆ ನಿಲ್ದಾಣದಿಂದ ಬಂದ ಪ್ರಯಾಣಿಕರು ಮರೆತಿದ್ದರು. ಚಾಲಕರು ಪೊಲೀಸರ ಸಮ್ಮುಖದಲ್ಲಿ ಹಿಂತಿರುಗಿಸಿದರು.'], f: ['Every ride keeps the auto\'s number. One tap in ride history alerts that driver, and honest returns show on the driver\'s card.', 'ಪ್ರತಿ ಸವಾರಿಯಲ್ಲಿ ಆಟೋ ಸಂಖ್ಯೆ ಉಳಿಯುತ್ತದೆ. ಒಂದೇ ಸ್ಪರ್ಶದಲ್ಲಿ ಆ ಚಾಲಕರಿಗೆ ಸೂಚನೆ. ಪ್ರಾಮಾಣಿಕತೆ ಚಾಲಕರ ಕಾರ್ಡ್‌ನಲ್ಲಿ ಕಾಣುತ್ತದೆ.'], s: ['Suddi Live', 'https://www.suddilive.in/2026/12/shivamogga-auto-driver-returns-5-lakh-valuables.html'], go: ['tryRides', 'Open ride history', 'ಸವಾರಿ ಇತಿಹಾಸ ತೆರೆಯಿರಿ'] },
  { d: '6 Nov 2026', k: '6 ನವೆಂ 2026', t: ['RTO gives 10 days to fit meters', 'ಮೀಟರ್ ಅಳವಡಿಸಲು ಆರ್‌ಟಿಒ 10 ದಿನ ಗಡುವು'], b: ['The order followed many public complaints about high fares. A helpline, 8277983404, was announced.', 'ದುಬಾರಿ ಬಾಡಿಗೆ ಬಗ್ಗೆ ಹಲವು ದೂರುಗಳ ನಂತರ ಆದೇಶ. ಸಹಾಯವಾಣಿ 8277983404 ಪ್ರಕಟಿಸಲಾಯಿತು.'], f: ['The approved fare is shown before the ride, line by line, with no surge. "Meter not used" is a ready complaint type.', 'ಪ್ರಯಾಣಕ್ಕೆ ಮೊದಲೇ ನಿಗದಿತ ದರ ವಿವರವಾಗಿ ಕಾಣುತ್ತದೆ. ಬೇಡಿಕೆ ಆಧಾರಿತ ಏರಿಕೆ ಇಲ್ಲ. "ಮೀಟರ್ ಬಳಸಿಲ್ಲ" ದೂರು ಸಿದ್ಧವಿದೆ.'], s: ['Suddi Live', 'https://www.suddilive.in/2026/11/shivamogga-auto-rickshaw-meter-compulsory-rto-notice.html'], go: ['tryFare', 'Check a fare', 'ದರ ಪರಿಶೀಲಿಸಿ'] },
  { d: '30 Sep 2026', k: '30 ಸೆಪ್ಟೆಂ 2026', t: ['4:30 am police check at the railway station', 'ರೈಲ್ವೆ ನಿಲ್ದಾಣದಲ್ಲಿ ಬೆಳಗಿನ ಜಾವ 4:30ಕ್ಕೆ ತಪಾಸಣೆ'], b: ['Traffic police went there because drivers were reported asking for more than the prepaid ticket.', 'ಪ್ರೀ-ಪೇಯ್ಡ್ ಟಿಕೆಟ್‌ಗಿಂತ ಹೆಚ್ಚು ಕೇಳುತ್ತಿದ್ದ ದೂರಿನ ಮೇಲೆ ಸಂಚಾರ ಪೊಲೀಸರು ತಪಾಸಣೆ ನಡೆಸಿದರು.'], f: ['One scan shows an officer the driver, documents, challans and night permit, and records the check.', 'ಒಂದೇ ಸ್ಕ್ಯಾನ್‌ನಲ್ಲಿ ಚಾಲಕ, ದಾಖಲೆ, ಚಲನ್ ಮತ್ತು ರಾತ್ರಿ ಪರವಾನಗಿ ಕಾಣುತ್ತದೆ. ತಪಾಸಣೆ ದಾಖಲಾಗುತ್ತದೆ.'], s: ['Suddi Live', 'https://www.suddilive.in/2026/09/shivamogga-railway-station-prepaid-auto-police-checking.html'], go: ['tryInspect', 'Try an inspection', 'ತಪಾಸಣೆ ಪ್ರಯತ್ನಿಸಿ'] },
  { d: '12 Sep 2026', k: '12 ಸೆಪ್ಟೆಂ 2026', t: ['Reckless auto near Ayanur Gate', 'ಆಯನೂರು ಗೇಟ್ ಬಳಿ ಅಪಾಯಕಾರಿ ಆಟೋ ಚಾಲನೆ'], b: ['A member of the public called the control room and the West traffic station booked the driver.', 'ಸಾರ್ವಜನಿಕರ ಕರೆ ಮೇರೆಗೆ ಪಶ್ಚಿಮ ಸಂಚಾರ ಠಾಣೆಯಲ್ಲಿ ಪ್ರಕರಣ ದಾಖಲಾಯಿತು.'], f: ['Anyone can report an auto by its plate, without an account. Unsafe driving goes to the top of the list.', 'ಖಾತೆ ಇಲ್ಲದೆಯೂ ನಂಬರ್ ಪ್ಲೇಟ್ ಮೂಲಕ ದೂರು ನೀಡಬಹುದು. ಅಪಾಯಕಾರಿ ಚಾಲನೆಗೆ ಮೊದಲ ಆದ್ಯತೆ.'], s: ['Suddi Live', 'https://www.suddilive.in/2026/09/ayanur-gate-dangerous-auto-driving-shivamogga-traffic-police-case.html'], go: ['report', 'Report an auto', 'ಆಟೋ ಬಗ್ಗೆ ದೂರು'] },
  { d: '21 Aug 2026', k: '21 ಆಗ 2026', t: ['Driver asked ₹40 above the prepaid ticket', 'ಪ್ರೀ-ಪೇಯ್ಡ್ ಟಿಕೆಟ್‌ಗಿಂತ ₹40 ಹೆಚ್ಚು ಕೇಳಿದ ಚಾಲಕ'], b: ['After the passenger complained, the auto was seized and a case was filed for breaking permit conditions.', 'ಪ್ರಯಾಣಿಕರ ದೂರಿನ ನಂತರ ಆಟೋ ವಶಕ್ಕೆ. ಪರ್ಮಿಟ್ ನಿಯಮ ಉಲ್ಲಂಘನೆ ಪ್ರಕರಣ ದಾಖಲು.'], f: ['"Charged more?" fills in the ride, the auto and the approved fare, and works out the extra amount.', '"ಹೆಚ್ಚು ಕೇಳಿದರೇ?" ಒತ್ತಿದರೆ ಸವಾರಿ, ಆಟೋ, ನಿಗದಿತ ದರ ತಾನಾಗಿ ತುಂಬಿ ಹೆಚ್ಚುವರಿ ಹಣ ಲೆಕ್ಕವಾಗುತ್ತದೆ.'], s: ['Shivamogga Live', 'https://shivamoggalive.com/crime-dairy/auto-driver-booked-for-demanding-extra-money/'], go: ['tryRides', 'Try "Charged more?"', '"ಹೆಚ್ಚು ಕೇಳಿದರೇ?" ನೋಡಿ'] },
  { d: '19 Aug 2026', k: '19 ಆಗ 2026', t: ['Action on about 16 drivers over meters', 'ಮೀಟರ್ ಬಳಸದ ಸುಮಾರು 16 ಚಾಲಕರ ಮೇಲೆ ಕ್ರಮ'], b: ['They had refused the meter or asked for more than it showed.', 'ಮೀಟರ್ ಬಳಸಲು ನಿರಾಕರಿಸಿದರು ಅಥವಾ ಹೆಚ್ಚು ಹಣ ಕೇಳಿದರು.'], f: ['Two or more similar complaints in 30 days mark the driver as a repeat case for the officer.', '30 ದಿನಗಳಲ್ಲಿ ಒಂದೇ ರೀತಿಯ ಎರಡು ದೂರು ಬಂದರೆ ಪುನರಾವರ್ತಿತ ಪ್ರಕರಣ ಎಂದು ಅಧಿಕಾರಿಗೆ ತಿಳಿಯುತ್ತದೆ.'], s: ['Malenadu Today', 'https://malenadutoday.com/action-against-16-auto-drivers-for-meter-violations-in-shivamogga/'], go: ['tryCases', 'See repeat cases', 'ಪುನರಾವರ್ತಿತ ಪ್ರಕರಣ ನೋಡಿ'] },
  { d: '17 Aug 2026', k: '17 ಆಗ 2026', t: ['70 autos seized in one day', 'ಒಂದೇ ದಿನ 70 ಆಟೋ ವಶ'], b: ['Papers had lapsed or rules were broken. Autos without a valid fitness certificate were handed to the RTO.', 'ದಾಖಲೆಗಳ ಅವಧಿ ಮುಗಿದಿತ್ತು ಅಥವಾ ನಿಯಮ ಉಲ್ಲಂಘನೆಯಾಗಿತ್ತು. ಎಫ್‌ಸಿ ಇಲ್ಲದ ಆಟೋಗಳನ್ನು ಆರ್‌ಟಿಒಗೆ ಹಸ್ತಾಂತರಿಸಲಾಯಿತು.'], f: ['Drivers get a reminder 30 days before any document ends. An auto with a lapsed document cannot be booked.', 'ದಾಖಲೆ ಮುಗಿಯುವ 30 ದಿನ ಮೊದಲೇ ಚಾಲಕರಿಗೆ ನೆನಪು. ಅವಧಿ ಮುಗಿದ ಆಟೋ ಬುಕ್ ಆಗುವುದಿಲ್ಲ.'], s: ['Malenadu Today', 'https://malenadutoday.com/70-auto-rickshaws-seized-during-police-and-rto-inspection-in-shivamogga/'], go: ['tryDocs', 'See document status', 'ದಾಖಲೆ ಸ್ಥಿತಿ ನೋಡಿ'] },
  { d: 'Nov 2025', k: 'ನವೆಂ 2025', t: ['₹15 extra, traced and refunded', '₹15 ಹೆಚ್ಚು ವಸೂಲಿ, ಪತ್ತೆ ಮಾಡಿ ಮರಳಿಸಿದ ಪೊಲೀಸರು'], b: ['East traffic police found the driver, returned the money to the passenger and fined him.', 'ಪೂರ್ವ ಸಂಚಾರ ಪೊಲೀಸರು ಚಾಲಕನನ್ನು ಪತ್ತೆ ಮಾಡಿ ಹಣ ಮರಳಿಸಿ ದಂಡ ವಿಧಿಸಿದರು.'], f: ['No tracing needed: the complaint already names the driver. The refund is recorded when the case closes.', 'ಪತ್ತೆ ಮಾಡುವ ಅಗತ್ಯವಿಲ್ಲ. ದೂರಿನಲ್ಲೇ ಚಾಲಕರ ವಿವರ ಇರುತ್ತದೆ. ಮರುಪಾವತಿ ದಾಖಲಾಗುತ್ತದೆ.'], s: ['Shivamogga Live', 'https://shivamoggalive.com/news/shivamogga-city/traffic-police-fined-auto-driver/'], go: ['tryCases', 'See the case desk', 'ಪ್ರಕರಣ ವಿಭಾಗ ನೋಡಿ'] },
  { d: 'Oct 2025', k: 'ಅಕ್ಟೋ 2025', t: ['Prepaid counters open 4 am to 11 pm', 'ಪ್ರೀ-ಪೇಯ್ಡ್ ಕೌಂಟರ್ ಬೆಳಗ್ಗೆ 4ರಿಂದ ರಾತ್ರಿ 11ರವರೆಗೆ'], b: ['The railway station counter began with these hours, so there was no counter between 11 pm and 4 am.', 'ರೈಲ್ವೆ ನಿಲ್ದಾಣದ ಕೌಂಟರ್ ಈ ಸಮಯದಲ್ಲಿ ಆರಂಭವಾಯಿತು. ರಾತ್ರಿ 11ರಿಂದ 4ರವರೆಗೆ ಕೌಂಟರ್ ಇರಲಿಲ್ಲ.'], f: ['Booking stays open all night, and only autos with an active night permit are shown.', 'ರಾತ್ರಿಯಿಡೀ ಬುಕಿಂಗ್ ಲಭ್ಯ. ರಾತ್ರಿ ಪರವಾನಗಿ ಇರುವ ಆಟೋ ಮಾತ್ರ ಕಾಣುತ್ತದೆ.'], s: ['Shivamogga Live', 'https://shivamoggalive.com/news/shivamogga-city/pre-paid-auto-in-shimoga-railway-station/'], go: ['tryNight', 'See it at 11:30 pm', 'ರಾತ್ರಿ 11:30ಕ್ಕೆ ನೋಡಿ'] }
];

/* ---------- frame: navy side menu on a wide screen, tabs at the bottom on a phone ---------- */
const roleHome = () => ({ passenger: 'ride', driver: 'drive', officer: 'police', admin: 'police' }[Store.actor.role] || 'login');
const counts = () => { const c = {}; Store.V.cards.forEach(x => { if (!x.why) c[x.standId] = (c[x.standId] || 0) + 1; }); return c; };
function drawStands(o, sel, onPick) { Maps.spots(o, sel, onPick); }
const unread = () => Store.V.me ? (Store.V.notes || []).filter(n => !(n.read || []).includes(Store.actor.id)).length : 0;
const myName = () => { const m = Store.V.me; return !m ? '' : m.id && /^SMG-/.test(m.id) ? nm({ en: m.name }) : nm(m); };
const roleName = () => ({ passenger: L('Passenger', 'ಪ್ರಯಾಣಿಕರು'), driver: L('Auto driver', 'ಆಟೋ ಚಾಲಕರು'), officer: L('Traffic officer', 'ಸಂಚಾರ ಅಧಿಕಾರಿ'), admin: L('Administrator', 'ಆಡಳಿತಾಧಿಕಾರಿ') }[Store.actor.role] || '');
const initials = () => (myName().replace(/\(.*\)/, '').split(/\s+/).filter(Boolean).slice(0, 2).map(x => [...x][0]).join('') || '•').toUpperCase();
const langName = () => LANGS.find(x => x[0] === LANG)[1];
const tools = () => `${Store.V.me ? `<button class="ib" data-a="notes" aria-label="${L('Messages', 'ಸಂದೇಶಗಳು')}">${ic('bell')}${unread() ? `<span class="n">${unread()}</span>` : ''}</button>` : ''}<button class="ib" data-a="say" aria-label="${L('Read this page aloud', 'ಈ ಪುಟ ಓದಿ ಹೇಳಿ')}">${ic(Voice.on ? 'stop' : 'say')}</button><button class="lang" data-a="langs" aria-label="${L('Language and text size', 'ಭಾಷೆ ಮತ್ತು ಅಕ್ಷರ ಗಾತ್ರ')}">${ic('globe', 18)}<span>${langName()}</span></button><button class="ib gearb" data-a="go" data-v="settings" aria-label="${L('Settings', 'ಸೆಟ್ಟಿಂಗ್ಸ್')}">${ic('gear')}</button>`;
/* key, icon, label, shown on the phone's bottom row, red number */
const LOCAL = () => ['local', 'news', L('Shivamogga', 'ಶಿವಮೊಗ್ಗ')];
function NAV() {
  const r = Store.actor.role; if (!Store.V.me) return null;
  if (r === 'passenger') return { main: ['book', 'auto', L('Book an auto', 'ಆಟೋ ಬುಕ್ ಮಾಡಿ')], items: [['book', 'home', L('Home', 'ಮುಖಪುಟ')], ['rides', 'clock', L('Rides', 'ಸವಾರಿ')], ['pcheck', 'qr', L('Check', 'ಪರಿಶೀಲನೆ')], ['pcases', 'flag', L('Complaints', 'ದೂರು')], LOCAL()] };
  if (r === 'driver') return Store.V.me.status === 'pending' || Store.V.me.status === 'rejected' ? { items: [['dhome', 'home', L('Home', 'ಮುಖಪುಟ')], LOCAL()] } : { main: ['dhome', 'pin', L('Mark my spot', 'ನನ್ನ ಸ್ಥಳ ಗುರುತಿಸಿ')], items: [['dhome', 'home', L('Home', 'ಮುಖಪುಟ')], ['dpermit', 'moon', L('Night', 'ರಾತ್ರಿ')], ['dchallan', 'rupee', L('Challans', 'ಚಲನ್')], ['ddocs', 'doc', L('Papers', 'ದಾಖಲೆ')], ['dtrips', 'clock', L('Rides', 'ಸವಾರಿ')], LOCAL()] };
  const n = k => typeof sideBadge === 'function' ? sideBadge(k) : (GROUP[k] || [k]).reduce((a, x) => a + badge(x), 0);
  const caseHint = `${badge('cases')} ${L('new complaints', 'ಹೊಸ ದೂರು')} · ${badge('incidents')} ${L('urgent incidents', 'ತುರ್ತು ಘಟನೆ')}`;
  return { main: ['inspect', 'qr', L('Inspect an auto', 'ಆಟೋ ತಪಾಸಣೆ')], items: [['over', 'home', L('Overview', 'ಮುಖ್ಯ ನೋಟ')], ['permits', 'moon', L('Night permits', 'ರಾತ್ರಿ ಪರವಾನಗಿ'), n('permits'), L('Permits', 'ಪರವಾನಗಿ')], ['cases', 'flag', L('Complaints', 'ದೂರುಗಳು'), n('cases'), '', caseHint], ['drivers', 'user', L('Drivers and autos', 'ಚಾಲಕರು ಮತ್ತು ಆಟೋ'), n('drivers')], ['challans', 'rupee', L('Challans', 'ಚಲನ್‌ಗಳು'), n('challans')], ['stands', 'pin', L('Stands and fares', 'ನಿಲ್ದಾಣ ಮತ್ತು ದರ')], ['reports', 'chart', r === 'admin' ? L('Reports and rules', 'ವರದಿ ಮತ್ತು ನಿಯಮ') : L('Reports', 'ವರದಿಗಳು')], LOCAL()] };
}
const navOn = k => ui.view === roleHome() ? (GROUP[k] || [k]).includes(ui.sub) : ui.view === k;
const navBtn = (x, big) => `<button data-a="nav" data-v="${x[0]}" ${x[5] ? `title="${esc(x[5])}"` : ''} ${navOn(x[0]) ? 'aria-current="page"' : ''}>${ic(x[1], big || 22)}<span>${x[2]}</span>${x[3] ? `<b class="n">${x[3]}</b>` : ''}</button>`;
let TITLE = '', BAND = '';
/* body: what the page shows. Its first big heading moves to the navy bar on top. */
function page(body, o) {
  o = o || {}; const me = Store.V.me, N = NAV(), m = /<h1 class="h1">([\s\S]*?)<\/h1>/.exec(body); let t = o.title || TITLE; if (!t && !BAND && m && m.index < 80) { t = m[1]; body = body.slice(0, m.index) + body.slice(m.index + m[0].length); }
  const band = BAND, sub = !!o.back; TITLE = BAND = '';
  return `<div class="shell ${N ? '' : 'pub'}">${N ? `<nav class="side" aria-label="${L('Main menu', 'ಮುಖ್ಯ ಮೆನು')}"><button class="brand" data-a="go" data-v="${roleHome()}">${LOGO}<span>${L('Payana', 'ಪಯಣ')}</span></button>${N.main ? `<button class="mainb" data-a="nav" data-v="${N.main[0]}">${ic(N.main[1], 20)} ${N.main[2]}</button>` : ''}<div class="sidel">${N.items.map(x => navBtn(x)).join('')}</div><div class="sideb"><button data-a="go" data-v="settings" ${['settings', 'data', 'terms'].includes(ui.view) ? 'aria-current="page"' : ''}>${ic('gear')}<span>${L('Settings', 'ಸೆಟ್ಟಿಂಗ್ಸ್')}</span></button><div class="whoami"><span class="av2">${esc(initials())}</span><span><b>${esc(myName())}</b><small>${roleName()}</small></span></div></div></nav>` : ''}
  <div class="col"><header class="top">${sub ? `<button class="ib" data-a="${o.back === 1 ? 'back' : o.back}" aria-label="${L('Back', 'ಹಿಂದೆ')}">${ic('back')}</button>` : ''}${t ? `<h1 class="tt">${t}</h1>` : `<button class="brand ${N ? 'mob' : ''}" data-a="go" data-v="${roleHome()}">${LOGO}<span>${L('Payana', 'ಪಯಣ')}</span></button>`}<span class="grow"></span>${tools()}</header>${band ? `<div class="band">${band}</div>` : ''}<main class="body ${o.cls || ''}">${body}${foot()}</main></div>
  ${N ? phoneNav(N) : ''}</div>`;
}
function phoneNav(N) { const all = N.items, few = all.length <= 5 ? all : all.slice(0, 4), more = all.length > 5; const cur = more && !few.some(x => navOn(x[0])); if (Store.actor.role === 'officer' || Store.actor.role === 'admin') few.splice(1, 0, ['inspect', 'qr', L('Inspect', 'ತಪಾಸಣೆ')]), few.pop(); return `<nav class="nav" aria-label="${L('Main menu', 'ಮುಖ್ಯ ಮೆನು')}"><div style="grid-template-columns:repeat(${few.length + (more ? 1 : 0)},1fr)">${few.map(x => navBtn(x[4] ? [x[0], x[1], x[4], x[3]] : x, 25)).join('')}${more ? `<button data-a="more" ${cur ? 'aria-current="page"' : ''}>${ic('more', 25)}<span>${L('More', 'ಇನ್ನಷ್ಟು')}</span></button>` : ''}</div></nav>`; }
const shMore = () => shell(L('More', 'ಇನ್ನಷ್ಟು'), `<ul class="card list0">${NAV().items.slice(Store.actor.role === 'driver' ? 4 : 3).map(x => rowBtn('nav', x[1], x[2], '', `data-v="${x[0]}"`)).join('')}${rowBtn('go', 'gear', L('Settings', 'ಸೆಟ್ಟಿಂಗ್ಸ್'), '', 'data-v="settings"')}</ul>`);
A.more = () => { ui.sheet = 'more'; render(); }; A.nav = el => { const v = el.dataset.v; if (VIEWS[v]) return go(v); if (v === 'book' && !liveTrip()) ui.done = null; if (ui.view !== roleHome()) { ui.hist = []; ui.view = roleHome(); } tab(v); };
const rowBtn = (a, i, t, s, x) => `<li><button class="rb" data-a="${a}" ${x || ''}><span class="ri">${ic(i)}</span><span class="grow"><b>${t}</b>${s ? `<span class="ty">${s}</span>` : ''}</span>${ic('go', 20)}</button></li>`;
const foot = () => `<footer class="foot"><span>${L('Payana — Hackathon prototype with sample data. Not an official Shivamogga Traffic Police or Government of Karnataka service.', 'ಪಯಣ — ಮಾದರಿ ಡೇಟಾ ಇರುವ ಹ್ಯಾಕಥಾನ್ ಮಾದರಿ. ಇದು ಶಿವಮೊಗ್ಗ ಸಂಚಾರ ಪೊಲೀಸ್ ಅಥವಾ ಕರ್ನಾಟಕ ಸರ್ಕಾರದ ಅಧಿಕೃತ ಸೇವೆಯಲ್ಲ.')}</span></footer>`;
const hello = () => { const h = +Core.hm(Store.now()).slice(0, 2), n = myName().split(' ')[0]; return `<p class="hi">${h < 12 && h >= 4 ? L('Good morning', 'ಶುಭೋದಯ') : h < 17 && h >= 12 ? L('Good afternoon', 'ಶುಭ ಮಧ್ಯಾಹ್ನ') : L('Good evening', 'ಶುಭ ಸಂಜೆ')}${Store.actor.role === 'officer' || Store.actor.role === 'admin' ? '' : (LANG === 'ur' ? '، ' : ', ') + esc(n)}</p>`; };

/* ---------- first page: sign up, log in, or check an auto without an account ---------- */
const ROLES = () => [['passenger', 'walk', L('Passenger', 'ಪ್ರಯಾಣಿಕರು')], ['driver', 'wheel', L('Auto driver', 'ಆಟೋ ಚಾಲಕರು')], ['police', 'shield', L('Traffic police', 'ಸಂಚಾರ ಪೊಲೀಸ್')]];
const DEMO = () => ({
  passenger: [['5550020001', 'Ananya', 'ಅನನ್ಯ', L('Has past rides and complaints', 'ಹಿಂದಿನ ಸವಾರಿ ಮತ್ತು ದೂರುಗಳಿವೆ')]],
  driver: [['5550010001', 'Manjunath', 'ಮಂಜುನಾಥ್', L('Owns his auto, has a UID', 'ಸ್ವಂತ ಆಟೋ, ಯುಐಡಿ ಇದೆ')], ['5550010002', 'Ravi', 'ರವಿ', L('Rents an auto, has a TUID and an old challan', 'ಬಾಡಿಗೆ ಆಟೋ, ಟಿಯುಐಡಿ, ಹಳೆ ಚಲನ್')]],
  police: [['SMG-TP-101', 'Traffic officer', 'ಸಂಚಾರ ಅಧಿಕಾರಿ', L('Checks autos, permits and complaints', 'ಆಟೋ, ಪರವಾನಗಿ, ದೂರು ಪರಿಶೀಲನೆ')], ['SMG-TA-001', 'Administrator', 'ಆಡಳಿತಾಧಿಕಾರಿ', L('Also sets fares, officers and rules', 'ದರ, ಅಧಿಕಾರಿ, ನಿಯಮ ನಿಗದಿ')]]
});
const link = (v, t) => `<button type="button" class="il" data-a="go" data-v="${v}">${t}</button>`;
const consent = () => `<label class="ck"><input type="checkbox" data-f="ok" ${F('ok') ? 'checked' : ''}><span>${L('I am 18 or older. I agree to the', 'ನನಗೆ 18 ವರ್ಷ ತುಂಬಿದೆ. ನಾನು ಇವನ್ನು ಒಪ್ಪುತ್ತೇನೆ:')} ${link('terms', L('Terms of use', 'ಬಳಕೆಯ ನಿಯಮಗಳು'))} ${L('and the', 'ಮತ್ತು')} ${link('data', L('Privacy notice', 'ಗೌಪ್ಯತಾ ಸೂಚನೆ'))}</span></label><button class="lk" data-a="go" data-v="data">${L('Read how we handle your data', 'ನಿಮ್ಮ ಡೇಟಾ ಹೇಗೆ ನಿರ್ವಹಿಸುತ್ತೇವೆ ಓದಿ')}</button>
  <label class="ck opt1"><input type="checkbox" data-f="train" ${F('train') ? 'checked' : ''}><span class="sm">${L('Allow Payana to use my rides and complaints, without my name or numbers, to train and improve its AI. Optional. You can change this any time in Settings.', 'ಹೆಸರು ಮತ್ತು ಸಂಖ್ಯೆ ತೆಗೆದು ನನ್ನ ಸವಾರಿ ಮತ್ತು ದೂರುಗಳನ್ನು ಪಯಣ ತನ್ನ ಎಐ ಕಲಿಕೆಗೆ ಬಳಸಬಹುದು. ಇದು ಐಚ್ಛಿಕ. ಸೆಟ್ಟಿಂಗ್ಸ್‌ನಲ್ಲಿ ಯಾವಾಗ ಬೇಕಾದರೂ ಬದಲಿಸಬಹುದು.')}</span></label>`;
const dpdpLoginBox = () => `<div class="st0"><label class="ck"><input type="checkbox" data-f="dpdp" ${F('dpdp') ? 'checked' : ''} data-a="dpdpTog"><span class="sm">${L('I confirm and consent under the', 'ನಾನು ಇವನ್ನು ದೃಢೀಕರಿಸಿ ಒಪ್ಪುತ್ತೇನೆ:')} ${link('data', L('DPDP Act, 2023 & Privacy Notice', 'DPDP ಕಾಯ್ದೆ, 2023 ಮತ್ತು ಗೌಪ್ಯತಾ ಸೂಚನೆ'))}</span></label>${ui.dpdpErr ? `<span class="ferr" role="alert">${esc(ui.dpdpErr)}</span>` : ''}</div>`;
function vLogin() {
  const m = ui.mode || (keep.get('been') ? 'in' : 'up'), r = ui.role || 'passenger', o = ui.otp, pol = r === 'police'; ui.role = r; ui.mode = m;
  const slogan = L('Namma Shivamogga, Namma Auto.', 'ನಮ್ಮ ಶಿವಮೊಗ್ಗ, ನಮ್ಮ ಆಟೋ.');
  SAY = o ? L('Enter the six digit code sent to your phone.', 'ನಿಮ್ಮ ಫೋನ್‌ಗೆ ಬಂದ ಆರು ಅಂಕಿಯ ಕೋಡ್ ನಮೂದಿಸಿ.') : L('Welcome to Payana.', 'ಪಯಣಕ್ಕೆ ಸ್ವಾಗತ.') + ' ' + slogan + ' ' + L('Choose passenger, auto driver or traffic police. Then sign up or log in.', 'ಪ್ರಯಾಣಿಕರು, ಆಟೋ ಚಾಲಕರು ಅಥವಾ ಸಂಚಾರ ಪೊಲೀಸ್ ಆಯ್ಕೆ ಮಾಡಿ. ನಂತರ ನೋಂದಣಿ ಅಥವಾ ಲಾಗಿನ್ ಮಾಡಿ.');
  const pt = (i, t) => `<li><span>${ic(i, 24)}</span><span>${t}</span></li>`;
  const roles = `<div class="st1"><span class="lbl">${L('I am a', 'ನಾನು')}</span><div class="roles">${ROLES().map(x => `<button class="role ${x[0] === r ? 'on' : ''}" data-a="role" data-v="${x[0]}" aria-pressed="${x[0] === r}"><span>${ic(x[1], 24)}</span><b>${x[2]}</b></button>`).join('')}</div><p class="sm mut">${{ passenger: L('Find an auto near you, see the fare first and ride safely.', 'ಹತ್ತಿರದ ಆಟೋ ಹುಡುಕಿ, ಮೊದಲೇ ದರ ನೋಡಿ, ಸುರಕ್ಷಿತವಾಗಿ ಪ್ರಯಾಣಿಸಿ.'), driver: L('Get your ID, take rides and apply for a night permit.', 'ನಿಮ್ಮ ಐಡಿ ಪಡೆಯಿರಿ, ಸವಾರಿ ಮಾಡಿ, ರಾತ್ರಿ ಪರವಾನಗಿಗೆ ಅರ್ಜಿ ಹಾಕಿ.'), police: L('Check autos, decide night permits and settle complaints.', 'ಆಟೋ ಪರಿಶೀಲಿಸಿ, ರಾತ್ರಿ ಪರವಾನಗಿ ನಿರ್ಧರಿಸಿ, ದೂರು ಇತ್ಯರ್ಥಪಡಿಸಿ.') }[r]}</p></div>`;
  const id = inp('lid', pol ? L('Badge number', 'ಬ್ಯಾಡ್ಜ್ ಸಂಖ್ಯೆ') : r === 'driver' ? L('Mobile number linked to Aadhaar', 'ಆಧಾರ್‌ಗೆ ಜೋಡಿಸಿದ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ') : L('Mobile number', 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ'), { ph: pol ? 'SMG-TP-101' : '98xxxxxxxx', type: pol ? 'text' : 'tel', err: ui.lidErr || '', at: pol ? 'autocapitalize="characters"' : 'inputmode="numeric" maxlength="10"' });
  const code = o ? `<p>${pol ? L('Code sent to the mobile on your service record', 'ಸೇವಾ ದಾಖಲೆಯಲ್ಲಿರುವ ಮೊಬೈಲ್‌ಗೆ ಕೋಡ್ ಕಳುಹಿಸಲಾಗಿದೆ') : L('Code sent to', 'ಕೋಡ್ ಕಳುಹಿಸಲಾಗಿದೆ')} <b class="ltr">${esc(o.to)}</b></p>${o.demo ? `<p class="note i">${L('Demo: no SMS is sent. Your code is', 'ಡೆಮೊ: ಎಸ್‌ಎಂಎಸ್ ಹೋಗುವುದಿಲ್ಲ. ನಿಮ್ಮ ಕೋಡ್')} <b class="num">${esc(o.demo)}</b></p>` : ''}${inp('lcode', L('6-digit code', '6 ಅಂಕಿಯ ಕೋಡ್'), { cls: 'otp', at: 'inputmode="numeric" maxlength="6"' })}${btn('verify', L('Continue', 'ಮುಂದುವರಿಯಿರಿ'), 'f')}<button class="lk" data-a="otpBack">${L('Use a different number', 'ಬೇರೆ ಸಂಖ್ಯೆ ಬಳಸಿ')}</button>` : '';
  const sw = (v, a, b) => `<p class="sm ctr">${a} <button class="il" data-a="mode" data-v="${v}">${b}</button></p>`, toIn = sw('in', L('Already have an account?', 'ಈಗಾಗಲೇ ಖಾತೆ ಇದೆಯೇ?'), L('Log in', 'ಲಾಗಿನ್')), toUp = sw('up', L('New here?', 'ಹೊಸಬರೇ?'), L('Sign up', 'ನೋಂದಣಿ'));
const rememberBox = () => `<label class="ck"><input type="checkbox" data-f="remember" ${F('remember', true) ? 'checked' : ''} data-a="remTog"><span class="sm">${L('Remember me on this device', 'ಈ ಸಾಧನದಲ್ಲಿ ನನ್ನನ್ನು ನೆನಪಿಡಿ')}</span></label>`;
  const form = o ? code : m === 'in' ? `${roles}${id}${dpdpLoginBox()}${rememberBox()}${btn('otp', L('Send code', 'ಕೋಡ್ ಕಳುಹಿಸಿ'), 'f')}${pol ? '' : toUp}` : pol ? `${roles}<p class="note i">${L('Police accounts are made by the administrator. If you have a badge number, log in with it.', 'ಪೊಲೀಸ್ ಖಾತೆಗಳನ್ನು ಆಡಳಿತಾಧಿಕಾರಿ ತೆರೆಯುತ್ತಾರೆ. ಬ್ಯಾಡ್ಜ್ ಸಂಖ್ಯೆ ಇದ್ದರೆ ಅದರಿಂದ ಲಾಗಿನ್ ಮಾಡಿ.')}</p>${btn('mode', L('Log in with your badge', 'ಬ್ಯಾಡ್ಜ್ ಮೂಲಕ ಲಾಗಿನ್'), 'f', 'data-v="in"')}` : `${roles}${inp('jname', L('Your name', 'ನಿಮ್ಮ ಹೆಸರು'), { ph: L('For example, Ravi Kumar', 'ಉದಾ: ರವಿ ಕುಮಾರ್') })}${id}${consent()}${rememberBox()}${btn('otp', L('Create account', 'ಖಾತೆ ತೆರೆಯಿರಿ'), 'f')}${toIn}`;
  const demo = (() => {
    if (o || m !== 'in' || !Store.V.settings.demo) return '';
    if (!ui.demoList && !ui.demoLoading) {
      ui.demoLoading = 1;
      Store.demoAccounts().then(d => { ui.demoList = d; ui.demoLoading = 0; render(); }).catch(() => { ui.demoLoading = 0; });
    }
    const dl = ui.demoList;
    const dTab = ui.demoTab || (r === 'driver' ? 'drivers' : r === 'police' ? 'police' : 'passengers');
    if (!dl) return `<p class="ty">${L('Loading quick-login accounts…', 'ಖಾತೆಗಳನ್ನು ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ…')}</p>`;
    const tabs = `<div class="seg" style="flex-wrap:wrap">${[['passengers', `Passengers (${dl.passengers.length})`], ['drivers', `Drivers (${dl.drivers.length})`], ['police', `Police (${dl.police.length})`], ['admin', 'Admin']].map(([k, lbl]) => `<button type="button" data-a="demoTab" data-v="${k}" aria-pressed="${dTab === k}" style="font-size:.78rem;padding:.35rem .5rem;min-height:2.1rem">${lbl}</button>`).join('')}</div>`;
    let items = '';
    if (dTab === 'passengers') {
      items = dl.passengers.map(x => `<button type="button" class="rb card" style="padding:.55rem .7rem;width:100%" data-a="demoPick" data-r="passenger" data-v="${esc(x.phone)}"><span class="av2">${esc(x.name[0])}</span><span class="grow" style="text-align:start"><b>${esc(x.name)}</b><br><span class="ty ltr">${esc(x.phone)}</span></span>${ic('go', 16)}</button>`).join('');
    } else if (dTab === 'drivers') {
      items = dl.drivers.map(d => `<button type="button" class="rb card" style="padding:.5rem .65rem;width:100%;gap:.55rem" data-a="demoPick" data-r="driver" data-v="${esc(d.phone)}">${face(d, 36)}<span class="grow" style="text-align:start"><b style="font-size:.9rem">${esc(d.name)}</b><br><span class="row wr" style="gap:.25rem"><span class="plate" style="font-size:.72rem;padding:.05rem .35rem">${esc(d.plate)}</span><span class="chip ${d.uidType === 'UID' ? 'i' : 'w'}" style="font-size:.68rem">${d.uidType}</span>${d.strikes >= 3 ? `<span class="chip x" style="font-size:.68rem">3-Strike</span>` : d.offenceCount > 0 ? `<span class="chip w" style="font-size:.68rem">${d.offenceCount} off.</span>` : ''}${d.noticeCount > 0 ? `<span class="chip i" style="font-size:.68rem">${d.noticeCount} msg</span>` : ''}</span></span>${ic('go', 16)}</button>`).join('');
    } else if (dTab === 'police') {
      items = dl.police.map(u => `<button type="button" class="rb card" style="padding:.55rem .7rem;width:100%" data-a="demoPick" data-r="police" data-v="${esc(u.badgeId)}"><span class="av2">${esc((u.name || 'P')[0])}</span><span class="grow" style="text-align:start"><b>${esc(u.name)}</b><br><span class="ty idc">${esc(u.badgeId)} · ${esc(u.station)}</span></span>${ic('go', 16)}</button>`).join('');
    } else {
      items = dl.admin.map(u => `<button type="button" class="rb card" style="padding:.55rem .7rem;width:100%" data-a="demoPick" data-r="police" data-v="${esc(u.badgeId)}"><span class="av2">A</span><span class="grow" style="text-align:start"><b>${esc(u.name)}</b><br><span class="ty idc">${esc(u.badgeId)} · ${esc(u.station)}</span></span>${ic('go', 16)}</button>`).join('');
    }
    return `<div class="st0" style="gap:.5rem"><span class="lbl">${L('Quick Switch / Demo Accounts', 'ತ್ವರಿತ ಲಾಗಿನ್ ಖಾತೆಗಳು')}</span>${tabs}<div class="st0" style="max-height:19rem;overflow-y:auto;gap:.35rem">${items}</div></div>`;
  })();
  const check_ = `<section class="card pad st"><div class="st0"><h2 class="h2">${L('Check the auto before you get in', 'ಹತ್ತುವ ಮೊದಲು ಆಟೋ ಪರಿಶೀಲಿಸಿ')}</h2><p class="sm mut">${L('No account needed. You see the driver, the plate and whether the papers are valid.', 'ಖಾತೆ ಬೇಡ. ಚಾಲಕ, ನಂಬರ್ ಪ್ಲೇಟ್ ಮತ್ತು ದಾಖಲೆಗಳ ಸ್ಥಿತಿ ಕಾಣುತ್ತದೆ.')}</p></div>${checkBox('KA-14-ZY-1037')}</section><ul class="card list0">${rowBtn('report', 'flag', L('Report an auto', 'ಆಟೋ ಬಗ್ಗೆ ದೂರು'))}${rowBtn('track1', 'list', L('Follow a complaint', 'ದೂರಿನ ಸ್ಥಿತಿ ನೋಡಿ'))}</ul>`;
  return `<div class="first"><header class="top"><button class="brand brand-hero" data-a="go" data-v="login">${LOGO}<span>${L('PAYANA', 'ಪಯಣ')}</span></button><span class="grow"></span>${tools()}</header>
  <section class="left"><div><h1>${slogan}</h1><ul class="pts">${pt('pin', L('See how many autos are waiting at each spot in Shivamogga, marked by the drivers', 'ಶಿವಮೊಗ್ಗದ ಪ್ರತಿ ಸ್ಥಳದಲ್ಲಿ ಎಷ್ಟು ಆಟೋ ಕಾಯುತ್ತಿವೆ ಎಂದು ನೋಡಿ, ಚಾಲಕರೇ ಗುರುತಿಸಿದ್ದು'))}${pt('qr', L('Scan the QR to see the driver, the plate and the papers before you sit', 'ಕೂರುವ ಮೊದಲು ಕ್ಯೂಆರ್ ಸ್ಕ್ಯಾನ್ ಮಾಡಿ ಚಾಲಕ, ನಂಬರ್ ಪ್ಲೇಟ್ ಮತ್ತು ದಾಖಲೆ ನೋಡಿ'))}${pt('shield', L('Wrong auto or extra fare? The report goes straight to the traffic police', 'ತಪ್ಪು ಆಟೋ ಅಥವಾ ಹೆಚ್ಚು ದರವೇ? ದೂರು ನೇರವಾಗಿ ಸಂಚಾರ ಪೊಲೀಸರಿಗೆ ಹೋಗುತ್ತದೆ'))}</ul></div></section>
  <main class="fr"><div class="fc">${o ? '' : seg('mode', m, [['up', L('Sign up', 'ನೋಂದಣಿ')], ['in', L('Log in', 'ಲಾಗಿನ್')], ['look', L('Check an auto', 'ಆಟೋ ಪರಿಶೀಲನೆ')]])}${m === 'look' && !o ? check_ : `<section class="card pad st">${form}</section>${demo}`}${foot()}</div></main></div>`;
}
A.mode = el => { ui.mode = el.dataset.v; ui.otp = null; ui.lidErr = ''; ui.dpdpErr = ''; render(); scrollTo(0, 0); }; A.role = el => { ui.role = el.dataset.v; ui.f.lid = ''; ui.lidErr = ''; ui.dpdpErr = ''; render(); };
A.dpdpTog = el => { ui.f.dpdp = el.checked; if (el.checked) ui.dpdpErr = ''; render(); };
A.remTog = el => { ui.f.remember = el.checked; };
A.otp = async () => {
  const val = F('lid').trim();
  if (ui.role !== 'police') {
    if (/[^\d]/.test(val) || !/^[5-9]\d{9}$/.test(val)) {
      ui.lidErr = /[^\d]/.test(val) ? L('Mobile number must contain digits only (no letters or symbols).', 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆಯಲ್ಲಿ ಅಂಕಿಗಳು ಮಾತ್ರ ಇರಬೇಕು.') : errText({ key: 'badPhone' });
      render(); const e = $('#lid'); if (e) e.focus(); return;
    }
  } else if (!val) {
    ui.lidErr = errText({ key: 'noBadge' }); render(); const e = $('#lid'); if (e) e.focus(); return;
  }
  ui.lidErr = '';
  if (ui.mode === 'in' && !F('dpdp')) { ui.dpdpErr = L('Please tick the DPDP Act, 2023 consent box to continue.', 'ಮುಂದುವರಿಯಲು DPDP ಕಾಯ್ದೆ ಒಪ್ಪಿಗೆ ಬಾಕ್ಸ್ ಟಿಕ್ ಮಾಡಿ.'); render(); return; }
  if (ui.mode === 'up') { if (!F('jname').trim()) return toast(errText({ key: 'needName' }), 1); if (!F('ok')) return toast(errText({ key: 'needConsent' }), 1); }
  ui.dpdpErr = '';
  try { ui.otp = await Store.otp(ui.role, val, ui.mode === 'in' ? !!F('dpdp') : !!F('ok')); ui.f.lcode = ''; render(); }
  catch (e) { if (e.key === 'badPhone' || e.key === 'noBadge' || e.key === 'notFound') { ui.lidErr = errText(e); render(); } else toast(errText(e), 1); }
};
A.otpBack = () => { ui.otp = null; render(); };
A.verify = async () => {
  try {
    const a = await Store.verify(ui.role, F('lid').trim(), F('lcode'), F('remember', true)); ui.otp = null; keep.set('been', 1);
    if (a.role !== 'guest') return welcome(); ui.phone = a.phone; ui.js = 1; ui.cok = !!F('ok');
    if (ui.role === 'passenger' && F('ok') && F('jname').trim()) { if (await run('registerPassenger', { name: F('jname'), consent: true, train: !!F('train') })) { ui.f = {}; welcome(); } return; }
    go('join');
  } catch (e) { toast(errText(e), 1); }
};
async function quick(role, id, dpdp) { ui.role = role; const o = await Store.otp(role, id, dpdp !== false); await Store.verify(role, id, o.demo); ui.sheet = null; }
A.demoTab = el => { ui.demoTab = el.dataset.v; render(); };
A.demoPick = async el => {
  try {
    await Store.demoLogin(el.dataset.r, el.dataset.v, F('remember', true));
    ui.f = {}; ui.done = null; ui.ins = null; ui.sub = null; ui.sheet = null;
    keep.set('been', 1); welcome();
  } catch (e) { toast(errText(e), 1); }
};
A.demoIn = async el => {
  if (ui.mode === 'in' ? !F('dpdp') : (ui.role !== 'police' && !F('ok'))) {
    if (ui.mode === 'in') { ui.dpdpErr = L('Please tick the DPDP Act, 2023 consent box to continue.', 'ಮುಂದುವರಿಯಲು DPDP ಕಾಯ್ದೆ ಒಪ್ಪಿಗೆ ಬಾಕ್ಸ್ ಟಿಕ್ ಮಾಡಿ.'); render(); }
    else toast(errText({ key: 'needConsent' }), 1);
    return;
  }
  ui.dpdpErr = '';
  try { await quick(ui.role, el.dataset.v, true); ui.f = {}; ui.done = null; ui.ins = null; ui.sub = null; keep.set('been', 1); welcome(); } catch (e) { toast(errText(e), 1); }
};
/* after log in: ask for consent if these terms were never accepted, then the short how-to for this profile, once */
const needsTerms = () => ['passenger', 'driver'].includes(Store.actor.role) && Store.V.me && Store.V.me.terms !== Core.TERMS;
function welcome() { if (typeof startGpsWatch === 'function') startGpsWatch(); const k = 'tut.' + Store.actor.id, wait = Store.actor.role === 'driver' && Store.V.me.status !== 'approved'; ui.hist = []; ui.tut = !wait && !keep.get(k) ? { i: 0 } : null; if (!wait) keep.set(k, 1); go(roleHome()); if (needsTerms()) { ui.f.train = !!Store.V.me.train; ui.f.ok = false; ui.sheet = 'consent'; render(); } }
const shConsent = () => `<div class="sheetw"><span class="scrim"></span><div class="sheet" role="dialog" aria-modal="true"><h2 class="h2">${L('Our terms have changed', 'ನಮ್ಮ ನಿಯಮಗಳು ಬದಲಾಗಿವೆ')}</h2><p class="sm mut">${L('Please read and accept them to go on.', 'ಮುಂದುವರಿಯಲು ಓದಿ ಒಪ್ಪಿಕೊಳ್ಳಿ.')}</p>${consent()}${btn('consentOk', L('Accept and go on', 'ಒಪ್ಪಿ ಮುಂದುವರಿಯಿರಿ'), 'f')}${btn('logout', L('Log out', 'ಲಾಗ್ ಔಟ್'), 's f')}</div></div>`;
A.consentOk = async () => { if (await run('setConsent', { ok: !!F('ok'), train: !!F('train') })) { ui.sheet = null; render(); } };

/* ---------- how-to popup, different for each profile ---------- */
const TUTS = {
  passenger: [['pin', ['See where autos are waiting', 'ಆಟೋ ಎಲ್ಲಿ ಇವೆ ನೋಡಿ'], ['The number on each spot is how many autos are free there now. Drivers mark it themselves. Tap a spot to be picked up there.', 'ಪ್ರತಿ ಸ್ಥಳದ ಸಂಖ್ಯೆ ಅಲ್ಲಿ ಈಗ ಖಾಲಿ ಇರುವ ಆಟೋಗಳು. ಚಾಲಕರೇ ಗುರುತಿಸುತ್ತಾರೆ. ಅಲ್ಲಿಂದ ಹತ್ತಲು ಅದನ್ನು ಒತ್ತಿ.']], ['rupee', ['Know the fare first', 'ಮೊದಲೇ ದರ ತಿಳಿಯಿರಿ'], ['Choose where you are going and the approved fare shows. It never goes up with demand. From 10 pm to 5 am it is 1.5 times.', 'ಎಲ್ಲಿಗೆ ಎಂದು ಆಯ್ಕೆ ಮಾಡಿದರೆ ನಿಗದಿತ ದರ ಕಾಣುತ್ತದೆ. ಬೇಡಿಕೆ ಹೆಚ್ಚಾದರೂ ಏರುವುದಿಲ್ಲ. ರಾತ್ರಿ 10ರಿಂದ ಬೆಳಿಗ್ಗೆ 5ರವರೆಗೆ ಒಂದೂವರೆ ಪಟ್ಟು.']], ['qr', ['Check the auto before you sit', 'ಕೂರುವ ಮೊದಲು ಆಟೋ ಪರಿಶೀಲಿಸಿ'], ['Scan its QR with the camera or type its number. If it is not the auto you booked, the traffic police are told at once.', 'ಕ್ಯಾಮೆರಾದಿಂದ ಕ್ಯೂಆರ್ ಸ್ಕ್ಯಾನ್ ಮಾಡಿ ಅಥವಾ ಸಂಖ್ಯೆ ನಮೂದಿಸಿ. ನೀವು ಬುಕ್ ಮಾಡಿದ ಆಟೋ ಅಲ್ಲದಿದ್ದರೆ ತಕ್ಷಣ ಪೊಲೀಸರಿಗೆ ತಿಳಿಯುತ್ತದೆ.']], ['flag', ['Asked for more? Report it', 'ಹೆಚ್ಚು ಹಣ ಕೇಳಿದರೇ? ದೂರು ನೀಡಿ'], ['After the ride, enter what the driver took. The app works out the extra and sends it to the police desk.', 'ಪ್ರಯಾಣದ ನಂತರ ಚಾಲಕರು ಪಡೆದ ಮೊತ್ತ ನಮೂದಿಸಿ. ಹೆಚ್ಚುವರಿ ಲೆಕ್ಕ ಹಾಕಿ ಪೊಲೀಸರಿಗೆ ಕಳುಹಿಸುತ್ತದೆ.']]],
  driver: [['pin', ['Mark the spot where you wait', 'ನೀವು ಕಾಯುವ ಸ್ಥಳ ಗುರುತಿಸಿ'], ['Choose your stand and press "Go on duty". Passengers see you there at once. Mark again when you move.', 'ನಿಲ್ದಾಣ ಆಯ್ಕೆ ಮಾಡಿ "ಕರ್ತವ್ಯ ಆರಂಭಿಸಿ" ಒತ್ತಿ. ಪ್ರಯಾಣಿಕರಿಗೆ ತಕ್ಷಣ ಕಾಣುತ್ತದೆ. ಸ್ಥಳ ಬದಲಿಸಿದಾಗ ಮತ್ತೆ ಗುರುತಿಸಿ.']], ['auto', ['Take rides, keep the full fare', 'ಸವಾರಿ ಮಾಡಿ, ಪೂರ್ಣ ದರ ನಿಮ್ಮದೇ'], ['A ride request opens by itself. Accept it, reach the passenger and type the ride code to start. No commission is taken.', 'ಸವಾರಿ ಕೋರಿಕೆ ತಾನಾಗಿ ತೆರೆಯುತ್ತದೆ. ಒಪ್ಪಿ, ಪ್ರಯಾಣಿಕರ ಬಳಿ ಹೋಗಿ, ಸವಾರಿ ಕೋಡ್ ನಮೂದಿಸಿ ಆರಂಭಿಸಿ. ಕಮಿಷನ್ ಇಲ್ಲ.']], ['qr', ['Your UID', 'ನಿಮ್ಮ ಯುಐಡಿ'], ['You own your auto, so your ID is permanent. Keep its QR on the auto. Passengers and police scan it.', 'ಆಟೋ ನಿಮ್ಮದೇ ಆದ್ದರಿಂದ ನಿಮ್ಮ ಐಡಿ ಶಾಶ್ವತ. ಅದರ ಕ್ಯೂಆರ್ ಆಟೋದಲ್ಲಿ ಇರಲಿ. ಪ್ರಯಾಣಿಕರು ಮತ್ತು ಪೊಲೀಸರು ಸ್ಕ್ಯಾನ್ ಮಾಡುತ್ತಾರೆ.']], ['moon', ['Apply for a night permit', 'ರಾತ್ರಿ ಪರವಾನಗಿಗೆ ಅರ್ಜಿ'], ['The request letter is written for you. Sign it and send it to the traffic police. An unpaid challan over the limit stops it.', 'ಮನವಿ ಪತ್ರ ಸಿದ್ಧವಾಗಿರುತ್ತದೆ. ಸಹಿ ಮಾಡಿ ಸಂಚಾರ ಪೊಲೀಸರಿಗೆ ಕಳುಹಿಸಿ. ಮಿತಿ ಮೀರಿದ ಬಾಕಿ ಚಲನ್ ಇದ್ದರೆ ಸಿಗುವುದಿಲ್ಲ.']]],
  officer: [['list', ['Start with what needs you', 'ನಿಮಗಾಗಿ ಕಾಯುತ್ತಿರುವುದರಿಂದ ಆರಂಭಿಸಿ'], ['Overview lists new drivers, permit requests and urgent complaints. Open one and decide.', 'ಮುಖ್ಯ ನೋಟದಲ್ಲಿ ಹೊಸ ಚಾಲಕರು, ಪರವಾನಗಿ ಅರ್ಜಿ, ತುರ್ತು ದೂರುಗಳು ಇರುತ್ತವೆ. ತೆರೆದು ನಿರ್ಧರಿಸಿ.']], ['qr', ['Check any auto', 'ಯಾವುದೇ ಆಟೋ ಪರಿಶೀಲಿಸಿ'], ['Scan the QR or type the plate. You see the driver, papers, challans and night permit, and can issue a challan there.', 'ಕ್ಯೂಆರ್ ಸ್ಕ್ಯಾನ್ ಮಾಡಿ ಅಥವಾ ನಂಬರ್ ನಮೂದಿಸಿ. ಚಾಲಕ, ದಾಖಲೆ, ಚಲನ್, ರಾತ್ರಿ ಪರವಾನಗಿ ಕಾಣುತ್ತದೆ. ಅಲ್ಲೇ ಚಲನ್ ನೀಡಬಹುದು.']], ['moon', ['Decide night permits', 'ರಾತ್ರಿ ಪರವಾನಗಿ ನಿರ್ಧರಿಸಿ'], ['Read the signed letter beside the driver\'s challans and complaints, then approve or reject. Approval makes a permit PDF with a QR.', 'ಸಹಿ ಮಾಡಿದ ಪತ್ರ, ಚಲನ್ ಮತ್ತು ದೂರು ನೋಡಿ ಅನುಮೋದಿಸಿ ಅಥವಾ ತಿರಸ್ಕರಿಸಿ. ಅನುಮೋದಿಸಿದರೆ ಕ್ಯೂಆರ್ ಇರುವ ಪಿಡಿಎಫ್ ಸಿಗುತ್ತದೆ.']], ['flag', ['Settle complaints', 'ದೂರು ಇತ್ಯರ್ಥಪಡಿಸಿ'], ['Each one already names the auto, the driver and the extra amount. A wrong-auto report comes in by itself.', 'ಪ್ರತಿ ದೂರಿನಲ್ಲಿ ಆಟೋ, ಚಾಲಕ, ಹೆಚ್ಚುವರಿ ಮೊತ್ತ ಇರುತ್ತದೆ. ತಪ್ಪು ಆಟೋ ವರದಿ ತಾನಾಗಿ ಬರುತ್ತದೆ.']]]
};
function tutSteps() {
  const r = Store.actor.role; let T = TUTS[r === 'admin' ? 'officer' : r] || []; const d = Store.V.me;
  if (r === 'driver' && d && !d.owns) T = T.map(x => x[0] === 'qr' ? ['qr', ['Your TUID changes with the auto', 'ಆಟೋ ಬದಲಾದರೆ ಟಿಯುಐಡಿ ಬದಲಾಗುತ್ತದೆ'], ['You rent, so your ID is temporary. Enter the plate when you take a different auto. You get a new TUID and the old one stops working.', 'ನೀವು ಬಾಡಿಗೆ ಆಟೋ ಓಡಿಸುವುದರಿಂದ ಐಡಿ ತಾತ್ಕಾಲಿಕ. ಬೇರೆ ಆಟೋ ಪಡೆದಾಗ ನಂಬರ್ ನಮೂದಿಸಿ. ಹೊಸ ಟಿಯುಐಡಿ ಬರುತ್ತದೆ, ಹಳೆಯದು ನಿಲ್ಲುತ್ತದೆ.']] : x);
  if (r === 'admin') T = [T[0], T[2], T[3], ['gear', ['Set fares and rules', 'ದರ ಮತ್ತು ನಿಯಮ ನಿಗದಿಪಡಿಸಿ'], ['Only you can change fares, officers and the challan limit. Every change is written to the activity log.', 'ದರ, ಅಧಿಕಾರಿ, ಚಲನ್ ಮಿತಿ ನೀವು ಮಾತ್ರ ಬದಲಿಸಬಹುದು. ಪ್ರತಿ ಬದಲಾವಣೆ ದಾಖಲಾಗುತ್ತದೆ.']]];
  return T;
}
function vTut() {
  const T = tutSteps(), i = Math.min(ui.tut.i, T.length - 1), s = T[i]; if (!s) return ''; const last = i === T.length - 1;
  return `<div class="tutw" role="dialog" aria-modal="true" aria-label="${L('How to use Payana', 'ಪಯಣ ಬಳಸುವುದು ಹೇಗೆ')}"><div class="tut"><div class="row bt"><span class="lbl">${i + 1}/${T.length}</span><button class="lk" data-a="tutX">${L('Skip', 'ಬಿಟ್ಟುಬಿಡಿ')}</button></div><span class="tuti">${ic(s[0], 30)}</span><h2 class="h1">${L(...s[1])}</h2><p>${L(...s[2])}</p><div>${btn('tutSay', ic('say', 20) + ' ' + L('Listen', 'ಕೇಳಿ'), 's m')}</div><div class="dots">${T.map((x, n) => `<i class="${n === i ? 'on' : ''}"></i>`).join('')}</div><div class="row bt">${btn('tutB', L('Back', 'ಹಿಂದೆ'), 's', i ? '' : 'disabled')}${btn(last ? 'tutX' : 'tutN', last ? L('Start', 'ಆರಂಭಿಸಿ') : L('Next', 'ಮುಂದೆ'))}</div></div></div>`;
}
A.tutN = () => { ui.tut.i++; Voice.stop(); render(); }; A.tutB = () => { ui.tut.i--; Voice.stop(); render(); }; A.tutX = () => { ui.tut = null; Voice.stop(); render(); }; A.tut = () => { ui.tut = { i: 0 }; ui.sheet = null; go(roleHome()); };
A.tutSay = () => { const i = ui.tut.i; Voice.on ? Voice.stop() : Voice.say(() => { const s = tutSteps()[i]; return L(...s[1]) + '. ' + L(...s[2]); }); };

/* ---------- Shivamogga: dynamic articles managed by Admin ---------- */
async function loadArticles(force) {
  if (ui.artLoading && !force) return;
  ui.artLoading = 1;
  try {
    const r = await fetch('/api/articles?t=' + Date.now(), { cache: 'no-store' });
    if (r.ok) { const j = await r.json(); ui.articles = Array.isArray(j.articles) ? j.articles : []; }
  } catch (e) { }
  ui.artLoading = 0;
  render();
}
A.artTog = () => { ui.artOpen = !ui.artOpen; render(); };
A.artPublish = async () => {
  const title = String(F('art_title') || '').trim(), body = String(F('art_body') || '').trim();
  if (!title || !body) return toast(L('Title and article content are required.', 'ಶೀರ್ಷಿಕೆ ಮತ್ತು ವಿಷಯ ಕಡ್ಡಾಯ.'), 1);
  try {
    const r = await fetch('/api/articles', {
      method: 'POST',
      headers: Object.assign({ 'Content-Type': 'application/json' }, Store.token ? { Authorization: 'Bearer ' + Store.token } : {}),
      body: JSON.stringify({ title, category: F('art_cat', 'Shivamogga Update'), body, summary: body.slice(0, 180), sourceUrl: String(F('art_src') || '').trim(), imageUrl: String(F('art_img') || '').trim() })
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return toast(j.message || errText({ key: j.error || 'bad' }), 1);
    ['art_title', 'art_body', 'art_src', 'art_img'].forEach(k => delete ui.f[k]);
    ui.artOpen = false;
    await loadArticles(true);
    toast(L('Article published to Shivamogga section.', 'ಲೇಖನ ಪ್ರಕಟಿಸಲಾಗಿದೆ.'));
  } catch (e) { toast(errText({ key: 'net' }), 1); }
};
A.artDel = async el => {
  const id = el.dataset.v;
  try {
    const r = await fetch('/api/articles/' + encodeURIComponent(id), {
      method: 'DELETE',
      headers: Store.token ? { Authorization: 'Bearer ' + Store.token } : {}
    });
    if (!r.ok) return toast(errText({ key: 'forbidden' }), 1);
    await loadArticles(true);
    toast(L('Article deleted.', 'ಲೇಖನ ಅಳಿಸಲಾಗಿದೆ.'));
  } catch (e) { toast(errText({ key: 'net' }), 1); }
};
function vLocal() {
  if (!ui.articles && !ui.artLoading) loadArticles();
  const isAdmin = Store.actor && Store.actor.role === 'admin';
  const list = Array.isArray(ui.articles) ? ui.articles : [];
  const adminBar = isAdmin ? `<section class="card pad st" style="margin-bottom:1rem"><div class="row bt wr"><b>${L('Manage Shivamogga Articles', 'ಶಿವಮೊಗ್ಗ ಲೇಖನ ನಿರ್ವಹಣೆ')}</b>${btn('artTog', ui.artOpen ? L('Close Form', 'ಫಾರ್ಮ್ ಮುಚ್ಚಿ') : L('+ Add New Article', '+ ಹೊಸ ಲೇಖನ ಸೇರಿಸಿ'), ui.artOpen ? 's m' : 'g m')}</div>${ui.artOpen ? `<div class="st" style="margin-top:.5rem">${inp('art_title', L('Title', 'ಶೀರ್ಷಿಕೆ'), { ph: L('e.g., Updated meter fare rules in Shivamogga', 'ಉದಾ: ಶಿವಮೊಗ್ಗದ ಹೊಸ ಮೀಟರ್ ದರ') })}${inp('art_cat', L('Category', 'ವರ್ಗ'), { opts: [['Auto Rules & Fares', 'Auto Rules & Fares'], ['Traffic Advisory', 'Traffic Advisory'], ['Safety Notice', 'Safety Notice'], ['Shivamogga Update', 'Shivamogga Update']], val: 'Shivamogga Update' })}${area('art_body', L('Article Content / Body', 'ಲೇಖನದ ವಿಷಯ'), { ph: L('Write the full update or advisory…', 'ಪೂರ್ಣ ವಿವರ ಬರೆಯಿರಿ…') })}<div class="g2 k">${inp('art_src', L('Source Link (optional)', 'ಮೂಲ ಲಿಂಕ್ (ಐಚ್ಛಿಕ)'), { ph: 'https://…' })}${inp('art_img', L('Image URL (optional)', 'ಚಿತ್ರ ಲಿಂಕ್ (ಐಚ್ಛಿಕ)'), { ph: 'https://…' })}</div>${btn('artPublish', L('Publish Article', 'ಲೇಖನ ಪ್ರಕಟಿಸಿ'), 'g f')}</div>` : ''}</section>` : '';
  const cards = list.length ? list.map(a => `<article class="case">${a.imageUrl && /^https?:\/\//i.test(a.imageUrl) ? `<img src="${esc(a.imageUrl)}" alt="${esc(a.title)}" style="width:100%;max-height:11rem;object-fit:cover;border-radius:8px">` : ''}<div class="row bt wr"><span class="when">${esc(a.publishedAt || '')}</span><span class="chip i" style="font-size:.72rem">${esc(a.category || 'Shivamogga Update')}</span></div><h2 class="h3">${esc(a.title)}</h2><p class="sm mut">${esc(a.body || a.summary || '')}</p><div class="row bt wr" style="margin-top:auto">${a.sourceUrl && /^https?:\/\//i.test(a.sourceUrl) ? `<a class="ty" href="${esc(a.sourceUrl)}" target="_blank" rel="noopener">${L('Source ↗', 'ಮೂಲ ↗')}</a>` : `<span class="ty">${esc(a.author || 'Payana Admin')}</span>`}${isAdmin ? btn('artDel', L('Delete', 'ಅಳಿಸಿ'), 'd m', `data-v="${esc(a.id)}"`) : ''}</div></article>`).join('') : CASES.map(x => `<article class="case"><span class="when">${L(x.d, x.k)}</span><h2 class="h3">${esc(L(...x.t))}</h2><p class="sm mut">${esc(L(...x.b))}</p><div class="fix"><b>${L('Now:', 'ಈಗ:')}</b> ${esc(L(...x.f))}</div><div class="row bt wr" style="margin-top:auto">${btn(x.go[0], esc(L(x.go[1], x.go[2])), 's m')}<a class="ty" href="${x.s[1]}" target="_blank" rel="noopener">${esc(x.s[0])}</a></div></article>`).join('');
  SAY = L('What happened in Shivamogga, and official Payana updates.', 'ಶಿವಮೊಗ್ಗದಲ್ಲಿ ನಡೆದದ್ದು ಮತ್ತು ಅಧಿಕೃತ ಪಯಣ ನವೀಕರಣಗಳು.');
  return page(`<h1 class="h1">${L('What happened in Shivamogga', 'ಶಿವಮೊಗ್ಗದಲ್ಲಿ ನಡೆದದ್ದು')}</h1><p class="mut">${L('Reported local events, traffic advisories, and Payana Admin updates for Shivamogga.', 'ಶಿವಮೊಗ್ಗದ ಸ್ಥಳೀಯ ಘಟನೆಗಳು, ಸಂಚಾರ ಸಲಹೆಗಳು ಮತ್ತು ಪಯಣ ಆಡ್ಮಿನ್ ನವೀಕರಣಗಳು.')}</p>${adminBar}<div class="cases">${cards}</div>`);
}
const shTrack = () => shell(L('Follow a complaint', 'ದೂರಿನ ಸ್ಥಿತಿ ನೋಡಿ'), `<div class="row">${inp('trk', '', { ph: 'SC-0015', at: `aria-label="${L('Complaint number', 'ದೂರು ಸಂಖ್ಯೆ')}"` })}${btn('track', L('Check', 'ನೋಡಿ'))}</div>${ui.trk ? (ui.trk.id ? `<div class="card pad st"><div class="row bt"><b>${esc(ui.trk.id)}</b>${chip(ui.trk.status)}</div><span class="sm">${tr('kind', ui.trk.kind)}, ${when(ui.trk.at)}</span><ul class="tl">${ui.trk.log.map(l => `<li class="sm">${esc(L(...(D.st[l.st] || [l.st, l.st])))} <span class="ty">${when(l.at)}</span></li>`).join('')}</ul></div>` : `<p class="note w">${L('No complaint has this number.', 'ಈ ಸಂಖ್ಯೆಯ ದೂರು ಇಲ್ಲ.')}</p>`) : ''}`);
A.track1 = () => { ui.sheet = 'track'; render(); };

/* ---------- checking an auto: live camera or number ---------- */
const checkBox = ph => `<div class="st"><button class="btn f" data-a="cam" data-v="check">${ic('cam', 22)} ${L('Scan the QR with the camera', 'ಕ್ಯಾಮೆರಾದಿಂದ ಕ್ಯೂಆರ್ ಸ್ಕ್ಯಾನ್ ಮಾಡಿ')}</button><div class="or"><span>${L('or', 'ಅಥವಾ')}</span></div><div class="row end">${inp('chk', L('Type the number on the auto', 'ಆಟೋದಲ್ಲಿರುವ ಸಂಖ್ಯೆ ನಮೂದಿಸಿ'), { ph, at: 'autocapitalize="characters"' })}${btn('check', L('Check', 'ಪರಿಶೀಲಿಸಿ'))}</div></div>`;
A.cam = el => Cam.open({ check, match, ins: insLook }[el.dataset.v], el.dataset.ph);

/* ---------- fares ---------- */
const placeList = () => Store.V.stands.map((s, i) => ['s' + i, s]).concat(Core.GEO.places.map((p, i) => ['p' + i, p]));
const placeOf = k => { const x = placeList().find(p => p[0] === k); return x ? x[1] : null; };
const placeOpts = first => [['', first]].concat(placeList().map(([k, p]) => [k, nm(p)]));
function fareLines(x) {
  const buf = x.freeBufferKm || 0, free = x.freeKm != null ? x.freeKm : x.minKm, hr = x.homePerKm || 10;
  return `<div class="fare num"><span>${x.fixed ? L('Fixed prepaid route', 'ನಿಗದಿತ ಪ್ರೀ-ಪೇಯ್ಡ್ ಮಾರ್ಗ') : L(`First ${x.minKm} km`, `ಮೊದಲ ${x.minKm} ಕಿ.ಮೀ`)}</span><b>${inr(x.fixed ? x.day : x.min)}</b>${buf > 0 ? `<span>${L(`Pickup deadhead compensation (${x.homeKm} km × ₹${hr})`, `ಪಿಕಪ್ ದೂರ ಪರಿಹಾರ (${x.homeKm} ಕಿ.ಮೀ × ₹${hr})`)}</span><b>${inr(x.home)}</b><span class="greent">${L(`Extra free distance allowance (+${buf} km)`, `ಹೆಚ್ಚುವರಿ ಉಚಿತ ದೂರ (+${buf} ಕಿ.ಮೀ)`)}</span><b class="greent">${L(`${free} km free`, `${free} ಕಿ.ಮೀ ಉಚಿತ`)}</b>` : x.home ? `<span>${L(`Coming to you, ${x.homeKm} km`, `ನಿಮ್ಮ ಬಳಿಗೆ ಬರಲು, ${x.homeKm} ಕಿ.ಮೀ`)}</span><b>${inr(x.home)}</b>` : ''}${!x.fixed && x.extraKm ? `<span>${L(`Next ${x.extraKm} km (beyond ${free} km) at ₹${x.perKm}`, `ನಂತರದ ${x.extraKm} ಕಿ.ಮೀ (${free} ಕಿ.ಮೀ ಮೀರಿದ), ₹${x.perKm} ರಂತೆ`)}</span><b>${inr(x.day - x.min)}</b>` : !x.fixed && buf > 0 && x.km <= free ? `<span class="greent">${L(`Ride (${x.km} km) covered by ${free} km free allowance`, `ಸವಾರಿ (${x.km} ಕಿ.ಮೀ) ${free} ಕಿ.ಮೀ ಉಚಿತ ಮಿತಿಯೊಳಗಿದೆ`)}</span><b class="greent">₹0</b>` : ''}${x.night ? `<span>${L('Night rate, 1.5 times', 'ರಾತ್ರಿ ದರ, ಒಂದೂವರೆ ಪಟ್ಟು')}</span><b>${inr(x.nightExtra)}</b>` : ''}<span class="b" style="align-self:center">${L('You pay', 'ನೀವು ಪಾವತಿಸಬೇಕು')} <span class="ty">${x.km} ${L('km', 'ಕಿ.ಮೀ')}${x.durationMin ? ` · ~${x.durationMin} ${L('min', 'ನಿಮಿಷ')}` : ''}</span></span><span class="tot">${inr(x.total)}</span></div>`;
}
function fareBox() {
  const a = placeOf(F('fa', 's0')), b = placeOf(F('fb', 's1')), V = Store.V;
  const nowDate = new Date(), nightNow = Core.isNightRate(nowDate), istHm = Core.hm(nowDate.getTime());
  const ratePill = nightNow
    ? `<span class="chip i" style="align-self:flex-start">${ic('moon', 15)} ${L('Night rate (1.5×) · Auto-applied (22:00–05:30 IST)', 'ರಾತ್ರಿ ದರ (1.5×) · ಸ್ವಯಂ ಅನ್ವಯ (22:00–05:00 IST)')}</span>`
    : `<span class="chip o" style="align-self:flex-start">${L(`Day rate · Auto-applied (${istHm} IST)`, `ಹಗಲು ದರ · ಸ್ವಯಂ ಅನ್ವಯ (${istHm} IST)`)}</span>`;
  let out = '';
  if (a && b && a !== b) {
    const at = Core.clock({ demo: { clock: nightNow ? '23:30' : '12:00' } }, nowDate.getTime());
    out = `<div class="card pad">${fareLines(Core.fare(V, { standId: a.id, from: [a.lat, a.lon], to: [b.lat, b.lon], at }))}</div>`;
  }
  return `<div class="st" id="farebox"><h2 class="h2">${L('Check the fare', 'ದರ ಪರಿಶೀಲಿಸಿ')}</h2><div class="g2 k">${inp('fa', L('From', 'ಎಲ್ಲಿಂದ'), { opts: placeOpts(L('Choose', 'ಆಯ್ಕೆ ಮಾಡಿ')).slice(1), val: 's0' })}${inp('fb', L('To', 'ಎಲ್ಲಿಗೆ'), { opts: placeOpts('').slice(1), val: 's1' })}</div>${ratePill}${out}<p class="ty">${L('Set by the traffic administrator. Rate flips automatically between day (05:00–21:59 IST) and night (22:00–05:00 IST). No surge pricing.', 'ಸಂಚಾರ ಆಡಳಿತಾಧಿಕಾರಿ ನಿಗದಿಪಡಿಸಿದ ದರ. ಹಗಲು ಮತ್ತು ರಾತ್ರಿ ದರ IST ಸಮಯದಂತೆ ಸ್ವಯಂ ಬದಲಾಗುತ್ತದೆ.')}</p></div>`;
}
A.track = async () => { try { ui.trk = await Store.track(F('trk')) || {}; } catch (e) { ui.trk = {}; } render(); };

/* ---------- result of a check ---------- */
const RES = { ok: ['o', 'Safe to board', 'ಹತ್ತಬಹುದು', 'This driver and auto are registered and their documents are valid.', 'ಈ ಚಾಲಕ ಮತ್ತು ಆಟೋ ನೋಂದಣಿಯಾಗಿವೆ, ದಾಖಲೆಗಳು ಚಾಲ್ತಿಯಲ್ಲಿವೆ.'], docs: ['x', 'Documents have lapsed', 'ದಾಖಲೆಗಳ ಅವಧಿ ಮುಗಿದಿದೆ', 'This auto should not carry passengers until they are renewed.', 'ನವೀಕರಿಸುವವರೆಗೆ ಈ ಆಟೋ ಪ್ರಯಾಣಿಕರನ್ನು ಕರೆದೊಯ್ಯಬಾರದು.'], nonight: ['x', 'No night permission', 'ರಾತ್ರಿ ಅನುಮತಿ ಇಲ್ಲ', 'The auto is registered but may not run at this hour.', 'ಆಟೋ ನೋಂದಣಿಯಾಗಿದೆ, ಆದರೆ ಈ ಸಮಯದಲ್ಲಿ ಓಡಿಸುವಂತಿಲ್ಲ.'], suspended: ['x', 'Registration suspended', 'ನೋಂದಣಿ ಅಮಾನತಾಗಿದೆ', 'Do not board. The police have stopped this driver.', 'ಹತ್ತಬೇಡಿ. ಈ ಚಾಲಕರನ್ನು ಪೊಲೀಸರು ತಡೆದಿದ್ದಾರೆ.'], unapproved: ['w', 'Not approved yet', 'ಇನ್ನೂ ಅನುಮೋದನೆ ಆಗಿಲ್ಲ', 'The police have not finished checking this driver.', 'ಈ ಚಾಲಕರ ಪರಿಶೀಲನೆ ಇನ್ನೂ ಮುಗಿದಿಲ್ಲ.'], retired: ['x', 'Old temporary ID', 'ಹಳೆಯ ತಾತ್ಕಾಲಿಕ ಐಡಿ', 'This driver has changed autos, so this ID no longer works.', 'ಚಾಲಕರು ಆಟೋ ಬದಲಿಸಿದ್ದಾರೆ, ಈ ಐಡಿ ಈಗ ಅಮಾನ್ಯ.'], unknown: ['x', 'Not registered', 'ನೋಂದಣಿ ಇಲ್ಲ', 'We have no auto with this number. Do not board.', 'ಈ ಸಂಖ್ಯೆಯ ಆಟೋ ನಮ್ಮಲ್ಲಿ ಇಲ್ಲ. ಹತ್ತಬೇಡಿ.'], noDriver: ['w', 'No driver on this auto', 'ಈ ಆಟೋಗೆ ಚಾಲಕರಿಲ್ಲ', 'The auto is registered but no driver has signed it out.', 'ಆಟೋ ನೋಂದಣಿಯಾಗಿದೆ, ಆದರೆ ಯಾವ ಚಾಲಕರೂ ಪಡೆದಿಲ್ಲ.'], permit_expired: ['x', 'Night permit expired', 'ರಾತ್ರಿ ಪರವಾನಗಿ ಅವಧಿ ಮುಗಿದಿದೆ', 'The permission has ended. This auto may not run between 10 pm and 5 am.', 'ಅನುಮತಿ ಮುಗಿದಿದೆ. ರಾತ್ರಿ 10ರಿಂದ ಬೆಳಿಗ್ಗೆ 5ರವರೆಗೆ ಈ ಆಟೋ ಓಡಿಸುವಂತಿಲ್ಲ.'], permit_suspended: ['x', 'Night permit suspended', 'ರಾತ್ರಿ ಪರವಾನಗಿ ಅಮಾನತು', 'The police have paused this permission.', 'ಪೊಲೀಸರು ಈ ಅನುಮತಿಯನ್ನು ತಡೆಹಿಡಿದಿದ್ದಾರೆ.'], permit_cancelled: ['x', 'Night permit cancelled', 'ರಾತ್ರಿ ಪರವಾನಗಿ ರದ್ದು', 'The police have withdrawn this permission.', 'ಪೊಲೀಸರು ಈ ಅನುಮತಿಯನ್ನು ಹಿಂಪಡೆದಿದ್ದಾರೆ.'], permit_upcoming: ['w', 'Night permit not started', 'ರಾತ್ರಿ ಪರವಾನಗಿ ಇನ್ನೂ ಆರಂಭವಾಗಿಲ್ಲ', 'The permission starts on a later date.', 'ಅನುಮತಿ ಮುಂದಿನ ದಿನಾಂಕದಿಂದ ಆರಂಭವಾಗುತ್ತದೆ.'] };
function resCard(r) {
  const x = RES[r.result] || RES.unknown, c = r.card;
  const hasCh = typeof r.hasPendingChallans === 'boolean' ? r.hasPendingChallans : !!(c && c.hasPendingChallans);
  const papers = Array.isArray(r.papers) ? r.papers : (Array.isArray(r.documents) ? r.documents : []);
  const ms = r.milestones || (c && c.milestones) || [];
  const ur = c && c.idType === 'UID' ? (r.uidRatings || c.uidRatings) : null;
  const chBlock = c ? (hasCh ? `<p class="note w"><b>${L('Compliance notice:', 'ನಿಯಮ ಸೂಚನೆ:')}</b> ${L('Pending challans exist on record (amounts & violation details are hidden for privacy).', 'ಬಾಕಿ ಚಲನ್‌ಗಳಿವೆ (ಮೊತ್ತ ಮತ್ತು ವಿವರ ಗೌಪ್ಯತೆಗಾಗಿ ಮರೆಯಾಗಿವೆ).')}</p>` : `<p class="note o">${L('No pending challans on record.', 'ಯಾವುದೇ ಬಾಕಿ ಚಲನ್ ಇಲ್ಲ.')}</p>`) : '';
  const papersBlock = papers.length ? `<div class="card pad st0"><h3 class="h3">${L('Papers & Documents', 'ದಾಖಲೆಗಳು ಮತ್ತು ಪತ್ರಗಳು')}</h3><ul class="list">${papers.map(p => `<li class="row bt wr sm"><span><b>${esc(p.label)}</b><br><span class="ty ltr">${esc(p.number || '—')}${p.expiry ? ' · ' + day(p.expiry) : ''}</span></span><span class="row" style="gap:.4rem"><span class="chip ${p.status === 'Verified' ? 'o' : p.status === 'Expired' ? 'x' : 'w'}">${esc(p.status)}</span>${p.imageUrl ? `<a class="btn s m" href="${esc(p.imageUrl)}" target="_blank" rel="noopener">${L('View Sample', 'ಮಾದರಿ ನೋಡಿ')}</a>` : ''}</span></li>`).join('')}</ul></div>` : '';
  const msBlock = ms.length ? `<div class="card pad st0"><h3 class="h3">${L('Police Milestones & Rewards', 'ಪೊಲೀಸ್ ಮೈಲಿಗಲ್ಲು ಮತ್ತು ಪ್ರಶಸ್ತಿಗಳು')}</h3><ul class="list">${ms.map(m => `<li class="st0 sm"><b>🏆 ${esc(m.title)}</b>${m.note ? `<span>${esc(m.note)}</span>` : ''}<span class="ty">${day(m.at)}</span></li>`).join('')}</ul></div>` : '';
  const uidBlock = c ? (c.idType === 'UID' && ur ? `<div class="card pad st0"><div class="row bt wr"><h3 class="h3">${L('Passenger Ratings & Badges (UID)', 'ಪ್ರಯಾಣಿಕರ ರೇಟಿಂಗ್ ಮತ್ತು ಬ್ಯಾಡ್ಜ್ (UID)')}</h3><span class="chip o num">★ ${ur.avg} (${ur.count} ${L('rides', 'ಸವಾರಿ')})</span></div>${ur.badges && ur.badges.length ? `<div class="row wr">${ur.badges.map(b => `<span class="chip i">${esc(tr('badge', b.k))} · ${b.count}</span>`).join('')}</div>` : `<span class="ty">${L('No passenger badges awarded yet.', 'ಇನ್ನೂ ಬ್ಯಾಡ್ಜ್ ಇಲ್ಲ.')}</span>`}</div>` : `<p class="note i sm">${L('Temporary / Rented Auto (TUID): UID-only passenger ratings and badges are not displayed for rented autos.', 'ತಾತ್ಕಾಲಿಕ / ಬಾಡಿಗೆ ಆಟೋ (TUID): ರೇಟಿಂಗ್ ಮತ್ತು ಬ್ಯಾಡ್ಜ್‌ಗಳು ಶಾಶ್ವತ ಯುಐಡಿ ಚಾಲಕರಿಗೆ ಮಾತ್ರ.')}</p>`) : '';
  return `<div class="res ${x[0]}">${ic(x[0] === 'o' ? 'check' : 'x', 44)}<div><b>${L(x[1], x[2])}</b><span class="sm">${L(x[3], x[4])}</span></div></div>
  ${c ? `<div class="card pad st"><div class="row" style="align-items:flex-start;gap:1rem">${face(c, 84)}<div class="st0"><b class="h2">${esc(r.driverName || nm(c))}</b><span class="row wr" style="gap:.35rem"><span class="ty">${esc(r.smgId || c.smg || '')}</span>${r.isVerified || (c.docsOk && r.status === 'Active') ? `<span class="chip o">${L('Verified', 'ಪರಿಶೀಲಿತ')}</span>` : `<span class="chip w">${esc(r.status || '')}</span>`}</span><span class="plate big">${esc(r.plate || c.plate)}</span></div></div><p class="sm b">${L('Does the face and the plate match the auto in front of you?', 'ಮುಖ ಮತ್ತು ನಂಬರ್ ಪ್ಲೇಟ್ ನಿಮ್ಮ ಮುಂದಿರುವ ಆಟೋಗೆ ಹೊಂದುತ್ತದೆಯೇ?')}</p>${btn('viewDlRc', ic('doc', 18) + ' ' + L('View Driver DL & RC (Redacted Sample)', 'ಚಾಲಕರ DL ಮತ್ತು RC ನೋಡಿ'), 'f m', `data-v="${c.id}"`)}<dl class="kv"><dt>${L('Auto', 'ಆಟೋ')}</dt><dd>${esc(c.model || '-')}</dd><dt>${L('ID checked', 'ಪರಿಶೀಲಿಸಿದ ಐಡಿ')}</dt><dd><span class="idc">${esc(r.code)}</span> ${c.idType === 'TUID' ? `<span class="chip w">${L('Temporary / Rented (TUID)', 'ತಾತ್ಕಾಲಿಕ / ಬಾಡಿಗೆ (TUID)')}</span>` : `<span class="chip i">${L('Permanent UID', 'ಶಾಶ್ವತ UID')}</span>`}</dd><dt>${L('Night permit', 'ರಾತ್ರಿ ಪರವಾನಗಿ')}</dt><dd>${c.permitSt && c.permitSt !== 'none' ? chip(c.permitSt) : `<span class="chip">${L('None', 'ಇಲ್ಲ')}</span>`}</dd>${c.idType === 'UID' && c.r ? `<dt>${L('Rating', 'ರೇಟಿಂಗ್')}</dt><dd>${c.r.n ? `${c.r.driver.toFixed(1)} ${L('from', 'ರಿಂದ')} ${c.r.n} ${L('rides', 'ಸವಾರಿ')}` : L('New driver', 'ಹೊಸ ಚಾಲಕರು')}</dd>` : ''}</dl><p class="ty">${L('Phone number, live GPS, and fine details are hidden for privacy.', 'ಫೋನ್ ಸಂಖ್ಯೆ, ಲೈವ್ ಜಿಪಿಎಸ್ ಮತ್ತು ದಂಡದ ವಿವರಗಳನ್ನು ಗೌಪ್ಯತೆಗಾಗಿ ಮರೆಮಾಡಲಾಗಿದೆ.')}</p></div>${papersBlock}${uidBlock}${msBlock}${chBlock}` : r.plate ? `<div class="card pad"><span class="plate big">${esc(r.plate)}</span></div>` : ''}`;
}
function vCheck() {
  const r = ui.res; SAY = r ? L(RES[r.result][1], RES[r.result][2]) + '. ' + L(RES[r.result][3], RES[r.result][4]) + (r.card ? ' ' + L('Driver', 'ಚಾಲಕ') + ' ' + nm(r.card) + ', ' + r.card.plate : '') : '';
  return page(`<h1 class="h1">${L('Auto check', 'ಆಟೋ ಪರಿಶೀಲನೆ')}</h1>${r ? resCard(r) : ''}${r && r.result !== 'ok' ? btn('report', ic('flag', 20) + ' ' + L('Tell the traffic police', 'ಸಂಚಾರ ಪೊಲೀಸರಿಗೆ ತಿಳಿಸಿ'), 'd f') : ''}<section class="card pad st"><h2 class="h3">${L('Check another', 'ಇನ್ನೊಂದು ಪರಿಶೀಲಿಸಿ')}</h2>${checkBox('KA-14-ZY-1111')}</section>`, { back: 1, cls: 'nar' });
}
async function check(c) { const clean = typeof parseQrCode === 'function' ? parseQrCode(c) : String(c || '').trim(); ui.f.chk = clean; try { ui.res = await Store.lookup(clean); ui.f.rplate = ui.res.card ? ui.res.card.plate : /^[A-Z]{2}/.test(clean.toUpperCase()) ? clean.toUpperCase() : ''; go('check'); } catch (e) { toast(errText(e), 1); } }
A.check = () => F('chk').trim() ? check(F('chk')) : toast(errText({ key: 'needNo' }), 1);
const FILE = {};
/* ---------- report without an account ---------- */
A.report = () => { ui.sheet = 'report'; render(); };
const SHIVAMOGGA_POLICE_WHATSAPP = '919480803300';
const waLink = t => 'https://wa.me/' + (Store.V.settings.wa || SHIVAMOGGA_POLICE_WHATSAPP).replace(/\D/g, '') + '?text=' + encodeURIComponent(t);
function buildComplaintWaText(opts) {
  opts = opts || {};
  const t = opts.trip, me = Store.V.me;
  const lines = ['Payana — Shivamogga Auto Complaint'];
  const plate = (t && t.expect && t.expect.plate) || opts.plate || '';
  const drvName = (t && t.expect && t.expect.name) || '';
  if (plate) lines.push('Vehicle Number: ' + plate);
  if (drvName) lines.push('Driver Name: ' + drvName);
  if (opts.kind) lines.push('Category: ' + tr('kind', opts.kind));
  lines.push('Description: ' + (opts.text || '(Please describe the issue)'));
  if (me && me.name) lines.push('Passenger: ' + me.name + (me.phone ? ' (' + me.phone + ')' : ''));
  lines.push('Date/Time: ' + when(Store.now()));
  if (t) lines.push('Trip: ' + t.id + ' · ' + fromName(t) + ' → ' + toName(t));
  return lines.join('\n');
}
function shReport() {
  const waMsg = buildComplaintWaText({ plate: F('rplate'), text: F('rtext'), kind: F('rtext').length > 5 ? Core.sortText(F('rtext')) : 'other' });
  return shell(L('Report an auto', 'ಆಟೋ ಬಗ್ಗೆ ದೂರು'), `${inp('rplate', L('Number plate, if you saw it', 'ನಂಬರ್ ಪ್ಲೇಟ್ (ನೋಡಿದ್ದರೆ)'), { ph: 'KA-14-ZY-1234' })}${inp('rtext', L('What happened?', 'ಏನಾಯಿತು?'), { area: 1, ph: L('For example: driver asked ₹30 extra at the bus stand', 'ಉದಾ: ಬಸ್ ನಿಲ್ದಾಣದಲ್ಲಿ ₹30 ಹೆಚ್ಚು ಕೇಳಿದರು') })}<div class="row wr">${micBtn('rtext')}${fileBtn('rphoto', ui.f.rphoto ? L('Photo added', 'ಫೋಟೋ ಸೇರಿಸಲಾಗಿದೆ') : L('Add a photo', 'ಫೋಟೋ ಸೇರಿಸಿ'))}</div>${ui.micErr ? `<p class="ferr" id="micMsg">${esc(ui.micErr)}</p>` : ''}${F('rtext').length > 5 ? `<p class="note i">${L('This will be sorted as', 'ಇದನ್ನು ಹೀಗೆ ವಿಂಗಡಿಸಲಾಗುತ್ತದೆ')}: <b>${tr('kind', Core.sortText(F('rtext')))}</b>. ${L('An officer confirms it.', 'ಅಧಿಕಾರಿ ದೃಢಪಡಿಸುತ್ತಾರೆ.')}</p>` : ''}${btn('sendReport', L('Send to the traffic police desk', 'ಸಂಚಾರ ಪೊಲೀಸ್ ವಿಭಾಗಕ್ಕೆ ಕಳುಹಿಸಿ'), 'f')}<a class="btn wa f" href="${waLink(waMsg)}" target="_blank" rel="noopener noreferrer">${ic('wa', 20)} ${L('Send on WhatsApp', 'ವಾಟ್ಸ್‌ಆ್ಯಪ್‌ನಲ್ಲಿ ಕಳುಹಿಸಿ')}</a>`);
}
A.sendReport = async () => { const o = await run('complain', { plate: F('rplate'), text: F('rtext'), photo: ui.f.rphoto }); if (o) { ui.sheet = null; ['rplate', 'rtext', 'rphoto'].forEach(k => delete ui.f[k]); render(); toast(L('Sent. Your complaint number is ', 'ಕಳುಹಿಸಲಾಗಿದೆ. ನಿಮ್ಮ ದೂರು ಸಂಖ್ಯೆ ') + o.id); ui.f.trk = o.id; } };
FILE.rphoto = async f => { ui.f.rphoto = await shrink(f, 300); render(); };
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let activeRec = null;
const MIC_LANGS = [['en-IN', 'English'], ['kn-IN', 'ಕನ್ನಡ'], ['hi-IN', 'हिन्दी']];
const micLangNow = () => ui.f.micLang || (LANG === 'kn' ? 'kn-IN' : LANG === 'hi' ? 'hi-IN' : 'en-IN');
function micBtn(id) {
  if (!SR || window.claude) return `<span class="ty">${L('Voice input is not supported in this browser. Please type your complaint.', 'ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಧ್ವನಿ ಇನ್‌ಪುಟ್ ಲಭ್ಯವಿಲ್ಲ.')}</span>`;
  const curL = micLangNow(), listening = ui.micOn === id;
  const sel = `<select class="in" data-f="micLang" aria-label="Voice language" style="width:auto;min-height:2.75rem;padding:.35rem .65rem;font-size:.875rem">${MIC_LANGS.map(([v, l]) => `<option value="${v}" ${curL === v ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
  return `<div class="row wr" style="gap:.4rem">${sel}${listening ? btn('micStop', ic('stop', 18) + ' ' + L('Listening... Stop', 'ಕೇಳುತ್ತಿದೆ... ನಿಲ್ಲಿಸಿ'), 'd m', `data-v="${id}"`) : btn('mic', ic('mic', 18) + ' ' + L('Speak', 'ಮಾತನಾಡಿ'), 's m', `data-v="${id}"`)}</div>`;
}
A.micStop = () => {
  if (activeRec) { try { activeRec.stop(); } catch (e) { } activeRec = null; }
  ui.micOn = null; render();
};
A.mic = el => {
  const id = el.dataset.v;
  if (!SR) { ui.micErr = L('Speech recognition is not supported in this browser. Please use Chrome/Edge or type.', 'ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಧ್ವನಿ ಗುರುತಿಸುವಿಕೆ ಲಭ್ಯವಿಲ್ಲ.'); return render(); }
  if (activeRec) { try { activeRec.stop(); } catch (e) { } activeRec = null; }
  ui.micErr = ''; ui.micOn = id;
  const r = activeRec = new SR();
  r.lang = micLangNow();
  r.continuous = false;
  r.interimResults = true;
  const baseText = F(id);
  r.onresult = e => {
    let spoken = '';
    for (let i = 0; i < e.results.length; i++) spoken += e.results[i][0].transcript;
    const next = (baseText ? baseText + ' ' : '') + spoken.trim();
    ui.f[id] = next.trim();
    const ta = document.querySelector(`[data-f="${id}"]`);
    if (ta) ta.value = ui.f[id];
  };
  r.onerror = e => {
    const code = e && e.error;
    ui.micOn = null; activeRec = null;
    ui.micErr = code === 'not-allowed' || code === 'service-not-allowed'
      ? L('Microphone permission denied. Allow mic access in browser settings and try again.', 'ಮೈಕ್ರೋಫೋನ್ ಅನುಮತಿ ನಿರಾಕರಿಸಲಾಗಿದೆ.')
      : code === 'no-speech'
        ? L('No speech detected. Tap Speak and talk clearly into the mic.', 'ಯಾವುದೇ ಮಾತು ಕೇಳಿಸಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.')
        : L('Could not capture voice. Try again or type your complaint.', 'ಧ್ವನಿ ದಾಖಲಾಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ ಅಥವಾ ಟೈಪ್ ಮಾಡಿ.');
    render();
  };
  r.onend = () => {
    if (activeRec === r) { activeRec = null; ui.micOn = null; render(); }
  };
  try { r.start(); render(); } catch (e) { ui.micOn = null; activeRec = null; ui.micErr = L('Unable to start microphone.', 'ಮೈಕ್ರೋಫೋನ್ ಆರಂಭಿಸಲು ಆಗಲಿಲ್ಲ.'); render(); }
};

/* ---------- sign up ---------- */
function vJoin() {
  const drv = ui.role === 'driver', own = F('own', '1') === '1';
  if (!drv) { SAY = L('Create your passenger account.', 'ಪ್ರಯಾಣಿಕರ ಖಾತೆ ತೆರೆಯಿರಿ.'); TITLE = L('Create your account', 'ಖಾತೆ ತೆರೆಯಿರಿ'); return page(`<p class="note i">${L('This number is new here. Add your name to finish.', 'ಈ ಸಂಖ್ಯೆ ಹೊಸದು. ಹೆಸರು ಸೇರಿಸಿ ಮುಗಿಸಿ.')}</p><section class="card pad st">${inp('jname', L('Your name', 'ನಿಮ್ಮ ಹೆಸರು'))}${consent()}${btn('join', L('Create account', 'ಖಾತೆ ತೆರೆಯಿರಿ'), 'f')}</section>`, { back: 'logout', cls: 'nar' }); }
  const S = own ? 5 : 4, n = Math.min(ui.js || 1, S), pg = !own && n === 4 ? 5 : n;
  const dc = k => `<fieldset class="card pad st" style="margin:0"><legend class="h3" style="float:left;width:100%;padding:0">${tr('docs', k)}</legend><div class="g2" style="clear:both">${inp(k + 'no', L('Number', 'ಸಂಖ್ಯೆ'))}${inp(k + 'exp', L('Valid until', 'ಮಾನ್ಯತೆ ಅಂತ್ಯ'), { type: 'date' })}</div><div>${ui.f[k + 'file'] ? `<img class="pcard-img" src="${esc(ui.f[k + 'file'])}" alt="" style="max-height:8rem;margin-bottom:.4rem">` : `<div class="doc-empty-frame" style="padding:.85rem;margin-bottom:.4rem"><span class="ty">${L('No photo uploaded — Upload real document', 'ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಆಗಿಲ್ಲ')}</span></div>`}<label class="btn s m" style="cursor:pointer">${ic('cam', 18)} ${ui.f[k + 'file'] ? L('Replace Real Photo', 'ಫೋಟೋ ಬದಲಿಸಿ') : L('Upload Real Photo', 'ನೈಜ ಫೋಟೋ ಅಪ್‌ಲೋಡ್')}<input type="file" accept="image/*" capture="environment" data-file="doc" data-k="${k}" hidden></label></div></fieldset>`;
  const T = { 1: L('About you', 'ನಿಮ್ಮ ಬಗ್ಗೆ'), 2: L('Your licence', 'ನಿಮ್ಮ ಪರವಾನಗಿ'), 3: L('Your auto', 'ನಿಮ್ಮ ಆಟೋ'), 4: L('Auto papers', 'ಆಟೋ ದಾಖಲೆ'), 5: L('Send for checking', 'ಪರಿಶೀಲನೆಗೆ ಕಳುಹಿಸಿ') }[pg]; SAY = T;
  const body = pg === 1 ? `<section class="card pad st"><div class="row wr">${ui.f.jphoto ? `<img class="face" width="72" height="72" src="${esc(ui.f.jphoto)}" alt="">` : `<span class="face face-init" style="width:72px;height:72px;font-size:14px">${L('Photo', 'ಫೋಟೋ')}</span>`}<label class="btn s m" style="cursor:pointer">${ic('cam', 18)} ${ui.f.jphoto ? L('Change Real Photo', 'ಫೋಟೋ ಬದಲಿಸಿ') : L('Upload Real Photo', 'ನೈಜ ಫೋಟೋ ಅಪ್‌ಲೋಡ್')}<input type="file" accept="image/*" capture="environment" data-file="jphoto" hidden></label></div>${inp('jname', L('Name as on the licence', 'ಪರವಾನಗಿಯಲ್ಲಿರುವ ಹೆಸರು'))}<div class="g2">${inp('ja', L('Aadhaar, last 4 digits', 'ಆಧಾರ್ ಕೊನೆಯ 4 ಅಂಕಿ'), { at: 'inputmode="numeric" maxlength="4"' })}${inp('jg', L('Gender', 'ಲಿಂಗ'), { opts: [['M', L('Man', 'ಪುರುಷ')], ['F', L('Woman', 'ಮಹಿಳೆ')]] })}</div></section>`
    : pg === 2 ? dc('dl') + dc('badge')
    : pg === 3 ? `${seg('own', own ? '1' : '0', [['1', L('My own', 'ನನ್ನದೇ')], ['0', L('Rented', 'ಬಾಡಿಗೆ')]])}<p class="note i">${own ? L('You get a UID. It is permanent and tied to you and your auto.', 'ನಿಮಗೆ ಯುಐಡಿ ಸಿಗುತ್ತದೆ. ಇದು ಶಾಶ್ವತ, ನಿಮಗೂ ನಿಮ್ಮ ಆಟೋಗೂ ಜೋಡಣೆಯಾಗಿರುತ್ತದೆ.') : L('You get a TUID. It changes each time you rent a different auto.', 'ನಿಮಗೆ ಟಿಯುಐಡಿ ಸಿಗುತ್ತದೆ. ಬೇರೆ ಆಟೋ ಬಾಡಿಗೆ ಪಡೆದಾಗಲೆಲ್ಲ ಬದಲಾಗುತ್ತದೆ.')}</p>${own ? `<section class="card pad st">${inp('vp', L('Number plate', 'ನಂಬರ್ ಪ್ಲೇಟ್'), { ph: 'KA-14-ZY-1234' })}${inp('vm', L('Make and fuel', 'ಮಾದರಿ ಮತ್ತು ಇಂಧನ'), { ph: 'Bajaj RE CNG' })}</section>` : ''}`
    : pg === 4 ? Core.DOCS.vehicle.map(dc).join('')
    : `<section class="card pad st"><dl class="kv"><dt>${L('Name', 'ಹೆಸರು')}</dt><dd class="b">${esc(F('jname'))}</dd><dt>${tr('docs', 'dl')}</dt><dd>${esc(F('dlno'))}</dd>${own ? `<dt>${L('Auto', 'ಆಟೋ')}</dt><dd>${F('vp') ? `<span class="plate">${esc(F('vp').toUpperCase())}</span>` : ''}</dd>` : ''}</dl><p class="note i">${L('Passengers will see your name, photo, plate, rating and whether your papers are valid. Officers see the full record.', 'ಪ್ರಯಾಣಿಕರಿಗೆ ನಿಮ್ಮ ಹೆಸರು, ಫೋಟೋ, ನಂಬರ್ ಪ್ಲೇಟ್, ರೇಟಿಂಗ್ ಮತ್ತು ದಾಖಲೆ ಸ್ಥಿತಿ ಕಾಣುತ್ತದೆ. ಅಧಿಕಾರಿಗಳು ಪೂರ್ಣ ದಾಖಲೆ ನೋಡುತ್ತಾರೆ.')}</p>${ui.cok ? '' : consent()}</section>`;
  TITLE = L('Driver sign-up', 'ಚಾಲಕರ ನೋಂದಣಿ'); return page(`<div class="st0"><div class="steps">${Array.from({ length: S }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</div><div class="row bt"><h2 class="h1">${T}</h2><button class="lk" data-a="fill">${L('Use sample details', 'ಮಾದರಿ ವಿವರ ಬಳಸಿ')}</button></div></div>${body}${n < S ? btn('jsN', L('Next', 'ಮುಂದೆ'), 'f') : btn('join', L('Send to the traffic police', 'ಸಂಚಾರ ಪೊಲೀಸರಿಗೆ ಕಳುಹಿಸಿ'), 'f')}`, { back: n > 1 ? 'jsB' : 'logout', cls: 'nar' });
}
A.jsN = () => { const n = ui.js || 1; if (n === 1 && !F('jname').trim()) return toast(errText({ key: 'needName' }), 1); if (n === 1 && !/^\d{4}$/.test(F('ja'))) return toast(errText({ key: 'needAadhaar' }), 1); if (n === 2 && !F('dlno').trim()) return toast(errText({ key: 'needNo' }), 1); if (n === 3 && F('own', '1') === '1' && !F('vp').trim()) return toast(errText({ key: 'badPlate' }), 1); ui.js = n + 1; scrollTo(0, 0); render(); };
A.jsB = () => { ui.js--; scrollTo(0, 0); render(); };
A.own = el => { ui.f.own = el.dataset.v; render(); };
A.fill = () => { const own = F('own', '1') === '1', n = 1000 + Math.floor(Math.random() * 8999), d = x => Core.dateStr(Date.now() + x * Core.DAY); Object.assign(ui.f, { jname: F('jname') || 'Sample Driver ' + n, ja: String(n), vp: 'KA-14-ZY-' + n, vm: 'Bajaj RE CNG' }); ['dl', 'badge'].concat(Core.DOCS.vehicle).forEach((k, i) => { ui.f[k + 'no'] = k.toUpperCase() + '-SMPL-' + (n + i); ui.f[k + 'exp'] = d(200 + i * 60); }); ui.js = own ? 5 : 4; render(); };
FILE.jphoto = async f => { ui.f.jphoto = await shrink(f, 900, 0.75); render(); };
FILE.doc = async (f, el) => { ui.f[el.dataset.k + 'file'] = await shrink(f, 900, 0.75); render(); };
A.join = async () => {
  const dk = k => ({ no: F(k + 'no'), exp: F(k + 'exp'), file: ui.f[k + 'file'] }), own = F('own', '1') === '1'; let p = { name: F('jname'), consent: !!F('ok'), train: !!F('train') };
  if (ui.role === 'driver') { p = Object.assign(p, { aadhaar4: F('ja'), gender: F('jg', 'M'), owns: own, photo: ui.f.jphoto, dl: dk('dl'), badge: dk('badge') }); if (own) { p.vehicle = { plate: F('vp'), model: F('vm') }; Core.DOCS.vehicle.forEach(k => { p.vehicle[k] = dk(k); }); } }
  if (await run(ui.role === 'driver' ? 'registerDriver' : 'registerPassenger', p)) { ui.f = {}; ui.js = 1; ui.done = null; welcome(); }
};
