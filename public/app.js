/* Page control: which screen shows, clicks, live updates, maps, the demo guide. */
'use strict';
const VIEWS = { login: vLogin, join: vJoin, check: vCheck, local: vLocal, settings: vSettings, data: vData, terms: vTerms, ride: vRide, drive: vDrive, police: vPolice };
const SHEETS = { report: shReport, sos: shSos, lost: shLost, complain: shComplain, qr: shQr, profile: shProfile, safetyProfile: shSafetyProfile, bribe: shBribe, rideDetail: shRideDetail, docLight: shDocLight, dlRc: shDlRc, driver: shDriver, veh: shVeh, permit: shPermit, case: shCase, challan: shChallan, import: shImport, wa: shWa, stand: shStand, langs: shLangs, more: shMore, track: shTrack, consent: shConsent, notes: shNotes, demo: shDemo };
let dirty = false, lastView = '';
function render() {
  const need_ = { ride: 'passenger', drive: 'driver', police: ['officer', 'admin'] }[ui.view]; if (need_ && !(Store.V.me && [].concat(need_).includes(Store.actor.role))) ui.view = Store.V.me ? roleHome() : 'login'; if (ui.view === 'local' && !Store.V.me) ui.view = 'login'; if (ui.view === 'join' && Store.actor.role !== 'guest') ui.view = Store.V.me ? roleHome() : 'login'; if (ui.view === 'login' && Store.V.me) ui.view = roleHome(); if (needsTerms() && !['data', 'terms'].includes(ui.view)) ui.sheet = 'consent'; TITLE = BAND = '';
  const ae = document.activeElement, id = ae && ae.id, s0 = id && 'selectionStart' in ae ? ((() => { try { return ae.selectionStart; } catch (e) { return null; } })()) : null, sh = $('.sheet'), st = sh ? sh.scrollTop : 0, side = $('.sidel'), sl = side ? side.scrollTop : 0, tb = $('.tabs'), tl = tb ? tb.scrollLeft : 0; let html;
  try { html = (VIEWS[ui.view] || vLogin)(); } catch (e) { console.error(e); html = page(`<p class="note x">${errText(e)}</p>`); }
  let sheet = ''; if (ui.sheet && SHEETS[ui.sheet]) try { sheet = SHEETS[ui.sheet](); } catch (e) { console.error(e); ui.sheet = null; }
  $('#root').innerHTML = html + sheet + (ui.tut && Store.V.me && !ui.sheet ? vTut() : '');
  document.body.style.overflow = sheet || ui.tut ? 'hidden' : '';
  if (id) { const e = document.getElementById(id); if (e && e !== document.activeElement) { e.focus({ preventScroll: true }); try { if (s0 != null) e.setSelectionRange(s0, s0); } catch (x) { } } }
  const s2 = $('.sheet'); if (s2) s2.scrollTop = st; const sd = $('.sidel'); if (sd) sd.scrollTop = sl; const t2 = $('.tabs'); if (t2) t2.scrollLeft = tl;
  maps(); bindSig(); dirty = false;
  const key = ui.view + '|' + ui.sub + '|' + (ui.sheet || ''); if (key !== lastView) { lastView = key; if (keep.get('autoVoice') && !ui.sheet && !ui.tut) A.say(); }
}
const setHash = v => { try { history.replaceState(null, '', location.pathname + location.search + (['login', 'join'].includes(v) ? '' : '#' + v)); } catch (e) { } };
const hush = () => { const t = $('#toast'); if (t) t.hidden = true; };
function go(v, sub, isBack) { hush(); if (v === 'home') v = 'login'; if (!isBack && v !== ui.view && ui.view !== 'join') { ui.hist.push([ui.view, ui.sub]); if (ui.hist.length > 12) ui.hist.shift(); } if (v === roleHome() && !isBack) ui.hist = []; const keepS = ui.view === v ? ui.sub : null; ui.view = v; ui.sub = sub || keepS; ui.sheet = null; Voice.stop(); setHash(v); scrollTo(0, 0); render(); }
function tab(v) { hush(); if (Store.V.me) ui.view = roleHome(); setHash(ui.view); ui.sub = v; ui.sheet = null; delete ui.f.q; ui.ins = null; Voice.stop(); scrollTo(0, 0); render(); }
async function run(type, p) { try { const o = await Store.act(type, p); return o || {}; } catch (e) { toast(errText(e), 1); return null; } }
A.go = el => go(el.dataset.v); A.tab = el => tab(el.dataset.v); A.back = () => { const h = ui.hist.pop(); h && VIEWS[h[0]] ? go(h[0], h[1], 1) : go(Store.V.me ? roleHome() : 'login'); }; A.close = () => { ui.sheet = null; ui.sure = 0; render(); };
A.say = () => Voice.on ? Voice.stop() : Voice.say(() => { const t = TITLE, b = BAND; if (ui.view in VIEWS) VIEWS[ui.view](); TITLE = t; BAND = b; return SAY; }); A.demo = () => { ui.sheet = 'demo'; render(); };
A.notes = () => { ui.sheet = 'notes'; render(); run('readNotes'); };
function shNotes() { const N = [...(Store.V.notes || [])].reverse(); return shell(L('Messages', 'ಸಂದೇಶಗಳು'), N.length ? `<ul class="card list">${N.slice(0, 30).map(n => `<li><button class="row bt" data-a="noteGo" data-v="${esc(n.go || '')}" style="width:100%;border:0;background:none;text-align:left;padding:0"><span><b>${esc(L(n.en, n.kn))}</b><br><span class="ty">${when(n.at)}</span></span>${ic('go')}</button></li>`).join('')}</ul>` : `<p class="note">${L('No messages.', 'ಸಂದೇಶ ಇಲ್ಲ.')}</p>`); }
A.noteGo = el => { const m = { home: 'dhome', rides: Store.actor.role === 'driver' ? 'dhome' : 'rides', permit: 'dpermit', challans: Store.actor.role === 'driver' ? 'dchallan' : 'challans', docs: Store.actor.role === 'driver' ? 'ddocs' : 'docs', cases: Store.actor.role === 'passenger' ? 'pcases' : 'cases' }; tab(m[el.dataset.v] || el.dataset.v); };

