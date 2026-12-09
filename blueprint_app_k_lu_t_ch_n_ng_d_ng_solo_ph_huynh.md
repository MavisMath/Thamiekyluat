# DỰ ÁN: DISCIPLINE VAULT (KÉT SẮT KỶ LUẬT & NGƯỜI KIỂM DUYỆT VẠN NĂNG)

## 1. TỔNG QUAN & TRIẾT LÝ SẢN PHẨM (CORE CONCEPT)

**Discipline Vault** không phải là một app to-do list thông thường mà hoạt động theo mô hình **"Két sắt Phần thưởng + Người Kiểm Duyệt Vạn Năng" (Reward Vault + Universal Moderator)**.

Người dùng muốn kỷ luật **bất kỳ mục tiêu nào** (học tiếng Anh, chạy bộ 30p, ăn uống healthy, làm bài tập toán, dọn phòng...) chỉ cần nhập bằng ngôn ngữ tự nhiên. Hệ thống sẽ:
1. **Tịch thu phần thưởng (Lock the Vault):** Khóa toàn bộ các ứng dụng gây nghiện (Messenger, TikTok, Facebook, YouTube, Game...).
2. **Tự động ra luật kiểm chứng (Dynamic Verification):** AI đóng vai Người Kiểm Duyệt, tự phân loại mục tiêu và sinh ra **Thử thách chống gian lận ngẫu nhiên (Anti-Cheat Challenge)** ngay tại thời điểm tạo.
3. **Kiểm tra minh chứng (Proof-of-Work):** Chấm điểm ảnh chụp trực tiếp, đọc dữ liệu sức khỏe từ máy, hoặc hỏi trắc nghiệm hiểu bài.
4. **Phê duyệt & Nhả khóa (Approval & Unlock):** Hoàn thành đạt chuẩn -> Mở khóa phần thưởng (hoặc cộng phút vào Ngân hàng Thời gian).

### 2 Chế độ vận hành (Dual Modes)
* **Solo Mode (Tự kỷ luật):** Tự tạo cam kết -> Tự nộp phần thưởng vào két -> AI kiểm duyệt toàn phần và tự động mở khóa khi đạt.
* **Supervisor Mode (Phụ huynh – Con cái / Bạn thân giám sát):** Người giám sát (Parent/Buddy) giao nhiệm vụ từ xa và khóa app máy con/bạn -> Con làm xong nộp minh chứng -> AI chấm sơ bộ + xuất **Phiếu Report** gửi sang máy người giám sát -> Tự mở khóa nếu đạt điều kiện (VD: đủ 100% & >= 7 điểm) hoặc chờ người giám sát bấm duyệt tay.

---

## 2. CƠ CHẾ TỊCH THU & CHẶN ỨNG DỤNG (APP BLOCKING ARCHITECTURE)

### A. Trên iOS (MVP - Chạy ngay không cần duyệt App Store): "iOS Shortcuts + API Bridge"
* **Nguyên lý:**
  1. Người dùng tạo 1 **Personal Automation** trong app *Shortcuts (Phím tắt)* của iPhone:
     * **Trigger:** `App` -> Chọn các app bị tịch thu (Messenger, TikTok, Game...) -> `Is Opened` -> Bật `Run Immediately`.
     * **Action 1:** `Get Contents of URL` (GET) tới:
       `https://<domain>/api/v1/lock-status?apiKey={API_KEY}&appName={AppName}`
     * **Action 2:** Kiểm tra trường JSON `locked`.
     * **Action 3:** Nếu `locked == true` -> Thực thi `Open URL` trỏ về `redirect_url` (màn hình Người Kiểm Duyệt của Web App) để đá người dùng ra khỏi app cấm ngay lập tức.
* *(Giai đoạn 2 - Native App Store):* Nâng cấp sang Swift Native dùng `FamilyControls` & `ManagedSettings` (Screen Time API).

### B. Trên Android (Phase 4): Native Accessibility & Overlay Service
* Dùng `UsageStatsManager` theo dõi app đang mở ở foreground + `SYSTEM_ALERT_WINDOW` vẽ màn hình khóa đè toàn màn hình (Full-screen Lock Overlay) khi app nằm trong két bị khóa.

---

## 3. BỘ NÃO "NGƯỜI KIỂM DUYỆT VẠN NĂNG" (UNIVERSAL AI MODERATOR)

Thay vì code cứng từng loại thói quen, hệ thống chỉ cần **4 bộ kiểm chứng cốt lõi (Verifiers)** để cân mọi mục tiêu do người dùng tự nhập:

