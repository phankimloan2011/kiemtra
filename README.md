# KIỂM TRA – GitHub Pages + Google Drive

## Cách hoạt động
```
Học sinh / giáo viên ──► GitHub Pages (chỉ chứa giao diện, KHÔNG chứa đề, đáp án hay mật khẩu)
                              │  gọi API
                              ▼
                 Google Apps Script (chạy bằng tài khoản Google của bạn)
                              │  đọc/ghi
                              ▼
          Google Sheets "KIEMTRA_DULIEU" trong Google Drive của bạn
          (bảng Exams = đề thi, Attempts = bài làm, Settings = cài đặt chung)
```
GitHub Pages không chạy được máy chủ, nên việc **chấm điểm** và **ghi dữ liệu** do Apps Script đảm nhiệm. Đáp án chỉ nằm trong Google Sheets của bạn và chỉ được gửi xuống học sinh sau khi nộp bài (chế độ Bài thi).

## Bước 1. Tạo máy chủ trên Google (khoảng 10 phút)
1. Vào https://script.google.com, đăng nhập tài khoản Google sẽ **sở hữu dữ liệu**, bấm **Dự án mới**.
2. Xóa nội dung trong tệp `Code.gs`, dán toàn bộ nội dung tệp `apps-script/Code.gs` của bộ mã này.
3. Bấm biểu tượng bánh răng **Cài đặt dự án** → bật **Hiển thị tệp kê khai "appsscript.json"** → mở tệp `appsscript.json` ở danh sách bên trái, dán nội dung `apps-script/appsscript.json`.
4. Vẫn ở **Cài đặt dự án** → mục **Thuộc tính tập lệnh** → **Thêm thuộc tính**: tên `TEACHER_PASSWORD`, giá trị là mật khẩu giáo viên (dài, khó đoán). Bấm Lưu.
5. Quay lại trình soạn thảo, chọn hàm **setup** ở thanh trên, bấm **Chạy**. Cấp quyền khi Google hỏi (nếu hiện "Google chưa xác minh ứng dụng": Nâng cao → Đi tới ... (không an toàn); đây là chính script của bạn). Xem **Nhật ký thực thi**: có dòng "Xong. Dữ liệu lưu tại: https://docs.google.com/spreadsheets/..." là thành công. File Google Sheets `KIEMTRA_DULIEU` đã xuất hiện trong Drive của bạn.
6. **Triển khai** → **Tùy chọn triển khai mới** → loại **Ứng dụng web**. Đặt: *Thực thi dưới dạng*: **Tôi**; *Người có quyền truy cập*: **Bất kỳ ai**. Bấm Triển khai và **sao chép URL ứng dụng web** (dạng `https://script.google.com/macros/s/.../exec`).

Tài khoản Google Workspace của trường có thể chặn "Bất kỳ ai". Khi đó nhờ quản trị viên cho phép, hoặc dùng tài khoản Gmail cá nhân.

## Bước 2. Đưa lên GitHub
1. Tạo kho (repository) mới trên GitHub. Kho **công khai** là được vì trong kho không có bí mật nào (mật khẩu nằm ở Google, đề thi nằm ở Drive). Kho riêng tư cần gói GitHub trả phí mới dùng được Pages.
2. Mở tệp `public/config.js`, thay chuỗi rỗng bằng URL ở bước 1:
   ```js
   var KT_API = 'https://script.google.com/macros/s/XXXXXXXX/exec';
   ```
3. Tải toàn bộ thư mục này lên kho (nhánh `main`).
4. Vào **Settings → Pages → Build and deployment → Source: GitHub Actions**. Đợi tab **Actions** chạy xong (khoảng 1 phút). Địa chỉ trang sẽ là `https://TEN-GITHUB.github.io/TEN-KHO/`.
5. **Không** tải lên GitHub bất kỳ file đề thi JSON nào chứa đáp án, và không dùng bản `index.html` ngoại tuyến có nhúng đề (nó chứa đáp án).