/* ---------- demo guide: one tap takes the presenter to each step ---------- */
const STEPS = [
  ['gBook', 'Passenger books from the railway station', 'ಪ್ರಯಾಣಿಕರು ರೈಲ್ವೆ ನಿಲ್ದಾಣದಿಂದ ಬುಕ್ ಮಾಡುತ್ತಾರೆ', 'See the approved fare, then check the auto with "wrong auto".', 'ನಿಗದಿತ ದರ ನೋಡಿ, ನಂತರ "ತಪ್ಪು ಆಟೋ" ಮೂಲಕ ಪರಿಶೀಲಿಸಿ.'],
  ['gCharge', 'Driver charges more', 'ಚಾಲಕರು ಹೆಚ್ಚು ಕೇಳುತ್ತಾರೆ', 'Enter the amount taken. The extra is worked out.', 'ಪಡೆದ ಮೊತ್ತ ನಮೂದಿಸಿ. ಹೆಚ್ಚುವರಿ ಲೆಕ್ಕವಾಗುತ್ತದೆ.'],
  ['gBlock', 'Ravi asks for a night permit with an old challan', 'ಹಳೆ ಚಲನ್ ಇರುವ ರವಿ ರಾತ್ರಿ ಪರವಾನಗಿ ಕೇಳುತ್ತಾರೆ', 'The 30-day rule stops it. He rents, so he has a TUID.', '30 ದಿನದ ನಿಯಮ ತಡೆಯುತ್ತದೆ. ಬಾಡಿಗೆ ಆಟೋ, ಆದ್ದರಿಂದ ಟಿಯುಐಡಿ.'],
  ['gPermit', 'Officer approves Lakshmi\'s permit', 'ಅಧಿಕಾರಿ ಲಕ್ಷ್ಮಿಯವರ ಪರವಾನಗಿ ಅನುಮೋದಿಸುತ್ತಾರೆ', 'Read the letter and the rule check, approve, open the PDF.', 'ಪತ್ರ ಮತ್ತು ನಿಯಮ ಪರಿಶೀಲನೆ ನೋಡಿ, ಅನುಮೋದಿಸಿ, ಪಿಡಿಎಫ್ ತೆರೆಯಿರಿ.'],
  ['gNight', '11:30 pm inspection', 'ರಾತ್ರಿ 11:30ರ ತಪಾಸಣೆ', 'Prakash\'s permit has expired. Record it and issue a challan.', 'ಪ್ರಕಾಶ್ ಅವರ ಪರವಾನಗಿ ಮುಗಿದಿದೆ. ದಾಖಲಿಸಿ ಚಲನ್ ನೀಡಿ.'],
  ['gDesk', 'Senior officer sees everything', 'ಹಿರಿಯ ಅಧಿಕಾರಿ ಎಲ್ಲವನ್ನೂ ನೋಡುತ್ತಾರೆ', 'Dashboard, repeat cases, stand demand and the activity log.', 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್, ಪುನರಾವರ್ತಿತ ಪ್ರಕರಣ, ನಿಲ್ದಾಣ ಬೇಡಿಕೆ, ದಾಖಲೆ.']];
function shDemo() { const c = Store.V.demo.clock; return shell(L('Demo guide', 'ಡೆಮೊ ಮಾರ್ಗದರ್ಶಿ'), `<ul class="card list">${STEPS.map((s, i) => `<li><button class="row" data-a="${s[0]}" style="width:100%;border:0;background:none;text-align:left;padding:0;gap:.875rem"><span class="chip i num" style="font-size:1rem">${i + 1}</span><span class="grow"><b>${L(s[1], s[2])}</b><br><span class="ty">${L(s[3], s[4])}</span></span>${ic('go')}</button></li>`).join('')}</ul><div class="st0"><b class="sm">${L('Time in the app', 'ಆ್ಯಪ್‌ನ ಸಮಯ')}</b>${seg('clock', c || '', [['', L('Real time', 'ನೈಜ ಸಮಯ')], ['15:00', L('3 pm', 'ಮಧ್ಯಾಹ್ನ 3')], ['23:30', L('11:30 pm', 'ರಾತ್ರಿ 11:30')]])}</div><label class="ck"><input type="checkbox" data-a="autoDrv" ${ui.auto === false ? '' : 'checked'}><span>${L('Play the driver for me. Turn off if a teammate is the driver on another device.', 'ಚಾಲಕರ ಪಾತ್ರ ತಾನಾಗಿ ನಡೆಯಲಿ. ಬೇರೆ ಸಾಧನದಲ್ಲಿ ಸ್ನೇಹಿತರು ಚಾಲಕರಾಗಿದ್ದರೆ ಆಫ್ ಮಾಡಿ.')}</span></label>${btn('reset', ui.sureR ? L('Yes, clear and start again', 'ಹೌದು, ಅಳಿಸಿ ಮತ್ತೆ ಆರಂಭಿಸಿ') : L('Reset sample data', 'ಮಾದರಿ ಡೇಟಾ ಮರುಹೊಂದಿಸಿ'), (ui.sureR ? 'd' : 's') + ' f')}`); }
A.clock = el => run('demoClock', { at: el.dataset.v }); A.autoDrv = el => { ui.auto = el.checked; };
A.reset = async () => { if (!ui.sureR) { ui.sureR = 1; return render(); } ui.sureR = 0; ui.f = {}; ui.done = null; await Store.reset(); ui.tut = null; go('login'); toast(L('Sample data is fresh again.', 'ಮಾದರಿ ಡೇಟಾ ಹೊಸದಾಗಿದೆ.')); };
const as = async (role, id, v, sub) => { try { await quick(role, id); ui.f = {}; ui.ins = null; ui.tut = null; ui.done = null; ui.hist = []; go(v, sub); return true; } catch (e) { toast(errText(e), 1); } };
const setClock = async at => { if ((Store.V.demo.clock || '') !== (at || '')) await run('demoClock', { at }); };
A.gBook = async () => { if (await as('passenger', '5550020001', 'ride', 'book')) { await setClock('15:00'); ui.done = null; ui.auto = true; Object.assign(ui.f, { bs: 'rly', bd: 's6' }); render(); } };
A.gCharge = async () => { if (await as('passenger', '5550020001', 'ride', 'book')) { const t = Store.V.trips.find(x => x.status === 'completed'); if (!liveTrip() && t) ui.done = t.id; render(); } };
A.gBlock = async () => as('driver', '5550010002', 'drive', 'dpermit'); A.gPermit = async () => { if (await as('police', 'SMG-TP-101', 'police', 'permits')) { ui.oid = 'NP-0021'; ui.sheet = Store.V.permits.some(p => p.id === 'NP-0021') ? 'permit' : null; render(); } };
A.gNight = async () => { if (await as('police', 'SMG-TP-101', 'police', 'inspect')) { await setClock('23:30'); insLook('KA-14-ZY-1185'); } }; A.gDesk = () => as('police', 'SMG-TA-001', 'police', 'over');
A.tryStands = () => as('police', 'SMG-TP-101', 'police', 'stands'); A.tryRides = A.gCharge; A.tryInspect = A.gNight; A.tryCases = () => as('police', 'SMG-TP-101', 'police', 'cases'); A.tryDocs = () => as('police', 'SMG-TP-101', 'police', 'docs'); A.tryNight = async () => { if (await as('passenger', '5550020001', 'ride', 'book')) await setClock('23:30'); }; A.tryFare = async () => { if (Store.actor.role === 'passenger') return tab('pcheck'); await as('passenger', '5550020001', 'ride', 'pcheck'); };

/* ---------- maps on each screen ---------- */
function maps() {
  $$('[data-map]').forEach(el => {
    const k = el.dataset.map;
    if (k === 'home' || k === 'desk') Maps.mount(el, k, o => {
      drawStands(o);
      if (k === 'desk') {
        ((Store.V.fleet && Store.V.fleet.autos) || []).forEach(a => {
          if (a.lat == null || a.lon == null) return;
          const icn = L_.divIcon({ className: 'av', html: `<div class="car ${a.redFlag ? 'redflag' : ''}">${AUTO('#fff')}</div><span class="fplate ${a.redFlag ? 'red' : ''}">${esc(a.plate)}</span>`, iconSize: [40, 40], iconAnchor: [20, 20] });
          L_.marker([a.lat, a.lon], { icon: icn, zIndexOffset: a.redFlag ? 2400 : 2100, title: a.plate + (a.redFlag ? ' — NO NIGHT PERMIT' : '') }).addTo(o.g);
        });
        Store.V.cases.filter(c => c.kind === 'sos' && c.status !== 'closed' && c.at_loc).forEach(c => L_.marker(c.at_loc, { icon: Maps.dot('', 'SOS ' + c.id), zIndexOffset: 2600 }).addTo(o.g));
      }
    });
    if (k === 'stands') Maps.mount(el, k, o => { drawStands(o); if (!o.b) { o.b = 1; o.map.on('click', e => { if (ui.newStand) { ui.nsAt = [e.latlng.lat, e.latlng.lng]; ui.sheet = 'stand'; render(); } }); } });
    if (k === 'book') Maps.mount(el, k, o => {
      drawStands(o, F('bs', 'rly'), s => { if (ui.pickHome || ui.pickTo) return pickAt([s.lat, s.lon]); ui.f.bs = s.id; ui.f.ba = ''; render(); });
      if (ui.pickupPt) L_.marker(ui.pickupPt, { icon: Maps.dot('pickup', L('Pickup', 'ಪಿಕಪ್')), zIndexOffset: 2500 }).addTo(o.g);
      else if (ui.f.bh) L_.marker(ui.f.bh, { icon: Maps.dot('pickup', L('Pickup', 'ಪಿಕಪ್')), zIndexOffset: 2500 }).addTo(o.g);
      if (ui.dest) L_.marker([ui.dest.lat, ui.dest.lon], { icon: Maps.dot('drop', ui.dest.id ? sn(ui.dest) : nm(ui.dest)), zIndexOffset: 2500 }).addTo(o.g);
      if (ui.myGps) L_.marker(ui.myGps, { icon: L_.divIcon({ className: '', html: '<div class="me-gps-dot"></div>', iconSize: [16, 16], iconAnchor: [8, 8] }), zIndexOffset: 2700, title: L('Your current location', 'ನಿಮ್ಮ ಪ್ರಸ್ತುತ ಸ್ಥಳ') }).addTo(o.g);
      if (ui.pv) Maps.line(o, ui.pv);
      const sig = F('bs', 'rly') + (ui.dest ? ui.dest.lat : '') + (ui.f.bh || ''); if (o.sig !== sig) { o.sig = sig; const s = stand(F('bs', 'rly')); if (ui.pv) o.map.fitBounds(L_.latLngBounds(ui.pv), { padding: [46, 46], maxZoom: 15.5, animate: false }); else if (o.once) o.map.setView([s.lat, s.lon], Math.max(14, o.map.getZoom()), { animate: false }); o.once = 1; }
      if (!o.b) {
        o.b = 1;
        o.map.on('click', e => {
          if (ui.pickMode) { o.map.setView([e.latlng.lat, e.latlng.lng], o.map.getZoom(), { animate: true }); return; }
          if (ui.pickHome || ui.pickTo) pickAt([e.latlng.lat, e.latlng.lng]);
        });
        let rgTimer;
        o.map.on('moveend', () => {
          if (!ui.pickMode) return;
          const ctr = o.map.getCenter();
          ui.pickCenter = [ctr.lat, ctr.lng];
          clearTimeout(rgTimer);
          rgTimer = setTimeout(async () => {
            try {
              const res = await Store.reverseGeocode(ctr.lat, ctr.lng);
              if (ui.pickMode) {
                ui.pickLabel = res.label;
                const el = $('#pickAddrTxt'); if (el) el.textContent = res.label;
              }
            } catch (e) { }
          }, 350);
        });
      }
    });
    if (k === 'trip' || k === 'dtrip') Maps.mount(el, k, o => {
      const t = k === 'trip' ? cur() : (Store.V.trips || []).find(x => LIVE.includes(x.status)); if (!t || !t.path) return; const s = stand(t.standId);
      Maps.line(o, t.path);
      L_.marker(t.from, { icon: Maps.dot('pickup', L('Pickup', 'ಪಿಕಪ್')) }).addTo(o.g); L_.marker(t.to, { icon: Maps.dot('drop', toName(t)) }).addTo(o.g);
      if (!o.ap || o.tid !== t.id + t.driverId) { const c = t.card || {}, h = stand(c.standId) || s, far = Core.crow([h.lat, h.lon], t.from) > .15 ? [h.lat, h.lon] : [t.from[0] + .0035, t.from[1] - .0042]; o.ap = Core.route(far, t.from).path; o.tid = t.id + t.driverId; o.map.fitBounds(L_.latLngBounds(t.path.concat(o.ap)), { padding: [46, 46], maxZoom: 16, animate: false }); }
      if (!o.dragBound) { o.dragBound = 1; o.map.on('dragstart', () => { ui.followAuto = false; }); }
      o.car = L_.marker(o.ap[0], { icon: Maps.car(), zIndexOffset: 3000 }).addTo(o.g); o.trip = t; o.kind = k; moveCar(o);
    });
  });
}
A.useMyLoc = el => {
  const mode = el.dataset.v === 'drop' ? 'drop' : 'pickup';
  ui.gpsErr = '';
  if (!navigator.geolocation) {
    ui.gpsErr = L("Allow location access or tap 'Pick on map'", "ಸ್ಥಳ ಅನುಮತಿ ನೀಡಿ ಅಥವಾ 'ನಕ್ಷೆಯಲ್ಲಿ ಆರಿಸಿ' ಒತ್ತಿ.");
    return render();
  }
  toast(L('Detecting your current location…', 'ನಿಮ್ಮ ಪ್ರಸ್ತುತ ಸ್ಥಳ ಪಡೆಯುತ್ತಿದೆ…'));
  navigator.geolocation.getCurrentPosition(async pos => {
    const lat = pos.coords.latitude, lon = pos.coords.longitude;
    if (!(lat >= 13.82 && lat <= 14.05 && lon >= 75.45 && lon <= 75.70)) {
      ui.gpsErr = L('You appear to be outside Shivamogga — please pick a Shivamogga location on the map.', 'ನೀವು ಶಿವಮೊಗ್ಗದ ಹೊರಗಿದ್ದೀರಿ — ದಯವಿಟ್ಟು ನಕ್ಷೆಯಲ್ಲಿ ಶಿವಮೊಗ್ಗ ಸ್ಥಳ ಆಯ್ಕೆ ಮಾಡಿ.');
      return render();
    }
    ui.myGps = [lat, lon];
    let label = `Current Location (${lat.toFixed(4)}, ${lon.toFixed(4)})`;
    try { const rg = await Store.reverseGeocode(lat, lon); if (rg && rg.label) label = rg.label; } catch (e) { }
    if (mode === 'pickup') {
      ui.f.bh = [lat, lon];
      ui.f.pickupLabel = label;
      const ns = Core.nearestStandInfo({ stands: Store.V.stands }, [lat, lon]);
      if (ns.stand) { ui.f.bs = ns.stand.id; ui.f.ba = ''; }
    } else {
      ui.f.bpt = [lat, lon]; ui.f.bd = ''; ui.f.b_geo = label;
    }
    render();
    const o = Maps.m.book;
    if (o && o.map) o.map.setView([lat, lon], 16, { animate: true });
    toast(L('Location set: ', 'ಸ್ಥಳ ನಿಗದಿ: ') + label);
  }, () => {
    ui.gpsErr = L("Allow location access or tap 'Pick on map'", "ಸ್ಥಳ ಅನುಮತಿ ನೀಡಿ ಅಥವಾ 'ನಕ್ಷೆಯಲ್ಲಿ ಆರಿಸಿ' ಒತ್ತಿ.");
    render();
  }, { enableHighAccuracy: true, timeout: 10000 });
};
A.mapPick = async el => {
  const mode = el.dataset.v === 'pickup' ? 'pickup' : 'drop';
  ui.pickMode = mode; ui.pickHome = 0; ui.pickTo = 0;
  ui.pickLabel = L('Move map to adjust pin…', 'ನಕ್ಷೆ ಸರಿಸಿ ಸ್ಥಳ ಆಯ್ಕೆ ಮಾಡಿ…');
  render(); scrollTo({ top: 0, behavior: 'smooth' });
  const o = Maps.m.book;
  if (o && o.map) {
    const start = mode === 'pickup' ? (ui.f.bh || [stand(F('bs', 'rly')).lat, stand(F('bs', 'rly')).lon]) : (ui.f.bpt || [13.9299, 75.5681]);
    o.map.setView(start, 16, { animate: false });
    ui.pickCenter = start;
    try {
      const res = await Store.reverseGeocode(start[0], start[1]);
      if (ui.pickMode === mode) { ui.pickLabel = res.label; const t = $('#pickAddrTxt'); if (t) t.textContent = res.label; }
    } catch (e) { }
  }
};
A.cancelMapPick = () => { ui.pickMode = null; render(); };
A.confirmMapPick = () => {
  const o = Maps.m.book;
  const ctr = ui.pickCenter || (o && o.map ? [o.map.getCenter().lat, o.map.getCenter().lng] : null);
  if (!ctr) { ui.pickMode = null; return render(); }
  if (ui.pickMode === 'pickup') {
    ui.f.bh = ctr;
    ui.f.pickupLabel = ui.pickLabel || '';
    const ns = Core.nearestStandInfo({ stands: Store.V.stands }, ctr);
    if (ns.stand) { ui.f.bs = ns.stand.id; ui.f.ba = ''; }
  } else {
    ui.f.bpt = ctr;
    ui.f.bd = '';
    ui.f.b_geo = ui.pickLabel || '';
  }
  ui.pickMode = null;
  render();
};
A.recenter = () => {
  ui.followAuto = true;
  const o = Maps.m.trip;
  if (o && o.car && o.map) o.map.setView(o.car.getLatLng(), 16, { animate: true });
};
function moveCar(o) {
  const t = o.trip; if (!t || !o.car) return;
  const l = t.log[t.log.length - 1], k = Store.now() - l.at;
  const frac = t.status === 'riding' ? Math.min(.97, k / DUR.riding) : t.status === 'arriving' ? Math.min(1, k / DUR.arriving) : 0;
  const p = t.status === 'riding' ? Maps.along(t.path, frac) : t.status === 'arrived' ? t.from : t.status === 'arriving' ? Maps.along(o.ap, frac) : o.ap[0];
  if (p) {
    o.car.setLatLng(p);
    if (o.kind === 'trip' && ui.followAuto !== false && o.div && o.div.isConnected) {
      try { o.map.setView(p, Math.max(15.5, Math.min(16.5, o.map.getZoom())), { animate: false }); } catch (e) { }
    }
  }
  if (o.kind === 'trip') {
    const txtEl = $('#liveEtaTxt'), roadEl = $('#liveEtaRoad');
    if (txtEl) {
      if (t.status === 'arrived') {
        txtEl.textContent = L('Driver has arrived at pickup', 'ಚಾಲಕರು ಪಿಕಪ್ ಸ್ಥಳದಲ್ಲಿದ್ದಾರೆ');
      } else if (t.status === 'riding') {
        const remKm = Math.max(0.1, +((t.fare.km || 1) * (1 - frac)).toFixed(1));
        const remMin = Math.max(1, Math.round((t.fare.durationMin || Math.max(2, remKm * 3)) * (1 - frac)));
        txtEl.textContent = L(`Reaching ${toName(t)} in ${remMin} min (${remKm} km)`, `${toName(t)}: ${remMin} ನಿಮಿಷ (${remKm} ಕಿ.ಮೀ)`);
      } else {
        const apKm = o.ap && o.ap.length > 1 ? Math.max(0.1, Core.crow(o.ap[0], t.from) * 1.25) : 0.9;
        const remKm = Math.max(0.1, +(apKm * (1 - frac)).toFixed(1));
        const remMin = Math.max(1, Math.round(Math.max(1, remKm * 3.2)));
        txtEl.textContent = L(`Arriving in ${remMin} min (${remKm} km)`, `${remMin} ನಿಮಿಷದಲ್ಲಿ ಬರುತ್ತಿದೆ (${remKm} ಕಿ.ಮೀ)`);
      }
    }
    if (roadEl && t.routeSteps && t.routeSteps.length) {
      const idx = Math.min(t.routeSteps.length - 1, Math.floor(frac * t.routeSteps.length));
      roadEl.textContent = 'via ' + t.routeSteps[idx].name;
    }
  }
}
function pickAt(p) { if (ui.pickHome) { ui.f.bh = p; ui.pickHome = 0; const c = counts(); let b = null; Store.V.stands.filter(s => s.open && c[s.id]).forEach(s => { const d = Core.crow(p, [s.lat, s.lon]); if (!b || d < b[1]) b = [s.id, d]; }); if (b) ui.f.bs = b[0]; ui.f.ba = ''; } else { ui.f.bpt = p; ui.f.bd = ''; ui.pickTo = 0; } render(); }

/* ---------- live GPS tracking for drivers (always on while logged in / on duty, device GPS with demo fallback) ---------- */
let gpsWatchId = null, lastGpsSent = 0;
function stopGpsWatch() {
  if (gpsWatchId != null && navigator.geolocation) { try { navigator.geolocation.clearWatch(gpsWatchId); } catch (e) { } gpsWatchId = null; }
}
function startGpsWatch() {
  stopGpsWatch();
  if (Store.actor.role !== 'driver' || !navigator.geolocation) return;
  try {
    gpsWatchId = navigator.geolocation.watchPosition(pos => {
      if (Store.actor.role !== 'driver') return;
      if (Date.now() - lastGpsSent < 5000) return;
      lastGpsSent = Date.now();
      Store.act('updateGps', { lat: pos.coords.latitude, lon: pos.coords.longitude, src: 'device' }).catch(() => { });
    }, () => { }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 });
  } catch (e) { }
}
/* Auto-refresh "Check the fare" every 60 seconds so Day/Night flips automatically at 22:00 and 05:00 IST */
setInterval(() => { if ($('#farebox')) soft(); }, 60000);
/* Poll every 2 seconds for incoming rides (Driver) and ride acceptance (Passenger) with cache-busting */
let ridePollBusy = false;
async function pollRidesNow() {
  if (ridePollBusy || Store.mode !== 'server' || !Store.V || !Store.V.me) return;
  const auth = Store.token ? { Authorization: 'Bearer ' + Store.token } : {};
  if (Store.actor.role === 'driver') {
    ridePollBusy = true;
    try {
      const r = await fetch('/api/rides/incoming?t=' + Date.now(), { cache: 'no-store', headers: auth });
      if (r.ok) {
        const j = await r.json();
        const prev = JSON.stringify(ui.incomingRides || []), next = JSON.stringify(j.rides || []);
        ui.incomingRides = j.rides || [];
        if (prev !== next) render();
      }
      const dPay = (Store.V.trips || []).find(t => t.status === 'awaiting_payment');
      if (dPay) {
        const r2 = await fetch(`/api/rides/${encodeURIComponent(dPay.id)}?t=${Date.now()}`, { cache: 'no-store', headers: auth });
        if (r2.ok) {
          const j2 = await r2.json();
          if (j2.status !== dPay.status || !!j2.passengerPaid !== !!dPay.passengerPaid || !!j2.driverReceived !== !!dPay.driverReceived) {
            await Store.pull(); Store.tell();
          }
        }
      }
    } catch (e) { }
    ridePollBusy = false;
    return;
  }
  const lt = Store.actor.role === 'passenger' && liveTrip();
  if (lt && ['requested', 'awaiting_rider_consent', 'awaiting_payment', 'accepted', 'arriving', 'arrived', 'riding'].includes(lt.status)) {
    ridePollBusy = true;
    try {
      const r = await fetch(`/api/rides/${encodeURIComponent(lt.id)}?t=${Date.now()}`, { cache: 'no-store', headers: auth });
      if (r.ok) {
        const j = await r.json();
        if (j.driverLat != null && j.driverLng != null) {
          const tripMap = Maps.m && Maps.m.trip;
          if (tripMap && tripMap.car && tripMap.car.setLatLng) {
            tripMap.car.setLatLng([j.driverLat, j.driverLng]);
          }
          const etaEl = $('#liveEtaTxt');
          if (etaEl && j.remainingKm != null) {
            const mins = Math.max(1, Math.round(j.remainingKm / 22 * 60));
            etaEl.textContent = j.arrived
              ? L('Arrived at destination', 'ಗಮ್ಯಸ್ಥಾನ ತಲುಪಿದೆ')
              : L(`${j.remainingKm.toFixed(1)} km away (~${mins} min)`, `${j.remainingKm.toFixed(1)} ಕಿ.ಮೀ (~${mins} ನಿಮಿಷ)`);
          }
        }
        const changed = (j.status && j.status !== lt.status)
          || (j.targetDriverId && j.targetDriverId !== lt.targetDriverId)
          || (j.requestedAt && Number(j.requestedAt) !== Number(lt.requestedAt))
          || ((j.awaitingConsentDriver && j.awaitingConsentDriver.id) !== (lt.awaitingConsentDriver && lt.awaitingConsentDriver.id))
          || (j.arrived !== lt.arrived)
          || (!!j.passengerPaid !== !!lt.passengerPaid)
          || (!!j.driverReceived !== !!lt.driverReceived);
        if (changed) { await Store.pull(); Store.tell(); }
      }
    } catch (e) { }
    ridePollBusy = false;
  }
}
/* Active ride live GPS watcher for driver: posts { lat, lng } every 4 seconds to /api/rides/:id/location */
let rideGpsWatchId = null, rideGpsRideId = null, rideGpsLastSent = 0;
function syncDriverRideGps() {
  if (Store.actor.role !== 'driver' || !Store.V || !Store.V.trips || !navigator.geolocation) {
    if (rideGpsWatchId != null && navigator.geolocation) { try { navigator.geolocation.clearWatch(rideGpsWatchId); } catch (e) { } rideGpsWatchId = null; rideGpsRideId = null; }
    return;
  }
  const active = Store.V.trips.find(t => ['accepted', 'arriving', 'arrived', 'riding'].includes(t.status));
  if (!active) {
    if (rideGpsWatchId != null) { try { navigator.geolocation.clearWatch(rideGpsWatchId); } catch (e) { } rideGpsWatchId = null; rideGpsRideId = null; }
    return;
  }
  if (rideGpsRideId === active.id && rideGpsWatchId != null) return;
  if (rideGpsWatchId != null) { try { navigator.geolocation.clearWatch(rideGpsWatchId); } catch (e) { } }
  rideGpsRideId = active.id;
  rideGpsWatchId = navigator.geolocation.watchPosition(pos => {
    if (Date.now() - rideGpsLastSent < 4000) return;
    rideGpsLastSent = Date.now();
    fetch(`/api/rides/${encodeURIComponent(active.id)}/location`, {
      method: 'POST',
      headers: Object.assign({ 'Content-Type': 'application/json' }, Store.token ? { Authorization: 'Bearer ' + Store.token } : {}),
      body: JSON.stringify({ lat: pos.coords.latitude, lng: pos.coords.longitude })
    }).catch(() => { });
  }, () => { }, { enableHighAccuracy: true, maximumAge: 3000, timeout: 10000 });
}
setInterval(syncDriverRideGps, 3000);
setInterval(pollRidesNow, 2000);
setInterval(() => {
  const el = $('#waitTimer');
  if (!el) return;
  const reqAt = Number(el.dataset.req || 0);
  if (!reqAt) return;
  const rem = Math.max(0, Math.ceil((reqAt + 60000 - Date.now()) / 1000));
  el.textContent = String(Math.floor(rem / 60)).padStart(2, '0') + ':' + String(rem % 60).padStart(2, '0');
}, 1000);
A.endToPay = async el => {
  const id = el.dataset.v;
  try {
    const r = await fetch(`/api/rides/${encodeURIComponent(id)}/complete`, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, Store.token ? { Authorization: 'Bearer ' + Store.token } : {}), body: '{}' });
    if (!r.ok) { const j = await r.json().catch(() => ({})); return toast(errText({ key: j.error || 'bad' }), 1); }
    await Store.pull(); Store.tell();
    toast(L('Waiting for two-way payment confirmation.', 'ಎರಡು ಕಡೆ ಪಾವತಿ ದೃಢೀಕರಣಕ್ಕೆ ಕಾಯುತ್ತಿದೆ.'));
  } catch (e) { toast(errText({ key: 'net' }), 1); }
};
A.paidHandshake = async el => {
  const id = el.dataset.v;
  try {
    const r = await fetch(`/api/rides/${encodeURIComponent(id)}/passenger-paid`, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, Store.token ? { Authorization: 'Bearer ' + Store.token } : {}), body: '{}' });
    if (!r.ok) { const j = await r.json().catch(() => ({})); return toast(errText({ key: j.error || 'bad' }), 1); }
    const j = await r.json();
    await Store.pull(); Store.tell();
    toast(j.status === 'completed' ? L('Trip Completed ✓', 'ಸವಾರಿ ಪೂರ್ಣ ✓') : L('Marked as Paid — waiting for driver.', 'ಪಾವತಿ ಗುರುತಿಸಲಾಗಿದೆ.'));
  } catch (e) { toast(errText({ key: 'net' }), 1); }
};
A.recvHandshake = async el => {
  const id = el.dataset.v;
  try {
    const r = await fetch(`/api/rides/${encodeURIComponent(id)}/driver-received`, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, Store.token ? { Authorization: 'Bearer ' + Store.token } : {}), body: '{}' });
    if (!r.ok) { const j = await r.json().catch(() => ({})); return toast(errText({ key: j.error || 'bad' }), 1); }
    const j = await r.json();
    await Store.pull(); Store.tell();
    toast(j.status === 'completed' ? L('Trip Completed ✓', 'ಸವಾರಿ ಪೂರ್ಣ ✓') : L('Marked as Received — waiting for passenger.', 'ಸ್ವೀಕಾರ ಗುರುತಿಸಲಾಗಿದೆ.'));
  } catch (e) { toast(errText({ key: 'net' }), 1); }
};
A.consentDriver = async el => {
  const id = el.dataset.v;
  try {
    const r = await fetch(`/api/rides/${encodeURIComponent(id)}/consent-driver`, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, Store.token ? { Authorization: 'Bearer ' + Store.token } : {}), body: '{}' });
    if (!r.ok) { const j = await r.json().catch(() => ({})); return toast(errText({ key: j.error || 'bad' }), 1); }
    await Store.pull(); Store.tell();
    toast(L('Request sent to the selected driver.', 'ಆಯ್ದ ಚಾಲಕರಿಗೆ ವಿನಂತಿ ಕಳುಹಿಸಲಾಗಿದೆ.'));
  } catch (e) { toast(errText({ key: 'net' }), 1); }
};
A.skipDriver = async el => {
  const id = el.dataset.v;
  try {
    const r = await fetch(`/api/rides/${encodeURIComponent(id)}/skip-driver`, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, Store.token ? { Authorization: 'Bearer ' + Store.token } : {}), body: '{}' });
    if (!r.ok) { const j = await r.json().catch(() => ({})); return toast(errText({ key: j.error || 'bad' }), 1); }
    await Store.pull(); Store.tell();
  } catch (e) { toast(errText({ key: 'net' }), 1); }
};
A.incAccept = async el => {
  const id = el.dataset.v;
  try {
    const r = await fetch(`/api/rides/${encodeURIComponent(id)}/accept`, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, Store.token ? { Authorization: 'Bearer ' + Store.token } : {}), body: '{}' });
    const j = await r.json().catch(() => ({}));
    if (r.status === 409) { toast(L('Another driver already accepted this ride.', 'ಬೇರೆ ಚಾಲಕರು ಈಗಾಗಲೇ ಒಪ್ಪಿದ್ದಾರೆ.'), 1); ui.incomingRides = (ui.incomingRides || []).filter(x => x.id !== id); return render(); }
    if (!r.ok) return toast(errText({ key: j.error || 'bad' }), 1);
    ui.incomingRides = (ui.incomingRides || []).filter(x => x.id !== id);
    ui.sub = 'dhome';
    await Store.pull(); Store.tell();
    toast(L('Ride accepted! Call or navigate to pickup.', 'ಸವಾರಿ ಒಪ್ಪಲಾಗಿದೆ!'));
  } catch (e) { toast(errText({ key: 'net' }), 1); }
};
A.incDecline = async el => {
  const id = el.dataset.v;
  try {
    await fetch(`/api/rides/${encodeURIComponent(id)}/decline`, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, Store.token ? { Authorization: 'Bearer ' + Store.token } : {}), body: '{}' });
    ui.incomingRides = (ui.incomingRides || []).filter(x => x.id !== id);
    render();
  } catch (e) { toast(errText({ key: 'net' }), 1); }
};
/* ---------- live auto animation (NEVER auto-accepts rides; driver must explicitly accept) ---------- */
let ticking = false;
setInterval(async () => {
  Object.values(Maps.m).forEach(o => { if (o.car && o.trip && o.trip.status !== 'requested' && o.div.isConnected) moveCar(o); });
  if (Store.actor.role === 'driver' && Store.V.me && Store.V.settings.demo && (Store.V.me.online || (Store.V.trips || []).some(x => LIVE.includes(x.status))) && Date.now() - lastGpsSent > 15000) {
    const dt = (Store.V.trips || []).find(x => LIVE.includes(x.status)), st = stand(Store.V.me.standId);
    const p = dt && dt.path ? Maps.along(dt.path, Math.min(0.95, ((Date.now() / 1000) % 30) / 30)) : st ? [st.lat + Math.sin(Date.now() / 9000) * 0.0012, st.lon + Math.cos(Date.now() / 9000) * 0.0012] : null;
    if (p) { lastGpsSent = Date.now(); Store.act('updateGps', { lat: p[0], lon: p[1], src: 'sim' }).catch(() => { }); }
  }
  if (ticking || Store.actor.role !== 'passenger' || !Store.V.me) return; const t = liveTrip(); if (!t) return; const l = t.log[t.log.length - 1], k = Store.now() - l.at;
  const stall = t.stalled || (t.status === 'accepted' && k > Store.V.settings.stallSec * 1e3); if (t.stalled && !ui.stallAt) ui.stallAt = Date.now(); if (!t.stalled) ui.stallAt = null;
  if (stall) { const left = t.stalled ? Math.ceil((1e4 - (Date.now() - ui.stallAt)) / 1e3) : 0, e = $('#stallT'); if (e) e.textContent = L(`Finding another auto in ${Math.max(0, left)} s`, `${Math.max(0, left)} ಸೆಕೆಂಡ್‌ನಲ್ಲಿ ಬೇರೆ ಆಟೋ`); if (left <= 0) { ticking = true; ui.stallAt = null; await run('reassign', { id: t.id }); ticking = false; } return; }
}, 500);

