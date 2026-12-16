/** Bản dịch hai màn "Thắc mắc điểm văn hóa" (/other/culture-query) và "Trả lời điểm văn hóa" (/other/culture-answer). */
const err = {
  vi: { not_ready: 'CSDL chưa có bảng Tbl_CultureQueries. Liên hệ người quản trị CSDL chạy script 110_culture_query.sql.', unsupported_site: 'Chưa hỗ trợ cơ sở này.', forbidden: 'Bạn không có quyền.', invalid_question: 'Câu hỏi cần từ 5 đến 1.000 ký tự.', too_many_open: 'Bạn đang có quá nhiều thắc mắc chưa được trả lời (tối đa 10).', invalid_answer: 'Câu trả lời cần từ 1 đến 2.000 ký tự.', not_found: 'Không tìm thấy thắc mắc.', generic: 'Có lỗi xảy ra, thử lại sau.' },
  en: { not_ready: 'The database has no Tbl_CultureQueries table. Ask the database administrator to run 110_culture_query.sql.', unsupported_site: 'This site is not supported yet.', forbidden: 'You have no permission.', invalid_question: 'The question must be 5 to 1,000 characters.', too_many_open: 'You have too many unanswered questions (max 10).', invalid_answer: 'The answer must be 1 to 2,000 characters.', not_found: 'Question not found.', generic: 'Something went wrong, try again later.' },
  ko: { not_ready: 'DB에 Tbl_CultureQueries 테이블이 없습니다. DB 관리자에게 110_culture_query.sql 실행을 요청하세요.', unsupported_site: '아직 지원하지 않는 사업장입니다.', forbidden: '권한이 없습니다.', invalid_question: '질문은 5~1,000자여야 합니다.', too_many_open: '답변 대기 중인 문의가 너무 많습니다(최대 10건).', invalid_answer: '답변은 1~2,000자여야 합니다.', not_found: '문의를 찾을 수 없습니다.', generic: '오류가 발생했습니다. 나중에 다시 시도하세요.' },
}

export const CULTURE_QUERY_BUNDLES = {
  vi: {
    nav: { cultureQuery: 'Thắc mắc điểm văn hóa', cultureQueryDesc: 'Gửi thắc mắc về điểm văn hóa của bạn và xem câu trả lời', cultureAnswer: 'Trả lời điểm văn hóa', cultureAnswerDesc: 'Xem và trả lời thắc mắc điểm văn hóa của nhân viên' },
    cq: { err: err.vi, newTitle: 'Bạn thắc mắc điều gì về điểm văn hóa của mình?', ph: 'Ví dụ: điểm thể dục của tôi sai, tôi có tham gia đủ…', send: 'Gửi thắc mắc', sent: 'Đã gửi thắc mắc', mine: 'Thắc mắc của tôi', empty: 'Chưa có thắc mắc nào.', open: 'Chưa trả lời', answered: 'Đã trả lời', answeredAt: 'Trả lời lúc', year: 'Năm' },
    ca: { date: 'Gửi lúc', question: 'Thắc mắc', status: 'Trạng thái', reply: 'Trả lời', edit: 'Sửa trả lời', all: 'Tất cả', pending: 'Chưa trả lời', searchPh: 'Tìm mã NV, tên, bộ phận, nội dung… (không cần dấu)', replyTitle: 'Trả lời thắc mắc', answerPh: 'Nhập câu trả lời cho nhân viên', save: 'Lưu trả lời', saved: 'Đã lưu câu trả lời' },
  },
  en: {
    nav: { cultureQuery: 'Culture score questions', cultureQueryDesc: 'Send a question about your culture score and see the answer', cultureAnswer: 'Answer culture questions', cultureAnswerDesc: 'View and answer employees\' culture score questions' },
    cq: { err: err.en, newTitle: 'What would you like to ask about your culture score?', ph: 'E.g. my exercise score looks wrong, I attended all…', send: 'Send question', sent: 'Question sent', mine: 'My questions', empty: 'No questions yet.', open: 'Unanswered', answered: 'Answered', answeredAt: 'Answered at', year: 'Year' },
    ca: { date: 'Sent at', question: 'Question', status: 'Status', reply: 'Reply', edit: 'Edit reply', all: 'All', pending: 'Unanswered', searchPh: 'Search employee ID, name, department, text…', replyTitle: 'Answer the question', answerPh: 'Write the answer for the employee', save: 'Save answer', saved: 'Answer saved' },
  },
  ko: {
    nav: { cultureQuery: '문화 점수 문의', cultureQueryDesc: '내 문화 점수에 대해 문의하고 답변 확인', cultureAnswer: '문화 점수 답변', cultureAnswerDesc: '직원의 문화 점수 문의 확인 및 답변' },
    cq: { err: err.ko, newTitle: '문화 점수에 대해 무엇이 궁금하신가요?', ph: '예: 운동 점수가 틀린 것 같습니다…', send: '문의 보내기', sent: '문의를 보냈습니다', mine: '내 문의', empty: '문의가 없습니다.', open: '답변 대기', answered: '답변 완료', answeredAt: '답변 시각', year: '연도' },
    ca: { date: '보낸 시각', question: '문의', status: '상태', reply: '답변', edit: '답변 수정', all: '전체', pending: '답변 대기', searchPh: '사번, 이름, 부서, 내용 검색…', replyTitle: '문의에 답변', answerPh: '직원에게 보낼 답변을 입력', save: '답변 저장', saved: '답변을 저장했습니다' },
  },
}
