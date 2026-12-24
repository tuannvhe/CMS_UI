/** Bản dịch màn "Điểm văn hóa" (/other/culture-view). Nạp vào i18n bằng addResourceBundle ở i18n/index.ts. */
export const CULTURE_VIEW_BUNDLES = {
  vi: {
    nav: { cultureMy: 'Điểm văn hóa của tôi', cultureMyDesc: 'Xem điểm văn hóa Vina của chính bạn (thể dục, sổ cảm ơn, chuyên cần, điểm cộng)', cultureView: 'Điểm văn hóa (quản lý)', cultureViewDesc: 'Xem điểm văn hóa Vina đã nhập (thể dục, sổ cảm ơn, chuyên cần, điểm cộng), lọc và xuất Excel' },
    cv: {
      myEmpty: 'Chưa có điểm văn hóa của bạn.', myMulti: 'Có nhiều dòng trong cùng năm. Nếu thấy sai, liên hệ HR.', year: 'Năm', allYears: 'Mọi năm', searchPh: 'Tìm mã NV, họ tên, bộ phận… (không cần dấu)', allDepts: 'Tất cả bộ phận', empty: 'Chưa có dữ liệu điểm văn hóa.',
      total: 'Số dòng', hint: 'Đọc từ bảng Tbl_VinaCultures mà màn Nhập điểm văn hóa ghi vào; mặc định chỉ năm hiện tại như hệ thống cũ. Một người có nhiều dòng nghĩa là đã nhập trùng. Chỉ xem, không sửa tại đây.',
      err: { not_ready: 'CSDL chưa có bảng VinaCultures nên chưa xem được. Liên hệ người quản trị CSDL.', too_many_rows: 'Quá nhiều dòng (tối đa 20.000). Hãy lọc theo bộ phận.', unsupported_site: 'Chưa hỗ trợ cơ sở này.', forbidden: 'Bạn không có quyền xem màn này.', generic: 'Không tải được dữ liệu.' },
      col: {
        id: 'ID', createdate: 'Ngày nhập', userid: 'Người nhập', empid: 'Mã NV', employeeid: 'Mã NV', employeesid: 'Mã NV', names: 'Họ tên', name: 'Họ tên', fullname: 'Họ tên', dep: 'Bộ phận', department: 'Bộ phận', part: 'Part', position: 'Chức vụ',
        beginningtime: 'Ngày vào', solankhongthamgiatheduc: 'Số lần không tập thể dục', sodiemvanhoa: 'Điểm thể dục', tylevietsocamon: 'Tỷ lệ sổ cảm ơn', sodiemvietsocamon: 'Điểm sổ cảm ơn',
        sogionghikhongphep: 'Giờ nghỉ không phép', sodiem_nghikhongphep: 'Điểm chuyên cần', sogionghipheptrongnam: 'Giờ nghỉ phép năm', sodiemcong: 'Điểm cộng chuyên cần', solanthamgiatinhnguyen: 'Hiến máu: số lần', sodiemcongtinhnguyen: 'Hiến máu: điểm cộng',
      },
    },
  },
  en: {
    nav: { cultureMy: 'My culture score', cultureMyDesc: 'View your own Vina culture score (exercise, thank-you notebook, attendance, bonus)', cultureView: 'Culture scores (manage)', cultureViewDesc: 'View imported Vina culture scores (exercise, thank-you notebook, attendance, bonus), filter and export to Excel' },
    cv: {
      myEmpty: 'No culture score for you yet.', myMulti: 'There are several rows for the same year. If this looks wrong, contact HR.', year: 'Year', allYears: 'All years', searchPh: 'Search employee ID, name, department…', allDepts: 'All departments', empty: 'No culture score data yet.',
      total: 'Rows', hint: 'Read from the Tbl_VinaCultures table that the Import culture scores screen writes to; by default only the current year, as in the old system. An employee with several rows means a duplicate import. View only.',
      err: { not_ready: 'The database has no VinaCultures table yet, so nothing can be shown. Contact the database administrator.', too_many_rows: 'Too many rows (max 20,000). Filter by department.', unsupported_site: 'This site is not supported yet.', forbidden: 'You have no permission to view this screen.', generic: 'Could not load the data.' },
      col: {
        id: 'ID', createdate: 'Entered on', userid: 'Entered by', empid: 'Employee ID', employeeid: 'Employee ID', employeesid: 'Employee ID', names: 'Name', name: 'Name', fullname: 'Name', dep: 'Department', department: 'Department', part: 'Part', position: 'Position',
        beginningtime: 'Start date', solankhongthamgiatheduc: 'Exercise skipped', sodiemvanhoa: 'Exercise points', tylevietsocamon: 'Thank-you rate', sodiemvietsocamon: 'Thank-you points',
        sogionghikhongphep: 'Unpaid leave hours', sodiem_nghikhongphep: 'Attendance points', sogionghipheptrongnam: 'Annual leave hours', sodiemcong: 'Attendance bonus points', solanthamgiatinhnguyen: 'Blood donation: times', sodiemcongtinhnguyen: 'Blood donation: bonus',
      },
    },
  },
  ko: {
    nav: { cultureMy: '내 문화 점수', cultureMyDesc: '내 Vina 문화 점수 조회(운동, 감사노트, 근태, 가점)', cultureView: '문화 점수(관리)', cultureViewDesc: '가져온 Vina 문화 점수(운동, 감사노트, 근태, 가점) 조회, 필터 및 엑셀 내보내기' },
    cv: {
      myEmpty: '아직 내 문화 점수가 없습니다.', myMulti: '같은 해에 여러 행이 있습니다. 이상하면 HR에 문의하세요.', year: '연도', allYears: '전체 연도', searchPh: '사번, 이름, 부서 검색…', allDepts: '전체 부서', empty: '문화 점수 데이터가 없습니다.',
      total: '행 수', hint: '문화 점수 가져오기 화면이 저장하는 Tbl_VinaCultures를 읽으며 기본값은 올해만입니다(기존 시스템과 동일). 한 사람이 여러 행이면 중복 가져오기입니다. 조회 전용.',
      err: { not_ready: 'DB에 VinaCultures 테이블이 없어 조회할 수 없습니다. DB 관리자에게 문의하세요.', too_many_rows: '행이 너무 많습니다(최대 20,000). 부서로 필터하세요.', unsupported_site: '아직 지원하지 않는 사업장입니다.', forbidden: '이 화면을 볼 권한이 없습니다.', generic: '데이터를 불러오지 못했습니다.' },
      col: {
        id: 'ID', createdate: '입력일', userid: '입력자', empid: '사번', employeeid: '사번', employeesid: '사번', names: '이름', name: '이름', fullname: '이름', dep: '부서', department: '부서', part: 'Part', position: '직위',
        beginningtime: '입사일', solankhongthamgiatheduc: '운동 불참 횟수', sodiemvanhoa: '운동 점수', tylevietsocamon: '감사노트 작성률', sodiemvietsocamon: '감사노트 점수',
        sogionghikhongphep: '무단결근 시간', sodiem_nghikhongphep: '근태 점수', sogionghipheptrongnam: '연차 시간', sodiemcong: '근태 가점', solanthamgiatinhnguyen: '헌혈 횟수', sodiemcongtinhnguyen: '헌혈 가점',
      },
    },
  },
}
