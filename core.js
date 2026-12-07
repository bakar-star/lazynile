/* LaZy Nile shared code: used by index.html and admin.html */
const BASE_FEE = 1000, CUT = 0.4;
const HOSTELS = ['Lake Victoria','Lake Tana','White Nile','Nile Delta','Shebelle','Mississippi','Black Volta','Limpopo','Congo','Niger','Zambezi','Ubangi','Lake Chad','Boys hostel'];
const SPOTS = {
  'Food court':["Cherry's Kitchen",'Delicias','Pizza 360','Street Food','W Sauce','Suya 17','Plates and Perks','Quick Fix','Dot Cafe',"B's Chops and Grill","Yammy's",'Trailblazers',"Freeny's","Zulky's",'Paparimz'],
  'Around campus':['Car park','Mini mart','Front of hostel','Opposite hostel','Print shop (boys hostel)','Agnizo laundry','Other']
};
const STATUS = {open:'Waiting for a runner',taken:'Runner accepted',bought:'Item bought, on the way',done:'Delivered',cancelled:'Cancelled'};
const SUPPORT_PHONE = '2340000000000'; /* TODO: put the LaZy Nile support number here, e.g. 2348012345678 */
const intl = p => { p = String(p||'').replace(/\D/g,''); return p.startsWith('0') ? '234' + p.slice(1) : p; };
const waLink = (p, t) => 'https://wa.me/' + intl(p) + (t ? '?text=' + encodeURIComponent(t) : '');
const QUICK = {runner:["I'm at the vendor",'On my way','Outside','Item unavailable'], customer:["I'm coming down",'Please wait','Thank you']};
const naira = n => '₦' + Math.round(n).toLocaleString('en-NG');
const $ = (s, r=document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function lsGet(k, d){ try{ const v = localStorage.getItem(k); return v ? JSON.parse(v) : d }catch(e){ return d } }
function lsSet(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)) }catch(e){} }

/* ---------- data layer: shared db when available, else this browser only ---------- */
const S = { orders: [], settled: {}, promo: false, announce: '', lastMsg: {}, mode: 'local', ready: false, timeout: false, authReady: false };
const subs = new Set();
const notify = () => subs.forEach(f => f());
let db = null;

const local = {
  load(){ const d = lsGet('lazynile', {}); S.orders = d.orders || []; S.settled = d.settled || {}; S.promo = !!d.promo; S.announce = d.announce || ''; },
  patch(p){ lsSet('lazynile', {...lsGet('lazynile', {}), ...p}); }
};
async function putOrder(o){
  if(db){ await db.doc('orders/' + o.id).set(o); return; }
  local.load();
  const i = S.orders.findIndex(x => x.id === o.id);
  i < 0 ? S.orders.unshift(o) : S.orders[i] = o;
  local.patch({orders: S.orders}); notify();
}
/* claim an open order: re-read fresh, write with a unique token, then confirm the token survived (last writer wins otherwise) */
async function claimOrder(id, build){
  let cur;
  if(db){ const s = await db.doc('orders/' + id).get(); cur = s.exists ? {...s.data(), id} : null; }
  else { local.load(); cur = S.orders.find(o => o.id === id); }
  if(!cur || cur.status !== 'open') return {ok:false};
  const token = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2,6);
  const next = {...build(cur), claim: token};
  await putOrder(next);
  if(!db) return {ok:true, order:next};
  await new Promise(r => setTimeout(r, 800));
  const chk = await db.doc('orders/' + id).get();
  return chk.exists && chk.data().claim === token ? {ok:true, order:next} : {ok:false};
}
async function setSettled(id, on){
  if(db){ const r = db.doc('settled/' + id); on ? await r.set({at: Date.now()}) : await r.delete(); return; }
  local.load(); on ? S.settled[id] = Date.now() : delete S.settled[id];
  local.patch({settled: S.settled}); notify();
}
async function setPromo(on){
  if(db){ await db.doc('settings/main').set({promo: on, announce: S.announce}); return; }
  S.promo = on; local.patch({promo: on}); notify();
}
async function setAnnounce(t){
  if(db){ await db.doc('settings/main').set({promo: S.promo, announce: t}); return; }
  S.announce = t; local.patch({announce: t}); notify();
}
async function initData(){
  try{ db = await claude.use('db'); }catch(e){ db = null; }
  if(!db){
    local.load(); S.ready = true;
    window.addEventListener('storage', () => { local.load(); notify(); chatSubs.forEach(f => f()); });
    return;
  }
  S.mode = 'shared';
  const t = setTimeout(() => { S.timeout = true; S.ready = true; notify(); }, 10000);
  const fail = () => { clearTimeout(t); S.ready = true; notify(); };
  db.collection('orders').onSnapshot(s => { clearTimeout(t); S.timeout = false; S.ready = true; S.orders = s.docs.map(d => ({...d.data(), id: d.id})); notify(); }, fail);
  db.collection('settled').onSnapshot(s => { S.settled = Object.fromEntries(s.docs.map(d => [d.id, d.data().at])); notify(); }, () => {});
  db.collection('messages').onSnapshot(s => { const l = {}; s.docs.forEach(d => { const m = d.data(); if(!l[m.oid] || m.at > l[m.oid].at) l[m.oid] = {at:m.at, uid:m.uid}; }); S.lastMsg = l; notify(); }, () => {});
  db.doc('settings/main').onSnapshot(s => { const d = s.data() || {}; S.promo = !!d.promo; S.announce = d.announce || ''; notify(); }, () => {});
}

