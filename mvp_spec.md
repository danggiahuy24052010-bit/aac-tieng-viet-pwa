# MVP SPECIFICATION: Ứng dụng AAC & Học Đọc Tiếng Việt (Giai đoạn 1 — v1.1)

> **CHỈ DẪN BẮT BUỘC CHO AI CODING AGENT (ANTIGRAVITY IDE)**
> - Tài liệu này là nguồn chuẩn duy nhất (Single Source of Truth) cho giai đoạn 1.
> - **Tuyệt đối không** tự ý thêm tính năng nằm ngoài danh sách "5 Tính năng bắt buộc" hoặc đã liệt kê ở mục "Out of Scope".
> - Mọi quyết định kỹ thuật phải ưu tiên: **chạy mượt offline**, **nhẹ dung lượng**, **tương thích điện thoại Android cấu hình thấp (RAM 2–3GB)**, và **giao diện tối giản giảm kích thích giác quan**.

---

## 1. Phạm vi & Đối tượng mục tiêu (Giai đoạn 1)

- **Trẻ thụ hưởng:** Trẻ tự kỷ ít nói và trẻ chậm nói (tập trung nhóm 3–8 tuổi).
- **Người vận hành chính:** Phụ huynh tại gia đình (nhiều người không rành công nghệ, dùng Android cũ) và giáo viên lớp hòa nhập / mầm non.
- **Định vị sản phẩm:** Công cụ hỗ trợ giao tiếp thay thế (AAC) kết hợp làm quen mặt chữ tiếng Việt trong sinh hoạt hằng ngày. **Không** thay thế chẩn đoán hay phác đồ can thiệp y khoa.
- **Nền tảng triển khai:** Progressive Web App (PWA) tối ưu cho trình duyệt di động Android (Chrome) và máy tính bảng, cài được ra màn hình chính.

---

## 2. Nguyên tắc thiết kế & Ràng buộc kỹ thuật

1. **Chống "Trang trắng" (Zero Cold-Start):** Mở ứng dụng lần đầu phải nạp sẵn bộ từ phân tầng từ `docs/colour.json` (mặc định chỉ hiển thị nhóm `tier: 1` với ảnh/biểu tượng mẫu và file âm thanh thu sẵn) để trẻ dùng thử ngay.
2. **Phân biệt loại hình ảnh (`visual_type`):**
   - **`real_photo` (Ảnh thật):** Dùng cho đồ vật, đồ ăn, địa điểm cụ thể (ly nước, chén cơm, đồ chơi yêu thích, giường ngủ). Phụ huynh được khuyến khích chụp ảnh vật thật trong nhà.
   - **`pictogram` (Biểu tượng hành động rõ nét):** Dùng cho khái niệm trừu tượng hoặc cảm giác nội tại (`Đau`, `Giúp con`, `Dừng lại`, `Hết rồi`, `Chơi nữa`, `Ôm con`). Đóng gói sẵn hình minh họa trực quan trong ứng dụng, **không ép** phụ huynh tự chụp ảnh thật.
3. **Không phụ thuộc TTS trực tuyến:** Dùng file âm thanh cục bộ nhẹ (`.mp3` / `.webm`) và bản ghi âm giọng người thân lưu trong `IndexedDB`.
4. **Ổn định vị trí (Motor Planning):** Hai nút khẩn cấp **Đau** và **Giúp con** luôn cố định ở cùng một vị trí trên màn hình giao tiếp chính.
5. **Giảm kích thích giác quan (Sensory-Friendly):** Nền trắng ngà/xám rất nhạt, màu pastel dịu theo 4 nhóm, giao diện phẳng, cấm hiệu ứng động thừa.
6. **Lưu trữ cục bộ tối ưu:** Dùng `IndexedDB` lưu hồ sơ, ảnh nén client-side (chiều rộng tối đa `512px`, mục tiêu dưới `150KB`/ảnh) và blob ghi âm (tối đa 5 giây/nút).

---

## 3. Năm tính năng bắt buộc (Must-Have MVP)

### Tính năng 1: Bảng giao tiếp lưới tích hợp học đọc (Grid Mode)
- Mật độ lưới tùy chọn: **6 nút (2×3)** (mặc định cho trẻ mới bắt đầu), **9 nút (3×3)** hoặc **12 nút (3×4)**.
- Tự động lấy các thẻ ưu tiên cao nhất trong `tier: 1` của `docs/colour.json` để tránh trùng lặp chức năng giao tiếp.
- Ghim cố định 2 nút **Đau** (`emg_dau`) và **Giúp con** (`emg_giup_con`) ở vị trí không đổi.
- **Cơ chế chạm – đọc – nhận mặt chữ:** Khi trẻ chạm thẻ -> viền thẻ đậm lên rõ ràng, phát ngay âm thanh (chặn spam chạm 500–800ms), đồng thời tô sáng chữ bên dưới (nếu đang bật hiển thị chữ).

### Tính năng 2: Chế độ Cảnh hình ảnh (VSD – Visual Scene Display)
- Cho phép chuyển đổi giữa **Chế độ Lưới** và **Chế độ Cảnh hình ảnh** trong cài đặt người lớn.
- Phụ huynh chọn/chụp 1 ảnh bối cảnh sinh hoạt thật (bàn ăn, góc đồ chơi) và đặt từ **2 đến 6 điểm chạm (hotspot)** lên đồ vật.
- Khi trẻ chạm điểm chạm -> hiển thị chữ rõ ràng và phát giọng đọc tương ứng.

