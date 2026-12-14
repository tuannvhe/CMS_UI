/** Chữ của hộp "Cho OP viết OJT" (admin cấu hình theo bộ phận / vị trí). */
export const OJT_OP_RULES_BUNDLES = {
  vi: { ojt: { opr: {
    btn: 'Cho OP viết OJT', title: 'Cho OP viết OJT', intro: 'Mặc định công nhân (OP) không lập / viết nhật ký OJT. Thêm quy tắc theo bộ phận, tổ (Part) và/hoặc chức vụ: ai khớp tất cả điều kiện đã chọn thì được lập kế hoạch và tự viết nhật ký như staff. Để trống ô nào thì không xét ô đó. Chỉ admin thấy và sửa.',
    notReady: 'Chưa tạo bảng Tbl_OjtOpRules. Chạy file backend/database/install/100_ojt_op_rules.sql trong CMS_VINA rồi mở lại.',
    dept: 'Bộ phận', part: 'Tổ / Part', position: 'Chức vụ', pickDept: 'Chọn bộ phận', pickPart: 'Tổ / Part (trống = mọi tổ)', pickPos: 'Chức vụ (trống = mọi chức vụ)', anyDept: 'Mọi bộ phận', anyPos: 'Mọi chức vụ', allPart: 'Mọi tổ', add: 'Thêm', note: 'Ghi chú', active: 'Đang bật', workers: '{{n}} OP', del: 'Xoá', empty: 'Chưa có quy tắc nào. OP chưa viết OJT ở đâu cả.',
    saved: 'Đã lưu', removed: 'Đã xoá', need: 'Hãy chọn ít nhất một điều kiện.', changedBy: 'Sửa bởi {{by}} lúc {{at}}',
    err: { generic: 'Không lưu được, thử lại.', table_missing: 'Chưa tạo bảng Tbl_OjtOpRules.' },
  } } },
  en: { ojt: { opr: {
    btn: 'Let OP write OJT', title: 'Let OP write OJT', intro: 'By default workers (OP) do not get an OJT plan or diary. Add a rule by department, team (Part) and/or position: anyone matching every filled field can get a plan and write the diary like staff. Empty fields are ignored. Admin only.',
    notReady: 'Table Tbl_OjtOpRules is missing. Run backend/database/install/100_ojt_op_rules.sql in CMS_VINA, then reopen.',
    dept: 'Department', part: 'Team / Part', position: 'Position', pickDept: 'Pick a department', pickPart: 'Team / Part (empty = any)', pickPos: 'Position (empty = any)', anyDept: 'Any department', anyPos: 'Any position', allPart: 'Any team', add: 'Add', note: 'Note', active: 'Enabled', workers: '{{n}} OP', del: 'Delete', empty: 'No rule yet. OP do not write OJT anywhere.',
    saved: 'Saved', removed: 'Deleted', need: 'Pick at least one condition.', changedBy: 'Changed by {{by}} at {{at}}',
    err: { generic: 'Could not save, try again.', table_missing: 'Table Tbl_OjtOpRules is missing.' },
  } } },
  ko: { ojt: { opr: {
    btn: 'OP OJT 작성 허용', title: 'OP OJT 작성 허용', intro: '기본적으로 현장직(OP)은 OJT 계획과 일지를 작성하지 않습니다. 부서, 팀(Part), 직책 조건을 추가하면 모든 조건에 맞는 사람이 staff처럼 작성할 수 있습니다. 비워 둔 칸은 조건으로 보지 않습니다. 관리자 전용.',
    notReady: 'Tbl_OjtOpRules 테이블이 없습니다. CMS_VINA에서 backend/database/install/100_ojt_op_rules.sql을 실행한 뒤 다시 여세요.',
    dept: '부서', part: '팀/Part', position: '직책', pickDept: '부서 선택', pickPart: '팀/Part(비우면 전체)', pickPos: '직책(비우면 전체)', anyDept: '모든 부서', anyPos: '모든 직책', allPart: '모든 팀', add: '추가', note: '메모', active: '사용', workers: 'OP {{n}}명', del: '삭제', empty: '등록된 규칙이 없습니다. 어디서도 OP는 OJT를 작성하지 않습니다.',
    saved: '저장됨', removed: '삭제됨', need: '조건을 하나 이상 선택하세요.', changedBy: '{{by}} 수정 ({{at}})',
    err: { generic: '저장하지 못했습니다. 다시 시도하세요.', table_missing: 'Tbl_OjtOpRules 테이블이 없습니다.' },
  } } },
} as const
