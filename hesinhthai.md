# KIẾN TRÚC HỆ SINH THÁI: THAMIE KỶ LUẬT (CENTRAL EXECUTION HUB)

## 1. Tầm nhìn & Triết lý sản phẩm
**Thamie Kỷ Luật** (`https://thamiekyluat.vercel.app`) đóng vai trò là **Trung tâm Thực thi & Kỷ luật duy nhất (Central Execution Hub)** cho toàn bộ hệ sinh thái ứng dụng của tác giả (bắt đầu từ **Thamie Study** `https://mavisstudy.vercel.app`, và mở rộng sang các app học tập, thói quen, công việc khác trong tương lai).

* **Mô hình Hub-and-Spoke:** Các ứng dụng vệ tinh (Spoke) chỉ tập trung vào nghiệp vụ cốt lõi của nó (học tập, đọc sách, quản lý giấc ngủ...). Khi người dùng kích hoạt bất kỳ tính năng "Đảm bảo thực thi / Chặn ứng dụng" nào (dù là một tác vụ nhỏ nhất trong app vệ tinh), app vệ tinh sẽ chuyển giao quyền cưỡng chế sang **Thamie Kỷ Luật** (Hub).
* **Cài đặt 1 lần, áp dụng toàn hệ sinh thái:** Người dùng chỉ cần thiết lập công cụ chặn trên thiết bị (iPhone Shortcuts, Android MacroDroid, Windows Chrome Extension/Script) **đúng 1 lần duy nhất** kết nối tới API của `Thamie Kỷ Luật`. Mọi cam kết mới từ bất kỳ app vệ tinh nào đều tự động được đồng bộ về đây để khóa/mở khóa đồng loạt trên cả điện thoại, máy tính bảng và laptop.

---

## 2. Luồng hoạt động cốt lõi (End-to-End Flow)

### Bước 1: Kích hoạt từ App vệ tinh (Deep Link / Auto-Add)
Khi người dùng đang ở một tính năng nhỏ trong **Thamie Study** (ví dụ: *Bài học ngày hôm nay*, *Học bù bài cũ*, *Hoàn thành 1 bài nghe*) và bấm nút **"Bật khóa kỷ luật / Chặn ứng dụng"**:
1. App vệ tinh mở đường dẫn chuyển hướng sang **Thamie Kỷ Luật** kèm ngữ cảnh qua URL Query Parameters:
   ```text
   https://thamiekyluat.vercel.app/connect?source=thamie-study&taskId=daily-lesson-2026-12-10&title=Hoàn+thành+bài+học+hôm+nay&returnUrl=https://mavisstudy.vercel.app/lo-trinh
   ```
2. Trang `/connect` trên **Thamie Kỷ Luật** tự động:
   * Đọc các tham số (`source`, `taskId`, `title`, `returnUrl`).
   * **Tự động thêm** nhiệm vụ này vào danh sách cam kết đang kích hoạt (Active Locks) của người dùng trong cơ sở dữ liệu.
   * Kích hoạt trạng thái khóa (`LOCKED`) ngay lập tức.
   * Hiển thị xác nhận trực quan + nút **"Quay lại [Tên App] để thực hiện"** (trỏ về `returnUrl`).

### Bước 2: Cưỡng chế đa thiết bị (Device Enforcement)
* Các thiết bị (iPhone, Android, Windows) định kỳ hoặc khi mở app giải trí (Facebook, Messenger, TikTok, YouTube...) sẽ gọi 1 API duy nhất của **Thamie Kỷ Luật**:
  * `GET /api/v1/device-status?uid=<USER_ID>` (hoặc theo `token` thiết bị).
* **Quy tắc xét khóa (Rule Engine):**
  * Kiểm tra tất cả các nhiệm vụ đến hạn (`dueDate <= hôm nay`, theo múi giờ Việt Nam `Asia/Ho_Chi_Minh`, `UTC+7`) từ **mọi app vệ tinh** đã liên kết.
  * Nếu còn **ít nhất 1 nhiệm vụ** chưa hoàn thành $\rightarrow$ Trả về `LOCKED`.
  * Nếu **tất cả** nhiệm vụ đến hạn đều đã hoàn thành $\rightarrow$ Trả về `UNLOCKED`.
* Khi nhận `LOCKED`, thiết bị tự động chặn app giải trí và chuyển hướng người dùng về trang nhiệm vụ (ưu tiên `returnUrl` của nhiệm vụ đang chờ).

### Bước 3: Tự động mở khóa (Webhook / Push Completion)
1. Người dùng hoàn thành bài học trên **Thamie Study** (trên bất kỳ thiết bị nào: laptop, điện thoại hay máy tính bảng).
2. Backend của **Thamie Study** gọi ngầm Webhook sang **Thamie Kỷ Luật**:
   * `POST https://thamiekyluat.vercel.app/api/v1/ecosystem/complete`