| Verifier Type | Áp dụng cho mục tiêu nào? | Cách kiểm chứng sự thật | Chống gian lận (Anti-Cheat) |
| :--- | :--- | :--- | :--- |
| **`HEALTH_SYNC`** | Chạy bộ, đi bộ, đạp xe, đếm bước chân, tập luyện có đồng hồ. | Đồng bộ dữ liệu từ **Apple HealthKit** (qua iOS Shortcut POST lên API) hoặc **Android Health Connect**. | Lọc dữ liệu tự nhập tay (`wasUserEntered == false`), kiểm tra ngày giờ phải là hôm nay. |
| **`LIVE_PHOTO`** | Ăn uống healthy, uống nước, dọn phòng, tập gym, dậy sớm, skincare... | Chụp ảnh trực tiếp qua Camera Web/App -> **Gemini Vision** phân tích nội dung ảnh. | **Chặn tải ảnh từ Thư viện** (`capture="environment"`). AI sinh **Thử thách ngẫu nhiên** (VD: *"Giơ 2 ngón tay chữ V cạnh đĩa thức ăn"* hoặc *"Đặt 1 cây bút ngang bàn"*). |
| **`HOMEWORK_GRADE`** | Bài tập giấy (Toán, Văn, Anh, Lý...). | Chụp ảnh vở làm bài -> **Gemini Vision** đếm số câu đã làm, tự giải, chấm điểm thang 10 và chỉ rõ câu sai. | Chặn tải ảnh từ Thư viện. AI sinh **Mã 4 số ngẫu nhiên** (VD: `#4821`) bắt viết tay vào góc giấy trước khi chụp. |
| **`STUDY_QUIZ`** | Học tiếng Anh trên web/app khác, đọc sách, xem khóa học online. | Người dùng chụp màn hình/nhập nội dung vừa học -> AI sinh nhanh **3 câu trắc nghiệm hiểu bài** (30s/câu). | Phải trả lời đúng tối thiểu 2/3 câu mới được tính là hoàn thành (chống mở web treo máy lấy giờ). |

---

## 4. HỆ THỐNG KÉT SẮT & LUẬT TRẢ THƯỞNG (VAULT & UNLOCK RULES)

* **Kiểu trả thưởng (Unlock Strategy):**
  * `ALL_OR_NOTHING`: Hoàn thành 100% các mục tiêu bắt buộc trong ngày mới mở khóa toàn bộ app.
  * `TIME_BANK` (Ngân hàng Thời gian): Mỗi mục tiêu hoàn thành sẽ cộng thêm phút giải trí (VD: Chạy bộ 30p = `+30 phút` mở app). Hết giờ tự động khóa lại.
* **Chế độ phê duyệt (Approval Mode):**
  * `AI_AUTO`: AI chấm đạt -> Tự động mở khóa ngay.
  * `HUMAN_APPROVAL`: AI chấm sơ bộ + gửi Report -> Bắt buộc Phụ huynh / Bạn thân bấm **Duyệt** mới mở.
  * `HYBRID_CONDITIONAL`: VD: Bố mẹ cài sẵn *"AI chấm đủ 100% và >= 7.0 điểm thì tự mở khóa, vẫn gửi Report về cho bố mẹ xem"*.
* **Emergency Unlock (Mở khẩn cấp có trả giá):** Cho phép mở 3 phút nhắn tin gấp, bắt buộc nhập lý do -> Gửi log về cho người giám sát (nếu có) và trừ 10 phút vào quỹ thưởng.

---

## 5. MẪU SYSTEM PROMPT CHUẨN CHO GEMINI AI (COPY-PASTE VÀO BACKEND)

### Prompt 1: Phân tích mục tiêu & Tự sinh thử thách chống gian lận
*Dùng khi người dùng nhập mục tiêu tự do (VD: "Tối nay ăn kiêng không tinh bột", "Chạy bộ 30 phút"):*

```text
Bạn là Người Kiểm Duyệt Kỷ Luật (Discipline Moderator). Người dùng vừa nhập một mục tiêu kỷ luật bằng ngôn ngữ tự nhiên.
Nhiệm vụ của bạn:
1. Chọn `verifier_type` phù hợp nhất trong 4 loại: "HEALTH_SYNC", "LIVE_PHOTO", "HOMEWORK_GRADE", "STUDY_QUIZ".
2. Trích xuất điều kiện đạt chuẩn vào `target_criteria` (ngắn gọn, rõ ràng).
3. Tạo một `anti_cheat_challenge` (thử thách chống gian lận ngẫu nhiên, dễ làm nhưng không thể lấy ảnh mạng):
   - Nếu là LIVE_PHOTO: VD "Giơ 2 ngón tay chữ V cạnh vật thể khi chụp", "Đặt một chiếc thìa/cây bút kế bên khi chụp".
   - Nếu là HOMEWORK_GRADE: Tạo mã 4 số ngẫu nhiên, VD "Viết mã #7392 vào góc trên bên phải tờ giấy trước khi chụp".
   - Nếu là HEALTH_SYNC hoặc STUDY_QUIZ: Trả về null.

BẮT BUỘC trả về JSON hợp lệ theo cấu trúc:
{
  "verifier_type": "LIVE_PHOTO",
  "target_criteria": "Bữa tối không chứa cơm/bánh mì/tinh bột, có rau xanh và đạm",
  "anti_cheat_challenge": "Giơ ngón tay cái (like) cạnh đĩa thức ăn khi chụp ảnh",
  "suggested_reward_minutes": 30
}
```

