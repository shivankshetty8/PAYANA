/* Zero-dependency server-side Supabase PostgreSQL REST client for Payana.
   Uses SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY strictly on the server (never exposed to public/). */
'use strict';

function normalizeUrl(u) {
  return String(u || '').trim().replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
}

const SUPABASE_URL = normalizeUrl(process.env.SUPABASE_URL);
const SUPABASE_SERVICE_ROLE_KEY = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
const ROW_ID = 'main';
const TIMEOUT_MS = 5000;

const configured = !!(SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY && typeof fetch === 'function');
const isPublishableKey = /^sb_publishable_/i.test(SUPABASE_SERVICE_ROLE_KEY);

let lastSync = null;
let lastError = null;

function headers(extra) {
  return Object.assign({
    apikey: SUPABASE_SERVICE_ROLE_KEY,
    Authorization: 'Bearer ' + SUPABASE_SERVICE_ROLE_KEY,
    'Content-Type': 'application/json'
  }, extra || {});
}

async function fetchTimed(url, opts) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, Object.assign({}, opts, { signal: ac.signal }));
  } finally {
    clearTimeout(t);
  }
}

async function loadState() {
  if (!configured) return { state: 'unconfigured', buffer: null };
  const url = `${SUPABASE_URL}/rest/v1/app_state?id=eq.${encodeURIComponent(ROW_ID)}&select=payload,updated_at`;
  const r = await fetchTimed(url, { headers: headers() });
  if (!r.ok) {
    const txt = await r.text().catch(() => '');
    throw new Error(`Supabase load failed (${r.status}): ${txt.slice(0, 200)}`);
  }
  const rows = await r.json();
  if (!Array.isArray(rows) || !rows.length || !rows[0].payload) return { state: 'empty', buffer: null };
  return { state: 'ok', buffer: Buffer.from(rows[0].payload, 'base64') };
}

async function upsertTable(table, rows) {
  if (!configured || !Array.isArray(rows) || !rows.length) return true;
  const url = `${SUPABASE_URL}/rest/v1/${encodeURIComponent(table)}?on_conflict=id`;
  const r = await fetchTimed(url, {
    method: 'POST',
    headers: headers({ Prefer: 'resolution=merge-duplicates,return=minimal' }),
    body: JSON.stringify(rows)
  });
  if (!r.ok) {
    const txt = await r.text().catch(() => '');
    throw new Error(`${table} (${r.status}): ${txt.slice(0, 180)}`);
  }
  return true;
}

function mapRows(state, sealedBuffer, Core) {
  const nowIso = new Date().toISOString();
  const nowMs = Date.now();
  const vehicles = state.vehicles || [];
  const vehById = id => vehicles.find(v => v.id === id);

  const appStateRows = [{
    id: ROW_ID,
    payload: sealedBuffer.toString('base64'),
    updated_at: nowIso
  }];

  const driverRows = (state.drivers || []).map(d => {
    const v = vehById(d.vehicleId);
    const active = Core && Core.activePermit ? Core.activePermit(state, d, nowMs) : null;
    const ratingObj = Core && Core.stats ? Core.stats(state, d) : { driver: 0 };
    const documents = Core && Core.buildDocuments ? Core.buildDocuments(state, d, nowMs, false) : {};
    return {
      id: d.id,
      name: d.name || '',
      plate: v ? v.plate : '',
      uid_type: d.uid ? 'UID' : (d.owns ? 'owner_pending' : 'TUID'),
      permit_status: active ? 'active' : 'none',
      rating: +((ratingObj.driver || 0).toFixed(2)),
      data: Object.assign({}, d, { documents }),
      updated_at: nowIso
    };
  });

  const rideRows = (state.trips || []).map(t => ({
    id: t.id,
    passenger_id: t.passengerId || null,
    driver_id: t.driverId || null,
    status: t.status || '',
    fare: t.fare && isFinite(t.fare.total) ? t.fare.total : 0,
    data: t,
    updated_at: nowIso
  }));

  const permitRows = (state.permits || []).map(p => ({
    id: p.id,
    driver_id: p.driverId || null,
    status: p.status || '',
    data: p,
    updated_at: nowIso
  }));

  const challanRows = (state.challans || []).map(c => ({
    id: c.id,
    driver_id: c.driverId || null,
    amount: isFinite(c.amount) ? c.amount : 0,
    status: c.status || '',
    data: c,
    updated_at: nowIso
  }));

  const complaintRows = (state.cases || []).map(c => ({
    id: c.id,
    type: c.kind || 'other',
    status: c.status || '',
    data: c,
    updated_at: nowIso
  }));

  const auditRows = (state.audit || []).slice(-100).map(e => ({
    id: String(e.n != null ? e.n : (e.hash || '').slice(0, 16)),
    action: e.act || '',
    actor: e.who || e.role || '',
    hash: e.hash || '',
    data: e,
    created_at: new Date(e.at || nowMs).toISOString()
  }));

  return {
    app_state: appStateRows,
    drivers: driverRows,
    rides: rideRows,
    night_permits: permitRows,
    challans: challanRows,
    complaints: complaintRows,
    audit_logs: auditRows
  };
}

async function syncAll(state, sealedBuffer, Core) {
  if (!configured) return false;
  const tables = mapRows(state, sealedBuffer, Core);
  const errors = [];
  for (const [table, rows] of Object.entries(tables)) {
    try {
      await upsertTable(table, rows);
    } catch (e) {
      errors.push(e.message);
    }
  }
  if (errors.length) {
    lastError = errors[0];
    console.error('Supabase sync error:', errors.join(' | '));
    return false;
  }
  lastSync = new Date().toISOString();
  lastError = null;
  return true;
}

async function checkStatus() {
  if (!configured) {
    return { connected: false, provider: 'Supabase PostgreSQL', lastSync: null, reason: 'not_configured' };
  }
  try {
    const url = `${SUPABASE_URL}/rest/v1/app_state?select=id&limit=1`;
    const r = await fetchTimed(url, { headers: headers() });
    if (r.ok) {
      return { connected: true, provider: 'Supabase PostgreSQL', lastSync, error: null };
    }
    return { connected: false, provider: 'Supabase PostgreSQL', lastSync, error: `HTTP ${r.status}` };
  } catch (e) {
    return { connected: false, provider: 'Supabase PostgreSQL', lastSync, error: e.name === 'AbortError' ? 'timeout' : e.message };
  }
}

module.exports = {
  configured,
  isPublishableKey,
  url: SUPABASE_URL,
  loadState,
  syncAll,
  checkStatus,
  getLastSync: () => lastSync,
  getLastError: () => lastError
};
