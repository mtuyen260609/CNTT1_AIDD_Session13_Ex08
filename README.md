# S13 — Bài 08: Hai nhóm cùng đến một phòng

Bản nộp lại cho repository `CNTT1_AIDD_Session13_Ex08`. Bản sửa kiểm tra từng tuần của lịch lặp, trả thông tin xung đột để web hỏi trước khi đặt các tuần còn trống.

## Hồ sơ để chấm

| Nội dung | Tệp |
|---|---|
| Phân tích, tái hiện hai thứ tự, bảng kết quả và đối chiếu đề | [answers.md](answers.md) |
| Nhật ký agent theo mẫu của gói tài nguyên | [ai-log.md](ai-log.md) |
| Ghi chú ngắn cho lễ tân | [docs/front-desk-note.md](docs/front-desk-note.md) |
| Ảnh trình duyệt, request/response và đầu ra lệnh | [evidence/](evidence/) |
| Test trước sửa | Commit `aa18748` |
| Sửa sau test | Commit `e2d754c` |

## Chạy kiểm tra

Cần Node.js từ 22.13, npm và Git. Mở terminal ở thư mục chứa README:

```powershell
npm ci
npm test
npm run build
```

Bộ test sau sửa: **28/28 đạt**. Lần chạy lại có lưu cả bản gốc **27/27 đạt** và bước thêm test trước sửa **27 đạt, 1 trượt** tại `evidence/`.

Để tái chạy toàn bộ luồng trình duyệt và test/scanner bằng hai commit gốc, trên Windows có Chrome và `tar`:

```powershell
node scripts/verify-incident.mjs replay
```

Lệnh này ghi lại bằng chứng 00–13, tạo CSDL tạm độc lập và giữ nguyên dữ liệu ứng dụng hiện có. Nhật ký `ai-log.md` ghi lượt giao agent thực tế; chế độ replay dùng các commit đã ghi để tái chạy, không thay thế lịch sử giao việc.

## Chạy web thủ công

```powershell
npm run server
```

Mở terminal thứ hai trong cùng thư mục:

```powershell
npm run dev
```

Web ở cổng `5190`, API ở `5191`. Dữ liệu mặc định lưu tại `server/data.db`, hoặc chọn SQLite riêng bằng biến `DB_PATH` trước khi khởi động server. Không xóa dữ liệu cũ để tạo kết quả scanner sạch.

Muốn rà dữ liệu của ứng dụng đang dùng:

```powershell
node scripts/find-overlaps.js
```

Nếu dùng `DB_PATH` tùy chỉnh cho server, đặt cùng biến đó khi chạy scanner. Phải đọc số cặp được in ra, vì mã thoát `0` không đồng nghĩa không có lịch trùng. Bản sửa không tự giải quyết cặp trùng cũ; xem [bàn giao lễ tân](docs/front-desk-note.md).

## Nộp lại

Sau khi đồng bộ, kiểm tra repo có mã nguồn, `answers.md`, `ai-log.md`, `evidence/` và ghi chú lễ tân ngay trong repo. Không đưa `node_modules`, `.env`, khóa API hay dữ liệu SQLite lên GitHub.

```powershell
git status
git log --oneline -4
git push origin main
```

Giữ repository Public và nộp lại link repo trên LMS trước **07:00 ngày 31/12/2026, giờ Việt Nam**. Không nộp ZIP.
