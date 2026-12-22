/**
 * Công thức tự tính 3 cột Thưởng QL / nhóm tỉa / nhóm CP cho 3 dòng KPI preset của báo cáo sơ chế.
 *
 * Nguồn: quy chế «Cách tính thưởng KPI» (QL NSC, CP, Tỉa) — mức/ngày = mức tháng ÷ 28 công
 * (số khách đã làm tròn). Dòng preset: 0 Năng suất sơ chế, 1 Tỷ lệ nải chuỗi lỗi, 2 Số lượng thùng xuất khẩu.
 *
 * - Mức tiền và ngưỡng đạt cài được theo mốc ngày (migration 152) — số dưới đây là mốc gốc.
 * - Ngưỡng đạt: dòng Năng suất 90% (trước 20/11/2026 là 85%), dòng lỗi 85% (chốt 20/11/2026).
 *   Tỷ lệ đạt ≥ ngưỡng → min(tỷ lệ, 100%) × mức; dưới ngưỡng = 0 (không trừ âm).
 * - Dòng thùng xuất khẩu (chốt 29/11/2026, áp mọi phiếu): thực tế = % Nải + % CP (theo kg; từ 04/12/2026 farm chọn được phẩm cấp — migration 121), mục tiêu 85%;
 *   thực tế ≥ 80% → min(thực tế ÷ 85, 100%) × mức; dưới 80% = 0. Thay «Tỷ lệ thu hồi» (so số thùng ĐBĐT).
 * - Dòng 3 «Tỷ lệ thu hồi» (thêm lại 02/12/2026, dành cho công nhân): thực tế = Σ «Số thùng» phẩm cấp (thùng thật,
 *   không quy đổi hệ số — chốt 03/12/2026), mục tiêu = số thùng dự kiến ĐBĐT. Không thưởng QL / tỉa / CP — thùng vượt dùng tính thưởng vượt
 *   công nhân ở Báo cáo nhân công (`thuong-vuot-thung.ts`, khớp dòng theo tên).
 * - Dòng lỗi (càng thấp càng tốt): tỷ lệ đạt = mục tiêu ÷ thực tế × 100, trần 100% (tính ở `resolveBcscPresetKpiDerivedFields`).
 */

/** Mức thưởng (đ/ngày) theo nhóm × dòng KPI + ngưỡng tỷ lệ đạt (%) có thưởng của dòng Năng suất / Lỗi. */
export interface BcscMucThuong {
  ql: { nangSuat: number; loi: number; xuatKhau: number };
  tia: { nangSuat: number; xuatKhau: number };
  cp: { nangSuat: number; loi: number };
  /** Dòng 2 (thùng xuất khẩu) xét theo thực tế — `BCSC_XUAT_KHAU` / cài đặt farm. */
  nguong: { nangSuat: number; loi: number };
}

/**
 * Mức gốc — trùng mốc 2000-01-01 gieo ở migration 152. Mức đang chạy đọc từ `fp_var_bcsc_muc_thuong`
 * (`mucThuongTheoNgay`); hằng số này chỉ dùng khi không đọc được bảng.
 */
export const BCSC_MUC_THUONG_GOC: BcscMucThuong = {
  /** KPI QL NSC: 1.700.000đ/28 công — NS 60%, lỗi 20%, thùng xuất khẩu 20% */
  ql: { nangSuat: 36_429, loi: 12_143, xuatKhau: 12_143 },
  /** KPI Tỉa: 900.000đ/28 công — thùng xuất khẩu 60%, NS 30% */
  tia: { nangSuat: 10_714, xuatKhau: 21_429 },
  /** KPI CP: 900.000đ/28 công — lỗi 60%, NS 30% */
  cp: { nangSuat: 10_714, loi: 21_429 },
  nguong: { nangSuat: 90, loi: 85 },
};

/**
 * Dòng 2 «Số lượng thùng xuất khẩu»: % phẩm cấp XK của farm (mặc định Nải + CP), mặc định mục tiêu 85%, từ 80% (thực tế) mới có thưởng.
 * Super admin cài riêng theo farm × ngày hiệu lực (`fp_var_bcsc_kpi_muc_tieu`, migration 110).
 */
