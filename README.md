# La Bàn Năng Lực — Đánh Giá 3 Vai Trò & Mini-Game Trắc Nghiệm

Website đánh giá điểm mạnh cá nhân giữa 3 nhiệm vụ chính trong dự án:
1. **Viết báo cáo** (*Kiến trúc sư Ngôn từ & Trình bày*)
2. **Code & Thuật toán** (*Chiến lược gia Thuật toán & Hệ thống*)
3. **Giả lập & Kiểm thử số liệu** (*Nhà Thẩm định Dữ liệu & Mô phỏng*)

## Tính năng chính
- **Bắt buộc nhập tên định danh** trước khi truy cập vào website.
- **Ngân hàng 24 câu hỏi điểm mạnh cá nhân** (không hỏi kiến thức chuyên môn), cân bằng trọng số tuyệt đối giữa 3 vai trò, hỗ trợ 3 chế độ: **10 câu (Nhanh)** · **15 câu (Tiêu chuẩn)** · **24 câu (Chuyên sâu)**.
- **Tự đánh giá 6 kỹ năng cốt lõi** với biểu đồ tam giác SVG cập nhật theo thời gian thực.
- **Phân quyền Admin**: khóa **Kết quả đánh giá chi tiết**, **Lịch sử làm bài**, **Bảng phân công nhóm tối ưu** và cấu hình **Firebase Cloud** chỉ dành cho Quản trị viên.
- **Lưu trữ & đồng bộ realtime qua Firebase Firestore**: mọi người làm bài trên các thiết bị khác nhau đều tự động gửi kết quả lên Firestore và hiện ngay lập tức trong lịch sử của Admin (kèm tìm kiếm, xem chi tiết từng lượt làm và xuất CSV).

## Hướng dẫn cấu hình Firebase Firestore (4 bước — miễn phí gói Spark)
Để khi deploy lên web, **Admin xem được lịch sử làm bài của tất cả mọi người từ mọi thiết bị**, bạn cần gắn cấu hình Firebase vào `config.js`:

1. Truy cập [Firebase Console](https://console.firebase.google.com/) → bấm **Create a project** (miễn phí, không cần thẻ tín dụng).
2. Ở menu trái, chọn **Build → Firestore Database → Create database** → chọn khu vực (ví dụ `asia-southeast1`) → tạo xong vào tab **Rules** dán đoạn sau rồi bấm **Publish**:
   ```js
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /assessments/{docId} {
         allow read, create, delete: if true;
       }
     }
   }
   ```
3. Vào **Project Settings (⚙️) → General → Your apps** → chọn biểu tượng Web (`</>`) → đặt tên app → copy đối tượng `firebaseConfig`.
4. Dán các thông số vào [config.js](./config.js) rồi commit & push để deploy lại web:
   ```js
   const FIREBASE_CONFIG = {
     apiKey: "AIza...",
     authDomain: "your-project.firebaseapp.com",
     projectId: "your-project",
     storageBucket: "your-project.firebasestorage.app",
     messagingSenderId: "123456789",
     appId: "1:123456789:web:abcdef"
   };
   ```

## Chạy cục bộ hoặc đưa lên GitHub Pages
- Mở trực tiếp `index.html` trên trình duyệt, hoặc bật **GitHub Pages** (`Settings -> Pages -> Branch: main / root`) để chia sẻ link cho cả nhóm sử dụng trực tuyến.
