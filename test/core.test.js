const test = require('node:test'), assert = require('node:assert');
const C = require('../app/core.js');
const now = Date.parse('2027-01-01T09:00:00Z'), today = '2027-01-01';
const req = (o = {}) => ({ type:'standard', checkIn:'2027-02-10', checkOut:'2027-02-13', owner:'เอ', phone:'081-234-5678',
  consent:true, addons:[], cats:[{name:'โมจิ', fvrcp:'2026-06-01', rabies:'2026-06-01'}], ...o });
const make = (r, list, t = now) => C.createBooking(r, list, today, t);

test('price, deposit and add-ons', () => {
  const q = C.quote('deluxe','2027-02-10','2027-02-13',2,['groom','meds','taxi']);
  assert.deepStrictEqual([q.nights,q.room,q.extra,q.total,q.deposit],[3,1650,1100,2750,825]);
});
test('long stay discount starts at 7 nights', () => {
  assert.strictEqual(C.quote('standard','2027-02-01','2027-02-07',1,[]).discount, 0);
  assert.strictEqual(C.quote('standard','2027-02-01','2027-02-08',1,[]).discount, 245);
});
test('never double books; check-out day is sellable', () => {
  const list = [];
  for (let i = 0; i < 6; i++) list.push(make(req(), list).booking);
  assert.strictEqual(new Set(list.map(b => b.room)).size, 6);
  assert.ok(make(req(), list).errors.join().includes('เต็ม'));
  assert.ok(make(req({checkIn:'2027-02-13', checkOut:'2027-02-14'}), list).booking);
});
test('unpaid hold expires after 24h and cannot be revived over a new booking', () => {
  const list = [];
  for (let i = 0; i < 6; i++) list.push(make(req(), list).booking);
  const later = now + 25*3600000;
  const fresh = make(req(), list, later).booking;
  assert.ok(fresh); list.push(fresh);
  const old = list.find(b => b !== fresh && b.room === fresh.room);
  assert.ok(C.transition(old, 'confirmed', today, list, later));
});
test('vaccine must cover the whole stay', () => {
  assert.ok(C.vaccineOk('2026-02-13','2027-02-10','2027-02-13'));
  assert.ok(!C.vaccineOk('2026-02-12','2027-02-10','2027-02-13'));
  assert.ok(!C.vaccineOk('2027-02-11','2027-02-10','2027-02-13'));
  assert.ok(!C.vaccineOk('','2027-02-10','2027-02-13'));
});
test('input validation', () => {
  for (const bad of [{checkOut:'2027-02-10'},{checkIn:'2026-12-01'},{phone:'123'},{consent:false},{cats:[]},
      {checkOut:'2027-02-31'},{checkOut:'2027-04-01'},{cats:[req().cats[0], req().cats[0]]}])
    assert.ok(make(req(bad), []).errors, JSON.stringify(bad));
});
test('status flow and refund', () => {
  const b = make(req(), []).booking;
  assert.ok(C.transition(b,'checked_in','2027-02-10',[b],now));
  assert.strictEqual(C.transition(b,'confirmed',today,[b],now), null);
  assert.ok(C.transition(b,'checked_in','2027-02-09',[b],now));
  assert.strictEqual(C.refund(b,'2027-02-03'), b.deposit);
  assert.strictEqual(C.refund(b,'2027-02-04'), 0);
  assert.strictEqual(C.transition(b,'checked_in','2027-02-10',[b],now), null);
});
