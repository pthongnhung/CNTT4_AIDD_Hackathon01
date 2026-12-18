import { useEffect, useRef, useState } from "react";
import { ArrowRight, CalendarClock, DoorOpen, History, LogIn, X } from "lucide-react";
import { cancelBooking, changeDate, changeRoom, checkIn, createBooking, fetchDetail } from "./api/bookingsApi";
import { addDays, daysBetween, displayDate, money, roomTypes, Status, useRequest } from "./shared";

function Item({ label, children }) {
  return <div className="item"><span>{label}</span><strong>{children}</strong></div>;
}

function CreateForm({ rooms, today, close, submit, saving }) {
  const [roomId, setRoomId] = useState("");
  const [start, setStart] = useState(today);
  const [end, setEnd] = useState(addDays(today, 1));
  const room = rooms.find(r => r.id === Number(roomId));
  const nights = daysBetween(start, end);

  function create(event) {
    event.preventDefault();
    const guestName = event.currentTarget.elements.guestName.value.trim();
    submit(() => createBooking({ roomId: room.id, guestName, checkInDate: start, checkOutDate: end }),
      data => "Đã tạo đơn #" + data.booking.id + " · " + data.booking.guestName);
  }

  function changeStart(event) {
    const date = event.target.value;
    setStart(date);
    if (date && (!end || end <= date || daysBetween(date, end) > 14)) setEnd(addDays(date, 1));
  }

  return (
    <form onSubmit={create}>
      <label>Họ tên khách<input name="guestName" required maxLength="100" pattern=".*\S.*" placeholder="Nhập họ và tên"/></label>
      <label>Phòng
        <select value={roomId} required onChange={e => setRoomId(e.target.value)}>
          <option value="">Chọn phòng</option>
          {rooms.map(r => <option key={r.id} value={r.id}>{r.name} · {roomTypes[r.roomType]} · {money(r.nightlyRate)}/đêm</option>)}
        </select>
      </label>
      <div className="dates">
        <label>Nhận phòng<input type="date" required value={start} min={today} max="9999-12-30" onChange={changeStart}/></label>
        <label>Trả phòng<input type="date" required value={end} min={start && addDays(start, 1)}
          max={start && addDays(start, 14)} onChange={e => setEnd(e.target.value)}/></label>
      </div>
      {room && nights > 0 && nights <= 14 ?
        <Item label={"Tiền phòng · " + nights + " đêm"}>{money(nights * room.nightlyRate)}</Item> :
        <p className="hint">Thời gian lưu trú từ 1 đến 14 đêm.</p>}
      <div className="buttons">
        <button type="button" className="secondary" onClick={close}>Đóng</button>
        <button className="primary" disabled={saving || !rooms.length}>Tạo đơn</button>
      </div>
    </form>
  );
}

function ChangeHistory({ history, count }) {
  return (
    <section className="history">
      <h3><History/>Lịch sử đổi ngày <span>{count}/2</span></h3>
      {count === 0 && <p className="hint">Chưa đổi ngày nhận phòng.</p>}
      {count > history.length && <p className="hint">Dữ liệu cũ thiếu chi tiết của {count - history.length} lần đổi.</p>}
      {history.map(entry => <div key={entry.id}>
        <Item label={displayDate(entry.oldCheckInDate) + " → " + displayDate(entry.newCheckInDate)}>{money(entry.fee)}</Item>
        <small>Thực hiện ngày {displayDate(entry.createdAt)} · Báo trước {entry.noticeDays} ngày</small>
      </div>)}
    </section>
  );
}

