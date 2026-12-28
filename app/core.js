// Business rules: single source of truth. Every number here is an ASSUMPTION to confirm with the hotel owner.
(function (root) {
  const RULES = {
    roomTypes: {
      standard: { name: 'Standard', price: 350, maxCats: 1, rooms: ['S1','S2','S3','S4','S5','S6'] },
      deluxe:   { name: 'Deluxe',   price: 550, maxCats: 2, rooms: ['D1','D2','D3','D4'] },
      suite:    { name: 'Family Suite', price: 950, maxCats: 4, rooms: ['F1','F2'] }
    },
    addons: {
      groom: { name: 'อาบน้ำตัดเล็บ', price: 300, unit: 'cat' },
      meds:  { name: 'ดูแลป้อนยาตามใบสั่งสัตวแพทย์', price: 100, unit: 'night' },
      taxi:  { name: 'รับส่งแมว', price: 200, unit: 'booking' }
    },
    depositRate: 0.30, longStayNights: 7, longStayDiscount: 0.10,
    vaccineValidDays: 365, holdHours: 24, freeCancelDays: 7, maxNights: 30
  };
  const DAY = 86400000;
  const toDay = s => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s || '')) return NaN;
    const t = Date.parse(s + 'T00:00:00Z');
    return Number.isNaN(t) || new Date(t).toISOString().slice(0,10) !== s ? NaN : t / DAY;
  };
  const addDays = (s, n) => new Date((toDay(s) + n) * DAY).toISOString().slice(0,10);
  const nights = (a, b) => toDay(b) - toDay(a);
  // Stay is [checkIn, checkOut): the check-out day can be sold again.
  const overlaps = (a, b) => toDay(a.checkIn) < toDay(b.checkOut) && toDay(b.checkIn) < toDay(a.checkOut);
  const isActive = (b, now) => b.status === 'confirmed' || b.status === 'checked_in' ||
    (b.status === 'pending' && now - b.createdAt < RULES.holdHours * 3600000);

  function freeRooms(bookings, type, checkIn, checkOut, now) {
    const stay = { checkIn, checkOut };
    return RULES.roomTypes[type].rooms.filter(r =>
      !bookings.some(b => b.room === r && isActive(b, now) && overlaps(b, stay)));
  }
  function quote(type, checkIn, checkOut, catCount, addons) {
    const n = nights(checkIn, checkOut), t = RULES.roomTypes[type];
    const room = t.price * n;
    const discount = n >= RULES.longStayNights ? Math.round(room * RULES.longStayDiscount) : 0;
    const extra = (addons || []).reduce((s, k) => {
      const a = RULES.addons[k];
      return s + a.price * (a.unit === 'cat' ? catCount : a.unit === 'night' ? n : 1);
    }, 0);
    const total = room - discount + extra;
    return { nights: n, room, discount, extra, total, deposit: Math.ceil(total * RULES.depositRate) };
  }
  // A shot must be dated on or before check-in and still valid on the check-out day.
  function vaccineOk(date, checkIn, checkOut) {
    const d = toDay(date);
    return !Number.isNaN(d) && d <= toDay(checkIn) && d + RULES.vaccineValidDays >= toDay(checkOut);
  }
  function validate(req, bookings, today, now) {
    const e = [], t = RULES.roomTypes[req.type];
    const n = nights(req.checkIn, req.checkOut);
    if (!t) e.push('กรุณาเลือกประเภทห้อง');
    if (!(n >= 1)) e.push('วันเช็คเอาท์ต้องอยู่หลังวันเช็คอิน');
    else if (n > RULES.maxNights) e.push('จองได้ไม่เกิน ' + RULES.maxNights + ' คืนต่อครั้ง');
    if (toDay(req.checkIn) < toDay(today)) e.push('วันเช็คอินต้องไม่ใช่วันในอดีต');
    if (!(req.owner || '').trim()) e.push('กรุณากรอกชื่อเจ้าของ');
    if (!/^0\d{8,9}$/.test((req.phone || '').replace(/[- ]/g,''))) e.push('เบอร์โทรไม่ถูกต้อง');
    if (!req.consent) e.push('กรุณายินยอมให้เก็บข้อมูลเพื่อการจอง');
    if (!req.cats || !req.cats.length) e.push('ต้องมีแมวอย่างน้อย 1 ตัว');
    else {
      if (t && req.cats.length > t.maxCats) e.push(t.name + ' รับได้ไม่เกิน ' + t.maxCats + ' ตัว');
      req.cats.forEach((c, i) => {
        const who = (c.name || '').trim() || 'แมวตัวที่ ' + (i + 1);
        if (!(c.name || '').trim()) e.push('กรุณากรอกชื่อ' + who);
        if (!vaccineOk(c.fvrcp, req.checkIn, req.checkOut)) e.push(who + ': วัคซีนรวมต้องไม่หมดอายุตลอดการเข้าพัก');
        if (!vaccineOk(c.rabies, req.checkIn, req.checkOut)) e.push(who + ': วัคซีนพิษสุนัขบ้าต้องไม่หมดอายุตลอดการเข้าพัก');
      });
    }
    if (t && n >= 1 && !freeRooms(bookings, req.type, req.checkIn, req.checkOut, now).length)
      e.push(t.name + ' เต็มในช่วงวันที่เลือก');
    return e;
  }
  function createBooking(req, bookings, today, now) {
    const errors = validate(req, bookings, today, now);
    if (errors.length) return { errors };
    const room = freeRooms(bookings, req.type, req.checkIn, req.checkOut, now)[0];
    const q = quote(req.type, req.checkIn, req.checkOut, req.cats.length, req.addons);
    let code; do { code = 'MW' + Math.random().toString(36).slice(2,6).toUpperCase(); }
    while (bookings.some(b => b.code === code));
    return { booking: { ...req, ...q, code, room, status: 'pending', createdAt: now, reports: [] } };
  }
  const NEXT = { pending: ['confirmed','cancelled'], confirmed: ['checked_in','cancelled'], checked_in: ['checked_out'] };
  function transition(booking, to, today, bookings, now) {
    if (!(NEXT[booking.status] || []).includes(to)) return 'เปลี่ยนสถานะนี้ไม่ได้';
    if (to === 'checked_in' && (toDay(today) < toDay(booking.checkIn) || toDay(today) >= toDay(booking.checkOut)))
      return 'เช็คอินได้เฉพาะในช่วงวันเข้าพัก';
    // A hold that expired may have been sold to someone else since.
    if (to === 'confirmed' && bookings.some(b => b !== booking && b.room === booking.room && isActive(b, now) && overlaps(b, booking)))
      return 'ห้องนี้ถูกจองไปแล้วหลังหมดเวลาถือห้อง กรุณายกเลิกและจองใหม่';
    booking.status = to;
    return null;
  }
  const refund = (booking, cancelDate) =>
    nights(cancelDate, booking.checkIn) >= RULES.freeCancelDays ? booking.deposit : 0;
  // Template instead of an LLM call: zero tokens for the daily owner update.
  function dailyMessage(b, r) {
    return `รายงานประจำวัน ${r.date} ห้อง ${b.room}\nน้อง ${b.cats.map(c => c.name).join(', ')}\n` +
      `กินอาหาร: ${r.food}\nขับถ่าย: ${r.litter}\nอารมณ์: ${r.mood}` + (r.note ? `\nหมายเหตุ: ${r.note}` : '');
  }
  const api = { RULES, toDay, addDays, nights, overlaps, isActive, freeRooms, quote, vaccineOk, validate, createBooking, transition, refund, dailyMessage };
  if (typeof module !== 'undefined') module.exports = api; else root.Core = api;
})(this);