/* ---------- events ---------- */
document.addEventListener('click', e => { const el = e.target.closest('[data-a]'); if (!el || el.disabled) return; if (el.matches('input[type=checkbox]')) return; const f = A[el.dataset.a]; if (f) { if (el.dataset.dial !== '112') e.preventDefault(); f(el); } });
document.addEventListener('change', e => { const el = e.target; if (el.matches('input[type=checkbox][data-a]')) { const f = A[el.dataset.a]; if (f) f(el); return; } if (el.dataset.file) { const f = el.files[0]; if (f) Promise.resolve(FILE[el.dataset.file](f, el)).catch(x => toast(errText(x), 1)); el.value = ''; return; } if (el.dataset.f) { ui.f[el.dataset.f] = el.type === 'checkbox' ? el.checked : el.value; if (el.dataset.f === 'bd') { delete ui.f.bpt; } if (el.dataset.f === 'bs') ui.f.ba = ''; if (el.dataset.f === 'ho') ui.f.ha = Core.rtoFine(el.value) || 500; if (el.tagName === 'SELECT' || el.type === 'date') render(); } });
const LIVEIN = ['q', 'ov', 'rtext', 'ct', 'wt', 'nw', 'cp', 'rplate']; let typeT, geoT;
document.addEventListener('input', e => {
  const el = e.target;
  if (el.dataset && el.dataset.f === 'hp' && typeof chDriverHint === 'function') {
    ui.f.hp = el.value;
    const box = $('#chDrvLink'); if (box) box.innerHTML = chDriverHint(el.value);
    return;
  }
  if (el.id === 'b_geo') {
    const q = el.value.trim();
    clearTimeout(geoT);
    if (q.length < 2) { ui.geoHits = []; return; }
    geoT = setTimeout(async () => {
      try {
        const res = await Store.geocode(q);
        if (F('b_geo').trim() === q) { ui.geoHits = res.results || []; ui.geoHint = res.hint || ''; render(); }
      } catch (err) { }
    }, 300);
  }
  if (el.id === 'lid' && ui.role !== 'police') {
    const v = el.value.trim();
    const msg = /[^\d]/.test(v) ? L('Mobile number must contain digits only (no letters or symbols).', 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆಯಲ್ಲಿ ಅಂಕಿಗಳು ಮಾತ್ರ ಇರಬೇಕು.') : '';
    ui.lidErr = msg;
    el.classList.toggle('in-err', !!msg);
    let errEl = $('#lid_err');
    if (msg) { if (!errEl) { errEl = document.createElement('span'); errEl.id = 'lid_err'; errEl.className = 'ferr'; errEl.setAttribute('role', 'alert'); el.after(errEl); } errEl.textContent = msg; }
    else if (errEl) errEl.remove();
  }
  if (el.dataset.f && el.type !== 'checkbox') { ui.f[el.dataset.f] = el.value; if (LIVEIN.includes(el.dataset.f)) { clearTimeout(typeT); typeT = setTimeout(soft, el.dataset.f === 'q' ? 180 : 700); } }
});
document.addEventListener('compositionstart', () => { clearTimeout(typeT); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && ui.sheet && ui.sheet !== 'consent') A.close(); if (e.key === 'Enter') { const t = e.target; if (t.matches('tr[data-a],li[data-a]')) A[t.dataset.a](t); const m = { chk: 'check', lid: 'otp', lcode: 'verify', ic: 'ins', trk: 'track', tc: 'matchType' }[t.id]; if (m) { e.preventDefault(); A[m](t); } } });
/* a redraw waits until the finger is lifted, so a tap is never lost */
let held = false; document.addEventListener('pointerdown', () => { held = true; }, true); ['pointerup', 'pointercancel'].forEach(n => document.addEventListener(n, () => setTimeout(() => { held = false; }, 80), true));
function soft() { held ? setTimeout(soft, 90) : render(); }
/* a live update waits while someone is typing, so no field loses its text */
Store.subs.push(() => { const a = document.activeElement; if (a && a.matches && a.matches('input:not([type=checkbox]),textarea') && a.value && !ticking && !LIVEIN.includes(a.id) && !$('[data-map=trip]')) { dirty = true; setTimeout(() => { if (dirty) soft(); }, 1500); } else soft(); });
function fromHash() { const h = decodeURIComponent(location.hash.slice(1)); if (/^v-/i.test(h)) { check(h.slice(2)); return true; } if (['ride', 'drive', 'police', 'local', 'settings', 'data', 'terms'].includes(h)) { ui.view = h; } return false; }
window.addEventListener('hashchange', () => { if (/^#v-/i.test(location.hash)) fromHash(); });
async function start(was) {
  look(); if (LANG !== 'en') document.title = L('Payana', 'ಪಯಣ'); Voice.init(); await Store.start();
  if (Store.V.me) ui.view = roleHome();
  startGpsWatch();
  if (was && was.view) { Object.assign(ui, { view: was.view, sub: was.sub, done: was.done, role: was.role }); Object.assign(ui.f, was.f); }
  const cm = tabKeep.get('cam'); tabKeep.set('cam', null);
  if (!fromHash()) render();
  /* allowing the camera can reload the page: come back to the same place */
  if (cm && Date.now() - cm.at < 12e4) try { if ((await navigator.permissions.query({ name: 'camera' })).state === 'granted') { if (VIEWS[cm.view]) { ui.view = cm.view; ui.sub = cm.sub; ui.mode = cm.mode; render(); } toast(L('Camera allowed. Press Scan again.', 'ಕ್ಯಾಮೆರಾ ಅನುಮತಿಸಲಾಗಿದೆ. ಮತ್ತೆ ಸ್ಕ್ಯಾನ್ ಒತ್ತಿ.')); } } catch (e) { }
}
/* when a new version arrives, what was typed comes back; codes are never kept */
if (window.claude && claude.hot) { claude.hot.snapshot(() => ({ view: ui.view, sub: ui.sub, done: ui.done, role: ui.role, f: Object.fromEntries(Object.entries(ui.f).filter(([k, v]) => !['lcode', 'ao', 'dotp'].includes(k) && JSON.stringify(v || '').length < 2000)) })); claude.hot.ready ? claude.hot.ready(start) : start(claude.hot.data || {}); } else start();
