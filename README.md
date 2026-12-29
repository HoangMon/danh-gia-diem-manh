# La Bàn Năng Lực — Đánh Giá 3 Vai Trò & Mini-Game Trắc Nghiệm

Website đánh giá điểm mạnh cá nhân giữa 3 nhiệm vụ chính trong dự án:
1. **Viết báo cáo** (*Kiến trúc sư Ngôn từ & Trình bày*)
2. **Code & Thuật toán** (*Chiến lược gia Thuật toán & Hệ thống*)
3. **Giả lập & Kiểm thử số liệu** (*Nhà Thẩm định Dữ liệu & Mô phỏng*)

## Tính năng chính
- **Bắt buộc nhập tên định danh** trước khi truy cập vào website.
- **Ngân hàng 24 câu hỏi điểm mạnh cá nhân** (không hỏi kiến thức chuyên môn), cân bằng trọng số tuyệt đối giữa 3 vai trò, hỗ trợ 3 chế độ: **10 câu (Nhanh)** · **15 câu (Tiêu chuẩn)** · **24 câu (Chuyên sâu)**.
- **Tự đánh giá 6 kỹ năng cốt lõi** với biểu đồ tam giác SVG cập nhật theo thời gian thực.
- **Phân quyền Admin** (`admin` / `admin123`): khóa **Kết quả đánh giá chi tiết**, **Bảng phân công nhóm tối ưu** và cấu hình **Google Sheet** chỉ dành cho Quản trị viên.
- **Liên kết & đồng bộ Google Sheet** tự động qua [google-apps-script.gs](./google-apps-script.gs) (kèm xuất CSV và sao chép dòng TSV).

## Chạy cục bộ hoặc đưa lên GitHub Pages
- Mở trực tiếp `index.html` trên trình duyệt, hoặc bật **GitHub Pages** (`Settings -> Pages -> Branch: main / root`) để chia sẻ link cho cả nhóm sử dụng trực tuyến.
- Để gắn cố định link Google Sheet cho cả nhóm, điền `sheetUrl` và `webhookUrl` trong `config.js`.
