# Kế hoạch thực hiện và kiểm chứng

Mỗi bước dùng dữ liệu mẫu mới hoặc ghi rõ trạng thái kế thừa. Nạp init.sql khi backend đã dừng, chỉ vào MySQL thử nghiệm. Đọc lại trạng thái sau khi ghi. Các ID dưới đây chỉ là ca kiểm.

| Bước | Việc giao | Điều kiện hoàn thành |
|---|---|---|
| 1 | Lưu nguyên bản, viết quy ước và đặc tả, đọc riêng sample-agent.diff | Đối chiếu ba lỗi với kỳ ở và quy tắc phí. Kiểm tra Git bỏ qua .env. |
| 2 | Sửa lọc, nhận phòng và kiểm tra hồi quy tạo đơn | Đêm 18/12 có #1, không có #4. BOOKED từ 3 đêm có #6, #12, #20. 2.5 trả 400. Nhận #1 và #14 thành công, #2 trả 409, ID thiếu trả 404. Thử tạo tiếp giáp và trùng. |
| 3 | Đổi ngày và lưu nhật ký MySQL | Thử #5, #6, #7 đủ ba mức phí. Đổi #7 sang 23/12 bị chặn bởi #8, sang 22/12 được. Chặn #9, #14, ngày sai và quá khứ. Đọc lại lịch sử sau khởi động lại. |
| 4 | Huỷ, đổi phòng và báo cáo | Đo tiền phạt và hoàn của #20, #6, #12, #13 trên dữ liệu gốc. Kiểm tra chặn sau huỷ và đổi phòng theo SPEC mục 3. Báo cáo 18/12 ban đầu có 3/8 phòng, 38%. Thử ngày thiếu và sai. |
| 5 | Nối React với từng API | Thử lọc kết hợp, mở và gửi biểu mẫu, xem tiền và lịch sử sau tải lại, đổi ngày báo cáo. Kiểm tra lỗi Console, màn hình nhỏ và npm run build. |
| 6 | Kiểm thử lại và bàn giao | Ghi kết quả đo, phân tích ba lỗi, git log, diff --stat và status vào phiếu. So sánh init.sql và sample-agent.diff với commit đầu. Soát bí mật, thư mục sinh ra và lịch sử trước khi chia sẻ. |