## Bước 3. Dùng lần đầu
1. Mở `https://.../teacher.html` (hoặc bấm nút Admin ở trang chủ), đăng nhập bằng mật khẩu đã đặt.
2. Tab **Cài đặt chung**: nhập tiêu đề, dòng giới thiệu, tên trường.
3. Tab **Đề thi**: chọn file JSON ngân hàng câu hỏi để nhập (hoặc "Tạo đề trống"), bấm **Công bố**.
4. Mở trang chủ bằng điện thoại, làm thử một bài. Quay lại tab **Kết quả** xem bài vừa nộp, rồi mở Google Sheets để thấy dữ liệu trong Drive.

## Cập nhật
- **Giao diện:** sửa tệp trong `public/`, đẩy lên GitHub, Actions tự cập nhật.
- **Mã Apps Script:** dán lại `Code.gs`, rồi **Triển khai → Quản lý bản triển khai → biểu tượng bút → Phiên bản: Mới → Triển khai**. Nếu bỏ bước này, Google vẫn chạy mã cũ. URL không đổi.
- Dữ liệu không bị ảnh hưởng khi cập nhật vì nằm trong Google Sheets.

### Ẩn hoặc hiện điểm cho học sinh
Ở tab **Đề thi**, mỗi đề thi có nút **Ẩn điểm / Hiện điểm** (hoặc ô tích trong màn hình Sửa đề). Khi ẩn, sau khi nộp bài học sinh chỉ thấy "Bạn đã hoàn thành bài thi". Máy chủ không gửi điểm, đáp án hay lời giải xuống máy học sinh, còn giáo viên vẫn xem đầy đủ ở tab Kết quả. Bật lại thì các bài nộp sau đó sẽ hiện điểm bình thường (bài đã nộp trong lúc ẩn không hiện lại cho học sinh đó). Đề ôn tập luôn hiện đáp án.

## Các dạng câu hỏi
| Dạng | Học sinh làm thế nào | Cách chấm |
|---|---|---|
| Trắc nghiệm | Bấm đáp án A, B, C, D | Đúng được trọn điểm |
| Trắc nghiệm hình ảnh | Bấm vào hình để chọn (tải hình cho từng phương án) | Như trắc nghiệm |
| Trắc nghiệm chọn nhiều đáp án | Bấm vào nhiều đáp án, bấm lại để bỏ chọn | Điểm = (số đáp án đúng đã chọn − số đáp án sai đã chọn) ÷ số đáp án đúng, không âm. Chọn đủ và đúng được trọn điểm |
| Ghép đôi (chữ hoặc hình) | Bấm một ô bên trái rồi bấm một ô bên phải để ghép thành cặp (hai ô cùng màu, cùng số); mỗi vế có thể là chữ, hình hoặc cả hai; cột phải được xáo trộn | Điểm tỉ lệ số cặp đúng |
| Sắp xếp thứ tự | Bấm ▲ ▼ để đổi chỗ rồi bấm "Chốt thứ tự" | Điểm tỉ lệ số mục đúng vị trí |
| Điền khuyết | Gõ vào ô ngay trong câu (soạn câu bằng ___ tại mỗi chỗ trống) | Mỗi chỗ trống có thể nhiều đáp án chấp nhận; bỏ qua hoa/thường và khoảng trắng thừa; điểm tỉ lệ số chỗ đúng |
| Đúng/Sai nhiều ý | Chọn Đúng/Sai cho từng ý | Điểm tỉ lệ số ý đúng |
| Trả lời ngắn | Gõ câu trả lời | So khớp với danh sách đáp án chấp nhận |
| Tự luận | Gõ bài làm | Không tự chấm, chờ giáo viên |

