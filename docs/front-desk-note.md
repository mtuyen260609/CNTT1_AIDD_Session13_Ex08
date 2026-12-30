# Bàn giao lễ tân — lịch trùng phòng Sen

Rà dữ liệu trên máy ngày **30/12/2026** phát hiện **1 cặp trùng ngày 29/03/2027, 09:00–10:00 tại phòng Sen**:

| ID | Người đặt | Nội dung | Trạng thái |
|---|---|---|---|
| 4 | Minh | Họp nhóm anh Minh | Đã đặt |
| 6 | Hà | Họp lặp chị Hà — buổi ngày 29/03 | Đã đặt |

Bản sửa ngăn nhánh đặt lịch lặp bỏ sót tuần đã có người đặt. Bản sửa **không tự xóa, hủy hoặc đổi giờ các lịch cũ**: cặp trùng trên vẫn cần được giải quyết. Đây là dữ liệu được giữ lại để xử lý, không nên xóa CSDL để làm hết cảnh báo.

Lễ tân liên hệ Minh và Hà, thống nhất chuyển một nhóm sang phòng/giờ khác hoặc hủy một buổi sau khi người đặt đồng ý. Lịch #6 thuộc chuỗi, nên chỉ xử lý buổi 29/03 nếu các tuần khác không thay đổi; không chọn phạm vi các buổi tiếp theo. Ghi lại thỏa thuận và cập nhật lịch, giữ dấu vết thay vì xóa dòng.

Sau xử lý, chạy lại `node scripts/find-overlaps.js` trên đúng CSDL và kiểm tra cặp 4/6 không còn chồng giờ; rà các cặp khác nếu có. Gửi thông tin lịch đã thống nhất cho hai nhóm. Trong phiên làm bài này chưa tự thực hiện thay đổi dữ liệu của họ.

Bằng chứng: [scanner dữ liệu hiện có](../evidence/14-existing-data-overlaps.txt), [dữ liệu và hash không đổi](../evidence/14-existing-data-audit.json), [kiểm tra dữ liệu cũ với server mới](../evidence/08-legacy-overlaps-after-fix.txt).
