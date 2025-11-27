// ----------------------------
// CONFIG
// ----------------------------
const API_BASE =
  location.hostname === "localhost" || location.hostname === "127.0.0.1"
    ? "http://localhost:3000/api"
    : "/api";
const FALLBACK = true;

// ----------------------------
// API wrapper
// ----------------------------
async function apiFetch(path, opts = {}) {
  const url = API_BASE + path;
  try {
    const res = await fetch(url, opts);
    if (!res.ok) throw new Error("API error " + res.status);
    return await res.json();
  } catch (e) {
    if (FALLBACK) return localFallback(path, opts);
    throw e;
  }
}

// ----------------------------
// Local fallback storage
// ----------------------------
function localFallback(path, opts = {}) {
  const method = (opts.method || "GET").toUpperCase();
  const body = opts.body ? JSON.parse(opts.body) : null;

  if (path.startsWith("/vehicles")) {
    let vehicles = JSON.parse(localStorage.getItem("vs_vehicles") || "[]");
    if (method === "GET") return vehicles;
    if (method === "POST") { vehicles.unshift(body); localStorage.setItem("vs_vehicles", JSON.stringify(vehicles)); return body; }
    if (method === "PATCH") {
      const id = path.split("/")[2];
      vehicles = vehicles.map(v => v.id === id ? { ...v, ...body } : v);
      localStorage.setItem("vs_vehicles", JSON.stringify(vehicles));
      return vehicles.find(v => v.id === id);
    }
    if (method === "DELETE") {
      const id = path.split("/")[2];
      vehicles = vehicles.filter(v => v.id !== id);
      localStorage.setItem("vs_vehicles", JSON.stringify(vehicles));
      let bookings = JSON.parse(localStorage.getItem("vs_bookings") || "[]");
      bookings = bookings.filter(b => b.vehicleId !== id);
      localStorage.setItem("vs_bookings", JSON.stringify(bookings));
      return { deleted: id };
    }
  }

  if (path.startsWith("/bookings")) {
    let bookings = JSON.parse(localStorage.getItem("vs_bookings") || "[]");
    if (method === "GET") return bookings;
    if (method === "POST") { bookings.unshift(body); localStorage.setItem("vs_bookings", JSON.stringify(bookings)); return body; }
    if (method === "PATCH") {
      const id = path.split("/")[2];
      bookings = bookings.map(b => b.id === id ? { ...b, ...body } : b);
      localStorage.setItem("vs_bookings", JSON.stringify(bookings));
      return bookings.find(b => b.id === id);
    }
    if (method === "DELETE") {
      const id = path.split("/")[2];
      bookings = bookings.filter(b => b.id !== id);
      localStorage.setItem("vs_bookings", JSON.stringify(bookings));
      return { deleted: id };
    }
  }

  return [];
}

// ----------------------------
// Helpers & DOM
// ----------------------------
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
function uid(prefix='id'){ return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2,6); }
function escapeHtml(s=''){ return String(s).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])); }

function showToast(text, ms=2500){
  const t = $("#toast"); if(!t) return;
  t.textContent = text; t.hidden = false; clearTimeout(t._t);
  t._t = setTimeout(()=> t.hidden = true, ms);
}

// robust confirm
function showConfirm(message='Are you sure?'){
  return new Promise(resolve=>{
    const overlay = $("#confirm"); const txt = $("#confirmText"); const yes = $("#confirmYes"); const no = $("#confirmNo");
    if(!overlay || !txt || !yes || !no) return resolve(window.confirm(message));
    txt.textContent = message || 'Are you sure?'; overlay.hidden = false;
    function cleanup(r){ overlay.hidden = true; yes.removeEventListener('click', onYes); no.removeEventListener('click', onNo); document.removeEventListener('mousedown', outside); resolve(r); }
    function onYes(){ cleanup(true); } function onNo(){ cleanup(false); }
    function outside(e){ const box = overlay.querySelector('.confirm-box'); if(box && !box.contains(e.target)) cleanup(false); }
    yes.removeEventListener('click', onYes); no.removeEventListener('click', onNo);
    yes.addEventListener('click', onYes); no.addEventListener('click', onNo);
    setTimeout(()=> document.addEventListener('mousedown', outside), 0);
  });
}