### Tính năng 3: Trình chỉnh sửa 1 màn hình & Luồng tạo thẻ giảm chạm (Parent Mode)
- **Khóa trẻ em (Child Lock):** Nút vào cài đặt đặt kín ở góc, yêu cầu **nhấn giữ 3 giây** hoặc phép cộng đơn giản để mở.
- **Tách rõ 2 luồng thao tác:**
  - **Luồng A — Sửa thẻ có sẵn (Single-screen Editor):** Phụ huynh chạm vào 1 thẻ sẵn có -> mở **1 màn hình duy nhất** hiển thị to 2 nút chính: **[Chụp/Đổi ảnh]** và **[Nhấn giữ thu giọng]** (kèm nút Nghe lại để kiểm tra tạp âm) + nút **[Lưu]** lớn ở đáy. Nhóm màu và chữ mặc định giữ nguyên để không phải gõ lại.
  - **Luồng B — Tạo thẻ mới (Giảm tối đa thao tác gõ):**
    - Cho phép **bỏ qua ô gõ chữ**: khi offline, phụ huynh có thể lưu thẻ chỉ gồm **Ảnh + Giọng nói** (nhãn chữ để trống hoặc đặt tên tự động kiểu `Thẻ mới 1`, sửa chữ sau nếu muốn). Nếu có mạng, hỗ trợ tùy chọn nhập chữ bằng giọng nói (Voice-to-Text) nếu trình duyệt hỗ trợ, nhưng hoàn toàn không bắt buộc.
    - **Mặc định sẵn nhóm màu** (ví dụ mặc định nhóm `Đồ ăn & Đồ vật` màu Cam, hoặc kế thừa nhóm màu đang lọc) để phụ huynh không phải suy nghĩ chọn màu khi tạo nhanh.
- Hỗ trợ công tắc bật/tắt nhanh từng thẻ giữa nhóm `tier: 1` (Khởi đầu) và `tier: 2` (Mở rộng).

### Tính năng 4: Chế độ Giảm kích thích & Thiết lập cơ bản cho từng trẻ
- Hỗ trợ hồ sơ cơ bản cho trẻ: tên gọi, mật độ lưới (`6 / 9 / 12`), cỡ chữ (`Nhỏ / Vừa / Lớn`), chế độ chữ (`Hiện dưới ảnh / Chỉ hiện khi chạm / Ẩn chữ hoàn toàn`).
- Nút bật/tắt **Chế độ Giảm kích thích tối đa** (tắt mọi CSS transition, giữ bố cục tĩnh tuyệt đối).

### Tính năng 5: Chạy Offline hoàn toàn & Sao lưu cục bộ
- Cấu hình Service Worker (Cache-First) cho toàn bộ ứng dụng, biểu tượng mẫu và âm thanh mẫu để dùng bình thường khi tắt Wi-Fi / 4G.
- Hỗ trợ nút **Xuất bảng (Export)** và **Nhập bảng (Import)** ra 1 file cục bộ để phụ huynh gửi sang máy giáo viên (qua Zalo/Bluetooth/USB).

---

## 4. Out of Scope (KHÔNG triển khai ở Giai đoạn 1)

AI Agent **không được phép** thiết kế database, cài thư viện hoặc viết code cho các mục sau trong bản MVP:
- ❌ **AI dự đoán từ / Gợi ý câu tự động / Chatbot LLM / Sinh ảnh AI.**
- ❌ **Điều khiển bằng mắt (Eye-tracking), quét công tắc vật lý (Switch scanning).**
- ❌ **Lộ trình tách âm, đánh vần nâng cao, ghép câu dài có cấu trúc ngữ pháp phức tạp.**
- ❌ **Hệ thống tài khoản (Auth), phân quyền đa vai trò trên server, đồng bộ đám mây realtime.**
- ❌ **Biểu đồ phân tích sâu, báo cáo lâm sàng tự động.**
- ❌ **Gamification gây xao nhãng:** sao bay, pháo hoa, nhạc nền, bảng điểm, đồng hồ đếm ngược.
- ❌ **Đa ngôn ngữ hoặc ngôn ngữ dân tộc thiểu số.**

---

## 5. Tiêu chí nghiệm thu bản MVP (Definition of Done)

1. Cài được PWA trên Chrome Android (máy RAM 2–3GB), bật Chế độ máy bay vẫn phát tiếng, đổi ảnh, thu âm và lưu thẻ bình thường.
2. Thời gian từ lúc chạm nút đến lúc phát âm thanh mục tiêu dưới 150ms trên thiết bị tầm thấp.
3. Phụ huynh không rành công nghệ có thể **sửa ảnh + thu lại giọng cho 1 thẻ có sẵn** trên 1 màn hình duy nhất mà không cần mở bàn phím ảo.
4. Phụ huynh có thể **tạo mới 1 thẻ chỉ với Ảnh + Ghi âm** (không cần gõ chữ, không phải chọn lại màu) và nghe lại được ngay trước khi bấm Lưu.
5. Trẻ chạm liên tục hoặc vuốt mạnh không làm văng khỏi màn hình giao tiếp hay mở nhầm Chế độ Người lớn.