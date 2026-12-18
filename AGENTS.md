# Quy ước HomeNest

- Đọc SPEC.md và PLAN.md trước khi sửa. Chỉ thay đổi phần được giao. Đặt tên tệp, lớp, hàm, biến, bảng và cột mới bằng tiếng Anh. Giao diện và tài liệu dành cho lễ tân dùng tiếng Việt.
- Chạy Java 17 bằng Gradle Wrapper của backend, MySQL 8 và Node.js 18+. Giữ API hiện có, cổng mặc định, dữ liệu trong database/init.sql và giá trị HOMENEST_TODAY. Lấy ngày qua cấu hình và /api/health. Không lấy ngày máy hoặc gắn ID, giá, ngày mẫu vào mã ứng dụng.
- Controller nhận tham số và trả JSON, service kiểm tra nghiệp vụ, repository truy vấn JPA. Dùng LocalDate, khoảng [nhận, trả), số tiền VND nguyên và giá lưu trên đơn. Mỗi thao tác ghi nằm trong một giao dịch. Kiểm tra trùng ở phía máy chủ, dùng chung quy tắc cho tạo, đổi ngày và đổi phòng.
- Lỗi nghiệp vụ dùng ApiException và JSON có trường error. Không biến lỗi 400/404/409 thành 500. Khi từ chối, không thay đổi đơn hay thêm lịch sử.
- React gọi /api qua lớp API, dùng ID thật làm key, gắn nhãn cho input, chặn nhấn lặp khi chờ phản hồi, hiện lỗi và đọc lại dữ liệu sau khi lưu. Không dùng localStorage làm nguồn dữ liệu nghiệp vụ.
- Mỗi bước có ca đúng và sai theo PLAN.md. Ghi yêu cầu, mã HTTP và số liệu thực đo vào submission.md. Không bịa lịch sử đã thiếu trong dữ liệu gốc. Không áp dụng hay chỉnh sửa sample-agent.diff.
- Chạy npm run build, kiểm tra git diff --check, git status và danh sách tệp Git theo dõi. Không đưa .env, mật khẩu, .gradle, build, node_modules, dist hoặc tệp log vào Git. Không chạy init.sql trên cơ sở dữ liệu đang sử dụng vì script xoá toàn bộ homenest_db.