// ----------------------------
// Navigation & init
// ----------------------------
const navBtns = $$('.nav-btn');
const views = ['vehicles','booking','history','dashboard'];
navBtns.forEach(b => b.addEventListener('click', ()=>{
  navBtns.forEach(x=>x.classList.remove('active')); b.classList.add('active');
  showView(b.dataset.view);
}));
function showView(name){
  views.forEach(v => { const el = document.getElementById('view-'+v); if(el) el.hidden = true; });
  const t = document.getElementById('view-'+name); if(t) t.hidden = false;
  if(name==='vehicles') loadVehicles();
  if(name==='booking') loadBookingForm();
  if(name==='history') renderHistory();
  if(name==='dashboard') renderDashboard();
}
$('#modeLabel') && ($('#modeLabel').textContent = API_BASE.includes('localhost') ? 'api/local' : 'auto/local');

// ----------------------------
// Vehicles
// ----------------------------
let vehiclesCache = [];
async function loadVehicles(){
  const listWrap = $('#vehicleList');
  if(listWrap) listWrap.setAttribute('aria-busy','true');
  vehiclesCache = await apiFetch('/vehicles') || [];
  renderVehicleList();
  if(listWrap) listWrap.setAttribute('aria-busy','false');
}

function renderVehicleList(){
  const container = $('#vehicleList'); if(!container) return;
  const search = ($('#searchVehicle') && $('#searchVehicle').value.trim().toLowerCase())||'';
  const sort = ($('#sortSelect') && $('#sortSelect').value) || 'newest';
  let list = vehiclesCache.slice();

  if(search){
    list = list.filter(v => (v.model||'').toLowerCase().includes(search) || (v.reg||'').toLowerCase().includes(search) || (v.owner||'').toLowerCase().includes(search));
  }
  if(sort==='model') list.sort((a,b)=> (a.model||'').localeCompare(b.model||''));
  else list.sort((a,b)=> (b.id||'').localeCompare(a.id||''));

  container.innerHTML = '';
  const emptyEl = $('#emptyVehicles');
  if(!list.length){ if(emptyEl) emptyEl.hidden = false; return; } else { if(emptyEl) emptyEl.hidden = true; }

  list.forEach(v=>{
    const card = document.createElement('div'); card.className='card-vehicle';
    card.innerHTML = `
      <div>
        <h4>${escapeHtml(v.model||'Unknown')}</h4>
        <div class="card-meta">${escapeHtml(v.owner||'—')} • ${escapeHtml(v.reg||'—')}</div>
      </div>
      <div style="color:var(--muted);font-size:13px">Last service: ${v.lastService||'—'} • Interval: ${v.interval||'—'} months</div>
      <div class="card-actions">
        <button class="btn" data-id="${v.id}" data-action="edit">Edit</button>
        <button class="btn subtle" data-id="${v.id}" data-action="book">Book</button>
        <button class="btn" style="background:transparent;border:1px solid rgba(239,68,68,0.12);color:var(--danger)" data-id="${v.id}" data-action="delete">Delete</button>
      </div>
    `;
    container.appendChild(card);
  });

  container.querySelectorAll("button[data-action='edit']").forEach(b=> b.addEventListener('click', openEdit));
  container.querySelectorAll("button[data-action='book']").forEach(b=> b.addEventListener('click', e=>{
    const id = e.target.dataset.id; showView('booking'); setTimeout(()=> { const sel = $('#bookingVehicle'); if(sel) sel.value = id; }, 60);
  }));
  container.querySelectorAll("button[data-action='delete']").forEach(b=> b.addEventListener('click', async e=>{
    const id = e.target.dataset.id;
    const ok = await showConfirm('Delete this vehicle and its bookings?');
    if(!ok) return;
    await apiFetch('/vehicles/'+id, { method:'DELETE' });
    showToast('Vehicle deleted');
    await loadVehicles(); renderHistory(); renderDashboard();
  }));
}

