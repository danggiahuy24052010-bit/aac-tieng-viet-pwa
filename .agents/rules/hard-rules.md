---
trigger: always_on
description: Luật cứng bắt buộc cho dự án PWA AAC & học đọc tiếng Việt (Offline-first, Less is more, tối ưu Android cấu hình thấp)
---

# HARD RULES — DỰ ÁN PWA AAC TIẾNG VIỆT (GIAI ĐOẠN MVP)

> **NGUYÊN TẮC TỐI THƯỢNG:**
> Mọi quy tắc trong file này có độ ưu tiên **CAO NHẤT** và **GHI ĐÈ (OVERRIDE)** mọi hướng dẫn thiết kế UI/UX, kiến trúc hoặc gợi ý thư viện đến từ các Skill cài ngoài (GitHub skills, UI kits, template mặc định).
> Trước khi đề xuất kiến trúc hoặc viết code, bắt buộc đối chiếu với `mvp_spec.md` và `colour.json`.

---

## LUẬT 1: OFFLINE-FIRST (PWA THUẦN CỤC BỘ)
1. **Không phụ thuộc mạng khi trẻ đang sử dụng:** Toàn bộ màn hình giao tiếp, ảnh thẻ và giọng đọc phải chạy trơn tru khi thiết bị bật Chế độ máy bay (Offline 100%).
2. **Lưu trữ cục bộ bằng `IndexedDB`:**
   - Lưu hồ sơ trẻ, cấu hình thẻ, ảnh thật do phụ huynh chụp (nén client-side trước khi lưu: chiều rộng tối đa `512px`, định dạng WebP/JPEG nhẹ, mục tiêu dung lượng dưới `150KB`/ảnh) và file ghi âm giọng người thân (Blob âm thanh, giới hạn tối đa 5 giây/nút).
   - Luôn nạp sẵn dữ liệu khởi tạo từ `colour.json` ngay lần mở đầu tiên để tránh trạng thái "trang trắng".
3. **Cấm gọi API ngoài & tài nguyên CDN khi chạy thực tế:**
   - Không gọi Cloud API, Firebase/Supabase realtime, LLM API, TTS đám mây, hay tải Google Fonts / Icon từ CDN lúc runtime.
   - Không dùng `Web Speech API` làm nguồn phát âm chính cho bộ từ cốt lõi (ưu tiên file âm thanh cục bộ đóng gói sẵn + bản ghi âm từ `IndexedDB`).
4. **Service Worker chuẩn Cache-First:** Đóng gói sẵn toàn bộ shell ứng dụng, font cục bộ (nếu có), ảnh mẫu và âm thanh mẫu trong cache ngay khi cài PWA.

---

## LUẬT 2: NGUYÊN TẮC "LESS IS MORE" (GIẢM KÍCH THÍCH GIÁC QUAN)
1. **Cấm hiệu ứng chuyển động gây xao nhãng:**
   - **Cấm tuyệt đối:** `keyframes` nhún nhảy, rung lắc, xoay, pháo hoa, sao bay, parallax, chuyển trang trượt (slide transition), hiệu ứng đổ bóng phức tạp hay glassmorphism.
   - Khi trẻ chạm vào thẻ, chỉ dùng phản hồi tĩnh rõ ràng: **viền thẻ đậm lên** và **tô sáng (highlight) nền chữ** đồng bộ với âm thanh.
2. **Bố cục an toàn & dễ chạm cho trẻ nhỏ:**
   - Màn hình giao tiếp chỉ hiển thị lưới `6` (2x3), `9` (3x3) hoặc `12` (3x4) nút lớn.
   - Khoảng cách giữa các nút tối thiểu `12px–16px` để tránh chạm nhầm.
   - Màu nền chính dùng màu trung tính dịu mắt (trắng ngà `#FAFAF8` hoặc xám rất nhạt `#F5F5F4`), không dùng nền trắng tinh gắt mắt hay màu neon. Dùng đúng mã màu pastel trong `colour.json`.
3. **Bắt buộc ghim cố định 2 nút khẩn cấp:**
   - Hai nút **Đau** (`emg_dau`) và **Giúp con** (`emg_giup_con`) phải luôn cố định ở cùng một vị trí trên màn hình giao tiếp chính (không thay đổi vị trí khi đổi lưới hay ẩn/hiện thẻ khác) để bảo toàn trí nhớ vận động.
4. **Bảo vệ màn hình trẻ em (Child Lock):**
   - Nút vào Chế độ Người lớn (chỉnh sửa ảnh/ghi âm/cài đặt) phải đặt kín đáo và yêu cầu **nhấn giữ tối thiểu 3 giây** hoặc xác nhận phép tính đơn giản.
   - Cấm đặt liên kết ngoài, quảng cáo, thông báo popup hay nút chia sẻ trên màn hình của trẻ.

---

## LUẬT 3: TỐI ƯU MÁY ANDROID CẤU HÌNH THẤP (RAM 2–3GB)
1. **Cấm cài thư viện nặng & phình bundle:**
   - **Cấm dùng:** Framer Motion, GSAP, Lottie, Three.js, Material UI (MUI), Ant Design, Chakra UI, Moment.js, hoặc các thư viện biểu đồ/analytics nặng.
   - Ưu tiên HTML/CSS/JavaScript thuần (Vanilla JS + Vite) hoặc framework siêu nhẹ (như Preact) và CSS gọn nhẹ tự viết.
2. **Độ trễ chạm-ra-tiếng thấp & chống spam:**
   - Preload sẵn buffer âm thanh cho các thẻ đang hiển thị trên màn hình để độ trễ từ lúc chạm tới lúc phát tiếng ở mức tối thiểu (mục tiêu dưới `150ms`).
   - Áp dụng `debounce` / khóa chạm ngắn (`500ms–800ms`) sau mỗi lần bấm để tránh trẻ bấm liên tục làm chồng âm hoặc treo trình duyệt.
3. **Quản lý bộ nhớ chặt chẽ:**
   - Giải phóng `URL.createObjectURL()` ngay khi thẻ không còn hiển thị hoặc cập nhật lại ảnh/âm thanh để tránh rò rỉ RAM trên điện thoại Android đời cũ.
   - Giữ cây DOM phẳng và tối giản, không render các thẻ đang bị ẩn.

---

## LUẬT 4: KHÓA PHẠM VI (ANTI-SCOPE CREEP)
- Chỉ lập trình đúng 5 tính năng trong `mvp_spec.md`.
- Nếu người dùng không yêu cầu rõ ràng, **không tự ý** thêm: đăng nhập/đăng ký, AI dự đoán từ, tách âm/đánh vần nâng cao, điều khiển bằng mắt, điểm số/gamification, hay trang dashboard thống kê.
- Trước khi cài thêm bất kỳ gói npm nào, phải giải thích rõ lý do và dung lượng gói cho người dùng duyệt trước.
