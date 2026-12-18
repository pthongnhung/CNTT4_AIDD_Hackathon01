// Chỉ chạy với MySQL thử nghiệm vừa nạp init.sql. Các ca ghi kế thừa dữ liệu của nhau.
import assert from "node:assert/strict";

const [confirmation, base = "http://localhost:8080"] = process.argv.slice(2);
if (confirmation !== "--confirm-test-data" || process.argv.length > 4) {
  console.error("Lệnh này thay đổi dữ liệu. Dùng node tests/verify.mjs --confirm-test-data [URL máy chủ thử nghiệm]");
  process.exit(2);
}

const date = day => `2026-12-${day}`;
const today = date(18);
const ids = rows => rows.map(row => row.id);
let count = 0;

async function request(method, path, expectedStatus, body) {
  const url = new URL("/api" + path, base);
  const response = await fetch(url, {
    method, redirect: "error", signal: AbortSignal.timeout(15000),
    headers: body && { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  const data = await response.json();
  let result = data;
  if (data.rooms) result = { ids: ids(data.rooms) };
  if (data.bookings) result = { ids: ids(data.bookings) };
  if (data.booking) {
    const { id, room, status, checkInDate, checkOutDate, nightlyRate, roomCharge, changeCount,
      changeFee, cancelFee, refundAmount, cancelledDate } = data.booking;
    result = { id, roomId: room.id, status, checkInDate, checkOutDate, nightlyRate, roomCharge, changeCount,
      changeFee, cancelFee, refundAmount, cancelledDate, fee: data.fee, history: data.history };
  }
  console.log(JSON.stringify({ n: ++count, method, path: "/api" + path, body, status: response.status, result }));
  assert.equal(response.status, expectedStatus, method + " " + path);
  if (expectedStatus >= 400) assert.match(data.error, /\S/);
  return data;
}

const get = (path, status = 200) => request("GET", path, status);
const post = (path, status, body) => request("POST", "/bookings" + path, status, body);
const change = (id, newCheckInDate, status) => post(`/${id}/change-date`, status, { newCheckInDate });
const move = (id, newRoomId, status) => post(`/${id}/change-room`, status, { newRoomId });

function checkFields(actual, expected) {
  for (const [field, value] of Object.entries(expected)) assert.deepEqual(actual[field], value, field);
}

async function report(day, occupiedRooms, occupancyPercent, roomRevenue, cancellationFees) {
  const data = await get("/reports/daily?date=" + date(day));
  checkFields(data, { date: date(day), totalRooms: 8, occupiedRooms, occupancyPercent, roomRevenue, cancellationFees });
}

async function filter(query, expected) {
  assert.deepEqual(ids((await get("/bookings?" + query)).bookings), expected);
}

// Kiểm tra dữ liệu ban đầu trước mọi POST.
checkFields(await get("/health"), { ok: true, today });
const { rooms } = await get("/rooms");
assert.deepEqual(ids(rooms), [1, 2, 3, 4, 5, 6, 7, 8]);
assert.deepEqual(rooms.map(r => r.nightlyRate), [400000, 450000, 500000, 550000, 800000, 850000, 900000, 1000000]);
const { bookings } = await get("/bookings");
assert.deepEqual(ids(bookings), Array.from({ length: 21 }, (_, i) => i + 1));
assert.deepEqual(bookings.map(b => b.room.id), [1, 2, 5, 6, 3, 4, 7, 7, 2, 8, 1, 3, 6, 8, 4, 5, 1, 2, 6, 5, 7]);
assert.equal(bookings[0].guestName, "Nguyen Minh Anh");
assert.deepEqual(ids(bookings.filter(b => b.changeCount)), [9]);
checkFields(bookings[8], { changeCount: 2, changeFee: 90000 });
await filter("status=BOOKED", [1, 2, 5, 6, 7, 8, 9, 12, 13, 14, 20]);
await filter("status=CHECKED_IN", [3, 4]);
await filter("status=CANCELLED", [11, 19, 21]);
await filter("date=" + today, [1, 3, 14]);
await filter("minNights=3&status=BOOKED", [6, 12, 20]);
await filter("date=2026-12-18&status=CHECKED_IN&minNights=3", [3]);
await filter("date=2026-12-22", [6, 11, 12]);
await filter("minNights=4", []);
for (const bad of ["", "0", "-1", "2.5", "abc"]) await get("/bookings?minNights=" + bad, 400);
await get("/bookings?date=2026-02-29", 400);
await get("/bookings?status=OTHER", 400);
await report(18, 3, 38, 2200000, 0);
await report(16, 3, 38, 2200000, 400000);
await report(22, 2, 25, 1050000, 0);
await report(31, 0, 0, 0, 0);
for (const suffix of ["", "?date=", "?date=2026-02-29", "?date=18-12-2026"]) {
  await get("/reports/daily" + suffix, 400);
}

// Đổi phòng cùng hạng giữ giá gốc, không tiêu lượt đổi ngày.
await move(999, 4, 404);
await move(1, 999, 404);
await move(1, undefined, 400);
for (const target of [1, 2, 5]) await move(1, target, 409);
await move(14, 6, 409);
const moved = (await move(1, 4, 200)).booking;
assert.equal(moved.room.id, 4);
checkFields(moved, { nightlyRate: 400000, roomCharge: 800000, changeCount: 0, changeFee: 0,
  checkInDate: today, checkOutDate: date(20) });
await report(18, 3, 38, 2200000, 0);

// #14 đã quá ngày nhận, vẫn được nhận muộn. #1 nhận đúng ngày.
await change(14, date(21), 409);
await post("/14/cancel", 409);
await post("/999/check-in", 404);
for (const id of [2, 3, 4, 10, 11]) await post(`/${id}/check-in`, 409);
for (const id of [1, 14]) {
  const { booking } = await post(`/${id}/check-in`, 200);
  checkFields(booking, { id, status: "CHECKED_IN" });
  await post(`/${id}/check-in`, 409);
}
await move(1, 1, 409);
await filter("status=CHECKED_IN&date=" + today, [1, 3, 14]);

// Lịch sử được so sánh toàn bộ sau mỗi lần đổi và khi đọc lại.
const history = new Map();
async function reschedule(id, from, to, end, fee) {
  const entries = history.get(id) ?? [];
  entries.push({ oldCheckInDate: date(from), newCheckInDate: date(to), noticeDays: from - 18, fee, createdAt: today });
  history.set(id, entries);
  const changed = await change(id, date(to), 200);
  assert.equal(changed.fee, fee);
  checkFields(changed.booking, { id, checkInDate: date(to), checkOutDate: date(end), changeCount: entries.length,
    changeFee: entries.reduce((total, entry) => total + entry.fee, 0) });
  assert.equal(changed.history.length, entries.length);
  entries.forEach((expected, index) => checkFields(changed.history[index], expected));
  return { booking: changed.booking, history: changed.history };
}

await change(999, date(26), 404);
for (const id of [3, 9, 10, 11]) await change(id, date(26), 409);
for (const bad of [undefined, "2026-2-20", "2027-02-29", date(17), date(22)]) await change(6, bad, 400);
await change(20, today, 409); // #3 đang ở.
await change(7, date(23), 409); // Trùng #8 một đêm.
await reschedule(5, 27, 25, 27, 0);
await reschedule(5, 25, 24, 26, 0); // Đúng 7 ngày, kỳ mới giao với kỳ cũ của chính đơn.
await reschedule(6, 22, 26, 29, 165000);
await reschedule(6, 26, 22, 25, 0);
await reschedule(7, 20, 22, 24, 450000); // Trả đúng ngày #8 nhận.
const seventh = await reschedule(7, 22, 28, 30, 180000); // #21 đã huỷ.
await change(7, date(26), 409);
checkFields(await get("/bookings/7"), seventh);
await reschedule(8, 24, 21, 23, 180000);

// Tạo đơn tiếp giáp #2, từ chối trùng và dữ liệu sai.
const sample = { roomId: 2, guestName: "Khách thử", checkInDate: today, checkOutDate: date(19) };
await post("", 400, { ...sample, guestName: " " });
await post("", 400, { ...sample, checkOutDate: "2027-01-02" });
await post("", 409, { ...sample, roomId: 4 });
const created = (await post("", 201, sample)).booking;
checkFields(created, { status: "BOOKED", nightlyRate: 450000, roomCharge: 450000 });
await post("", 409, sample);
await reschedule(created.id, 18, 21, 22, 112500);
await reschedule(created.id, 21, 18, 19, 45000);

// Huỷ theo ngày hiện tại của từng đơn, tính phí riêng, không hoàn phí đổi.
async function cancel(id, cancelFee, refundAmount, changeFee = 0) {
  const { booking } = await post(`/${id}/cancel`, 200);
  checkFields(booking, { id, status: "CANCELLED", cancelledDate: today, cancelFee, refundAmount, changeFee });
  return booking;
}
await post("/999/cancel", 404);
for (const id of [1, 10, 11]) await post(`/${id}/cancel`, 409);
await cancel(20, 0, 2400000);
const sixth = await cancel(6, 550000, 1100000, 165000);
await cancel(12, 1000000, 500000);
await cancel(13, 850000, 0);
await cancel(8, 900000, 900000, 180000);
await cancel(created.id, 450000, 0, 157500);
await post(`/${created.id}/cancel`, 409);
await post(`/${created.id}/check-in`, 409);
await change(created.id, date(25), 409);
await move(created.id, 1, 409);
assert.deepEqual((await get("/bookings/6")).booking, sixth);
await report(18, 3, 38, 2200000, 3750000);
await report(22, 0, 0, 0, 0);
console.error(`Đã kiểm chứng ${count} phản hồi HTTP.`);
