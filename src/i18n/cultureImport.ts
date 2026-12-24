/** Bản dịch màn "Nhập điểm văn hóa" (/other/culture-import). Nạp vào i18n bằng addResourceBundle ở i18n/index.ts. */
export const CULTURE_IMPORT_BUNDLES = {
  vi: {
    nav: { cultureImport: 'Nhập điểm văn hóa', cultureImportDesc: 'Nhập điểm văn hóa Vina (thể dục, sổ cảm ơn, chuyên cần, điểm cộng) từ Excel (quản trị)' },
    cls: { err: { bad_unreadable: 'Không đọc được file Excel (.xlsx).', bad_no_sheet: 'File không có sheet nào.', bad_empty: 'File trống.', bad_too_many_rows: 'File tối đa 5.000 dòng.', bad_no_emp_column: 'Không thấy ô tiêu đề "Employee Code" / "Mã NV".', not_ready: 'CSDL chưa có proc Add_VinaCulturee nên chưa nhập được. Liên hệ người quản trị CSDL.', unsupported_site: 'Chưa hỗ trợ cơ sở này.' } },
    cu: {
      noteTitle: 'Nhập điểm văn hóa Vina từ Excel',
      note1: 'Dùng đúng file mẫu cũ: Employee Code, Name, Department, Part, Position, Beginning time, rồi 10 cột điểm (số lần không tham gia thể dục, số điểm, tỷ lệ % viết sổ cảm ơn, số điểm, số giờ nghỉ không phép, số điểm, số giờ nghỉ phép trong năm, số điểm cộng). Cột No ở đầu và tiêu đề nhiều tầng đều được. Dữ liệu được ghi bằng proc cũ nên màn thống kê điểm văn hóa cuối năm thấy ngay.',
      drop: 'Kéo file Excel điểm văn hóa vào đây hoặc bấm để chọn',
      name: 'Họ tên', dep: 'Bộ phận', part: 'Part', position: 'Chức vụ', begin: 'Ngày vào',
      noExercise: 'Số lần không tập thể dục', exerciseScore: 'Điểm thể dục', thanksRate: 'Tỷ lệ sổ cảm ơn', thanksScore: 'Điểm sổ cảm ơn',
      unpaidHours: 'Giờ nghỉ không phép', unpaidScore: 'Điểm chuyên cần', leaveHours: 'Giờ nghỉ phép năm', bonus: 'Điểm cộng chuyên cần', volCount: 'Hiến máu: số lần', volScore: 'Hiến máu: điểm cộng',
      empty: 'Không có dòng hợp lệ nào để nhập.', alreadyN: 'Sẽ ghi đè', alreadyText: '{{n}} mã NV đã có điểm văn hóa trong năm nay: dòng cũ sẽ bị XÓA và thay bằng dòng trong file. Không kiểm tra mã NV có trong danh sách nhân viên hay không.',
      confirm: 'Nhập {{n}} dòng', doneTitle: 'Đã nhập điểm văn hóa', doneText: 'Nhập thành công {{imported}} dòng, ghi đè {{replaced}} mã NV đã có, thất bại {{failed}} dòng.',
      issue: { no_employee: 'Có điểm nhưng thiếu Mã NV', bad_employee: 'Mã NV không hợp lệ', bad_number: 'Điểm không phải số hợp lệ', unknown_employee: 'Mã NV không có trong danh sách nhân viên', duplicate_in_file: 'Trùng Mã NV với dòng trên trong file', exists_this_year: 'Mã NV đã có điểm văn hóa trong năm nay, bỏ qua' },
    },
  },
  en: {
    nav: { cultureImport: 'Import culture scores', cultureImportDesc: 'Import Vina culture scores (exercise, thank-you notebook, attendance, bonus) from Excel (admin)' },
    cls: { err: { bad_unreadable: 'Cannot read the Excel file (.xlsx).', bad_no_sheet: 'The file has no sheet.', bad_empty: 'The file is empty.', bad_too_many_rows: 'At most 5,000 rows per file.', bad_no_emp_column: 'No "Employee Code" header cell found.', not_ready: 'The database has no Add_VinaCulturee procedure yet, so import is not possible. Contact the database administrator.', unsupported_site: 'This site is not supported yet.' } },
    cu: {
      noteTitle: 'Import Vina culture scores from Excel',
      note1: 'Use the same template as before: Employee Code, Name, Department, Part, Position, Beginning time, then 10 score columns (times skipped exercise, points, thank-you notebook rate %, points, unpaid leave hours, points, annual leave hours, bonus points). A leading No column and multi-row headers are fine. Data is written by the old procedure, so the year-end culture statistics see it right away.',
      drop: 'Drag the culture score Excel file here or click to choose',
      name: 'Name', dep: 'Department', part: 'Part', position: 'Position', begin: 'Start date',
      noExercise: 'Exercise skipped', exerciseScore: 'Exercise points', thanksRate: 'Thank-you rate', thanksScore: 'Thank-you points',
      unpaidHours: 'Unpaid leave hours', unpaidScore: 'Attendance points', leaveHours: 'Annual leave hours', bonus: 'Attendance bonus points', volCount: 'Blood donation: times', volScore: 'Blood donation: bonus',
      empty: 'No valid rows to import.', alreadyN: 'Will overwrite', alreadyText: '{{n}} employee IDs already have culture scores this year: the old rows will be DELETED and replaced by the rows in the file. Employee IDs are not checked against the employee list.',
      confirm: 'Import {{n}} rows', doneTitle: 'Culture scores imported', doneText: '{{imported}} rows imported, {{replaced}} existing employee IDs overwritten, {{failed}} failed.',
      issue: { no_employee: 'Has scores but no employee ID', bad_employee: 'Invalid employee ID', bad_number: 'Score is not a valid number', unknown_employee: 'Employee ID not in the employee list', duplicate_in_file: 'Same employee ID as a row above in the file', exists_this_year: 'Already has culture scores this year, skipped' },
    },
  },
  ko: {
    nav: { cultureImport: '문화 점수 가져오기', cultureImportDesc: '엑셀에서 Vina 문화 점수(운동, 감사노트, 근태, 가점) 가져오기(관리자)' },
    cls: { err: { bad_unreadable: '엑셀 파일(.xlsx)을 읽을 수 없습니다.', bad_no_sheet: '시트가 없습니다.', bad_empty: '빈 파일입니다.', bad_too_many_rows: '파일당 최대 5,000행.', bad_no_emp_column: '"Employee Code" 제목 칸을 찾을 수 없습니다.', not_ready: 'DB에 Add_VinaCulturee 프로시저가 없어 가져올 수 없습니다. DB 관리자에게 문의하세요.', unsupported_site: '아직 지원하지 않는 사업장입니다.' } },
    cu: {
      noteTitle: '엑셀에서 Vina 문화 점수 가져오기',
      note1: '기존 양식 그대로 사용: Employee Code, Name, Department, Part, Position, Beginning time, 이어서 점수 10열(운동 불참 횟수, 점수, 감사노트 작성률 %, 점수, 무단결근 시간, 점수, 연차 시간, 가점). 맨 앞 No 열과 여러 줄 제목도 가능합니다. 기존 프로시저로 저장하므로 연말 문화 통계에 바로 반영됩니다.',
      drop: '문화 점수 엑셀 파일을 끌어다 놓거나 클릭하여 선택',
      name: '이름', dep: '부서', part: 'Part', position: '직위', begin: '입사일',
      noExercise: '운동 불참 횟수', exerciseScore: '운동 점수', thanksRate: '감사노트 비율', thanksScore: '감사노트 점수',
      unpaidHours: '무단결근 시간', unpaidScore: '근태 점수', leaveHours: '연차 시간', bonus: '근태 가점', volCount: '헌혈 횟수', volScore: '헌혈 가점',
      empty: '가져올 유효한 행이 없습니다.', alreadyN: '덮어쓰기', alreadyText: '사번 {{n}}개는 올해 이미 문화 점수가 있어 기존 행을 삭제하고 파일의 행으로 대체합니다. 사번이 직원 목록에 있는지는 확인하지 않습니다.',
      confirm: '{{n}}행 가져오기', doneTitle: '문화 점수를 가져왔습니다', doneText: '{{imported}}행 성공, 기존 사번 {{replaced}}개 덮어씀, 실패 {{failed}}행.',
      issue: { no_employee: '점수는 있으나 사번 없음', bad_employee: '사번이 올바르지 않음', bad_number: '유효한 숫자가 아님', unknown_employee: '직원 목록에 없는 사번', duplicate_in_file: '파일 위쪽 행과 사번 중복', exists_this_year: '올해 이미 문화 점수가 있어 건너뜀' },
    },
  },
} as const