3. **Thamie Kỷ Luật** xác thực yêu cầu, đánh dấu `taskId` tương ứng là `completed`.
4. Nếu không còn nhiệm vụ nào khác đang khóa, trạng thái tổng lập tức đổi thành `UNLOCKED` $\rightarrow$ Cả iPhone, máy tính bảng và laptop Windows tự động mở khóa cùng lúc.

---

## 3. Đặc tả kỹ thuật & Hợp đồng API (API Contracts)

### 3.1. Định danh người dùng xuyên suốt (Cross-App Identity)
* Vì các app trong hệ sinh thái có thể dùng các Firebase Project khác nhau (dẫn đến khác `uid`), hệ thống sử dụng **`email` (đã xác thực qua Google Auth, chuẩn hóa chữ thường)** làm khóa liên kết chung giữa các app.
* Bảo mật giao tiếp Server-to-Server bằng Header: `x-ecosystem-secret: <ECOSYSTEM_SHARED_SECRET>` (lưu trong biến môi trường Vercel của cả Hub và Spoke).

### 3.2. Cấu trúc dữ liệu nhiệm vụ liên kết (Firestore: `commitments`)
```json
{
  "id": "thamie-study_daily-lesson-2026-12-10",
  "userEmail": "thamgiaovien2k4@gmail.com",
  "sourceApp": "thamie-study",
  "taskId": "daily-lesson-2026-12-10",
  "title": "Hoàn thành bài học ngày 10/12",
  "returnUrl": "https://mavisstudy.vercel.app",
  "status": "pending", // "pending" | "completed"
  "dueDate": "2026-12-10", // YYYY-MM-DD (UTC+7)
  "isRecurringDaily": true,
  "createdAt": "2026-12-10T05:00:00Z",
  "completedAt": null
}
```

### 3.3. Danh sách API cần xây dựng tại `Thamie Kỷ Luật`
1. **`GET /connect` (Frontend Page):**
   * Nhận query params (`source`, `taskId`, `title`, `returnUrl`, `dueDate`, `recurring`).
   * Nếu chưa đăng nhập $\rightarrow$ yêu cầu đăng nhập Google rồi tự động giữ lại params để lưu nhiệm vụ.
   * Lưu nhiệm vụ vào Firestore và bật khóa ngay lập tức.
2. **`POST /api/v1/ecosystem/complete` (Webhook nhận kết quả):**
   * Header: `x-ecosystem-secret`
   * Body: `{ "userEmail": "...", "sourceApp": "thamie-study", "taskId": "..." }`
   * Action: Cập nhật `status = "completed"` và `completedAt = now()`.
3. **`GET /api/v1/device-status` (API cho iPhone / Android / Windows):**
   * Query: `?uid=...` hoặc `?token=...`
   * Response: Trả về plain text `LOCKED` hoặc `UNLOCKED` (để tương thích tối đa với iPhone Shortcuts / MacroDroid), hoặc JSON nếu có param `&format=json` (dùng cho Chrome Extension để lấy thêm `returnUrl` chuyển hướng chính xác).

---

## 4. Các module cần có trên giao diện Thamie Kỷ Luật
1. **Dashboard Trung tâm (Active Locks):** Hiển thị danh sách tất cả các nhiệm vụ đang khóa thiết bị, gắn tag nguồn (ví dụ: `[Thamie Study]`, `[Tự tạo]`), trạng thái hiện tại (`ĐANG KHÓA` / `ĐÃ MỞ KHÓA`) và nút nhảy thẳng sang app vệ tinh để làm bài.
2. **Trang Kết nối thiết bị (Device Setup Hub):** Gom toàn bộ hướng dẫn & bộ cài đặt vào 1 nơi duy nhất:
   * **iOS (iPhone Shortcuts):** Copy link API `/api/v1/device-status` duy nhất.
   * **Android (MacroDroid):** Copy link API tương tự.
   * **Windows (Chrome Extension / Script):** Cung cấp nút tải bộ Chrome Extension (tự động chặn Facebook, TikTok, YouTube... khi API trả về `LOCKED` và tự mở khi `UNLOCKED`).
3. **Cơ chế Reset ngày mới (Daily Reset):** Tự động tính toán theo múi giờ Việt Nam (`UTC+7`). Với các cam kết lặp lại hàng ngày (`isRecurringDaily: true`), sang 00:00 ngày mới tự động sinh trạng thái `LOCKED` cho đến khi app vệ tinh gửi tín hiệu hoàn thành của ngày hôm đó.