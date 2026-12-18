import { useEffect, useState } from "react";

export const statuses = {
  BOOKED: "Đã đặt", CHECKED_IN: "Đang ở", CHECKED_OUT: "Đã trả phòng", CANCELLED: "Đã huỷ",
};
export const roomTypes = { STANDARD: "Tiêu chuẩn", DELUXE: "Cao cấp" };
export const money = amount => amount.toLocaleString("vi-VN") + " ₫";
export const displayDate = date => date?.split("-").reverse().join("/") || "—";
export const daysBetween = (from, to) => (Date.parse(to) - Date.parse(from)) / 86400000;
export const addDays = (date, nights) => new Date(Date.parse(date) + nights * 86400000).toISOString().split("T")[0];

export function Status({ value }) {
  return <span className={"status " + value}>{statuses[value]}</span>;
}

// Cancel stale searches when a newer filter, booking or report date is selected.
export function useRequest(load, dependencies) {
  const [state, setState] = useState({ loading: true });
  useEffect(() => {
    const controller = new AbortController();
    setState({ loading: true });
    load(controller.signal).then(data => {
      if (!controller.signal.aborted) setState({ data });
    }).catch(error => {
      if (!controller.signal.aborted) setState({ error: error.message });
    });
    return () => controller.abort();
  }, dependencies);
  return state;
}