### Prompt 2: Chấm minh chứng & Kiểm tra chống gian lận (Gemini Vision)
*Dùng khi người dùng chụp ảnh nộp bài tập, bữa ăn, hoặc việc đời thực:*

```text
Bạn là Giám thị AI cực kỳ công tâm nhưng nghiêm khắc. Hãy kiểm tra bức ảnh minh chứng người dùng vừa chụp dựa trên:
- Mục tiêu: {{task_title}}
- Tiêu chí đạt chuẩn: {{target_criteria}}
- Thử thách chống gian lận bắt buộc: {{anti_cheat_challenge}}

Hãy đánh giá kỹ bức ảnh và BẮT BUỘC trả về JSON hợp lệ:
{
  "anti_cheat_passed": true/false, // Có thấy đúng thử thách chống gian lận (mã số viết tay / ký hiệu tay) trong ảnh không?
  "completion_rate": 0-100,        // Phần trăm hoàn thành công việc
  "score": 0.0-10.0,               // Điểm chất lượng (chấm bài tập, độ healthy của bữa ăn, độ sạch của phòng...)
  "passed": true/false,            // Chỉ true nếu anti_cheat_passed == true VÀ đạt tiêu chí
  "report_summary": "Tóm tắt ngắn gọn kết quả để gửi cho người dùng hoặc phụ huynh (nếu là bài tập, ghi rõ đúng bao nhiêu câu, sai câu nào).",
  "feedback_message": "Lời nhận xét ngắn theo phong cách giám thị kỷ luật."
}
```

---

## 6. KIẾN TRÚC KỸ THUẬT & DATABASE SCHEMA

### Tech Stack đề xuất (MVP Web-First PWA)
* **Frontend & Backend:** Next.js (App Router) + TypeScript + Tailwind CSS + Shadcn UI.
* **Database & Auth:** PostgreSQL + Prisma ORM (hoặc Supabase).
* **AI Engine:** Google Gemini 2.5 Flash API (`@google/genai` SDK - hỗ trợ Vision + Structured JSON Output cực nhanh và rẻ).
* **Storage:** Supabase Storage / Cloudflare R2 (lưu ảnh minh chứng).
* **Thông báo Report:** Telegram Bot API hoặc Web Push Notification (bắn Phiếu Report ngay về máy phụ huynh).

### Database Schema (Prisma / SQL chuẩn)

```sql
-- 1. Users (Hỗ trợ Solo, Parent, Child)
Table users {
  id uuid [pk]
  email varchar [unique]
  name varchar
  role enum('SOLO', 'PARENT', 'CHILD')
  supervisor_id uuid [null, ref: > users.id] -- ID của bố mẹ hoặc bạn thân giám sát
  time_bank_minutes int [default: 0]         -- Quỹ phút giải trí hiện có
  unlock_strategy enum('ALL_OR_NOTHING', 'TIME_BANK') [default: 'ALL_OR_NOTHING']
  api_key varchar [unique]                   -- Dùng cho iOS Shortcuts gọi API
  created_at timestamp
}

-- 2. VaultItems (Danh sách app bị tịch thu vào Két sắt)
Table vault_items {
  id uuid [pk]
  user_id uuid [ref: > users.id]
  app_name varchar                           -- VD: "Messenger", "TikTok", "LienQuan"
  is_locked boolean [default: true]
  unlock_until timestamp [null]              -- Thời điểm hết hạn mở khóa (nếu dùng Time Bank)
}

-- 3. Commitments (Các mục tiêu kỷ luật trong ngày)
Table commitments {
  id uuid [pk]
  assigned_to uuid [ref: > users.id]
  created_by uuid [ref: > users.id]
  title varchar                              -- Người dùng gõ tự do: "Chạy bộ 30p", "Làm 10 câu toán"
  verifier_type enum('HEALTH_SYNC', 'LIVE_PHOTO', 'HOMEWORK_GRADE', 'STUDY_QUIZ')
  target_criteria text                       -- Tiêu chí AI trích xuất
  anti_cheat_challenge varchar [null]        -- Thử thách chống gian lận AI sinh ra
  approval_mode enum('AI_AUTO', 'HUMAN_APPROVAL', 'HYBRID_CONDITIONAL') [default: 'AI_AUTO']
  min_pass_score float [default: 7.0]
  reward_minutes int [default: 30]
  status enum('PENDING', 'WAITING_APPROVAL', 'COMPLETED', 'REJECTED') [default: 'PENDING']
  due_date date
}

-- 4. Submissions (Minh chứng nộp lên & Phiếu Report AI)
Table submissions {
  id uuid [pk]
  commitment_id uuid [ref: > commitments.id]
  proof_image_url varchar [null]
  health_data jsonb [null]                   -- { steps, distance_km, active_minutes }
  quiz_data jsonb [null]                     -- Câu hỏi & câu trả lời trắc nghiệm
  anti_cheat_passed boolean [default: false]
  ai_completion_rate int [null]
  ai_score float [null]
  ai_report_summary text
  approved_by uuid [null, ref: > users.id]
  created_at timestamp
}
```

