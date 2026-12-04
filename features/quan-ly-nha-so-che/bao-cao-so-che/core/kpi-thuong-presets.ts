import type { FarmBaoCaoKpiThuongRow, KpiThuongFormRow } from '../../shared/kpi-thuong/types';
import { kpiThuongRowsToForm } from '../../shared/kpi-thuong/form-mappers';

/** Đánh giá KPI cố định — thứ tự hiển thị trong combobox. */
export const BCSC_DANH_GIA_KPI_OPTIONS = ['Đạt', 'Tốt', 'Không đạt', 'Kém'] as const;
export type BcscDanhGiaKpi = (typeof BCSC_DANH_GIA_KPI_OPTIONS)[number];

const DEFAULT_DANH_GIA: BcscDanhGiaKpi = 'Không đạt';

interface KpiPreset {
  ten_hang_muc: string;
  don_vi_tinh: string;
  muc_tieu: string;
}

/** Hạng mục KPI / thưởng mặc định khi tạo phiếu báo cáo sơ chế mới. */
export const BCSC_KPI_THUONG_PRESETS: readonly KpiPreset[] = [
  { ten_hang_muc: 'Năng suất sơ chế',    don_vi_tinh: 'thùng', muc_tieu: '3,5'  },
  { ten_hang_muc: 'Tỷ lệ nải chuỗi lỗi', don_vi_tinh: '%',     muc_tieu: '1'    },
  { ten_hang_muc: 'Số lượng thùng xuất khẩu', don_vi_tinh: '%', muc_tieu: '85' }, // % phẩm cấp XK theo cài đặt farm, mặc định Nải + CP (tự tính)
  { ten_hang_muc: 'Tỷ lệ thu hồi',       don_vi_tinh: 'thùng', muc_tieu: ''     }, // mục tiêu = số thùng dự báo ĐBĐT (tự lấy), cho thưởng vượt công nhân
] as const;

/** Vị trí dòng «Tỷ lệ thu hồi» (thêm lại 02/12/2026 sau dòng thùng xuất khẩu). */
export const BCSC_KPI_INDEX_THU_HOI = 3;

function dongKpiMacDinh(p: KpiPreset): KpiThuongFormRow {
  return {
    ten_hang_muc: p.ten_hang_muc,
    don_vi_tinh: p.don_vi_tinh,
    muc_tieu: p.muc_tieu,
    thuc_te: null,
    phan_tram: null,
    danh_gia: DEFAULT_DANH_GIA,
    tien_thuong: 0,
    thuong_ql: 0,
    thuong_nhom_tia: 0,
    thuong_nhom_cp: 0,
    ghi_chu: null,
  };
}

export function defaultBcscKpiThuongRows(): KpiThuongFormRow[] {
  return BCSC_KPI_THUONG_PRESETS.map(dongKpiMacDinh);
}

/**
 * Phiếu lưu trước khi có dòng 4 (chỉ 3 dòng preset) → chèn dòng «Tỷ lệ thu hồi» ở vị trí 4,
 * trước các dòng tự thêm (nếu có). Phiếu ít hơn 3 dòng (đã xoá bớt) hoặc đã có dòng 4 → giữ nguyên.
 */
export function boSungDongThuHoi<T extends { ten_hang_muc: string | null }>(
  rows: readonly T[],
  taoDong: (macDinh: KpiThuongFormRow) => T
): T[] {
  const i = BCSC_KPI_INDEX_THU_HOI;
  const preset = BCSC_KPI_THUONG_PRESETS[i];
  if (rows.length < i || rows[i]?.ten_hang_muc?.trim() === preset.ten_hang_muc) return [...rows];
  return [...rows.slice(0, i), taoDong(dongKpiMacDinh(preset)), ...rows.slice(i)];
}

/** Phiếu DB chưa có dòng KPI → 4 hạng mục mặc định (giống phẩm cấp); phiếu cũ 3 dòng → bổ sung dòng thu hồi. */
export function normalizeBcscKpiThuongToForm(
  rows: FarmBaoCaoKpiThuongRow[] | undefined | null
): KpiThuongFormRow[] {
  const list = rows ?? [];
  if (list.length === 0) return defaultBcscKpiThuongRows();
  return boSungDongThuHoi(kpiThuongRowsToForm(list), (r) => r);
}