export const BCSC_XUAT_KHAU = {
  tenHangMuc: 'Số lượng thùng xuất khẩu',
  mucTieuPct: 85,
  nguongThucTePct: 80,
} as const;

/** Dòng 3 «Tỷ lệ thu hồi» — tên phải giữ nguyên: thưởng vượt công nhân tìm dòng đã lưu theo tên này. */
export const BCSC_THU_HOI = {
  tenHangMuc: 'Tỷ lệ thu hồi',
  donViTinh: 'thùng',
} as const;

export type BcscCotThuongCongThuc = 'thuong_ql' | 'thuong_nhom_tia' | 'thuong_nhom_cp';
export type BcscThuongCongThuc = Partial<Record<BcscCotThuongCongThuc, number>>;

/** Tỷ lệ đạt (thang 0–100+) ≥ ngưỡng → min(tỷ lệ, 100)% × mức; ngược lại / thiếu số = 0. */
export function thuongTheoNguong(tyLeDat: number | null | undefined, muc: number, nguong: number): number {
  if (tyLeDat == null || !Number.isFinite(tyLeDat) || tyLeDat < nguong) return 0;
  return Math.round((Math.min(tyLeDat, 100) / 100) * muc);
}

/**
 * Các cột thưởng do công thức quyết định cho dòng preset `index` (0–3).
 * `tyLeDat` = thực tế ÷ mục tiêu × 100, dòng lỗi thì mục tiêu ÷ thực tế × 100.
 * `thucTe` chỉ dùng ở dòng 2 (ngưỡng thưởng xét theo thực tế ≥ `nguongXuatKhau`, không theo tỷ lệ đạt).
 * Cột không có trong kết quả = nhập tay. Dòng ngoài preset → {}.
 */
export function computeBcscThuongTheoCongThuc(
  index: number,
  tyLeDat: number | null | undefined,
  /** Mức theo NGÀY PHIẾU (`mucThuongTheoNgay`). */
  m: BcscMucThuong,
  thucTe?: number | null,
  /** Ngưỡng thực tế (%) dòng 2 theo cài đặt farm; không có → 80. */
  nguongXuatKhau: number = BCSC_XUAT_KHAU.nguongThucTePct
): BcscThuongCongThuc {
  const n = m.nguong;
  switch (index) {
    case 0:
      return {
        thuong_ql: thuongTheoNguong(tyLeDat, m.ql.nangSuat, n.nangSuat),
        thuong_nhom_tia: thuongTheoNguong(tyLeDat, m.tia.nangSuat, n.nangSuat),
        thuong_nhom_cp: thuongTheoNguong(tyLeDat, m.cp.nangSuat, n.nangSuat),
      };
    case 1:
      // Tỉa không có KPI lỗi.
      return {
        thuong_ql: thuongTheoNguong(tyLeDat, m.ql.loi, n.loi),
        thuong_nhom_tia: 0,
        thuong_nhom_cp: thuongTheoNguong(tyLeDat, m.cp.loi, n.loi),
      };
    case 2: {
      // CP không có KPI thùng xuất khẩu. Thực tế dưới ngưỡng (mặc định 80%) → không thưởng.
      const datNguong = thucTe != null && Number.isFinite(thucTe) && thucTe >= nguongXuatKhau;
      return {
        thuong_ql: datNguong ? thuongTheoNguong(tyLeDat, m.ql.xuatKhau, 0) : 0,
        thuong_nhom_tia: datNguong ? thuongTheoNguong(tyLeDat, m.tia.xuatKhau, 0) : 0,
        thuong_nhom_cp: 0,
      };
    }
    case 3:
      // Tỷ lệ thu hồi: dành cho thưởng vượt công nhân, không có thưởng QL / tỉa / CP.
      return { thuong_ql: 0, thuong_nhom_tia: 0, thuong_nhom_cp: 0 };
    default:
      return {};
  }
}
