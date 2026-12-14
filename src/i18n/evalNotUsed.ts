/** Bản dịch tick "đơn không còn sử dụng" ở tab Đơn đã tạo (màn Đăng ký đánh giá). Nạp vào i18n bằng addResourceBundle ở i18n/index.ts. */
export const EVAL_NOT_USED_BUNDLES = {
  vi: {
    eva: {
      notUsedCol: 'Không còn dùng', notUsedTip: 'Tick = đơn này không còn sử dụng: hệ thống sẽ không tự gửi mail / thông báo yêu cầu và nhắc đánh giá nữa. Đơn của kỳ sau vẫn tự tạo và gửi bình thường.',
      notUsedTag: 'Không còn dùng', notUsedBy: 'Đánh dấu không còn dùng', notUsedUndo: 'Bỏ đánh dấu',
      notUsedMarkBulk: 'Đánh dấu không còn dùng', notUsedUnmarkBulk: 'Bỏ đánh dấu',
      notUsedFilterYes: 'Đã đánh dấu không còn dùng', notUsedFilterNo: 'Chưa đánh dấu',
      notUsedSaved: 'Đã đánh dấu {{n}} đơn không còn sử dụng', notUsedCleared: 'Đã bỏ đánh dấu {{n}} đơn',
      notUsedNeedSql: 'Chưa có cột NotUsed trong CSDL: nhờ quản trị chạy script ThemCot_NotUsed_DonDanhGia.sql trên CMS_VINA.',
    },
  },
  en: {
    eva: {
      notUsedCol: 'No longer used', notUsedTip: 'Ticked = this evaluation is no longer used: the system stops sending request / reminder emails and notifications for it. Evaluations of the next period are still created and sent as usual.',
      notUsedTag: 'No longer used', notUsedBy: 'Mark as no longer used', notUsedUndo: 'Unmark',
      notUsedMarkBulk: 'Mark as no longer used', notUsedUnmarkBulk: 'Unmark',
      notUsedFilterYes: 'Marked as no longer used', notUsedFilterNo: 'Not marked',
      notUsedSaved: '{{n}} evaluation(s) marked as no longer used', notUsedCleared: '{{n}} evaluation(s) unmarked',
      notUsedNeedSql: 'The NotUsed column is missing in the database: ask an admin to run ThemCot_NotUsed_DonDanhGia.sql on CMS_VINA.',
    },
  },
  ko: {
    eva: {
      notUsedCol: '사용 안 함', notUsedTip: '체크하면 이 평가서는 더 이상 사용하지 않습니다: 평가 요청 / 알림 메일과 알림을 보내지 않습니다. 다음 기간의 평가서는 평소처럼 자동 생성되고 발송됩니다.',
      notUsedTag: '사용 안 함', notUsedBy: '사용 안 함으로 표시', notUsedUndo: '표시 해제',
      notUsedMarkBulk: '사용 안 함 표시', notUsedUnmarkBulk: '표시 해제',
      notUsedFilterYes: '사용 안 함 표시됨', notUsedFilterNo: '표시 안 됨',
      notUsedSaved: '평가서 {{n}}건을 사용 안 함으로 표시했습니다', notUsedCleared: '평가서 {{n}}건의 표시를 해제했습니다',
      notUsedNeedSql: 'DB에 NotUsed 열이 없습니다: 관리자에게 CMS_VINA에서 ThemCot_NotUsed_DonDanhGia.sql 실행을 요청하세요.',
    },
  },
} as const
