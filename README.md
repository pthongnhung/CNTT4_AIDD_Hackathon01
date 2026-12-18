# HomeNest · Quản lý đặt phòng

**Phạm Thị Hồng Nhung · CNTT4 · AIDD Hackathon 01 · Đề 10**

[Phiếu nộp bài](submission.md) · [Đặc tả và API](SPEC.md) · [Kế hoạch](PLAN.md) · [Quy ước](AGENTS.md)

Ứng dụng dành cho lễ tân dùng Java 17, Spring Boot 3.3.5, MySQL 8 và React 18 với Vite. Nhấn vào một đơn để nhận phòng, đổi lịch, chuyển phòng cùng hạng, huỷ đơn hoặc xem lịch sử. Mở **Báo cáo** để chọn ngày và đối chiếu từng khoản với các đơn trong ngày đó.

![Màn hình đặt phòng trên dữ liệu của đề](docs/booking-list.png)

## Chạy trên Windows

Cần JDK 17, MySQL 8 kèm lệnh `mysql`, Node.js 18 trở lên và Git. Lần đầu cần Internet để Gradle Wrapper và npm tải các thư viện.

### 1. Cấu hình

Trong PowerShell, từ thư mục chứa README này, chạy hai lệnh dưới đây cho bản sao mới. Giữ tệp `.env` hiện tại nếu đã có.

```powershell
Set-Location homenest-booking
Copy-Item .env.example .env
```

Đặt `DB_PASSWORD` trong `.env` theo tài khoản MySQL cục bộ. Giá trị mặc định của `DB_USERNAME` là `root`. Giữ nguyên `HOMENEST_TODAY=2026-12-18`. Git đã bỏ qua `.env`.

### 2. Nạp dữ liệu mẫu và chạy backend

**Cảnh báo.** Script dưới đây xoá và tạo lại toàn bộ `homenest_db`, kể cả lịch sử đổi ngày. Chỉ chạy trên MySQL thử nghiệm khi backend đã dừng. Nếu đã có dữ liệu cần giữ, hãy dùng một máy chủ MySQL thử nghiệm khác.

```powershell
Get-Content database/init.sql | mysql -u root -p
Set-Location backend
.\gradlew.bat bootRun
```

Sau khi nạp 8 phòng và 21 đơn, Hibernate tự tạo bảng `date_changes` khi backend khởi động. Tài khoản của ứng dụng cần quyền tạo bảng trong cơ sở dữ liệu này. Mở [trang kiểm tra backend](http://localhost:8080/api/health) để kiểm tra `ok=true` và `today=2026-12-18`.

### 3. Chạy giao diện

Mở cửa sổ PowerShell thứ hai tại thư mục chứa README.

```powershell
Set-Location homenest-booking/frontend
npm ci
npm run dev
```

Mở [HomeNest](http://localhost:5173). Vite chuyển các yêu cầu `/api` đến `http://localhost:8080`. Nếu đổi cổng khi thử nghiệm, đặt biến môi trường `SERVER_PORT` cho backend và `API_TARGET` cho Vite tương ứng.

<details>
<summary>Chạy trên macOS</summary>

Cùng yêu cầu phần mềm và cảnh báo xoá dữ liệu như trên. Từ thư mục gốc, chạy `cd homenest-booking`, sao chép bằng `cp .env.example .env` nếu chưa có tệp cấu hình rồi điền mật khẩu cục bộ. Trên MySQL thử nghiệm, chạy từng lệnh sau.

```bash
mysql -u root -p < database/init.sql
cd backend
./gradlew bootRun
```

Tại cửa sổ khác từ thư mục gốc, chạy `cd homenest-booking/frontend`, `npm ci`, rồi `npm run dev`.
</details>

## Kiểm chứng

- Chạy `npm run build` trong `homenest-booking/frontend` và `.\gradlew.bat build` trong `homenest-booking/backend`.
- Trên dữ liệu ban đầu, lọc đêm 18/12/2026 để thấy #1, #3, #14. Chọn **Đã đặt** và nhập tối thiểu 3 đêm sau khi xoá ngày để thấy #6, #12, #20.
- Xem [ảnh lịch sử sau khi tải lại](docs/change-history.png) và [kết quả các ca thành công, bị từ chối, ca tính phí](submission.md).

**Kịch bản API có ghi dữ liệu.** Chỉ dùng với máy chủ thử nghiệm vừa nạp lại dữ liệu gốc. Sau khi khởi động backend, chạy từ thư mục chứa README.

```shell
node tests/verify.mjs --confirm-test-data
```

Chương trình kiểm tra dữ liệu đầu vào trước thao tác ghi, in từng yêu cầu và kết quả rút gọn dạng JSON, rồi dừng ở sai lệch đầu tiên. Nếu đạt, chương trình báo đã kiểm chứng 94 phản hồi HTTP. Để chạy lại, dừng backend, nạp lại mẫu trên máy chủ thử nghiệm và khởi động lại backend.
