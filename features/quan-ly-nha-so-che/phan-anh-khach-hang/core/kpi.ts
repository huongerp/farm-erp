/**
 * Tổng hợp KPI farm từ dòng lỗi — thay sheet TONG_HOP_KPI_FARM của Excel.
 *
 * Khác Excel ở 2 chỗ có chủ đích:
 *  - «Số vụ» đếm VỤ KHÁC NHAU (Excel COUNTIF đếm dòng) — 1 vụ có 2 loại lỗi cùng farm vẫn là 1 vụ.
 *  - «Thùng xuất» mỗi đơn vị trong một vụ lấy MAX các dòng (không cộng dồn khi cùng farm có nhiều loại lỗi).
 * Dữ liệu 1 dòng/vụ (như file Excel) cho kết quả trùng khớp.
 */
import type { LoaiDonVi } from './types';

export type XepLoai = 'dat_chuan' | 'can_khac_phuc' | 'canh_bao_do';

export interface DongKpiInput {
  id_vu_viec: string;
  loai_don_vi: LoaiDonVi;
  id_chi_nhanh: string | null;
  ten_chi_nhanh: string | null;
  id_loai_loi: string | null;
  ten_loai_loi: string | null;
  sl_thung_xuat: number;
  sl_thung_loi: number;
  boi_thuong_usd: number;
}

export interface KpiDonViRow {
  /** `farm:<id>` | `van_tai_cang` | `khach_quan` */
  key: string;
  loai_don_vi: LoaiDonVi;
  id_chi_nhanh: string | null;
  ten: string;
  so_vu: number;
  thung_xuat: number;
  thung_loi: number;
  ty_le_loi: number;
  boi_thuong_usd: number;
  xep_loai: XepLoai;
}

export interface KpiLoaiLoiRow {
  key: string;
  ten: string;
  so_vu: number;
  thung_loi: number;
  /** Thùng lỗi loại này / tổng thùng lỗi mọi loại. */
  ty_trong: number;
  boi_thuong_usd: number;
}

export interface KpiTong {
  so_vu: number;
  thung_xuat: number;
  thung_loi: number;
  ty_le_loi: number;
  boi_thuong_usd: number;
}

const so = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const lamTronUsd = (v: number) => Math.round(v * 100) / 100;

export function khoaDonVi(d: Pick<DongKpiInput, 'loai_don_vi' | 'id_chi_nhanh'>): string {
  return d.loai_don_vi === 'farm' ? `farm:${d.id_chi_nhanh ?? ''}` : d.loai_don_vi;
}

/** Excel: chưa có vụ → Đạt chuẩn; tỷ lệ > ngưỡng → Cảnh báo đỏ; còn lại → Cần khắc phục. */
export function xepLoai(soVu: number, tyLe: number, nguongPct: number): XepLoai {
  if (soVu <= 0) return 'dat_chuan';
  return tyLe > nguongPct / 100 ? 'canh_bao_do' : 'can_khac_phuc';
}

export interface DonViGoc {
  loai_don_vi: LoaiDonVi;
  id_chi_nhanh: string | null;
  ten: string;
}

/**
 * Bảng 1 — theo đơn vị chịu trách nhiệm. `donViCoDinh` (mọi farm + 2 đơn vị ngoài) luôn hiện kể cả 0 vụ,
 * theo thứ tự truyền vào; đơn vị có dữ liệu mà không nằm trong danh sách được nối cuối.
 */
