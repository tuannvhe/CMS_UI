/** Bản dịch khối "Gợi ý đơn" (RequestSuggestCard) cho Staff trở lên. Nạp vào i18n bằng addResourceBundle ở i18n/index.ts. */
export const REQUEST_SUGGEST_BUNDLES = {
  vi: {
    rsg: {
      title: 'Gợi ý đơn cho bạn ({{n}})', hint: 'Hệ thống soạn sẵn đơn từ bảng công của bạn. Bấm "Mở đơn" để kiểm tra, chỉnh và tự gửi; hệ thống không tự gửi đơn.',
      open: 'Mở đơn', more: 'Xem thêm {{n}} gợi ý', less: 'Thu gọn', otReason: 'Làm thêm giờ',
      kind: { finger: 'Quên vân tay', overtime: 'Tăng ca', leave: 'Nghỉ phép' },
      reason: {
        missing_in: 'Thiếu giờ vào (có giờ ra {{to}})', missing_out: 'Thiếu giờ ra (có giờ vào {{from}})', missing_both: 'Không có giờ vào / ra',
        absent: 'Không có vân tay và chưa có đơn nghỉ', ot_weekday: 'Ra muộn {{to}} nhưng chưa có đơn tăng ca', ot_rest_day: 'Đi làm ngày nghỉ {{from}}–{{to}} chưa có đơn tăng ca',
      },
    },
  },
  en: {
    rsg: {
      title: 'Suggested requests for you ({{n}})', hint: 'Drafted from your timesheet. Click "Open" to review, edit and send it yourself; nothing is sent automatically.',
      open: 'Open', more: 'Show {{n}} more', less: 'Show less', otReason: 'Overtime work',
      kind: { finger: 'Missed punch', overtime: 'Overtime', leave: 'Leave' },
      reason: {
        missing_in: 'No clock-in (clock-out {{to}})', missing_out: 'No clock-out (clock-in {{from}})', missing_both: 'No clock-in / clock-out',
        absent: 'No punch and no leave request', ot_weekday: 'Left late at {{to}} but no overtime request', ot_rest_day: 'Worked on a day off {{from}}–{{to}} without an overtime request',
      },
    },
  },
  ko: {
    rsg: {
      title: '추천 신청서 ({{n}})', hint: '근태 기록으로 미리 작성한 신청서입니다. "열기"를 눌러 확인·수정 후 직접 제출하세요. 자동으로 제출되지 않습니다.',
      open: '열기', more: '{{n}}건 더 보기', less: '접기', otReason: '연장근무',
      kind: { finger: '지문 누락', overtime: '연장근무', leave: '휴가' },
      reason: {
        missing_in: '출근 기록 없음 (퇴근 {{to}})', missing_out: '퇴근 기록 없음 (출근 {{from}})', missing_both: '출퇴근 기록 없음',
        absent: '지문 기록과 휴가 신청 모두 없음', ot_weekday: '{{to}}에 늦게 퇴근했으나 연장근무 신청 없음', ot_rest_day: '휴일 근무 {{from}}–{{to}}, 연장근무 신청 없음',
      },
    },
  },
}
