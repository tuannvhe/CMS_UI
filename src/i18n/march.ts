/** Chữ của "Hành quân": đợt đi, người đi, form đánh giá bắt buộc sau khi về, kết quả đánh giá. */
const vi = {
  nav: { marchMy: 'Hành quân của tôi', marchMyDesc: 'Các đợt hành quân bạn đã đi và form đánh giá sau khi về', marchManage: 'Quản lý hành quân', marchManageDesc: 'Tạo đợt đi, thêm người, theo dõi ai đã đi, xem đánh giá và xuất Excel' },
  mc: {
    notReady: 'Chức năng hành quân chưa được cài đặt', round: 'Đợt {{n}}', dates: 'Ngày đi – ngày về', from: 'Ngày đi', to: 'Ngày về', location: 'Địa điểm', name: 'Họ tên', code: 'Mã NV', dept: 'Bộ phận', close: 'Đóng', save: 'Lưu', saved: 'Đã lưu', back: 'Quay lại', next: 'Tiếp tục',
    err: {
      generic: 'Có lỗi xảy ra, vui lòng thử lại.', table_missing: 'Chức năng chưa được cài đặt.', not_found: 'Không tìm thấy đợt hành quân.', invalid_input: 'Thông tin chưa hợp lệ.', bad_dates: 'Ngày về phải từ ngày đi trở đi và không quá 60 ngày.',
      bad_close_date: 'Hạn cuối đánh giá phải sau ngày về.', has_answers: 'Đã có người gửi đánh giá nên không làm được. Chỉ sửa được câu chữ, phần và bắt buộc hay không.', not_member: 'Bạn không có trong danh sách của đợt này.', not_open: 'Form mở từ ngày sau khi về.',
      closed: 'Đã hết hạn đánh giá đợt này.', answered: 'Bạn đã gửi đánh giá đợt này rồi.', required: 'Còn câu bắt buộc chưa trả lời.', no_survey: 'Đợt này không có form đánh giá.', no_people: 'Chưa chọn người nào.', not_started: 'Đợt chưa đi nên chưa đánh fail được.', fail_absent: 'Người không đi thì không đánh fail được.', not_answered: 'Người này chưa gửi đánh giá nên chưa có gì để sửa.',
    },
    st: { off: 'Không cần đánh giá', waiting: 'Chưa tới ngày đánh giá', open: 'Cần đánh giá', closed: 'Đã hết hạn', answered: 'Đã đánh giá' },
    my: { empty: 'Bạn chưa có trong danh sách đợt hành quân nào.', fill: 'Đánh giá ngay', view: 'Xem lại' },
    form: {
      title: 'Đánh giá sau hành quân', lock: 'Bạn cần gửi đánh giá này thì mới dùng tiếp các màn khác của CMS.', who: 'Người đánh giá', general: 'Câu hỏi', required: 'Các câu có dấu * là bắt buộc', scale: 'Chấm từ 1 (thấp nhất) đến 5 (cao nhất)', low: 'Thấp nhất', high: 'Cao nhất', other: 'Mục khác', otherPh: 'Ghi rõ', progress: 'Đã trả lời {{done}}/{{total}} câu bắt buộc',
      send: 'Gửi đánh giá', sent: 'Đã gửi đánh giá. Cảm ơn bạn!', once: 'Mỗi người gửi một lần. Cần sửa lại sau khi gửi thì báo HR.', thanks: 'Cảm ơn bạn đã đánh giá', thanksAt: 'Đã gửi lúc {{at}}', waiting: 'Chưa tới ngày đánh giá', waitingSub: 'Form mở từ {{d}}, sau khi đoàn về.', closed: 'Đã hết hạn đánh giá', closedSub: 'Đợt này không nhận thêm đánh giá.', off: 'Đợt này không cần đánh giá', due: 'Hạn cuối {{d}}', toMine: 'Về danh sách của tôi',
    },
    gate: { kicker: 'Đánh giá sau hành quân', title: 'Chúc mừng bạn đã hoàn thành hành quân!', body: 'Bạn đã đi đợt "{{title}}". Vui lòng gửi đánh giá để tiếp tục dùng CMS.', s1: 'Chấm điểm phần đào tạo và teamwork', s2: 'Chấm điểm phần đi bộ hành quân', s3: 'Góp ý cho lần sau', go: 'Đánh giá ngay', back: 'Ngày về {{d}}', note: 'Chỉ mất vài phút, mỗi đợt gửi một lần.' },
    m: {
      tabEvents: 'Đợt hành quân', tabPeople: 'Người đã đi', create: 'Tạo đợt mới', edit: 'Sửa đợt hành quân', title: 'Tên đợt', roundNo: 'Đợt số', note: 'Ghi chú', titlePh: 'Đào tạo nâng cao hành quân 40km lần thứ 21',
      surveyOn: 'Bắt buộc đánh giá sau khi về', surveyOnHint: 'Từ ngày sau ngày về, ai đã đi mà chưa gửi đánh giá thì bị khoá các màn khác cho tới khi gửi xong.', closeDate: 'Hạn cuối đánh giá', closeDateHint: 'Để trống thì không có hạn.',
      people: 'Người đi', reviews: 'Đánh giá', status: 'Trạng thái', cancelled: 'Đã huỷ', upcoming: 'Sắp đi', running: 'Đang đi', done: 'Đã về', absentN: '{{n}} không đi',
      btnPeople: 'Người đi', btnEdit: 'Sửa', btnForm: 'Form', btnResults: 'Đánh giá', cancel: 'Huỷ đợt', cancelAsk: 'Huỷ đợt này? Người trong danh sách không phải đánh giá nữa. Có thể khôi phục.', restore: 'Khôi phục', export: 'Xuất Excel', exportRoster: 'Danh sách kèm ảnh', exportResults: 'Kết quả đánh giá',
      tileRounds: 'Đợt đã đi', tilePeople: 'Người đã đi', tileTurns: 'Lượt đi', tileWait: 'Chưa đánh giá',
      tabMembers: 'Danh sách đi ({{n}})', tabAdd: 'Thêm người', search: 'Tìm tên, mã NV, bộ phận', allDepts: 'Tất cả bộ phận', failed: 'Fail', markFailed: 'Đánh dấu fail', unmarkFailed: 'Bỏ fail', failedN: '{{n}} fail', redo: 'Phải đi lại', redoN: 'Phải đi lại ({{n}})', pickNew: 'Chưa đi lần nào', wentBefore: 'Đã đi {{r}}', failedBefore: 'Fail {{r}}, phải đi lại', warnPick: '{{n}} người đang chọn đã đi rồi', warnPaste: '{{n}} mã đang dán là người đã đi rồi', warnMembers: '{{n}} người trong danh sách đã đi đợt trước', times: 'Số lần đã đi', never: 'Chưa đi', addN: 'Thêm {{n}} người', pasteLabel: 'Hoặc dán danh sách mã NV', pastePh: 'Dán từ Excel, mỗi mã một dòng', pasteAdd: 'Thêm theo mã',
      added: 'Đã thêm {{n}} người.', already: '{{n}} người đã có sẵn.', notFound: 'Không tìm thấy mã: {{list}}', noAccount: 'Chưa có tài khoản CMS', noAccountHint: '{{n}} người chưa có tài khoản CMS nên không tự điền form được.',
      went: 'Đã đi', willGo: 'Sẽ đi', absent: 'Không đi', markAbsent: 'Đánh dấu không đi', markWent: 'Đánh dấu có đi', remove: 'Xoá khỏi danh sách', removeAsk: 'Xoá {{n}} người khỏi đợt này?', answered: 'Đã đánh giá', notAnswered: 'Chưa đánh giá', answeredCol: 'Đánh giá', viewAnswers: 'Xem', all: 'Tất cả', selected: 'Đã chọn {{n}}',
      remind: 'Nhắc người chưa đánh giá', remindAsk: 'Gửi thông báo nhắc {{n}} người chưa đánh giá?', reminded: 'Đã nhắc {{n}} người (mỗi người nhận tối đa một lần mỗi ngày).',
      formEdit: 'Câu hỏi của form', intro: 'Lời mở đầu', formHint: 'Đợt mới lấy sẵn câu hỏi của đợt gần nhất. Tên, mã NV và bộ phận hệ thống tự điền.', formLocked: 'Đã có người gửi đánh giá: chỉ sửa được câu chữ, tên phần và bắt buộc hay không.', section: 'Phần', qText: 'Nội dung câu hỏi', type: { rating: 'Chấm 1 đến 5', choice: 'Chọn một đáp án', text: 'Tự viết' }, req: 'Bắt buộc', allowOther: 'Cho ghi "Mục khác"', optionsPh: 'Mỗi dòng một đáp án', addQ: 'Thêm câu hỏi', up: 'Lên', down: 'Xuống', del: 'Xoá câu',
      editAnswers: 'Sửa câu trả lời', editNote: 'Thay đổi được ghi vào nhật ký thao tác kèm tên người sửa.', byQuestion: 'Theo câu hỏi', byPerson: 'Theo từng người', responded: '{{n}}/{{total}} người đã đánh giá', average: 'Điểm trung bình', noAnswers: 'Chưa có đánh giá nào.', nAnswers: '{{n}} người trả lời', at: 'Gửi lúc', lastDate: 'Lần gần nhất', rounds: 'Các đợt đã đi', openForm: 'Xem đánh giá',
    },
  },
}
const en: typeof vi = {
  nav: { marchMy: 'My marches', marchMyDesc: 'March rounds you joined and the feedback form afterwards', marchManage: 'March management', marchManageDesc: 'Create rounds, add people, track who has gone, review feedback and export to Excel' },
  mc: {
    notReady: 'The march feature is not installed yet', round: 'Round {{n}}', dates: 'Departure – return', from: 'Departure', to: 'Return', location: 'Place', name: 'Full name', code: 'Employee ID', dept: 'Department', close: 'Close', save: 'Save', saved: 'Saved', back: 'Back', next: 'Next',
    err: {
      generic: 'Something went wrong, please try again.', table_missing: 'This feature is not installed yet.', not_found: 'March round not found.', invalid_input: 'Some information is not valid.', bad_dates: 'The return date must be on or after the departure date, within 60 days.',
      bad_close_date: 'The feedback deadline must be after the return date.', has_answers: 'Someone has already sent feedback, so this cannot be done. Only wording, section and required can be changed.', not_member: 'You are not on the list of this round.', not_open: 'The form opens the day after the return.',
      closed: 'The feedback period of this round is over.', answered: 'You have already sent feedback for this round.', required: 'Some required questions are not answered.', no_survey: 'This round has no feedback form.', no_people: 'No one is selected.', not_started: 'This round has not started, so no one can be marked as failed.', fail_absent: 'People who did not go cannot be marked as failed.', not_answered: 'This person has not sent feedback yet, so there is nothing to edit.',
    },
    st: { off: 'No feedback needed', waiting: 'Not open yet', open: 'Feedback needed', closed: 'Closed', answered: 'Feedback sent' },
    my: { empty: 'You are not on the list of any march round yet.', fill: 'Give feedback', view: 'View' },
    form: {
      title: 'Feedback after the march', lock: 'Send this feedback to continue using the other CMS screens.', who: 'Your details', general: 'Questions', required: 'Questions marked * are required', scale: 'Score from 1 (lowest) to 5 (highest)', low: 'Lowest', high: 'Highest', other: 'Other', otherPh: 'Please specify', progress: '{{done}}/{{total}} required questions answered',
      send: 'Send feedback', sent: 'Feedback sent. Thank you!', once: 'You can send it once. If something needs changing afterwards, contact HR.', thanks: 'Thank you for your feedback', thanksAt: 'Sent at {{at}}', waiting: 'Not open yet', waitingSub: 'The form opens on {{d}}, after the return.', closed: 'Feedback is closed', closedSub: 'This round no longer accepts feedback.', off: 'This round needs no feedback', due: 'Deadline {{d}}', toMine: 'Back to my rounds',
    },
    gate: { kicker: 'Feedback after the march', title: 'Congratulations on finishing the march!', body: 'You joined "{{title}}". Please send your feedback to continue using CMS.', s1: 'Rate the training and teamwork', s2: 'Rate the march', s3: 'Suggest improvements', go: 'Give feedback', back: 'Returned {{d}}', note: 'It takes a few minutes, once per round.' },
    m: {
      tabEvents: 'March rounds', tabPeople: 'People who have gone', create: 'New round', edit: 'Edit march round', title: 'Name', roundNo: 'Round no.', note: 'Note', titlePh: '21st 40km march training',
      surveyOn: 'Feedback is required after the return', surveyOnHint: 'From the day after the return, anyone who went and has not sent feedback cannot use other screens until they do.', closeDate: 'Feedback deadline', closeDateHint: 'Leave empty for no deadline.',
      people: 'People', reviews: 'Feedback', status: 'Status', cancelled: 'Cancelled', upcoming: 'Upcoming', running: 'In progress', done: 'Returned', absentN: '{{n}} absent',
      btnPeople: 'People', btnEdit: 'Edit', btnForm: 'Form', btnResults: 'Feedback', cancel: 'Cancel round', cancelAsk: 'Cancel this round? People on the list no longer have to give feedback. You can restore it.', restore: 'Restore', export: 'Export Excel', exportRoster: 'List with photos', exportResults: 'Feedback results',
      tileRounds: 'Rounds done', tilePeople: 'People who have gone', tileTurns: 'Participations', tileWait: 'Feedback missing',
      tabMembers: 'On the list ({{n}})', tabAdd: 'Add people', search: 'Search name, ID, department', allDepts: 'All departments', failed: 'Failed', markFailed: 'Mark as failed', unmarkFailed: 'Undo failed', failedN: '{{n}} failed', redo: 'Must go again', redoN: 'Must go again ({{n}})', pickNew: 'Never went', wentBefore: 'Went: {{r}}', failedBefore: 'Failed {{r}}, must go again', warnPick: '{{n}} selected people have already gone', warnPaste: '{{n}} pasted IDs belong to people who have already gone', warnMembers: '{{n}} people on the list went on an earlier round', times: 'Times gone', never: 'Never', addN: 'Add {{n}} people', pasteLabel: 'Or paste employee IDs', pastePh: 'Paste from Excel, one ID per line', pasteAdd: 'Add by ID',
      added: 'Added {{n}} people.', already: '{{n}} were already on the list.', notFound: 'IDs not found: {{list}}', noAccount: 'No CMS account', noAccountHint: '{{n}} people have no CMS account, so they cannot fill in the form.',
      went: 'Went', willGo: 'Going', absent: 'Did not go', markAbsent: 'Mark as not gone', markWent: 'Mark as gone', remove: 'Remove from list', removeAsk: 'Remove {{n}} people from this round?', answered: 'Sent', notAnswered: 'Not sent', answeredCol: 'Feedback', viewAnswers: 'View', all: 'All', selected: '{{n}} selected',
      remind: 'Remind those missing', remindAsk: 'Send a reminder to {{n}} people?', reminded: 'Reminded {{n}} people (each person gets at most one a day).',
      formEdit: 'Form questions', intro: 'Introduction', formHint: 'A new round starts with the questions of the latest round. Name, employee ID and department are filled in automatically.', formLocked: 'Feedback has been sent: only wording, section and required can be changed.', section: 'Section', qText: 'Question', type: { rating: 'Score 1 to 5', choice: 'Single choice', text: 'Free text' }, req: 'Required', allowOther: 'Allow "Other"', optionsPh: 'One option per line', addQ: 'Add question', up: 'Up', down: 'Down', del: 'Delete question',
      editAnswers: 'Edit answers', editNote: 'Changes are recorded in the activity log with your name.', byQuestion: 'By question', byPerson: 'By person', responded: '{{n}}/{{total}} people sent feedback', average: 'Average score', noAnswers: 'No feedback yet.', nAnswers: '{{n}} answers', at: 'Sent at', lastDate: 'Latest', rounds: 'Rounds', openForm: 'View feedback',
    },
  },
}
const ko: typeof vi = {
  nav: { marchMy: '나의 행군', marchMyDesc: '참가한 행군 차수와 복귀 후 평가 설문', marchManage: '행군 관리', marchManageDesc: '차수 등록, 인원 추가, 참가 이력, 평가 결과 및 엑셀 내보내기' },
  mc: {
    notReady: '행군 기능이 아직 설치되지 않았습니다', round: '{{n}}차', dates: '출발일 – 복귀일', from: '출발일', to: '복귀일', location: '장소', name: '성명', code: '사번', dept: '부서', close: '닫기', save: '저장', saved: '저장했습니다', back: '이전', next: '다음',
    err: {
      generic: '오류가 발생했습니다. 다시 시도해 주세요.', table_missing: '기능이 아직 설치되지 않았습니다.', not_found: '행군 차수를 찾을 수 없습니다.', invalid_input: '입력 내용이 올바르지 않습니다.', bad_dates: '복귀일은 출발일 이후이며 60일 이내여야 합니다.',
      bad_close_date: '평가 마감일은 복귀일 이후여야 합니다.', has_answers: '이미 제출된 평가가 있어 처리할 수 없습니다. 문구, 구분, 필수 여부만 수정할 수 있습니다.', not_member: '이 차수의 명단에 없습니다.', not_open: '설문은 복귀 다음 날부터 열립니다.',
      closed: '평가 기간이 끝났습니다.', answered: '이미 평가를 제출했습니다.', required: '필수 문항이 남아 있습니다.', no_survey: '이 차수에는 평가 설문이 없습니다.', no_people: '선택된 인원이 없습니다.', not_started: '아직 출발하지 않아 미통과 처리할 수 없습니다.', fail_absent: '불참자는 미통과 처리할 수 없습니다.', not_answered: '아직 평가를 제출하지 않아 수정할 내용이 없습니다.',
    },
    st: { off: '평가 불필요', waiting: '평가 전', open: '평가 필요', closed: '마감', answered: '평가 완료' },
    my: { empty: '참가 명단에 포함된 행군이 없습니다.', fill: '평가하기', view: '보기' },
    form: {
      title: '행군 후 평가', lock: '평가를 제출해야 CMS의 다른 화면을 사용할 수 있습니다.', who: '평가자', general: '문항', required: '* 표시는 필수 문항입니다', scale: '1점(가장 낮음)부터 5점(가장 높음)', low: '가장 낮음', high: '가장 높음', other: '기타', otherPh: '내용을 입력하세요', progress: '필수 문항 {{done}}/{{total}} 응답',
      send: '평가 제출', sent: '평가를 제출했습니다. 감사합니다!', once: '한 번만 제출할 수 있습니다. 제출 후 수정이 필요하면 HR에 문의하세요.', thanks: '평가해 주셔서 감사합니다', thanksAt: '제출 시각 {{at}}', waiting: '아직 평가 기간이 아닙니다', waitingSub: '복귀 후 {{d}}부터 열립니다.', closed: '평가가 마감되었습니다', closedSub: '이 차수는 더 이상 평가를 받지 않습니다.', off: '이 차수는 평가가 필요 없습니다', due: '마감 {{d}}', toMine: '내 목록으로',
    },
    gate: { kicker: '행군 후 평가', title: '행군 완주를 축하합니다!', body: '"{{title}}"에 참가하셨습니다. 평가를 제출하면 CMS를 계속 사용할 수 있습니다.', s1: '교육 및 팀워크 평가', s2: '행군 활동 평가', s3: '다음 행사를 위한 의견', go: '평가하기', back: '복귀일 {{d}}', note: '몇 분이면 됩니다. 차수마다 한 번 제출합니다.' },
    m: {
      tabEvents: '행군 차수', tabPeople: '참가 이력', create: '새 차수', edit: '행군 차수 수정', title: '이름', roundNo: '차수', note: '비고', titlePh: '제21차 40km 행군 심화교육',
      surveyOn: '복귀 후 평가 필수', surveyOnHint: '복귀 다음 날부터 참가자가 평가를 제출하지 않으면 다른 화면을 사용할 수 없습니다.', closeDate: '평가 마감일', closeDateHint: '비워 두면 마감이 없습니다.',
      people: '인원', reviews: '평가', status: '상태', cancelled: '취소됨', upcoming: '예정', running: '진행 중', done: '복귀', absentN: '불참 {{n}}명',
      btnPeople: '인원', btnEdit: '수정', btnForm: '설문', btnResults: '평가', cancel: '차수 취소', cancelAsk: '이 차수를 취소할까요? 명단의 인원은 평가하지 않아도 됩니다. 복원할 수 있습니다.', restore: '복원', export: '엑셀 내보내기', exportRoster: '사진 포함 명단', exportResults: '평가 결과',
      tileRounds: '완료 차수', tilePeople: '참가 인원', tileTurns: '참가 횟수', tileWait: '미평가',
      tabMembers: '명단 ({{n}})', tabAdd: '인원 추가', search: '이름, 사번, 부서 검색', allDepts: '전체 부서', failed: '미통과', markFailed: '미통과 처리', unmarkFailed: '미통과 취소', failedN: '미통과 {{n}}명', redo: '재참가 필요', redoN: '재참가 필요 ({{n}})', pickNew: '미참가자', wentBefore: '참가함: {{r}}', failedBefore: '{{r}} 미통과, 재참가 필요', warnPick: '선택한 인원 중 {{n}}명은 이미 참가했습니다', warnPaste: '붙여넣은 사번 중 {{n}}명은 이미 참가했습니다', warnMembers: '명단의 {{n}}명은 이전 차수에 참가했습니다', times: '참가 횟수', never: '없음', addN: '{{n}}명 추가', pasteLabel: '또는 사번 붙여넣기', pastePh: '엑셀에서 붙여넣기, 한 줄에 하나', pasteAdd: '사번으로 추가',
      added: '{{n}}명을 추가했습니다.', already: '{{n}}명은 이미 있습니다.', notFound: '찾을 수 없는 사번: {{list}}', noAccount: 'CMS 계정 없음', noAccountHint: '{{n}}명은 CMS 계정이 없어 설문을 작성할 수 없습니다.',
      went: '참가', willGo: '참가 예정', absent: '불참', markAbsent: '불참 처리', markWent: '참가 처리', remove: '명단에서 삭제', removeAsk: '{{n}}명을 이 차수에서 삭제할까요?', answered: '평가 완료', notAnswered: '미평가', answeredCol: '평가', viewAnswers: '보기', all: '전체', selected: '{{n}}명 선택',
      remind: '미평가자 알림', remindAsk: '미평가자 {{n}}명에게 알림을 보낼까요?', reminded: '{{n}}명에게 알림을 보냈습니다(1인 하루 최대 1회).',
      formEdit: '설문 문항', intro: '안내문', formHint: '새 차수는 최근 차수의 문항을 그대로 가져옵니다. 이름, 사번, 부서는 자동 입력됩니다.', formLocked: '제출된 평가가 있어 문구, 구분, 필수 여부만 수정할 수 있습니다.', section: '구분', qText: '문항 내용', type: { rating: '1~5점', choice: '단일 선택', text: '서술형' }, req: '필수', allowOther: '"기타" 허용', optionsPh: '한 줄에 하나씩', addQ: '문항 추가', up: '위로', down: '아래로', del: '문항 삭제',
      editAnswers: '답변 수정', editNote: '변경 내용은 수정한 사람 이름과 함께 작업 기록에 남습니다.', byQuestion: '문항별', byPerson: '개인별', responded: '{{total}}명 중 {{n}}명 평가', average: '평균 점수', noAnswers: '평가가 없습니다.', nAnswers: '{{n}}명 응답', at: '제출 시각', lastDate: '최근 참가', rounds: '참가 차수', openForm: '평가 보기',
    },
  },
}
export const MARCH_BUNDLES = { vi, en, ko }