Ảnh minh họa của câu hỏi hiển thị lớn (mặc định rộng tối đa 520 px) và học sinh bấm vào hình để xem toàn màn hình; giáo viên chọn cỡ Nhỏ/Vừa/Lớn/Rất lớn cho từng câu. Ảnh tải lên được thu nhỏ còn tối đa 720 px; ảnh gốc quá nhỏ (ví dụ 150 px) sẽ bị mờ khi phóng to, nên hãy tải ảnh có độ phân giải tốt hơn.

**Mã vào thi:** mỗi đề có thể đặt một mã (3 đến 20 ký tự, chữ không dấu hoặc số; bấm "Tạo mã" để lấy mã ngẫu nhiên). Đề có mã thì học sinh bấm "Bắt đầu làm bài" sẽ phải nhập mã, nhập sai thì không vào được (hộp mã hiện lại để nhập lại). Mã được kiểm tra ở máy chủ, không viết trong trang web, không phân biệt chữ hoa thường và khoảng trắng; đoán sai nhiều lần sẽ bị khóa tạm vài phút. Danh sách đề của học sinh chỉ báo "đề có mã", không bao giờ hiện mã. Mã hiện ở cột "Mã thi" trong danh sách đề của giáo viên. Lưu ý: file JSON tải về của một đề (và bản sao lưu) có chứa mã, đừng chia sẻ cho học sinh.

**Ô chọn lớp của học sinh:** là hộp chọn theo khối lớp của đề đang chọn (đề khối 2 hiện 2.1 đến 2.8, khối 3 hiện 3.1 đến 3.8...). Giáo viên đặt khối lớp của đề trong Sửa đề (mục "Khối lớp"); nếu để trống, hệ thống nhận theo con số trong tên đề (ví dụ "Tin học 4 ..."), không nhận được thì hiện đủ các khối. Số lớp mỗi khối (mặc định 8, tối đa 20) chỉnh trong tab Cài đặt chung.

Đề mẫu đủ các dạng nằm trong thư mục `samples/` (nhập bằng nút "Chọn file JSON để nhập"). Quy tắc chia điểm từng phần là mặc định của hệ thống; hãy đối chiếu với hướng dẫn chấm của trường. Ảnh được tự thu nhỏ khi tải lên; máy chủ chỉ nhận ảnh PNG/JPEG/GIF/WebP/SVG nhúng trực tiếp. Giới hạn dung lượng một đề khi lưu trên Google Sheets khoảng 900.000 ký tự (trang Soạn đề hiện dung lượng hiện tại).

## Tốc độ
Mỗi lần gọi Google Apps Script mất khoảng 1 đến 3 giây, nên bộ mã giảm số lần gọi và che độ trễ:
- Một tab chỉ gọi **một** yêu cầu (trước đây 2 đến 3). Máy chủ chỉ đọc đúng các cột cần cho từng thao tác, không tải các ô dữ liệu lớn của bài làm.
- Danh sách đề công khai và cài đặt được lưu trong bộ nhớ đệm của Google, tự làm mới khi giáo viên sửa.
- Trang giáo viên hiện ngay dữ liệu đã tải trước đó khi chuyển tab, rồi cập nhật ngầm. Chi tiết đề và bảng kết quả của đề đầu tiên được tải sẵn.
- Trang học sinh hiện ngay danh sách đề lần trước (lưu trên máy), rồi làm mới ngầm.
- Lần đầu sau khi không dùng một lúc, Google khởi động lại máy chủ nên có thể chậm hơn vài giây. Trang tự "làm nóng" ngay khi mở.

