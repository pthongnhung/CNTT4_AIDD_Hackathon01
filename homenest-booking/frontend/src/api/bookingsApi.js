async function request(path, options) {
  const response = await fetch("/api" + path, options);
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    throw new Error(data?.error || "Không thể kết nối với máy chủ. Vui lòng thử lại.");
  }
  return data;
}

export const fetchHealth = signal => request("/health", { signal });
export const fetchRooms = signal => request("/rooms", { signal });
export const fetchDetail = (id, signal) => request("/bookings/" + id, { signal });
export const fetchReport = (date, signal) => request("/reports/daily?date=" + date, { signal });

export function fetchBookings(filters, signal) {
  const params = new URLSearchParams();
  for (const key of ["status", "date", "minNights"]) {
    if (filters[key]) params.set(key, filters[key]);
  }
  return request("/bookings?" + params, { signal });
}

function post(path, payload) {
  return request("/bookings" + path, {
    method: "POST",
    headers: payload && { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export const createBooking = payload => post("", payload);
export const checkIn = id => post("/" + id + "/check-in");
export const changeDate = (id, newCheckInDate) => post("/" + id + "/change-date", { newCheckInDate });
export const changeRoom = (id, newRoomId) => post("/" + id + "/change-room", { newRoomId });
export const cancelBooking = id => post("/" + id + "/cancel");