/* ---------- helpers ---------- */
function toast(msg){ const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 2800); }
async function copy(text, label){
  try{ await navigator.clipboard.writeText(text); toast(label || 'Copied'); return true; }
  catch(e){
    const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select();
    let ok = false; try{ ok = document.execCommand('copy'); }catch(_){}
    ta.remove(); toast(ok ? (label || 'Copied') : 'Could not copy. Select the text and copy it.'); return ok;
  }
}
const ago = ts => { const m = Math.max(0, Math.round((Date.now() - ts) / 60000)); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m/60) + ' hr ago' : Math.round(m/1440) + ' d ago'; };
const sorted = () => [...S.orders].sort((a,b) => (b.createdAt||0) - (a.createdAt||0));
const cutFor = o => o.cut ?? Math.round(o.fee * CUT);
const initials = n => (n || '?').split(/\s+/).filter(Boolean).slice(0,2).map(w => w[0].toUpperCase()).join('');
function pageHead(eyebrow, title, lead){ return `<div class="pagehead"><p class="eyebrow">${eyebrow}</p><h1>${title}</h1>${lead ? `<p class="lead">${lead}</p>` : ''}</div>`; }
const LOGO = `<svg viewBox="0 0 34 34" aria-hidden="true"><defs><linearGradient id="lg-mark" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0B5D5A"/><stop offset="1" stop-color="#1FA79B"/></linearGradient></defs><rect width="34" height="34" rx="10" fill="url(#lg-mark)"/><path d="M6 20c3-4.5 6-4.5 9 0s6 4.5 9 0 3-3 4-2.5" stroke="#FFFFFF" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M6 13c3-4.5 6-4.5 9 0s6 4.5 9 0 3-3 4-2.5" stroke="#E8A317" stroke-width="2.6" fill="none" stroke-linecap="round"/></svg>`;

