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
const LOGO = `<svg viewBox="0 0 34 34" aria-hidden="true"><rect width="34" height="34" rx="9" fill="var(--brand)"/><path d="M6 20c3-4.5 6-4.5 9 0s6 4.5 9 0 3-3 4-2.5" stroke="var(--on-brand)" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M6 13c3-4.5 6-4.5 9 0s6 4.5 9 0 3-3 4-2.5" stroke="var(--accent)" stroke-width="2.6" fill="none" stroke-linecap="round"/></svg>`;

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
