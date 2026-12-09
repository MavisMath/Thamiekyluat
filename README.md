# 🛡️ Thamie Kỷ Luật

> **by Thamie Mavis Ecosystem • Làm thật, Mở thưởng thật**

**Thamie Kỷ Luật** là ứng dụng web theo mô hình **Két Sắt Kỷ Luật & Người Kiểm Duyệt Vạn Năng (Reward Vault + Universal AI Moderator)** — mảnh ghép thực thi & cam kết hành động nằm trong **Hệ sinh thái Thamie Mavis**.

Thay vì một to-do list thông thường dễ bỏ qua, ứng dụng **tịch thu phần thưởng** (Facebook, Messenger, TikTok, YouTube, Game...), để **Gemini AI tự ra luật kiểm chứng kèm thử thách chống gian lận**, chấm điểm minh chứng thực tế (Camera trực tiếp, Live AI Coach, Trắc nghiệm hiểu bài, Apple HealthKit) rồi mới **nhả khóa Két Sắt** hoặc cộng phút vào **Ngân hàng Thời gian**.

---

## ✨ Tính năng nổi bật

- **🔒 Két Sắt Kỷ Luật (The Vault) & Ngân hàng Thời gian:**
  - Chọn/thêm danh sách app & web giải trí bị khóa.
  - 2 luật mở khóa linh hoạt: **Hoàn thành 100% mới mở (`ALL_OR_NOTHING`)** hoặc **Ngân hàng Thời gian (`TIME_BANK`)**.
  - Bộ đếm ngược thời gian giải trí thực tế (`mm:ss`), hết giờ tự động khóa lại.
  - **Mở khẩn cấp 3 phút (`Emergency Unlock`):** Bắt nhập lý do, ghi lịch sử vi phạm và tự trừ 10 phút thưởng (hoặc cộng nợ sang hôm sau).
- **🤖 Người Kiểm Duyệt AI (Gemini 2.5 Flash):**
  - Nhập mục tiêu tự do bằng tiếng Việt → `POST /api/v1/generate-rule` tự phân loại nhiệm vụ và sinh **Thử thách chống gian lận ngẫu nhiên** (mã 4 số viết tay, ký hiệu tay, ảnh màn hình).
  - 3 giọng điệu Giám thị AI xuyên suốt: *Mavis Nghiêm Khắc*, *Huấn Luyện Viên Hài Hước*, và *Thamie Nhẹ Nhàng Động Viên*.
  - `POST /api/v1/verify` (Gemini Vision): Chấm ảnh bài tập giấy thang 10, ảnh bữa ăn, ảnh app thể thao và kiểm tra chống gian lận.
  - `POST /api/v1/generate-quiz`: Sinh nhanh 3 câu hỏi trắc nghiệm hiểu bài (đạt ≥ 2/3).
- **🎥 Phòng Tập & Học Live cùng Giám Thị AI (Live AI Coach):**
  - Gương Camera Live (xoay cam trước/sau, soi gương, hộp phụ đề lớn đứng xa 2–3m vẫn đọc rõ).
  - Soi ngầm 2 khung hình chuyển động cách nhau 1.5s (`POST /api/v1/live-coach`), đọc to sửa tư thế tiếng Việt qua Web Speech API.
  - **Luật Kỷ Luật Thép:** Tự tạm dừng đồng hồ & nháy viền đỏ khi phát hiện rời khung hình / xao nhãng.
  - **Share Màn Hình Học Tập** trên máy tính (`getDisplayMedia`) và tùy chọn **Gemini Live Realtime (Beta)**.
- **📱 API Bridge Khóa App thực tế (iPhone Shortcuts & Windows):**
  - `GET /api/v1/status?token=...`, `POST /api/v1/health-sync`, `POST /api/v1/emergency-unlock`.
  - Trình hướng dẫn 1-click Copy cho Apple Shortcuts (iPhone) và tải sẵn file script **Windows PowerShell (`.ps1`)**.
- **👨‍👩‍👧 Chế độ Giám Sát (Phụ huynh – Con cái / Accountability Buddy) & Weekly Analytics:**
  - Bảo vệ khu vực Phụ huynh bằng **mã PIN 4 số** (mặc định `1234`).
  - Phiếu Report có ảnh thumbnail nén nhẹ (<100KB), 3 nút nhanh: **Duyệt & Mở khóa**, **Thưởng thêm +15p**, **Yêu cầu làm lại** (kèm lời nhắn gửi ngược về màn hình con).
  - Biểu đồ **Weekly Analytics** theo dõi chuỗi Streak 7 ngày và tổng thời gian tập trung.
- **☁️ Firebase Authentication & Cloud Firestore:**
  - Đăng nhập Google / Email & Mật khẩu (hoặc dùng thử ở **Chế độ Khách / Local**).
  - Đồng bộ dữ liệu đa thiết bị realtime qua Firestore (không cần Firebase Storage).

---

## 🦋 Hệ sinh thái Thamie Mavis

| Ứng dụng | Vai trò | Liên kết |
| :--- | :--- | :--- |
| 🛡️ **Thamie Kỷ Luật** | Két sắt Kỷ luật & Người Kiểm Duyệt AI | *Đang ở đây* |
| 🧭 **Mavis Life Coach** | Mục tiêu & Quản lý cuộc sống | https://mavisagentquanlycuocsong-252.streamlit.app |
| 📚 **Thamie Study** | Học ngoại ngữ & Nghiên cứu | https://mavisstudy.vercel.app |
| 📐 **MathBoard** | Bảng trắng Toán AI | https://mavischamhoc.onrender.com |
| ✏️ **Toán 9** | Ôn luyện & Chinh phục Toán 9 | https://toan9-1.onrender.com |
| 🌙 **Chúc Bạn Ngủ Ngon** | Thư giãn & Chăm sóc giấc ngủ | https://chucbanngungon-2.onrender.com |
| 🦋 **Thamie Mavis Portfolio** | Trang chủ Hệ sinh thái | https://mavisportfolio252.vercel.app |

---

## 🚀 Cài đặt & Chạy cục bộ

### 1. Cài đặt thư viện
```bash
npm install
```

### 2. Cấu hình biến môi trường
Copy file `.env.local.example` thành `.env.local` và điền các key của bạn:
```env
GEMINI_API_KEY=your_gemini_api_key_here

NEXT_PUBLIC_FIREBASE_API_KEY=...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=thamiemaviskyluat.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=thamiemaviskyluat
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=thamiemaviskyluat.firebasestorage.app
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
NEXT_PUBLIC_FIREBASE_APP_ID=...
```

### 3. Chạy ứng dụng
```bash
npm run dev
```
Mở trình duyệt tại `http://localhost:3000`.

---

## ☁️ Deploy lên Vercel
1. Import repository `MavisMath/Thamiekyluat` vào [Vercel](https://vercel.com).
2. Vào **Settings → Environment Variables** và thêm `GEMINI_API_KEY` cùng các biến `NEXT_PUBLIC_FIREBASE_*`.
3. Bấm **Deploy** — Next.js App Router & toàn bộ 9 API routes sẽ tự động hoạt động.

---

*Built with ❤️ for Thamie Mavis Ecosystem.*
