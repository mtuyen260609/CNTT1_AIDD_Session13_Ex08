# S13 — Bài 08: Hai nhóm cùng đến một phòng

## 1. Vấn đề và phạm vi nộp lại

Theo [docs/incident.md](docs/incident.md), Minh đặt lịch lẻ phòng Sen ngày **29/03/2027 lúc 09:00**, sau đó Hà đặt lịch lặp từ **22/03/2027** nhưng web không hỏi về tuần trùng. Hai lịch vẫn có trạng thái đã đặt.

Mã sửa và test đã tồn tại trong hai commit riêng của lần nộp trước. Bản nộp lại giữ các commit đó, thực hiện lại quy trình kiểm chứng trên nguồn gốc và bổ sung hồ sơ còn thiếu: tài liệu này, nhật ký giao agent, ảnh/chép kết quả lệnh và ghi chú lễ tân. Bằng chứng được tạo mới ngày **30/12/2026**, không suy đoán đầu ra lệnh của phiên cũ. Dấu thời gian kết thúc bằng `Z` trong JSON/log là UTC; giờ Việt Nam bằng UTC cộng 7 giờ.

## 2. Tái hiện trên web và đổi thứ tự

Nguồn trước sửa là commit `51b24bd`, xuất bằng Git vào thư mục tạm. Build giao diện thật và điều khiển Chrome headless bằng Chrome DevTools Protocol; không dùng giao diện giả hay mock API. Mỗi thứ tự dùng một SQLite riêng, cùng seed ban đầu, nên không ảnh hưởng lẫn nhau hoặc làm thay đổi dữ liệu gốc.

Chọn phòng Sen (`roomId=1`), giờ **09:00–10:00** và **3 tuần** để tái hiện: `22/03`, `29/03`, `05/04/2027`. Lời kể chỉ nêu giờ bắt đầu; giờ kết thúc và số tuần ở đây là dữ liệu thử cụ thể để kiểm tra tuần thứ hai.

1. Trên màn hình **Đặt phòng**, tạo lịch lẻ ngày **29/03/2027**, nội dung `Minh - Lịch lẻ 29/03`; bấm **Đặt phòng** và nhận thành công.
2. Vẫn phòng Sen, đổi ngày thành **22/03/2027**, nội dung `Hà - Họp lặp thứ Hai`, bật **Lặp hằng tuần**, chọn **3 tuần**; bấm **Đặt phòng**. Bản cũ báo đặt cả 3 buổi, không hiện modal dù tuần 29/03 đã có lịch.
3. Chạy `node scripts/find-overlaps.js` với `DB_PATH` trỏ vào đúng SQLite của lượt thử: phát hiện **1 cặp trùng**, ID `4` và `6` ngày `2027-03-29`.
4. Trên SQLite mới, đổi thứ tự: đặt chuỗi 3 tuần trước, rồi đặt lịch lẻ ngày 29/03. Chuỗi thành công nhưng lịch lẻ bị từ chối `409`; scanner báo **0 cặp trùng**.

Giao diện gốc không có ô nhập người đặt và luôn gửi `owner=Nam`. Vì vậy lượt trình duyệt dùng nội dung để phân biệt hai bước Minh/Hà; nhật ký mạng ghi trung thực `owner=Nam`. Test API hồi quy độc lập dùng đúng `owner=Minh` và `owner=Hà`. Không sửa giao diện hoặc giả vờ đã đăng nhập bằng hai tài khoản.

