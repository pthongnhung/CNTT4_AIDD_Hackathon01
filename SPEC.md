# HomeNest · Đặc tả nghiệp vụ

Lễ tân xem phòng, tra đơn, tạo đơn, nhận khách, đổi lịch, đổi phòng, huỷ đơn và xem số liệu từng đêm. Ngày nghiệp vụ TODAY lấy từ HOMENEST_TODAY (bộ đề dùng 2026-12-18). Ngày API phải đủ YYYY-MM-DD và có thật. Số đêm là hiệu ngày trả trừ ngày nhận. Mỗi kỳ ở tính cả ngày nhận và loại ngày trả.

## 1. Giao tiếp và lọc

Các đường dẫn dưới đây bắt đầu bằng /api. Phản hồi thành công là HTTP 200 trừ khi ghi khác. Dữ liệu sai trả 400, không tìm thấy trả 404, xung đột nghiệp vụ trả 409. Thân lỗi có dạng `{"error":"…"}`. Không ghi dở dang khi lỗi.

| Phương thức và đường dẫn | Đầu vào và kết quả |
|---|---|
| GET /health, GET /rooms | Giữ cấu trúc {ok, today} và {rooms} theo ID tăng dần. |
| GET /bookings | Trả {bookings} theo ID tăng dần. Kết hợp bằng AND các tham số tuỳ chọn status, date và minNights. Ngày D thuộc kỳ khi nhận ≤ D < trả. Không tự loại trạng thái nào khi lọc danh sách. Giữ cả đơn đúng ngưỡng số đêm. minNights nếu có phải là số nguyên dương, từ chối chuỗi rỗng, chữ, 0, số âm và số thập phân. |
| POST /bookings | roomId, guestName, checkInDate, checkOutDate. Tên sau khi cắt khoảng trắng dài 1–100 ký tự, nhận từ hôm nay, ở 1–14 đêm. Trả 201 {booking}. Giữ giá phòng tại thời điểm đặt và tính roomCharge bằng số đêm nhân nightlyRate. |
| POST /bookings/{id}/check-in | Chỉ BOOKED khi nhận ≤ TODAY < trả, kể cả đến trễ. Chuyển thành CHECKED_IN, trả {booking}. Trước kỳ, đúng ngày trả hoặc sai trạng thái đều trả 409. |

Chỉ BOOKED và CHECKED_IN giữ phòng. Hai kỳ cùng phòng trùng khi đầu kỳ A < cuối kỳ B và đầu kỳ B < cuối kỳ A. Bỏ qua chính đơn đang sửa. Cho phép tiếp giáp, trùng kỳ đã huỷ hoặc đã trả phòng.

## 2. Đổi ngày và huỷ

Chỉ áp dụng cho BOOKED với ngày nhận hiện tại từ TODAY trở đi. Ngày nhận đã qua hoặc sai trạng thái trả 409. Tính số ngày báo trước bằng ngày nhận **trước thao tác** trừ TODAY.

| Báo trước | Phí một lần đổi | Số đêm phạt huỷ tối đa |
|---|---|---|
| Từ 7 ngày | 0 | 0 |
| 3–6 ngày | 10% tiền phòng | 1 |
| 0–2 ngày | 25% tiền phòng | 2 |

- POST /bookings/{id}/change-date nhận `{"newCheckInDate":"2026-12-26"}`. Ngày mới sai, trước TODAY hoặc bằng ngày cũ trả 400. Lần thứ ba hoặc trùng phòng trả 409. Giữ số đêm, giá và tiền phòng. Cộng đúng một lần phí đã làm tròn đến đồng (0,5 lên), tăng changeCount, cập nhật cả hai ngày. Trong cùng giao dịch, lưu một dòng lịch sử MySQL liên kết với đơn. Trả {booking, fee, history}.
- GET /bookings/{id} trả {booking, history} theo thứ tự thực hiện, mỗi dòng gồm oldCheckInDate, newCheckInDate, noticeDays, fee, createdAt (TODAY). Tạo bảng lịch sử bằng JPA khi khởi động sau init.sql gốc. Nếu dữ liệu nhập chỉ có tổng phí và số lần thì giữ số liệu đó, không dựng thêm bản ghi lịch sử.
- POST /bookings/{id}/cancel trả {booking}. Ghi CANCELLED, cancelledDate bằng TODAY, cancelFee bằng giá đêm trên đơn nhân số đêm phạt (giới hạn bằng số đêm ở), refundAmount bằng tiền phòng trừ phí huỷ. Giữ nguyên phí đổi ngày, không hoàn khoản này. Cho huỷ đúng ngày nhận. Sau huỷ, nhận phòng, đổi ngày hay huỷ lại đều trả 409.

## 3. Quyết định về đổi phòng cùng hạng

**Câu hỏi.** Khách có thể chuyển sang phòng cùng hạng có giá khác không, khi nào và điều này ảnh hưởng đến tiền và số lần đổi ngày thế nào?

**Quyết định.** POST /bookings/{id}/change-room nhận `{"newRoomId":4}`, trả {booking}. Chỉ cho đổi khi đơn còn BOOKED và chưa qua ngày nhận. Phòng đích phải khác phòng cũ, cùng roomType và trống cả kỳ. Thiếu ID đích trả 400, không tìm thấy đơn hoặc phòng trả 404. Sai điều kiện nghiệp vụ trả 409. Giữ nguyên nightlyRate đã chốt, roomCharge, ngày, các phí, changeCount và lịch sử. Không thu phụ phí, không hoàn chênh lệch, không dùng lượt đổi ngày.

**Lý do.** Khách đã trả trước theo giá cam kết. Chuyển trước khi ở giữ được lịch sử từng đêm theo phòng. Nếu chuyển giữa kỳ, cần chia kỳ ở theo phòng để không làm sai báo cáo quá khứ.

**Ca kiểm độc lập.** Với dữ liệu gốc, chuyển đơn #1 sang phòng ID 4. Kỳ 18–20/12 trống, cùng hạng STANDARD. Kỳ vọng giá vẫn 400.000 đồng, tổng 800.000 đồng và 0 lượt đổi. Thử chuyển sang ID 2 đang bận đêm 19/12 hoặc ID 5 khác hạng phải nhận 409 và đơn không đổi.

## 4. Báo cáo và giới hạn

GET /reports/daily?date=YYYY-MM-DD trả {date, occupiedRooms, totalRooms, occupancyPercent, roomRevenue, cancellationFees}. Ngày thiếu hoặc sai trả 400. Đếm phòng khác nhau có đơn không CANCELLED bao phủ đêm D, kể cả CHECKED_OUT khi xem lại. Công suất bằng 100 nhân số phòng có khách chia tổng phòng, làm tròn gần nhất, 0,5 lên. Quy ước 0% khi chưa có phòng. Doanh thu là tổng nightlyRate trên các đơn này. Tiền phạt là tổng cancelFee của đơn CANCELLED có cancelledDate bằng D, độc lập với kỳ ở. Không tính phí đổi vào hai khoản này.

Giao diện có danh sách, bộ lọc, tạo đơn, thao tác theo đơn, xem lịch sử sau khi tải lại và báo cáo chọn ngày. Ngoài phạm vi có đăng nhập, thu tiền thật, trả phòng, chuyển giữa kỳ, quản trị danh mục phòng và khôi phục lịch sử trước khi triển khai.