---

## 7. API ENDPOINTS QUAN TRỌNG

1. `POST /api/v1/commitments/parse`: Nhận text mục tiêu từ người dùng -> Gọi Gemini (Prompt 1) -> Trả về `verifier_type`, `target_criteria`, `anti_cheat_challenge`.
2. `POST /api/v1/submissions/verify`: Nhận ảnh chụp trực tiếp (Camera) -> Upload Storage -> Gọi Gemini Vision (Prompt 2) -> Lưu `submissions` -> Nếu đạt và chế độ là `AI_AUTO` / `HYBRID_CONDITIONAL` thì tự động cập nhật trạng thái `COMPLETED` và mở khóa Két sắt.
3. `POST /api/v1/health-sync`: Nhận JSON từ iOS Shortcut (`Find Health Samples`) -> Đối chiếu với các `commitments` loại `HEALTH_SYNC` -> Tự động hoàn thành nếu đủ chỉ tiêu.
4. `GET /api/v1/lock-status?apiKey={KEY}&appName={APP}`: Endpoint siêu nhẹ (<100ms) cho iOS Shortcuts kiểm tra trạng thái khóa app. Trả về:
   ```json
   {
     "locked": true,
     "pending_count": 2,
     "message": "Còn 2 mục tiêu chưa xong (Chạy bộ 30p, Học tiếng Anh). Nộp minh chứng để mở Messenger!",
     "redirect_url": "https://your-domain.com/locked?app=Messenger"
   }
   ```

---

## 8. LỘ TRÌNH TRIỂN KHAI CHO AI CODING AGENT (ROADMAP)

* **Phase 1: Khởi tạo Core & Auth**
  * Khởi tạo Next.js (App Router), Tailwind CSS, Shadcn UI, Prisma + PostgreSQL.
  * Xây dựng Auth phân quyền (`SOLO`, `PARENT`, `CHILD`), liên kết tài khoản giám sát và tự động sinh `api_key`.
* **Phase 2: Bộ não Người Kiểm Duyệt AI (Universal Moderator)**
  * Làm form thêm mục tiêu tự do -> Gọi API `/api/v1/commitments/parse` để AI tự gán loại kiểm chứng & sinh thử thách chống gian lận.
  * Làm luồng nộp minh chứng: Camera chụp trực tiếp (`capture="environment"`, không cho chọn từ thư viện) -> Gọi Gemini Vision chấm điểm & trả về **Phiếu Report**.
  * Làm luồng `STUDY_QUIZ` (AI sinh 3 câu hỏi trắc nghiệm nhanh) và API `/api/v1/health-sync`.
* **Phase 3: Két sắt Phần thưởng & Cầu nối iOS Shortcuts**
  * Làm màn hình quản lý **Két sắt (Vault)**: Chọn app bị chặn, xem trạng thái `LOCKED / UNLOCKED`, đồng hồ đếm ngược `Time Bank`, nút `Emergency Unlock`.
  * Viết API `/api/v1/lock-status` và trang `/locked` hiển thị cảnh báo chặn app cực gắt kèm danh sách việc còn nợ.
  * Làm trang hướng dẫn cài đặt iOS Shortcuts trực quan (có nút 1-click copy API URL & API Key).
  * Làm Dashboard cho Phụ huynh / Giám sát viên xem Phiếu Report và bấm nút **Duyệt / Từ chối**.
* **Phase 4: Mở rộng Android Native**
  * Đóng gói app Android (Flutter/Kotlin) tích hợp `AccessibilityService` (chặn app bằng màn hình đè) và `Health Connect`.