| Phiên bản | Thứ tự | HTTP bước 1 → bước 2 | Kết quả web | Cặp trùng | Bằng chứng |
|---|---|---|---|---|---|
| Trước sửa | Lẻ 29/03 → lặp từ 22/03 | `201 → 201` | Không hỏi, đặt 3 buổi | **1** | [Ảnh](evidence/03-before-single-first.png), [request/response](evidence/03-before-single-first.json), [scanner](evidence/03-before-single-first-overlaps.txt) |
| Trước sửa | Lặp từ 22/03 → lẻ 29/03 | `201 → 409` | Báo phòng đã có người đặt | **0** | [Ảnh](evidence/04-before-recurring-first.png), [request/response](evidence/04-before-recurring-first.json), [scanner](evidence/04-before-recurring-first-overlaps.txt) |
| Sau sửa | Lẻ 29/03 → lặp từ 22/03 | `201 → 409`; xác nhận sau đó `201` | Modal liệt kê 29/03, còn 2 tuần trống; đồng ý mới đặt 2 buổi | **0** | [Modal](evidence/09-after-single-first.png), [request/response](evidence/09-after-single-first.json), [scanner](evidence/09-after-single-first-overlaps.txt) |
| Sau sửa | Lặp từ 22/03 → lẻ 29/03 | `201 → 409` | Lịch lẻ bị chặn | **0** | [Ảnh](evidence/10-after-recurring-first.png), [request/response](evidence/10-after-recurring-first.json), [scanner](evidence/10-after-recurring-first-overlaps.txt) |

Đổi thứ tự cho thấy nhánh lịch lẻ kiểm tra được ngày 29/03; điểm nghi tập trung vào kiểm tra các tuần sau của nhánh lịch lặp, không phải web không gửi lịch hoặc SQL không nhận ra chồng giờ nói chung.

## 3. Giao agent: test trượt, xác nhận nguyên nhân, rồi sửa

Agent `/root/ex08_regression` làm trên bản gốc trong thư mục tạm, không ghi đè dự án đang nộp. Hai lời giao nguyên văn có tại [ai-log.md](ai-log.md).

| Giai đoạn | Thao tác và kết quả | Bằng chứng |
|---|---|---|
| Trước thêm test | `npm test` trên bản gốc: **27/27 đạt**, khớp bối cảnh test vẫn xanh | [02-baseline-test.txt](evidence/02-baseline-test.txt) |
| Test trước sửa | Agent thêm test hồi quy đúng kịch bản Minh/Hà; chưa sửa server. Chạy `npm test`: **27 đạt, 1 trượt**; `expected: 409`, `actual: 201` | [05-red-test.txt](evidence/05-red-test.txt) |
| Xác nhận nguyên nhân | Vòng lặp dùng ngày bắt đầu `date` cho mọi lần truy vấn, thay vì `candidateDate` | Phân tích bên dưới và [diff sửa](evidence/13-fix-commit.txt) |
| Sửa sau khi thấy test trượt | Giao agent đổi đúng đối số `date → candidateDate`, không đổi test để làm xanh | [ai-log.md](ai-log.md) |
| Kiểm tra sau sửa | `npm test` trên bản agent: **28/28 đạt** | [06-agent-green-test.txt](evidence/06-agent-green-test.txt) |
| Đối chiếu với bản nộp | Tất cả tệp có trong commit sửa gốc khớp bản agent sau chuẩn hóa CRLF/LF; chạy test trực tiếp ở bản nộp cũng **28/28 đạt** | [07-integrity.txt](evidence/07-integrity.txt), [11-final-test.txt](evidence/11-final-test.txt) |

Test hồi quy dùng lịch lẻ ngày `2027-03-29` của Minh và chuỗi 3 tuần từ `2027-03-22` của Hà. Test kiểm tra `409` cùng `partialConflict: true`, `conflictDates: ['2027-03-29']` và `availableDates: ['2027-03-22', '2027-04-05']`. Trước xác nhận, không có lịch mới của chuỗi Hà. Gửi lại với `skipConflicts: true` chỉ tạo đúng hai ngày còn trống.

## 4. Nguyên nhân và bản sửa

Trước sửa, trong vòng lặp `for (const candidateDate of candidateDates)`, server gọi:

```js
clashStmt.get(roomId, date, endTime, startTime)
```

`date` luôn là ngày bắt đầu `2027-03-22`. Vì ngày này trống, cả ba tuần đều bị xếp vào danh sách có thể đặt, kể cả `29/03`. Khi đảo thứ tự, nhánh lịch lẻ dùng chính ngày `29/03` nên phát hiện lịch đã tồn tại và chặn đúng.

