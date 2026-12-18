import { BedDouble, ChartPie, Wallet, ReceiptText } from "lucide-react";
import { fetchReport, fetchBookings } from "./api/bookingsApi";
import { displayDate, money, useRequest } from "./shared";

export default function DailyReport({ date }) {
  const { data, error } = useRequest(signal => Promise.all([
    fetchReport(date, signal), fetchBookings({ date }, signal), fetchBookings({ status: "CANCELLED" }, signal),
  ]), [date]);
  if (error) return <p className="panel error empty" role="alert">{error}</p>;
  if (!data) return <p className="empty">Đang tải báo cáo…</p>;

  const [report, stays, cancelled] = data;
  const metrics = [
    [BedDouble, "Phòng có khách", report.occupiedRooms + " / " + report.totalRooms],
    [ChartPie, "Công suất", report.occupancyPercent + "%"],
    [Wallet, "Doanh thu phòng", money(report.roomRevenue)],
    [ReceiptText, "Tiền phạt huỷ", money(report.cancellationFees)],
  ];
  const groups = [
    ["Lưu trú đêm " + displayDate(date), stays.bookings.filter(b => b.status !== "CANCELLED"), "nightlyRate"],
    ["Đơn huỷ ngày " + displayDate(date), cancelled.bookings.filter(b => b.cancelledDate === date), "cancelFee"],
  ];
  return (
    <>
      <div className="metrics">
        {metrics.map(([Icon, label, value]) => <section className="panel" key={label}>
          <h3><Icon/>{label}</h3><strong>{value}</strong>
        </section>)}
      </div>
      <div className="groups">{groups.map(([label, rows, field]) =>
        <section className="panel" key={field}>
          <h2>{label}</h2>
          {!rows.length && <p className="empty">Không có đơn.</p>}
          {rows.map(b => <div className="reportRow" key={b.id}>
            <span><b>{b.guestName}</b><small>#{b.id} · {b.room.name}</small></span>
            <strong>{money(b[field])}</strong>
          </div>)}
        </section>)}
      </div>
    </>
  );
}