const LUCIDE = {
  UTENSILS_CROSSED: '<path d="m16 2-2.3 2.3a3 3 0 0 0 0 4.2l1.8 1.8a3 3 0 0 0 4.2 0L22 8"/><path d="M15 15 3.3 3.3a4.2 4.2 0 0 0 0 6l7.3 7.3c.7.7 2 .7 2.8 0zm0 0 7 7"/><path d="m2.1 21.8 6.4-6.3"/><path d="m19 5-7 7" />',
  PACKAGE: '<path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z"/><path d="M12 22V12"/><polyline points="3.29 7 12 12 20.71 7"/><path d="m7.5 4.27 9 5.15" />',
  PRINTER: '<path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6"/><rect x="6" y="14" width="12" height="8" rx="1" />',
  SHOPPING_BAG: '<path d="M16 10a4 4 0 0 1-8 0"/><path d="M3.103 6.034h17.794"/><path d="M3.4 5.467a2 2 0 0 0-.4 1.2V20a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6.667a2 2 0 0 0-.4-1.2l-2-2.667A2 2 0 0 0 17 2H7a2 2 0 0 0-1.6.8z" />',
  SHIRT: '<path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23" />',
  ROUTE: '<path d="M9 5h8.5a1 1 0 0 1 0 7h-11a1 1 0 0 0 0 7H15"/><circle cx="18" cy="19" r="3"/><circle cx="6" cy="5" r="3" />',
  HOUSE: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />',
  CLIPBOARD_LIST: '<rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4"/><path d="M12 16h4"/><path d="M8 11h.01"/><path d="M8 16h.01" />',
  LIST_CHECKS: '<path d="M13 5h8"/><path d="M13 12h8"/><path d="M13 19h8"/><path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4" />',
  PLUS: '<path d="M5 12h14"/><path d="M12 5v14" />',
  MESSAGE_CIRCLE: '<path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719" />',
  USER_ROUND: '<circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0" />',
  BRIEFCASE_BUSINESS: '<path d="M12 12h.01"/><path d="M16 6V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/><path d="M22 13a18.15 18.15 0 0 1-20 0"/><rect width="20" height="14" x="2" y="6" rx="2" />',
  CIRCLE_HELP: '<circle cx="12" cy="12" r="10"/><path d="M9 9.5a3 2.5 0 0 1 6 0c0 2-2 2-3 3.5"/><path d="M12 17h.01" />',
  LAYOUT_DASHBOARD: '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1" />',
  IMAGE: '<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />',
  MIC: '<path d="M12 19v3"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><rect x="9" y="2" width="6" height="13" rx="3" />',
  SEND_HORIZONTAL: '<path d="M22 12H6"/><path d="M3.1 5.43a1 1 0 0 1 1.28-1.35l17 7a1 1 0 0 1 0 1.84l-17 7a1 1 0 0 1-1.28-1.35l2.5-5.28a3 3 0 0 0 0-2.58z" />',
  X: '<path d="M18 6 6 18"/><path d="m6 6 12 12" />',
  STAR: '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.12 2.12 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.12 2.12 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.12 2.12 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.12 2.12 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.12 2.12 0 0 0 1.597-1.16z" />',
  CLOCK: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2" />',
  MAP_PIN: '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3" />',
  COPY: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />',
  CREDIT_CARD: '<rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" x2="22" y1="10" y2="10"/><path d="M6 14h2" />',
  TRIANGLE_ALERT: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01" />',
  CIRCLE_CHECK: '<circle cx="12" cy="12" r="10"/><path d="m16 9-5.5 5.5L8 12" />',
  CIRCLE_CHECK_BIG: '<path d="M21.801 10A10 10 0 1 1 17 3.335"/><path d="m9 11 3 3L22 4" />',
  LOADER_CIRCLE: '<path d="M21 12a9 9 0 1 1-6.219-8.56" />',
  SHIELD_CHECK: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4" />',
  ZAP: '<path d="M15.914 4a1.5 1.5 0 0 0-2.474-1.561l-9 9A1.5 1.5 0 0 0 5.5 14h4.002a.5.5 0 0 1 .471.666L8.086 20a1.5 1.5 0 0 0 2.475 1.56l9-9A1.5 1.5 0 0 0 18.5 10h-3.997a.5.5 0 0 1-.472-.667z" />',
  LOG_OUT: '<path d="m16 17 5-5-5-5"/><path d="M21 12H9"/><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />',
  MEGAPHONE: '<path d="M11 6a13 13 0 0 0 8.4-2.8A1 1 0 0 1 21 4v12a1 1 0 0 1-1.6.8A13 13 0 0 0 11 14H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z"/><path d="M6 14a12 12 0 0 0 2.4 7.2 2 2 0 0 0 3.2-2.4A8 8 0 0 1 10 14"/><path d="M8 6v8" />',
  PHONE: '<path d="M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384" />',
  CHEVRON_DOWN: '<path d="m6 9 6 6 6-6" />',
  ARROW_RIGHT: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7" />',
  ARROW_LEFT: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5" />',
  CHEVRON_RIGHT: '<path d="m9 18 6-6-6-6" />',
  CHECK: '<path d="M20 6 9 17l-5-5" />',
  RECEIPT_TEXT: '<path d="M13 16H8"/><path d="M14 8H8"/><path d="M16 12H8"/><path d="M4 3a1 1 0 0 1 1-1 1.3 1.3 0 0 1 .7.2l.933.6a1.3 1.3 0 0 0 1.4 0l.934-.6a1.3 1.3 0 0 1 1.4 0l.933.6a1.3 1.3 0 0 0 1.4 0l.933-.6a1.3 1.3 0 0 1 1.4 0l.934.6a1.3 1.3 0 0 0 1.4 0l.933-.6A1.3 1.3 0 0 1 19 2a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1 1.3 1.3 0 0 1-.7-.2l-.933-.6a1.3 1.3 0 0 0-1.4 0l-.934.6a1.3 1.3 0 0 1-1.4 0l-.933-.6a1.3 1.3 0 0 0-1.4 0l-.933.6a1.3 1.3 0 0 1-1.4 0l-.934-.6a1.3 1.3 0 0 0-1.4 0l-.933.6a1.3 1.3 0 0 1-.7.2 1 1 0 0 1-1-1z" />',
  ROTATE_CCW: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5" />',
  BANKNOTE: '<rect width="20" height="12" x="2" y="6" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01" />',
  SEARCH: '<path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8" />',
  DOWNLOAD: '<path d="M12 15V3"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5" />',
  BAN: '<circle cx="12" cy="12" r="10"/><path d="M4.929 4.929 19.07 19.071" />',
  USERS: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><path d="M16 3.128a4 4 0 0 1 0 7.744"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><circle cx="9" cy="7" r="4" />',
  BADGE_CHECK: '<path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76"/><path d="m16 9-5.5 5.5L8 12" />',
  TRUCK: '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2" />',
  BUILDING_2: '<path d="M10 12h4"/><path d="M10 8h4"/><path d="M14 21v-3a2 2 0 0 0-4 0v3"/><path d="M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2"/><path d="M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16" />',
  CALENDAR_CLOCK: '<path d="M16 2v3"/><path d="M17 15.5v1.7l1 .625"/><path d="M21 8.936V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3.935"/><path d="M3 9h9.873"/><path d="M8 2v3"/><circle cx="17" cy="17" r="5" />',
  PENCIL: '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4" />',
  WALLET: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" />',
  CIRCLE: '<circle cx="12" cy="12" r="10" />',
  CIRCLE_DOT: '<circle cx="12" cy="12" r="1"/><circle cx="12" cy="12" r="10" />',
  SPARKLES: '<path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z"/><path d="M20 2v4"/><path d="M22 4h-4"/><circle cx="4" cy="20" r="2" />',
  LOCK: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4" />',
  MAIL: '<path d="m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7"/><rect x="2" y="4" width="20" height="16" rx="2" />',
  INFO: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01" />',
  CIRCLE_ALERT: '<circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16" />',
  EYE: '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3" />',
  ELLIPSE: '<ellipse cx="12" cy="12" rx="10" ry="6" />',
  LOG_IN: '<path d="m10 17 5-5-5-5"/><path d="M15 12H3"/><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />',
  LOG_OUT: '<path d="m16 17 5-5-5-5"/><path d="M21 12H9"/><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />',
  USER_PLUS: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" x2="19" y1="8" y2="14"/><line x1="22" x2="16" y1="11" y2="11" />',
  CIRCLE_USER_ROUND: '<path d="M17.925 20.056a6 6 0 0 0-11.851.001"/><circle cx="12" cy="11" r="4"/><circle cx="12" cy="12" r="10" />',
  MENU: '<path d="M4 5h16"/><path d="M4 12h16"/><path d="M4 19h16" />',
  ARROW_UP_RIGHT: '<path d="M7 7h10v10"/><path d="M7 17 17 7" />',
  PARTY_POPPER: '<path d="M10 2.015a3 3 0 0 1 .836 3.216"/><path d="M14.53 8.849c0-.798.37-1.596 1.755-1.596 1.126 0 1.855-.515 1.855-1.684C18.153 2.948 20.6 2 22 2"/><path d="M15 2h.01"/><path d="M21 16h.01"/><path d="M22 11.764a3 3 0 0 0-4.246.247"/><path d="M22 7h.01"/><path d="M3.828 15.828 8.13 20.13"/><path d="m5.46 11.462 7.001 7"/><path d="M6 3h.01"/><path d="M6.591 8.465a1 1 0 0 1 1.585-.249l7.595 7.454a1 1 0 0 1-.341 1.646l-12.134 4.68A1 1 0 0 1 2 20.713L6.54 8.579z" />',
  SMARTPHONE: '<rect x="6" y="2" width="12" height="20" rx="2" ry="2"/><path d="M12 18h.01" />',
  MESSAGE_SQUARE_TEXT: '<path d="M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z"/><path d="M7 11h10"/><path d="M7 15h6"/><path d="M7 7h8" />',
  TRASH_2: '<path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />',
  HAND_COINS: '<path d="M11 15h2a2 2 0 1 0 0-4h-3c-.6 0-1.1.2-1.4.6L3 17"/><path d="m7 21 1.6-1.4c.3-.4.8-.6 1.4-.6h4c1.1 0 2.1-.4 2.8-1.2l4.6-4.4a2 2 0 0 0-2.75-2.91l-4.2 3.9"/><path d="m2 16 6 6"/><circle cx="16" cy="9" r="2.9"/><circle cx="6" cy="5" r="3" />'
};

