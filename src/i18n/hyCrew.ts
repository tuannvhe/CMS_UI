/** 2026-12-29 [Truong] - Bản dịch màn "Lịch kíp Hưng Yên" (/attendance/hy-crew) + nhãn kíp trên bảng công. Nạp bằng addResourceBundle ở i18n/index.ts. */
export const HY_CREW_BUNDLES = {
  vi: {
    nav: { hyCrew: 'Lịch kíp Hưng Yên', hyCrewDesc: 'Danh sách công nhân đi kíp A/B/C; bảng công tính theo lịch kíp từ ngày chuyển kíp' },
    attFlag: { code: { hy_crew_rest_punch: 'Nghỉ theo lịch kíp nhưng có chấm công' } },
    hyc: {
      tag: 'Kíp {{crew}} · {{kind}}', kind: { day: 'Ngày', night: 'Đêm', rest: 'Nghỉ' },
      hint: 'Chu kỳ 12 ngày: 4 ngày ca ngày (08:00–20:00) → nghỉ 2 → 4 ngày ca đêm (20:00–08:00) → nghỉ 2. Ngày làm có chấm công (máy khuôn mặt HY) tính 8h; tăng ca tính từ 17:00 (ca đêm: 05:00 sáng) đến giờ chấm ra, theo bước 30 phút, từ 2h trở lên mới tính, tối đa 3h; có đơn tăng ca đã duyệt dài hơn thì tính đến giờ trên đơn. Chủ nhật / lễ tính như ngày thường.',
      tab: { people: 'Danh sách đi kíp', schedule: 'Lịch kíp' },
      col: { code: 'Mã NV', name: 'Họ tên', dept: 'Bộ phận', crew: 'Kíp', start: 'Ngày chuyển kíp', end: 'Ngày kết thúc', note: 'Ghi chú', action: 'Thao tác', date: 'Ngày', dow: 'Thứ' },
      add: { title: 'Thêm / cập nhật 1 người', code: 'Mã nhân viên', crew: 'Kíp', start: 'Ngày chuyển kíp', btn: 'Lưu', excel: 'Nhập Excel' },
      edit: 'Sửa', editTitle: 'Sửa lịch kíp – {{name}}', remove: 'Xoá', removeConfirm: 'Xoá người này khỏi danh sách đi kíp? Bảng công các ngày đã qua sẽ quay về số liệu gốc.', removed: 'Đã xoá', saved: 'Đã lưu',
      endHint: 'Để trống = đang đi kíp', found: '{{count}} người', empty: 'Chưa có ai trong danh sách đi kíp', from: 'Từ ngày', days: 'Số ngày',
      imp: {
        title: 'Xem trước file nhập', apply: 'Áp dụng', cancel: 'Huỷ', summary: 'Thêm mới {{added}}, cập nhật {{updated}}, không đổi {{unchanged}}.',
        errors: 'Dòng bị bỏ qua ({{count}}):', done: 'Đã nhập: thêm {{added}}, cập nhật {{updated}}',
        hint: 'File cần các cột: Employee Code, Shift (Kip A/B/C), ngày chuyển kíp. Chỉ thêm / cập nhật, không xoá người không có trong file.',
      },
      rowErr: { not_found: 'mã không có trong hệ thống', crew: 'kíp không hợp lệ', start_date: 'thiếu ngày chuyển kíp' },
      err: { load: 'Không tải được danh sách (đã chạy script 112_hy_crew_schedule.sql chưa?)', save: 'Lưu không thành công', file: 'Không đọc được file Excel (cần các cột Employee Code, Shift, ngày chuyển kíp)' },
    },
  },
  en: {
    nav: { hyCrew: 'Hung Yen crew schedule', hyCrewDesc: 'Workers on crews A/B/C; attendance follows the crew schedule from the crew start date' },
    attFlag: { code: { hy_crew_rest_punch: 'Crew rest day but has punches' } },
    hyc: {
      tag: 'Crew {{crew}} · {{kind}}', kind: { day: 'Day', night: 'Night', rest: 'Rest' },
      hint: '12-day cycle: 4 day shifts (08:00–20:00) → 2 rest → 4 night shifts (20:00–08:00) → 2 rest. A work day with a punch (Hung Yen face machine) counts 8h; OT runs from 17:00 (night: 05:00) to clock-out in 30-minute steps, only when at least 2h, up to 3h, or up to the end time of a longer approved OT form. Sundays / holidays count as normal days.',
      tab: { people: 'Crew members', schedule: 'Schedule' },
      col: { code: 'Emp. code', name: 'Full name', dept: 'Department', crew: 'Crew', start: 'Crew start date', end: 'End date', note: 'Note', action: 'Actions', date: 'Date', dow: 'Day' },
      add: { title: 'Add / update one person', code: 'Employee code', crew: 'Crew', start: 'Crew start date', btn: 'Save', excel: 'Import Excel' },
      edit: 'Edit', editTitle: 'Edit crew – {{name}}', remove: 'Remove', removeConfirm: 'Remove this person from the crew list? Past attendance returns to the original data.', removed: 'Removed', saved: 'Saved',
      endHint: 'Empty = still on crew', found: '{{count}} people', empty: 'No crew members yet', from: 'From', days: 'Days',
      imp: {
        title: 'Import preview', apply: 'Apply', cancel: 'Cancel', summary: 'Add {{added}}, update {{updated}}, unchanged {{unchanged}}.',
        errors: 'Skipped rows ({{count}}):', done: 'Imported: added {{added}}, updated {{updated}}',
        hint: 'The file needs columns: Employee Code, Shift (Kip A/B/C), crew start date (ngày chuyển kíp). Only adds / updates; nobody is removed.',
      },
      rowErr: { not_found: 'unknown employee code', crew: 'invalid crew', start_date: 'missing start date' },
      err: { load: 'Could not load the list (has script 112_hy_crew_schedule.sql been run?)', save: 'Save failed', file: 'Could not read the Excel file (needs Employee Code, Shift, crew start date columns)' },
    },
  },
  ko: {
    nav: { hyCrew: '흥옌 교대 일정', hyCrewDesc: 'A/B/C 교대 근무자 목록; 교대 시작일부터 교대 일정으로 근태 계산' },
    attFlag: { code: { hy_crew_rest_punch: '교대 휴무일인데 출퇴근 기록 있음' } },
    hyc: {
      tag: '{{crew}}조 · {{kind}}', kind: { day: '주간', night: '야간', rest: '휴무' },
      hint: '12일 주기: 주간 4일(08:00–20:00) → 휴무 2일 → 야간 4일(20:00–08:00) → 휴무 2일. 근무일에 기록(흥옌 얼굴 인식기)이 있으면 8시간; 연장은 17:00(야간: 05:00)부터 퇴근 시각까지 30분 단위로 계산하며 2시간 이상일 때만 인정, 최대 3시간(더 긴 연장 신청이 승인된 경우 신청 종료 시각까지). 일요일/공휴일도 평일과 동일.',
      tab: { people: '교대 근무자', schedule: '교대 일정' },
      col: { code: '사번', name: '이름', dept: '부서', crew: '조', start: '교대 시작일', end: '종료일', note: '비고', action: '작업', date: '날짜', dow: '요일' },
      add: { title: '1명 추가 / 수정', code: '사번', crew: '조', start: '교대 시작일', btn: '저장', excel: '엑셀 가져오기' },
      edit: '수정', editTitle: '교대 수정 – {{name}}', remove: '삭제', removeConfirm: '이 사람을 교대 목록에서 삭제할까요? 지난 근태는 원래 데이터로 돌아갑니다.', removed: '삭제됨', saved: '저장됨',
      endHint: '비우면 교대 근무 중', found: '{{count}}명', empty: '교대 근무자가 없습니다', from: '시작일', days: '일수',
      imp: {
        title: '가져오기 미리보기', apply: '적용', cancel: '취소', summary: '추가 {{added}}, 수정 {{updated}}, 변경 없음 {{unchanged}}.',
        errors: '건너뛴 행 ({{count}}):', done: '가져옴: 추가 {{added}}, 수정 {{updated}}',
        hint: '파일에 Employee Code, Shift(Kip A/B/C), 교대 시작일(ngày chuyển kíp) 열이 필요합니다. 추가/수정만 하며 삭제하지 않습니다.',
      },
      rowErr: { not_found: '없는 사번', crew: '잘못된 조', start_date: '시작일 없음' },
      err: { load: '목록을 불러오지 못했습니다 (112_hy_crew_schedule.sql 스크립트를 실행했나요?)', save: '저장 실패', file: '엑셀 파일을 읽지 못했습니다 (Employee Code, Shift, 교대 시작일 열 필요)' },
    },
  },
} as const