Bản sửa dùng ngày đang xét:

```js
clashStmt.get(roomId, candidateDate, endTime, startTime)
```

SQL vẫn kiểm tra cùng phòng, cùng ngày, trạng thái `booked` và hai khoảng giao nhau bằng `start_time < endTime`, `end_time > startTime`. Sau khi phân loại đúng từng tuần, nhánh `partialConflict` sẵn có trả `409` trước khi ghi dữ liệu. Modal của web cũng đã có sẵn: API trả đúng thông tin thì web mới hỏi người dùng. Bản sửa không cần đổi giao diện.

Đã kiểm tra trên trình duyệt cả hai lựa chọn của modal:

| Thao tác | Kết quả đã kiểm | Bằng chứng |
|---|---|---|
| Chưa xác nhận | Chuỗi Hà chưa có dòng mới; 29/03 nằm trong danh sách trùng | [Dữ liệu và các assertion](evidence/09-after-single-first.json) |
| **Hủy thao tác** | Modal đóng; không có POST bổ sung; dữ liệu giữ nguyên | [Ảnh sau hủy](evidence/09-after-single-first-cancel.png), cùng JSON ở trên |
| **Đặt các tuần còn trống** | POST mới có `skipConflicts: true`, chỉ tạo 22/03 và 05/04; không thêm lịch 29/03 | [Ảnh sau xác nhận](evidence/09-after-single-first-confirmed.png), cùng JSON ở trên |

## 5. Hai commit riêng

Giữ nguyên lịch sử của bài đã nộp; không gộp test và sửa vào một commit, không viết lại lịch sử:

| Commit | Nội dung | Phạm vi | Bằng chứng |
|---|---|---|---|
| `51b24bd0a75ef5fd71e3492f7b60c34d77f2ba3d` | `chore: starting point` | Bản lỗi, 27 test đạt | [Nguồn kiểm chứng](evidence/01-setup.json) |
| `aa18748e4406a8c9c3e2e5fccbc42ef128705b7e` | `test: reproduce recurring booking overlap on subsequent weeks` | Thêm 66 dòng trong `tests/booking.api.test.js`; chưa sửa server | [12-test-commit.txt](evidence/12-test-commit.txt) |
| `e2d754c84b27bff12b3c867c97dbf17b13a36d23` | `fix: check each candidateDate for recurring booking conflicts` | Đổi một đối số trong `server/index.js` | [13-fix-commit.txt](evidence/13-fix-commit.txt) |

Commit nộp lại bổ sung tài liệu, evidence và công cụ tái chạy; không thay đổi mã ứng dụng hoặc test hồi quy đã được chấm đúng.

## 6. Rà dữ liệu bị ảnh hưởng và bàn giao lễ tân

Phân biệt rõ dữ liệu cũ và dữ liệu được tạo sau sửa:

| Nguồn dữ liệu | Kết quả scanner | Ý nghĩa / bằng chứng |
|---|---|---|
| CSDL tái hiện trước sửa | **1 cặp**, ID 4/6, phòng Sen, 29/03/2027, 09:00–10:00 | [03-before-single-first-overlaps.txt](evidence/03-before-single-first-overlaps.txt) |
| Chính CSDL đó khi khởi động server đã sửa | **Vẫn 1 cặp**; toàn bộ dòng và SHA-256 không đổi | [08-legacy-overlaps-after-fix.txt](evidence/08-legacy-overlaps-after-fix.txt), [08-legacy-preservation.json](evidence/08-legacy-preservation.json) |
| CSDL sạch, làm lại sự cố sau sửa và đồng ý đặt hai tuần trống | **0 cặp** | [09-after-single-first-overlaps.txt](evidence/09-after-single-first-overlaps.txt) |
| Dữ liệu `server/data.db` đã có trên máy | **1 cặp**: lịch **#4 của Minh** và **#6 của Hà**, cùng 29/03/2027, 09:00–10:00 | [14-existing-data-overlaps.txt](evidence/14-existing-data-overlaps.txt), [14-existing-data-audit.json](evidence/14-existing-data-audit.json) |

