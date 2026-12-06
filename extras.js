/* Front-end prototype features. Local-only data is deliberately labelled in the UI. */
async function statusMessage(o, text){
  try { await chatSend({id:'sys'+Date.now().toString(36)+Math.random().toString(36).slice(2,6), oid:o.id, uid:'system', name:'LaZy Nile', at:Date.now(), type:'text', text}); } catch(e) { console.warn('Status message could not be saved', e); }
}
function viewHistory(){
  const list = sorted().filter(o => o.uid === ME.username);
  return pageHead('Your errands','Order history','Review a receipt or start a new request from a previous order.') + (list.length ? `<div class="orders">${list.map(o => `<article class="order"><div class="o-top"><h3>${esc(o.item)}</h3><span class="badge b-${esc(o.status)}">${esc(STATUS[o.status] || o.status)}</span></div><p class="hint">${esc(o.from)} → ${esc(o.to)} · ${new Date(o.createdAt).toLocaleDateString()}</p><div class="actions"><button class="btn sm" data-receipt="${esc(o.id)}">View receipt</button><button class="btn primary sm" data-reorder="${esc(o.id)}">Reorder</button></div><div id="receipt-${esc(o.id)}" hidden></div></article>`).join('')}</div>` : '<div class="empty"><h3>No orders yet</h3><p>Your requests will appear here.</p><a class="btn primary" href="#order">Request an errand</a></div>');
}
function bindHistory(){ $('#app').onclick = e => { const b = e.target.closest('button'); if(!b) return; const o = S.orders.find(x => x.id === (b.dataset.receipt || b.dataset.reorder) && x.uid === ME.username); if(!o) return; if(b.dataset.reorder){ PREFILL = {...o}; location.hash='#order'; return; } const el = document.getElementById('receipt-'+o.id); el.hidden = !el.hidden; el.innerHTML = `<div class="receipt"><h3>Receipt</h3><div class="price-row"><span>Order</span><b>${esc(o.id)}</b></div><div class="price-row"><span>Placed</span><b>${esc(new Date(o.createdAt).toLocaleString())}</b></div><div class="price-row"><span>Route</span><b>${esc(o.from)} → ${esc(o.to)} ${esc(o.room || '')}</b></div><div class="price-row"><span>Delivery fee</span><b>${naira(o.fee)}</b></div><p class="hint">Item cost is paid separately. This is an order summary, not proof of payment.</p></div>`; }; }
function viewEarnings(){
  const done = S.orders.filter(o => o.status === 'done' && o.runner?.uid === ME.username);
  const now = new Date(), day = new Date(now.getFullYear(),now.getMonth(),now.getDate()).getTime();
  const week = day - ((now.getDay()+6)%7)*86400000;
  const sum = xs => xs.reduce((n,o) => n + o.fee-cutFor(o),0);
  const owed = done.filter(o => !S.settled[o.id]).reduce((n,o) => n+cutFor(o),0);
  const online = lsGet('lazynile_online_'+ME.username, false);
  const verified = lsGet('lazynile_runner_'+ME.username, '');
  return pageHead('Runner','Your earnings','Delivery fee earnings based on completed orders; amounts are not payment verification.') + `<div class="stats"><div class="stat"><b>${naira(sum(done.filter(o => (o.doneAt||0)>=day)))}</b><span>Today</span></div><div class="stat"><b>${naira(sum(done.filter(o => (o.doneAt||0)>=week)))}</b><span>This week</span></div><div class="stat"><b>${naira(owed)}</b><span>Owed to LaZy Nile</span></div><div class="stat"><b>${done.length}</b><span>Deliveries ${done.length >= 50 ? '· 50 deliveries 🏅' : ''}</span></div></div><div class="two"><div class="panel"><h3>Availability</h3><p class="hint">Saved on this device only; it does not notify customers.</p><button class="btn ${online?'primary':''}" id="toggle-online" aria-pressed="${online}">${online?'Online':'Offline'}</button></div><div class="panel"><h3>Runner verification</h3><p class="hint">Verification needs an admin and secure backend. Do not upload student IDs or enter matric numbers in this prototype.</p><span class="badge">Not verified</span></div></div>`;
}
function bindEarnings(){ $('#app').onclick = e => { if(e.target.closest('#toggle-online')){ const k='lazynile_online_'+ME.username; lsSet(k,!lsGet(k,false)); render(); } }; }
function viewLeaderboard(){
  const start = new Date(); start.setHours(0,0,0,0); start.setDate(start.getDate()-((start.getDay()+6)%7));
  const map = {}; S.orders.filter(o => o.status==='done' && o.runner && (o.doneAt||0)>=start.getTime()).forEach(o => { const r = map[o.runner.uid] ||= {name:o.runner.name,n:0, ratings:[], times:[]}; r.n++; if(o.review) r.ratings.push(o.review.stars); if(o.takenAt && o.doneAt >= o.takenAt) r.times.push(o.doneAt-o.takenAt); });
  const rows = Object.values(map).sort((a,b) => b.n-a.n).map((r,i) => `<tr><td>${i+1}. ${esc(r.name)}</td><td>${r.n}</td><td>${r.ratings.length ? (r.ratings.reduce((a,b)=>a+b,0)/r.ratings.length).toFixed(1)+' ★' : 'No ratings'}</td><td>${r.times.length ? Math.round(r.times.reduce((a,b)=>a+b,0)/r.times.length/60000)+' min' : '—'}</td></tr>`).join('');
  return pageHead('Community','Weekly leaderboard','This week’s completed deliveries, ranked by count. Times and ratings are shown for context.') + (rows ? `<div class="tbl"><table><thead><tr><th>Runner</th><th>Deliveries</th><th>Rating</th><th>Average time</th></tr></thead><tbody>${rows}</tbody></table></div>` : '<div class="empty"><h3>No deliveries this week yet</h3></div>');
}
function viewRecovery(){ return pageHead('Account recovery','Forgot your password?','Secure password recovery and phone verification require a backend and an SMS provider.') + '<div class="panel"><h3>Not available in this prototype</h3><p>Please contact the LaZy Nile team for help. Do not share your password or verification codes with anyone.</p><a class="btn" href="#help">Get help</a> <a class="btn" href="#login">Back to login</a></div>'; }
function viewPolicy(type){ return pageHead('Information',type === 'terms'?'Terms of use':'Privacy policy','Prototype draft · not a legal policy') + `<div class="panel"><p>${type === 'terms' ? 'Orders, payment, cancellations and refunds must be agreed with the LaZy Nile team. This demo does not process payments or guarantee delivery.' : 'This prototype stores account and order data in this browser in demo mode. Do not enter sensitive information. A production privacy policy must explain collection, retention, sharing and your rights.'}</p><p class="hint">The operator should publish reviewed terms and a privacy policy before launch.</p><a class="btn" href="#help">Help</a></div>`; }
function viewHelp(){
  const messages = lsGet('lazynile_support', []).filter(m => ME && m.uid === ME.username);
  return pageHead('Support','How can we help?','For an order issue, use Report a problem on the runner board.') + `<div class="panel"><h3>Message support</h3><p class="hint">Prototype: messages stay in this browser and are visible to the local admin only. This is not a live support channel.</p>${ME ? `<div class="support-list">${messages.map(m => `<p><b>${esc(m.fromAdmin?'Support':'You')}:</b> ${esc(m.text)}</p>`).join('') || '<p>No messages yet.</p>'}</div><form id="support-form"><label>Message<textarea name="text" required maxlength="1000"></textarea></label><button class="btn primary" type="submit">Send message</button></form>` : '<a class="btn primary" href="#login">Log in to message support</a>'}</div>`;
}
function bindHelp(){ const f=$('#support-form'); if(f) f.onsubmit=e=>{ e.preventDefault(); const text = new FormData(f).get('text').trim(); if(!text) return; const all=lsGet('lazynile_support',[]); all.push({uid:ME.username,text,at:Date.now()}); lsSet('lazynile_support',all); render(); }; }
function updateUnread(){
  if(!ME) return; let n=0;
  S.orders.filter(canChat).forEach(o => { const read=lsGet('lazynile_read_'+ME.username+'_'+o.id,0); n += (messageCache.get(o.id) || lsGet(chatKey(o.id),[])).filter(m=>m.uid!==ME.username && m.at>read).length; });
  const el=$('#unreadCount'); if(el){ el.hidden=!n; el.textContent=n; }
}
function updateExtras(){
  const c=$('#connection'); if(c){ c.hidden=navigator.onLine; c.textContent='You are offline. Messages may be queued on this device until the connection returns.'; }
  const a=$('#announcement'), msg=lsGet('lazynile_announcement',''); if(a){ a.hidden=!msg; a.textContent=msg; }
  updateUnread();
}
window.addEventListener('online',updateExtras); window.addEventListener('offline',updateExtras); window.addEventListener('storage',updateExtras);
/* Watch conversations while the page is open. Browser push in the background needs a backend. */
const messageWatches = new Map(), messageCache = new Map();
let watchUser = null;
function syncMessageWatches(){
  const user = ME?.username || null;
  if(user !== watchUser){ messageWatches.forEach(unsub => unsub()); messageWatches.clear(); messageCache.clear(); watchUser = user; }
  if(!user) return;
  const ids = new Set(S.orders.filter(canChat).map(o=>o.id));
  for(const [id,unsub] of messageWatches){ if(!ids.has(id)){ unsub(); messageWatches.delete(id); messageCache.delete(id); } }
  ids.forEach(id => {
    if(messageWatches.has(id)) return;
    let initial = true;
    const unsub = chatWatch(id, msgs => {
      const prev = messageCache.get(id) || [];
      messageCache.set(id, msgs);
      if(!initial && typeof CHAT !== 'undefined' && CHAT.oid !== id){
        const seen = new Set(prev.map(m=>m.id));
        const fresh = msgs.filter(m=>!seen.has(m.id) && m.uid!==user);
        if(fresh.length && 'Notification' in window && Notification.permission === 'granted') {
          try { new Notification('New LaZy Nile message', {body:'Open Chats to read your message.'}); } catch(e) {}
        }
      }
      initial = false; updateUnread();
    });
    messageWatches.set(id,unsub);
  });
}

let knownOrders = null, knownUser = null;
function notifyOrderChanges(){
  if(!ME || !S.ready){ knownOrders = null; knownUser = null; return; }
  const current = new Map(S.orders.map(o => [o.id, o.status]));
  if(knownUser === ME.username && knownOrders && 'Notification' in window && Notification.permission === 'granted'){
    for(const o of S.orders){
      const old = knownOrders.get(o.id);
      if((!old && o.status === 'open' && o.uid !== ME.username) || (old === 'open' && o.status === 'taken' && o.uid === ME.username)){
        try { new Notification('LaZy Nile', {body: old ? 'A runner accepted your order.' : 'A new errand is available.'}); } catch(e) {}
      }
    }
  }
  knownUser = ME.username; knownOrders = current;
}
