/** Bản dịch thanh menu gọn có ghim (layout/CompactSidebar.tsx). Nạp vào i18n bằng addResourceBundle ở i18n/index.ts. */
export const NAV_COMPACT_BUNDLES = {
  vi: { navc: {
    search: 'Tìm màn hình…', pinned: 'Ghim', pinHint: 'Bấm ngôi sao cạnh một màn để ghim lên đây', all: 'Phân hệ',
    pin: 'Ghim', unpin: 'Bỏ ghim', collapse: 'Thu gọn menu', expand: 'Mở rộng menu', settings: 'Cài đặt',
    recent: 'Gần đây', results: 'Kết quả', noResult: 'Không có màn nào khớp', clear: 'Xóa ô tìm', resize: 'Kéo để đổi độ rộng menu',
    pinTab: 'Ghim tab', unpinTab: 'Bỏ ghim tab',
    modeLabel: 'Menu gọn có ghim', modeHint: 'Tắt để dùng menu kiểu cũ (cột icon + danh sách)',
    home: 'Trang chủ', more: 'Menu', densityLabel: 'Bảng gọn (nhiều dòng hơn)', densityHint: 'Giảm độ cao hàng ở mọi bảng dữ liệu',
    myWork: 'Việc của tôi', toDo: 'Đang chờ bạn', quick: 'Lối tắt', recentLabel: 'Gần đây',
    people: 'Nhân viên', inactive: 'đã nghỉ', copyHint: 'Enter hoặc bấm để sao chép mã nhân viên', copied: 'Đã sao chép mã {{id}}', copyFail: 'Không sao chép được',
  } },
  en: { navc: {
    search: 'Search screens…', pinned: 'Pinned', pinHint: 'Click the star next to a screen to pin it here', all: 'Modules',
    pin: 'Pin', unpin: 'Unpin', collapse: 'Collapse menu', expand: 'Expand menu', settings: 'Settings',
    recent: 'Recent', results: 'Results', noResult: 'No matching screen', clear: 'Clear search', resize: 'Drag to resize the menu',
    pinTab: 'Pin tab', unpinTab: 'Unpin tab',
    modeLabel: 'Compact menu with pins', modeHint: 'Turn off to use the classic menu (icon rail + list)',
    home: 'Home', more: 'Menu', densityLabel: 'Compact tables (more rows)', densityHint: 'Reduce row height in every data table',
    myWork: 'My work', toDo: 'Waiting for you', quick: 'Shortcuts', recentLabel: 'Recent',
    people: 'Employees', inactive: 'left', copyHint: 'Press Enter or click to copy the employee code', copied: 'Copied {{id}}', copyFail: 'Could not copy',
  } },
  ko: { navc: {
    search: '화면 검색…', pinned: '고정', pinHint: '화면 옆의 별을 눌러 여기에 고정하세요', all: '모듈',
    pin: '고정', unpin: '고정 해제', collapse: '메뉴 접기', expand: '메뉴 펼치기', settings: '설정',
    recent: '최근', results: '결과', noResult: '일치하는 화면이 없습니다', clear: '검색어 지우기', resize: '드래그하여 메뉴 너비 조정',
    pinTab: '탭 고정', unpinTab: '탭 고정 해제',
    modeLabel: '고정 기능이 있는 간단한 메뉴', modeHint: '끄면 기존 메뉴(아이콘 열 + 목록)를 사용합니다',
    home: '홈', more: '메뉴', densityLabel: '간단한 표(더 많은 행)', densityHint: '모든 데이터 표의 행 높이를 줄입니다',
    myWork: '내 업무', toDo: '처리 대기', quick: '바로가기', recentLabel: '최근',
    people: '직원', inactive: '퇴사', copyHint: 'Enter 또는 클릭하여 사번 복사', copied: '{{id}} 복사됨', copyFail: '복사할 수 없습니다',
  } },
} as const