Dữ liệu hiện có gồm 7 lịch. Đã mở nguồn ở chế độ chỉ đọc, tạo snapshot nhất quán bằng SQLite backup rồi chạy script gốc trên snapshot. SHA-256 của nguồn trước/sau giống nhau, không chỉnh sửa hay xóa lịch. ID 4 là `Họp nhóm anh Minh`, ID 6 là buổi `29/03` của chuỗi `Họp lặp chị Hà`. Những ID trong các CSDL thử là phạm vi riêng; cặp 4/6 của dữ liệu thật tại máy cũng đã được kiểm tra riêng, không suy ra từ CSDL thử.

**Gửi lễ tân:** Bản sửa chặn tạo thêm lịch trùng theo kịch bản đã kiểm chứng; nó **không tự làm mất cặp trùng cũ**. Cần liên hệ Minh và Hà để thống nhất đổi phòng, đổi giờ hoặc hủy đúng một buổi sau khi họ đồng ý. Lịch #6 thuộc chuỗi: nếu chỉ xử lý ngày 29/03 thì chọn một buổi, không tác động cả các tuần sau. Giữ dấu vết, không xóa lịch hay xóa CSDL. Sau xử lý chạy lại scanner và kiểm tra hai nhóm đã nhận lịch cập nhật. Xem bản bàn giao ngắn tại [docs/front-desk-note.md](docs/front-desk-note.md).

Scanner trả mã thoát `0` cả khi tìm thấy cặp trùng; phải đọc dòng `N overlapping pair(s)`. **1 cặp trên dữ liệu cũ** là kết quả rà cần xử lý, không mâu thuẫn với **0 cặp trên luồng đặt mới đã sửa**.

## 7. Cách kiểm tra lại và đối chiếu bàn giao

Tại gốc repo:

```powershell
npm ci
npm test
npm run build
git show --stat aa18748
git show --stat e2d754c
```

Muốn tái chạy các bước trình duyệt, test trượt rồi xanh và scanner trên các CSDL riêng:

```powershell
node scripts/verify-incident.mjs replay
```

Công cụ dùng Node.js ≥22.13, Git, `tar` và Chrome trên Windows. Có thể chỉ định trình duyệt Chromium khác qua `CHROME_PATH`. Lệnh `replay` đọc hai commit đã ghi trong lịch sử để tái hiện quy trình, không tạo ra một lượt giao agent mới. Công cụ ghi lại evidence đánh số 00–13 và tạo CSDL trong thư mục tạm; không đổi `server/data.db`. Bản rà 14 lưu kết quả dữ liệu hiện có ở máy khi nộp lại; CSDL đó không được đưa lên GitHub, nên clone mới không chứa dữ liệu lịch cũ.

| Yêu cầu đề | Sản phẩm đã có |
|---|---|
| Đọc hồ sơ và tái hiện hai bước trên web | Mục 2, ảnh và log mạng thật trước sửa |
| Chạy `find-overlaps.js` trước và sau | Bảng mục 6, các tệp `*-overlaps.txt` |
| Đổi thứ tự và thu hẹp chỗ nghi | Bảng bốn lượt, giải thích nguyên nhân |
| Agent: test trượt, nguyên nhân, rồi sửa | `ai-log.md`, log 05/06, giữ hai commit test/fix riêng |
| Hỏi trước khi đặt các tuần còn lại | Ảnh modal, kiểm tra hủy và xác nhận, HTTP 409/201 |
| Không tự xóa lịch; rà dữ liệu đã ảnh hưởng | Dữ liệu cũ còn nguyên; phát hiện #4/#6; hướng dẫn lễ tân |
| Mã, tài liệu và bảng | Mã ứng dụng, test, `README.md` và `answers.md` |
| Nhật ký chép từ mẫu | `ai-log.md`, điền theo `templates/ai-log.md` |
| Bằng chứng | Thư mục `evidence/`: PNG, JSON và đầu ra lệnh |
| Repository có quyền xem | Đồng bộ lên repo đã nộp, kiểm tra Public và nộp lại trên LMS theo README |