// modal handlers
const vehicleModal = $('#vehicleModal');
const modalClose = $('#modalClose');
$('#newVehicleBtn') && $('#newVehicleBtn').addEventListener('click', ()=> openModalAdd());
modalClose && modalClose.addEventListener('click', ()=> closeModal());
$('#cancelVehicle') && $('#cancelVehicle').addEventListener('click', ()=> closeModal());

function openModalAdd(){
  $('#vehicleModal').setAttribute('aria-hidden','false');
  $('#vehicleModal').style.display='flex';
  $('#vehicleForm').reset();
  $('#vehicleId').value = '';
  $('#vehicleModalTitle').textContent = 'Add Vehicle';
  setTimeout(()=> $('#owner').focus(), 80);
}
function closeModal(){
  $('#vehicleModal').setAttribute('aria-hidden','true');
  $('#vehicleModal').style.display='none';
}

// vehicle form submit (uses modal)
$('#vehicleForm') && $('#vehicleForm').addEventListener('submit', async (e)=>{
  e.preventDefault();
  const saveBtn = $('#saveVehicleBtn');
  saveBtn && (saveBtn.disabled = true);
  const id = ($('#vehicleId').value && $('#vehicleId').value) || uid('veh_');
  const payload = {
    id,
    owner: ($('#owner').value || '').trim(),
    model: ($('#model').value || '').trim(),
    reg: ($('#reg').value || '').trim(),
    lastService: $('#lastService').value || null,
    interval: parseInt($('#interval').value || '6', 10)
  };
  // basic validation
  if(!payload.owner || !payload.model || !payload.reg){ showToast('Please fill owner, model & registration'); saveBtn && (saveBtn.disabled=false); return; }
  if($('#vehicleId').value){
    await apiFetch('/vehicles/'+id, { method:'PATCH', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify(payload) });
    showToast('Vehicle updated');
  } else {
    await apiFetch('/vehicles', { method:'POST', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify(payload) });
    showToast('Vehicle added');
  }
  closeModal();
  saveBtn && (saveBtn.disabled = false);
  await loadVehicles(); renderHistory(); renderDashboard();
});

function openEdit(e){
  const id = e.target.dataset.id;
  const v = vehiclesCache.find(x=> x.id === id);
  if(!v) return showToast('Vehicle not found');
  $('#vehicleId').value = v.id; $('#owner').value = v.owner || ''; $('#model').value = v.model || ''; $('#reg').value = v.reg || ''; $('#lastService').value = v.lastService || ''; $('#interval').value = v.interval || 6;
  $('#vehicleModalTitle').textContent = 'Edit Vehicle';
  $('#vehicleModal').setAttribute('aria-hidden','false');
  $('#vehicleModal').style.display='flex';
  setTimeout(()=> $('#owner').focus(), 80);
}

// ----------------------------
// Booking
// ----------------------------
async function loadBookingForm(){
  const vehicles = await apiFetch('/vehicles') || [];
  vehiclesCache = vehicles;
  const sel = $('#bookingVehicle'); if(!sel) return; sel.innerHTML = '';
  vehicles.forEach(v => { const opt = document.createElement('option'); opt.value = v.id; opt.textContent = `${v.model} — ${v.reg}`; sel.appendChild(opt); });
  renderUpcoming();
}

