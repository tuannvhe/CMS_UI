/** Chữ của "Điểm danh buổi đào tạo" (QR xoay vòng vào / ra, quản lý buổi, thống kê phát phiếu). */
const vi = {
  nav: { trainingScan: 'Điểm danh đào tạo', trainingScanDesc: 'Quét mã QR trên màn chiếu để điểm danh vào / ra buổi đào tạo', trainingManage: 'Quản lý buổi đào tạo', trainingManageDesc: 'Tạo buổi đào tạo, màn chiếu QR điểm danh, thống kê người tham gia và đánh dấu đã phát phiếu' },
  tr: {
    time: 'Thời gian', location: 'Địa điểm', in: 'Giờ vào', out: 'Giờ ra', back: 'Quay lại', notReady: 'Chức năng điểm danh đào tạo chưa được cài đặt (cần chạy script 101_training_attendance.sql).',
    scan: {
      checkOk: 'Đã xác nhận bạn còn có mặt', 
      howTo: 'Dùng camera điện thoại quét mã QR trên màn chiếu tại phòng đào tạo (mã VÀO ở đầu buổi, mã RA ở cuối buổi). Cần điểm danh cả vào và ra mới được tính là đã tham gia.',
      inOk: 'Điểm danh VÀO thành công', inAlready: 'Bạn đã điểm danh vào rồi', outOk: 'Điểm danh RA thành công, đã tính tham gia', outAlready: 'Bạn đã điểm danh ra rồi',
      late: 'đi muộn', mustOut: 'Nhớ quét mã RA ở cuối buổi, không quét ra thì buổi này không được tính.', counted: 'Buổi này đã được tính là đã tham gia.',
    },
    err: {
      no_survey: 'Phiếu đánh giá chưa được gửi cho buổi này.', required: 'Vui lòng trả lời các câu bắt buộc.', generic: 'Không điểm danh được, vui lòng quét lại mã QR trên màn chiếu.', bad_token: 'Mã QR đã hết hạn hoặc không đúng. Hãy quét lại mã đang hiện trên màn chiếu (không dùng ảnh chụp).',
      too_early: 'Chưa đến giờ điểm danh này. Mã RA chỉ nhận trong những phút cuối buổi.', closed: 'Buổi đào tạo đã kết thúc hoặc bị huỷ, không điểm danh được nữa.', no_checkin: 'Bạn chưa điểm danh VÀO buổi này nên không điểm danh RA được.',
      device_used: 'Điện thoại này đã được dùng để điểm danh cho người khác trong buổi này. Mỗi người phải dùng điện thoại của mình.', network: 'Chỉ điểm danh được khi kết nối Wi-Fi của công ty.',
      person_not_found: 'Không tìm thấy nhân viên theo mã NV này (cần có tài khoản CMS).', not_found: 'Không tìm thấy buổi đào tạo.', table_missing: 'Chức năng chưa được cài đặt (thiếu bảng).', invalid_input: 'Thông tin chưa hợp lệ.', no_pending: 'Người này chưa có buổi nào cần phát phiếu.', forbidden: 'Bạn không có quyền dùng chức năng này.',
    },
    rate: { lv: { 5: 'Rất hài lòng', 4: 'Hài lòng', 3: 'Bình thường', 2: 'Chưa hài lòng lắm', 1: 'Không hài lòng' } },
    survey: { title: 'Phiếu đánh giá buổi đào tạo', send: 'Gửi đánh giá', update: 'Cập nhật đánh giá', thanks: 'Cảm ơn bạn đã đánh giá!', done: 'Bạn đã trả lời phiếu này. Có thể sửa và gửi lại.', needAll: 'Vui lòng trả lời các câu có dấu *.' },
    display: {
      chk: 'KIỂM TRA', chkTitle: 'QUÉT ĐỂ XÁC NHẬN CÒN CÓ MẶT', chkHint: 'Mở một vòng kiểm tra giữa buổi: ai đã quét VÀO mà không quét kịp trong thời gian này sẽ bị đánh dấu nghi bỏ về và buổi này không được tính.', minutes: 'phút', chkOpen: 'Mở vòng kiểm tra', chkLeft: 'Còn {{m}}:{{s}}', chkHits: 'đã quét {{n}} người', chkClose: 'Đóng vòng', in: 'QR VÀO', out: 'QR RA', full: 'Toàn màn hình', inTitle: 'QUÉT ĐỂ ĐIỂM DANH VÀO', outTitle: 'QUÉT ĐỂ ĐIỂM DANH RA VỀ', refresh: 'Mã tự đổi sau {{s}} giây', outLater: 'Mã RA chỉ nhận từ {{t}} (cuối buổi).', hint: 'Mở trang này trên máy chiếu. Mã đổi mỗi 30 giây nên không chụp màn hình gửi cho người vắng được.' },
    m: {
      surveyCol: 'Phiếu đánh giá', sent: 'Đã gửi', draft: 'Chưa gửi', survey: 'Phiếu đánh giá', surveyEdit: 'Soạn câu hỏi', surveyResults: 'Kết quả', surveyHint: 'Tự soạn câu hỏi cho buổi này rồi bấm "Gửi cho mọi người": mọi người đã điểm danh nhận thông báo (chuông + đẩy) và trả lời ngay trên CMS. Gửi lần nữa là nhắc những người chưa trả lời.', qText: 'Nội dung câu hỏi', typeRating: 'Chấm mức hài lòng (5 mức)', typeChoice: 'Chọn một đáp án', typeText: 'Viết tự do', required: 'Bắt buộc', optionsHint: 'Mỗi đáp án một dòng (2–10 đáp án)', addQuestion: 'Thêm câu hỏi', sendSurvey: 'Gửi cho mọi người', sendAsk: 'Gửi phiếu cho {{n}} người đã điểm danh?', remind: 'Nhắc người chưa trả lời', remindAsk: 'Nhắc những người chưa trả lời (tối đa một lần mỗi ngày)?', surveySent: 'Đã gửi cho {{n}} người.', noResults: 'Chưa có câu trả lời nào.', responded: 'Đã trả lời: {{n}}/{{total}} người', average: 'Trung bình',  checks: 'Vòng kiểm tra', answered: 'Đã trả lời phiếu', yes: 'Đã trả lời', missedCheck: 'Thiếu vòng kiểm tra', suspectLeft: 'Nghi bỏ về', present: 'Xác nhận có mặt', presentAsk: 'Xác nhận người này vẫn có mặt (ghi quét tay cho các vòng kiểm tra còn thiếu)?',
      avgRating: 'Đánh giá TB', rating: 'Đánh giá', tabSessions: 'Buổi đào tạo', tabStats: 'Thống kê tham gia', tabRewards: 'Lịch sử phát phiếu', title: 'Tên buổi đào tạo', trainer: 'Giảng viên', lateMinutes: 'Cho phép vào muộn (phút)', lateHint: 'Quét VÀO sau giờ bắt đầu quá số phút này sẽ ghi là đi muộn (vẫn được tính).',
      note: 'Ghi chú', attendees: 'Đủ vào+ra / đã vào', status: 'Trạng thái', cancelled: 'Đã huỷ', done: 'Đã xong', running: 'Đang diễn ra', upcoming: 'Sắp tới',
      showQr: 'Màn chiếu QR', list: 'Danh sách', create: 'Tạo buổi đào tạo', edit: 'Sửa buổi đào tạo', save: 'Lưu', close: 'Đóng', saved: 'Đã lưu', cancelAsk: 'Huỷ buổi này? Các lượt điểm danh không còn được tính.', restore: 'Khôi phục',
      howItWorks: 'Cách dùng: tạo buổi → mở "Màn chiếu QR" trên máy chiếu. Đầu buổi để mã VÀO, cuối buổi chuyển sang mã RA. Mã đổi mỗi 30 giây, chỉ tính tham gia khi có cả vào và ra; mỗi điện thoại chỉ điểm danh cho một người.',
      name: 'Họ tên', code: 'Mã NV', dept: 'Bộ phận', flags: 'Tình trạng', counted: 'Đã tính', noOut: 'Chưa quét RA', noIn: 'Chưa quét VÀO', manual: 'Nhập tay', sameDevice: 'Trùng điện thoại', removeAsk: 'Xoá lượt điểm danh này?',
      empCode: 'Mã NV', addManual: 'Thêm / sửa tay', attendeeSummary: 'Đủ vào + ra: {{done}} / {{total}} người',
      tileDue: 'Đủ {{n}} buổi, chưa phát phiếu', tilePeople: 'Người đã tham gia (ít nhất 1 buổi)', statsHint: 'Mỗi buổi tham gia đủ (có cả vào và ra) tính 1 lần. Đủ {{n}} lần thì nút "Đã phát phiếu" mở. HR tự in và phát phiếu, CMS chỉ ghi nhận và đưa bộ đếm của người đó về 0.',
      search: 'Tìm tên, mã NV, bộ phận', onlyDue: 'Chỉ người đủ {{n}} lần', pending: 'Số lần (chưa phát)', total: 'Tổng từ trước', lastAt: 'Lần gần nhất', lastReward: 'Phát phiếu gần nhất',
      rewardBtn: 'Đã phát phiếu', rewardAsk: 'Đánh dấu đã phát phiếu cho {{name}}? {{n}} buổi sẽ được chốt và bộ đếm về 0.', rewardOk: 'Đã phát', rewardDone: 'Đã ghi nhận phát phiếu cho {{name}} ({{n}} buổi), bộ đếm về 0.',
      issued: 'Đã phát phiếu', counting: 'Đang đếm', notCounted: 'Chưa tính (thiếu vào / ra)', sessions: 'Số buổi', issuedAt: 'Lúc phát', issuedBy: 'Người ghi nhận', undo: 'Huỷ (bấm nhầm)', undoAsk: 'Huỷ lần phát này? Các buổi được tính lại vào bộ đếm.',
    },
  },
}
const en = {
  nav: { trainingScan: 'Training check-in', trainingScanDesc: 'Scan the QR code on the screen to check in / out of a training session', trainingManage: 'Manage training sessions', trainingManageDesc: 'Create sessions, show the check-in QR, view attendance stats and mark vouchers as handed out' },
  tr: {
    time: 'Time', location: 'Location', in: 'Check-in', out: 'Check-out', back: 'Back', notReady: 'Training attendance is not installed yet (run script 101_training_attendance.sql).',
    scan: {
      checkOk: 'Presence confirmed', 
      howTo: 'Scan the QR code on the projector screen with your phone camera (IN code at the start, OUT code at the end). You must check in AND out to count as attended.',
      inOk: 'Checked IN', inAlready: 'You already checked in', outOk: 'Checked OUT, attendance counted', outAlready: 'You already checked out',
      late: 'late', mustOut: 'Remember to scan the OUT code at the end, otherwise this session will not count.', counted: 'This session counts as attended.'
    },
    err: {
      no_survey: 'The feedback form has not been sent for this session.', required: 'Please answer the required questions.', generic: 'Could not check in, please scan the QR code on the screen again.', bad_token: 'The QR code expired or is wrong. Scan the code currently on the screen (not a photo of it).',
      too_early: 'It is not time for this check yet. The OUT code is only accepted near the end.', closed: 'The session has ended or was cancelled.', no_checkin: 'You did not check IN, so you cannot check OUT.',
      device_used: 'This phone was already used to check in someone else. Everyone must use their own phone.', network: 'You can only check in on the company Wi-Fi.',
      person_not_found: 'No employee found for this code (a CMS account is required).', not_found: 'Training session not found.', table_missing: 'Feature not installed (missing tables).', invalid_input: 'Invalid input.', no_pending: 'This person has nothing pending.', forbidden: 'You do not have access.',
    },
    rate: { lv: { 5: 'Very satisfied', 4: 'Satisfied', 3: 'Neutral', 2: 'Not very satisfied', 1: 'Dissatisfied' } },
    survey: { title: 'Training feedback form', send: 'Send feedback', update: 'Update feedback', thanks: 'Thanks for your feedback!', done: 'You already answered. You can edit and resend.', needAll: 'Please answer the questions marked *.' },
    display: {
      chk: 'CHECK', chkTitle: 'SCAN TO CONFIRM YOU ARE STILL HERE', chkHint: 'Open a mid-session check: anyone checked in who does not scan in time is flagged as possibly left and the session will not count.', minutes: 'min', chkOpen: 'Open check', chkLeft: '{{m}}:{{s}} left', chkHits: '{{n}} scanned', chkClose: 'Close', in: 'IN QR', out: 'OUT QR', full: 'Full screen', inTitle: 'SCAN TO CHECK IN', outTitle: 'SCAN TO CHECK OUT', refresh: 'Code changes in {{s}}s', outLater: 'OUT code accepted from {{t}}.', hint: 'Open this page on the projector. The code changes every 30 seconds, so screenshots do not work.' },
    m: {
      surveyCol: 'Feedback form', sent: 'Sent', draft: 'Not sent', survey: 'Feedback form', surveyEdit: 'Edit questions', surveyResults: 'Results', surveyHint: 'Write your own questions for this session, then press "Send to everyone": all checked-in people get a notification and answer in CMS. Sending again reminds those who have not answered.', qText: 'Question text', typeRating: 'Satisfaction rating (5 levels)', typeChoice: 'Pick one', typeText: 'Free text', required: 'Required', optionsHint: 'One option per line (2–10)', addQuestion: 'Add question', sendSurvey: 'Send to everyone', sendAsk: 'Send the form to {{n}} people who checked in?', remind: 'Remind non-responders', remindAsk: 'Remind people who have not answered (once a day)?', surveySent: 'Sent to {{n}} people.', noResults: 'No answers yet.', responded: 'Answered: {{n}}/{{total}} people', average: 'Average', checks: 'Checks', answered: 'Answered form', yes: 'Answered', missedCheck: 'Missed check', suspectLeft: 'Maybe left', present: 'Confirm present', presentAsk: 'Confirm this person is still present (records manual scans for missed checks)?',
      avgRating: 'Avg. rating', rating: 'Rating', tabSessions: 'Sessions', tabStats: 'Attendance stats', tabRewards: 'Voucher history', title: 'Session title', trainer: 'Trainer', lateMinutes: 'Late allowance (minutes)', lateHint: 'Checking in later than this after the start is marked late (still counted).',
      note: 'Note', attendees: 'In+out / checked in', status: 'Status', cancelled: 'Cancelled', done: 'Finished', running: 'In progress', upcoming: 'Upcoming',
      showQr: 'QR screen', list: 'Attendees', create: 'Create session', edit: 'Edit session', save: 'Save', close: 'Close', saved: 'Saved', cancelAsk: 'Cancel this session? Its check-ins stop counting.', restore: 'Restore',
      howItWorks: 'How: create a session → open "QR screen" on the projector. Show the IN code at the start and switch to the OUT code at the end. The code changes every 30 s; attendance counts only with both in and out; one phone can check in only one person.',
      name: 'Name', code: 'Emp. code', dept: 'Department', flags: 'Status', counted: 'Counted', noOut: 'No check-out', noIn: 'No check-in', manual: 'Manual', sameDevice: 'Same phone', removeAsk: 'Remove this check-in?',
      empCode: 'Emp. code', addManual: 'Add / edit manually', attendeeSummary: 'In + out: {{done}} / {{total}} people',
      tileDue: '{{n}} sessions, voucher not handed out', tilePeople: 'People with at least 1 session', statsHint: 'Each session with both check-in and check-out counts once. At {{n}} the "Voucher handed out" button unlocks. HR prints and hands out the voucher; CMS only records it and resets that person\'s counter to 0.',
      search: 'Search name, code, department', onlyDue: 'Only people with {{n}}+', pending: 'Count (pending)', total: 'Total ever', lastAt: 'Last session', lastReward: 'Last voucher',
      rewardBtn: 'Voucher handed out', rewardAsk: 'Mark voucher handed out to {{name}}? {{n}} sessions are settled and the counter goes to 0.', rewardOk: 'Handed out', rewardDone: 'Recorded for {{name}} ({{n}} sessions), counter reset to 0.',
      issued: 'Voucher given', counting: 'Counting', notCounted: 'Not counted (missing in / out)', sessions: 'Sessions', issuedAt: 'Issued at', issuedBy: 'Recorded by', undo: 'Undo (mistake)', undoAsk: 'Undo this? The sessions count again.',
    },
  },
}
const ko = {
  nav: { trainingScan: '교육 출석', trainingScanDesc: '화면의 QR 코드를 스캔하여 교육 입실/퇴실 출석', trainingManage: '교육 관리', trainingManageDesc: '교육 생성, 출석 QR 화면, 참석 통계, 교환권 지급 표시' },
  tr: {
    time: '시간', location: '장소', in: '입실', out: '퇴실', back: '뒤로', notReady: '교육 출석 기능이 설치되지 않았습니다 (101_training_attendance.sql 실행 필요).',
    scan: {
      checkOk: '재실 확인 완료', 
      howTo: '교육장 화면의 QR 코드를 휴대폰 카메라로 스캔하세요 (시작 시 입실, 종료 시 퇴실). 입실과 퇴실을 모두 해야 참석으로 인정됩니다.',
      inOk: '입실 완료', inAlready: '이미 입실했습니다', outOk: '퇴실 완료, 참석 인정', outAlready: '이미 퇴실했습니다', late: '지각', mustOut: '종료 시 퇴실 QR을 꼭 스캔하세요. 하지 않으면 참석으로 인정되지 않습니다.', counted: '이 교육은 참석으로 인정되었습니다.'
    },
    err: {
      no_survey: '이 교육의 설문이 아직 발송되지 않았습니다.', required: '필수 문항에 답해 주세요.', generic: '출석하지 못했습니다. 화면의 QR을 다시 스캔하세요.', bad_token: 'QR 코드가 만료되었거나 올바르지 않습니다. 화면에 현재 표시된 코드를 스캔하세요 (사진 불가).',
      too_early: '아직 출석 시간이 아닙니다. 퇴실 코드는 종료 직전에만 가능합니다.', closed: '교육이 종료되었거나 취소되었습니다.', no_checkin: '입실하지 않아 퇴실할 수 없습니다.',
      device_used: '이 휴대폰은 이미 다른 사람의 출석에 사용되었습니다. 본인 휴대폰을 사용하세요.', network: '회사 Wi-Fi에서만 출석할 수 있습니다.', person_not_found: '해당 사번을 찾을 수 없습니다 (CMS 계정 필요).', not_found: '교육을 찾을 수 없습니다.', table_missing: '기능이 설치되지 않았습니다.', invalid_input: '입력이 올바르지 않습니다.', no_pending: '지급할 항목이 없습니다.', forbidden: '권한이 없습니다.',
    },
    rate: { lv: { 5: '매우 만족', 4: '만족', 3: '보통', 2: '부족', 1: '미흡' } },
    survey: { title: '교육 평가 설문', send: '평가 제출', update: '평가 수정', thanks: '평가해 주셔서 감사합니다!', done: '이미 응답했습니다. 수정 후 다시 제출할 수 있습니다.', needAll: '* 표시 문항에 답해 주세요.' },
    display: {
      chk: '확인', chkTitle: '스캔하여 재실 확인', chkHint: '교육 중간 확인 라운드를 엽니다. 입실했지만 제때 스캔하지 않으면 이탈 의심으로 표시되고 참석으로 인정되지 않습니다.', minutes: '분', chkOpen: '확인 라운드 열기', chkLeft: '{{m}}:{{s}} 남음', chkHits: '{{n}}명 스캔', chkClose: '닫기', in: '입실 QR', out: '퇴실 QR', full: '전체 화면', inTitle: '스캔하여 입실', outTitle: '스캔하여 퇴실', refresh: '{{s}}초 후 코드 변경', outLater: '퇴실 코드는 {{t}}부터 가능합니다.', hint: '프로젝터에서 이 페이지를 여세요. 코드는 30초마다 바뀌어 캡처가 소용없습니다.' },
    m: {
      surveyCol: '평가 설문', sent: '발송됨', draft: '미발송', survey: '평가 설문', surveyEdit: '문항 편집', surveyResults: '결과', surveyHint: '이 교육의 문항을 직접 작성한 뒤 "전체 발송"을 누르면 출석한 모든 사람에게 알림이 가고 CMS에서 응답합니다. 다시 누르면 미응답자에게 알림합니다.', qText: '문항 내용', typeRating: '만족도(5단계)', typeChoice: '하나 선택', typeText: '자유 서술', required: '필수', optionsHint: '한 줄에 하나(2–10개)', addQuestion: '문항 추가', sendSurvey: '전체 발송', sendAsk: '출석한 {{n}}명에게 발송할까요?', remind: '미응답자 알림', remindAsk: '미응답자에게 알릴까요?(하루 1회)', surveySent: '{{n}}명에게 발송했습니다.', noResults: '응답이 없습니다.', responded: '응답: {{n}}/{{total}}명', average: '평균', checks: '확인 라운드', answered: '설문 응답', yes: '응답함', missedCheck: '확인 누락', suspectLeft: '이탈 의심', present: '재실 확인', presentAsk: '이 사람이 재실 중임을 확인할까요? (누락된 라운드에 수동 기록)',
      avgRating: '평균 평가', rating: '평가', tabSessions: '교육 목록', tabStats: '참석 통계', tabRewards: '지급 내역', title: '교육명', trainer: '강사', lateMinutes: '지각 허용(분)', lateHint: '시작 후 이 시간이 지나 입실하면 지각으로 표시됩니다(참석은 인정).',
      note: '비고', attendees: '입퇴실 / 입실', status: '상태', cancelled: '취소됨', done: '종료', running: '진행 중', upcoming: '예정',
      showQr: 'QR 화면', list: '참석자', create: '교육 생성', edit: '교육 수정', save: '저장', close: '닫기', saved: '저장됨', cancelAsk: '이 교육을 취소할까요? 출석이 집계되지 않습니다.', restore: '복원',
      howItWorks: '사용법: 교육 생성 → 프로젝터에서 "QR 화면" 열기. 시작 시 입실 코드, 종료 시 퇴실 코드. 코드는 30초마다 변경되며 입실·퇴실 모두 있어야 참석 인정, 휴대폰 1대로는 1명만 출석 가능.',
      name: '이름', code: '사번', dept: '부서', flags: '상태', counted: '인정', noOut: '퇴실 없음', noIn: '입실 없음', manual: '수동', sameDevice: '동일 휴대폰', removeAsk: '이 출석을 삭제할까요?',
      empCode: '사번', addManual: '수동 추가/수정', attendeeSummary: '입퇴실 완료: {{done}} / {{total}}명',
      tileDue: '{{n}}회 달성, 미지급', tilePeople: '1회 이상 참석자', statsHint: '입실·퇴실 모두 한 교육은 1회로 집계됩니다. {{n}}회가 되면 "교환권 지급" 버튼이 활성화됩니다. 교환권은 HR이 직접 인쇄·지급하며 CMS는 기록하고 카운터를 0으로 되돌립니다.',
      search: '이름, 사번, 부서 검색', onlyDue: '{{n}}회 이상만', pending: '횟수(미지급)', total: '누적', lastAt: '최근 참석', lastReward: '최근 지급',
      rewardBtn: '교환권 지급 완료', rewardAsk: '{{name}}에게 지급 완료로 표시할까요? {{n}}회가 정산되고 카운터가 0이 됩니다.', rewardOk: '지급함', rewardDone: '{{name}} 지급 기록({{n}}회), 카운터 0.',
      issued: '지급됨', counting: '집계 중', notCounted: '미집계(입/퇴실 누락)', sessions: '횟수', issuedAt: '지급 시각', issuedBy: '기록자', undo: '취소(실수)', undoAsk: '취소할까요? 해당 교육이 다시 집계됩니다.',
    },
  },
}
export const TRAINING_BUNDLES = { vi, en, ko }