function BookingDetails({ data, rooms, today, submit, saving, clearError }) {
  const [action, setAction] = useState("");
  const [date, setDate] = useState("");
  const [roomId, setRoomId] = useState("");
  const { booking: b, history } = data;
  const nights = daysBetween(b.checkInDate, b.checkOutDate);
  const notice = daysBetween(today, b.checkInDate);
  const booked = b.status === "BOOKED";
  const canEdit = booked && notice >= 0;
  const canArrive = booked && notice <= 0 && today < b.checkOutDate;
  const alternatives = rooms.filter(room => room.roomType === b.room.roomType && room.id !== b.room.id);
  const changePercent = notice >= 7 ? 0 : notice >= 3 ? 10 : 25;
  const penalty = Math.min(nights, notice >= 7 ? 0 : notice >= 3 ? 1 : 2) * b.nightlyRate;

  function selectAction(next) {
    setAction(next);
    clearError();
  }

  function confirm(event) {
    event.preventDefault();
    if (action === "arrive") submit(() => checkIn(b.id), () => "Đã nhận phòng · " + b.guestName);
    if (action === "date") submit(() => changeDate(b.id, date),
      result => "Đã đổi ngày đơn #" + b.id + " · Phí " + money(result.fee));
    if (action === "room") submit(() => changeRoom(b.id, Number(roomId)),
      result => "Đã chuyển đơn #" + b.id + " sang " + result.booking.room.name);
    if (action === "cancel") submit(() => cancelBooking(b.id),
      result => "Đã huỷ đơn #" + b.id + " · Hoàn " + money(result.booking.refundAmount));
  }

  return (
    <>
      <div className="summary">
        <div><h2>{b.guestName}</h2><small>{b.room.name} · {roomTypes[b.room.roomType]}</small></div>
        <Status value={b.status}/>
      </div>
      <div className="breakdown">
        <Item label={"Lưu trú · " + nights + " đêm"}>{displayDate(b.checkInDate)} <ArrowRight size={14}/> {displayDate(b.checkOutDate)}</Item>
        <Item label="Giá đã chốt mỗi đêm">{money(b.nightlyRate)}</Item>
        <Item label="Tiền phòng">{money(b.roomCharge)}</Item>
        <Item label="Tổng phí đổi ngày">{money(b.changeFee)}</Item>
        {b.status === "CANCELLED" && <>
          <Item label={"Phí huỷ ngày " + displayDate(b.cancelledDate)}>{money(b.cancelFee)}</Item>
          <Item label="Tiền hoàn">{money(b.refundAmount)}</Item>
        </>}
      </div>
      {!action && <>
        {(canArrive || canEdit) && <div className="actions">
          {canArrive && <button className="primary" onClick={() => selectAction("arrive")}><LogIn/>Nhận phòng</button>}
          {canEdit && <button className="secondary" disabled={b.changeCount >= 2}
            onClick={() => selectAction("date")}><CalendarClock/>Đổi ngày</button>}
          {canEdit && <button className="secondary" onClick={() => selectAction("room")}><DoorOpen/>Đổi phòng</button>}
          {canEdit && <button className="secondary danger" onClick={() => selectAction("cancel")}>Huỷ đơn</button>}
        </div>}
        {booked && !canEdit && <p className="hint">Đã qua ngày nhận phòng. Không thể đổi hoặc huỷ đơn.</p>}
        <ChangeHistory history={history} count={b.changeCount}/>
      </>}
      {action && <form onSubmit={confirm}>
        {action === "arrive" && <p>Xác nhận khách nhận phòng hôm nay, {displayDate(today)}?</p>}
        {action === "date" && <>
          <label>Ngày nhận phòng mới<input required type="date" min={today} value={date}
            max={addDays("9999-12-31", -nights)} onChange={e => setDate(e.target.value)}/></label>
          {date && <Item label="Ngày trả phòng mới">{displayDate(addDays(date, nights))}</Item>}
          <Item label={"Phí lần này · " + changePercent + "%"}>{money(Math.round(b.roomCharge * changePercent / 100))}</Item>
          <p className="hint">Báo trước {notice} ngày theo ngày nhận hiện tại. Đây là lần đổi thứ {b.changeCount + 1}/2.</p>
        </>}
        {action === "room" && <>
          <label>Phòng mới cùng hạng
            <select required value={roomId} onChange={e => setRoomId(e.target.value)}>
              <option value="">{alternatives.length ? "Chọn phòng" : "Không có phòng khác cùng hạng"}</option>
              {alternatives.map(room => <option value={room.id} key={room.id}>{room.name}</option>)}
            </select>
          </label>
          <p className="hint">Giữ nguyên giá đã chốt và số lượt đổi ngày. Hệ thống sẽ kiểm tra phòng trống khi bạn xác nhận.</p>
        </>}
        {action === "cancel" && <>
          <Item label="Phí huỷ">{money(penalty)}</Item>
          <Item label="Tiền hoàn">{money(b.roomCharge - penalty)}</Item>
          <p className="hint">Phí đổi ngày đã thu sẽ không được hoàn lại. Không thể khôi phục đơn sau khi huỷ.</p>
        </>}
        <div className="buttons">
          <button type="button" className="secondary" onClick={() => selectAction("")}>Quay lại</button>
          <button className={action === "cancel" ? "primary red" : "primary"}
            disabled={saving || (action === "room" && !alternatives.length)}>
            {{ date: "Xác nhận đổi ngày", room: "Xác nhận đổi phòng", arrive: "Xác nhận nhận phòng", cancel: "Xác nhận huỷ" }[action]}
          </button>
        </div>
      </form>}
    </>
  );
}

export default function BookingDialog({ id, close, today, rooms, onSaved }) {
  const ref = useRef();
  const creating = id === "create";
  const { data, error, loading } = useRequest(signal => creating ? Promise.resolve(null) : fetchDetail(id, signal), [id]);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  async function submit(save, describe) {
    setSaving(true);
    setMessage("");
    try {
      const response = await save();
      onSaved(describe(response), creating);
    } catch (err) {
      setMessage(err.message);
      setSaving(false);
    }
  }

  const props = { rooms, today, submit, saving };
  return (
    <dialog ref={ref} aria-labelledby="heading" onCancel={event => { event.preventDefault(); if (!saving) close(); }}>
      <div className="dialogTitle">
        <h2 id="heading">{creating ? "Tạo đơn đặt phòng" : "Chi tiết đơn #" + id}</h2>
        <button onClick={close} aria-label="Đóng" disabled={saving}><X size={21}/></button>
      </div>
      <fieldset disabled={saving}>
        {loading && <p>Đang tải…</p>}
        {creating && <CreateForm {...props} close={close}/>}
        {data && <BookingDetails {...props} data={data} clearError={() => setMessage("")}/>}
        {(message || error) && <p role="alert" className="error">{message || error}</p>}
      </fieldset>
    </dialog>
  );
}
