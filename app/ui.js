const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const today = (() => { const d = new Date(); return new Date(d - d.getTimezoneOffset()*60000).toISOString().slice(0,10); })();
const KEY = 'meowstay-v1';
const baht = n => n.toLocaleString('th-TH') + ' ฿';
const STATUS = { pending:'รอมัดจำ', confirmed:'ยืนยันแล้ว', checked_in:'กำลังเข้าพัก', checked_out:'เช็คเอาท์แล้ว', cancelled:'ยกเลิก' };
const newCat = () => ({ name:'', fvrcp:'', rabies:'' });
const newDraft = () => ({ type:'standard', checkIn:C.addDays(today,3), checkOut:C.addDays(today,5), owner:'', phone:'', consent:false, addons:[], cats:[newCat()] });
const C = window.Core;

function seed() {
  const list = [], shot = C.addDays(today,-90);
  [['standard',-2,3,'คุณแนน','ส้มจี๊ด','checked_in'],['deluxe',0,4,'คุณบอล','ถุงเงิน','confirmed'],
   ['standard',-3,0,'คุณมายด์','ข้าวปั้น','checked_in'],['suite',2,9,'คุณต้น','มะลิ','confirmed'],['standard',1,3,'คุณฝน','โมจิ','pending']]
  .forEach(([type,a,b,owner,cat,status]) => {
    const checkIn = C.addDays(today,a), checkOut = C.addDays(today,b);
    const r = C.createBooking({ type, checkIn, checkOut, owner, phone:'0800000000', consent:true, addons:[], cats:[{name:cat,fvrcp:shot,rabies:shot}] }, list, C.addDays(today,a), Date.now());
    r.booking.status = status; list.push(r.booking);
  });
  return list;
}
let bookings, view = 'customer', draft = newDraft(), errors = [], done = null, msg = '', report = null, search = '';
try { bookings = JSON.parse(localStorage.getItem(KEY)); draft = JSON.parse(localStorage.getItem(KEY+'-draft')) || draft; } catch {}
if (!Array.isArray(bookings)) bookings = seed();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(bookings)); localStorage.setItem(KEY+'-draft', JSON.stringify(draft)); } catch {} };
const field = (label, key, value, type='text') => `<label>${label}<input type="${type}" data-k="${key}" value="${esc(value)}"></label>`;

