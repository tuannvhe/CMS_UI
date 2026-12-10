/** Bản dịch màn "Tra cứu nhân viên mới" (/org/id-card-lookup). Nạp vào i18n bằng addResourceBundle ở i18n/index.ts. */
export const ID_CARD_LOOKUP_BUNDLES = {
  vi: {
    nav: { idCardLookup: 'Tra cứu nhân viên mới', idCardLookupDesc: 'Họ tên, mã vân tay, mã nhân viên mới, bộ phận, chức vụ lấy từ màn CCCD (chỉ xem + xuất Excel)' },
    icl: {
      search: 'Tìm họ tên, mã NV, mã vân tay', export: 'Xuất Excel', refresh: 'Làm mới', found: '{{count}} người', empty: 'Không có người nào khớp',
      hint: 'Dữ liệu lấy từ màn Thông tin CCCD. Hiện họ tên, mã vân tay, mã nhân viên, bộ phận, chức vụ, số điện thoại, địa chỉ mới; không có số CCCD, ngày sinh hay ngân hàng.',
      col: { no: 'STT', name: 'Họ và tên', finger: 'Mã vân tay', code: 'Mã nhân viên mới', dept: 'Bộ phận', position: 'Chức vụ', title: 'Chức danh', phone: 'Số điện thoại', newAddress: 'Địa chỉ mới (sau sáp nhập)' },
      err: { load: 'Không tải được dữ liệu.', export: 'Không xuất được Excel.' },
    },
  },
  en: {
    nav: { idCardLookup: 'New employee lookup', idCardLookupDesc: 'Name, fingerprint code, new employee ID, department and position from the ID card screen (view + Excel export only)' },
    icl: {
      search: 'Search name, employee ID, fingerprint code', export: 'Export Excel', refresh: 'Refresh', found: '{{count}} people', empty: 'No matching people',
      hint: 'Data comes from the ID card screen. Shows name, fingerprint code, employee ID, department, position, phone and new address; no ID number, birth date or bank data.',
      col: { no: 'No.', name: 'Full name', finger: 'Fingerprint code', code: 'New employee ID', dept: 'Department', position: 'Position', title: 'Job title', phone: 'Phone', newAddress: 'New address (after merger)' },
      err: { load: 'Could not load data.', export: 'Could not export Excel.' },
    },
  },
  ko: {
    nav: { idCardLookup: '신규 직원 조회', idCardLookupDesc: '신분증 화면의 성명, 지문 코드, 신규 사번, 부서, 직위 (조회 및 엑셀 내보내기 전용)' },
    icl: {
      search: '성명, 사번, 지문 코드 검색', export: '엑셀 내보내기', refresh: '새로고침', found: '{{count}}명', empty: '일치하는 사람이 없습니다',
      hint: '신분증 화면의 데이터입니다. 성명, 지문 코드, 사번, 부서, 직위, 전화번호, 새 주소를 표시하며 신분증 번호, 생년월일, 은행 정보는 없습니다.',
      col: { no: '번호', name: '성명', finger: '지문 코드', code: '신규 사번', dept: '부서', position: '직위', title: '직책', phone: '전화번호', newAddress: '새 주소 (행정구역 통합 후)' },
      err: { load: '데이터를 불러오지 못했습니다.', export: '엑셀로 내보내지 못했습니다.' },
    },
  },
}