### Báo cáo kết quả từng học sinh và tải cả lớp
Ở tab **Kết quả**, bấm **Xem** ở một bài nộp để mở báo cáo như trang kết quả học sinh nhìn thấy (điểm, đúng/chưa đúng/chưa trả lời, thời gian, tỉ lệ hoàn thành, từng câu kèm đáp án em chọn và đáp án đúng). Trong báo cáo: **Tải về** (một file .html độc lập, mở bằng trình duyệt nào cũng được, tên file là tên học sinh), **In / Lưu PDF**. Nút **📦 Tải kết quả ... (.zip)** tạo mỗi học sinh một file rồi nén cả lớp đang lọc thành một tệp .zip (chọn "Tất cả" thì mỗi lớp một thư mục; trùng tên thì thêm số thứ tự). File báo cáo được tạo ngay trên máy giáo viên từ dữ liệu trên máy chủ, tối đa 400 bài mỗi lần.

## Dữ liệu và minh chứng
- Mọi đề, bài làm (kèm bản chụp đề em đã làm, câu trả lời, điểm, giờ nộp) nằm trong Google Sheets của bạn. Mở **Tệp → Lịch sử phiên bản** để xem ai sửa gì, lúc nào, tiện cho việc làm minh chứng.
- **Giữ file Google Sheets ở chế độ riêng tư.** Bảng Exams chứa đáp án; ai có quyền xem Sheets là xem được đáp án.
- Sau mỗi kỳ thi: tab Kết quả → **Xuất CSV**, và tab Đề thi → **Sao lưu tất cả đề (JSON)**, rồi lưu vào thư mục riêng trong Drive. Có thể dùng **Tệp → Tải xuống → Microsoft Excel** ngay trên Google Sheets.
- Xóa đề sẽ xóa luôn bài làm của đề đó. Đừng bấm khi cần giữ.
- Đề và bài làm lớn: mỗi đề tối đa khoảng 900.000 ký tự (ảnh nhúng chiếm nhiều chỗ, nên dùng ảnh nhỏ).

## Giới hạn cần biết
- **Độ trễ:** mỗi thao tác 1 đến 3 giây, lần đầu sau thời gian dài không dùng có thể chậm hơn (khởi động nguội). Học sinh nên nộp bài rồi chờ màn hình kết quả.
- **Hạn mức của Google:** có giới hạn số lượt chạy đồng thời và tổng thời gian chạy mỗi ngày (khác nhau giữa Gmail cá nhân và Workspace). Lớp khoảng 40 em nộp cùng lúc thường ổn; nếu nộp lỗi, trang hiện nút **Gửi lại** và bài vẫn lưu trên máy em. Với nhiều lớp thi cùng lúc, nên chia ca. Hãy xem hạn mức hiện hành tại tài liệu "Quotas for Google Services" của Google.
- **Khóa đăng nhập:** Apps Script không biết địa chỉ IP, nên đăng nhập sai 8 lần (bất kể từ ai) sẽ khóa đăng nhập giáo viên 10 phút.
- **Chưa có tài khoản học sinh:** ai có địa chỉ trang đều làm được đề đang mở; tên và lớp do học sinh tự nhập. Nên chỉ công bố đề trong giờ thi và ẩn lại sau đó.
- Chưa có chống gian lận (chuyển tab, sao chép). Nên thi tại phòng máy có giám sát.
- Dữ liệu cá nhân (tên, lớp, bài làm) nằm trên Google Drive của người triển khai: hãy theo đúng quy định của trường về lưu trữ dữ liệu học sinh và xin sự đồng ý của phụ huynh khi cần.

## Kiểm thử
    npm install
    npm test
Kiểm tra logic chấm điểm, toàn bộ API của `Code.gs` (bằng bản giả lập Google Sheets) và chạy trang học sinh/giáo viên thật nối với bản giả lập đó. Các bài kiểm tra này **không** thay được việc thử trên Google thật sau khi triển khai (hạn mức, độ trễ, quyền truy cập, CORS).

## Cấu trúc
    public/            giao diện (đưa lên GitHub Pages): index.html, teacher.html, config.js
    apps-script/       Code.gs + appsscript.json (dán vào Google Apps Script)
    test/              kiểm thử
    .github/workflows/ tự động đưa public/ lên GitHub Pages
