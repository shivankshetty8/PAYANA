/* Zero-dependency generator for official-style Karnataka / RTO Shivamogga driver document SVGs.
   Run: node scripts/generate-driver-docs.js */
'use strict';

const fs = require('fs');
const path = require('path');
const Core = require('../public/core.js');
const seed = require('../public/seed.js');

const OUT_ROOT = path.join(__dirname, '..', 'public', 'assets', 'drivers');
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function barcode(x, y, w, h, seedStr) {
  let hash = 0;
  for (let i = 0; i < seedStr.length; i++) hash = (hash * 31 + seedStr.charCodeAt(i)) >>> 0;
  let bars = '';
  let cx = x;
  while (cx < x + w) {
    hash = (hash * 1664525 + 1013904223) >>> 0;
    const bw = 2 + (hash % 3);
    const gap = 2 + ((hash >>> 4) % 3);
    if (cx + bw > x + w) break;
    bars += `<rect x="${cx}" y="${y}" width="${bw}" height="${h}" fill="#1A1A1A"/>`;
    cx += bw + gap;
  }
  return bars;
}

function qrMini(x, y, size, seedStr) {
  const n = 9, cell = Math.floor(size / n);
  let hash = 7;
  for (let i = 0; i < seedStr.length; i++) hash = (hash * 37 + seedStr.charCodeAt(i)) >>> 0;
  let rects = `<rect x="${x}" y="${y}" width="${n * cell + 8}" height="${n * cell + 8}" fill="#FFFFFF" stroke="#C7C3B8"/>`;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const corner = (r < 3 && c < 3) || (r < 3 && c >= n - 3) || (r >= n - 3 && c < 3);
      hash = (hash * 1103515245 + 12345) >>> 0;
      const on = corner
        ? (r === 0 || r === 2 || r === n - 1 || r === n - 3 || c === 0 || c === 2 || c === n - 1 || c === n - 3)
        : ((hash >>> 16) % 2 === 0);
      if (on) rects += `<rect x="${x + 4 + c * cell}" y="${y + 4 + r * cell}" width="${cell}" height="${cell}" fill="#1A1A1A"/>`;
    }
  }
  return rects;
}

function rtoStamp(cx, cy, r, line1, line2, color) {
  color = color || '#1B3A66';
  return `<g transform="translate(${cx},${cy}) rotate(-11)" opacity="0.82">
    <circle cx="0" cy="0" r="${r}" fill="none" stroke="${color}" stroke-width="2"/>
    <circle cx="0" cy="0" r="${r - 5}" fill="none" stroke="${color}" stroke-width="1" stroke-dasharray="3,2"/>
    <text x="0" y="-12" text-anchor="middle" font-size="8.5" font-weight="700" fill="${color}" letter-spacing="0.6">${esc(line1)}</text>
    <text x="0" y="2" text-anchor="middle" font-size="10.5" font-weight="800" fill="${color}" letter-spacing="0.8">KA-14</text>
    <text x="0" y="16" text-anchor="middle" font-size="8" font-weight="700" fill="${color}" letter-spacing="0.5">${esc(line2)}</text>
  </g>`;
}

function initialsOf(name) {
  const parts = String(name || 'DR').trim().split(/\s+/).filter(Boolean);
  return (parts.length >= 2 ? parts[0][0] + parts[1][0] : name.slice(0, 2)).toUpperCase();
}

