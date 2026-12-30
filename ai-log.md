# Nhật ký giao việc

## 1. Lời giao đã dùng

| Lần | Lời giao (chép nguyên văn) | Agent trả về gì | Bạn kiểm thế nào |
|---|---|---|---|
| 1 | Làm lượt test trước khi sửa cho Bài 08 trong C:/Users/Admin/AppData/Local/Temp/s13-ex08-rHjZIC/agent. Đọc AGENTS.md và docs/incident.md. Bản gốc 51b24bd đã đạt 27/27 test; tôi vừa tái hiện bằng Chrome: lịch lẻ phòng Sen ngày 29/03/2027 09:00–10:00 trước, lịch lặp 3 tuần từ 22/03 sau thì cả hai trả 201, scanner tìm 1 cặp trùng; đảo thứ tự thì lịch lẻ trả 409 và không có cặp trùng. Chỉ thêm test hồi quy trong tests/booking.api.test.js theo test ở commit aa18748 của repo chính, dùng owner Minh và Hà; phải kiểm 409/partialConflict, conflictDates, availableDates, chưa ghi trước xác nhận và skipConflicts chỉ tạo 2 tuần trống. Chưa sửa server, chưa commit. Trả nguyên nhân và các tệp đã đổi, rồi đợi tôi chạy test trượt trước khi giao sửa. | Agent `/root/ex08_regression` thêm đúng 66 dòng test, chỉ đổi `tests/booking.api.test.js`, chưa sửa server. Chỉ ra việc truy vấn nhầm ngày bắt đầu ở mọi tuần. | Agent chính chạy `npm test`: 28 test, 27 đạt và 1 trượt đúng `201 !== 409`. Đối chiếu kịch bản và nguyên nhân trước khi giao sửa. Log: `evidence/05-red-test.txt`. |
| 2 | Đã chạy npm test trên thư mục agent: 28 test, 27 đạt, 1 trượt đúng assertion 201 !== 409 (evidence/05-red-test.txt). Nguyên nhân đã xác nhận là nhánh lặp dùng date thay vì candidateDate. Bây giờ chỉ sửa đúng đối số đó trong server/index.js, giữ test vừa thêm và các tệp khác nguyên trạng để khớp bản e2d754c. Không chạy test hoặc commit; tôi sẽ chạy kiểm chứng toàn bộ và giữ nguyên hai commit test/fix có sẵn trong lịch sử repo. Trả kết quả và rủi ro dữ liệu cũ. | Agent đổi đúng `date → candidateDate`, không sửa test; báo mã khớp commit sửa cũ. Nêu rõ cặp trùng đã có vẫn còn và cần thỏa thuận với hai nhóm. | Agent chính chạy được 28/28 test tại bản agent và bản nộp. Kiểm tra nguồn khớp bản đã sửa, thử lại cả hai thứ tự trên Chrome, thử hủy/xác nhận modal, scanner trên dữ liệu sạch báo 0 và dữ liệu cũ vẫn 1. Dữ liệu hiện có được rà qua snapshot, giữ nguyên nguồn. Xem `answers.md` và `evidence/06` đến `14`. |

## 2. Một chỗ agent làm lệch hoặc làm thiếu

- Lệch gì: Lần nộp cũ thiếu toàn bộ `answers.md`, `ai-log.md` và `evidence/`, nên không có phần phân tích, tái hiện và bàn giao lễ tân để chấm. Lượt agent mới không phát hiện sửa ngoài phạm vi; test và bản sửa khớp hai commit cũ.
- Phát hiện bằng cách nào: Đối chiếu nhận xét 29/100 của giảng viên do người học cung cấp, danh sách tệp và lịch sử Git. Kiểm chứng riêng bản lỗi trên web, chạy scanner, thử thứ tự ngược, chạy test trượt rồi mới cho agent sửa. Đối chiếu tất cả tệp gốc sau sửa với bản đã nộp.
- Đã xử lý và kiểm lại ra sao: Bổ sung tài liệu, bảng trước/sau, nhật ký chép từ mẫu, ảnh Chrome và log lệnh thực tế; viết ghi chú lễ tân chỉ rõ lịch #4 của Minh và #6 của Hà còn trùng. Chạy lại 28 test đạt, kiểm tra modal và scanner trên dữ liệu mới lẫn dữ liệu cũ. Giữ hai commit test/fix riêng và thêm commit hồ sơ nộp lại; không xóa lịch hoặc viết lại lịch sử.

## 3. Nguồn mẫu và giới hạn ghi nhận

Tệp này được chép từ `templates/ai-log.md` của gói rồi điền, giữ hai mục của mẫu. Đây là nhật ký giao việc thực tế ngày **30/12/2026** phục vụ nộp lại, không tái dựng lời giao của phiên cũ.

Agent chính điều khiển trình duyệt và chạy lệnh; agent được giao thêm test trước, chờ kết quả trượt rồi mới sửa server. Hai commit kỹ thuật gốc đã có, nên lượt kiểm chứng diễn ra trong thư mục tạm và giữ nguyên lịch sử repo. UI cố định người đặt là Nam; tiêu đề phân biệt kịch bản Minh/Hà và test API dùng đúng hai người đặt. Chi tiết giới hạn này cùng request/response thật được ghi trong `answers.md` và các JSON bằng chứng.
