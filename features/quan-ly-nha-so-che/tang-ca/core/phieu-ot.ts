/**
 * Luật thuần của Phiếu đăng ký & xác nhận OT (file mẫu «Phieu_Dang_Ky_Tang_Ca_NSC», chốt 14/12/2026).
 * Quyền ở đây phải khớp trigger `fn_tang_ca_dang_ky_kiem_tra` (migration 138) — DB là chốt chặn cuối.
 */
import type { FarmTangCaDangKy, TrangThaiOt } from './types';

const num = (v: unknown): number => {
  if (v == null || v === '') return 0;
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const lamTron = (n: number, so: number) => Math.round(n * 10 ** so) / 10 ** so;

/** 'HH:MM' hoặc 'HH:MM:SS' → phút trong ngày; sai dạng → null. */
export function phutTuGio(gio: string | null | undefined): number | null {
  const m = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(gio ?? '');
  if (!m) return null;
  const h = Number(m[1]);
  const p = Number(m[2]);
  if (h > 23 || p > 59) return null;
  return h * 60 + p;
}

/** Số giờ OT dự kiến (làm tròn 0,1 như Excel); kết thúc ≤ bắt đầu = qua nửa đêm. Thiếu giờ → 0. */
export function soGioOtDuKien(batDau: string | null | undefined, ketThuc: string | null | undefined): number {
  const a = phutTuGio(batDau);
  const b = phutTuGio(ketThuc);
  if (a == null || b == null) return 0;
  const phut = b > a ? b - a : b + 24 * 60 - a;
  return lamTron(phut / 60, 1);
}

/** Phiếu Dự báo SL đóng thùng — vài cột cần để suy ra thùng / buồng. */
export interface DuBaoThungBuong {
  can_nang_binh_quan_buong: unknown;
  ty_le_thu_hoi_ke_hoach: unknown;
  quy_cach_dong_thung_ke_hoach: unknown;
}

/** Thùng / buồng = cân nặng BQ buồng × tỷ lệ thu hồi ÷ quy cách thùng (4 số lẻ); thiếu dữ liệu → null. */
export function thungMoiBuongTuDuBao(db: DuBaoThungBuong | null | undefined): number | null {
  if (!db) return null;
  const kg = num(db.can_nang_binh_quan_buong);
  const thuHoi = num(db.ty_le_thu_hoi_ke_hoach);
  const quyCach = num(db.quy_cach_dong_thung_ke_hoach);
  if (kg <= 0 || thuHoi <= 0 || quyCach <= 0) return null;
  return lamTron((kg * thuHoi) / quyCach, 4);
}

/** Thùng dự kiến đóng thêm = round((tồn + sắp về) × thùng/buồng) — cùng công thức cột GENERATED. */
export function thungDuKienThem(buongTon: unknown, buongSapVe: unknown, thungMoiBuong: unknown): number {
  return Math.round((num(buongTon) + num(buongSapVe)) * num(thungMoiBuong));
}

/** Gợi ý số giờ OT cần = thùng dự kiến ÷ (năng suất chuẩn × quân số sản xuất), 0,1 giờ; không tính được → null. */
export function goiYGioOt(thungDuKien: unknown, nsChuan: unknown, qsSanXuat: unknown): number | null {
  const mau = num(nsChuan) * num(qsSanXuat);
  if (mau <= 0) return null;
  return lamTron(num(thungDuKien) / mau, 1);
}

/** Suất cơm = quân số khi giờ OT ≥ ngưỡng; dưới ngưỡng → 0. */
export function suatComTheoGio(gioOt: number, quanSo: number, nguongGio: number): number {
  return gioOt + 1e-9 >= nguongGio && gioOt > 0 ? Math.max(0, Math.round(quanSo)) : 0;
}

/** Hạn nộp đề xuất: 16h00 giờ Việt Nam của ngày phiếu. */
export function laNopTre(ngay: string, tgGuiDuyet: string | null | undefined): boolean {
  if (!tgGuiDuyet) return false;
  const han = Date.parse(`${ngay.slice(0, 10)}T16:00:00+07:00`);
  const gui = Date.parse(tgGuiDuyet);
  return Number.isFinite(han) && Number.isFinite(gui) && gui > han;
}

export type TrangThaiAnh = 'du' | 'thieu_nghi' | 'thieu_vao' | 'thieu_ca_hai';

export function trangThaiAnh(p: Pick<FarmTangCaDangKy, 'anh_nghi_8h_urls' | 'anh_vao_ot_urls'>): TrangThaiAnh {
  const nghi = (p.anh_nghi_8h_urls ?? []).length > 0;
  const vao = (p.anh_vao_ot_urls ?? []).length > 0;
  if (nghi && vao) return 'du';
  if (!nghi && !vao) return 'thieu_ca_hai';
  return nghi ? 'thieu_vao' : 'thieu_nghi';
}

export interface QuyenPhieuOt {
  /** Super admin / cấp bậc 1 — người duyệt. */
  duocDuyet: boolean;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
}

export interface HanhDongPhieuOt {
  /** Sửa toàn bộ phiếu. */
  suaHet: boolean;
  /** Chỉ sửa mục 2 (giờ + ảnh, giám sát, ghi chú) — phiếu đã duyệt. */
  suaMuc2: boolean;
  guiDuyet: boolean;
  duyet: boolean;
  khongDuyet: boolean;
  /** Đưa phiếu đã duyệt về chờ duyệt. */
  moLai: boolean;
  xoa: boolean;
}

/**
 * Nút được hiện cho một phiếu. `daChot` = tháng đã chốt suất cơm → khoá hết.
 * Khớp trigger: duyệt / không duyệt / mở lại / xoá phiếu đã duyệt chỉ người duyệt;
 * phiếu đã duyệt người khác chỉ sửa mục 2.
 */
export function hanhDongPhieuOt(trangThai: TrangThaiOt, q: QuyenPhieuOt, daChot = false): HanhDongPhieuOt {
  const khong: HanhDongPhieuOt = {
    suaHet: false,
    suaMuc2: false,
    guiDuyet: false,
    duyet: false,
    khongDuyet: false,
    moLai: false,
    xoa: false,
  };
  if (daChot) return khong;
  const sua = q.canUpdate || q.duocDuyet;
  if (trangThai === 'da_duyet') {
    return {
      ...khong,
      suaHet: q.duocDuyet,
      suaMuc2: !q.duocDuyet && sua,
      moLai: q.duocDuyet,
      xoa: q.duocDuyet,
    };
  }
  return {
    ...khong,
    suaHet: sua,
    guiDuyet: sua && (trangThai === 'nhap' || trangThai === 'khong_duyet'),
    duyet: q.duocDuyet && trangThai !== 'nhap',
    khongDuyet: q.duocDuyet && trangThai === 'cho_duyet',
    xoa: q.canDelete || q.duocDuyet,
  };
}
