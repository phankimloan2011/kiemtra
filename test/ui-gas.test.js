// Chạy trang học sinh và trang giáo viên THẬT (jsdom) với KT_API trỏ tới Code.gs giả lập: kiểm tra toàn bộ đường đi từ giao diện đến "Google Sheets".
const { JSDOM } = require('jsdom'), fs = require('fs'), path = require('path');
const { ctx, call, docs, props } = require('./gas-mock');
const pub = f => fs.readFileSync(path.join(__dirname, '../public', f), 'utf8');
const wait = ms => new Promise(r => setTimeout(r, ms));
const calls = []; // mỗi yêu cầu giả lập chậm 150 ms như đường truyền tới Google
const gasFetch = async (url, o) => { calls.push(JSON.parse(o.body).path.split('?')[0]); await wait(150); return { ok: true, json: async () => JSON.parse(ctx.doPost({ postData: { contents: o.body } }).getContent()) }; };
const open = async (f) => { const d = new JSDOM(pub(f), { runScripts: 'dangerously', url: 'https://thay.github.io/kiemtra/' + f, pretendToBeVisual: true, beforeParse(w) { w.KT_API = 'https://script.google.com/macros/s/ABC/exec'; w.fetch = gasFetch; w.AbortController = AbortController; w.scrollTo = () => {}; w.confirm = () => true; } }); await wait(500); return d.window; };
(async () => {
  ctx.setup(); const out = [];
  const tw = await open('teacher.html'), td = tw.document, $t = id => td.getElementById(id);
  $t('pw').value = props.TEACHER_PASSWORD; $t('lgo').click(); await wait(500);
  const bank = { metadata: { exam_code: 'Đề A', exam_title: 'KTĐK', subject: 'Tin học', grade: '3', school: 'Trường A', sections: [{ duration_minutes: 15 }] },
    questions: [1, 2, 3].map(i => ({ id: 'Q' + i, question_type: 'multiple_choice', points: 1, content: 'Câu hỏi ' + i, topic: 'Bài ' + i + ': Chủ đề ' + i, difficulty_level: 'Mức 1', correct_answer: 'A', options: [{ label: 'A', text: 'Đúng' }, { label: 'B', text: 'Sai' }, { label: 'C', text: 'Sai' }] })) };
  $t('jt').value = JSON.stringify(bank); $t('ji').click(); await wait(500);
  out.push('Giáo viên nhập đề → danh sách: ' + [...td.querySelectorAll('#view table tr')].slice(1).map(r => r.cells[0].textContent).join('|'));
  out.push('Hiện liên kết Google Sheets: ' + !!td.querySelector('#view a[href*="docs.google.com"]'));
  const sw = await open('index.html'), sd = sw.document, $s = id => sd.getElementById(id); await wait(500);
  out.push('Học sinh thấy đề từ Drive: ' + $s('examSel').options.length + ' | mode khóa: ' + $s('m-practice').disabled);
  $s('name').value = 'Minh An'; $s('cls').value = '3.1'; $s('start').click(); await wait(600);
  out.push('Vào bài: ' + !sd.getElementById('s-exam').classList.contains('hidden') + ' | ' + $s('who').textContent);
  const pick = l => sd.querySelector('.opt[data-l="' + l + '"]').click(); pick('A'); $s('next').click(); pick('B'); $s('next').click(); pick('A');
  $s('submit').click(); $s('yes').click(); await wait(700);
  out.push('Kết quả: ' + $s('s-result').textContent.replace(/\s+/g, ' ').slice(0, 60));
  const rows = docs.doc1.getSheets()[1].rows; out.push('Hàng trong Google Sheets (Attempts): ' + (rows.length - 1) + ' | điểm ghi: ' + rows[1][7] + '/' + rows[1][8] + ' | lớp: ' + rows[1][3]);
  $t('tabs').querySelector('[data-t=results]').click(); await wait(700);
  out.push('Giáo viên xem kết quả: ' + $t('view').textContent.replace(/\s+/g, ' ').match(/Bài đã nộp.{0,3}/)?.[0] + ' | có Minh An: ' + $t('view').textContent.includes('Minh An'));
  // ---- Tốc độ chuyển tab ----
  const tab = t => $t('tabs').querySelector('[data-t=' + t + ']').click();
  const has = txt => $t('view').textContent.includes(txt);
  calls.length = 0; tab('settings'); const i1 = has('Cài đặt chung'); await wait(500);
  tab('exams'); const i2 = has('Danh sách đề'); await wait(500);
  out.push('Chuyển tab đã từng mở hiện NGAY (không chờ máy chủ): cài đặt=' + i1 + ', đề thi=' + i2 + ' | số yêu cầu 2 lần chuyển: ' + calls.length + ' (' + [...new Set(calls)].join(', ') + ')');
  tab('results'); await wait(600); calls.length = 0; tab('exams'); await wait(300); tab('results'); const i3 = has('Từng bài nộp'); await wait(500);
  out.push('Tab Kết quả mở lại hiện NGAY: ' + i3 + ' | yêu cầu: ' + [...new Set(calls)].join(', '));
  $t('view').querySelector('[data-d]'); calls.length = 0; tab('exams'); await wait(500); const pubBtn = td.querySelector('[data-a=pub]'); pubBtn.click(); await wait(700);
  out.push('Sau khi ẩn/công bố đề, danh sách làm mới đúng: ' + [...td.querySelectorAll('[data-a=pub]')].map(b => b.textContent).join(','));
  // ---- Ẩn kết quả: học sinh chỉ thấy thông báo hoàn thành ----
  td.querySelector('[data-a=pub]').click(); await wait(700); // công bố lại đề (bước trước đã ẩn)
  td.querySelector('[data-a=sr]').click(); await wait(800);
  out.push('Giáo viên bấm "Ẩn điểm" → trạng thái: ' + [...td.querySelectorAll('#view .tag')].map(x => x.textContent).filter(x => /Đang ẩn|Hiện/.test(x)).join(','));
  const hw = await open('index.html'), hd = hw.document, $h = id => hd.getElementById(id); await wait(500);
  $h('name').value = 'Bảo Ngọc'; $h('cls').value = '3.2'; $h('start').click(); await wait(600);
  hd.querySelector('.opt[data-l="A"]').click(); $h('submit').click(); $h('yes').click(); await wait(700);
  const txt = $h('s-result').textContent.replace(/\s+/g, ' ');
  out.push('Học sinh sau khi nộp (ẩn kết quả): ' + txt.slice(0, 80) + ' | có điểm: ' + /\d+ \/ \d+/.test(txt) + ' | có đáp án đúng: ' + /Đáp án đúng/.test(txt));
  out.push('Bài vẫn ghi trong Sheets: ' + docs.doc1.getSheets()[1].rows.some(r => r[2] === 'Bảo Ngọc'));
  // ---- Nhiều dạng câu hỏi: giáo viên soạn, học sinh làm bằng giao diện thật ----
  const sampleEx = JSON.parse(fs.readFileSync(path.join(__dirname, '../samples/de-mau-cac-dang-cau-hoi.json'), 'utf8')); sampleEx.shuffle_options = false;
  tab('exams'); await wait(600); $t('jt').value = JSON.stringify(sampleEx); $t('ji').click(); await wait(900);
  td.querySelector('[data-a=edit][data-id="de-mau-cac-dang"]').click(); await wait(900);
  const cnt = sel => td.querySelectorAll(sel).length;
  out.push('Trình soạn đề: câu=' + cnt('.q') + ', ghép đôi=' + cnt('[data-pl]') + ', sắp xếp=' + cnt('[data-it]') + ', chỗ trống=' + cnt('[data-bl]') + ', đúng/sai=' + cnt('[data-sv]') + ', trả lời ngắn=' + cnt('[data-acc]') + ', ô tải hình=' + cnt('[data-up]') + ', đa đáp án=' + cnt('[data-cm]') + ', hình ghép đôi=' + cnt('[data-up^="pl"]') + ', nút thêm câu=' + cnt('[data-add]'));
  td.querySelector('[data-add=matching]').click(); await wait(100); const added = cnt('.q');
  td.querySelectorAll('.q')[added - 1].querySelector('[data-m=rm]').click(); await wait(100);
  td.getElementById ? 0 : 0; $t('sv').click(); await wait(800);
  out.push('Thêm rồi xóa câu ghép đôi: ' + added + ' → ' + cnt('.q') + ' | lưu: ' + $t('msg').textContent);
  const sw2 = await open('index.html'), sd2 = sw2.document, $s2 = id => sd2.getElementById(id), q1 = sel => sd2.querySelector(sel); await wait(700);
  $s2('examSel').value = 'de-mau-cac-dang'; $s2('examSel').onchange();
  $s2('name').value = 'Đa Dạng'; $s2('cls').value = '3.3'; $s2('start').click(); await wait(900);
  const ev = (el, t) => el.dispatchEvent(new sw2.Event(t, { bubbles: true })), nxt = () => $s2('next').click();
  const chk = [];
  chk.push('hình=' + sd2.querySelectorAll('.imgopts img.oimg').length); q1('.opt[data-l="B"]').click(); nxt();
  const pairUp = pairs => pairs.forEach((p, i) => { q1('[data-mlf="' + i + '"]').click(); const k = [...sd2.querySelectorAll('[data-mrt]')].findIndex(c => c.textContent.includes(p.right)); q1('[data-mrt="' + k + '"]').click(); });
  chk.push('ghép đôi=' + sd2.querySelectorAll('.mcd.mleft').length + '+' + sd2.querySelectorAll('.mcd.mright').length);
  chk.push('lưới ghép chữ không có mimg=' + !q1('.mt2.mimg'));
  pairUp(sampleEx.questions[1].pairs); chk.push('ô đã ghép cùng màu=' + sd2.querySelectorAll('.mcd.paired').length); nxt();
  const items = sampleEx.questions[2].items; chk.push('sắp xếp=' + sd2.querySelectorAll('.ord li').length);
  for (let k = 0; k < items.length; k++) { let c = [...sd2.querySelectorAll('.ord .ot')].map(x => x.textContent), j = c.indexOf(items[k]); while (j > k) { q1('[data-od="up"][data-k="' + j + '"]').click(); j--; } }
  if ($s2('chot')) $s2('chot').click(); nxt();
  const inl = sd2.querySelectorAll('.ti.inl'); chk.push('ô điền ngay trong câu=' + inl.length + ', còn ___ hiện ra=' + /___/.test($s2('qcard').textContent));
  inl[0].value = 'vào'; ev(inl[0], 'input'); inl[1].value = 'Hiển thị'; ev(inl[1], 'input'); nxt();
  q1('[data-tf="0"][data-v="true"]').click(); q1('[data-tf="1"][data-v="false"]').click(); nxt();
  const sa = q1('.ti'); sa.value = 'máy in'; ev(sa, 'input'); nxt();
  q1('.opt[data-l="C"]').click(); nxt();
  const es = q1('textarea.ti'); es.value = 'Nghỉ mắt và ngồi đúng tư thế'; ev(es, 'input'); nxt();
  chk.push('chọn nhiều=' + sd2.querySelectorAll('[data-ml]').length); q1('[data-ml="A"]').click(); q1('[data-ml="C"]').click(); nxt();
  chk.push('ghép đôi hình=' + sd2.querySelectorAll('.mcd.mleft img.oimg').length + ' hình');
  chk.push('lưới ghép hình có lớp mimg=' + !!q1('.mt2.mimg'));
  pairUp(sampleEx.questions[9].pairs);
  $s2('submit').click(); $s2('yes').click(); await wait(900);
  out.push('Học sinh làm 8 dạng câu: ' + chk.join(', '));
  out.push('Kết quả đủ điểm: ' + $s2('s-result').textContent.replace(/\s+/g, ' ').match(/\d+(,\d+)? \/ \d+(,\d+)?/)[0] + ' | câu tự luận chờ chấm: ' + /chờ giáo viên chấm|Chờ giáo viên/.test($s2('s-result').textContent));
  // ---- Ghép đôi bằng cách bấm: các tình huống thao tác ----
  const tk = ctx.PropertiesService ? null : null; const tok2 = call('POST', '/api/teacher/login', { password: props.TEACHER_PASSWORD }).data.token;
  call('POST', '/api/teacher/import', { id: 'on-ghep', title: 'Ôn ghép đôi', duration_min: 5, kind: 'practice', published: true, questions: [{ id: 'g1', question_type: 'matching', points: 1, content: 'Ghép cho đúng', pairs: [{ left: 'Mèo', right: 'Kêu meo' }, { left: 'Chó', right: 'Sủa gâu' }, { left: 'Gà', right: 'Gáy ò ó o' }] }] }, tok2);
  const pw = await open('index.html'), pd = pw.document, $p = id => pd.getElementById(id), p1 = sel => pd.querySelector(sel); await wait(700);
  $p('examSel').value = 'on-ghep'; $p('examSel').onchange(); $p('name').value = 'Ghép'; $p('cls').value = '3.1'; $p('start').click(); await wait(800);
  const paired = () => pd.querySelectorAll('.mcd.paired').length, rcard = txt => [...pd.querySelectorAll('[data-mrt]')].findIndex(c => c.textContent.includes(txt));
  p1('[data-mrt="' + rcard('Kêu meo') + '"]').click(); p1('[data-mlf="0"]').click(); const s1 = paired();
  p1('[data-mlf="1"]').click(); p1('[data-mrt="' + rcard('Kêu meo') + '"]').click(); const s2 = paired(), moved = !p1('[data-mlf="0"]').classList.contains('paired') && p1('[data-mlf="1"]').classList.contains('paired');
  p1('[data-mlf="1"]').click(); const s3 = paired(), sel3 = pd.querySelectorAll('.mcd.on').length;
  p1('#mclr').click(); const s4 = paired();
  [['Mèo', 'Kêu meo'], ['Chó', 'Sủa gâu'], ['Gà', 'Gáy ò ó o']].forEach(([l, r], i) => { p1('[data-mlf="' + i + '"]').click(); p1('[data-mrt="' + rcard(r) + '"]').click(); });
  p1('#check').click(); await wait(100);
  out.push('Ghép đôi bấm: ghép (R→L)=' + s1 + ', ghép lại ô đã dùng chuyển cặp=' + s2 + '/' + moved + ', bấm ô đã ghép gỡ cặp=' + s3 + ' và chọn=' + sel3 + ', làm lại=' + s4 + ' | kiểm tra đúng: ' + /Chính xác/.test($p('qcard').textContent) + ', ô đúng=' + pd.querySelectorAll('.mcd.mok').length);
  // ---- Đúng/Sai dạng thẻ: chọn, đổi ý, kiểm tra ở chế độ Ôn luyện ----
  call('POST', '/api/teacher/import', { id: 'on-ds', title: 'Ôn đúng sai', duration_min: 5, kind: 'practice', published: true, questions: [{ id: 'd1', question_type: 'true_false', points: 1, content: 'Chọn Đúng hoặc Sai', statements: [{ text: 'Ngồi thẳng lưng khi dùng máy tính.', correct: true }, { text: 'Nhìn màn hình liên tục nhiều giờ.', correct: false }, { text: 'Báo thầy cô khi máy có sự cố.', correct: true }] }] }, tok2);
  const dw = await open('index.html'), dd = dw.document, $d = id => dd.getElementById(id), d1 = sel => dd.querySelector(sel); await wait(700);
  $d('examSel').value = 'on-ds'; $d('examSel').onchange(); $d('name').value = 'ĐS'; $d('cls').value = '3.1'; $d('start').click(); await wait(800);
  const rows0 = dd.querySelectorAll('.tfr').length, letters = [...dd.querySelectorAll('.tfn')].map(x => x.textContent).join('');
  d1('[data-tf="0"][data-v="true"]').click(); d1('[data-tf="1"][data-v="true"]').click(); d1('[data-tf="1"][data-v="false"]').click(); d1('[data-tf="1"][data-v="true"]').click(); d1('[data-tf="2"][data-v="false"]').click();
  const on = dd.querySelectorAll('.tfx.on').length, pressed = d1('[data-tf="1"][data-v="true"]').getAttribute('aria-pressed');
  d1('#check').click(); await wait(100);
  out.push('Đúng/Sai thẻ: hàng=' + rows0 + ', nhãn=' + letters + ', đã chọn=' + on + ' (đổi ý ý b → aria-pressed=' + pressed + ') | sau kiểm tra: đúng=' + dd.querySelectorAll('.tfr.tok').length + ', sai=' + dd.querySelectorAll('.tfr.tno').length + ', ' + (d1('.tfa') ? d1('.tfa').textContent : '') + ' | nút bị khóa=' + (d1('.tfx').disabled));
  // ---- Ảnh minh họa câu hỏi: cỡ hiển thị, bấm để phóng to; giáo viên đổi cỡ ----
  const svgU = 'data:image/svg+xml;base64,' + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="150" height="100"><rect width="150" height="100" fill="#cde"/></svg>').toString('base64');
  call('POST', '/api/teacher/import', { id: 'co-anh', title: 'Có ảnh', duration_min: 5, kind: 'practice', published: true, questions: [{ id: 'i1', question_type: 'multiple_choice', points: 1, content: 'Hình gì?', media: [{ data_uri: svgU, size: 'xl' }], options: [{ label: 'A', text: 'x' }, { label: 'B', text: 'y' }], correct_answer: 'A' }] }, tok2);
  const iw = await open('index.html'), id2 = iw.document, $i = i => id2.getElementById(i); await wait(700);
  $i('examSel').value = 'co-anh'; $i('examSel').onchange(); $i('name').value = 'Ảnh'; $i('cls').value = '3.1'; $i('start').click(); await wait(800);
  const im = id2.querySelector('img.qimg'); const cls0 = im.className, hasWH = im.hasAttribute('width');
  im.click(); const open1 = !$i('zoom').classList.contains('hidden'), zsrc = $i('zimg').src === im.src;
  id2.dispatchEvent(new iw.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); const closed = $i('zoom').classList.contains('hidden');
  im.click(); $i('zoom').click(); const closed2 = $i('zoom').classList.contains('hidden');
  out.push('Ảnh câu hỏi: lớp=' + cls0 + ', còn width cố định=' + hasWH + ' | bấm→mở lớn=' + open1 + '/' + zsrc + ', Esc đóng=' + closed + ', bấm nền đóng=' + closed2);
  tab('exams'); await wait(700); td.querySelector('[data-a=edit][data-id="co-anh"]').click(); await wait(900);
  const sel = td.querySelector('[data-msz]'); out.push('Giáo viên: có ô chọn cỡ=' + !!sel + ' (đang là ' + (sel && sel.value) + ')'); sel.value = 'sm'; $t('sv').click(); await wait(900);
  // (lưu cỡ nhỏ ở trên)
  out.push('Lưu cỡ nhỏ → trên máy chủ: ' + call('GET', '/api/teacher/exams/co-anh', {}, tok2).data.questions[0].media[0].size);
  // ---- Trình soạn đề: nút lưu ở đầu trang + 3 vùng màu cho mỗi câu ----
  const nq = td.querySelectorAll('.q').length;
  out.push('Soạn đề: thanh lưu cố định=' + !!td.querySelector('.savebar #sv0') + ', số câu=' + nq + ', vùng 1/2/3=' + td.querySelectorAll('.qsec.s1').length + '/' + td.querySelectorAll('.qsec.s2').length + '/' + td.querySelectorAll('.qsec.s3').length);
  const dur = $t('f_dur'); dur.value = '7'; dur.dispatchEvent(new tw.Event('input', { bubbles: true }));
  const st1 = td.getElementById ? $t('sstat').textContent : ''; $t('sv0').click(); await wait(900);
  out.push('Sửa cấu hình rồi bấm Lưu ở đầu trang: trạng thái trước="' + st1 + '", sau="' + $t('sstat').textContent + '", thời lượng trên máy chủ=' + call('GET', '/api/teacher/exams/co-anh', {}, tok2).data.duration_min);
  // ---- Ô lớp là hộp chọn theo khối lớp của đề ----
  const mq = [{ id: 'a', question_type: 'multiple_choice', points: 1, content: 'x', options: [{ label: 'A', text: '1' }, { label: 'B', text: '2' }], correct_answer: 'A' }];
  call('PUT', '/api/teacher/settings', { title: 'KIỂM TRA', subtitle: '', school: '', classes: 8 }, tok2);
  call('POST', '/api/teacher/import', { id: 'lop2', title: 'Tin học 2 - HKI - A', grade: '2', duration_min: 5, kind: 'exam', published: true, questions: mq }, tok2);
  call('POST', '/api/teacher/import', { id: 'lop4t', title: 'Tin học 4 - HKI - A (2026-2027)', duration_min: 5, kind: 'exam', published: true, questions: mq }, tok2);
  call('POST', '/api/teacher/import', { id: 'khong', title: 'Kiểm tra chung', duration_min: 5, kind: 'exam', published: true, questions: mq }, tok2);
  const cw = await open('index.html'), cd = cw.document; await wait(800);
  const copts = id => { cd.getElementById('examSel').value = id; cd.getElementById('examSel').onchange(); return [...cd.getElementById('cls').options].map(o => o.value).filter(Boolean); };
  const o2 = copts('lop2'), o4 = copts('lop4t'), ox = copts('khong'), grp = cd.querySelectorAll('#cls optgroup').length;
  out.push('Ô lớp theo khối: đề khối 2 = ' + o2.join(',') + ' | đề khối 4 (nhận từ tên đề) = ' + o4[0] + '..' + o4[o4.length - 1] + ' (' + o4.length + ' lớp) | đề chưa rõ khối = ' + ox.length + ' lớp trong ' + grp + ' nhóm');
  cd.getElementById('name').value = 'X'; cd.getElementById('start').click(); out.push('Chưa chọn lớp → ' + cd.getElementById('err').textContent);
  call('PUT', '/api/teacher/settings', { title: 'KIỂM TRA', subtitle: '', school: '', classes: 5 }, tok2);
  const cw2 = await open('index.html'), cd2 = cw2.document; await wait(800); cd2.getElementById('examSel').value = 'lop2'; cd2.getElementById('examSel').onchange();
  out.push('Đổi số lớp mỗi khối = 5 → ' + [...cd2.getElementById('cls').options].map(o => o.value).filter(Boolean).join(','));
  // ---- Mã vào thi: học sinh nhập sai thì không vào được ----
  call('POST', '/api/teacher/import', { id: 'co-ma', title: 'Tin học 3 - Có mã', grade: '3', duration_min: 5, kind: 'exam', published: true, access_code: 'MA123', questions: mq }, tok2);
  const kw = await open('index.html'), kd = kw.document, $k = i => kd.getElementById(i); await wait(800);
  $k('examSel').value = 'co-ma'; $k('examSel').onchange(); $k('name').value = 'Mã'; $k('cls').value = '3.2'; $k('start').click(); await wait(500);
  const asked = !!$k('codeIn'); $k('codeIn').value = 'SAI'; $k('codeYes').click(); await wait(500);
  const e1 = $k('codeErr') ? $k('codeErr').textContent : '', still = !kd.getElementById('s-exam').classList.contains('hidden') === false;
  $k('codeIn').value = ' ma 123 '; $k('codeYes').click(); await wait(800);
  out.push('Mã vào thi: hiện hộp nhập mã=' + asked + ' | nhập sai → "' + e1 + '" (chưa vào thi=' + still + ') | nhập đúng → vào thi=' + !kd.getElementById('s-exam').classList.contains('hidden') + ', hộp mã đã đóng=' + $k('ov').classList.contains('hidden'));
  const cancel = await open('index.html'), cc = cancel.document; await wait(800); cc.getElementById('examSel').value = 'co-ma'; cc.getElementById('examSel').onchange(); cc.getElementById('name').value = 'H'; cc.getElementById('cls').value = '3.2'; cc.getElementById('start').click(); await wait(400); cc.getElementById('codeNo').click(); await wait(200);
  out.push('Bấm Hủy ở hộp mã → ở lại trang đầu=' + !cc.getElementById('s-start').classList.contains('hidden') + ', nút bắt đầu dùng lại được=' + !cc.getElementById('start').disabled);
  tab('exams'); await wait(700); td.querySelector('[data-a=edit][data-id="co-ma"]').click(); await wait(900);
  out.push('Giáo viên: ô mã=' + $t('f_code').value); $t('gencode').click(); const gen = $t('f_code').value; $t('sv0').click(); await wait(900);
  out.push('Tạo mã ngẫu nhiên=' + gen + ' (đúng định dạng=' + /^[A-HJ-NP-Z2-9]{5}$/.test(gen) + ') → máy chủ lưu=' + call('GET', '/api/teacher/exams/co-ma', {}, tok2).data.access_code);
  tab('exams'); await wait(700); out.push('Danh sách đề có cột Mã thi: ' + td.body.textContent.includes('Mã thi') + ', hiện mã mới=' + td.body.textContent.includes(gen));
  // ---- Báo cáo từng học sinh: Xem, Tải về, nén cả lớp ----
  const saved = []; tw.save = (d, n, t) => saved.push({ d, n, t });
  tab('results'); await wait(900); $t('rx').value = 'de-mau-cac-dang'; $t('rx').dispatchEvent(new tw.Event('change', { bubbles: true })); await wait(1000);
  const vb = td.querySelectorAll('[data-v]'); out.push('Tab Kết quả: số bài nộp của đề mẫu=' + vb.length + ', nút zip="' + $t('ezip').textContent + '"');
  const rowOf = [...td.querySelectorAll('#view tr')].find(r => r.textContent.includes('Đa Dạng')); rowOf.querySelector('[data-v]').click(); await wait(1000);
  const ovl = td.getElementById ? td.querySelector('#rpov') : null;
  out.push('Xem: báo cáo hiện=' + !!ovl + ', tiêu đề="' + (ovl && ovl.querySelector('.rp h2').textContent) + '", điểm=' + (ovl && ovl.querySelector('.big-n').textContent.replace(/\s+/g, ' ')) + ', số khối câu=' + (ovl && ovl.querySelectorAll('.rv').length) + ', thống kê=' + (ovl && [...ovl.querySelectorAll('.stats b')].map(b => b.textContent).join('/')));
  $t('rpdl').click(); const f1 = saved[0];
  out.push('Tải về 1 học sinh: tên tệp="' + f1.n + '", là HTML đầy đủ=' + (/^<!DOCTYPE html>/.test(f1.d) && f1.d.includes('Đa Dạng') && f1.d.includes('Xem lại từng câu')));
  $t('rpx').click(); out.push('Đóng báo cáo: ' + !td.querySelector('#rpov'));
  $t('rc').value = '3.3'; $t('rc').dispatchEvent(new tw.Event('change', { bubbles: true })); await wait(1000);
  out.push('Lọc lớp 3.3 → nút: "' + $t('ezip').textContent + '"'); saved.length = 0; $t('ezip').click(); await wait(1500);
  const zf = saved[0], tmpz = path.join(require('os').tmpdir(), 'kt-ui-' + process.pid + '.zip'); fs.writeFileSync(tmpz, Buffer.from(zf.d));
  const pyr = require('child_process').spawnSync('python3', ['-c', "import zipfile,sys\nz=zipfile.ZipFile(sys.argv[1]);print(z.testzip(),'|'.join(z.namelist()))", tmpz], { encoding: 'utf8' });
  out.push('Tải cả lớp: tên zip="' + zf.n + '", kiểm tra zip: ' + pyr.stdout.trim()); fs.unlinkSync(tmpz);
  $t('rc').value = ''; $t('rc').dispatchEvent(new tw.Event('change', { bubbles: true })); await wait(1000); saved.length = 0; $t('ezip').click(); await wait(1500);
  const za = saved[0], tmpa = path.join(require('os').tmpdir(), 'kt-ui2-' + process.pid + '.zip'); fs.writeFileSync(tmpa, Buffer.from(za.d));
  const pya = require('child_process').spawnSync('python3', ['-c', "import zipfile,sys\nz=zipfile.ZipFile(sys.argv[1]);n=z.namelist();print(z.testzip(),len(n),sorted(set(x.split('/')[0] for x in n)))", tmpa], { encoding: 'utf8' });
  out.push('Tải tất cả các lớp: zip="' + za.n + '", ' + pya.stdout.trim()); fs.unlinkSync(tmpa);
  console.log(out.join('\n')); process.exit(0);
})().catch(e => { console.error('FAIL', e.stack.split('\n').slice(0,3).join(' | ')); process.exit(1); });
