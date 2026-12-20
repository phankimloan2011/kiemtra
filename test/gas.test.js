// Kiểm thử Code.gs bằng bản giả lập các dịch vụ Google (Sheets, Properties, Cache, Lock, Utilities).
// Lưu ý: kiểm tra LOGIC; hạn mức, độ trễ và CORS thật chỉ kiểm được sau khi triển khai lên Google.
const assert = require('assert'), vm = require('vm'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { ctx, call, docs, code, reads, props } = require('./gas-mock');
const html = fs.readFileSync(path.join(__dirname, '../public/index.html'), 'utf8');
const core = s => s.slice(s.indexOf('/*CORE*/'), s.indexOf('/*ENDCORE*/'));
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
ok(core(code) === core(html), 'lõi chấm điểm trong Code.gs trùng với trang web');

(function main() {
  ctx.setup(); ok(docs.doc1.getSheets().map(s => s.name).join() === 'Exams,Attempts,Settings', 'tạo đủ 3 bảng trong Google Sheets');
  // Đăng nhập
  ok(call('GET', '/api/teacher/exams').status === 401, 'API giáo viên cần đăng nhập');
  ok(call('GET', '/api/teacher/exams', {}, '999999999999999.giamao').status === 401, 'token giả bị từ chối');
  ok(call('POST', '/api/teacher/login', { password: 'sai' }).status === 401, 'sai mật khẩu');
  const tok = call('POST', '/api/teacher/login', { password: 'mat-khau-thu-nghiem' }).data.token; ok(tok, 'đăng nhập đúng');
  ok(!code.includes('mat-khau-thu-nghiem'), 'mật khẩu không nằm trong mã');
  const T = (m, p, b) => call(m, p, b, tok);
  // Đề: có ảnh lớn để thử chia ô
  const big = 'data:image/png;base64,' + 'A'.repeat(60000);
  const mc = (id, c, t, o = 3) => ({ id, question_type: 'multiple_choice', points: .5, content: 'Câu ' + id, topic: t, difficulty_level: 'Mức 1', correct_answer: c, options: 'ABCD'.slice(0, o).split('').map(l => ({ label: l, text: 'Đáp án ' + l + ' của ' + id })) });
  const exam = { id: 'e1', title: 'Đề thử', duration_min: 15, kind: 'exam', questions: [Object.assign(mc('q1', 'A', 'Bài 1: Thông tin'), { media: [{ data_uri: big }] }), mc('q2', 'B', 'Bài 2: Xử lí'), mc('q3', 'C', 'Bài 3 & 4: Vận dụng'), mc('q4', 'D', 'Bài 4: Mắt', 4),
    { id: 'q5', question_type: 'short_answer', points: 1, content: '1+2,5?', accepted_answers: ['3,5', '3.5'], topic: 'Bài 1: Thông tin', difficulty_level: 'Mức 2' },
    { id: 'q6', question_type: 'fill_blank', points: 1, content: 'Điền', blanks: [['máy tính'], ['chuột']], topic: 'Bài 3: Phần cứng', difficulty_level: 'Mức 2' },
    { id: 'q7', question_type: 'true_false', points: 1, content: 'Đúng sai', statements: [{ text: 'a', correct: true }, { text: 'b', correct: false }], topic: 'Bài 2: Xử lí', difficulty_level: 'Mức 2' },
    { id: 'q8', question_type: 'essay', points: 2, content: 'Tự luận', topic: 'Bài 2: Xử lí', difficulty_level: 'Mức 3' }] };
  ok(T('POST', '/api/teacher/import', exam).data.id === 'e1', 'nhập đề');
  ok(docs.doc1.getSheets()[0].rows[1].slice(3, 23).filter(Boolean).length === 2, 'đề >45.000 ký tự được chia thành 2 ô');
  ok(T('POST', '/api/teacher/import', { title: 'x', duration_min: 5, questions: [] }).status === 400, 'từ chối đề rỗng');
  const bad = JSON.parse(JSON.stringify(exam)); bad.questions[1].correct_answer = 'Z'; ok(T('PUT', '/api/teacher/exams/e1', bad).status === 400, 'từ chối đáp án không tồn tại');
  // Học sinh
  const L = call('GET', '/api/exams').data; ok(L.length === 1 && L[0].kind === 'exam' && L[0].count === 8, 'danh sách đề công khai');
  ok(call('GET', '/api/exams/e1/practice').status === 403, 'đề thi không cho lấy bản có đáp án');
  ok(call('POST', '/api/exams/e1/start', { name: 'A' }).status === 400, 'thiếu lớp');
  ok(call('POST', '/api/exams/e1/start', { name: 'A', class: '<x>' }).status === 400, 'lớp có ký tự lạ');
  ok(call('POST', '/api/exams/e1/start', { name: ' ', class: '3.1' }).status === 400, 'thiếu tên');
  const st = call('POST', '/api/exams/e1/start', { name: 'HS thử <b>1', class: '3.10' });
  const raw = JSON.stringify(st); ok(st.status === 200 && !/correct_answer|accepted_answers|"correct":/.test(raw), 'không gửi đáp án xuống học sinh');
  ok(st.data.questions[0].media[0].data_uri.length > 60000, 'ảnh vẫn đến học sinh');
  const att = docs.doc1.getSheets()[1].rows[1]; ok(att[2] === 'HS thử b1' && att[3] === '3.10', 'tên làm sạch, lớp 3.10 giữ nguyên');
  // Chấm: q1 đúng, q2 sai, q3 bỏ, q4 đúng, q5 đúng, q6 nửa, q7 đúng, q8 tự luận
  const ans = { q1: 'B', q2: 'C', q4: 'D', q5: '3.5', q6: ['Máy  tính', 'sai'], q7: { 0: true, 1: false }, q8: 'bài viết', FAKE: 'A' };
  ans.q1 = 'A'; ans.q2 = 'A'; ans.q2 = 'C'; // đổi đáp án nhiều lần: chỉ lấy lần cuối
  const sub = call('POST', '/api/attempts/' + st.data.attempt + '/submit', { answers: ans }), r = sub.data.result;
  ok(r.pts === 3.5 && r.max === 5 && r.right === 4 && r.wrong === 2 && r.blank === 1 && r.pending === 1, 'điểm 3,5/5: ' + JSON.stringify(r));
  ok(sub.data.questions[0].correct_answer === 'A' && sub.data.questions[0].media[0].data_uri.length > 60000, 'sau khi nộp có đáp án và ảnh');
  ok(call('POST', '/api/attempts/' + st.data.attempt + '/submit', { answers: { q1: 'B' } }).data.result.pts === 3.5, 'nộp lại không đổi điểm');
  ok(docs.doc1.getSheets()[1].rows[1][5] > 0, 'bài nộp được ghi vào Sheets');
  // Giáo viên xem
  const det = T('GET', '/api/teacher/attempts/' + st.data.attempt).data; ok(det.questions.length === 8 && det.answers.q5 === '3.5', 'xem chi tiết bài');
  const s1 = T('GET', '/api/teacher/stats?exam=e1').data; ok(s1.n === 1 && s1.avg_pct === 70, 'điểm trung bình 70%');
  ok(s1.per_question.find(q => q.id === 'q2').rate === 0 && s1.per_question.find(q => q.id === 'q1').rate === 100 && !s1.per_question.some(q => q.id === 'q8'), 'tỷ lệ đúng từng câu, loại tự luận');
  ok(s1.lessons.some(l => l.key === 'Bài 3'), 'thống kê theo chuyên đề'); ok(T('GET', '/api/teacher/stats?exam=e1&class=3.10').data.n === 1 && T('GET', '/api/teacher/stats?exam=e1&class=5A').data.n === 0, 'lọc theo lớp');
  const csv = T('GET', '/api/teacher/export.csv?exam=e1').csv; ok(csv.includes('Lớp') && csv.includes('3.10') && csv.includes('HS thử b1'), 'xuất CSV');
  ok(T('GET', '/api/teacher/export.csv?exam=e1&type=questions').csv.includes('Tỷ lệ đúng'), 'xuất CSV theo câu');
  // Đảo câu + đảo phương án + chọn 4 câu: nộp đúng theo nhãn của chính lượt thi thì đủ điểm
  const ex2 = T('GET', '/api/teacher/exams/e1').data; Object.assign(ex2, { shuffle_options: true, shuffle_questions: true, pick_count: 4 }); ex2.questions = ex2.questions.filter(q => q.question_type === 'multiple_choice');
  ok(T('PUT', '/api/teacher/exams/e1', ex2).status === 200, 'lưu cấu hình đảo');
  for (let k = 0; k < 12; k++) {
    const a = call('POST', '/api/exams/e1/start', { name: 'HS' + k, class: '3.1' }); ok(a.data.questions.length === 4 && a.data.questions.every(q => q.options.every((o, i) => o.label === 'ABCD'[i])), 'nhãn luôn theo thứ tự');
    const right = {}; T('GET', '/api/teacher/attempts/' + a.data.attempt).data.questions.forEach(q => right[q.id] = q.correct_answer);
    const res = call('POST', '/api/attempts/' + a.data.attempt + '/submit', { answers: right }).data.result; ok(res.pts === 2 && res.right === 4, 'đủ điểm sau khi đảo');
  }
  // Nộp muộn
  const lt = call('POST', '/api/exams/e1/start', { name: 'Muộn', class: '3.1' }); const arow = docs.doc1.getSheets()[1].rows.find(r => r[0] === lt.data.attempt); arow[4] = Date.now() - 3600e3;
  const late = call('POST', '/api/attempts/' + lt.data.attempt + '/submit', { answers: {} }).data.result; ok(late.late === true && late.secs <= 900, 'nộp muộn bị đánh dấu, thời gian bị giới hạn');
  // Loại đề, cài đặt, sao lưu, xóa dữ liệu
  const pr = JSON.parse(JSON.stringify(ex2)); pr.id = 'op1'; pr.kind = 'practice'; T('POST', '/api/teacher/import', pr);
  ok(call('GET', '/api/exams/op1/practice').data.questions[0].correct_answer, 'đề ôn tập trả đáp án'); ok(call('POST', '/api/exams/op1/start', { name: 'A', class: '3.1' }).status === 400, 'đề ôn tập không ghi kết quả');
  ok(call('PUT', '/api/teacher/settings', { title: 'x' }).status === 401, 'học sinh không sửa được cài đặt');
  T('PUT', '/api/teacher/settings', { title: 'THI HỌC KÌ', subtitle: 'Môn <b>Tin', school: 'Trường A' }); const cfg = call('GET', '/api/settings').data; ok(cfg.title === 'THI HỌC KÌ' && cfg.subtitle === 'Môn bTin' && cfg.school === 'Trường A', 'cài đặt chung');
  const bk = T('GET', '/api/teacher/backup').data; T('DELETE', '/api/teacher/exams/op1'); ok(T('GET', '/api/teacher/exams').data.length === 1, 'xóa đề');
  ok(T('POST', '/api/teacher/restore', bk).data.restored === 2 && T('GET', '/api/teacher/exams').data.length === 2, 'khôi phục từ sao lưu');
  ok(T('DELETE', '/api/teacher/attempts?name=' + encodeURIComponent('HS thử b1')).data.deleted === 1, 'xóa dữ liệu theo học sinh');
  ok(T('GET', '/api/teacher/info').data.data_file.includes('docs.google.com'), 'hiện nơi lưu dữ liệu (Google Sheets)');
  const before = T('GET', '/api/teacher/results?exam=e1').data.length; T('DELETE', '/api/teacher/exams/e1'); ok(before > 10 && T('GET', '/api/teacher/results?exam=e1').data.length === 0, 'xóa đề xóa luôn bài làm');
  // ---- Hiệu năng: gộp yêu cầu, bộ nhớ đệm, không đọc các ô dữ liệu lớn ----
  T('POST', '/api/teacher/import', Object.assign({}, exam, { id: 'e1', published: true })); // nạp lại đề (đề e1 đã bị xóa ở bước trước)
  const fresh = fn => { reads.length = 0; return fn(); };
  const boot = call('GET', '/api/bootstrap'); ok(boot.data.settings.title && boot.data.exams.length >= 0, 'trang học sinh: 1 yêu cầu lấy cả cài đặt và danh sách đề');
  fresh(() => call('GET', '/api/bootstrap')); ok(reads.length === 0, 'lần gọi lại lấy từ bộ nhớ đệm, không đọc Google Sheets');
  const e1 = T('GET', '/api/teacher/exams/e1').data; ok(e1, 'đề e1 còn');
  const pubOf = () => call('GET', '/api/bootstrap').data.exams.some(x => x.id === 'e1');
  ok(pubOf(), 'đề đang công bố hiện cho học sinh'); T('PUT', '/api/teacher/exams/e1', Object.assign({}, e1, { published: false })); ok(!pubOf(), 'ẩn đề: bộ nhớ đệm được làm mới ngay');
  T('PUT', '/api/teacher/exams/e1', Object.assign({}, e1, { published: true })); ok(pubOf(), 'công bố lại: hiện ngay');
  T('PUT', '/api/teacher/settings', { title: 'TIÊU ĐỀ MỚI', subtitle: '', school: '' }); ok(call('GET', '/api/bootstrap').data.settings.title === 'TIÊU ĐỀ MỚI', 'đổi cài đặt: bộ nhớ đệm được làm mới ngay');
  // một lượt làm bài để có dữ liệu
  const ps = call('POST', '/api/exams/e1/start', { name: 'P1', class: '3.1' }); call('POST', '/api/attempts/' + ps.data.attempt + '/submit', { answers: {} });
  const tb = fresh(() => T('GET', '/api/teacher/bootstrap')).data; ok(tb.exams.length >= 1 && tb.info.data_file && tb.settings.title, 'tab Đề thi: 1 yêu cầu gồm đề + nơi lưu + cài đặt');
  ok(!reads.some(x => x.s === 'Attempts' && x.c2 > 6), 'liệt kê đề chỉ đọc 6 cột đầu của bảng bài làm');
  const ov = fresh(() => T('GET', '/api/teacher/overview?exam=e1')).data; ok(ov.exam_id === 'e1' && ov.stats.n >= 1 && ov.results.length >= 1 && ov.exams.length >= 1, 'tab Kết quả: 1 yêu cầu gồm đề + thống kê + kết quả');
  ok(reads.filter(x => x.s === 'Attempts').length === 1 && !reads.some(x => x.s === 'Attempts' && x.c2 > 15), 'bảng bài làm đọc đúng 1 lần và không đọc các ô dữ liệu lớn');
  ok(T('GET', '/api/teacher/overview').data.exam_id === 'e1', 'không chỉ định đề: tự chọn đề đầu tiên');
  fresh(() => call('POST', '/api/exams/e1/start', { name: 'P2', class: '3.1' })); ok(!reads.some(x => x.s === 'Attempts' && x.nr > 1), 'bắt đầu làm bài không đọc bảng bài làm');
  const qa = call('POST', '/api/exams/e1/start', { name: 'P3', class: '3.1' }); fresh(() => call('POST', '/api/attempts/' + qa.data.attempt + '/submit', { answers: {} }));
  ok(reads.filter(x => x.s === 'Attempts' && x.nr > 1).every(x => x.c1 === 1 && x.c2 === 1), 'nộp bài chỉ quét cột id rồi đọc đúng 1 hàng');
  // Ẩn kết quả
  const hx = T('GET', '/api/teacher/exams/e1').data; hx.show_results = false; T('PUT', '/api/teacher/exams/e1', hx);
  ok(T('GET', '/api/teacher/exams').data.find(e => e.id === 'e1').show_results === false, 'danh sách đề báo đang ẩn điểm');
  const hs = call('POST', '/api/exams/e1/start', { name: 'Ẩn điểm', class: '3.1' }), hr = call('POST', '/api/attempts/' + hs.data.attempt + '/submit', { answers: { q1: 'A' } });
  ok(hr.data.result.hidden === true && hr.data.questions.length === 0 && !/correct_answer|"pts"|"right"/.test(JSON.stringify(hr)), 'ẩn kết quả: không có điểm, đáp án hay câu hỏi trong phản hồi');
  ok(call('POST', '/api/attempts/' + hs.data.attempt + '/submit', { answers: {} }).data.result.hidden === true, 'nộp lại vẫn ẩn');
  ok(T('GET', '/api/teacher/results?exam=e1').data.some(r => r.name === 'Ẩn điểm' && r.pts === .5), 'giáo viên vẫn thấy điểm của bài đó');
  hx.show_results = true; T('PUT', '/api/teacher/exams/e1', hx);
  const hs2 = call('POST', '/api/exams/e1/start', { name: 'Hiện điểm', class: '3.1' }); ok(call('POST', '/api/attempts/' + hs2.data.attempt + '/submit', { answers: {} }).data.result.pts === 0, 'bật lại: học sinh thấy kết quả');
  // ---- Nhiều dạng câu hỏi trên Google Sheets ----
  const sample = JSON.parse(fs.readFileSync(path.join(__dirname, '../samples/de-mau-cac-dang-cau-hoi.json'), 'utf8'));
  ok(T('POST', '/api/teacher/import', sample).status === 200, 'nhập đề mẫu nhiều dạng');
  const bi = JSON.parse(JSON.stringify(sample)); bi.id = 'bi'; bi.questions[0].options[0].image = 'javascript:alert(1)'; ok(T('POST', '/api/teacher/import', bi).status === 400, 'từ chối ảnh không hợp lệ');
  const bf = JSON.parse(JSON.stringify(sample)); bf.id = 'bf'; bf.questions[3].blanks = [['a']]; ok(T('POST', '/api/teacher/import', bf).status === 400, 'từ chối số ___ khác số chỗ trống');
  for (let rep = 0; rep < 6; rep++) {
    const sm = call('POST', '/api/exams/de-mau-cac-dang/start', { name: 'Mẫu' + rep, class: '3.1' }), raw2 = JSON.stringify(sm);
    ok(!/"pairs"|"items"|rights_order|items_order|"correct"|correct_answer|accepted_answers/.test(raw2), 'không lộ đáp án (ghép đôi, sắp xếp, điền khuyết)');
    ok(sm.data.questions[0].options.every(o => /^data:image\/svg/.test(o.image)), 'hình của phương án đến học sinh');
    const key = T('GET', '/api/teacher/attempts/' + sm.data.attempt).data.questions, A = {};
    ok(key[0].options.every(o => /^data:image\/svg/.test(o.image)), 'bản chụp đề (đã bỏ ảnh để nhẹ) được gắn lại hình khi xem');
    key.forEach(q => {
      if (q.id === 'mau-01') A[q.id] = q.correct_answer;
      if (q.id === 'mau-02') A[q.id] = q.pairs.map((x, i) => String(q.rights_order.indexOf(i)));
      if (q.id === 'mau-03') A[q.id] = q.items.map((_, k) => q.items_order.indexOf(k));
      if (q.id === 'mau-04') A[q.id] = ['Vào', ' ra '];
      if (q.id === 'mau-05') A[q.id] = { 0: true, 1: false };
      if (q.id === 'mau-06') A[q.id] = 'Máy  in'; if (q.id === 'mau-07') A[q.id] = q.correct_answer; if (q.id === 'mau-08') A[q.id] = 'bài viết';
      if (q.id === 'mau-09') A[q.id] = q.correct_answers; if (q.id === 'mau-10') A[q.id] = q.pairs.map((x, i) => String(q.rights_order.indexOf(i)));
    });
    ok(key.find(q => q.id === 'mau-10').pairs.every(x => x.left_image), 'ghép đôi hình: ảnh được gắn lại khi xem');
    const rowS = docs.doc1.getSheets()[1].rows.find(r => r[0] === sm.data.attempt); ok(!rowS.slice(15).join('').includes('data:image'), 'bản chụp bài làm không chứa ảnh (ghép đôi, phương án)');
    ok(sm.data.questions.find(q => q.id === 'mau-09').choose === 2 && sm.data.questions.find(q => q.id === 'mau-10').lefts_img.every(Boolean), 'dữ liệu gửi học sinh đúng dạng');
    const hình = key.find(q => q.id === 'mau-01'); ok(hình.options.find(o => o.label === hình.correct_answer).image === sample.questions[0].options[1].image, 'đảo phương án vẫn giữ đúng hình của đáp án đúng');
    const sb = call('POST', '/api/attempts/' + sm.data.attempt + '/submit', { answers: A }), rr = sb.data.result;
    ok(rr.pts === 10.5 && rr.max === 10.5 && rr.pending === 1 && rr.right === 9, 'đủ điểm mọi dạng: ' + JSON.stringify(rr));
    ok(sb.data.questions[0].options.every(o => o.image), 'kết quả trả về có hình');
  }
  // ---- Tải hàng loạt kết quả (cả lớp) ----
  ok(call('GET', '/api/teacher/attempts-bulk?exam=de-mau-cac-dang').status === 401, 'tải hàng loạt cần đăng nhập');
  const bulk = T('GET', '/api/teacher/attempts-bulk?exam=de-mau-cac-dang').data;
  ok(bulk.attempts.length >= 6 && bulk.exam.questions[0].options[0].image && bulk.attempts[0].answers && bulk.attempts[0].per && bulk.attempts[0].questions.length === 10, 'trả về các bài kèm đáp án, điểm từng câu và đề');
  ok(bulk.attempts.every(a => a.questions.every(q => !(q.options || []).some(o => o.image) && !(q.pairs || []).some(x => x.left_image || x.right_image) && !q.media)), 'bài làm đã bỏ ảnh (ảnh chỉ nằm trong đề, gửi một lần)');
  ok(bulk.attempts.every((a, i, arr) => !i || String(arr[i - 1].cls).localeCompare(String(a.cls)) < 0 || (String(arr[i - 1].cls) === String(a.cls) && String(arr[i - 1].name).localeCompare(String(a.name)) <= 0)), 'sắp xếp theo lớp rồi theo tên');
  ok(T('GET', '/api/teacher/attempts-bulk?exam=de-mau-cac-dang&class=9.9').data.attempts.length === 0 && T('GET', '/api/teacher/attempts-bulk?exam=de-mau-cac-dang&class=3.1').data.attempts.length === bulk.attempts.filter(a => a.cls === '3.1').length, 'lọc theo lớp');
  // đề nhiều ảnh (> 180.000 ký tự cũ) vẫn lưu được nhờ chia thành 20 ô; quá 900.000 thì báo lỗi rõ ràng
  const imgs = n => ({ id: 'anh', title: 'Đề nhiều ảnh', duration_min: 10, questions: [{ id: 'a1', question_type: 'multiple_choice', points: 1, content: 'Chọn hình', correct_answer: 'A', options: 'ABCD'.slice(0, n).split('').map(l => ({ label: l, text: '', image: 'data:image/jpeg;base64,' + l.repeat(60000) })) }] });
  ok(T('POST', '/api/teacher/import', imgs(4)).status === 200, 'đề 240.000 ký tự (4 ảnh lớn) lưu được');
  ok(call('GET', '/api/teacher/exams/anh').status === 401 && T('GET', '/api/teacher/exams/anh').data.questions[0].options[3].image.length > 60000, 'đọc lại đủ ảnh');
  const huge = imgs(4); huge.id = 'huge'; for (let i = 0; i < 4; i++) huge.questions.push(Object.assign(JSON.parse(JSON.stringify(huge.questions[0])), { id: 'x' + i })); ok(T('POST', '/api/teacher/import', huge).status === 400, 'đề quá lớn bị từ chối với thông báo rõ');
  const big2 = call('POST', '/api/exams/anh/start', { name: 'A', class: '3.1' }); ok(big2.status === 200 && big2.data.questions[0].options[0].image.length > 60000, 'học sinh nhận đủ ảnh');
  const rowsA = docs.doc1.getSheets()[1].rows.find(r => r[0] === big2.data.attempt); ok(rowsA.slice(15).join('').length < 4000, 'bản chụp bài làm không chứa ảnh (không tràn ô)');
  T('DELETE', '/api/teacher/exams/anh');
  // nâng cấp bảng Exams cũ (7 cột) lên 24 cột mà không mất đề
  const s0 = docs.doc1.getSheets()[0]; s0.rows[0] = s0.rows[0].slice(0, 7); s0.maxCols = 7; props.SCHEMA = '1';
  const old = { id: 'old1', title: 'Đề cũ', duration_min: 10, published: true, kind: 'exam', questions: [mc('o1', 'A', 'Bài 1: x')] };
  s0.rows.push(['old1', 'Đề cũ', Date.now(), JSON.stringify(old), '', '', '']);
  vm.runInContext('_doc = null; _sh = {}; bust();', ctx);
  ok(call('GET', '/api/exams').data.some(x => x.id === 'old1'), 'đề lưu theo bản cũ vẫn đọc được sau khi nâng cấp');
  ok(s0.rows[0].length === 24 && props.SCHEMA === '2' && s0.maxCols >= 24, 'bảng được nâng lên 24 cột');
  ok(T('GET', '/api/teacher/exams/old1').data.questions.length === 1 && T('GET', '/api/teacher/exams').data.some(x => x.id === 'old1' && x.count === 1), 'đề cũ mở và liệt kê bình thường (meta tính lại)');
  // Số lớp mỗi khối
  T('PUT', '/api/teacher/settings', { title: 'x', classes: 30 }); ok(call('GET', '/api/settings').data.classes === '20', 'giới hạn tối đa 20 lớp');
  T('PUT', '/api/teacher/settings', { title: 'x', classes: 'abc' }); ok(call('GET', '/api/settings').data.classes === '8', 'giá trị sai trở về 8');
  // ---- Mã vào thi ----
  const cx = T('GET', '/api/teacher/exams/de-mau-cac-dang').data; cx.access_code = ' ab 12 '; ok(T('PUT', '/api/teacher/exams/de-mau-cac-dang', cx).status === 200, 'đặt mã vào thi');
  ok(T('GET', '/api/teacher/exams/de-mau-cac-dang').data.access_code === 'AB12', 'mã được chuẩn hóa');
  const pubTxtC = JSON.stringify(call('GET', '/api/exams')), pubB = JSON.stringify(call('GET', '/api/bootstrap'));
  ok(call('GET', '/api/exams').data.find(e => e.id === 'de-mau-cac-dang').has_code === true && !/AB12/i.test(pubTxtC + pubB), 'danh sách công khai chỉ báo có mã, không lộ mã');
  ok(T('GET', '/api/teacher/exams').data.find(e => e.id === 'de-mau-cac-dang').access_code === 'AB12', 'giáo viên thấy mã trong danh sách');
  ok(call('POST', '/api/exams/de-mau-cac-dang/start', { class: '3.1', name: 'Mã' }).status === 403, 'không có mã: bị từ chối');
  const badC = call('POST', '/api/exams/de-mau-cac-dang/start', { class: '3.1', name: 'Mã', code: 'SAI99' }); ok(badC.status === 403 && /^Mã vào thi/.test(badC.error), 'sai mã: bị từ chối');
  const goodC = call('POST', '/api/exams/de-mau-cac-dang/start', { class: '3.1', name: 'Mã', code: 'ab12' }); ok(goodC.status === 200 && !/AB12/i.test(JSON.stringify(goodC)), 'đúng mã (không phân biệt hoa thường): vào được, phản hồi không chứa mã');
  cx.access_code = '!!'; ok(T('PUT', '/api/teacher/exams/de-mau-cac-dang', cx).status === 400, 'mã không hợp lệ bị từ chối');
  cx.access_code = 'ONTAP'; cx.kind = 'practice'; T('PUT', '/api/teacher/exams/de-mau-cac-dang', cx);
  ok(call('GET', '/api/exams/de-mau-cac-dang/practice').status === 403 && call('GET', '/api/exams/de-mau-cac-dang/practice?code=ontap').status === 200, 'đề ôn tập có mã: phải có mã mới lấy được đề');
  let lastC; for (let i = 0; i < 31; i++) lastC = call('GET', '/api/exams/de-mau-cac-dang/practice?code=SAI' + i); ok(lastC.status === 429, 'đoán mã nhiều lần bị khóa tạm');
  cx.access_code = ''; cx.kind = 'exam'; T('PUT', '/api/teacher/exams/de-mau-cac-dang', cx); vm.runInContext("CacheService.getScriptCache().removeAll(['codefail:de-mau-cac-dang'])", ctx);
  ok(call('POST', '/api/exams/de-mau-cac-dang/start', { class: '3.1', name: 'Mã' }).status === 200, 'xóa mã thì không cần mã');
  // Khóa đăng nhập sai nhiều lần
  let last; for (let i = 0; i < 9; i++) last = call('POST', '/api/teacher/login', { password: 'doan' + i }); ok(last.status === 429, 'khóa sau nhiều lần sai');
  console.log('Apps Script: ' + n + ' kiểm tra đạt');
})();