/* Icon sprite: real Lucide icons (ISC licensed). <svg class="i"><use href="#i-name"/></svg> */
function icon(name, cls){ return `<svg class="i${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#i-${name}"/></svg>`; }

/* ---------- icon sprite: every icon on the site comes from Lucide (ISC) ---------- */
function sprite(){
  const syms = Object.entries(LUCIDE).map(([k, v]) => `<symbol id="i-${k.toLowerCase().replace(/_/g,'-')}" viewBox="0 0 24 24">${v}</symbol>`).join('');
  return `<svg width="0" height="0" style="position:absolute;overflow:hidden" aria-hidden="true" focusable="false">${syms}</svg>`;
}

/* ---------- accounts (shared by both pages) ---------- */
const SESSION_KEY = 'lazynile_session';
let ME = null, onAuth = () => {};
async function sha(text){
  try{ const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2,'0')).join(''); }
  catch(e){ let h = 5381; for(const c of text) h = ((h << 5) + h + c.charCodeAt(0)) | 0; return 'f' + (h >>> 0).toString(16); }
}
const newSalt = () => Math.random().toString(36).slice(2,10) + Date.now().toString(36);
const hashPw = (pw, salt) => sha(salt + ':' + pw);
async function getUser(u){
  u = String(u).trim().toLowerCase(); if(!u) return null;
  if(db){ const s = await db.doc('users/' + u).get(); return s.exists ? {...s.data(), username:u} : null; }
  const all = lsGet('lazynile_users', {}); return all[u] ? {...all[u], username:u} : null;
}
async function putUser(u, d){
  u = u.toLowerCase();
  if(db) await db.doc('users/' + u).set(d);
  else { const all = lsGet('lazynile_users', {}); all[u] = d; lsSet('lazynile_users', all); }
}
function setMe(u){ ME = {username:u.username, name:u.name, phone:u.phone, role:u.role}; lsSet(SESSION_KEY, ME.username); onAuth(); }
async function doLogin(username, pw){
  const u = await getUser(username);
  if(!u || (await hashPw(pw, u.salt)) !== u.hash) throw new Error('Username or password is incorrect.');
  if(u.suspended) throw new Error('This account is suspended. Contact LaZy Nile support.');
  setMe(u);
}
async function createAccount(d, role){
  const un = d.username.trim().toLowerCase();
  if(!d.name.trim()) throw new Error('Enter your full name.');
  if(!/^[0-9+\s-]{7,16}$/.test(d.phone.trim())) throw new Error('Enter a valid phone number.');
  if(!/^[a-z0-9_.-]{3,24}$/.test(un)) throw new Error('Username must be 3 to 24 letters, numbers, dots, dashes or underscores.');
  if(d.password.length < 6) throw new Error('Password must be at least 6 characters.');
  if(d.password !== d.confirm) throw new Error('The two passwords do not match.');
  if(await getUser(un)) throw new Error('That username is taken. Try another.');
  const salt = newSalt();
  await putUser(un, {name:d.name.trim(), phone:d.phone.trim(), role, salt, hash: await hashPw(d.password, salt), createdAt: Date.now()});
  setMe({username:un, name:d.name.trim(), phone:d.phone.trim(), role});
}
function signOut(){ ME = null; lsSet(SESSION_KEY, null); onAuth(); toast('Logged out'); }
async function restoreSession(){
  try{ const su = lsGet(SESSION_KEY, null); if(su){ const u = await getUser(su); if(u && !u.suspended) setMe(u); } }catch(e){}
}

