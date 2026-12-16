/** Bản dịch màn "Tra cứu nhân viên mới" (/org/id-card-lookup). Nạp vào i18n bằng addResourceBundle ở i18n/index.ts. */
export const ID_CARD_LOOKUP_BUNDLES = {
  vi: {
    nav: { idCardLookup: 'Tra cứu nhân viên mới', idCardLookupDesc: 'Họ tên, mã vân tay, mã nhân viên mới, bộ phận, chức vụ lấy từ màn CCCD (nhập được ca kíp, xuất Excel)' },
    icl: {
      search: 'Tìm họ tên, mã NV, mã vân tay', export: 'Xuất Excel', refresh: 'Làm mới', found: '{{count}} người', empty: 'Không có người nào khớp',
      hint: 'Dữ liệu lấy từ màn Thông tin CCCD. Hiện ảnh, họ tên, mã vân tay, mã nhân viên, ngày vào làm, bộ phận, chức vụ, số điện thoại, nơi thường trú và địa chỉ mới; không có số CCCD, ngày sinh hay ngân hàng.',
      col: { no: 'STT', name: 'Họ và tên', finger: 'Mã vân tay', code: 'Mã nhân viên mới', dept: 'Bộ phận', position: 'Chức vụ', title: 'Chức danh', phone: 'Số điện thoại', shift: 'Ca kíp', photo: 'Ảnh', startDate: 'Ngày vào làm', oldAddress: 'Nơi thường trú (trên thẻ)', newAddress: 'Địa chỉ mới (sau sáp nhập)' },
      err: { load: 'Không tải được dữ liệu.', export: 'Không xuất được Excel.' },
      shift: { saved: 'Đã lưu ca kíp (màn CCCD tự cập nhật theo)', savedErp: 'Đã lưu ca kíp, sẽ lên ERP lúc 02:00 cùng đồng bộ CCCD', erpFailed: 'Đã lưu ca kíp nhưng chưa cập nhật được ERP: {{err}}', err: 'Không lưu được ca kíp.' },
    },
  },
  en: {
    nav: { idCardLookup: 'New employee lookup', idCardLookupDesc: 'Name, fingerprint code, new employee ID, department and position from the ID card screen (shift can be entered, Excel export)' },
    icl: {
      search: 'Search name, employee ID, fingerprint code', export: 'Export Excel', refresh: 'Refresh', found: '{{count}} people', empty: 'No matching people',
      hint: 'Data comes from the ID card screen. Shows photo, name, fingerprint code, employee ID, start date, department, position, phone, permanent address and new address; no ID number, birth date or bank data.',
      col: { no: 'No.', name: 'Full name', finger: 'Fingerprint code', code: 'New employee ID', dept: 'Department', position: 'Position', title: 'Job title', phone: 'Phone', shift: 'Shift', photo: 'Photo', startDate: 'Start date', oldAddress: 'Permanent address (on card)', newAddress: 'New address (after merger)' },
      err: { load: 'Could not load data.', export: 'Could not export Excel.' },
      shift: { saved: 'Shift saved (the ID card screen follows)', savedErp: 'Shift saved, goes to ERP at 02:00 with the ID sync', erpFailed: 'Shift saved but ERP was not updated: {{err}}', err: 'Could not save the shift.' },
    },
  },
  ko: {
    nav: { idCardLookup: '신규 직원 조회', idCardLookupDesc: '신분증 화면의 성명, 지문 코드, 신규 사번, 부서, 직위 (근무조 입력 가능, 엑셀 내보내기)' },
    icl: {
      search: '성명, 사번, 지문 코드 검색', export: '엑셀 내보내기', refresh: '새로고침', found: '{{count}}명', empty: '일치하는 사람이 없습니다',
      hint: '신분증 화면의 데이터입니다. 사진, 성명, 지문 코드, 사번, 입사일, 부서, 직위, 전화번호, 상주 주소와 새 주소를 표시하며 신분증 번호, 생년월일, 은행 정보는 없습니다.',
      col: { no: '번호', name: '성명', finger: '지문 코드', code: '신규 사번', dept: '부서', position: '직위', title: '직책', phone: '전화번호', shift: '근무조', photo: '사진', startDate: '입사일', oldAddress: '상주 주소 (카드 기재)', newAddress: '새 주소 (행정구역 통합 후)' },
      err: { load: '데이터를 불러오지 못했습니다.', export: '엑셀로 내보내지 못했습니다.' },
      shift: { saved: '근무조를 저장했습니다 (신분증 화면에 자동 반영)', savedErp: '근무조를 저장했습니다. 02:00 신분증 동기화 때 ERP에 반영됩니다', erpFailed: '근무조는 저장했으나 ERP를 갱신하지 못했습니다: {{err}}', err: '근무조를 저장하지 못했습니다.' },
    },
  },
}