$('#bookingForm') && $('#bookingForm').addEventListener('submit', async (e)=>{
  e.preventDefault();
  const bookBtn = $('#bookBtn'); bookBtn && (bookBtn.disabled = true);
  const payload = { id: uid('book_'), vehicleId: $('#bookingVehicle').value, date: $('#serviceDate').value, type: $('#serviceType').value, notes: ($('#notes').value||'').trim() };
  if(!payload.vehicleId || !payload.date){ showToast('Please select vehicle and date'); bookBtn && (bookBtn.disabled=false); return; }
  await apiFetch('/bookings', { method:'POST', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify(payload) });
  showToast('Booking created');
  $('#bookingForm').reset();
  bookBtn && (bookBtn.disabled=false);
  renderUpcoming(); renderHistory(); renderDashboard();
});

async function renderUpcoming(){
  const bookings = await apiFetch('/bookings') || [];
  const vehicles = await apiFetch('/vehicles') || [];
  const list = $('#upcomingList'); if(!list) return; list.innerHTML = '';
  bookings.forEach(b=>{
    const v = vehicles.find(x=> x.id === b.vehicleId) || {};
    const item = document.createElement('div'); item.className = 'list-item';
    item.innerHTML = `<div><strong>${escapeHtml(v.model || b.vehicleId)}</strong><div class="muted">${b.date} • ${b.type}</div></div><div class="muted">${escapeHtml(v.owner||'')}</div>`;
    list.appendChild(item);
  });
}

// ----------------------------
// History & Dashboard
// ----------------------------
async function renderHistory(){
  const bookings = await apiFetch('/bookings') || [];
  const vehicles = await apiFetch('/vehicles') || [];
  const tbody = document.querySelector('#historyTable tbody'); if(!tbody) return; tbody.innerHTML = '';
  bookings.forEach(b=>{
    const v = vehicles.find(x=> x.id === b.vehicleId) || {};
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${escapeHtml(v.model || b.vehicleId)}</td><td>${b.date}</td><td>${b.type}</td><td>${escapeHtml(b.notes||'')}</td>
      <td><button class="btn subtle" data-id="${b.id}" data-action="delb">Delete</button></td>`;
    tbody.appendChild(tr);
  });
  tbody.querySelectorAll("button[data-action='delb']").forEach(btn => btn.addEventListener('click', async (e)=>{
    const ok = await showConfirm('Delete this booking?'); if(!ok) return;
    await apiFetch('/bookings/'+e.target.dataset.id, { method:'DELETE' });
    showToast('Booking removed'); renderHistory(); renderUpcoming(); renderDashboard();
  }));
}

async function renderDashboard(){
  const bookings = await apiFetch('/bookings') || [];
  const vehicles = await apiFetch('/vehicles') || [];
  const stats = $('#summaryStats'); if(stats) stats.innerHTML = `<div class="summary stat"><strong>${vehicles.length}</strong><div class="muted">Vehicles</div></div>
    <div class="summary stat"><strong>${bookings.length}</strong><div class="muted">Bookings</div></div>`;
  const now = new Date(); const range = 1000*60*60*24*30;
  const upcomingEl = $('#upcomingShort'); if(upcomingEl) { upcomingEl.innerHTML = ''; bookings.filter(b=>{ const d=new Date(b.date); return d>=now && d-now<=range; }).forEach(b=> {
    const v = vehicles.find(x=> x.id===b.vehicleId) || {};
    const div = document.createElement('div'); div.className='list-item'; div.innerHTML=`<div><strong>${escapeHtml(v.model||b.vehicleId)}</strong><div class="muted">${b.date}</div></div><div class="muted">${escapeHtml(v.owner||'')}</div>`;
    upcomingEl.appendChild(div);
  }); }
}

// ----------------------------
// Search & sort bindings
// ----------------------------
$('#searchVehicle') && $('#searchVehicle').addEventListener('input', renderVehicleList);
$('#sortSelect') && $('#sortSelect').addEventListener('change', renderVehicleList);

// ----------------------------
// Init
// ----------------------------
showView('vehicles');
