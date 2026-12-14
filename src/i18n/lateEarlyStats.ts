/** Bản dịch màn "Thống kê đi muộn / về sớm" (/attendance/late-early-stats). Nạp vào i18n bằng addResourceBundle ở i18n/index.ts. */
export const LATE_EARLY_STATS_BUNDLES = {
  vi: {
    nav: { lateEarlyStats: 'Thống kê đi muộn / về sớm', lateEarlyStatsDesc: 'Đi muộn do bảo vệ nhập ở cổng và về sớm theo đơn đã duyệt: chi tiết từng lượt, tổng hợp số lần theo người, xuất Excel hai sheet' },
    les: {
      thisYear: 'Cả năm nay', lastYear: 'Cả năm trước', tabDetail: 'Chi tiết', tabSummary: 'Tổng hợp số lần', kindAll: 'Đi muộn + về sớm', kindLate: 'Đi muộn', kindEarly: 'Về sớm',
      tileLate: 'Lượt đi muộn', tileEarly: 'Lượt về sớm', tileEmployees: 'Số người', employeePh: 'Mã NV hoặc họ tên', pressQuery: 'Chọn khoảng ngày rồi bấm Truy vấn',
      empty: 'Không có lượt đi muộn / về sớm nào trong khoảng ngày này', date: 'Ngày', day: 'Thứ', type: 'Loại', time: 'Giờ', reason: 'Lý do', lateCount: 'Số lần đi muộn', earlyCount: 'Số lần về sớm', total: 'Tổng số lần', last: 'Lần gần nhất',
      hint: 'Đi muộn lấy từ lượt bảo vệ nhập ở màn cổng (mỗi người tối đa một lượt mỗi ngày). Về sớm lấy từ đơn về sớm đã được người duyệt duyệt, vì cổng không ghi nhận về sớm.',
      err: { generic: 'Không tải được dữ liệu.', range_too_long: 'Khoảng ngày tối đa 366 ngày: thu hẹp lại.', invalid_range: 'Ngày kết thúc phải sau ngày bắt đầu.', too_many_rows: 'Quá nhiều dòng: thu hẹp khoảng ngày hoặc chọn bộ phận.', forbidden: 'Bạn không có quyền xem màn này.' },
    },
  },
  en: {
    nav: { lateEarlyStats: 'Late / early-leave statistics', lateEarlyStatsDesc: 'Late arrivals logged by security at the gate and early leaves from approved forms: per-event details, per-person counts, two-sheet Excel export' },
    les: {
      thisYear: 'This year', lastYear: 'Last year', tabDetail: 'Details', tabSummary: 'Counts per person', kindAll: 'Late + early', kindLate: 'Late arrival', kindEarly: 'Early leave',
      tileLate: 'Late arrivals', tileEarly: 'Early leaves', tileEmployees: 'People', employeePh: 'Employee ID or name', pressQuery: 'Pick a date range, then press Query',
      empty: 'No late arrivals or early leaves in this date range', date: 'Date', day: 'Day', type: 'Type', time: 'Time', reason: 'Reason', lateCount: 'Late arrivals', earlyCount: 'Early leaves', total: 'Total', last: 'Latest',
      hint: 'Late arrivals come from the entries security makes on the gate screen (at most one per person per day). Early leaves come from approved early-leave forms, since the gate does not record them.',
      err: { generic: 'Could not load data.', range_too_long: 'The date range is limited to 366 days: narrow it.', invalid_range: 'The end date must not be before the start date.', too_many_rows: 'Too many rows: narrow the date range or pick a department.', forbidden: 'You do not have access to this screen.' },
    },
  },
  ko: {
    nav: { lateEarlyStats: '지각 / 조퇴 통계', lateEarlyStatsDesc: '경비가 정문에서 입력한 지각과 승인된 신청서의 조퇴: 건별 상세, 사람별 횟수, 2개 시트 엑셀 내보내기' },
    les: {
      thisYear: '올해 전체', lastYear: '작년 전체', tabDetail: '상세', tabSummary: '사람별 횟수', kindAll: '지각 + 조퇴', kindLate: '지각', kindEarly: '조퇴',
      tileLate: '지각 건수', tileEarly: '조퇴 건수', tileEmployees: '인원', employeePh: '사번 또는 성명', pressQuery: '기간을 선택하고 조회를 누르세요',
      empty: '이 기간에는 지각 / 조퇴가 없습니다', date: '날짜', day: '요일', type: '구분', time: '시간', reason: '사유', lateCount: '지각 횟수', earlyCount: '조퇴 횟수', total: '합계', last: '최근',
      hint: '지각은 경비가 정문 화면에서 입력한 기록(1인 1일 1건)입니다. 조퇴는 정문에서 기록하지 않으므로 승인된 조퇴 신청서를 사용합니다.',
      err: { generic: '데이터를 불러오지 못했습니다.', range_too_long: '기간은 최대 366일입니다. 줄여 주세요.', invalid_range: '종료일은 시작일 이후여야 합니다.', too_many_rows: '행이 너무 많습니다. 기간을 줄이거나 부서를 선택하세요.', forbidden: '이 화면에 대한 권한이 없습니다.' },
    },
  },
}
