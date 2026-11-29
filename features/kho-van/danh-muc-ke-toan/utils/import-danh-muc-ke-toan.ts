/**
 * Import danh mục kế toán: dòng Excel → `DanhMucKeToanFormValues`, validate bằng schema của form.
 * Thuần, không React / không db → test trực tiếp.
 */
import i18n from '../../../../lib/i18n';
import { IMPORT_ROW_KEY, type ImportErrorRow } from '../../../../lib/import-types';
import { normalizeText, parseImportInt, pickImportOption, schemaIssueMessages } from '../../../../lib/import-common';
import { TRANG_THAI_HOAT_DONG } from '../../../../lib/constants';
import { danhMucKeToanSchema, type DanhMucKeToanFormValues } from '../core/schema';

const tr = (k: string, o?: Record<string, unknown>) => i18n.t(`danhMucKeToan.import.${k}`, o ?? {});

export const DMKT_TRANG_THAI_OPTIONS = [
  { value: TRANG_THAI_HOAT_DONG.DANG_HOAT_DONG, labels: ['Hoạt động', 'Đang dùng', '1'] },
  { value: TRANG_THAI_HOAT_DONG.NGUNG_HOAT_DONG, labels: ['Ngừng', 'Ngừng dùng', '0'] },
];

export interface DanhMucKeToanImportPlan {
  toCreate: { row: number; values: Record<string, unknown>; data: DanhMucKeToanFormValues }[];
  errors: ImportErrorRow[];
}

export function planDanhMucKeToanImport(rows: Record<string, unknown>[]): DanhMucKeToanImportPlan {
  const toCreate: DanhMucKeToanImportPlan['toCreate'] = [];
  const errors: ImportErrorRow[] = [];
  const seen = new Map<string, number>();

  rows.forEach((raw, idx) => {
    const row = Number(raw[IMPORT_ROW_KEY] ?? idx + 2);
    const { [IMPORT_ROW_KEY]: _ignored, ...values } = raw;
    const errs: string[] = [];
    const reported = new Set<string>();

    const ma = normalizeText(raw.ma_dm);
    const ten = normalizeText(raw.ten);
    // Trùng trong file: theo tên (không phân biệt hoa thường) hoặc theo mã khi có mã.
    for (const key of [ten && `t:${ten.toLowerCase()}`, ma && `m:${ma.toLowerCase()}`]) {
      if (!key) continue;
      const at = seen.get(key);
      if (at != null) {
        errs.push(tr('errDuplicateInFile', { row: at }));
        break;
      }
    }

    const ttRaw = normalizeText(raw.trang_thai);
    const trangThai = ttRaw ? pickImportOption(ttRaw, DMKT_TRANG_THAI_OPTIONS) : TRANG_THAI_HOAT_DONG.DANG_HOAT_DONG;
    if (!trangThai) {
      errs.push(tr('errTrangThai', { value: ttRaw }));
      reported.add('trang_thai');
    }

    const thuTu = parseImportInt(raw.thu_tu);
    if (!thuTu.ok) {
      errs.push(tr('errThuTu', { value: String(raw.thu_tu ?? '') }));
      reported.add('thu_tu');
    }

    const parsed = danhMucKeToanSchema.safeParse({
      ma_dm: ma || undefined,
      ten,
      phan_loai: normalizeText(raw.phan_loai) || undefined,
      mo_ta: normalizeText(raw.mo_ta) || undefined,
      trang_thai: trangThai ?? TRANG_THAI_HOAT_DONG.DANG_HOAT_DONG,
      thu_tu: (thuTu.ok ? thuTu.value : null) ?? 0,
    });
    if (!parsed.success) errs.push(...schemaIssueMessages(parsed.error.issues, reported));

    if (errs.length > 0 || !parsed.success) {
      errors.push({ row, msg: errs.join('; '), values });
      return;
    }
    if (ten) seen.set(`t:${ten.toLowerCase()}`, row);
    if (ma) seen.set(`m:${ma.toLowerCase()}`, row);
    toCreate.push({ row, values, data: parsed.data });
  });

  return { toCreate, errors };
}
