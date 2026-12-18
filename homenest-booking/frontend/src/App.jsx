import { useEffect, useState } from "react";
import {
  ArrowRight, CalendarDays, CalendarRange, ChartNoAxesCombined, CheckCircle2,
  ChevronDown, ChevronRight, CircleDashed, Moon, Plus, RotateCcw, Search, X,
} from "lucide-react";
import { fetchBookings, fetchHealth, fetchRooms } from "./api/bookingsApi";
import { daysBetween, displayDate, money, roomTypes, Status, statuses, useRequest } from "./shared";
import BookingDialog from "./BookingDialog";
import DailyReport from "./DailyReport";

const emptyFilters = { status: "", date: "", minNights: "", search: "" };
const normalize = text => text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d");

function DateControl({ label, value, onChange, className = "" }) {
  return (
    <label className={"control date " + className}>
      <CalendarDays/>
      <span>{value ? displayDate(value) : label}</span>
      <input aria-label={label} type="date" value={value} onChange={onChange}/>
      <ChevronDown size={15}/>
    </label>
  );
}

function Filters({ filters, setFilters }) {
  const bind = key => ({
    value: filters[key],
    onChange: event => setFilters({ ...filters, [key]: event.target.value }),
  });
  return (
    <div className="filters">
      <label className="control search">
        <Search/><input type="search" aria-label="Tìm đơn" placeholder="Tìm tên khách, phòng, mã đơn" {...bind("search")}/>
      </label>
      <label className="control">
        <CircleDashed/>
        <select aria-label="Trạng thái" {...bind("status")}>
          <option value="">Tất cả trạng thái</option>
          {Object.entries(statuses).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
        </select>
        <ChevronDown size={15}/>
      </label>
      <DateControl label="Đêm lưu trú" {...bind("date")}/>
      <label className="control">
        <Moon/><input aria-label="Số đêm tối thiểu" inputMode="numeric" placeholder="Số đêm tối thiểu" {...bind("minNights")}/>
      </label>
      <button className="reset" onClick={() => setFilters(emptyFilters)} aria-label="Xoá bộ lọc"
        disabled={!Object.values(filters).some(Boolean)}><RotateCcw/> <span>Đặt lại</span></button>
    </div>
  );
}

function BookingRow({ booking, onOpen }) {
  const { id, guestName, room, checkInDate, checkOutDate, roomCharge, changeFee, status } = booking;
  const names = guestName.trim().split(/\s+/);
  const initials = names.slice(-2).map(name => name[0]).join("").toUpperCase();
  return (
    <tr onClick={() => onOpen(id)}>
      <td className="id">#{id}</td>
      <td className="guest">
        <span className={"avatar color" + (id % 5)} aria-hidden="true">{initials}</span>
        <button aria-label={"Chi tiết đơn #" + id + " của " + guestName}>{guestName}</button>
      </td>
      <td className="room">{room.name}<small>{roomTypes[room.roomType]}</small></td>
      <td className="stay">
        <span>{displayDate(checkInDate)} <ArrowRight size={15}/> {displayDate(checkOutDate)}</span>
        <small>{daysBetween(checkInDate, checkOutDate)} đêm</small>
      </td>
      <td className="charge">{money(roomCharge)}
        {changeFee > 0 && <small>Phí đổi {money(changeFee)}</small>}
      </td>
      <td className="badge"><Status value={status}/></td>
      <td className="open"><ChevronRight size={18}/></td>
    </tr>
  );
}

function BookingList({ filters, setFilters, onOpen, revision }) {
  const { status, date, minNights, search } = filters;
  const invalid = minNights && !/^0*[1-9]\d*$/.test(minNights);
  const { data, loading, error } = useRequest(signal =>
    invalid ? Promise.resolve({ bookings: [] }) : fetchBookings(filters, signal), [status, date, minNights, revision]);
  const query = normalize(search.trim());
  const rows = data?.bookings.filter(b => normalize([b.guestName, b.room.name, "#" + b.id].join(" ")).includes(query));
  return (
    <section className="panel">
      <Filters filters={filters} setFilters={setFilters}/>
      {invalid || error ? <p className="empty error" role="alert">{invalid ? "Số đêm tối thiểu phải là số nguyên từ 1 trở lên." : error}</p>
        : loading ? <p className="empty">Đang tải đơn…</p>
        : !rows.length ? <p className="empty">Không tìm thấy đơn phù hợp.</p>
        : <>
          <table aria-label="Danh sách đơn đặt phòng">
            <thead><tr>
              {["Mã đơn", "Khách hàng", "Phòng", "Nhận phòng – Trả phòng", "Tiền phòng", "Trạng thái", ""].map(label =>
                <th key={label}>{label}</th>)}
            </tr></thead>
            <tbody>{rows.map(booking => <BookingRow key={booking.id} booking={booking} onOpen={onOpen}/>)}</tbody>
          </table>
          <footer>{rows.length} đơn đặt phòng</footer>
        </>}
    </section>
  );
}

export default function App() {
  const [report, setReport] = useState(false);
  const [dialog, setDialog] = useState(null);
  const [notice, setNotice] = useState("");
  const [filters, setFilters] = useState(emptyFilters);
  const [revision, setRevision] = useState(0);
  const { data, error } = useRequest(signal => Promise.all([fetchHealth(signal), fetchRooms(signal)]), []);
  const [{ today }, { rooms }] = data || [{}, {}];
  const [reportDate, setReportDate] = useState("");

  useEffect(() => {
    if (!notice) return;
    const timeout = setTimeout(() => setNotice(""), 5000);
    return () => clearTimeout(timeout);
  }, [notice]);

  function onSaved(message, created) {
    if (created) setFilters(emptyFilters);
    setDialog(null);
    setNotice(message);
    setRevision(current => current + 1);
  }

  return (
    <>
      <header>
        <div className="container topbar">
          <div className="brand"><img src="/nest.svg" alt=""/>HomeNest</div>
          <nav aria-label="Điều hướng">
            <button aria-pressed={!report} onClick={() => setReport(false)}><CalendarRange/>Đặt phòng</button>
            <button aria-pressed={report} onClick={() => setReport(true)}><ChartNoAxesCombined/>Báo cáo</button>
          </nav>
          <div className="today"><CalendarDays/>{displayDate(today)}</div>
          <div className="staff"><span className="avatar">LT</span><span>Lễ tân</span></div>
        </div>
      </header>
      <main className="container">
        <div className="hero">
          <h1>{report ? "Báo cáo theo ngày" : "Quản lý đặt phòng"}</h1>
          {report
            ? <DateControl className="reportDate" label="Ngày báo cáo" value={reportDate || today || ""}
                onChange={e => setReportDate(e.target.value)}/>
            : <button className="primary" disabled={!data} onClick={() => setDialog("create")}><Plus/>Tạo đơn mới</button>}
        </div>
        {error ? <p className="panel error empty" role="alert">{error} <button onClick={() => location.reload()}>Thử lại</button></p>
          : !data ? <p className="empty">Đang tải dữ liệu…</p>
          : report ? <DailyReport date={reportDate || today}/>
          : <BookingList filters={filters} setFilters={setFilters} onOpen={setDialog} revision={revision}/>}
      </main>
      {dialog !== null && <BookingDialog id={dialog} today={today} rooms={rooms} onSaved={onSaved} close={() => setDialog(null)}/>}
      {notice && <div className="toast" role="status"><CheckCircle2/>{notice}<button onClick={() => setNotice("")} aria-label="Đóng thông báo"><X/></button></div>}
    </>
  );
}
