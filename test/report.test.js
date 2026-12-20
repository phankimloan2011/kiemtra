// Kiểm thử báo cáo kết quả từng học sinh và đóng gói .zip (chạy hàm thật lấy từ public/teacher.html)
const assert = require('assert'), fs = require('fs'), path = require('path'), os = require('os'), { spawnSync } = require('child_process');
const h = fs.readFileSync(path.join(__dirname, '../public/teacher.html'), 'utf8');
const code = h.slice(h.indexOf('/*RP-START*/'), h.indexOf('/*RP-END*/'));
const fmt = n => (Math.round(n * 100) / 100).toString().replace('.', ',');
const R = new Function('fmt', code + ';return {reportInner,reportDoc,zipStore,hydrate,rpSafe,crc32};')(fmt);
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const IMG = 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=';
const slim = [
  { id: 'q1', question_type: 'multiple_choice', points: .5, content: 'Câu một?', topic: 'Bài 1: A', difficulty_level: 'Mức 1', correct_answer: 'B', options: [{ label: 'A', text: 'Sai', orig: 'A' }, { label: 'B', text: 'Đúng', orig: 'B' }] },
  { id: 'q2', question_type: 'multiple_choice', points: .5, content: 'Chọn hình', topic: 'Bài 2: B', difficulty_level: 'Mức 1', correct_answer: 'B', options: [{ label: 'A', text: '', orig: 'A' }, { label: 'B', text: '', orig: 'B' }] },
  { id: 'q3', question_type: 'matching', points: 2, content: 'Ghép', topic: 'Bài 3: C', difficulty_level: 'Mức 2', pairs: [{ left: '', right: 'Nhập chữ' }, { left: 'Chuột', right: 'Điều khiển' }], rights_order: [1, 0] },
  { id: 'q4', question_type: 'ordering', points: 1, content: 'Sắp xếp', topic: 'Bài 4: D', difficulty_level: 'Mức 3', items: ['Bật máy', 'Mở phần mềm'], items_order: [1, 0] },
  { id: 'q5', question_type: 'multi_choice', points: 1, content: 'Chọn 2', topic: 'Bài 5: E', difficulty_level: 'Mức 1', correct_answers: ['A', 'C'], options: [{ label: 'A', text: 'x' }, { label: 'B', text: 'y' }, { label: 'C', text: 'z' }] },
];
const exam = { questions: [{ id: 'q2', options: [{ label: 'A', image: IMG }, { label: 'B', image: IMG }] }, { id: 'q3', pairs: [{ left_image: IMG }, {}] }] };
const att = { name: '<b>An</b> "Nguyễn"', cls: '3.1', pts: 1.5, max: 5, right: 1, wrong: 3, blank: 1, pending: 0, secs: 19, late: false, submitted: Date.UTC(2026, 11, 19, 8, 50, 58), questions: JSON.parse(JSON.stringify(slim)),
  answers: { q1: 'B', q2: 'A', q3: ['1', '0'], q4: [0, 1] },
  per: { q1: { st: 'right', pts: .5, p: .5 }, q2: { st: 'wrong', pts: 0, p: .5 }, q3: { st: 'part', pts: 1, p: 2 }, q4: { st: 'wrong', pts: 0, p: 1 }, q5: { st: 'blank', pts: 0, p: 1 } } };
R.hydrate(att, exam);
ok(att.questions[1].options[0].image === IMG && att.questions[2].pairs[0].left_image === IMG && !att.questions[2].pairs[1].left_image, 'gắn lại ảnh phương án và cặp ghép từ đề');
const html = R.reportInner(att, { examTitle: 'Tin học 5 - A', title: 'KT', school: 'Trường' });
ok((html.match(/class="rv /g) || []).length === 5, 'đủ 5 khối câu hỏi');
ok(html.includes('Lớp 3.1') && html.includes('1,5<span> / 5') && html.includes('0p 19s') && html.includes('Hoàn thành') && html.includes('80%'), 'điểm, lớp, thời gian, hoàn thành 4/5 = 80%');
ok(html.includes('✅ Đúng') && html.includes('❌ Chưa đúng') && html.includes('🟡 Đúng một phần') && html.includes('⚠ Chưa trả lời'), 'các nhãn trạng thái từng câu');
ok(html.includes('&lt;b&gt;An&lt;/b&gt;') && !html.includes('<b>An</b>'), 'tên học sinh được thoát ký tự (chống chèn mã)');
ok(html.includes('<img class="th"') && html.includes('Đề: Tin học 5 - A'), 'ảnh nhỏ trong đáp án và tên đề');
ok(html.includes('Điều khiển') && html.includes('Em trả lời: Mở phần mềm → Bật máy') && html.includes('Đáp án đúng: <b>Bật máy → Mở phần mềm</b>'), 'ghép đôi và sắp xếp hiển thị đúng thứ tự học sinh chọn');
const doc = R.reportDoc(att, { examTitle: 'Tin học 5 - A', title: 'Kiểm tra HKI', school: 'TRƯỜNG X' });
ok(doc.startsWith('<!DOCTYPE html>') && doc.includes('<title>&lt;b&gt;An&lt;/b&gt; &quot;Nguyễn&quot; – Kiểm tra HKI – TRƯỜNG X</title>') && doc.includes('@media print'), 'tệp HTML độc lập, có tiêu đề và kiểu in');
ok(!/<script/i.test(doc), 'tệp kết quả không chứa script');
ok(R.rpSafe('Nguyễn: Văn/An*?"<>|') === 'Nguyễn VănAn' && R.rpSafe('   ') === 'hoc-sinh' && R.rpSafe('..ẩn') === 'ẩn' && R.rpSafe('a'.repeat(200)).length === 80, 'tên tệp an toàn');
ok(R.crc32(new TextEncoder().encode('123456789')) === 0xCBF43926, 'CRC32 đúng chuẩn');
const enc = new TextEncoder(), files = [{ name: '5.1/Nguyễn Tét.html', data: enc.encode(doc) }, { name: '5.1/Lê Văn A.html', data: enc.encode('<p>xin chào</p>') }, { name: '5.2/Trống.html', data: new Uint8Array(0) }];
const zip = R.zipStore(files), tmp = path.join(os.tmpdir(), 'kt-' + process.pid + '.zip'); fs.writeFileSync(tmp, zip);
const py = spawnSync('python3', ['-c', "import zipfile,sys,json\nz=zipfile.ZipFile(sys.argv[1])\nprint(json.dumps({'bad':z.testzip(),'names':z.namelist(),'c0':z.read(z.namelist()[0]).decode('utf-8')[:20],'c1':z.read(z.namelist()[1]).decode('utf-8'),'n2':len(z.read(z.namelist()[2]))},ensure_ascii=False))", tmp], { encoding: 'utf8' });
if (py.status === 0) { const r = JSON.parse(py.stdout); ok(r.bad === null && r.names.join('|') === '5.1/Nguyễn Tét.html|5.1/Lê Văn A.html|5.2/Trống.html' && r.c0 === '<!DOCTYPE html><html' && r.c1 === '<p>xin chào</p>' && r.n2 === 0, 'tệp .zip hợp lệ, tên tiếng Việt và thư mục lớp đúng, nội dung nguyên vẹn'); } else console.log('(bỏ qua kiểm tra .zip bằng python: không có python3)');
fs.unlinkSync(tmp);
console.log('Báo cáo & .zip: ' + n + ' kiểm tra đạt');