/* ---------- chat storage (one conversation per order) ---------- */
const chatSubs = new Set();
const chatKey = oid => 'lazynile_chat_' + oid;
function chatWatch(oid, cb){
  if(!db){
    const f = () => cb(lsGet(chatKey(oid), []));
    chatSubs.add(f); f();
    return () => chatSubs.delete(f);
  }
  const col = db.collection('messages');
  let src = col;
  try{ if(typeof col.where === 'function') src = col.where('oid', '==', oid); }catch(e){ src = col; }
  const unsub = src.onSnapshot(
    s => cb(s.docs.map(d => ({...d.data(), id: d.id})).filter(m => m.oid === oid).sort((a,b) => a.at - b.at)),
    () => toast('Could not load the chat. Check your connection.')
  );
  return typeof unsub === 'function' ? unsub : () => {};
}
async function chatSend(m){
  if(db){ await db.doc('messages/' + m.id).set(m); return; }
  const list = lsGet(chatKey(m.oid), []); list.push(m);
  localStorage.setItem(chatKey(m.oid), JSON.stringify(list)); /* throws if storage is full */
  chatSubs.forEach(f => f());
}

/* ---------- unread chat, offline queue, badges ---------- */
const readKey = () => 'lazynile_read_' + (ME ? ME.username : 'x');
const markRead = oid => lsSet(readKey(), {...lsGet(readKey(), {}), [oid]: Date.now()});
function unread(oid){
  if(!ME) return false;
  const last = db ? S.lastMsg[oid] : (lsGet(chatKey(oid), []).slice(-1)[0]);
  return !!(last && last.uid !== ME.username && last.at > (lsGet(readKey(), {})[oid] || 0));
}
const unreadCount = () => ME ? S.orders.filter(o => o.runner && (o.uid === ME.username || o.runner.uid === ME.username) && unread(o.id)).length : 0;
const QUEUE = [];
async function flushQueue(){ while(QUEUE.length){ try{ await chatSend(QUEUE[0]); QUEUE.shift(); }catch(e){ return; } } }
window.addEventListener('online', () => { toast('Back online'); flushQueue(); });
window.addEventListener('offline', () => toast("You're offline. Messages will send when you reconnect."));
function badgeOf(n){ return n >= 50 ? '🏆 50+ deliveries' : n >= 25 ? '⭐ 25 deliveries' : n >= 5 ? '🏃 5 deliveries' : ''; }
async function sysMsg(oid, text){ try{ await chatSend({id:'s' + Date.now().toString(36) + Math.random().toString(36).slice(2,5), oid, uid:'system', name:'LaZy Nile', at:Date.now(), type:'text', text, sys:true}); }catch(e){} }