export function tongHopTheoDonVi(
  dong: DongKpiInput[],
  nguongPct: number,
  donViCoDinh: DonViGoc[] = [],
): { rows: KpiDonViRow[]; tong: KpiTong } {
  type Gom = { goc: DonViGoc; vu: Set<string>; xuatTheoVu: Map<string, number>; loi: number; usd: number };
  const gom = new Map<string, Gom>();
  const lay = (goc: DonViGoc) => {
    const key = khoaDonVi(goc);
    let g = gom.get(key);
    if (!g) {
      g = { goc, vu: new Set(), xuatTheoVu: new Map(), loi: 0, usd: 0 };
      gom.set(key, g);
    }
    return g;
  };
  for (const goc of donViCoDinh) lay(goc);

  for (const d of dong) {
    const g = lay({
      loai_don_vi: d.loai_don_vi,
      id_chi_nhanh: d.id_chi_nhanh,
      ten: d.ten_chi_nhanh ?? d.id_chi_nhanh ?? '',
    });
    g.vu.add(d.id_vu_viec);
    g.xuatTheoVu.set(d.id_vu_viec, Math.max(g.xuatTheoVu.get(d.id_vu_viec) ?? 0, so(d.sl_thung_xuat)));
    g.loi += so(d.sl_thung_loi);
    g.usd += so(d.boi_thuong_usd);
  }

  const rows: KpiDonViRow[] = [...gom.entries()].map(([key, g]) => {
    const thungXuat = [...g.xuatTheoVu.values()].reduce((a, b) => a + b, 0);
    const tyLe = thungXuat > 0 ? g.loi / thungXuat : 0;
    return {
      key,
      loai_don_vi: g.goc.loai_don_vi,
      id_chi_nhanh: g.goc.id_chi_nhanh,
      ten: g.goc.ten,
      so_vu: g.vu.size,
      thung_xuat: thungXuat,
      thung_loi: g.loi,
      ty_le_loi: tyLe,
      boi_thuong_usd: lamTronUsd(g.usd),
      xep_loai: xepLoai(g.vu.size, tyLe, nguongPct),
    };
  });

  const tatCaVu = new Set(dong.map((d) => d.id_vu_viec));
  const thungXuat = rows.reduce((a, r) => a + r.thung_xuat, 0);
  const thungLoi = rows.reduce((a, r) => a + r.thung_loi, 0);
  return {
    rows,
    tong: {
      so_vu: tatCaVu.size,
      thung_xuat: thungXuat,
      thung_loi: thungLoi,
      ty_le_loi: thungXuat > 0 ? thungLoi / thungXuat : 0,
      boi_thuong_usd: lamTronUsd(rows.reduce((a, r) => a + r.boi_thuong_usd, 0)),
    },
  };
}

/** Bảng 2 — cơ cấu loại lỗi. `loaiLoiCoDinh` (danh mục đang dùng) luôn hiện kể cả 0. */
export function tongHopTheoLoaiLoi(
  dong: DongKpiInput[],
  loaiLoiCoDinh: { id: string; ten: string }[] = [],
): { rows: KpiLoaiLoiRow[]; tong: Omit<KpiLoaiLoiRow, 'key' | 'ten'> } {
  type Gom = { ten: string; vu: Set<string>; loi: number; usd: number };
  const gom = new Map<string, Gom>();
  const lay = (key: string, ten: string) => {
    let g = gom.get(key);
    if (!g) {
      g = { ten, vu: new Set(), loi: 0, usd: 0 };
      gom.set(key, g);
    }
    return g;
  };
  for (const l of loaiLoiCoDinh) lay(l.id, l.ten);
  for (const d of dong) {
    const g = lay(d.id_loai_loi ?? '', d.ten_loai_loi ?? '');
    g.vu.add(d.id_vu_viec);
    g.loi += so(d.sl_thung_loi);
    g.usd += so(d.boi_thuong_usd);
  }
  const tongLoi = [...gom.values()].reduce((a, g) => a + g.loi, 0);
  const rows = [...gom.entries()].map(([key, g]) => ({
    key,
    ten: g.ten,
    so_vu: g.vu.size,
    thung_loi: g.loi,
    ty_trong: tongLoi > 0 ? g.loi / tongLoi : 0,
    boi_thuong_usd: lamTronUsd(g.usd),
  }));
  return {
    rows,
    tong: {
      so_vu: new Set(dong.map((d) => d.id_vu_viec)).size,
      thung_loi: tongLoi,
      ty_trong: tongLoi > 0 ? 1 : 0,
      boi_thuong_usd: lamTronUsd(rows.reduce((a, r) => a + r.boi_thuong_usd, 0)),
    },
  };
}