function summary() {
  const n = C.nights(draft.checkIn, draft.checkOut);
  if (!(n >= 1 && n <= C.RULES.maxNights)) return '<p class="err">เลือกวันเช็คอินและเช็คเอาท์ให้ถูกต้อง</p>';
  const q = C.quote(draft.type, draft.checkIn, draft.checkOut, draft.cats.length, draft.addons);
  return `<p>${q.nights} คืน · ค่าห้อง ${baht(q.room)}${q.discount ? ' · ส่วนลดพักยาว −'+baht(q.discount) : ''} · บริการเสริม ${baht(q.extra)}</p>
  <h2>รวม ${baht(q.total)}</h2><p>มัดจำเพื่อยืนยัน ${baht(q.deposit)} ภายใน 24 ชั่วโมง · ยกเลิกก่อนเข้าพัก 7 วันขึ้นไปคืนมัดจำ</p>`;
}
function customer() {
  if (done) return `<div class="card ok"><h2>รับคำขอจองแล้ว รหัส ${esc(done.code)}</h2><p>ห้อง ${done.room} · ${done.checkIn} ถึง ${done.checkOut} · รวม ${baht(done.total)}</p>
    <p>สถานะ: รอมัดจำ ${baht(done.deposit)} ภายใน 24 ชั่วโมง</p><button class="p" data-a="again">จองอีกครั้ง</button></div>`;
  const rooms = Object.entries(C.RULES.roomTypes).map(([k,t]) => {
    const free = C.nights(draft.checkIn, draft.checkOut) >= 1 ? C.freeRooms(bookings,k,draft.checkIn,draft.checkOut,Date.now()).length : 0;
    return `<button data-a="room" data-v="${k}" aria-pressed="${draft.type===k}"><b>${t.name}</b><br>${baht(t.price)}/คืน · สูงสุด ${t.maxCats} ตัว<br>${free ? 'ว่าง '+free+' ห้อง' : 'เต็ม'}</button>`;
  }).join('');
  return `<div class="card"><h2>1. วันเข้าพัก</h2><div class="row">${field('เช็คอิน (10:00–19:00)','checkIn',draft.checkIn,'date')}${field('เช็คเอาท์ (ก่อน 12:00)','checkOut',draft.checkOut,'date')}</div></div>
  <div class="card"><h2>2. ห้อง</h2><div class="row rooms">${rooms}</div></div>
  <div class="card"><h2>3. น้องแมว</h2>${draft.cats.map((c,i) => `<div class="row">${field('ชื่อแมว',`cats.${i}.name`,c.name)}${field('วันฉีดวัคซีนรวมล่าสุด',`cats.${i}.fvrcp`,c.fvrcp,'date')}${field('วันฉีดพิษสุนัขบ้าล่าสุด',`cats.${i}.rabies`,c.rabies,'date')}</div>`).join('<hr>')}
    <p><button data-a="addcat">+ เพิ่มแมว</button> ${draft.cats.length>1 ? '<button data-a="delcat">ลบตัวล่าสุด</button>' : ''}</p>
    <p class="demo">นำสมุดวัคซีนมาแสดงตอนเช็คอิน</p></div>
  <div class="card"><h2>4. บริการเสริมและข้อมูลเจ้าของ</h2>${Object.entries(C.RULES.addons).map(([k,a]) => `<label class="check"><input type="checkbox" data-addon="${k}" ${draft.addons.includes(k)?'checked':''}>${a.name} ${baht(a.price)}/${{cat:'ตัว',night:'คืน',booking:'การจอง'}[a.unit]}</label>`).join('')}
    <div class="row">${field('ชื่อเจ้าของ','owner',draft.owner)}${field('เบอร์โทร','phone',draft.phone,'tel')}</div>
    <label class="check"><input type="checkbox" data-k="consent" ${draft.consent?'checked':''}>ยินยอมให้เก็บชื่อ เบอร์โทร และข้อมูลแมวเพื่อการจองและดูแล</label></div>
  <div class="card ok">${summary()}${errors.length ? `<ul class="err" role="alert">${errors.map(e=>`<li>${esc(e)}</li>`).join('')}</ul>` : ''}<button class="p" data-a="book">ส่งคำขอจอง</button></div>`;
}
function bkCard(b) {
  const expired = b.status==='pending' && !C.isActive(b,Date.now());
  const btn = (to,label) => `<button data-a="move" data-code="${b.code}" data-v="${to}">${label}</button>`;
  const acts = b.status==='pending' ? btn('confirmed','รับมัดจำแล้ว')+btn('cancelled','ยกเลิก')
    : b.status==='confirmed' ? btn('checked_in','เช็คอิน')+btn('cancelled','ยกเลิก')
    : b.status==='checked_in' ? `<button data-a="report" data-code="${b.code}">รายงานประจำวัน</button>`+btn('checked_out','เช็คเอาท์') : '';
  const form = report?.code===b.code ? `<div class="row">${field('กินอาหาร','r.food',report.food)}${field('ขับถ่าย','r.litter',report.litter)}${field('อารมณ์','r.mood',report.mood)}${field('หมายเหตุ','r.note',report.note)}</div><p><button class="p" data-a="saverep" data-code="${b.code}">สร้างข้อความ</button></p>` : '';
  const last = b.reports.at(-1);
  return `<div class="bk"><b>${esc(b.cats.map(c=>c.name).join(', '))}</b> · ${esc(b.owner)} · ห้อง ${b.room} <span class="tag">${expired?'หมดเวลาถือห้อง':STATUS[b.status]}</span>
    <div class="demo">${b.code} · ${b.checkIn} → ${b.checkOut} · ${baht(b.total)} · มัดจำ ${baht(b.deposit)}</div>${acts}${form}
    ${last && b.status==='checked_in' ? `<pre id="m-${b.code}">${esc(C.dailyMessage(b,last))}</pre><button data-a="copy" data-code="${b.code}">คัดลอกส่ง LINE</button>` : ''}</div>`;
}
function staff() {
  const count = f => bookings.filter(f).length;
  const days = Array.from({length:14},(_,i) => C.addDays(today,i));
  const rooms = Object.values(C.RULES.roomTypes).flatMap(t => t.rooms);
  const cal = rooms.map(r => `<tr><th>${r}</th>${days.map(d => {
    const b = bookings.find(b => b.room===r && C.isActive(b,Date.now()) && b.checkIn<=d && d<b.checkOut);
    return b ? `<td class="${b.status==='pending'?'h':'b'}" title="${esc(b.owner)} ${esc(b.code)}"></td>` : '<td></td>'; }).join('')}</tr>`).join('');
  const q = search.trim().toLowerCase();
  const matches = q ? bookings.filter(b => b.code.toLowerCase().includes(q)).sort((a,b) => a.checkIn.localeCompare(b.checkIn)) : null;
  const list = [...bookings].sort((a,b) => a.checkIn.localeCompare(b.checkIn)).map(bkCard).join('');
  return `<div class="stats">
    <div class="card"><b>${count(b=>b.checkIn===today && b.status==='confirmed')}</b>รอเช็คอินวันนี้</div>
    <div class="card"><b>${count(b=>b.checkOut===today && b.status==='checked_in')}</b>ต้องเช็คเอาท์วันนี้</div>
    <div class="card"><b>${count(b=>b.status==='checked_in')}</b>การจองที่เข้าพักอยู่</div></div>
    ${msg ? `<p class="err" role="status">${esc(msg)}</p>` : ''}
    <div class="card"><h2>ค้นหาการจอง</h2><label>รหัสการจอง<input data-search value="${esc(search)}" placeholder="พิมพ์รหัสการจอง เช่น MWAB12"></label></div>
    ${q ? (matches.length ? `<div class="card"><h2>ผลการค้นหา</h2>${matches.map(bkCard).join('')}</div>` : `<div class="card"><p class="err">ไม่พบการจองรหัส "${esc(search)}"</p></div>`)
      : `<div class="card"><h2>ปฏิทินห้อง 14 วัน</h2><p class="demo">สีทึบ = จองแล้ว · ลายเฉียง = รอมัดจำ</p><div class="cal"><table><tr><th>ห้อง</th>${days.map(d=>`<th>${+d.slice(8)}/${+d.slice(5,7)}</th>`).join('')}</tr>${cal}</table></div></div>
    <div class="card"><h2>รายการจอง</h2>${list}</div>`}`;
}
function render() {
  $('#tabC').setAttribute('aria-pressed', view==='customer'); $('#tabS').setAttribute('aria-pressed', view==='staff');
  $('#app').innerHTML = view==='customer' ? customer() : staff();
}
$('#tabC').onclick = () => { view='customer'; render(); };
$('#tabS').onclick = () => { view='staff'; msg=''; render(); };
$('#reset').onclick = () => { bookings = seed(); draft = newDraft(); errors=[]; done=null; report=null; msg=''; search=''; save(); render(); };
$('#app').addEventListener('change', e => {
  const t = e.target, v = t.type==='checkbox' ? t.checked : t.value;
  if (t.dataset.addon) draft.addons = v ? [...draft.addons, t.dataset.addon] : draft.addons.filter(a => a!==t.dataset.addon);
  else if (t.dataset.k?.startsWith('r.')) { report[t.dataset.k.slice(2)] = v; return; }
  else if (t.dataset.k) { const p = t.dataset.k.split('.'), last = p.pop(); p.reduce((o,k)=>o[k], draft)[last] = v; }
  errors=[]; save();
  // Re-render after the next focus/click has landed, so typing is not interrupted.
  if (['date','checkbox'].includes(t.type)) setTimeout(() => { const k = document.activeElement?.dataset?.k; render(); if (k) $(`[data-k="${k}"]`)?.focus(); });
});
$('#app').addEventListener('input', e => {
  if (!('search' in e.target.dataset)) return;
  search = e.target.value;
  render();
  const el = $('[data-search]');
  if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
});
$('#app').addEventListener('click', e => {
  const el = e.target.closest('[data-a]'); if (!el) return;
  const { a, v, code } = el.dataset, b = bookings.find(x => x.code===code);
  if (a==='room') draft.type = v;
  if (a==='addcat' && draft.cats.length < 4) draft.cats.push(newCat());
  if (a==='delcat') draft.cats.pop();
  if (a==='again') { done=null; draft=newDraft(); }
  if (a==='book') { const r = C.createBooking(structuredClone(draft), bookings, today, Date.now());
    errors = r.errors || []; if (r.booking) { bookings.push(r.booking); done = r.booking; draft = newDraft(); scrollTo(0,0); } }
  if (a==='move') { const paid = b.status==='confirmed';
    msg = C.transition(b, v, today, bookings, Date.now()) || (v==='cancelled' ? `ยกเลิก ${code} แล้ว ` + (paid ? `คืนมัดจำตามเงื่อนไข ${baht(C.refund(b,today))}` : 'ยังไม่ได้รับมัดจำ จึงไม่มียอดคืน') : ''); }
  if (a==='report') report = { code, date:today, food:'กินหมด', litter:'ปกติ', mood:'ร่าเริง', note:'' };
  if (a==='saverep') { const { code:_, ...r } = report; b.reports = [...b.reports.filter(x=>x.date!==today), r]; report=null; }
  if (a==='copy') { navigator.clipboard?.writeText($('#m-'+code).textContent).then(() => el.textContent='คัดลอกแล้ว').catch(() => el.textContent='กดค้างที่ข้อความเพื่อคัดลอก'); return; }
  save(); render();
});
render();