function baseFrame(title, subtitle, accent, body) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="760" height="470" viewBox="0 0 760 470">
  <defs>
    <style>
      text { font-family: Inter, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif; }
      .mono { font-family: ui-monospace, 'Cascadia Mono', Consolas, monospace; }
      .lbl { font-size: 10.5px; font-weight: 700; fill: #5C5C5C; letter-spacing: 0.7px; text-transform: uppercase; }
      .val { font-size: 14.5px; font-weight: 700; fill: #1A1A1A; }
      .val-lg { font-size: 20px; font-weight: 800; fill: #1A1A1A; letter-spacing: 0.4px; }
    </style>
  </defs>
  <rect width="760" height="470" rx="10" fill="#F8F7F4"/>
  <rect x="14" y="14" width="732" height="442" rx="8" fill="#FFFFFF" stroke="#D5D1C7" stroke-width="1.5"/>
  <rect x="14" y="14" width="732" height="68" rx="8" fill="${accent}"/>
  <rect x="14" y="64" width="732" height="18" fill="${accent}"/>
  <line x1="14" y1="82" x2="746" y2="82" stroke="#1A1A1A" stroke-opacity="0.12"/>
  <text x="38" y="45" font-size="18" font-weight="800" fill="#FFFFFF" letter-spacing="0.4">${esc(title)}</text>
  <text x="38" y="66" font-size="11.5" font-weight="500" fill="#E5E7EB" letter-spacing="0.5">${esc(subtitle)}</text>
  <rect x="616" y="28" width="106" height="36" rx="4" fill="#FFFFFF" fill-opacity="0.14" stroke="#FFFFFF" stroke-opacity="0.45"/>
  <text x="669" y="44" text-anchor="middle" font-size="9.5" font-weight="700" fill="#FFFFFF" letter-spacing="0.8">RTO SHIVAMOGGA</text>
  <text x="669" y="57" text-anchor="middle" font-size="11" font-weight="800" fill="#FFFFFF" letter-spacing="1">KA-14</text>
  ${body}
  <g transform="rotate(-22 380 245)" opacity="0.20" pointer-events="none">
    <text x="380" y="245" text-anchor="middle" font-size="34" font-weight="900" fill="#B91C1C" letter-spacing="2.5">SAMPLE — NOT AN OFFICIAL DOCUMENT</text>
    <text x="380" y="278" text-anchor="middle" font-size="14" font-weight="800" fill="#B91C1C" letter-spacing="4">PAYANA DEMO — FOR PROTOTYPE USE ONLY</text>
  </g>
</svg>`;
}

function photoSvg(d) {
  const init = initialsOf(d.name);
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="320" height="380" viewBox="0 0 320 380">
  <rect width="320" height="380" fill="#ECEAE4"/>
  <rect x="10" y="10" width="300" height="360" fill="#F8F7F4" stroke="#CFCBC2" stroke-width="2"/>
  <rect x="44" y="44" width="232" height="220" rx="4" fill="#E7E4DC" stroke="#BDB8AD"/>
  <text x="160" y="170" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="72" font-weight="700" fill="#2A2A2A" letter-spacing="2">${esc(init)}</text>
  <text x="160" y="246" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="11" font-weight="600" fill="#5C5C5C" letter-spacing="1.2">ID PHOTO ON FILE</text>
  <text x="160" y="302" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="18" font-weight="700" fill="#1A1A1A">${esc(d.name)}</text>
  <text x="160" y="326" text-anchor="middle" font-family="ui-monospace, Consolas, monospace" font-size="13" font-weight="600" fill="#5C5C5C">${esc(d.smg || d.id)} · KA-14</text>
  <text x="160" y="352" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="10" fill="#6E6A61">Upload real photo from Driver Profile to replace</text>
</svg>`;
}

const PORTRAIT_MAP = {
  'D-0001': 'manjunath.png',
  'D-0002': 'ravi.png',
  'D-0003': 'imran.png',
  'D-0005': 'prakash.png'
};
function loadPortraitUri(driverId) {
  const file = PORTRAIT_MAP[driverId];
  if (!file) return null;
  const jpgPath = path.join(OUT_ROOT, file.replace(/\.png$/i, '.jpg'));
  if (fs.existsSync(jpgPath)) return 'data:image/jpeg;base64,' + fs.readFileSync(jpgPath).toString('base64');
  const p = path.join(OUT_ROOT, file);
  if (!fs.existsSync(p)) return null;
  return 'data:image/png;base64,' + fs.readFileSync(p).toString('base64');
}

function dlSvg(d, v, issueDate, dob, addr, portraitUri, redacted) {
  const init = initialsOf(d.name);
  const photoBox = portraitUri
    ? `<defs><clipPath id="dlPhotoClip"><rect x="38" y="166" width="124" height="152" rx="4"/></clipPath></defs>
       <rect x="38" y="166" width="124" height="152" rx="4" fill="#E7E4DC"/>
       <image href="${portraitUri}" x="38" y="166" width="124" height="152" preserveAspectRatio="xMidYMid slice" clip-path="url(#dlPhotoClip)"/>
       <rect x="38" y="166" width="124" height="152" rx="4" fill="none" stroke="#BDB8AD" stroke-width="1.5"/>`
    : `<rect x="38" y="166" width="124" height="152" rx="4" fill="#E7E4DC" stroke="#BDB8AD" stroke-width="1.5"/>
       <text x="100" y="250" text-anchor="middle" font-size="40" font-weight="700" fill="#2B2B2B" letter-spacing="1">${esc(init)}</text>
       <text x="100" y="302" text-anchor="middle" font-size="9.5" font-weight="700" fill="#5C5C5C" letter-spacing="0.8">SAMPLE RECORD</text>`;
  const privateBlock = redacted
    ? `<text x="456" y="286" class="lbl">Date of Birth</text>
       <rect x="456" y="294" width="180" height="20" rx="3" fill="#E5E3DC"/>
       <text x="462" y="308" font-size="10.5" font-weight="700" fill="#5C5C5C">REDACTED (DPDP)</text>
       <text x="190" y="340" class="lbl">Residential Address</text>
       <rect x="190" y="347" width="380" height="20" rx="3" fill="#E5E3DC"/>
       <text x="198" y="361" font-size="10.5" font-weight="700" fill="#5C5C5C">REDACTED — VISIBLE TO TRAFFIC POLICE ONLY</text>`
    : `<text x="456" y="286" class="lbl">Date of Birth</text>
       <text x="456" y="306" class="val mono">${esc(dob)}</text>
       <text x="190" y="340" class="lbl">Residential Address</text>
       <text x="190" y="359" font-size="13" font-weight="600" fill="#3D3D3D">${esc(addr)}</text>`;
  const body = `
    <!-- Smart chip -->
    <rect x="38" y="104" width="60" height="44" rx="6" fill="#D8B65C" stroke="#9B7E32" stroke-width="1.2"/>
    <line x1="38" y1="119" x2="98" y2="119" stroke="#9B7E32" stroke-width="1"/>
    <line x1="38" y1="133" x2="98" y2="133" stroke="#9B7E32" stroke-width="1"/>
    <line x1="60" y1="104" x2="60" y2="148" stroke="#9B7E32" stroke-width="1"/>
    <line x1="78" y1="104" x2="78" y2="148" stroke="#9B7E32" stroke-width="1"/>

    <!-- ID portrait frame -->
    ${photoBox}

    <!-- Primary fields -->
    <text x="190" y="118" class="lbl">Driving Licence Number</text>
    <text x="190" y="142" class="val-lg mono">${esc(redacted ? d.docs.dl.no.slice(0, 6) + '••••••' : d.docs.dl.no)}</text>

    <text x="190" y="178" class="lbl">Holder Name</text>
    <text x="190" y="198" class="val">${esc(d.name)}</text>

    <text x="456" y="178" class="lbl">SMG / Authority</text>
    <text x="456" y="198" class="val">${esc(d.smg || 'KA-14')} · Shivamogga</text>

    <text x="190" y="232" class="lbl">Class of Vehicle (COV)</text>
    <text x="190" y="252" class="val">3W-TR (Transport Auto)</text>

    <text x="456" y="232" class="lbl">Issue Date</text>
    <text x="456" y="252" class="val mono">${esc(issueDate)}</text>

    <text x="190" y="286" class="lbl">Valid Till (Transport)</text>
    <text x="190" y="306" class="val mono">${esc(d.docs.dl.exp)}</text>

    ${privateBlock}

    <!-- Signature & QR -->
    ${redacted ? `<rect x="38" y="394" width="140" height="22" rx="3" fill="#E5E3DC"/><text x="108" y="409" text-anchor="middle" font-size="9.5" font-weight="700" fill="#5C5C5C">SIGNATURE OMITTED</text>` : `<line x1="38" y1="406" x2="178" y2="406" stroke="#1A1A1A" stroke-width="1"/><text x="108" y="422" text-anchor="middle" font-size="10" font-weight="600" fill="#5C5C5C">Holder Signature (${esc(d.name.split(' ')[0])})</text>`}
    ${barcode(200, 392, 290, 34, d.docs.dl.no)}
    ${qrMini(628, 336, 92, d.docs.dl.no + '|' + d.id)}
    <text x="38" y="446" font-size="9.5" fill="#6E6A61">PAYANA DEMO — SAMPLE DOCUMENT · Not an official Government of Karnataka or RTO ID</text>
  `;
  return baseFrame(redacted ? 'SAMPLE DRIVING LICENCE (REDACTED)' : 'SAMPLE DRIVING LICENCE', 'PAYANA DEMO — SAMPLE DOCUMENT · Form 7 Prototype Preview', '#1B2B44', body);
}

function rcSvg(d, v, idx, issueDate, redacted) {
  const isTuid = !d.owns;
  const holder = v.ownerName || d.name;
  const fuel = /electric/i.test(v.model) ? 'ELECTRIC' : /LPG/i.test(v.model) ? 'PETROL / LPG' : 'CNG';
  const chassis = redacted ? 'REDACTED (DPDP)' : ('MD2A' + (140000 + idx * 7319) + 'SMG' + (10 + idx));
  const engine = redacted ? 'REDACTED (DPDP)' : ('KA14E' + (502100 + idx * 4127));
  const ownerBadge = isTuid ? `<rect x="510" y="106" width="212" height="32" rx="4" fill="#FBF3E0" stroke="#D4A017"/><text x="616" y="126" text-anchor="middle" font-size="10.5" font-weight="800" fill="#7A4F01" letter-spacing="0.6">REGISTERED OWNER (TUID AUTO)</text>` : '';
  const body = `
    <text x="38" y="120" class="lbl">Registration Number</text>
    <text x="38" y="150" class="val-lg mono" fill="#1B2B44">${esc(v.plate)}</text>

    <rect x="330" y="106" width="160" height="44" rx="4" fill="#F1EFEA" stroke="#D5D1C7"/>
    <text x="344" y="123" class="lbl">RC Number</text>
    <text x="344" y="142" font-size="13.5" font-weight="700" class="mono" fill="#1A1A1A">${esc(redacted ? v.docs.rc.no.slice(0, 6) + '••••' : v.docs.rc.no)}</text>
    ${ownerBadge}

    <line x1="38" y1="170" x2="722" y2="170" stroke="#E5E3DC"/>

    <text x="38" y="200" class="lbl">Registered Owner Name${isTuid ? ' · Owner' : ''}</text>
    <text x="38" y="221" class="val">${esc(holder)}</text>

    <text x="330" y="200" class="lbl">Make / Model</text>
    <text x="330" y="221" class="val">${esc(v.model)}</text>

    <text x="556" y="200" class="lbl">Fuel Type</text>
    <text x="556" y="221" class="val">${esc(fuel)}</text>

    <text x="38" y="264" class="lbl">Chassis Number</text>
    <text x="38" y="285" class="val mono" fill="${redacted ? '#5C5C5C' : '#1A1A1A'}">${esc(chassis)}</text>

    <text x="330" y="264" class="lbl">Engine Number</text>
    <text x="330" y="285" class="val mono" fill="${redacted ? '#5C5C5C' : '#1A1A1A'}">${esc(engine)}</text>

    <text x="556" y="264" class="lbl">Vehicle Class</text>
    <text x="556" y="285" class="val">3-Wheeler (Pass.)</text>

    <text x="38" y="328" class="lbl">Registration Date</text>
    <text x="38" y="349" class="val mono">${esc(issueDate)}</text>

    <text x="330" y="328" class="lbl">Registration Valid Till</text>
    <text x="330" y="349" class="val mono">${esc(v.docs.rc.exp)}</text>

    <text x="556" y="328" class="lbl">Registering Authority</text>
    <text x="556" y="349" class="val">RTO Shivamogga</text>

    ${rtoStamp(578, 405, 42, 'SAMPLE', 'DEMO', '#B91C1C')}
    ${barcode(38, 390, 320, 34, v.plate + '|' + v.docs.rc.no)}
    ${qrMini(642, 336, 80, v.docs.rc.no + '|' + v.plate)}
    <text x="38" y="446" font-size="9.5" fill="#6E6A61">PAYANA DEMO — SAMPLE DOCUMENT · Not an official Government of Karnataka RC</text>
  `;
  return baseFrame(redacted ? 'SAMPLE REGISTRATION CERTIFICATE (REDACTED)' : 'SAMPLE REGISTRATION CERTIFICATE (RC)', 'PAYANA DEMO — SAMPLE DOCUMENT · Form 23A Prototype Preview', '#1B4B3A', body);
}

function permitSvg(d, v, issueDate) {
  const isTuid = !d.owns, holder = v.ownerName || d.name;
  const body = `
    <text x="38" y="118" class="lbl">Contract Carriage Permit Number</text>
    <text x="38" y="144" class="val-lg mono">${esc(v.docs.permit.no)}</text>
    ${isTuid ? `<rect x="510" y="112" width="212" height="30" rx="4" fill="#FBF3E0" stroke="#D4A017"/><text x="616" y="131" text-anchor="middle" font-size="10.5" font-weight="800" fill="#7A4F01" letter-spacing="0.6">REGISTERED OWNER</text>` : ''}
    <line x1="38" y1="162" x2="722" y2="162" stroke="#E5E3DC"/>

    <text x="38" y="194" class="lbl">Permit Holder (Registered Owner)</text>
    <text x="38" y="216" class="val">${esc(holder)}</text>

    <text x="330" y="194" class="lbl">Vehicle Registration No.</text>
    <text x="330" y="216" class="val mono">${esc(v.plate)}</text>

    <text x="556" y="194" class="lbl">Seating Capacity</text>
    <text x="556" y="216" class="val">3 + 1 Driver</text>

    <text x="38" y="262" class="lbl">Authorised Area of Operation</text>
    <text x="38" y="284" class="val">Shivamogga City &amp; District (Within Approved Limits)</text>

    <text x="38" y="328" class="lbl">Issued On</text>
    <text x="38" y="350" class="val mono">${esc(issueDate)}</text>

    <text x="270" y="328" class="lbl">Valid Till</text>
    <text x="270" y="350" class="val mono">${esc(v.docs.permit.exp)}</text>

    <text x="480" y="328" class="lbl">Fare Regulation</text>
    <text x="480" y="350" class="val">Approved Meter Tariff</text>

    <rect x="38" y="378" width="460" height="44" rx="4" fill="#F8F7F4" stroke="#E5E3DC"/>
    <text x="52" y="397" font-size="11" font-weight="600" fill="#3D3D3D">Conditions: Meter must be used for all trips. Refuse-to-ply &amp; overcharging are</text>
    <text x="52" y="413" font-size="11" font-weight="600" fill="#3D3D3D">punishable under Karnataka Motor Vehicles Rules.</text>

    ${rtoStamp(590, 392, 46, 'PERMIT AUTH', 'VALID', '#3B4252')}
    <text x="38" y="446" font-size="9.5" fill="#6E6A61">Regional Transport Authority, Shivamogga · Contract Carriage Auto-Rickshaw Permit</text>
  `;
  return baseFrame('CONTRACT CARRIAGE AUTO PERMIT', 'Regional Transport Authority · Shivamogga District · Karnataka', '#3B4252', body);
}

function fcSvg(d, v, idx, inspectDate) {
  const isTuid = !d.owns, holder = v.ownerName || d.name;
  const expired = v.docs.fc.exp < Core.dateStr(Date.now());
  const accent = expired ? '#7A271A' : '#2C3E50';
  const statusTxt = expired ? 'EXPIRED — RENEWAL REQUIRED' : 'FIT FOR TRANSPORT SERVICE';
  const body = `
    <text x="38" y="118" class="lbl">Fitness Certificate Number (Form 38)</text>
    <text x="38" y="144" class="val-lg mono">${esc(v.docs.fc.no)}</text>
    <rect x="470" y="112" width="252" height="34" rx="4" fill="${expired ? '#FAECEC' : '#EAF3EE'}" stroke="${expired ? '#C0271B' : '#0F5F42'}"/>
    <text x="596" y="133" text-anchor="middle" font-size="11.5" font-weight="800" fill="${expired ? '#A6261E' : '#0F5F42'}" letter-spacing="0.5">${esc(statusTxt)}</text>
    <line x1="38" y1="164" x2="722" y2="164" stroke="#E5E3DC"/>

    <text x="38" y="198" class="lbl">Vehicle Number</text>
    <text x="38" y="220" class="val mono">${esc(v.plate)}</text>

    <text x="270" y="198" class="lbl">Registered Owner${isTuid ? ' · Owner' : ''}</text>
    <text x="270" y="220" class="val">${esc(holder)}</text>

    <text x="530" y="198" class="lbl">Vehicle Model</text>
    <text x="530" y="220" class="val">${esc(v.model)}</text>

    <text x="38" y="266" class="lbl">Inspection Centre</text>
    <text x="38" y="288" class="val">RTO Inspection Track, Shivamogga (KA-14)</text>

    <text x="38" y="330" class="lbl">Inspection Date</text>
    <text x="38" y="352" class="val mono">${esc(inspectDate)}</text>

    <text x="270" y="330" class="lbl">Certificate Valid Till</text>
    <text x="270" y="352" class="val mono" fill="${expired ? '#A6261E' : '#1A1A1A'}">${esc(v.docs.fc.exp)}</text>

    <text x="530" y="330" class="lbl">Inspector ID</text>
    <text x="530" y="352" class="val mono">MV-INSP-KA14-0${(idx % 5) + 1}</text>

    <line x1="500" y1="412" x2="700" y2="412" stroke="#1A1A1A" stroke-width="1"/>
    <text x="600" y="427" text-anchor="middle" font-size="10" font-weight="600" fill="#5C5C5C">Motor Vehicles Inspector Signature</text>
    ${rtoStamp(390, 396, 40, 'FORM 38 FC', expired ? 'LAPSED' : 'PASSED', expired ? '#A6261E' : '#0F5F42')}
    <text x="38" y="446" font-size="9.5" fill="#6E6A61">Certified under Rule 62 of Central Motor Vehicles Rules, 1989</text>
  `;
  return baseFrame('FITNESS CERTIFICATE (FC)', 'Form 38 · Karnataka Motor Vehicles Inspection Certificate', accent, body);
}

function pucSvg(d, v, idx, testDate) {
  const isTuid = !d.owns, holder = v.ownerName || d.name;
  const co = (0.12 + (idx % 4) * 0.04).toFixed(2);
  const hc = 140 + idx * 18;
  const body = `
    <text x="38" y="118" class="lbl">Emission Test Certificate No.</text>
    <text x="38" y="144" class="val-lg mono">${esc(v.docs.puc.no)}</text>
    <rect x="520" y="112" width="202" height="34" rx="4" fill="#EAF3EE" stroke="#0F5F42"/>
    <text x="621" y="133" text-anchor="middle" font-size="12" font-weight="800" fill="#0F5F42" letter-spacing="0.6">PASS — WITHIN LIMIT</text>
    <line x1="38" y1="164" x2="722" y2="164" stroke="#E5E3DC"/>

    <text x="38" y="196" class="lbl">Vehicle Number</text>
    <text x="38" y="218" class="val mono">${esc(v.plate)}</text>

    <text x="270" y="196" class="lbl">Registered Owner</text>
    <text x="270" y="218" class="val">${esc(holder)}</text>

    <text x="520" y="196" class="lbl">Centre Code</text>
    <text x="520" y="218" class="val mono">KA-14-ET-04${isTuid ? ' · OWNER' : ''}</text>

    <!-- Readings table -->
    <rect x="38" y="242" width="684" height="84" rx="4" fill="#F8F7F4" stroke="#D5D1C7"/>
    <line x1="38" y1="274" x2="722" y2="274" stroke="#D5D1C7"/>
    <line x1="266" y1="242" x2="266" y2="326" stroke="#D5D1C7"/>
    <line x1="494" y1="242" x2="494" y2="326" stroke="#D5D1C7"/>
    <text x="58" y="263" class="lbl">Pollutant</text>
    <text x="286" y="263" class="lbl">Measured Value</text>
    <text x="514" y="263" class="lbl">Permissible Limit</text>
    <text x="58" y="297" class="val">CO (Carbon Monoxide)</text>
    <text x="286" y="297" class="val mono" fill="#0F5F42">${co}%</text>
    <text x="514" y="297" class="val mono">≤ 0.50%</text>
    <text x="58" y="317" font-size="12.5" font-weight="700" fill="#1A1A1A">HC (Hydrocarbons)</text>
    <text x="286" y="317" font-size="12.5" font-weight="700" class="mono" fill="#0F5F42">${hc} ppm</text>
    <text x="514" y="317" font-size="12.5" font-weight="700" class="mono">≤ 750 ppm</text>

    <text x="38" y="362" class="lbl">Test Date</text>
    <text x="38" y="384" class="val mono">${esc(testDate)}</text>

    <text x="270" y="362" class="lbl">Valid Till</text>
    <text x="270" y="384" class="val mono">${esc(v.docs.puc.exp)}</text>

    <text x="480" y="362" class="lbl">Testing Station</text>
    <text x="480" y="384" class="val">Shivamogga Authorised ET Centre</text>

    ${barcode(38, 398, 280, 26, v.docs.puc.no + '|' + testDate)}
    <text x="38" y="446" font-size="9.5" fill="#6E6A61">Computerised Pollution Under Control Certificate · Rule 115(7) CMVR</text>
  `;
  return baseFrame('POLLUTION UNDER CONTROL (PUC)', 'Authorised Emission Testing Centre · Karnataka Transport Department', '#1F5E4B', body);
}

function insuranceSvg(d, v, idx, issueDate) {
  const isTuid = !d.owns, holder = v.ownerName || d.name;
  const insurers = ['United India Insurance Co.', 'New India Assurance Co.', 'Oriental Insurance Co.', 'National Insurance Co.', 'ICICI Lombard Commercial'];
  const insurer = insurers[idx % insurers.length];
  const body = `
    <text x="38" y="118" class="lbl">Commercial 3-Wheeler Policy Number</text>
    <text x="38" y="144" class="val-lg mono">${esc(v.docs.ins.no)}</text>
    ${isTuid ? `<rect x="510" y="112" width="212" height="30" rx="4" fill="#FBF3E0" stroke="#D4A017"/><text x="616" y="131" text-anchor="middle" font-size="10.5" font-weight="800" fill="#7A4F01" letter-spacing="0.6">REGISTERED OWNER</text>` : ''}
    <line x1="38" y1="164" x2="722" y2="164" stroke="#E5E3DC"/>

    <text x="38" y="198" class="lbl">Insurer Name</text>
    <text x="38" y="220" class="val">${esc(insurer)}</text>

    <text x="430" y="198" class="lbl">Policy Type</text>
    <text x="430" y="220" class="val">Passenger Carrying 3-Wheeler (Comprehensive)</text>

    <text x="38" y="266" class="lbl">Insured Name (Registered Owner)</text>
    <text x="38" y="288" class="val">${esc(holder)}</text>

    <text x="330" y="266" class="lbl">Vehicle Registration No.</text>
    <text x="330" y="288" class="val mono">${esc(v.plate)}</text>

    <text x="556" y="266" class="lbl">RTO Location</text>
    <text x="556" y="288" class="val">Shivamogga (KA-14)</text>

    <text x="38" y="332" class="lbl">Policy Start Date</text>
    <text x="38" y="354" class="val mono">${esc(issueDate)}</text>

    <text x="330" y="332" class="lbl">Policy Expiry Date</text>
    <text x="330" y="354" class="val mono">${esc(v.docs.ins.exp)}</text>

    <text x="556" y="332" class="lbl">Third-Party Cover</text>
    <text x="556" y="354" class="val">Included (Unlimited)</text>

    ${barcode(38, 390, 320, 34, v.docs.ins.no)}
    ${rtoStamp(600, 400, 40, 'POLICY ACTIVE', 'INSURED', '#2A3F5F')}
    <text x="38" y="446" font-size="9.5" fill="#6E6A61">Motor Vehicles Act, 1988 · Certificate of Commercial Motor Insurance</text>
  `;
  return baseFrame('MOTOR INSURANCE POLICY', 'Commercial Three-Wheeler Passenger Carrying Package Policy', '#2A3F5F', body);
}

function psvBadgeSvg(d, v, issueDate, portraitUri) {
  const init = initialsOf(d.name);
  const badgePhoto = portraitUri
    ? `<defs><clipPath id="psvPhotoClip"><rect x="38" y="108" width="128" height="156" rx="4"/></clipPath></defs>
       <rect x="38" y="108" width="128" height="156" rx="4" fill="#E7E4DC"/>
       <image href="${portraitUri}" x="38" y="108" width="128" height="156" preserveAspectRatio="xMidYMid slice" clip-path="url(#psvPhotoClip)"/>
       <rect x="38" y="108" width="128" height="156" rx="4" fill="none" stroke="#BDB8AD" stroke-width="1.5"/>`
    : `<rect x="38" y="108" width="128" height="156" rx="4" fill="#E7E4DC" stroke="#BDB8AD" stroke-width="1.5"/>
       <text x="102" y="196" text-anchor="middle" font-size="42" font-weight="700" fill="#2B2B2B">${esc(init)}</text>
       <text x="102" y="248" text-anchor="middle" font-size="9.5" font-weight="700" fill="#5C5C5C" letter-spacing="0.8">BADGE HOLDER</text>`;
  const body = `
    ${badgePhoto}

    <text x="196" y="128" class="lbl">Public Service Vehicle Badge No.</text>
    <text x="196" y="156" class="val-lg mono">${esc(d.docs.badge.no)}</text>

    <text x="196" y="198" class="lbl">Driver Name</text>
    <text x="196" y="220" class="val">${esc(d.name)}</text>

    <text x="470" y="198" class="lbl">SMG Number</text>
    <text x="470" y="220" class="val mono">${esc(d.smg || d.id)}</text>

    <text x="196" y="262" class="lbl">Authorised Vehicle</text>
    <text x="196" y="284" class="val">Auto-Rickshaw (3W-TR)</text>

    <text x="470" y="262" class="lbl">Issue Date</text>
    <text x="470" y="284" class="val mono">${esc(issueDate)}</text>

    <text x="196" y="324" class="lbl">Valid Till</text>
    <text x="196" y="346" class="val mono">${esc(d.docs.badge.exp)}</text>

    <text x="470" y="324" class="lbl">Issuing Authority</text>
    <text x="470" y="346" class="val">RTO Shivamogga (KA-14)</text>

    ${rtoStamp(606, 392, 42, 'PSV BADGE', 'KA-14', '#1B2B44')}
    ${barcode(38, 390, 320, 34, d.docs.badge.no + '|' + d.id)}
    <text x="38" y="446" font-size="9.5" fill="#6E6A61">Authorisation to drive a Public Service Vehicle in Karnataka · Rule 14 KMV Rules</text>
  `;
  return baseFrame('PSV DRIVER BADGE', 'Karnataka Public Service Vehicle Driver Authorisation Card', '#1B2B44', body);
}

const DOCTORS_ADDRS = [
  '14, Vinoba Nagar 2nd Cross, Shivamogga 577204',
  '28, Gopala Extension, Near Park, Shivamogga 577205',
  '9, Gandhi Bazaar Main Road, Shivamogga 577202',
  '42, Vidya Nagar 4th Cross, Shivamogga 577203',
  '17, B.H. Road, Near KSRTC Depot, Shivamogga 577201'
];
const DOBS = ['12-04-1988', '23-09-1991', '05-11-1986', '18-02-1993', '30-07-1989'];

const now = Date.now();
const s = seed(now);
const issueDate = Core.dateStr(now - 365 * Core.DAY);
const inspectDate = Core.dateStr(now - 90 * Core.DAY);
const testDate = Core.dateStr(now - 45 * Core.DAY);

// Clean old D-0004 (Lakshmi R) assets if present
const oldDir = path.join(OUT_ROOT, 'D-0004');
if (fs.existsSync(oldDir)) fs.rmSync(oldDir, { recursive: true, force: true });

let count = 0;
s.drivers.forEach((d, idx) => {
  const v = s.vehicles.find(x => x.id === d.vehicleId);
  if (!v) return;
  const dir = path.join(OUT_ROOT, d.id);
  fs.mkdirSync(dir, { recursive: true });
  const portraitUri = loadPortraitUri(d.id);
  const files = {
    'photo.svg': photoSvg(d),
    'dl.svg': dlSvg(d, v, issueDate, DOBS[idx % DOBS.length], DOCTORS_ADDRS[idx % DOCTORS_ADDRS.length], portraitUri, false),
    'dl_redacted.svg': dlSvg(d, v, issueDate, DOBS[idx % DOBS.length], DOCTORS_ADDRS[idx % DOCTORS_ADDRS.length], portraitUri, true),
    'rc.svg': rcSvg(d, v, idx, issueDate, false),
    'rc_redacted.svg': rcSvg(d, v, idx, issueDate, true),
    'permit.svg': permitSvg(d, v, issueDate),
    'fc.svg': fcSvg(d, v, idx, inspectDate),
    'puc.svg': pucSvg(d, v, idx, testDate),
    'insurance.svg': insuranceSvg(d, v, idx, issueDate),
    'psv_badge.svg': psvBadgeSvg(d, v, issueDate, portraitUri)
  };
  for (const [name, content] of Object.entries(files)) {
    fs.writeFileSync(path.join(dir, name), content, 'utf8');
    count++;
  }
  console.log(`Generated ${Object.keys(files).length} assets for ${d.id} (${d.name} · ${v.plate})`);
});
console.log(`Done. Wrote ${count} SVG assets into ${OUT_ROOT}`);
