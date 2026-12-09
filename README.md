# 🛡️ Thamie Kỷ Luật

> **by Thamie Mavis Ecosystem • Làm thật, Mở thưởng thật**

**Thamie Kỷ Luật** là ứng dụng web theo mô hình **Két Sắt Kỷ Luật & Người Kiểm Duyệt Vạn Năng (Reward Vault + Universal AI Moderator)** — mảnh ghép thực thi & cam kết hành động nằm trong **Hệ sinh thái Thamie Mavis**.

Thay vì một to-do list thông thường dễ bỏ qua, ứng dụng **tịch thu phần thưởng** (Facebook, Messenger, TikTok, YouTube, Game...), để **Gemini AI tự ra luật kiểm chứng kèm thử thách chống gian lận**, chấm điểm minh chứng thực tế (Camera trực tiếp, Live AI Coach, Trắc nghiệm hiểu bài, Apple HealthKit) rồi mới **nhả khóa Két Sắt** hoặc cộng phút vào **Ngân hàng Thời gian**.

---

## ✨ Tính năng nổi bật

- **🌤️ Giao diện Glassmorphism tối giản (phong cách Thamie Study):**
  - Nền đồng cỏ & bầu trời tĩnh camera 5 khung giờ (`dawn`, `noon`, `sunset`, `twilight`, `night`) tự động theo giờ địa phương, không parallax gây chóng mặt.
  - Âm thanh Web Audio API kiểu Duolingo, Bé Bướm Trợ Lý SVG (ẩn/hiện được) và hạt sáng/đom đóm tối ưu mượt trên iPhone Safari.
- **🤖 AI Discipline Agent chủ động & Cơ chế Hybrid 3 lớp:**
  - Thanh **Giám thị Agent** 1 dòng ngay đầu Két Sắt tự đọc nhiệm vụ còn nợ và đề xuất đúng bước tiếp theo (mở thẳng Camera / Quiz / Phòng Live hoặc cảnh báo gần hết giờ giải trí).
  - Hỗ trợ Hybrid 3 lớp: ưu tiên BYOK key cá nhân → Server `GEMINI_API_KEY` kèm giới hạn lượt Free/Pro (Admin `thamgiaovien2k4@gmail.com` không giới hạn) → báo lỗi tiếng Việt rõ ràng khi thiếu key hoặc lỗi 429.
- **🔒 Két Sắt Kỷ Luật (The Vault) & Ngân hàng Thời gian:**
  - Chọn/thêm danh sách app & web giải trí bị khóa, 2 luật mở khóa (`ALL_OR_NOTHING` / `TIME_BANK`), đồng hồ đếm ngược tự khóa lại khi hết giờ & **Mở khẩn cấp 3 phút (`-10p`)**.
- **🎥 Phòng Tập & Học Live cùng Giám Thị AI (Live AI Coach):**
  - Gương Camera Live soi 2 khung hình chuyển động (`POST /api/v1/live-coach`), đọc to sửa tư thế tiếng Việt qua Web Speech API, tự tạm dừng đồng hồ khi phát hiện rời khung hình, kèm **Share Màn Hình Học Tập** trên máy tính.
- **📱 API Bridge Khóa App thực tế (iPhone Shortcuts & Windows):**
  - Đủ 9 API routes (`status`, `lock-status`, `health-sync`, `emergency-unlock`, `sync-state`, `generate-rule`, `generate-quiz`, `verify`, `live-coach`), 1-click Copy cho Apple Shortcuts và tải sẵn script PowerShell `.ps1` cho Windows.
- **👨‍👩‍👧 Chế độ Giám Sát Phụ Huynh (PIN 4 số) & Bảng Quản Trị `/admin`:**
  - Phiếu Report nén ảnh thumbnail (<100KB) lưu thẳng Firestore miễn phí, biểu đồ Weekly Analytics Streak 7 ngày.
  - Trang `/admin` bảo vệ riêng cho `thamgiaovien2k4@gmail.com` (quản lý user Free/Pro, giới hạn AI/ngày, System Broadcast Banner) kèm Auto-Bootstrap Firestore & `firestore.rules`.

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
