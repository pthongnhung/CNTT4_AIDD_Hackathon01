# PHIẾU NỘP BÀI – HACKATHON 01

| Thông tin | Giá trị |
|---|---|
| Mã đề | 10 · HomeNest |
| Họ và tên | Phạm Thị Hồng Nhung |
| Lớp | CNTT4 |
| Repository | [pthongnhung/CNTT4_AIDD_Hackathon01](https://github.com/pthongnhung/CNTT4_AIDD_Hackathon01) |
| Môi trường thực chạy | Codex Cloud · Debian GNU/Linux 13 · Chromium 156.0.8078.79 |
| Công cụ | Java Corretto 17.0.21.1 · Gradle Wrapper 8.10.2 · MySQL Community 8.0.46 · Node.js 24.22.3 · npm 11.19.1 |

Các kết quả dưới đây được đo bằng Codex trên Linux. Chưa kiểm chứng trên Windows, macOS hoặc trong Antigravity IDE. Cổng backend dùng để kiểm thử là 8180, giao diện chạy trên 5173. Mã nguồn giữ mặc định 8080 và 5173 theo đề.

## 1. Tài liệu chuẩn bị trước khi giao việc cho agent (mục 4.5)

Commit `67fc173` lưu [quy ước](AGENTS.md), [đặc tả](SPEC.md) và [kế hoạch kèm ca kiểm](PLAN.md) trước các commit chức năng. [Mục 3 của đặc tả](SPEC.md#3-quyết-định-về-đổi-phòng-cùng-hạng) quy định chỉ chuyển phòng còn trống, cùng hạng cho đơn BOOKED chưa qua ngày nhận. Giá đã thanh toán, phí và lượt đổi ngày giữ nguyên. Ca kiểm tương ứng nằm ở mục 4 bên dưới.

### Cách tái hiện bằng chứng

Chỉ chạy trên MySQL thử nghiệm vừa nạp `database/init.sql` gốc, vì kịch bản có thay đổi dữ liệu. Xem [hướng dẫn chạy](README.md). Lệnh dưới đây được chạy từ thư mục gốc sau khi Spring Boot khởi động.

```shell
node tests/verify.mjs --confirm-test-data http://127.0.0.1:8180
```

Trên cổng mặc định 8080, bỏ đối số URL. [Kịch bản](tests/verify.mjs) gửi yêu cầu HTTP thật, kiểm tra mã và nội dung phản hồi rồi ghi từng kết quả kèm số thứ tự `n`. Lần chạy trên bản sao sạch của commit `6d40b7a` cho cùng 94 dòng kết quả như lần đầu. Dòng kết thúc là `Đã kiểm chứng 94 phản hồi HTTP.` Các bảng bên dưới nhóm theo nghiệp vụ. Cột `n` xác định thứ tự thực chạy, không nạp lại SQL giữa các dòng. Đơn vị tiền là đồng. Các đường dẫn rút gọn bắt đầu từ `/api`.

## 2. Bằng chứng chạy thật – lọc và nhận phòng (4.1)

| n | Đầu vào | HTTP | Kết quả quan sát |
|---|---|---|---|
| 1–3 | GET `/health`, `/rooms`, `/bookings` | 200 | `today=2026-12-18`, 8 phòng và 21 đơn theo thứ tự ID 1–21 |
| 7 | GET `/bookings?date=2026-12-18` | 200 | [1, 3, 14]. Có #1 nhận đúng ngày, không có #4 trả đúng ngày. |
| 8 | GET `/bookings?minNights=3&status=BOOKED` | 200 | [6, 12, 20], cả ba ở đúng 3 đêm |
| 9 | GET `/bookings?date=2026-12-18&status=CHECKED_IN&minNights=3` | 200 | [3] |
| 10–11 | GET `/bookings?date=2026-12-22`, sau đó `/bookings?minNights=4` | 200 | [6, 11, 12] và []. Bộ lọc ngày vẫn liệt kê đơn huỷ nếu không chọn trạng thái. |
| 12–16 | GET `/bookings?minNights=` với giá trị rỗng, 0, -1, 2.5 và abc | 400 | `{"error":"Số đêm tối thiểu phải là số nguyên dương."}` |
| 17–18 | `date=2026-02-29` hoặc `status=OTHER` | 400 | Ngày không có thật hoặc trạng thái không hợp lệ. |
| 38–39 | POST `/bookings/999/check-in`, rồi `/bookings/2/check-in` | 404, 409 | Không tìm thấy #999. Đơn #2 đến sớm một ngày. |
| 40–43 | POST `/bookings/{id}/check-in` với ID 3, 4, 10, 11 | 409 | Cả bốn đơn đều sai trạng thái. |
| 44–47 | Nhận #1 sau khi đổi phòng ở n=34, nhận muộn #14. Gọi lại mỗi đơn ngay sau khi nhận. | 200, 409, 200, 409 | Cả hai lần đầu chuyển sang CHECKED_IN. Hai lần lặp đều bị từ chối. |
| 49 | GET `/bookings?status=CHECKED_IN&date=2026-12-18` | 200 | [1, 3, 14] |

**Hồi quy tạo đơn.** Ở n=71–75, POST `/bookings` từ chối tên trống và kỳ 15 đêm (400), phòng 4 đã có khách (409). Gửi `{"roomId":2,"guestName":"Khách thử","checkInDate":"2026-12-18","checkOutDate":"2026-12-19"}` tạo #22 (201), tiền phòng 450.000. Kỳ này kết thúc đúng ngày #2 bắt đầu. Gửi lại cùng dữ liệu trả 409.

## 3. Bằng chứng chạy thật – đổi ngày và lịch sử (4.2)

POST `/bookings/{id}/change-date` với JSON `{"newCheckInDate":"2026-12-26"}` cho #6 ở n=64. Các dòng sau dùng cùng cấu trúc. Ngày viết tắt thuộc tháng 12/2026.

| n | Đơn | Nhận cũ → nhận mới | Trả mới | Báo trước | Phí lần này | Tổng phí sau đổi |
|---|---|---|---|---:|---:|---:|
| 62 | #5 | 27/12 → 25/12 | 27/12 | 9 | 0 | 0 |
| 63 | #5 | 25/12 → 24/12 | 26/12 | 7 | 0 | 0 |
| 64 | #6 | 22/12 → 26/12 | 29/12 | 4 | 165.000 | 165.000 |
| 65 | #6 | 26/12 → 22/12 | 25/12 | 8 | 0 | 165.000 |
| 66 | #7 | 20/12 → 22/12 | 24/12 | 2 | 450.000 | 450.000 |
| 67 | #7 | 22/12 → 28/12 | 30/12 | 4 | 180.000 | 630.000 |
| 70 | #8 | 24/12 → 21/12 | 23/12 | 6 | 180.000 | 180.000 |
| 76 | #22 | 18/12 → 21/12 | 22/12 | 0 | 112.500 | 112.500 |
| 77 | #22 | 21/12 → 18/12 | 19/12 | 3 | 45.000 | 157.500 |

Tất cả dòng trên trả 200. Ở n=66, #7 trả phòng đúng ngày #8 nhận. Ở n=67, #7 được chuyển vào kỳ của #21 đã huỷ. Hai lần đổi có tổng phí 630.000.

| n | Đầu vào bị từ chối | HTTP | Kết quả |
|---|---|---|---|
| 36 | #14 → 21/12 | 409 | Đã qua ngày nhận phòng của đơn. |
| 50 | #999 → 26/12 | 404 | Không tìm thấy đơn. |
| 51–54 | #3, #9, #10, #11 → 26/12 | 409 | #9 đã đổi hai lần. Ba đơn còn lại sai trạng thái. |
| 55–59 | #6 với `{}`, `2026-2-20`, `2027-02-29`, `2026-12-17`, `2026-12-22` | 400 | Thiếu ngày, sai định dạng, ngày không tồn tại, quá khứ, trùng ngày cũ. |
| 60–61 | #20 → 18/12 và #7 → 23/12 | 409 | Lần lượt trùng #3 đang ở và #8 đã đặt. |
| 68 | #7 → 26/12 | 409 | `{"error":"Đơn đã đổi ngày đủ hai lần."}` |

**Đọc lại sau khi khởi động lại backend.** GET `/bookings/7` trả `changeCount=2`, `changeFee=630000` và hai dòng dưới đây, trùng kết quả n=69. Truy vấn trực tiếp MySQL cũng có hai dòng này.

```sql
SELECT * FROM date_changes WHERE booking_id=7;
```

```text
id  created_at  fee     new_check_in_date  notice_days  old_check_in_date  booking_id
5   2026-12-18  450000  2026-12-22         2            2026-12-20         7
6   2026-12-18  180000  2026-12-28         4            2026-12-22         7
```

## 4. Bằng chứng chạy thật – huỷ, chuyển phòng và báo cáo (4.3)

### Huỷ đặt phòng

POST `/bookings/{id}/cancel` không cần thân yêu cầu. Cả sáu ca thành công trả 200 với `status=CANCELLED`, `cancelledDate=2026-12-18`. Số ngày báo trước tính theo ngày nhận hiện hành sau các bước đổi ở mục 3.

| n | Đơn | Báo trước | Số đêm ở | Phí huỷ | Tiền hoàn | Phí đổi vẫn giữ |
|---|---|---:|---:|---:|---:|---:|
| 82 | #20 | 9 | 3 | 0 | 2.400.000 | 0 |
| 83 | #6 | 4 | 3 | 550.000 | 1.100.000 | 165.000 |
| 84 | #12 | 2 | 3 | 1.000.000 | 500.000 | 0 |
| 85 | #13 | 1 | 1 | 850.000 | 0 | 0 |
| 86 | #8 | 3 | 2 | 900.000 | 900.000 | 180.000 |
| 87 | #22 | 0 | 1 | 450.000 | 0 | 157.500 |

#13 chỉ ở một đêm nên tiền phạt bằng 850.000, không vượt tiền phòng. #22 huỷ đúng ngày nhận. GET `/bookings/6` ở n=92 xác nhận phí đổi 165.000 vẫn còn sau huỷ.

- n=37 và 78–81 cho thấy huỷ #14 đã qua ngày nhận trả 409, #999 trả 404, #1 đang ở, #10 đã trả và #11 đã huỷ đều trả 409.
- n=88–91 lần lượt huỷ lại, nhận phòng, đổi ngày sang 25/12, chuyển phòng sang ID 1 cho #22. Cả bốn trả 409 với `{"error":"Chỉ áp dụng cho đơn ở trạng thái Đã đặt."}`.

### Đổi phòng cùng hạng

| n | POST `/bookings/{id}/change-room` | HTTP | Kết quả |
|---|---|---|---|
| 27–29 | #999 sang ID 4, #1 sang ID 999, #1 gửi `{}` | 404, 404, 400 | Thiếu đơn, không có phòng đích, thiếu mã phòng. |
| 30–33 | #1 sang ID 1, 2, 5 và #14 sang ID 6 | 409 | Phòng hiện tại, phòng bị trùng, khác hạng, đã qua ngày nhận. |
| 34–35 | #1 gửi `{"newRoomId":4}` rồi đọc báo cáo ngày 18/12 | 200 | Phòng mới ID 4, giá chốt 400.000, tiền phòng 800.000, 0 lượt đổi, phí 0. Doanh thu đêm không đổi. |
| 48 | #1 chuyển về ID 1 sau khi nhận phòng | 409 | Đơn đã ở trạng thái CHECKED_IN. |

### Báo cáo ngày

GET `/reports/daily?date=YYYY-MM-DD`. Trước thao tác ghi, đêm 18/12 có đơn #1, #3, #14. Giá đêm cộng lại bằng 400.000 + 800.000 + 1.000.000. Công suất 3/8 = 37,5% làm tròn thành 38%.

| n | Ngày | Phòng có khách | Công suất | Doanh thu phòng | Phạt huỷ trong ngày |
|---|---|---|---:|---:|---:|
| 19 | 2026-12-18 | 3/8 | 38% | 2.200.000 | 0 |
| 20 | 2026-12-16 | 3/8 | 38% | 2.200.000 | 400.000 |
| 21 | 2026-12-22 | 2/8 | 25% | 1.050.000 | 0 |
| 22 | 2026-12-31 | 0/8 | 0% | 0 | 0 |
| 93 | 2026-12-18 | 3/8 | 38% | 2.200.000 | 3.750.000 |
| 94 | 2026-12-22 | 0/8 | 0% | 0 | 0 |

n=20 tính cả khách đã trả phòng khi xem lại đêm 16/12. n=21 loại #11 đã huỷ khỏi báo cáo đêm 22/12. n=93 ghi nhận tổng phạt sau sáu lần huỷ. n=23–26 lần lượt bỏ tham số ngày, để trống, gửi `2026-02-29` và `18-12-2026`. Cả bốn đều trả 400 với trường `error`.

### Kiểm tra trình duyệt trên dữ liệu nạp lại riêng

Chạy Chromium qua Playwright trên trang http://127.0.0.1:5173. Đã kiểm tra chiều rộng 320–1.400 px. Giao diện ban đầu có [21 đơn theo ID](docs/booking-list.png). Lọc cả ba điều kiện ở n=9 được #3. Số đêm 2.5 hiện thông báo yêu cầu số nguyên.

1. Đổi #6 sang 26/12, tải lại và mở đơn. [Lịch sử hiển thị 1/2 lượt, phí 165.000](docs/change-history.png).
2. Chuyển #1 sang Room 104 rồi nhận phòng. Sau tải lại, đơn vẫn ở Room 104, trạng thái Đang ở, giá chốt 400.000.
3. Huỷ #12 trên màn hình 390 px. Phí 1.000.000, hoàn 500.000. Tạo #22 cho phòng 1, kỳ 22–24/12 trùng đơn đã huỷ. Tải lại thấy 22 đơn.
4. Báo cáo 18/12 lúc này có 3/8 phòng, công suất 38%, doanh thu 2.200.000, phạt huỷ 1.000.000 vì lượt kiểm tra giao diện chỉ huỷ #12. Nhật ký Console sau khi sửa cấu hình địa chỉ cục bộ không có lỗi.

## 5. Phản biện mã agent (4.4)

Đối chiếu [sample-agent.diff](sample-agent.diff) với dữ liệu ban đầu. Các hậu quả dưới đây là phân tích mã mẫu, tách biệt với kết quả của bản đã sửa.

| STT | Đoạn mã lỗi | Hậu quả khi chạy với dữ liệu mẫu | Cách sửa đúng |
|---|---|---|---|
| 1 | Dòng 320, `bookingRepository.findByRoomId(booking.getRoom().getId())` | Duyệt mọi trạng thái nên #21 đã huỷ vẫn chặn #7 chuyển sang 28–30/12 cùng phòng 7. Mã mẫu trả 409 dù phòng trống. | Dùng `findByRoomIdAndStatusIn` với BOOKED và CHECKED_IN, loại chính đơn đang đổi rồi so sánh hai khoảng nửa mở. |
| 2 | Dòng 327, `ChronoUnit.DAYS.between(oldCheckInDate, today)` | Đổi #5 từ 27/12 sang 25/12 cho số ngày báo trước −9 thay vì 9. Hàm tính phí trả 250.000 thay vì miễn phí. Lịch sử ghi −9 ngày, tổng phí thành 500.000 do lỗi cộng hai lần ở dòng dưới. | Tính `ChronoUnit.DAYS.between(today, oldCheckInDate)` trước khi sửa ngày. |
| 3 | Dòng 201 và 332 cùng gọi `booking.setChangeFee(booking.getChangeFee() + fee)` | Đổi #7 từ 20/12 sang 22/12. Phí lần này là 25% × 1.800.000 = 450.000. Cộng trong hàm tính phí rồi cộng lại khi lưu khiến tổng thành 900.000 dù lịch sử chỉ ghi 450.000. | Hàm tính chỉ trả phí. Cộng đúng một lần vào đơn trong giao dịch ghi lịch sử. |

## 6. Git, phạm vi sửa và build (4.5)

### Build từ bản sao sạch

Trong `backend/` chạy `./gradlew clean build`. Gradle báo `BUILD SUCCESSFUL in 12s`. Kiểm thử nghiệp vụ dùng kịch bản HTTP ở mục 1. Trong `frontend/` chạy `npm ci` rồi `npm run build`.

```text
> homenest-frontend@1.0.0 build
> vite build

vite v5.4.21 building for production...
transforming...
✓ 1585 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                                              0.45 kB │ gzip:  0.32 kB
dist/assets/inter-vietnamese-wght-normal-CBcvBZtf.woff2     10.25 kB
dist/assets/inter-greek-ext-wght-normal-DlzME5K_.woff2      11.23 kB
dist/assets/inter-cyrillic-wght-normal-DqGufNeO.woff2       18.75 kB
dist/assets/inter-greek-wght-normal-CkhJZR-_.woff2          19.00 kB
dist/assets/inter-cyrillic-ext-wght-normal-BOeWTOD4.woff2   25.96 kB
dist/assets/inter-latin-wght-normal-Dx4kXJAl.woff2          48.26 kB
dist/assets/inter-latin-ext-wght-normal-DO1Apj_S.woff2      85.07 kB
dist/assets/index-Ck0JVQB2.css                              13.53 kB │ gzip:  4.20 kB
dist/assets/index-0_uiVGVn.js                              167.65 kB │ gzip: 53.54 kB
✓ built in 2.85s
```

### Lịch sử và phạm vi thay đổi

Chụp ở commit 195fb3f khi đã lưu phần nghiệp vụ và kết quả kiểm thử. Commit tiếp theo chỉ thêm mục lịch sử Git này vào phiếu.

```text
$ git log --oneline
195fb3f Record measured API and browser results and review the three sample defects
23a6466 Document Windows and macOS setup with verified booking screens
6d40b7a Connect the React booking desk, action dialogs and daily reports to the API
e442ec4 Verify HomeNest against an isolated seed through 94 HTTP requests
c2b157d Implement cancellation, same-category room transfers and daily revenue reports
8616bd9 Reschedule stays atomically with fees and persistent MySQL history
d5eb90b Fix inclusive night filtering and validate check-in against the booked stay
67fc173 Define booking rules, API contracts and verification plan before implementation
a24cb46 Import unmodified HomeNest Exam 10 starter kit

$ git diff --stat a24cb46 HEAD
 AGENTS.md                                          |   9 +
 PLAN.md                                            |  12 +
 README.md                                          |  76 ++++++
 SPEC.md                                            |  46 ++++
 docs/booking-list.png                              | Bin 0 -> 177351 bytes
 docs/change-history.png                            | Bin 0 -> 175424 bytes
 homenest-booking/backend/gradlew                   |   0
 .../main/java/com/homenest/config/CorsConfig.java  |   2 +-
 .../com/homenest/controller/BookingController.java |  33 ++-
 .../com/homenest/controller/ReportController.java  |  23 ++
 .../main/java/com/homenest/dto/BookingDetail.java  |  11 +
 .../java/com/homenest/dto/ChangeDateRequest.java   |   3 +
 .../java/com/homenest/dto/ChangeRoomRequest.java   |   3 +
 .../main/java/com/homenest/dto/DailyReport.java    |  11 +
 .../homenest/exception/GlobalExceptionHandler.java |   7 +-
 .../src/main/java/com/homenest/model/Booking.java  |   9 +
 .../main/java/com/homenest/model/DateChange.java   |  49 ++++
 .../com/homenest/repository/BookingRepository.java |   8 +
 .../homenest/repository/DateChangeRepository.java  |   9 +
 .../com/homenest/repository/RoomRepository.java    |   6 +
 .../java/com/homenest/service/BookingService.java  | 255 ++++++++++++++----
 .../src/main/resources/application.properties      |   2 +
 homenest-booking/frontend/index.html               |   3 +-
 homenest-booking/frontend/package-lock.json        |  20 ++
 homenest-booking/frontend/package.json             |   2 +
 homenest-booking/frontend/public/hills.svg         |  69 +++++
 homenest-booking/frontend/public/nest.svg          |   5 +
 homenest-booking/frontend/src/App.jsx              | 262 ++++++++++---------
 homenest-booking/frontend/src/BookingDialog.jsx    | 201 ++++++++++++++
 homenest-booking/frontend/src/DailyReport.jsx      |  42 +++
 homenest-booking/frontend/src/api/bookingsApi.js   |  50 ++--
 homenest-booking/frontend/src/shared.jsx           |  30 +++
 homenest-booking/frontend/src/styles.css           | 290 +++++++++++++++++----
 homenest-booking/frontend/vite.config.js           |   2 +-
 submission.md                                      | 182 +++++++++----
 tests/verify.mjs                                   | 173 ++++++++++++
 36 files changed, 1613 insertions(+), 292 deletions(-)

$ git status
On branch main
nothing to commit, working tree clean
```

Thay đổi tập trung vào API đặt phòng và báo cáo, bảng lịch sử do JPA tạo, giao diện React, kịch bản kiểm thử, tài liệu và ảnh kiểm chứng. Tệp gradlew chỉ đổi quyền thực thi, init.sql và sample-agent.diff giữ nguyên so với commit đầu. Kiểm tra toàn bộ lịch sử không có .env, .gradle, build, dist hoặc node_modules.
