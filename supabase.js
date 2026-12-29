/* Zero-dependency server-side Supabase REST client for Payana.
   Uses SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY strictly on the server (never exposed to public/). */
'use strict';

function normalizeUrl(u) {
  return String(u || '').trim().replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
}

const SUPABASE_URL = normalizeUrl(process.env.SUPABASE_URL);
const SUPABASE_SERVICE_ROLE_KEY = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
const TABLE = String(process.env.SUPABASE_TABLE || 'app_state').trim();
const ROW_ID = 'main';

const configured = !!(SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY && typeof fetch === 'function');
const isPublishableKey = /^sb_publishable_/i.test(SUPABASE_SERVICE_ROLE_KEY);

function headers(extra) {
  return Object.assign({
    apikey: SUPABASE_SERVICE_ROLE_KEY,
    Authorization: 'Bearer ' + SUPABASE_SERVICE_ROLE_KEY,
    'Content-Type': 'application/json'
  }, extra || {});
}

async function loadState() {
  if (!configured) return null;
  const url = `${SUPABASE_URL}/rest/v1/${encodeURIComponent(TABLE)}?id=eq.${encodeURIComponent(ROW_ID)}&select=payload,updated_at`;
  const r = await fetch(url, { headers: headers() });
  if (!r.ok) {
    const txt = await r.text().catch(() => '');
    throw new Error(`Supabase load failed (${r.status}): ${txt.slice(0, 200)}`);
  }
  const rows = await r.json();
  if (!Array.isArray(rows) || !rows.length || !rows[0].payload) return null;
  return Buffer.from(rows[0].payload, 'base64');
}

async function saveState(sealedBuffer) {
  if (!configured) return false;
  const url = `${SUPABASE_URL}/rest/v1/${encodeURIComponent(TABLE)}?on_conflict=id`;
  const body = JSON.stringify([{
    id: ROW_ID,
    payload: sealedBuffer.toString('base64'),
    updated_at: new Date().toISOString()
  }]);
  const r = await fetch(url, {
    method: 'POST',
    headers: headers({ Prefer: 'resolution=merge-duplicates,return=minimal' }),
    body
  });
  if (!r.ok) {
    const txt = await r.text().catch(() => '');
    throw new Error(`Supabase save failed (${r.status}): ${txt.slice(0, 200)}`);
  }
  return true;
}

module.exports = {
  configured,
  isPublishableKey,
  url: SUPABASE_URL,
  table: TABLE,
  loadState,
  saveState
};
